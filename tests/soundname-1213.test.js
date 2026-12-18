// 12-13 신고 #182: 'Tak Sebin (탁세빈)' 봇에서 한 사람이 영문·한글 이름으로 나뉘고 기억 돌보기는 '문제없음'
import test from "node:test";
import assert from "node:assert/strict";
import { soundAlike, nameForms } from "../src/engine/soundname.js";
import { applyAnalysis } from "../src/engine/memoryapply.js";
import { healthOf, samePeople } from "../src/engine/memcare.js";
import { mergeAllDuplicates } from "../src/engine/peopledupe.js";
const two = (a, b) => { const f = { people: {}, scenes: [], emo: {}, talk: {}, faces: {}, extra: {} }; [a, b].forEach((n, i) => applyAnalysis(f, { people: [{ name: n, act: `${i}번째로 문을 열고 들어와 앉았다`, p: 2, s: 2, r: 2 }], emo: [{ from: n, to: "{{user}}", t: { affection: 2 }, why: "x" }], scene: { sum: "s", facts: [], who: [n], changed: true } }, { at: i * 2 + 1, mid: "m" + i, h: "h" + i, c: "c" + i })); return f; };
test("소리 견주기: 같은 이름은 찾고 비슷한 다른 이름은 가른다", () => {
  for (const [a, b] of [["Tak Sebin", "탁세빈"], ["Sebin", "탁세빈"], ["Tak Sebin", "세빈"], ["Sebin Tak", "탁세빈"], ["Yoon Seo-ah", "윤서아"], ["Choi Yeonjun", "최연준"], ["Alice", "앨리스"]]) { assert.ok(soundAlike(a, b), a + b); assert.ok(soundAlike(b, a), b + a); }
  for (const [a, b] of [["Subin", "세빈"], ["Kim Sebin", "탁세빈"], ["Tak Sebin", "김세빈"], ["Mina", "미나토"], ["Jiyoon", "지연"], ["Minji", "민주"], ["세빈", "수빈"]]) assert.ok(!soundAlike(a, b), a + b);
  assert.deepEqual(nameForms("Tak Sebin (탁세빈)"), ["Tak Sebin", "탁세빈"]); assert.deepEqual(nameForms("Mina (엄마)"), []);
});
test("한 이름에 둘 다 적혀 있으면 어느 표기로 불러도 한 사람으로 기록", () => {
  for (const n of ["탁세빈", "세빈", "Sebin", "Tak Sebin"]) { const f = two("Tak Sebin (탁세빈)", n); assert.equal(Object.keys(f.people).length, 1, n); assert.equal(Object.keys(f.emo).length, 1, n); }
  for (const n of ["탁세빈", "Tak Sebin"]) assert.equal(Object.keys(two(n, "Tak Sebin (탁세빈)").people).length, 1, n);
  assert.equal(Object.keys(two("Tak Sebin (탁세빈)", "수빈").people).length, 2);
});
test("따로 적힌 이름: 후보가 하나면 합치고(12-18 #272), 이미 갈라진 것은 돌보기가 알려 준다. 고른 묶음만 합친다", () => {
  assert.equal(Object.keys(two("탁세빈", "Tak Sebin").people).length, 1, "후보가 하나면 자동으로");
  const f = two("탁세빈", "수빈"); f.people["Tak Sebin"] = { name: "Tak Sebin", records: [] };   // 예전에 이미 갈라진 채팅
  const it = healthOf(f).items.find((x) => x.key === "dup"); assert.equal(it.n, 1); assert.equal(it.level, "warn"); assert.ok(healthOf(f).score >= 1);
  f.people["김민지"] = { name: "김민지", records: [] }; f.people["민지"] = { name: "민지", records: [] };
  const g = samePeople(f).find((x) => x.some((e) => e.name === "탁세빈")); assert.equal(mergeAllDuplicates(f, { only: g.map((e) => e.id) }).merged, 1); assert.equal(Object.keys(f.people).length, 4); assert.ok(!f.people["Tak Sebin"] || !f.people["탁세빈"], "탁세빈·Tak Sebin이 하나로");
  assert.equal(healthOf(two("탁세빈", "김하늘")).items.find((x) => x.key === "dup").n, 0);
});
