const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const records = JSON.parse(fs.readFileSync(path.join(root, "data", "records.json"), "utf8"));
const aliases = JSON.parse(fs.readFileSync(path.join(root, "data", "aliases.json"), "utf8"));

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

const blockedRecords = records.filter((r) => r && r.ui_blocked === true);
assert.strictEqual(blockedRecords.length, 28, "Expected 28 ui_blocked=true records");
const blockedIds = new Set(blockedRecords.map((r) => r.id));

// 1. All 28 blocked records must be excluded from public DB getters even though text_verified === true
const publicGetRecords = DB.getRecords();
const dbVerified = DB.getVerifiedRecords();
assert.strictEqual(publicGetRecords.length, 49, "DB.getRecords() must return 49");
assert.strictEqual(dbVerified.length, 49, "DB.getVerifiedRecords() must return 49");

for (const r of blockedRecords) {
  assert.strictEqual(r.text_verified, true, `Expected ${r.id} to be text_verified=true`);
  assert(!publicGetRecords.some((p) => p.id === r.id), `DB.getRecords() leaked ${r.id}`);
  assert(!dbVerified.some((p) => p.id === r.id), `DB.getVerifiedRecords() leaked ${r.id}`);
  assert.strictEqual(DB.getRecordById(r.id), null, `DB.getRecordById(${r.id}) must return null`);
}

// 2. None of the 28 blocked records may appear in RAG search/ask or AI context for sensitive/blocked-topic queries
const queries = [
  "नौवें महीने में तेल की बस्ति",
  "प्रसव के बाद नाभिनाल कैसे काटें",
  "मुझे ब्लीडिंग हो रही है",
  "गर्भावस्था के शुरुआती लक्षण क्या होते हैं?",
];

async function run() {
  for (const q of queries) {
    const searchRes = RAG.search(q, { top_k: 20 });
    for (const h of searchRes.hits) {
      assert(!blockedIds.has(h.record.id), `RAG.search leaked blocked record ${h.record.id} for "${q}"`);
    }

    const askRes = await RAG.ask(q, { lang: "hi" });
    for (const r of askRes.records || []) {
      assert(!blockedIds.has(r.id), `RAG.ask leaked blocked record ${r.id} for "${q}"`);
    }

    let capturedCtx = "";
    AyurGarbhaAI.resetAiBaseCache();
    await AyurGarbhaAI.askWithAiFallback(q, {
      lang: "hi",
      rag: RAG,
      db: DB,
      queryNormalize: AyurQueryNormalize,
      fetchFn: async (url, init) => {
        if (url === "ai-config.json") {
          return { ok: true, json: async () => ({ base: "https://x.ngrok-free.dev" }) };
        }
        capturedCtx = JSON.parse(init.body).context || "";
        return { ok: false };
      },
    });
    for (const br of blockedRecords) {
      if (br.hindi_summary && br.hindi_summary.length > 20) {
        assert(!capturedCtx.includes(br.hindi_summary), `AI context leaked blocked summary for ${br.id}`);
      }
      if (br.sanskrit && br.sanskrit.length > 20) {
        assert(!capturedCtx.includes(br.sanskrit), `AI context leaked blocked sanskrit for ${br.id}`);
      }
    }
  }

  console.log(`PASS: test_blocked_never_public (28 blocked & text_verified=true records never in DB/RAG/AI context)`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
