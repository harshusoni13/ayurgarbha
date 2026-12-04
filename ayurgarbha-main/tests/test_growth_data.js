const fs = require("fs");
const path = require("path");
const assert = require("assert");

const paths = [
  path.join(__dirname, "..", "frontend", "data", "growth.json"),
  path.join(__dirname, "..", "data", "growth.json")
];

const expectedWeights = {
  "1": null,
  "2": null,
  "3": { min: 50, max: 70 },
  "4": { min: 120, max: 170 },
  "5": { min: 280, max: 390 },
  "6": { min: 560, max: 780 },
  "7": { min: 1000, max: 1400 },
  "8": { min: 1600, max: 2300 },
  "9": { min: 2350, max: 3300 },
  "term": { min: 2500, max: 3500 }
};

const forbiddenRe = /\b(gender|sex|testes|genitalia|viable|viability)\b|अंडकोष|जननांग/i;

try {
  for (const p of paths) {
    const raw = fs.readFileSync(p, "utf8");
    assert.strictEqual(forbiddenRe.test(raw), false, `Forbidden term found in ${p}`);
    const g = JSON.parse(raw);

    // (a) fetal_length_cm
    const byM = g.fetal_length_cm && g.fetal_length_cm.by_month;
    assert(byM, "Missing fetal_length_cm.by_month");
    for (let m = 1; m <= 9; m++) {
      const expected = m <= 5 ? m * m : m * 5;
      assert.strictEqual(byM[String(m)], expected, `Length mismatch at month ${m} in ${p}`);
    }
    assert.strictEqual(byM.term, 50, `Length mismatch at term in ${p}`);
    assert(g.fetal_length_cm.rule_hi && g.fetal_length_cm.rule_en, "Missing rule_hi/rule_en");

    // (b) fetal_weight_range_g exact match
    const wr = g.fetal_weight_range_g;
    assert(wr, "Missing fetal_weight_range_g");
    for (const [k, exp] of Object.entries(expectedWeights)) {
      if (exp === null) {
        assert.strictEqual(wr[k], null, `Expected null weight at ${k}`);
      } else {
        assert.deepStrictEqual(wr[k], exp, `Weight mismatch at ${k} in ${p}`);
        assert(wr[k].min < wr[k].max, `min < max failed at ${k}`);
      }
    }

    // (c) strictly increasing min & max from month 3 to 9
    for (let m = 4; m <= 9; m++) {
      const prev = wr[String(m - 1)];
      const cur = wr[String(m)];
      assert(cur.min > prev.min && cur.max > prev.max, `Non-increasing weight at month ${m}`);
    }

    // (d) month 9 overlaps term covering 2500..3300
    assert(wr["9"].min <= 2500 && wr["9"].max >= 3300, "Month 9 does not cover 2500..3300");
    assert(wr.term.min <= 2500 && wr.term.max >= 3300, "Term does not cover 2500..3300");

    // (e) milestones keys 1..9, month 8 null
    for (let m = 1; m <= 9; m++) {
      const ms = g.milestones[String(m)];
      if (m === 8) {
        assert.strictEqual(ms, null, "Month 8 milestone must be null");
      } else {
        assert(ms && typeof ms.hi === "string" && ms.hi.trim() && typeof ms.en === "string" && ms.en.trim(), `Missing HI/EN milestone at month ${m}`);
      }
    }

    // (f) HI and EN present for growth_notes, how_known, maternal_weight, weight_distribution
    for (const k of ["a", "b", "c", "d", "e"]) {
      assert(g.growth_notes[`${k}_hi`] && g.growth_notes[`${k}_en`], `Missing growth_notes ${k}`);
    }
    assert(g.how_known.hi && g.how_known.en, "Missing how_known HI/EN");
    assert(g.maternal_weight.hi && g.maternal_weight.en, "Missing maternal_weight HI/EN");
    assert(g.weight_distribution.title_hi && g.weight_distribution.title_en, "Missing weight_distribution title");
    assert(g.weight_distribution.note_hi && g.weight_distribution.note_en, "Missing weight_distribution note");
    assert(Array.isArray(g.weight_distribution.items) && g.weight_distribution.items.length === 8, "Expected 8 weight_distribution items");
    g.weight_distribution.items.forEach((it) => {
      assert(it.hi && it.en && typeof it.kg === "number", `Invalid weight_distribution item ${it.key}`);
    });
  }
  console.log("PASS: test_growth_data (both frontend/data/growth.json & data/growth.json verified)");
} catch (err) {
  console.error("FAIL: test_growth_data:", err.message || err);
  process.exit(1);
}
