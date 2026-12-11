/* =====================================================================
 * AyurGarbha — ai-link.js
 * Resolves ai-config.json once at startup, validates allowed AI base URLs,
 * and sends { question, context } with silent fallback to local RAG.
 * ===================================================================== */
(function () {
  "use strict";

  const AI_ALLOWED_SUFFIXES = [".ngrok-free.dev", ".ngrok-free.app"];
  const AI_TIMEOUT_MS = 25000;
  const AI_MAX_CONTEXT_CHARS = 800;
  const AI_MIN_ANSWER_CHARS = 20;
  const AI_RAW_ID_RE = /\[[A-Z]{2,}(?:-[A-Za-z0-9]+){2,}\]/;

  let resolvedBase = null;
  let resolvePromise = null;

  function validateAiBase(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim().replace(/\/+$/, "");
    if (!trimmed) return "";
    let u;
    try {
      u = new URL(trimmed);
    } catch (e) {
      return "";
    }
    const host = (u.hostname || "").toLowerCase();
    const isLocal = host === "localhost" || host === "127.0.0.1";
    if (isLocal) {
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    } else {
      if (u.protocol !== "https:") return "";
      const allowed = AI_ALLOWED_SUFFIXES.some(
        (sfx) => host.endsWith(sfx) && host.length > sfx.length
      );
      if (!allowed) return "";
    }
    const path = u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "");
    return `${u.origin}${path}`;
  }

  async function resolveAiBase(fetchFn) {
    if (resolvedBase !== null) return resolvedBase;
    if (resolvePromise) return resolvePromise;
    const doFetch = fetchFn || (typeof fetch === "function" ? fetch : null);
    if (!doFetch) {
      resolvedBase = "";
      return resolvedBase;
    }
    resolvePromise = (async () => {
      try {
        const resp = await doFetch("ai-config.json", { cache: "no-store" });
        if (!resp || !resp.ok) {
          resolvedBase = "";
          return resolvedBase;
        }
        const cfg = await resp.json();
        resolvedBase = validateAiBase(cfg && cfg.base);
      } catch (e) {
        resolvedBase = "";
      }
      return resolvedBase;
    })();
    return resolvePromise;
  }

  function resetAiBaseCache() {
    resolvedBase = null;
    resolvePromise = null;
  }

  function trimToSentence(str, maxLen) {
    const s = String(str || "").replace(/\s+/g, " ").trim();
    if (s.length <= maxLen) return s;
    const sub = s.slice(0, maxLen);
    const lastEnd = Math.max(
      sub.lastIndexOf("।"),
      sub.lastIndexOf("."),
      sub.lastIndexOf("?"),
      sub.lastIndexOf("!")
    );
    if (lastEnd >= Math.floor(maxLen * 0.4)) {
      return sub.slice(0, lastEnd + 1).trim();
    }
    return sub.trim();
  }

  function buildAiContext(records, lang) {
    const isEn = lang === "en";
    const list = Array.isArray(records) ? records.slice(0, 2) : [];
    const parts = list.map((r) => {
      if (!r) return "";
      const body = isEn ? (r.english_summary || "") : (r.hindi_summary || "");
      return String(body).replace(/\s+/g, " ").trim();
    }).filter(Boolean);
    return trimToSentence(parts.join(" "), AI_MAX_CONTEXT_CHARS);
  }

  async function callAi(fetchFn, base, payload, timeoutMs) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || AI_TIMEOUT_MS) : null;
    try {
      const resp = await fetchFn(`${base}/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "1"
        },
        body: JSON.stringify(payload),
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!resp || !resp.ok) return "";
      const data = await resp.json();
      const ans = data && typeof data.answer === "string" ? data.answer.trim() : "";
      if (
        data &&
        data.ok === true &&
        data.flagged === false &&
        ans.length >= AI_MIN_ANSWER_CHARS &&
        !AI_RAW_ID_RE.test(ans) &&
        !ans.includes("---")
      ) {
        return ans;
      }
      return "";
    } catch (e) {
      return "";
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // FAQ path: used only when the Samhita records have no strict match for the question.
  async function answerFromFaq(question, norm, scriptKind, localRes, o, db, fetchFn) {
    const faqLib = o.faqSearch || (typeof window !== "undefined" ? window.FaqSearch : null);
    const faqList = db && db.getFaq ? db.getFaq() : [];
    if (!faqLib || !faqLib.search || !Array.isArray(faqList) || !faqList.length) return null;
    if (faqLib.__src !== faqList) {
      faqLib.setFaqs(faqList);
      faqLib.__src = faqList;
    }
    const hits = faqLib.search(question, {
      months: norm && norm.months ? norm.months : [],
      hiTerms: norm && norm.hiTerms ? norm.hiTerms : [],
      profileMonth: o.month || null,
      top_k: 3
    });
    if (!hits.length) return null;

    // Who wins, the Samhita record match or the FAQ? A FAQ must be a clear match; a weak
    // record match (low normalized score) gives way to a decent FAQ match.
    const ragTop = Array.isArray(localRes.scores) && localRes.scores.length
      ? Math.max.apply(null, localRes.scores.map((x) => x.score || 0))
      : 0;
    const strictPoolNow = Array.isArray(localRes.strictRecords) ? localRes.strictRecords : localRes.records;
    const noRecord =
      localRes.out_of_corpus ||
      localRes.low_relevance_fallback ||
      !strictPoolNow ||
      !strictPoolNow.length;
    const cov = hits[0].coverage;
    if (!(noRecord || cov >= 0.85 || (cov >= 0.5 && ragTop < 0.7))) return null;

    const uiEn = (o.lang || "hi") === "en";
    const top = hits[0].faq;
    const linked = (Array.isArray(top.record_ids) ? top.record_ids : [])
      .map((id) => (db && db.getRecordById ? db.getRecordById(id) : null))
      .filter((r) => r && r.tier === "A" && r.ui_blocked !== true);
    const result = {
      red_flag_blocked: false,
      red_flag_eval: null,
      out_of_corpus: false,
      direct_answer: uiEn ? (top.a_en || top.a_hi || "") : (top.a_hi || ""),
      records: linked,
      faq_hits: hits.map((h) => h.faq),
      filters: localRes.filters || {},
      source: "faq"
    };
    if (!result.direct_answer) return null;

    // Optional: let the AI rephrase the FAQ answer (same server, same filters, same fallback).
    let questionToSend = String(question || "").trim();
    if (scriptKind === "hinglish") {
      if (!norm || !norm.hiQuery) return result;
      questionToSend = norm.hiQuery;
    }
    const ctxEn = scriptKind === "english";
    const ctxBody = ctxEn ? top.a_en : top.a_hi;
    if (!ctxBody) return result;
    const context = trimToSentence(ctxBody, AI_MAX_CONTEXT_CHARS);
    if (!context || !fetchFn) return result;
    const base = await resolveAiBase(fetchFn);
    if (!base) return result;
    const ans = await callAi(fetchFn, base, { question: questionToSend, context }, o.timeoutMs);
    if (ans) {
      result.direct_answer = ans;
      result.source = "ai";
    }
    return result;
  }

  async function askWithAiFallback(question, opts) {
    const o = opts || {};
    const rag = o.rag || (typeof window !== "undefined" ? window.RAG : null);
    const db = o.db || (typeof window !== "undefined" ? window.DB : null);
    const fetchFn = o.fetchFn || (typeof fetch === "function" ? fetch : null);

    if (rag && rag.setRecords && db && db.getVerifiedRecords) {
      rag.setRecords(db.getVerifiedRecords());
    }
    const localRes = rag && rag.ask
      ? await rag.ask(question, {
          month: o.month || null,
          lang: o.lang || "hi",
          evaluateRedFlags: o.evaluateRedFlags
        })
      : { red_flag_blocked: false, out_of_corpus: true, direct_answer: "", records: [], source: "fallback" };

    if (localRes && localRes.source !== "ayurparam" && localRes.source !== "related_fallback") {
      localRes.source = "fallback";
    }
    if (!localRes || localRes.red_flag_blocked) {
      return localRes;
    }

    const qNormLib = o.queryNormalize || (typeof window !== "undefined" ? window.AyurQueryNormalize : null);
    const norm = localRes.norm || (qNormLib && qNormLib.normalizeQuery ? qNormLib.normalizeQuery(question) : { month: null, months: [], concepts: [], hiTerms: [], hiQuery: "" });
    const scriptKind = qNormLib && qNormLib.classifyQueryScript
      ? qNormLib.classifyQueryScript(question, norm)
      : (/[\u0900-\u097f]/.test(String(question || "")) ? "devanagari" : "english");

    if (scriptKind === "gibberish") {
      localRes.language_hint = true;
      return localRes;
    }

    const strictPool = Array.isArray(localRes.strictRecords) ? localRes.strictRecords : localRes.records;
    const noStrictRecord =
      localRes.out_of_corpus ||
      localRes.low_relevance_fallback ||
      !localRes.records ||
      !localRes.records.length ||
      !strictPool ||
      !strictPool.length;

    // FAQ path: no strict Samhita match, or a FAQ that clearly fits the question better.
    const faqRes = await answerFromFaq(question, norm, scriptKind, localRes, o, db, fetchFn);
    if (faqRes) return faqRes;
    if (noStrictRecord) return localRes;

    let questionToSend = String(question || "").trim();
    if (scriptKind === "hinglish") {
      if (!norm.hiQuery) {
        return localRes;
      }
      questionToSend = norm.hiQuery;
    }

    const base = await resolveAiBase(fetchFn);
    if (!base || !fetchFn) {
      return localRes;
    }

    const verifiedFromDb = db && db.getRecords
      ? db.getRecords().filter((r) => r && r.tier === "A" && r.text_verified === true && r.ui_blocked !== true)
      : [];
    const topRecords = strictPool
      .map((r) => verifiedFromDb.find((v) => v.id === r.id) || r)
      .slice(0, 2);

    // Context language follows QUESTION language, not UI language
    const ctxLang = scriptKind === "english" ? "en" : "hi";
    const context = buildAiContext(topRecords, ctxLang);
    if (!context) {
      return localRes;
    }
    const payload = { question: questionToSend, context };

    const aiAns = await callAi(fetchFn, base, payload, o.timeoutMs);
    if (aiAns) {
      return {
        red_flag_blocked: false,
        red_flag_eval: null,
        out_of_corpus: false,
        direct_answer: aiAns,
        records: localRes.records || [],
        filters: localRes.filters || {},
        source: "ai"
      };
    }
    return localRes;
  }

  window.AyurGarbhaAI = {
    AI_ALLOWED_SUFFIXES,
    validateAiBase,
    resolveAiBase,
    resetAiBaseCache,
    buildAiContext,
    askWithAiFallback
  };
})();
