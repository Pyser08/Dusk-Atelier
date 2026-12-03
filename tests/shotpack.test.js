import test from "node:test";
import assert from "node:assert/strict";
import { winOf, fitSize } from "../src/ui/shotpack.js";
// 신고 #70: Dusk 창 요소(div)를 넘겨도 진짜 window를 찾는다
test("창 요소를 받으면 ownerDocument.defaultView를 쓴다", () => {
  const W = { URL: { createObjectURL() {} } }, el = { ownerDocument: { defaultView: W } };
  assert.equal(winOf(el), W);
  assert.equal(winOf(W), W);
  assert.equal(winOf(null), globalThis);
});
test("크기 줄이기", () => { assert.deepEqual(fitSize(3200, 1600), { w: 1600, h: 800 }); });
