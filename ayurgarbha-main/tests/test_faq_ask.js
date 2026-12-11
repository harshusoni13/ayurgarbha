const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const records = JSON.parse(read("data/records.json"));
const faqs = JSON.parse(read("data/faq.json"));
const aliases = JSON.parse(read("frontend/data/aliases.json"));

const ctx = {
  window: { addEventListener: () => {} },
  console, URL, AbortController, setTimeout, clearTimeout,
  fetch: () => Promise.resolve({ ok: false }),
};
ctx.window.window = ctx.window;
for (const f of ["db-service", "query-normalize", "rag-engine", "faq-search", "ai-link"]) {
  vm.runInNewContext(read(`frontend/js/${f}.js`), ctx);
}
const { DB, RAG, AyurGarbhaAI, AyurQueryNormalize } = ctx.window;
AyurQueryNormalize.setAliases(aliases);
DB.setRecords(records);
DB.setFaq(faqs);
RAG.setRecords(DB.getVerifiedRecords());

function mkFetch(aiAnswer, seen) {
  return async (url, init) => {
    if (String(url).endsWith("ai-config.json")) {
      return { ok: true, json: async () => ({ base: "https://x.ngrok-free.dev" }) };
    }
    if (String(url).endsWith("/ask")) {
      seen.push(JSON.parse(init.body));
      if (!aiAnswer) return { ok: false };
      return { ok: true, json: async () => ({ ok: true, flagged: false, answer: aiAnswer }) };
    }
    return { ok: false };
  };
}
const ask = (q, fetchFn, extra) =>
  AyurGarbhaAI.askWithAiFallback(q, Object.assign({ rag: RAG, db: DB, lang: "en", fetchFn, queryNormalize: AyurQueryNormalize }, extra || {}));

(async () => {
  // 1. FAQ-style question, AI off -> answer straight from the FAQ
  AyurGarbhaAI.resetAiBaseCache();
  let seen = [];
  let r = await ask("baby kicks more at night", mkFetch("", seen));
  assert.strictEqual(r.source, "faq");
  assert.strictEqual(r.faq_hits[0].n, 77);
  assert.ok(r.direct_answer.length > 20);

  // 2. same question, AI on -> AI rephrases the FAQ answer; context is the FAQ answer only
  AyurGarbhaAI.resetAiBaseCache();
  seen = [];
  r = await ask("baby kicks more at night", mkFetch("The baby is more active at night because the mother rests and moves less.", seen));
  assert.strictEqual(r.source, "ai");
  assert.strictEqual(seen.length, 1);
  assert.deepStrictEqual(Object.keys(seen[0]).sort(), ["context", "question"]);
  assert.ok(seen[0].context.length <= 800 && !/---|CH-SHA|SU-SHA/.test(seen[0].context));
  assert.ok(!/Dutta|Hadlock/i.test(seen[0].context));

  // 3. Hindi FAQ question
  AyurGarbhaAI.resetAiBaseCache();
  r = await ask("क्या बच्चा पेट में सुन सकता है?", mkFetch("", []), { lang: "hi" });
  assert.strictEqual(r.source, "faq");

  // 4. A normal Samhita question is NOT hijacked by the FAQ path
  AyurGarbhaAI.resetAiBaseCache();
  r = await ask("पहले महीने में मुझे क्या खाना चाहिए?", mkFetch("", []), { lang: "hi" });
  assert.ok(!r.faq_hits, "samhita question must keep the record path");

  // 4b. The recorded demo questions must never be taken over by the FAQ path (any profile month)
  const demo = [
    "गर्भावस्था में उल्टी और जी मिचलाना क्यों होता है?",
    "पहले महीने में मुझे क्या खाना चाहिए?",
    "चौथे महीने में भारीपन क्यों लगता है?",
    "स्तन काले क्यों पड़ जाते हैं?",
    "नौवें महीने में खाने में क्या लेना चाहिए?",
    "गर्भावस्था के शुरुआती लक्षण क्या होते हैं?",
    "What should I eat in the first month of pregnancy?",
    "How does the baby grow in the third month?",
    "What are the early signs of pregnancy?",
    "Why do I get food cravings during pregnancy?",
    "pehle mahine me kya khana chahiye",
    "panchve mahine me kamzori kyu hoti hai",
  ];
  for (const m of [null, 1, 3, 5, 9]) {
    for (const q of demo) {
      AyurGarbhaAI.resetAiBaseCache();
      const rr = await ask(q, mkFetch("", []), { month: m, lang: /[\u0900-\u097f]/.test(q) ? "hi" : "en" });
      assert.ok(!rr.faq_hits, `demo question hijacked by FAQ (month ${m}): ${q}`);
    }
  }

  // 5. Unrelated / gibberish -> no FAQ
  AyurGarbhaAI.resetAiBaseCache();
  r = await ask("how to cook biryani", mkFetch("", []));
  assert.ok(!r.faq_hits);
  r = await ask("xyz abc", mkFetch("", []));
  assert.ok(!r.faq_hits);

  // 6. Red-flag wording (patterns taken from app.js source)
  const src = read("frontend/js/app.js");
  const a = src.indexOf("const HIGH_RISK_LIST = [");
  const b = src.indexOf("function getProfileMonthOrNull");
  const c = src.indexOf("function lateFetalMovementAllowed");
  const d = src.indexOf("function evaluateRedFlags");
  const rfCtx = { window: ctx.window, console };
  vm.runInNewContext(
    src.slice(a, b) + "\n" + src.slice(c, d) + "\nthis.HIGH_RISK_LIST = HIGH_RISK_LIST; this.late = lateFetalMovementAllowed;",
    rfCtx
  );
  const fm = rfCtx.HIGH_RISK_LIST.find((x) => x.id === "fetal_movement");
  const hit = (q) => fm.patternLate.some((re) => re.test(q));
  [
    "I am not able to feel the movement",
    "i can't feel my baby moving",
    "baby is not moving since morning",
    "movements have reduced a lot",
    "बच्चे की हलचल महसूस नहीं हो रही",
    "बच्चा हिल नहीं रहा है",
    "baby halchal nahi kar raha",
  ].forEach((q) => assert.ok(hit(q), "should flag: " + q));
  [
    "How does the baby's first movement feel?",
    "baby kicks more at night",
    "पहली बार बच्चे की हलचल कब महसूस होती है?",
  ].forEach((q) => assert.ok(!hit(q), "should not flag: " + q));
  assert.strictEqual(rfCtx.late("I can't feel baby moving in third month", 7), false); // month named in question < 5
  assert.strictEqual(rfCtx.late("I am not able to feel the movement", null), true);   // unknown month -> safe side
  assert.strictEqual(rfCtx.late("I am not able to feel the movement", 3), false);
  assert.strictEqual(rfCtx.late("I am not able to feel the movement", 6), true);

  console.log("PASS: test_faq_ask (faq fallback, ai rephrase, samhita path untouched, no-hit cases, fetal-movement wording)");
})().catch((e) => { console.error("FAIL:", e); process.exit(1); });
