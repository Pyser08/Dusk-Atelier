import test from "node:test";
import assert from "node:assert/strict";
import { castAll } from "../src/engine/castall.js";
import { castCount } from "../src/engine/memoryusage.js";

const rec = (id, at, act = "무언가를 했다") => ({ id, at, act, g: "A" });
const many = (n) => { const f = { people: {}, emo: {}, rels: {}, scenes: [], cursor: { at: 90 } };
  for (let i = 0; i < n; i++) { const name = `인물${i}`; f.people[name] = { name, records: [rec(`r${i}`, i % 90)] }; f.emo[name] = { from: name, to: "{{user}}", tags: { affection: i % 10 } }; } return f; };

test("인물이 10명을 넘어도 목록에서 아무도 빠지지 않는다", () => {
  for (const n of [3, 11, 13, 41, 120]) { const f = many(n), L = castAll(f); assert.equal(L.length, n); assert.equal(L.length, castCount(f)); assert.equal(new Set(L.map((x) => x.name)).size, n); }
});
test("관계도에 못 든 사람도 이름·마지막 일·호감이 채워진다", () => {
  const L = castAll(many(60), { deep: 10 }), tail = L.slice(10);
  assert.equal(tail.length, 50);
  assert.ok(tail.every((x) => x.name && x.sum && x.aff >= 50 && x.aff <= 100));
});
test("기록이 없거나 옛 페르소나·나 자신은 넣지 않는다", () => {
  const f = many(2); f.people.x = { name: "빈사람", records: [] }; f.people.me = { name: "{{user}}", records: [rec("m", 1)] }; f.people.old = { name: "옛나", records: [rec("o", 1)] }; f.personas = [{ name: "옛나" }];
  assert.deepEqual(castAll(f).map((x) => x.name).sort(), ["인물0", "인물1"]);
});
test("위키에서 이름을 고친 사람은 고친 이름으로", () => {
  const f = many(50); f.wiki = { documents: { d: { id: "d", type: "Character", title: "바뀐 이름", aliases: ["인물49"] } } };
  assert.ok(castAll(f, { deep: 5 }).some((x) => x.name === "바뀐 이름"));
});
