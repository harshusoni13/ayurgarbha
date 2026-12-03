/* =====================================================================
 * AyurGarbha — query-normalize.js
 * Search-only vocabulary normalization using data/aliases.json.
 * Detects month (1..9), trimester months, and concepts -> { month, months, concepts, hiTerms, hiQuery }.
 * ===================================================================== */
(function (global) {
  "use strict";

  const MONTH_ORDINAL_HI = {
    1: "पहले",
    2: "दूसरे",
    3: "तीसरे",
    4: "चौथे",
    5: "पाँचवें",
    6: "छठे",
    7: "सातवें",
    8: "आठवें",
    9: "नौवें"
  };

  const HINGLISH_MARKERS_RE = /\b(kya|kaise|kesa|kaisa|kare|karen|karu|ho|rahi|raha|hai|hain|mein|me|mahina|mahine|maheena|timahi|khana|khaan|paan|ulti|doodh|pani|pet|dard|sujan|chakkar|neend|panchva|panchve|paanchva|chautha|chauthe|pehla|pehle|pahla|dusra|doosra|teesra|tisra|chhatha|saatva|aathva|nauva|hona|chahiye|batao|bataiye|kab|kyu|kyon|kam|zyada|bahut)\b/i;
  const ENGLISH_MARKERS_RE = /\b(what|when|why|how|which|who|where|is|are|can|should|could|would|do|does|did|during|pregnancy|pregnant|month|trimester|diet|eat|food|milk|ghee|water|vomiting|nausea|pain|fever|bleeding|swelling|fetus|baby|growth|weight|signs|symptoms|normal|safe|avoid|week|weeks|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|craving|cravings|sleep|constipation|acidity|headache|backache)\b/i;

  let aliasesData = { months: {}, trimesters: {}, concepts: [] };
  let aliasesLoaded = false;
  let loadPromise = null;

  function setAliases(data) {
    if (data && typeof data === "object") {
      aliasesData = {
        months: data.months || {},
        trimesters: data.trimesters || {},
        concepts: Array.isArray(data.concepts) ? data.concepts : []
      };
      aliasesLoaded = true;
    }
  }

  async function loadAliases(fetchFn) {
    if (aliasesLoaded && aliasesData.concepts.length) return aliasesData;
    if (loadPromise) return loadPromise;
    const doFetch = fetchFn || (typeof fetch === "function" ? fetch : null);
    if (!doFetch) return aliasesData;
    loadPromise = (async () => {
      const urls = ["data/aliases.json", "../data/aliases.json"];
      for (const url of urls) {
        try {
          const resp = await doFetch(url);
          if (resp && resp.ok) {
            const data = await resp.json();
            setAliases(data);
            return aliasesData;
          }
        } catch (e) {
          /* try next */
        }
      }
      return aliasesData;
    })();
    return loadPromise;
  }

  function tokenizeWords(q) {
    const clean = String(q || "").toLowerCase().replace(/-/g, " ").replace(/\s+/g, " ").trim();
    const tokens = clean.match(/[a-z0-9]+|[\u0900-\u097f]+/g) || [];
    return { clean, tokens, tokenSet: new Set(tokens) };
  }

  function matchesAlias(clean, tokenSet, alias) {
    const a = String(alias || "").toLowerCase().replace(/-/g, " ").replace(/\s+/g, " ").trim();
    if (!a) return false;
    if (a.includes(" ")) {
      return ` ${clean} `.includes(` ${a} `);
    }
    return tokenSet.has(a);
  }

  function detectMonth(clean, tokenSet) {
    // Explicit month/mahina + digit or digit + th/वें + month/mahina
    const m1 =
      clean.match(/(?:month|masa|maas|mahina|maheena|माह|महीना|महीने)\s*(\d{1,2})\b/) ||
      clean.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:month|masa|maas|mahina|maheena|माह|महीना|महीने)/) ||
      clean.match(/(\d)(?:वें|वाँ|वां|वे)/);
    if (m1) {
      const n = Number(m1[1]);
      if (n >= 1 && n <= 9) return n;
    }

    const monthsMap = aliasesData.months || {};
    for (const mKey of Object.keys(monthsMap)) {
      const mNum = Number(mKey);
      if (!(mNum >= 1 && mNum <= 9)) continue;
      const list = Array.isArray(monthsMap[mKey]) ? monthsMap[mKey] : [];
      for (const al of list) {
        const s = String(al || "").trim();
        // Skip bare single digits unless paired with month words (handled above)
        if (/^[0-9०-९]$/.test(s)) continue;
        if (matchesAlias(clean, tokenSet, s)) {
          return mNum;
        }
      }
    }
    return null;
  }

  function detectTrimesterMonths(clean, tokenSet) {
    const triMap = aliasesData.trimesters || {};
    for (const tKey of Object.keys(triMap)) {
      const entry = triMap[tKey];
      if (!entry || !Array.isArray(entry.alias)) continue;
      // Match longest multi-word aliases first
      const sorted = entry.alias.slice().sort((a, b) => b.length - a.length);
      for (const al of sorted) {
        if (matchesAlias(clean, tokenSet, al)) {
          return Array.isArray(entry.months) ? entry.months.slice() : [];
        }
      }
    }
    // Generic "timahi" / "तिमाही" without ordinal defaults to trimester 1 [1,2,3]
    if (tokenSet.has("timahi") || tokenSet.has("तिमाही")) {
      return [1, 2, 3];
    }
    return [];
  }

  function normalizeQuery(q) {
    const { clean, tokens, tokenSet } = tokenizeWords(q);
    if (!clean) {
      return { month: null, months: [], concepts: [], hiTerms: [], hiQuery: "" };
    }

    const triMonths = detectTrimesterMonths(clean, tokenSet);
    const month = triMonths.length ? null : detectMonth(clean, tokenSet);
    const months = month ? [month] : triMonths;

    const concepts = [];
    const hiTerms = [];
    const hiSeen = new Set();

    const conceptList = Array.isArray(aliasesData.concepts) ? aliasesData.concepts : [];
    for (const c of conceptList) {
      if (!c || !c.id) continue;
      const aliases = (Array.isArray(c.alias) ? c.alias : [])
        .slice()
        .sort((a, b) => b.length - a.length);
      let matched = false;
      for (const al of aliases) {
        if (matchesAlias(clean, tokenSet, al)) {
          matched = true;
          break;
        }
      }
      if (matched) {
        concepts.push(c.id);
        const his = Array.isArray(c.hi) ? c.hi : [];
        for (const h of his) {
          const hs = String(h || "").trim();
          if (hs && !hiSeen.has(hs)) {
            hiSeen.add(hs);
            hiTerms.push(hs);
          }
        }
      }
    }

    const hiParts = [];
    if (month && MONTH_ORDINAL_HI[month]) {
      hiParts.push(`${MONTH_ORDINAL_HI[month]} महीने`);
    } else if (months.length === 3 && MONTH_ORDINAL_HI[months[0]] && MONTH_ORDINAL_HI[months[2]]) {
      hiParts.push(`${MONTH_ORDINAL_HI[months[0]]} से ${MONTH_ORDINAL_HI[months[2]]} महीने`);
    }
    if (hiTerms.length) {
      hiParts.push(hiTerms.join(" "));
    }

    return {
      month,
      months,
      concepts,
      hiTerms,
      hiQuery: hiParts.join(" ").trim(),
      tokens
    };
  }

  function classifyQueryScript(q, norm) {
    const raw = String(q || "").trim();
    if (!raw) return "empty";
    const hasDevanagari = /[\u0900-\u097f]/.test(raw);
    if (hasDevanagari) return "devanagari";
    const hasLatin = /[a-zA-Z]/.test(raw);
    if (!hasLatin) return "other";

    const n = norm || normalizeQuery(raw);
    const hasAliasMatch = (n.concepts && n.concepts.length > 0) || n.month != null || (n.months && n.months.length > 0);
    const looksHinglish = HINGLISH_MARKERS_RE.test(raw);
    const looksEnglish = ENGLISH_MARKERS_RE.test(raw);

    if (looksHinglish && hasAliasMatch) return "hinglish";
    if (looksEnglish && !looksHinglish) return "english";
    if (hasAliasMatch) return "hinglish";
    return "gibberish";
  }

  const api = {
    MONTH_ORDINAL_HI,
    setAliases,
    loadAliases,
    normalizeQuery,
    classifyQueryScript
  };

  global.AyurQueryNormalize = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
