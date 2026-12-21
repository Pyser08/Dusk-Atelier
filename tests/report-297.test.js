import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceCycleDates } from "../src/data/cyclesync.js";
import { formatCycleBody, parseCycleBody } from "../src/engine/pot/cycle-tracking.js";

const doc = (id, body) => ({ id, type: "Character", title: id, aliases: [], sections: [{ id: "s1", heading: "월경·임신", body, provenance: { slotId: "cycle.state" } }] });
const scope = (body) => ({ documents: { a: doc("a", body) } });

test("신고 #297: 기록이 실패해도 주기 날짜가 이야기 날짜를 따라간다", () => {
  const body = formatCycleBody({ length: 28, start: "2026-04-01", date: "2026-04-10", conception: "", partner: "", known: false, birth: "" });
  const r = advanceCycleDates(scope(body), "2026-04-16");
  assert.deepEqual(r.changed, ["a"]);
  const st = parseCycleBody(r.scope.documents.a.sections[0].body);
  assert.equal(st.date, "2026-04-16");
  assert.equal(st.start, "2026-04-01");
  assert.equal(st.conception, "");
});

test("신고 #297: 앞 날짜·1년 넘게 뛴 날짜는 건너뛴다", () => {
  const body = formatCycleBody({ length: 28, start: "2026-04-01", date: "2026-04-10", conception: "", partner: "", known: false, birth: "" });
  assert.deepEqual(advanceCycleDates(scope(body), "2026-04-05").changed, []);
  assert.deepEqual(advanceCycleDates(scope(body), "2028-04-05").changed, []);
  assert.deepEqual(advanceCycleDates(scope(body), "").changed, []);
});
