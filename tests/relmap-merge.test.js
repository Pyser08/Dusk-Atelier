// 12-12: 관계도에서 인물 합치기 — 이름만 남은 점도 합치고, 되돌리면 관계·감정까지 돌아온다
import test from "node:test";
import assert from "node:assert/strict";
import { buildRelMap } from "../src/engine/relmap.js";
import { mergeEntries, entryForNode, applyEntryMerge } from "../src/engine/peoplemerge.js";
import { linkChanges, undoLinks } from "../src/engine/mergeundo.js";
const rec = (id, at) => ({ id, act: id, g: "B", at });
const make = () => ({
  people: { 유즈: { name: "유즈", aliases: [], records: [rec("가", 1), rec("나", 2)] }, 모모이: { name: "모모이", aliases: [], records: [rec("다", 2)] } },
  rels: { a: { from: "유즈 선배", to: "모모이", items: [{ d: "친구", dir: "+", at: 2 }] } },
  emo: { e: { from: "유즈 선배", to: "{{user}}", tags: { affection: 5 }, log: [] } },
  scenes: [{ id: "s1", who: ["유즈 선배", "모모이"], at: 2 }, { id: "s2", who: ["모모이"], at: 1 }]
});
const ids = (f) => buildRelMap(f).nodes.map((n) => n.id).sort();

test("이름만 남은 점을 실제 인물에 합치면 점이 하나가 되고 이름은 별칭으로 남는다", () => {
  const f = make(); assert.deepEqual(ids(f), ["모모이", "유즈", "유즈선배"].sort());
  const items = mergeEntries(f), src = entryForNode(f, "유즈선배", "", items), keep = entryForNode(f, "유즈", "", items);
  assert.equal(src.ghost, true); assert.equal(src.name, "유즈 선배"); assert.equal(keep.pk, "유즈");
  applyEntryMerge(f, keep, src, null);
  assert.deepEqual(ids(f), ["모모이", "유즈"].sort());
  assert.ok(f.people.유즈.aliases.includes("유즈 선배"));
  assert.equal(f.people.유즈.records.length, 2);
});
test("이름만 남은 기록은 남길 인물이 될 수 없다", () => {
  const f = make(), b = JSON.stringify(f);
  assert.throws(() => applyEntryMerge(f, entryForNode(f, "유즈선배"), entryForNode(f, "유즈"), null));
  assert.equal(JSON.stringify(f), b);
});
test("되돌리기: 관계·감정·장면이 돌아오고, 합친 뒤 생긴 남의 기록은 남는다", () => {
  const f = make(), b = JSON.parse(JSON.stringify(f));
  applyEntryMerge(f, entryForNode(f, "유즈"), entryForNode(f, "유즈선배"), null);
  const links = JSON.parse(JSON.stringify(linkChanges(b, f)));   // 저장했다 읽은 것처럼
  assert.ok(links.length);
  f.emo.x = { from: "모모이", to: "{{user}}", tags: { trust: 3 }, log: [] };
  f.scenes.push({ id: "s3", who: ["모모이"], at: 3 });
  undoLinks(f, links);
  assert.deepEqual(f.rels, b.rels); assert.deepEqual(f.emo, { ...b.emo, x: f.emo.x });
  assert.deepEqual(f.scenes, [...b.scenes, { id: "s3", who: ["모모이"], at: 3 }]);
});
test("되돌리기: 두 사람의 겹친 감정·관계가 합쳐졌어도 둘로 돌아온다", () => {
  const f = make(); f.emo.k = { from: "유즈", to: "{{user}}", tags: { trust: 2 }, log: [] };
  const b = JSON.parse(JSON.stringify(f));
  applyEntryMerge(f, entryForNode(f, "유즈"), entryForNode(f, "유즈선배"), null);
  undoLinks(f, linkChanges(b, f));
  assert.deepEqual([f.rels, f.emo, f.scenes], [b.rels, b.emo, b.scenes]);
});
test("예전 백업(links 없음)은 그대로 둔다", () => { const f = make(), b = JSON.stringify(f); undoLinks(f, undefined); assert.equal(JSON.stringify(f), b); });
