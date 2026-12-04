const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const records = JSON.parse(fs.readFileSync(path.join(root, "data", "records.json"), "utf8"));

// Load DB and RAG in a clean sandbox
const ctx = {
  window: { addEventListener: () => {} },
  console,
  fetch: () => Promise.resolve({ ok: false }),
};
ctx.window.window = ctx.window;
vm.runInNewContext(fs.readFileSync(path.join(root, "frontend", "js", "db-service.js"), "utf8"), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, "frontend", "js", "rag-engine.js"), "utf8"), ctx);

const { DB, RAG } = ctx.window;

// 1. Test normal records: no text_verified=false and no ui_blocked=true in DB or RAG
DB.setRecords(records);
const dbVerified = DB.getVerifiedRecords();
assert(dbVerified.length > 0, "Expected verified records in DB");
assert.strictEqual(dbVerified.filter((r) => r.text_verified !== true && r.display_mode !== "summary_only").length, 0, "DB leaked text_verified=false");
assert.strictEqual(dbVerified.filter((r) => r.ui_blocked === true).length, 0, "DB leaked ui_blocked=true");
assert.strictEqual(dbVerified.filter((r) => r.display_mode === "summary_only" && Object.prototype.hasOwnProperty.call(r, "sanskrit")).length, 0, "DB leaked sanskrit on summary_only");

RAG.setRecords(records);
const ragRes1 = RAG.search("गर्भ प्रसव रक्तस्राव", { topK: 100 });
const ragAllHits = Array.isArray(ragRes1) ? ragRes1 : (ragRes1.hits || []);
assert.strictEqual(ragAllHits.filter((h) => h.record.text_verified !== true && h.record.display_mode !== "summary_only").length, 0, "RAG leaked text_verified=false");
assert.strictEqual(ragAllHits.filter((h) => h.record.ui_blocked === true).length, 0, "RAG leaked ui_blocked=true");

// 2. Flip text_verified=true on a ui_blocked=true record (CH-SHA-8-38 and CH-SHA-8-24-b) and verify it STILL stays hidden
const mutated = JSON.parse(JSON.stringify(records));
["CH-SHA-8-38", "CH-SHA-8-24-b", "SU-SHA-10-15"].forEach((id) => {
  const rec = mutated.find((r) => r.id === id);
  assert(rec, `Missing ${id}`);
  assert.strictEqual(rec.ui_blocked, true, `${id} must have ui_blocked=true`);
  rec.text_verified = true;
});

DB.setRecords(mutated);
const dbAfter = DB.getVerifiedRecords();
["CH-SHA-8-38", "CH-SHA-8-24-b", "SU-SHA-10-15"].forEach((id) => {
  assert(!dbAfter.some((r) => r.id === id), `DB leaked ui_blocked record ${id} after text_verified=true`);
});

RAG.setRecords(mutated);
const ragRes2 = RAG.search("प्रसव अपरा स्तनपान रक्तस्राव", { topK: 100 });
const ragAfter = Array.isArray(ragRes2) ? ragRes2 : (ragRes2.hits || []);
["CH-SHA-8-38", "CH-SHA-8-24-b", "SU-SHA-10-15"].forEach((id) => {
  assert(!ragAfter.some((h) => h.record.id === id), `RAG leaked ui_blocked record ${id} after text_verified=true`);
});

// 3. Test DB.getRecords(): (a) text_verified=false records must NOT have 'sanskrit' field; (b) ui_blocked=true records must NEVER be returned
DB.setRecords(mutated);
const publicRecs = DB.getRecords();
assert.strictEqual(publicRecs.filter((r) => r.ui_blocked === true).length, 0, "DB.getRecords() leaked ui_blocked=true");
publicRecs.forEach((r) => {
  if (r.text_verified !== true) {
    assert.strictEqual(Object.prototype.hasOwnProperty.call(r, "sanskrit"), false, `DB.getRecords() leaked 'sanskrit' on unverified ${r.id}`);
  }
});

// 4. Test display_mode="summary_only" (SU-SHA-3-30-m8): sanskrit must NEVER be exposed through any UI path, even if text_verified=true
const m8 = mutated.find((r) => r.id === "SU-SHA-3-30-m8");
assert(m8, "Missing SU-SHA-3-30-m8");
assert.strictEqual(m8.display_mode, "summary_only", "SU-SHA-3-30-m8 must be summary_only");
m8.text_verified = true;

DB.setRecords(mutated);
const m8Public = DB.getRecords().find((r) => r.id === "SU-SHA-3-30-m8");
const m8ById = DB.getRecordById("SU-SHA-3-30-m8");
const m8Verified = DB.getVerifiedRecords("fetus", 8).find((r) => r.id === "SU-SHA-3-30-m8");
assert(m8Public && m8ById && m8Verified, "SU-SHA-3-30-m8 should be accessible in summary_only mode");
assert.strictEqual(Object.prototype.hasOwnProperty.call(m8Public, "sanskrit"), false, "DB.getRecords() leaked sanskrit on summary_only");
assert.strictEqual(Object.prototype.hasOwnProperty.call(m8ById, "sanskrit"), false, "DB.getRecordById() leaked sanskrit on summary_only");
assert.strictEqual(Object.prototype.hasOwnProperty.call(m8Verified, "sanskrit"), false, "DB.getVerifiedRecords() leaked sanskrit on summary_only");

RAG.setRecords(mutated);
const m8Rag = RAG.search("आठवें महीने ओज अस्थिर", { topK: 50 });
const m8Hits = Array.isArray(m8Rag) ? m8Rag : (m8Rag.hits || []);
m8Hits.forEach((h) => {
  if (h.record.display_mode === "summary_only") {
    assert.strictEqual(Object.prototype.hasOwnProperty.call(h.record, "sanskrit"), false, "RAG leaked sanskrit on summary_only");
  }
});

const textVerifiedCount = records.filter((r) => r.text_verified === true).length;
const uiBlockedCount = records.filter((r) => r.ui_blocked === true).length;
const unverifiedCount = records.filter((r) => !r.text_verified).length;
assert.strictEqual(records.length, 77, "Expected 77 total records");
assert.strictEqual(textVerifiedCount, 77, "Expected 77 text_verified=true records");
assert.strictEqual(dbVerified.length, 49, "Expected 49 public DB.getVerifiedRecords()");
assert.strictEqual(publicRecs.length, 49, "Expected 49 public DB.getRecords()");
assert.strictEqual(uiBlockedCount, 28, "Expected 28 ui_blocked=true records");
assert.strictEqual(unverifiedCount, 0, "Expected 0 unverified records");

console.log(
  `PASS: test_ui_visibility (total=${records.length}, textVerified=${textVerifiedCount}, dbVerified=${dbVerified.length}, publicGetRecords=${publicRecs.length}, uiBlocked=${uiBlockedCount}, unverified=${unverifiedCount})`
);
