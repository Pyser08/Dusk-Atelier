import test from "node:test";
import assert from "node:assert/strict";
import { advanceNow, clockOf, dayShiftOf, DAWN_ONLY, nowText, setWhen } from "../src/engine/scenenow.js";
import { applyAnalysis } from "../src/engine/memoryapply.js";
import { sceneOf } from "../src/engine/scenepanel.js";
import { storyDateOf } from "../src/engine/storydate.js";
test("#19 같은 장면이 이어져도 시간이 흐른다", () => {
  const f = { people: {}, scenes: [], open: [], rels: {} };
  const go = (at, when, changed, storyDate = "") => applyAnalysis(f, { people: [], scene: { sum: "s", facts: [], place: "방", when, who: [], changed } }, { at, mid: "m" + at, h: "h" + at }, { storyDate });
  go(1, "20:00", true, "2026-03-02"); go(3, "21:30", false);
  assert.equal(f.scenes.length, 1); assert.equal(f.scenes[0].when, "2026-03-02 20:00");
  let s = sceneOf("", f); assert.deepEqual([s.date, s.time], ["2026-03-02", "21:30"]);
  go(5, "", false); assert.equal(sceneOf("", f).time, "21:30", "시각이 없으면 그대로");
  go(7, "10:00", false); assert.equal(sceneOf("", f).time, "21:30", "회상으로 뒤로 가지 않음");
  go(9, "아침 8시", false, "2026-03-03"); s = sceneOf("", f); assert.deepEqual([s.date, s.time], ["2026-03-03", "08:00"], "날짜도 넘어감");
});
test("#19 자정 넘김·한국어 시각", () => {
  const s = { when: "2026-03-02 23:50" }; assert.ok(advanceNow(s, "00:30")); assert.equal(s.nowWhen, "2026-03-03 00:30", "12-25: 자정을 넘기면 날짜도 다음 날");
  assert.equal(clockOf("밤 9시 반"), "21:30"); assert.equal(clockOf("오후 3시"), "15:00"); assert.equal(clockOf("14시 5분"), "14:05"); assert.equal(clockOf("저녁"), "19:00"); assert.equal(clockOf("밤 2시"), "02:00");
});
// 12-25: 글에 날짜 숫자가 없으면 날짜(와 날씨)가 첫날에 멈춰 있던 것
const story = (f = { people: {}, scenes: [], open: [], rels: {} }) => ({ f, go(at, text, when, changed) { applyAnalysis(f, { people: [], scene: { sum: "s", facts: [], place: "방", when, who: [], changed } }, { at, mid: "m" + at, h: "h" + at }, { storyDate: storyDateOf(text, f), dayShift: dayShiftOf(text) }); const s = sceneOf("", f); return `${s.date} ${s.time}`; } });
test("12-25 날짜 숫자가 없어도 밤 → 아침, 다음 날, 사흘 뒤에 날짜가 넘어가고 날씨 예보도 따라간다", () => {
  const { f, go } = story();
  assert.equal(go(1, "2024년 3월 2일 저녁, 둘은 만났다.", "저녁", true), "2024-03-02 19:00");
  assert.equal(go(3, "밤이 깊었다.", "밤 11시", false), "2024-03-02 23:00");
  assert.equal(go(5, "시계가 새벽 1시를 가리켰다.", "새벽 1시", false), "2024-03-03 01:00");
  assert.equal(go(7, "아직 둘은 깨어 있었다.", "밤", false), "2024-03-03 01:00", "새벽의 ‘밤’은 같은 밤");
  assert.equal(go(9, "다음 날 아침, 햇살이 들었다.", "아침", true), "2024-03-03 08:00", "새벽에 이미 넘어간 날을 또 넘기지 않는다");
  assert.equal(go(11, "해가 졌다.", "밤 10시", true), "2024-03-03 22:00");
  assert.equal(go(13, "이튿날, 비가 그쳤다.", "아침", true), "2024-03-04 08:00");
  assert.equal(go(15, "사흘 뒤, 그는 돌아왔다.", "낮", true), "2024-03-07 13:00");
  assert.equal(sceneOf("", f).forecast.days[0].half.length > 0, true); assert.equal(f.scenes.at(-1).when, "낮", "AI가 적은 글은 그대로");
  assert.equal(go(17, "2024년 3월 6일 아침이 밝았다.", "아침", true), "2024-03-06 08:00", "적힌 날짜가 셈한 날짜를 이긴다");
});
test("12-25 대사 속 날짜는 오늘 날짜가 아니고, 앞질러 간 날짜는 상태 줄이 바로잡는다", () => {
  const { f, go } = story(); go(1, "2024년 3월 2일 저녁이었다.", "저녁", true);
  assert.equal(go(3, "\"6월 3일까지 내면 돼.\"\n그가 웃었다.", "저녁", false), "2024-03-02 19:00");
  assert.equal(sceneOf("“6월 3일까지 내면 돼.”", f).date, "2024-03-02", "화면 상태창도");
  f.scenes[0].iso = "2024-06-03"; f.scenes[0].when = "2024-06-03 저녁";   // 예전 판에서 이미 굳은 채팅
  assert.equal(go(5, "[2024년 3월 8일 | 09:00 | 카페]\n커피 향이 났다.", "아침 9시", true), "2024-03-08 09:00");
  assert.equal(go(7, "[2024년 3월 9일 | 10:00 | 집]\n쉬었다.", "아침 10시", true), "2024-03-09 10:00", "그 뒤로도 이어진다");
});
test("12-25 같은 응답을 다시 기록해도 날짜가 두 번 넘어가지 않는다", () => {
  const { go } = story(); go(1, "2024년 3월 2일 밤이었다.", "밤 11시", true);
  for (let i = 0; i < 3; i++) assert.equal(go(3, "사흘 뒤 아침이었다.", "아침 9시", false), "2024-03-05 09:00");
  assert.equal(go(3, "둘은 말없이 걸었다.", "", false), "2024-03-02 23:00", "리롤한 답이 다르면 앞의 시각에서 다시");
});
test("12-25 날이 지났다는 말만 읽는다: 약속·예정·회상·대사는 아니다", () => {
  for (const [t, n] of [["다음 날 아침이 되었다.", 1], ["이틀이 지났다.", 2], ["그로부터 일주일 후, 편지가 왔다.", 7], ["3일 뒤 그들은 떠났다.", 3], ["두 달 뒤, 봄이 왔다.", 60], ["2주 후.", 14], ["The next morning, she woke up.", 1], ["Three days later, he returned.", 3], ["A few days later, it rained.", 3], ["날이 밝았다.", DAWN_ONLY],
    ["다음 날 만나기로 했다.", 0], ["사흘 뒤에 시험이 있을 예정이다.", 0], ["\"사흘 뒤에 봐.\" 그가 말했다.", 0], ["그는 사흘 만에 일어났다.", 0], ["다음 날씨를 확인했다.", 0], ["3년 전, 겨울이었다.", -1], ["", 0]]) assert.equal(dayShiftOf(t), n, t);
});
test("12-25 화면의 ‘지금’은 이어진 날짜를 보여 주고, 직접 고친 날짜가 이긴다", () => {
  const { f, go } = story(); go(1, "2024년 3월 2일 밤이었다.", "밤 11시", true); go(3, "새벽 1시였다.", "새벽 1시", false); assert.equal(nowText(f, f.scenes.at(-1)), "2024-03-03 01:00");
  go(5, "이틀 뒤였다.", "아침", true); assert.equal(nowText(f, f.scenes.at(-1)), "2024-03-05 아침");
  setWhen(f.scenes.at(-1), "2024-03-04 저녁"); assert.equal(nowText(f, f.scenes.at(-1)), "2024-03-04 저녁"); assert.equal(sceneOf("", f).date, "2024-03-04");
  assert.equal(go(7, "다음 날, 비가 왔다.", "아침", true), "2024-03-05 08:00", "고친 날짜에서 이어진다"); assert.equal(storyDateOf("2024년 3월 6일이었다.", f), "2024-03-06");
});
