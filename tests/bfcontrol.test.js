import test from "node:test";
import assert from "node:assert/strict";
import { createBfControl } from "../src/ui/screens/memory/bfprogress.js";
import { HARD_FAIL } from "../src/data/memoryrunner.js";

test("신고 #62: 일시정지·한 단계·계속", async () => {
  const c = createBfControl(); let ran = 0;
  c.pause("멈춤");
  const go = (async () => { for (let i = 0; i < 3; i++) { await c.wait(); ran++; } })();
  await new Promise((r) => setTimeout(r, 5)); assert.equal(ran, 0);
  c.step(); await new Promise((r) => setTimeout(r, 5)); assert.equal(ran, 1);
  c.resume(); await go; assert.equal(ran, 3);
});
test("신고 #62: 429·검열은 멈출 실패로 봄", () => {
  for (const m of ["HTTP 429 Too Many Requests", "RESOURCE_EXHAUSTED", "blocked by SAFETY", "PROHIBITED_CONTENT"]) assert.ok(HARD_FAIL.test(m), m);
  assert.ok(!HARD_FAIL.test("timeout"));
});
