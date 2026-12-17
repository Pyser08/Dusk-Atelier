// 신고 #237: 모양이 틀린 몸 상태 기록이 있어도 저장·되돌리기가 멈추지 않는다
import { test } from "node:test";
import assert from "node:assert/strict";
import { saveBody, restoreBody } from "../src/engine/bodysnap.js";
test("src 없는 기록이 섞여도 saveBody·restoreBody가 던지지 않는다", () => {
  const f = { life: { a: 1 }, bodySnaps: [null, { state: {} }, { src: { hash: "h0" } }, { src: { chatId: "m1", hash: "h1", at: 1 }, state: { life: { a: 0 } } }] };
  assert.equal(saveBody(f, { h: "h2", mid: "m2", at: 2 }), true);
  assert.equal(f.bodySnaps.length, 2);
  assert.equal(saveBody(f, { h: "h2" }), false);
  f.bodySnaps.unshift({ src: null });
  assert.equal(restoreBody(f, (src) => src.hash !== "h2"), 1);
});
