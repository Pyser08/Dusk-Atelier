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
