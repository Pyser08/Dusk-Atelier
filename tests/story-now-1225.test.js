// 12-25 점검: 장면이 이어지며 날짜가 넘어가도(2.7.0 nowWhen·day) 상태이상·흔적·여파·몸 계산은 장면이 시작한 날짜에 멈춰 있었다
import test from "node:test";
import assert from "node:assert/strict";
import { folderWhen } from "../src/engine/scenenow.js";
import { applyExtra, activeStatus, markAge } from "../src/engine/memextra.js";
import { rippleStage } from "../src/engine/ripple.js";
import { daysSince } from "../src/engine/fertility.js";
import { stepUserCycle } from "../src/engine/usercycle.js";
import { USER_NSFW_ID } from "../src/engine/usernsfw.js";
import { cycleContract } from "../src/engine/pot/cycle-tracking.js";
import { dropSaid } from "../src/engine/storytime.js";
const F = (scenes) => ({ scenes, extra: {}, cursor: { at: 20 } });

test("이어지는 장면의 날짜가 지금 날짜다", () => {
  assert.equal(folderWhen(F([{ id: "a", at: 3, when: "2025-03-02 14:00", nowWhen: "2025-03-05 09:00" }])), "2025-03-05 09:00");
  assert.equal(folderWhen(F([{ id: "a", at: 3, when: "2025-03-02 14:00" }, { id: "b", at: 9, when: "아침", day: "2025-03-04" }])).slice(0, 10), "2025-03-04");
  assert.equal(folderWhen(F([{ id: "a", at: 3, when: "2025-03-02 14:00" }, { id: "b", at: 9, when: "밤" }])).slice(0, 10), "2025-03-02", "새 장면에 시각만 있으면 앞 장면의 날짜를 이어 쓴다");
});
test("날짜를 모르는 이야기·잊힌 장면은 예전 그대로", () => {
  assert.equal(folderWhen(F([{ id: "a", at: 3, when: "늦은 밤" }])), "늦은 밤"); assert.equal(folderWhen(F([])), ""); assert.equal(folderWhen(null), "");
  assert.equal(folderWhen(F([{ id: "a", at: 3, when: "2025-03-02" }, { id: "b", at: 9, when: "2025-04-01", orphan: true }])), "2025-03-02");
});
test("사흘짜리 상태이상은 날짜가 넘어가면 며칠째인지 늘고 끝난다", () => {
  const sc = { id: "a", at: 3, when: "2025-03-02 14:00" }, f = F([sc]);
  applyExtra(f, [{ kind: "status", name: "하나", effect: "감기", lv: 2, days: 3 }], { turn: 20, when: folderWhen(f) });
  sc.nowWhen = "2025-03-04 10:00"; assert.equal(markAge(f.extra.status[0], 21, folderWhen(f)), 2); assert.equal(activeStatus(f.extra.status, 21, folderWhen(f)).length, 1);
  sc.nowWhen = "2025-03-09 10:00"; assert.equal(activeStatus(f.extra.status, 22, folderWhen(f)).length, 0);
  assert.notEqual(rippleStage({ at: 20, when: "2025-03-02", days: 2, lv: 2 }, 22, folderWhen(f)), rippleStage({ at: 20, when: "2025-03-02", days: 2, lv: 2 }, 22, "2025-03-02"));
  assert.ok(daysSince(20, "2025-03-02 14:00", 22, folderWhen(f)) > 6);
});
test("대사 속 약속 날짜로는 몸(월경) 날짜가 넘어가지 않고, 지문·상태 줄 날짜로는 넘어간다", () => {
  const f = { gender: { [USER_NSFW_ID]: { by: "user", g: "f" } }, scenes: [] }, D = () => f.userCycle.state.date;
  stepUserCycle(f, { text: "[2025년 3월 2일 14:00]\n하나가 웃었다.", at: 1 }); assert.equal(D(), "2025-03-02");
  stepUserCycle(f, { text: "하나가 달력을 넘겼다.\n\"5월 20일에 바다 가자! 약속이야.\"", at: 3 }); assert.equal(D(), "2025-03-02");
  stepUserCycle(f, { text: "[2025년 3월 4일 09:00]\n\"일어났어?\"", at: 5 }); assert.equal(D(), "2025-03-04");
});
test("인물 위키의 월경 기록도 대사 속 날짜를 쓰지 않는다", async () => {
  const src = await (await import("node:fs/promises")).readFile(new URL("../src/engine/pot/writer-prompt.js", import.meta.url), "utf8"); assert.match(src, /cycleContract\(settings,\s*dropSaid\(rpText\)/);
  const S = { features: { openness: { cycle: true } }, sexualDesireEnabled: true }; assert.equal(cycleContract(S, dropSaid("\"5월 20일에 가자\"\n[2025년 3월 4일 09:00]"), null).date, "2025-03-04");
});
