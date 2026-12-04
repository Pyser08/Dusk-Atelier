import test from "node:test";
import assert from "node:assert/strict";
import { lexicalHits, echoHit, shapeOf, orderHit, detectQuirks, longestOverlap } from "../src/engine/quirks.js";

test("낱말 버릇: 여러 응답에 걸쳐 반복될 때만 걸림", () => {
  const rs = ["그는 안경을 치켜올렸다.", "평범한 응답", "다시 안경을 고쳐 썼다. 안경을 밀어 올리며"];
  assert.deepEqual(lexicalHits(rs).map((h) => h.id), ["glasses"]);
  assert.equal(lexicalHits(["안경을 치켜 안경을 치켜 안경을 치켜"]).length, 0); // 한 응답만
});

test("밈은 현대 배경 단서가 있으면 넘어감", () => {
  const rs = ["현기증 난다", "아 현기증 난다", "현기증 난다고"];
  assert.equal(lexicalHits(rs).length, 1);
  assert.equal(lexicalHits(rs, undefined, "배경: 현대 서울, 지하철").length, 0);
});

test("메아리: 내 입력을 길게 되풀이하면 걸림(공백 무시)", () => {
  const input = "나는 조용히 창문을 열고 밤하늘을 올려다보았다";
  assert.ok(echoHit("당신은 조용히 창문을 열고 밤하늘을 올려다보았다. 그녀가 웃었다.", input));
  assert.equal(echoHit("그녀가 창문 쪽을 보며 웃었다.", input), null);
  assert.equal(longestOverlap("", "abc"), "");
});

test("순서 고정: 같은 문단 모양이 3번 연속", () => {
  const r = "지문\n\n\"대사\"\n\n지문";
  assert.equal(shapeOf(r), "NDN");
  assert.ok(orderHit([r, r, r]));
  assert.equal(orderHit([r, r, "\"대사\"\n지문\n지문"]), null);
  assert.equal(orderHit(["a\nb", "a\nb", "a\nb"]), null); // 너무 짧음
});

test("쉬는 턴·최대 3줄", () => {
  const rs = ["안경을 치켜", "안경을 치켜 태블릿", "안경을 고쳐 태블릿 꼬리가 살랑", "꼬리가 붕붕 소파를 팡팡", "소파를 팡팡 꼬리가 흔들", "소파를 톡톡 태블릿"];
  const all = detectQuirks({ responses: rs, turn: 10 });
  assert.equal(all.length, 3);
  const rested = detectQuirks({ responses: rs, turn: 10, rested: { tablet: 8, tail: 5 } });
  assert.ok(!rested.some((h) => h.id === "tablet"));
  assert.ok(rested.some((h) => h.id === "tail"));
});

test("사용자 사전: 잘못된 정규식은 무시", () => {
  const dict = [{ id: "bad", name: "x", pattern: "(" }, { id: "u", name: "흠", pattern: "흠+", hint: "h" }];
  assert.deepEqual(detectQuirks({ responses: ["흠", "흠흠", "흐음 흠"], dict }).map((h) => h.id), ["u"]);
});

import { quirkInject, QUIRK_TITLE } from "../src/engine/quirks.js";
test("주입: 이번 내 입력은 빼고 직전 응답·그 앞 입력으로 판단, 같은 턴 리롤은 다시 넣음", () => {
  const u = (t) => ({ user: true, text: t }), a = (t) => ({ user: false, text: t });
  const msgs = [u("x"), a("안경을 치켜"), u("y"), a("안경을 고쳐"), u("z"), a("안경을 밀어"), u("새 입력 안경을 치켜 안경을 치켜")];
  const t1 = quirkInject(msgs, { key: "k", turn: 7 });
  assert.ok(t1.startsWith(QUIRK_TITLE) && /glasses|gadgets/.test(t1));
  assert.equal(quirkInject(msgs, { key: "k", turn: 7 }), t1);       // 리롤
  assert.equal(quirkInject(msgs, { key: "k", turn: 8 }), "");       // 쉬는 턴
  assert.equal(quirkInject(msgs, { key: "k", turn: 11 }), t1);
  assert.equal(quirkInject(msgs, { on: false }), "");
  const echo = [u("나는 조용히 창문을 열고 밤하늘을 올려다보았다"), a("당신은 조용히 창문을 열고 밤하늘을 올려다보았다."), u("다음")];
  assert.match(quirkInject(echo, { turn: 1 }), /restate/);
});

import { echoCover } from "../src/engine/quirks.js";
test("메아리: 말을 조금 바꿔 되풀이해도 걸림, 짧은 입력·다른 내용은 아님", () => {
  const input = "나는 창밖의 달을 올려다보며 \"고향 생각 안 나?\"라고 물었다.";
  assert.ok(echoHit("당신은 창밖의 달을 올려다보며 고향 생각이 안 나냐고 물었다.\n\n\"…가끔은.\"", input));
  assert.equal(echoHit("서진은 잔을 내려놓고 오래 말이 없었다. \"…가끔은.\"", input), null);
  assert.equal(echoCover("안녕 안녕", "안녕"), 0);
});
test("꼬리 버릇: 사이에 말이 끼어도 걸림", () => {
  assert.equal(lexicalHits(["꼬리가 미친 듯이 흔들렸다", "꼬리가 프로펠러처럼", "꼬리가 살랑살랑"])[0].id, "tail");
});

test("점검 보고 #83: overlapAtLeast는 표 계산과 같은 답(기준 길이 이상일 때)", async () => {
  const { overlapAtLeast } = await import("../src/engine/quirks.js");
  const inp = "그녀는 천천히 문을 열고 방 안으로 걸어 들어갔다 그리고 창밖을 보았다";
  const res = "답: 그녀는 천천히 문을 열고 방 안으로 걸어 들어갔다. 다른 이야기";
  assert.equal(overlapAtLeast(res, inp, 18), longestOverlap(res, inp));
  assert.equal(overlapAtLeast("짧은 글", inp, 18), "");
});
