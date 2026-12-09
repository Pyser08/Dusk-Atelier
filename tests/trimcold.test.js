import test from "node:test";
import assert from "node:assert/strict";
import { storyBlock, STORY_MARK, trimCovered } from "../src/engine/historytrim.js";

const chat = (turns) => { const m = []; for (let i = 0; i < turns; i++) m.push({ role: "user", data: `내 말 ${i} 입니다 길게 길게` }, { role: "char", data: `응답 ${i} 입니다 길게 길게 길게` }); return m; };
test("줄거리 블록: 경계까지 장면만 시간순, 같은 입력이면 같은 글", () => {
  const sc = [{ at: 30, sum: "둘째", iso: "2026-03-03", place: "도서관" }, { at: 5, sum: "첫 만남", when: "3월 2일", place: "교실" }, { at: 80, sum: "나중" }, { at: 7, sum: "", place: "x" }, { at: 9, sum: "고아", orphan: true }];
  const t = storyBlock(sc, 40);
  assert.ok(t.startsWith(STORY_MARK));
  assert.ok(t.indexOf("첫 만남") < t.indexOf("둘째")); assert.ok(!t.includes("나중")); assert.ok(!t.includes("고아"));
  assert.equal(storyBlock(sc, 40), t); assert.equal(storyBlock(sc, -1), ""); assert.equal(storyBlock([], 40), "");
});
test("trimCovered가 정해 준 경계를 씀", () => {
  const msgs = chat(30), req = msgs.map((m) => ({ role: m.role === "char" ? "assistant" : "user", content: m.data }));
  const a = trimCovered(req, msgs, { keepTurns: 10, step: 10, coveredAt: 59, until: 9 });
  assert.equal(a.dropped, 10);
});
