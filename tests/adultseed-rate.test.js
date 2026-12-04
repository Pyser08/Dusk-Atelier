import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSeedOpt, rollAdult, seedWikiCandidates, poolOf, KINKS } from "../src/engine/adultseed.js";

// 성적 욕망·이상성향: 남·여 창을 따로(켜고 끄기 · 나올 확률 · 쓸 항목)
test("기본: 남·여 모두 켬·100%·지금 꺼 둔 항목 그대로", () => {
  const o = normalizeSeedOpt({ off: ["연상에게 끌린다"] });
  for (const g of ["m", "f"]) assert.deepEqual(o.by[g], { on: true, desire: 100, kink: 100, off: ["연상에게 끌린다"], rate: {} });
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

// 12-04 항목마다 나올 확률(예전엔 '성적 욕망이 붙을 확률' 하나뿐)
import { itemRate, sideOf, DESIRES } from "../src/engine/adultseed.js";
test("항목별 확률: 저장은 100 미만만, 모름은 낮은 쪽", () => {
  const o = normalizeSeedOpt({ by: { f: { rate: { [KINKS[0]]: 30, [KINKS[1]]: 100, [KINKS[2]]: 250 } }, m: { rate: { [KINKS[0]]: 10 } } } });
  assert.deepEqual(o.by.f.rate, { [KINKS[0]]: 30 });
  assert.equal(itemRate(o, "f", KINKS[0]), 30); assert.equal(itemRate(o, "f", KINKS[1]), 100);
  assert.equal(itemRate(o, null, KINKS[0]), 10);
  assert.deepEqual(sideOf(o, null).rate, { [KINKS[0]]: 10 });
});
test("항목별 확률: 0%면 안 나오고, 30%면 대략 그만큼 덜 나오고, 성적 수치는 그대로", () => {
  const zero = normalizeSeedOpt({ by: { f: { rate: Object.fromEntries(KINKS.slice(1).map((k) => [k, 0])) } } });
  for (let i = 0; i < 200; i++) { const r = rollAdult("z" + i, null, zero, "f"); assert.deepEqual(r.kinks, [KINKS[0]]); assert.deepEqual(r.sexual, rollAdult("z" + i, null, normalizeSeedOpt({}), "f").sexual); }
  const allZero = normalizeSeedOpt({ by: { f: { rate: Object.fromEntries(DESIRES.map((k) => [k, 0])) } } });
  assert.equal(rollAdult("누구", null, allZero, "f").desires.length, 0, "다 0%면 성적 욕망 없음");
  const t = KINKS[0], low = normalizeSeedOpt({ by: { f: { rate: { [t]: 30 } } } });
  let a = 0, b = 0; for (let i = 0; i < 3000; i++) { if (rollAdult("q" + i, null, normalizeSeedOpt({}), "f").kinks[0] === t) a++; if (rollAdult("q" + i, null, low, "f").kinks[0] === t) b++; }
  assert.ok(b < a * 0.5 && b > a * 0.15, `${a} → ${b}`);
});
