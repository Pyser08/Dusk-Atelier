import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSeedOpt, rollAdult, seedWikiCandidates, poolOf, KINKS } from "../src/engine/adultseed.js";

// 성적 욕망·이상성향: 남·여 창을 따로(켜고 끄기 · 나올 확률 · 쓸 항목)
test("기본: 남·여 모두 켬·100%·지금 꺼 둔 항목 그대로", () => {
  const o = normalizeSeedOpt({ off: ["연상에게 끌린다"] });
  for (const g of ["m", "f"]) assert.deepEqual(o.by[g], { on: true, desire: 100, kink: 100, off: ["연상에게 끌린다"] });
  assert.equal(normalizeSeedOpt({ by: { m: { kink: 150 }, f: { desire: -3 } } }).by.m.kink, 100);
  assert.equal(normalizeSeedOpt({ by: { f: { desire: -3 } } }).by.f.desire, 0);
});
test("기본값이면 예전과 같은 결과(기존 인물 맛 그대로)", () => {
  const base = rollAdult("시로코");
  for (const g of ["m", "f", null]) { const r = rollAdult("시로코", null, normalizeSeedOpt({}), g); assert.deepEqual([r.desires, r.kinks], [base.desires, base.kinks]); }
});
test("창 끄기·확률 0·항목 끄기는 그 성별에만", () => {
  const o = normalizeSeedOpt({ by: { m: { on: false }, f: { kink: 0 } } });
  assert.equal(rollAdult("탄지로", null, o, "m").desires.length, 0);
  const f = rollAdult("네즈코", null, o, "f"); assert.ok(f.desires.length > 0); assert.equal(f.kinks.length, 0);
  assert.equal(rollAdult("까마귀", null, o, null).desires.length, 0, "모름은 둘 다 켜져야");
  const onlyOne = normalizeSeedOpt({ by: { f: { off: KINKS.slice(1) } } });
  assert.deepEqual(rollAdult("네즈코", null, onlyOne, "f").kinks, [KINKS[0]]);
  assert.equal(poolOf(onlyOne, "kink", "m").flatMap((g) => g.on).length, KINKS.length);
});
test("확률은 대략 맞고 같은 이름이면 늘 같다", () => {
  const o = normalizeSeedOpt({ by: { f: { kink: 30 } } });
  let n = 0; for (let i = 0; i < 2000; i++) if (rollAdult("p" + i, null, o, "f").kinks.length) n++;
  assert.ok(n > 500 && n < 700, String(n));
  assert.deepEqual(rollAdult("고정", null, o, "f"), rollAdult("고정", null, o, "f"));
});
test("위키에 넣을 때 인물 성별을 물어 쓴다", () => {
  const wiki = { documents: { a: { id: "a", type: "Character", title: "탄지로" } }, people: { profiles: { a: { createdAt: "2026-01-01" } } } };
  assert.equal(seedWikiCandidates(wiki, [], { opt: normalizeSeedOpt({ by: { m: { on: false } } }), genderOf: () => "m" }).length, 0);
});
