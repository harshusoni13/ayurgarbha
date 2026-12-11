/* =====================================================================
 * AyurGarbha — faq-search.js
 * Client-side BM25 over the 140 bundled FAQs (questions + answers, Hindi + English).
 * Used by the Ask page when the Samhita records have no strict match, so a mother
 * who asks a typical FAQ-style question still gets an answer. No network, no storage.
 * ===================================================================== */
(function (global) {
  "use strict";

  const STOP = new Set(
    ("a an the is are was were be been am i me my we you your it its of to in on at for with and or but not no do does did can could should would will " +
      "this that these those there here what when why how which who whom whose if as by from about into than then so very also just any some " +
      "kya hai hain ho hota hoti hote kaise kyu kyon mein me ka ki ke ko se par aur ya to bhi nahi nahin mera meri mere main hum aap " +
      "है हैं हो होता होती होते क्या कैसे क्यों में का की के को से पर और या भी नहीं मेरा मेरी मेरे मैं हम आप कर करें करना चाहिए").split(/\s+/)
  );

  let faqs = [];
  let docs = [];
  let df = new Map();
  let avgLen = 1;

  function tokenize(s) {
    const m = String(s || "").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
    return m.filter((t) => t.length > 1 && !STOP.has(t));
  }

  function setFaqs(list) {
    faqs = Array.isArray(list) ? list.filter((f) => f && f.show_in_app !== false) : [];
    docs = faqs.map((f) => {
      const qTokens = tokenize(`${f.q_hi || ""} ${f.q_en || ""}`);
      const aTokens = tokenize(`${f.a_hi || ""} ${f.a_en || ""}`);
      // question words count triple: a FAQ question is the strongest signal
      const tokens = qTokens.concat(qTokens, qTokens, aTokens);
      const tf = new Map();
      tokens.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
      return { faq: f, tf, len: tokens.length || 1, qSet: new Set(qTokens), aSet: new Set(aTokens) };
    });
    df = new Map();
    docs.forEach((d) => d.tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)));
    avgLen = docs.reduce((a, d) => a + d.len, 0) / (docs.length || 1);
  }

  function idf(t) {
    const n = df.get(t) || 0;
    return Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
  }

  /**
   * @param {string} question
   * @param {{lang?:string, months?:number[], profileMonth?:number|null, hiTerms?:string[], top_k?:number}} opts
   * @returns {Array<{faq:object, score:number, coverage:number}>}
   */
  function search(question, opts) {
    const o = opts || {};
    if (!docs.length) return [];
    const base = tokenize(question);
    const extra = [];
    (o.hiTerms || []).forEach((h) => tokenize(h).forEach((t) => extra.push(t)));
    const qTokens = Array.from(new Set(base));
    const expTokens = Array.from(new Set(extra.filter((t) => !qTokens.includes(t))));
    if (!qTokens.length && !expTokens.length) return [];

    const k1 = 1.4;
    const b = 0.6;
    const months = Array.isArray(o.months) ? o.months.map(Number).filter(Boolean) : [];
    const pm = o.profileMonth ? Number(o.profileMonth) : null;

    const allTerms = qTokens.map((t) => ({ t, w: 1 })).concat(expTokens.map((t) => ({ t, w: 0.6 })));
    const totalIdf = allTerms.reduce((a, x) => a + idf(x.t) * x.w, 0) || 1;

    const scored = docs.map((d) => {
      let score = 0;
      let matchedIdf = 0;
      let matched = 0;
      let qMatched = 0;
      allTerms.forEach(({ t, w }) => {
        const f = d.tf.get(t) || 0;
        if (!f) return;
        matched += 1;
        if (d.qSet.has(t)) qMatched += 1;
        const i = idf(t) * w;
        matchedIdf += i;
        score += i * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / avgLen)));
      });
      const m = d.faq.month == null ? null : Number(d.faq.month);
      if (months.length && m != null) score *= months.includes(m) ? 1.35 : 0.7;
      else if (pm && m != null) score *= m === pm ? 1.4 : 0.85;
      return { faq: d.faq, score, coverage: matchedIdf / totalIdf, matched, qMatched };
    });

    return scored
      .filter((x) => x.matched >= 2 || (allTerms.length === 1 && x.matched === 1))
      .filter((x) => x.coverage >= 0.5 && x.qMatched >= 1)
      .sort((a, b2) => b2.score - a.score)
      .slice(0, o.top_k || 3);
  }

  const api = { setFaqs, search, tokenize };
  global.FaqSearch = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
