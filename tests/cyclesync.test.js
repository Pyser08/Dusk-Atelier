import test from "node:test";
import assert from "node:assert/strict";
import { applyCycleEvents, editCycleDoc, advanceCycleDates } from "../src/data/cyclesync.js";
import { cycleFrom } from "../src/engine/recorder.js";
import { parseCycleBody, formatCycleBody, nextCycleState, CYCLE_HEADING } from "../src/engine/pot/cycle-tracking.js";

const scopeWith = (st) => ({ revision: 1, documents: { d: { id: "d", type: "Character", title: "민지", aliases: [], sections: [{ id: "s", heading: CYCLE_HEADING, body: formatCycleBody(st) }] } } });

test("생리 시작이 보이면 그날을 기준일로, 이미 생리 기간이면 그대로", () => {
  const sc = scopeWith({ length: 28, start: "2026-03-01", date: "2026-03-15", conception: "", partner: "", known: false, birth: "" });
  const r = applyCycleEvents(sc, [{ name: "민지", period: true }]);
  assert.deepEqual(r.changed, ["민지"]);
  assert.equal(parseCycleBody(r.scope.documents.d.sections[0].body).start, "2026-03-15");
  const same = scopeWith({ length: 28, start: "2026-03-13", date: "2026-03-15", conception: "", partner: "", known: false, birth: "" });
  assert.equal(applyCycleEvents(same, [{ name: "민지", period: true }]).changed.length, 0);
});

test("유산이 보이면 임신을 지우고 새 주기", () => {
  const sc = scopeWith({ length: 28, start: "2026-01-01", date: "2026-03-15", conception: "2026-01-15", partner: "도윤", known: true, birth: "" });
  const st = parseCycleBody(applyCycleEvents(sc, [{ name: "민지", loss: true }]).scope.documents.d.sections[0].body);
  assert.equal(st.conception, ""); assert.equal(st.start, "2026-03-15");
});

test("기록기 줄: period·loss·outside(다섯 번에 한 번만 피임 안 함)", () => {
  const r = cycleFrom("woman|민지\nperiod|민지\nloss|수아\nsex|민지|도윤|outside", [{ name: "민지" }, { name: "수아" }], () => 0.9);
  assert.equal(r[0].period, true); assert.equal(r[0].sex[0].contraception, "used");
  assert.equal(r[1].loss, true);
  assert.equal(cycleFrom("sex|민지|도윤|outside", [{ name: "민지" }], () => 0.1)[0].sex[0].contraception, "none");
});

test("women| 줄: 이름들로 여성 표시, none이면 아무도 없음", () => {
  const r = cycleFrom("women|민지, 수아\nsex|민지|도윤|none", [{ name: "민지" }, { name: "수아" }]);
  assert.deepEqual(r.map((x) => x.name), ["민지", "수아"]);
  assert.equal(cycleFrom("women|none", []).length, 0);
});

test("맞춘 문서는 직전 자동 기록 이력의 after도 같이 고쳐 되돌리기 충돌을 막음", async () => {
  const { restoreWikiHistoryBatch } = await import("../src/engine/pot/wiki-schema.js");
  const sc = scopeWith({ length: 28, start: "2026-03-01", date: "2026-03-15", conception: "", partner: "", known: false, birth: "" });
  const doc = sc.documents.d;
  sc.history = [{ id: "h1", kind: "update", documentId: "d", before: null, after: structuredClone(doc), at: "2026-03-15T00:00:00.000Z" }];
  const r = applyCycleEvents(sc, [{ name: "민지", period: true }]);
  assert.deepEqual(r.scope.history.at(-1).after, r.scope.documents.d);
  assert.deepEqual(sc.history[0].after, doc);   // 원본은 그대로
  // 이력 형식 검사를 거치는 실제 되돌리기와 같은 조건(현재 문서 == 이력 after)
  assert.equal(JSON.stringify(r.scope.documents.d), JSON.stringify(r.scope.history.at(-1).after));
  void restoreWikiHistoryBatch;
});

test("신고 #371: 인물별 추적을 끄면 해당 인물만 계산과 날짜 갱신을 멈춘다", () => {
  const initial = { length: 29, start: "2026-03-01", date: "2026-03-15", conception: "" };
  let scope = scopeWith(initial);
  scope.documents.b = { ...scope.documents.d, id: "b", title: "수아" };
  scope = editCycleDoc(scope, "d", (state) => ({ ...state, paused: true })).scope;
  const stopped = parseCycleBody(scope.documents.d.sections[0].body);
  assert.equal(stopped.paused, true);
  assert.equal(nextCycleState(stopped, { woman: true, sex: [] }, "2026-03-16"), null);
  assert.deepEqual(applyCycleEvents(scope, [{ name: "민지", period: true }]).changed, []);
  assert.deepEqual(advanceCycleDates(scope, "2026-03-16").changed, ["수아"]);
  scope = editCycleDoc(scope, "d", (state) => ({ ...state, paused: false })).scope;
  assert.deepEqual(advanceCycleDates(scope, "2026-03-16").changed, ["민지", "수아"]);
});

test("신고 #371: 주기를 기록하기 전에도 해당 인물만 추적을 끌 수 있다", () => {
  const scope = scopeWith({ length: 28 });
  scope.documents.d.sections = [];
  const result = editCycleDoc(scope, "d", (state) => ({ ...(state ?? { length: 28 }), paused: true }), { create: true });
  assert.deepEqual(result.changed, ["민지"]);
  assert.equal(parseCycleBody(result.scope.documents.d.sections[0].body).paused, true);
});
