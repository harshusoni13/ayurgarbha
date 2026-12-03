const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const aliases = JSON.parse(fs.readFileSync(path.join(root, "frontend", "data", "aliases.json"), "utf8"));
const records = JSON.parse(fs.readFileSync(path.join(root, "data", "records.json"), "utf8"));

const ctx = {
  window: { addEventListener: () => {} },
  console,
  URL,
  AbortController,
  setTimeout,
  clearTimeout,
  fetch: () => Promise.resolve({ ok: false }),
};
ctx.window.window = ctx.window;
vm.runInNewContext(fs.readFileSync(path.join(root, "frontend", "js", "query-normalize.js"), "utf8"), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, "frontend", "js", "db-service.js"), "utf8"), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, "frontend", "js", "rag-engine.js"), "utf8"), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, "frontend", "js", "ai-link.js"), "utf8"), ctx);

const { AyurQueryNormalize, DB, RAG, AyurGarbhaAI } = ctx.window;
AyurQueryNormalize.setAliases(aliases);
DB.setRecords(records);
RAG.setRecords(DB.getVerifiedRecords());

async function run() {
  // 1. Timahi me khaan paan kesa hona chahiye
  const n1 = AyurQueryNormalize.normalizeQuery("Timahi me khaan paan kesa hona chahiye");
  assert(n1.concepts.includes("diet"), "Expected concept diet");
  assert.deepStrictEqual(Array.from(n1.months), [1, 2, 3], "Expected trimester 1 months [1,2,3]");
  assert(n1.hiQuery.includes("आहार"), "Expected hiQuery to contain आहार");
  assert.strictEqual(AyurQueryNormalize.classifyQueryScript("Timahi me khaan paan kesa hona chahiye", n1), "hinglish");

  // 2. 5th month diet variants
  for (const q of [
    "5वें महीने में क्या खाना चाहिए?",
    "5th month diet",
    "panchva mahina khana",
  ]) {
    const n = AyurQueryNormalize.normalizeQuery(q);
    assert.strictEqual(n.month, 5, `Expected month 5 for: ${q}`);
    assert(n.concepts.includes("diet"), `Expected concept diet for: ${q}`);
    assert(n.hiQuery.includes("पाँचवें महीने"), `Expected पाँचवें महीने in hiQuery for: ${q}`);
  }
  assert.strictEqual(AyurQueryNormalize.classifyQueryScript("5वें महीने में क्या खाना चाहिए?"), "devanagari");
  assert.strictEqual(AyurQueryNormalize.classifyQueryScript("5th month diet"), "english");
  assert.strictEqual(AyurQueryNormalize.classifyQueryScript("panchva mahina khana"), "hinglish");

  // 3. ulti ho rahi hai kya kare -> concept vomiting
  const n3 = AyurQueryNormalize.normalizeQuery("ulti ho rahi hai kya kare");
  assert(n3.concepts.includes("vomiting"), "Expected concept vomiting");
  assert.strictEqual(AyurQueryNormalize.classifyQueryScript("ulti ho rahi hai kya kare", n3), "hinglish");

  // 4. Gibberish "xyz abc" -> no concept, no month, hint path, AI never called
  const n4 = AyurQueryNormalize.normalizeQuery("xyz abc");
  assert.strictEqual(n4.month, null);
  assert.deepStrictEqual(Array.from(n4.months), []);
  assert.deepStrictEqual(Array.from(n4.concepts), []);
  assert.strictEqual(AyurQueryNormalize.classifyQueryScript("xyz abc", n4), "gibberish");

  let aiCalledForGibberish = false;
  AyurGarbhaAI.resetAiBaseCache();
  const resGib = await AyurGarbhaAI.askWithAiFallback("xyz abc", {
    lang: "hi",
    rag: RAG,
    db: DB,
    queryNormalize: AyurQueryNormalize,
    fetchFn: async (url) => {
      if (url === "ai-config.json") {
        return { ok: true, json: async () => ({ base: "https://x.ngrok-free.dev" }) };
      }
      aiCalledForGibberish = true;
      return { ok: false };
    },
  });
  assert.strictEqual(aiCalledForGibberish, false, "AI must NOT be called for gibberish");
  assert.strictEqual(resGib.language_hint, true, "Expected language_hint=true for gibberish");

  // 5. Hinglish sends hiQuery to AI & unsupported_language falls back silently
  let sentQuestion = null;
  AyurGarbhaAI.resetAiBaseCache();
  const resHinglish = await AyurGarbhaAI.askWithAiFallback("panchva mahina khana", {
    lang: "hi",
    rag: RAG,
    db: DB,
    queryNormalize: AyurQueryNormalize,
    fetchFn: async (url, init) => {
      if (url === "ai-config.json") {
        return { ok: true, json: async () => ({ base: "https://x.ngrok-free.dev" }) };
      }
      sentQuestion = JSON.parse(init.body).question;
      return {
        ok: true,
        json: async () => ({ ok: false, error: "unsupported_language" }),
      };
    },
  });
  assert(sentQuestion && sentQuestion.includes("पाँचवें महीने"), "Hinglish must send hiQuery to AI");
  assert.strictEqual(resHinglish.source, "fallback", "unsupported_language must silently fall back to local RAG");
  assert(resHinglish.records.length > 0, "Fallback must return relevant records");

  // 6. P-W (i): "पहली तिमाही में खान पान कैसा हो" -> top record is NOT bleeding (CH-SHA-8-24-a), AI context has no bleeding text
  let ctxTriHi = "";
  AyurGarbhaAI.resetAiBaseCache();
  const resTriHi = await AyurGarbhaAI.askWithAiFallback("पहली तिमाही में खान पान कैसा हो", {
    lang: "hi",
    rag: RAG,
    db: DB,
    queryNormalize: AyurQueryNormalize,
    fetchFn: async (url, init) => {
      if (url === "ai-config.json") {
        return { ok: true, json: async () => ({ base: "https://x.ngrok-free.dev" }) };
      }
      ctxTriHi = JSON.parse(init.body).context;
      return {
        ok: true,
        json: async () => ({ ok: true, flagged: false, answer: "पहली तिमाही में मधुर, शीतल और तरल आहार लेना चाहिए।" }),
      };
    },
  });
  assert(resTriHi.records.length > 0, "Expected records for first trimester diet");
  assert.notStrictEqual(resTriHi.records[0].id, "CH-SHA-8-24-a", "Top record must NOT be bleeding record CH-SHA-8-24-a");
  assert(!ctxTriHi.includes("रक्तस्राव"), "AI context must contain no bleeding text");

  // 7. P-W (ii): English diet question -> context is English-only (no Devanagari), even if UI lang is hi
  let ctxTriEn = "";
  AyurGarbhaAI.resetAiBaseCache();
  const resTriEn = await AyurGarbhaAI.askWithAiFallback("What should I eat in first trimester?", {
    lang: "hi",
    rag: RAG,
    db: DB,
    queryNormalize: AyurQueryNormalize,
    fetchFn: async (url, init) => {
      if (url === "ai-config.json") {
        return { ok: true, json: async () => ({ base: "https://x.ngrok-free.dev" }) };
      }
      ctxTriEn = JSON.parse(init.body).context;
      return {
        ok: true,
        json: async () => ({ ok: true, flagged: false, answer: "In the first trimester, sweet, cooling, and liquid foods are advised." }),
      };
    },
  });
  assert(resTriEn.records.length > 0, "Expected records for English first trimester diet");
  assert.notStrictEqual(resTriEn.records[0].id, "CH-SHA-8-24-a", "Top record must NOT be bleeding record");
  assert(ctxTriEn.length > 0 && !/[\u0900-\u097f]/.test(ctxTriEn), "English question context must be English-only (no Devanagari)");

  // 8. P-W (iii): Incidental-only record never reaches AI context
  const incOnlyDb = {
    getVerifiedRecords: () => [
      {
        id: "INC-1",
        tier: "A",
        text_verified: true,
        month: null,
        section_tags: ["opening_abnormal", "highrisk"],
        hindi_summary: "गर्भावस्था में चौथे माह के बाद यदि रक्तस्राव हो और साथ में असमान खान-पान या अधिक श्रम हो तो आराम करें।",
        english_summary: "If bleeding occurs after the fourth month with irregular diet or exertion, rest immediately.",
      },
    ],
    getRecords: () => incOnlyDb.getVerifiedRecords(),
  };
  let aiCalledIncidental = false;
  RAG.setRecords(incOnlyDb.getVerifiedRecords());
  AyurGarbhaAI.resetAiBaseCache();
  await AyurGarbhaAI.askWithAiFallback("पहली तिमाही में खान पान कैसा हो", {
    lang: "hi",
    rag: RAG,
    db: incOnlyDb,
    queryNormalize: AyurQueryNormalize,
    fetchFn: async (url) => {
      if (url === "ai-config.json") {
        return { ok: true, json: async () => ({ base: "https://x.ngrok-free.dev" }) };
      }
      aiCalledIncidental = true;
      return { ok: false };
    },
  });
  assert.strictEqual(aiCalledIncidental, false, "Incidental-only record must never trigger AI call");

  console.log("PASS: test_query_normalize (trimester/month/concepts, P-W ranking, English-only ctx, incidental gate, hinglish->hiQuery, gibberish hint)");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
