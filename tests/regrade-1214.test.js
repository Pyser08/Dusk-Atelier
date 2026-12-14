// 12-14 등급 다시 매기기: 쌓인 B를 나누되 사용자가 손댄 것·기록 수·글은 그대로, 되돌리기 가능
import test from "node:test";
import assert from "node:assert/strict";
import { regradePlan, applyRegrade, undoRegrade, REGRADE_BATCH } from "../src/engine/regrade.js";
import { pruneRecords } from "../src/engine/memorygrade.js";
import { regradeFolder } from "../src/data/regrade.js";

const rec = (id, act, o = {}) => ({ id, act, g: "B", score: 6, p: null, s: null, r: null, at: Number(id.slice(1)), at_ms: 1, user: false, pin: false, orphan: false, ...o });
const make = () => ({ people: {
  a: { name: "가나", records: [rec("r1", "약속했다"), rec("r2", "고백했다"), rec("r3", "손댄 것", { user: true }), rec("r4", "고정", { pin: true, g: "A" }), rec("r5", "고아", { orphan: true })] },
  b: { name: "다라", records: [rec("r6", "약속했다", { at: 1 }), rec("r7", "속성", { side: true, g: "D" }), rec("r8", "출산", { cycle: "birth:1", g: "EX" })] } } });
const storeOf = (f, settings = {}) => ({ updateFolder: async (_a, _b, fn) => fn(f, { settings }) });
const answer = (fn) => async (_l, _api, msgs) => JSON.stringify({ items: JSON.parse(msgs[1].content).items.map((x) => ({ id: x.id, g: fn(x.text) })) });

test("같은 글은 한 번만 묻고, 손댄 기록·고정·속성·자동 사건·고아는 뺀다", () => {
  const p = regradePlan(make());
  assert.deepEqual(p.items.map((x) => x.act), ["가나, 다라: 약속했다", "가나: 고백했다"]);
  assert.equal(p.records, 3); assert.equal(p.keep, 3); assert.equal(p.calls, 1);
});
test("매기고 되돌린다 — 매긴 뒤 직접 고친 기록은 되돌리지 않는다", async () => {
  const f = make(), was = structuredClone(f), r = await regradeFolder({}, { store: storeOf(f), plan: regradePlan(f), ask: answer((t) => (t.includes("고백") ? 5 : 0)) });
  assert.deepEqual(f.people.a.records.map((x) => x.g), ["D", "S", "B", "A", "B"]); assert.equal(f.people.b.records[0].g, "D"); assert.equal(f.people.b.records[2].g, "EX");
  assert.equal(r.graded, 3); assert.equal(r.changed, 3); assert.deepEqual(r.count, { D: 2, S: 1 });
  const g = structuredClone(f); assert.equal(undoRegrade(g), 3); assert.deepEqual(g, was);
  f.people.a.records[1].g = "EX"; f.people.a.records[1].user = true; assert.equal(undoRegrade(f), 2); assert.equal(f.people.a.records[1].g, "EX");
});
test("중간에 실패해도 받은 몫은 남고, 다시 누르면 남은 것만 묻는다", async () => {
  const f = { people: { a: { name: "가", records: Array.from({ length: REGRADE_BATCH + 5 }, (_, i) => rec("r" + i, "일 " + i)) } } }; let n = 0;
  const ok = answer(() => 2), r = await regradeFolder({}, { store: storeOf(f), plan: regradePlan(f), ask: async (...a) => { if (n++) throw new Error("멈춤"); return ok(...a); } });
  assert.equal(r.graded, REGRADE_BATCH); assert.equal(r.error.message, "멈춤");
  const p = regradePlan(f); assert.equal(p.records, 5); assert.equal(p.again, false);
  await regradeFolder({}, { store: storeOf(f), plan: p, ask: ok }); assert.equal(regradePlan(f).again, true);
  await assert.rejects(regradeFolder({}, { store: storeOf(f), plan: regradePlan(f), ask: async () => "모르겠어요" }));
});
test("한도를 넘는 인물: D·C로 내리지 않아 저장할 때 지워지는 기록이 없다(올리는 건 한다)", () => {
  const f = { people: { a: { name: "가", records: Array.from({ length: 30 }, (_, i) => rec("r" + i, "일 " + i)) } } };
  const r = applyRegrade(f, new Map(f.people.a.records.map((x, i) => [x.act, i ? { g: "D", score: 2 } : { g: "S", score: 8 }])), { cap: 20 });
  assert.equal(pruneRecords(f.people.a.records, 20).length, 30); assert.equal(f.people.a.records[0].g, "S"); assert.equal(r.held, 29); assert.equal(undoRegrade(f), 1);
});
test("그 사이 글이 바뀐 기록은 그대로 둔다", () => {
  const f = make(), p = regradePlan(f); f.people.a.records[0].act = "바뀐 글";
  applyRegrade(f, new Map(p.items.map((x) => [x.key, { g: "C", score: 4 }]))); assert.equal(f.people.a.records[0].g, "B"); assert.equal(f.people.b.records[0].g, "C");
});
