// 12-16 신고 #226: 루네 답에 <Thoughts>가 그대로 나왔다
import test from "node:test";
import assert from "node:assert/strict";
import { parseDoctor } from "../src/engine/runedoctor.js";
test("닫힌 생각 상자는 빼고 답(JSON)을 읽는다", () => {
  const r = parseDoctor('<Thoughts>\n길게 생각함\n</Thoughts>\n{"summary":"리스가 옛 대화를 잘라요","causes":[],"actions":[]}');
  assert.equal(r.summary, "리스가 옛 대화를 잘라요");
});
test("닫히지 않은 생각 태그는 태그만 뗀다", () => {
  const r = parseDoctor("<Thoughts> 캐싱이 깨진 이유는 이래요");
  assert.ok(!/<Thoughts>/.test(r.summary) && /캐싱/.test(r.summary));
});
