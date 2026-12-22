import test from "node:test";
import assert from "node:assert/strict";
import { bfRun, bfRunning, bfState, bfWatch, createBfControl } from "../src/ui/screens/memory/bfprogress.js";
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
test("신고 #320-2·3: 도는 중에 또 시작해도 한 번만 돌고, 새 화면이 멈춤·취소를 직접 부른다", async () => {
  let runs = 0, ticks = 0, go; const ctrl = new AbortController(), off = bfWatch(() => ticks++);
  const work = async (onP, c) => { runs++; onP(1, 4, 0); await new Promise((r) => { go = r; }); await c.wait(ctrl.signal); return "끝"; };
  const a = bfRun("1|2", ctrl, null, work), b = bfRun("1|2", new AbortController(), null, work);
  assert.equal(a, b); assert.ok(bfRunning("1|2")); await new Promise((r) => setTimeout(r)); assert.equal(runs, 1);
  let s = bfState("1|2"); assert.deepEqual([s.n, s.t, s.paused], [1, 4, false]);
  s.pause(); assert.equal(bfState("1|2").paused, true); go(); await new Promise((r) => setTimeout(r, 5)); assert.ok(bfRunning("1|2"), "멈춘 동안은 안 끝난다");
  s.cancel(); assert.equal(ctrl.signal.aborted, true); assert.equal(await a, "끝");
  assert.equal(bfState("1|2"), null); assert.ok(ticks >= 4); off();
});
