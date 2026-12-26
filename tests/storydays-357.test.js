// 신고 #357: 이야기에서 하루도 안 지났는데 상태이상의 남은 날이 턴마다 줄던 것
import test from "node:test"; import assert from "node:assert/strict";
import { applyAnalysis } from "../src/engine/memoryapply.js";
import { applyExtra, activeStatus, markAge, extraOf } from "../src/engine/memextra.js";
import { storyDays, folderWhen, dayShiftOf } from "../src/engine/scenenow.js";

import { applyRipple, rippleStage } from "../src/engine/ripple.js";

const mk = () => ({ people: {}, scenes: [], rel: {}, open: [], emo: {}, cursor: { at: 0 } });
const put = (f, at, when, { changed = false, text = "", storyDate = "" } = {}) => { applyAnalysis(f, { scene: { changed, sum: "장면", when, facts: [], who: [] }, people: [] }, { at, mid: "m" + at, h: "h" + at }, { dayShift: dayShiftOf(text), storyDate }); f.cursor = { at }; };
const hurt = (f, at, days = 10) => applyExtra(f, [{ kind: "status", name: "수아", effect: "다리 부상", lv: 2, days }], { turn: at, when: folderWhen(f) });
const left = (f) => { const x = extraOf(f).status[0]; return x ? x.days - markAge(x, f.cursor.at, folderWhen(f), storyDays(f)) : null; };

test("날짜가 없는 이야기: 같은 밤이 이어지면 메시지가 60개 쌓여도 남은 날이 그대로", () => {
  const f = mk(); put(f, 1, "밤 9시", { changed: true }); hurt(f, 1); assert.equal(left(f), 10);
  for (let at = 3; at <= 61; at += 2) put(f, at, at < 30 ? "밤 9시" : "밤 11시");
  assert.equal(left(f), 10);
});
test("장면이 바뀌어도 같은 날이면 그대로, 밤에서 아침이 되면 하루만 준다", () => {
  const f = mk(); put(f, 1, "오전 10시", { changed: true }); hurt(f, 1);
  put(f, 3, "오후 2시", { changed: true }); put(f, 5, "밤 10시", { changed: true }); assert.equal(left(f), 10);
  put(f, 7, "오전 8시", { changed: true }); assert.equal(left(f), 9);
  put(f, 9, "오전 9시"); put(f, 11, "오후 1시"); assert.equal(left(f), 9);
});
test("\"사흘 뒤\"는 사흘, 자정을 넘기면 하루. 같은 응답을 다시 적어도 두 번 세지 않는다", () => {
  const f = mk(); put(f, 1, "오후 2시", { changed: true }); hurt(f, 1);
  put(f, 3, "오후 3시", { text: "사흘 뒤, 비가 그쳤다." }); assert.equal(left(f), 7);
  put(f, 3, "오후 3시", { text: "사흘 뒤, 비가 그쳤다." }); assert.equal(left(f), 7, "다시 생성");
  put(f, 3, "오후 3시", { text: "그는 고개를 끄덕였다." }); assert.equal(left(f), 10, "날이 안 넘어간 글로 바뀌면 되돌아간다");
  put(f, 5, "밤 11시"); put(f, 7, "새벽 1시"); assert.equal(left(f), 9);
  put(f, 9, "새벽 2시"); assert.equal(left(f), 9);
});
test("다 나을 날이 되면 사라진다", () => {
  const f = mk(); put(f, 1, "오후 2시", { changed: true }); hurt(f, 1, 2);
  put(f, 3, "오전 9시", { changed: true, text: "일주일 뒤, 붕대를 풀었다." });
  assert.equal(activeStatus(extraOf(f).status, 3, folderWhen(f), storyDays(f)).length, 0);
});
test("날짜가 있는 이야기는 예전처럼 날짜로 센다", () => {
  const f = mk(); put(f, 1, "2026-03-02 14:00", { changed: true, storyDate: "2026-03-02" }); hurt(f, 1);
  for (let at = 3; at < 40; at += 2) put(f, at, "2026-03-02 16:00", { storyDate: "2026-03-02" }); assert.equal(left(f), 10);
  put(f, 41, "2026-03-05 09:00", { changed: true, storyDate: "2026-03-05" }); assert.equal(left(f), 7);
});
test("날짜 없이 걸린 상태이상도 나중에 날짜가 나오면 이어서 센다", () => {
  const f = mk(); put(f, 1, "밤 9시", { changed: true }); hurt(f, 1);
  put(f, 3, "2026-03-02 22:00", { storyDate: "2026-03-02" }); assert.equal(left(f), 10);
  put(f, 5, "2026-03-04 10:00", { changed: true, storyDate: "2026-03-04" }); assert.equal(left(f), 8);
});
test("이미 저장된 채팅(jumps 없음): 고친 뒤 바로 제 날수로 돌아온다", () => {
  const f = mk(); f.scenes = [{ id: "a", at: 1, when: "밤 9시", sum: "a" }, { id: "b", at: 41, when: "밤 11시", sum: "b" }]; f.cursor = { at: 47 };
  f.extra = { ...extraOf(f), status: [{ name: "수아", effect: "다리 부상", lv: 2, days: 10, at: 1, when: "밤 9시" }] }; assert.equal(left(f), 10);
});
test("시각도 날짜도 전혀 모르면 예전처럼 메시지 수로 센다", () => {
  const f = mk(); f.scenes = [{ id: "a", at: 1, when: "", sum: "a" }]; assert.equal(storyDays(f), null);
  assert.equal(markAge({ at: 1, when: "" }, 13, "", null), 2);
});
test("시각을 한 번도 안 적는 이야기는 새로 적은 채팅이어도 메시지 수로 세어, 상태이상이 영영 남지 않는다", () => {
  const f = mk(); put(f, 1, "", { changed: true }); hurt(f, 1, 1); assert.equal(storyDays(f), null);
  for (let at = 3; at <= 31; at += 2) put(f, at, "");
  assert.equal(activeStatus(extraOf(f).status, 31, folderWhen(f), storyDays(f)).length, 0);
});
test("사건의 여파도 이야기에서 날이 넘어간 만큼만 나아진다", () => {
  const f = mk(); put(f, 1, "밤 9시", { changed: true }); applyRipple(f, [{ kind: "ripple", where: "시장", what: "불이 났다", who: "", lv: 2, days: 10 }], { turn: 1, when: folderWhen(f) });
  for (let at = 3; at <= 61; at += 2) put(f, at, "밤 9시");
  const st = () => rippleStage(f.ripples[0], f.cursor.at, folderWhen(f), storyDays(f));
  assert.equal(st(), "fresh"); put(f, 63, "오전 9시", { changed: true, text: "닷새 뒤, 시장에 다시 사람이 모였다." }); assert.equal(st(), "linger");
});
