import test from "node:test";
import assert from "node:assert/strict";
import { mergeParts, cutSentence } from "../src/engine/cleantext.js";
// 12-16 신고 #230: 긴 응답을 나눠 기록하면 장면 요약이 400자에서 문장 중간에 잘렸다
test("나눠 읽은 장면 요약을 합쳐도 문장 중간에서 잘리지 않는다", () => {
  const a = "킹슬리가 내기니의 마법부 침투 통로를 봉쇄했다. ".repeat(12).trim(), b = "해리는 스네이프의 사무실로 향했다. ".repeat(12).trim();
  const out = mergeParts([{ scene: { sum: a } }, { scene: { sum: b } }]).scene.sum;
  assert.ok(out.length > 400, `${out.length}`); assert.match(out, /다\.$/); assert.ok(out.includes("스네이프"));
});
test("아주 길면 문장 끝에서 자른다", () => {
  const s = "가나다라마바사 아자차카타파하 문장이 끝났다. ".repeat(60);
  const out = cutSentence(s, 1000); assert.ok(out.length <= 1000); assert.match(out, /다\.$/);
  assert.equal(cutSentence("짧다.", 400), "짧다.");
});
