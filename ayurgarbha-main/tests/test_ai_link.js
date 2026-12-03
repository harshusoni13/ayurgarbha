const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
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
vm.runInNewContext(fs.readFileSync(path.join(root, "frontend", "js", "db-service.js"), "utf8"), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, "frontend", "js", "rag-engine.js"), "utf8"), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, "frontend", "js", "ai-link.js"), "utf8"), ctx);

const { DB, RAG, AyurGarbhaAI } = ctx.window;
DB.setRecords(records);
RAG.setRecords(DB.getVerifiedRecords());

async function run() {
  // 1. Allowlist validation
  assert.strictEqual(
    AyurGarbhaAI.validateAiBase("https://x.ngrok-free.dev"),
    "https://x.ngrok-free.dev"
  );
  assert.strictEqual(
    AyurGarbhaAI.validateAiBase("https://x.ngrok-free.app/"),
    "https://x.ngrok-free.app"
  );
  assert.strictEqual(
    AyurGarbhaAI.validateAiBase("http://localhost:8000/"),
    "http://localhost:8000"
  );
  assert.strictEqual(
    AyurGarbhaAI.validateAiBase("http://127.0.0.1:5000"),
    "http://127.0.0.1:5000"
  );
  assert.strictEqual(AyurGarbhaAI.validateAiBase("http://x.ngrok-free.dev"), "");
  assert.strictEqual(AyurGarbhaAI.validateAiBase("https://evil.com"), "");
  assert.strictEqual(AyurGarbhaAI.validateAiBase("https://ngrok-free.dev.evil.com"), "");
  assert.strictEqual(AyurGarbhaAI.validateAiBase(""), "");
  assert.strictEqual(AyurGarbhaAI.validateAiBase(null), "");

  // 2. resolveAiBase() reads ai-config.json once and ignores 404/errors
  AyurGarbhaAI.resetAiBaseCache();
  let configCalls = 0;
  const base404 = await AyurGarbhaAI.resolveAiBase(async () => {
    configCalls++;
    return { ok: false, status: 404 };
  });
  assert.strictEqual(base404, "");
  assert.strictEqual(configCalls, 1);

  AyurGarbhaAI.resetAiBaseCache();
  const baseValid = await AyurGarbhaAI.resolveAiBase(async () => ({
    ok: true,
    json: async () => ({ base: "https://x.ngrok-free.dev/" }),
  }));
  assert.strictEqual(baseValid, "https://x.ngrok-free.dev");

  // Helper to run askWithAiFallback with a mock /ask responder
  async function askWithMock(mockAskFn, extraOpts) {
    AyurGarbhaAI.resetAiBaseCache();
    return AyurGarbhaAI.askWithAiFallback("पाँचवें महीने में क्या खाना चाहिए?", {
      month: 5,
      lang: "hi",
      rag: RAG,
      db: DB,
      ...extraOpts,
      fetchFn: async (url, init) => {
        if (url === "ai-config.json") {
          return { ok: true, json: async () => ({ base: "https://x.ngrok-free.dev" }) };
        }
        return mockAskFn(url, init);
      },
    });
  }

  // 3. Fallback on fetch reject
  const resReject = await askWithMock(async () => {
    throw new Error("network down");
  });
  assert.strictEqual(resReject.source, "fallback");
  assert(resReject.records.length > 0, "Fallback must return local verified records");

  // 4. Fallback on timeout
  const resTimeout = await askWithMock(
    async (_url, init) =>
      new Promise((_, reject) => {
        init.signal.addEventListener("abort", () => reject(new Error("Aborted")));
      }),
    { timeoutMs: 25 }
  );
  assert.strictEqual(resTimeout.source, "fallback");

  // 5. Fallback on flagged: true
  const resFlagged = await askWithMock(async () => ({
    ok: true,
    json: async () => ({
      ok: true,
      flagged: true,
      answer: "यह उत्तर flagged है इसलिए कभी नहीं दिखना चाहिए।",
    }),
  }));
  assert.strictEqual(resFlagged.source, "fallback");
  assert(!resFlagged.direct_answer.includes("flagged"), "Flagged answer must never be shown");

  // 6. Fallback on ok: false
  const resOkFalse = await askWithMock(async () => ({
    ok: true,
    json: async () => ({
      ok: false,
      flagged: false,
      answer: "This should not be used when ok is false.",
    }),
  }));
  assert.strictEqual(resOkFalse.source, "fallback");

  // 7. buildAiContext(): <=2 records, <=800 chars, current language only, no Sanskrit/IDs/---
  const sampleRecs = [
    {
      id: "CH-SHA-4-11",
      ref_hi: "चरक संहिता शारीरस्थान 4/11",
      ref_en: "Charaka Samhita Sharirasthana 4/11",
      sanskrit: "तत्र प्रथममासे...",
      hindi_summary: "प्रथम वाक्य हिन्दी में।",
      english_summary: "First sentence in English.",
    },
    {
      id: "SU-SHA-3-30",
      ref_hi: "सुश्रुत संहिता शारीरस्थान 3/30",
      ref_en: "Sushruta Samhita Sharirasthana 3/30",
      sanskrit: "द्वितीय श्लोक संस्कृतम्...",
      hindi_summary: "दूसरा वाक्य हिन्दी में।",
      english_summary: "Second sentence in English.",
    },
    {
      id: "CH-SHA-8-10",
      hindi_summary: "तीसरा वाक्य नहीं आना चाहिए।",
      english_summary: "Third sentence must not appear.",
    },
  ];
  const ctxHi = AyurGarbhaAI.buildAiContext(sampleRecs, "hi");
  assert.strictEqual(ctxHi, "प्रथम वाक्य हिन्दी में। दूसरा वाक्य हिन्दी में।");
  assert(!ctxHi.includes("तत्र प्रथममासे"), "No Sanskrit in context");
  assert(!ctxHi.includes("English"), "No other language in HI context");
  assert(!ctxHi.includes("[CH-SHA-4-11]"), "No record IDs in context");
  assert(!ctxHi.includes("---"), "No --- separator in context");
  assert(!ctxHi.includes("तीसरा"), "At most 2 records in context");

  const ctxEn = AyurGarbhaAI.buildAiContext(sampleRecs, "en");
  assert.strictEqual(ctxEn, "First sentence in English. Second sentence in English.");
  assert(!ctxEn.includes("हिन्दी"), "No Hindi in EN context");

  const longCtx = AyurGarbhaAI.buildAiContext([
    { hindi_summary: "अ".repeat(500) + "। " + "ब".repeat(500) + "।" },
  ], "hi");
  assert(longCtx.length <= 800, "Context must be capped at 800 chars");

  // 8. Reject answers containing [XX-YY-ZZ] ID pattern or "---"
  const resWithId = await askWithMock(async () => ({
    ok: true,
    json: async () => ({
      ok: true,
      flagged: false,
      answer: "यह उत्तर [CH-SHA-4-11] के अनुसार दूध और घी की सलाह देता है।",
    }),
  }));
  assert.strictEqual(resWithId.source, "fallback");

  const resWithSep = await askWithMock(async () => ({
    ok: true,
    json: async () => ({
      ok: true,
      flagged: false,
      answer: "यह उत्तर --- विभाजक के साथ लंबा पाठ दिखाता है।",
    }),
  }));
  assert.strictEqual(resWithSep.source, "fallback");

  // 9. Valid AI response + strict payload keys [question, context]
  let capturedUrl = null;
  let capturedHeaders = null;
  let capturedBody = null;
  const resOk = await askWithMock(async (url, init) => {
    capturedUrl = url;
    capturedHeaders = init.headers;
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      json: async () => ({
        ok: true,
        flagged: false,
        answer: "पाँचवें महीने में दूध, घी और पौष्टिक आहार का वर्णन चरक संहिता में मिलता है।",
      }),
    };
  });
  assert.strictEqual(capturedUrl, "https://x.ngrok-free.dev/ask");
  assert.strictEqual(capturedHeaders["Content-Type"], "application/json");
  assert.strictEqual(capturedHeaders["ngrok-skip-browser-warning"], "1");
  assert.deepStrictEqual(Object.keys(capturedBody).sort(), ["context", "question"]);
  assert(capturedBody.context.length <= 800, "context must be <= 800 chars");
  assert(capturedBody.context.length > 0, "context must include top-2 verified records");
  assert(!/\[[A-Z]{2,}(?:-[A-Za-z0-9]+){2,}\]/.test(capturedBody.context), "context must not contain record IDs");
  assert(!capturedBody.context.includes("---"), "context must not contain ---");
  assert.strictEqual(resOk.source, "ai");
  assert(resOk.direct_answer.includes("पाँचवें महीने"));
  assert(resOk.records.length > 0, "Verified source records must stay visible");

  console.log("PASS: test_ai_link (allowlist, clean <=800 context, ID/--- guard, fallback on reject/timeout/flagged/ok=false, payload keys=[question,context])");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
