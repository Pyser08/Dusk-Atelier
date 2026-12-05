// 12-05 임신 상태 직접 바꾸기: 위키 '월경·임신' 칸 글로 왕복해도 그대로 읽히는지
import test from "node:test";
import assert from "node:assert/strict";
import { editPregnancy, pregWeeks } from "../src/engine/pregedit.js";
import { parseCycleBody, formatCycleBody } from "../src/engine/pot/cycle-tracking.js";

const base = { length: 28, start: "2026-03-01", date: "2026-03-20", conception: "", partner: "", known: false, birth: "" };
const round = (st) => parseCycleBody(formatCycleBody(st));

test("임신으로: 이야기 날짜에서 주차만큼 거슬러 수정일을 정하고, 글로 저장해도 같은 주차", () => {
  const st = editPregnancy(base, "preg", { weeks: 10, partner: "현우", known: true });
  assert.equal(st.conception, "2026-01-09");
  assert.equal(pregWeeks(st), 10);
  const back = round(st);
  assert.equal(back.conception, "2026-01-09"); assert.equal(back.partner, "현우"); assert.equal(back.known, true);
  assert.match(formatCycleBody(st), /임신 10주/);
  assert.equal(base.conception, "", "원래 상태는 그대로");
});

test("주차 바꾸기·범위: 0~40주로 자르고, 상대 이름의 · 와 줄바꿈은 지운다", () => {
  const st = editPregnancy(base, "preg", { weeks: 99, partner: "현우·민수\n" });
  assert.equal(pregWeeks(st), 40); assert.equal(st.partner, "현우 민수");
  assert.equal(pregWeeks(editPregnancy(st, "preg", { weeks: 3 })), 3);
  assert.equal(editPregnancy(st, "preg", { weeks: 3 }).partner, "현우 민수", "주차만 바꾸면 상대는 그대로");
});

test("출산: 임신을 지우고 최근 출산·6주 뒤 새 주기 / 유산·아님: 그날부터 새 주기", () => {
  const p = editPregnancy(base, "preg", { weeks: 39, partner: "현우" });
  const b = editPregnancy(p, "birth");
  assert.equal(b.conception, ""); assert.equal(b.birth, "2026-03-20"); assert.equal(b.start, "2026-05-01");
  assert.match(formatCycleBody(b), /최근 출산: 2026-03-20/); assert.match(formatCycleBody(b), /출산 후 회복 중/);
  const l = editPregnancy(p, "loss");
  assert.equal(l.conception, ""); assert.equal(l.partner, ""); assert.equal(l.start, "2026-03-20"); assert.equal(l.birth, "");
  assert.deepEqual(editPregnancy(base, "none"), base, "이미 임신 아님이면 그대로");
  assert.equal(editPregnancy(base, "birth"), null, "임신이 아닌데 출산은 못 함");
});

test("본인이 앎/모름·상대만 바꾸기, 임신이 아니면 못 바꿈", () => {
  const p = editPregnancy(base, "preg", { weeks: 5 });
  assert.equal(editPregnancy(p, "known").known, true);
  assert.equal(editPregnancy(p, "known", { known: false }).known, false);
  assert.equal(editPregnancy(p, "partner", { partner: "민수" }).partner, "민수");
  assert.equal(editPregnancy(base, "known"), null);
});

test("이야기 날짜를 모르거나 주기 상태가 없으면 바꾸지 않는다", () => {
  assert.equal(editPregnancy({ ...base, date: "" }, "preg", { weeks: 4 }), null);
  assert.equal(editPregnancy(null, "preg"), null);
  assert.equal(editPregnancy({ ...base, length: 5 }, "preg"), null);
});
