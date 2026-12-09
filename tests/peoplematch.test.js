// 12-06 신고: 성인 프로필 묶음에서 ‘답에 이 인물이 없어요’ — 모델이 이름을 조금 다르게 적었다.
import test from "node:test";
import assert from "node:assert/strict";
import { matchPeopleReply } from "../src/engine/peoplematch.js";

const P = [{ id: "a", name: "백예원" }, { id: "b", name: "한서준", aliases: ["서준"] }];
test("정확히 같은 이름", () => { const m = matchPeopleReply([{ name: "한서준" }, { name: "백예원" }], P); assert.equal(m.get("a").name, "백예원"); assert.equal(m.get("b").name, "한서준"); });
test("괄호·호칭·성 빼기·별칭", () => {
  const m = matchPeopleReply([{ name: "백예원(예원)" }, { name: "서준" }], P);
  assert.equal(m.get("a").name, "백예원(예원)"); assert.equal(m.get("b").name, "서준");
  assert.equal(matchPeopleReply([{ name: "예원 씨" }, { name: "한서준" }], P).get("a").name, "예원 씨");
});
test("이름이 전혀 달라도 수가 같으면 남은 것끼리 순서대로", () => {
  const m = matchPeopleReply([{ name: "Baek Yewon" }, { name: "한서준" }], P);
  assert.equal(m.get("a").name, "Baek Yewon");
});
test("수가 다르면 억지로 맞추지 않는다", () => {
  const m = matchPeopleReply([{ name: "Baek Yewon" }], P);
  assert.equal(m.has("a"), false);
});
test("신고 #121: {{user}} 칸은 user·유저로 적어도, 한 명만 남으면 이름이 달라도 맞춘다", () => {
  const m = matchPeopleReply([{ name: "Damian Thorne", nsfw: {} }, { name: "가춘운", nsfw: {} }, { name: "User", nsfw: {} }], [{ id: "a", name: "데미안 쏜" }, { id: "b", name: "가춘운" }, { id: "u", name: "{{user}}" }]);
  assert.equal(m.get("u")?.name, "User"); assert.equal(m.get("a")?.name, "Damian Thorne"); assert.equal(m.get("b")?.name, "가춘운");
});
