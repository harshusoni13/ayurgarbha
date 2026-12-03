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

  // 7. Valid AI response + strict payload keys [question, context]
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
  assert(capturedBody.context.length <= 6000, "context must be <= 6000 chars");
  assert(capturedBody.context.length > 0, "context must include top-3 verified records");
  assert.strictEqual(resOk.source, "ai");
  assert(resOk.direct_answer.includes("पाँचवें महीने"));
  assert(resOk.records.length > 0, "Verified source records must stay visible");

  console.log("PASS: test_ai_link (allowlist, fallback on reject/timeout/flagged/ok=false, payload keys=[question,context])");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
