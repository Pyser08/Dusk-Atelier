// 쓰지 않는 틈에 본체 바꾸기(2.8.0): src/data/coreidle.js
import test from "node:test";
import assert from "node:assert/strict";
import { IDLE_KEY, QUIET, createCoreIdle, watchRequests, whyNot } from "../src/data/coreidle.js";

const M = 60e3, base = { now: 100 * M, request: 0, output: 0, used: 0, hidden: false, busy: false, open: false, hooked: true };
test("답변을 기다리거나 방금까지 썼으면 하지 않는다", () => {
  assert.equal(whyNot(base), "");
  assert.ok(whyNot({ ...base, open: true })); assert.ok(whyNot({ ...base, busy: true }));
  assert.ok(whyNot({ ...base, request: 90 * M, output: 80 * M }), "보내고 10분째 답이 없음"); assert.equal(whyNot({ ...base, request: 84 * M, output: 80 * M }), "", "15분 넘게 답이 없으면 실패한 요청으로 본다");
  assert.ok(whyNot({ ...base, request: 95 * M, output: 96 * M })); assert.equal(whyNot({ ...base, request: 94 * M, output: 95 * M }), "");
  assert.equal(whyNot({ ...base, request: 97 * M, output: 98 * M, hidden: true }), "", "화면이 숨어 있으면 2분"); assert.ok(whyNot({ ...base, output: 90 * M, hooked: false }), "요청을 알 길이 없으면 더 오래");
  assert.equal(QUIET.shown, 5 * M);
});

function make({ next = "2.8.1", root = {}, on = true, apply = true } = {}) {
  let t = 1000 * M; const kv = new Map(), calls = [], s = { running: "2.8.0", next }, f = { open: false, busy: false, root };
  const up = { status: () => s, apply: async () => { calls.push(s.next); return apply; } };
  const idle = createCoreIdle(up, { on: async () => on, open: () => f.open, busy: () => f.busy, doc: async () => f.root, store: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, now: () => t, hidden: () => false });
  return { idle, calls, kv, s, f, later: (m) => { t += m * M; } };
}
const clear = { querySelector: async () => null };
test("조용해지면 한 번 바꾸고, 같은 버전은 다시 해 보지 않는다", async () => {
  watchRequests(() => {}); const a = make({ root: clear });
  assert.ok(await a.idle.tick()); assert.deepEqual(a.calls, []);   // 막 켰다
  a.later(6); assert.equal(await a.idle.tick(), ""); assert.deepEqual(a.calls, ["2.8.1"]); assert.equal(a.kv.get(IDLE_KEY), "2.8.1");
  a.later(6); assert.ok(await a.idle.tick()); assert.equal(a.calls.length, 1);
  a.s.next = "2.8.2"; await a.idle.tick(); assert.deepEqual(a.calls, ["2.8.1", "2.8.2"]);   // 다음 버전은 한다
});
test("창을 닫고 나서 5분을 센다", async () => {
  const a = make({ root: clear }); a.later(20); a.f.open = true; await a.idle.tick(); a.f.open = false; a.later(3); assert.ok(await a.idle.tick()); a.later(3); await a.idle.tick(); assert.equal(a.calls.length, 1);
});
test("다른 플러그인 창이 떠 있거나, 리스 화면을 볼 수 없거나, 꺼 두었으면 하지 않는다", async () => {
  const other = make({ root: { querySelector: async (q) => (/iframe/.test(q) ? {} : null) } }); other.later(9); assert.match(await other.idle.tick(), /다른 플러그인/); assert.equal(other.kv.has(IDLE_KEY), false); assert.deepEqual(other.calls, []);
  other.f.root = clear; other.later(6); await other.idle.tick(); assert.equal(other.calls.length, 1);
  for (const o of [{ root: null }, { root: clear, on: false }, { root: clear, next: "2.8.0" }]) { const a = make(o); a.later(9); await a.idle.tick(); assert.deepEqual(a.calls, []); }
});
test("확인하는 사이에 창을 열면 그만두고, 나중에 다시 한다", async () => {
  const a = make(); a.f.root = { querySelector: async () => { a.f.open = true; return null; } }; a.later(9); assert.ok(await a.idle.tick()); assert.deepEqual(a.calls, []);
  a.f.open = false; a.f.root = clear; a.later(6); await a.idle.tick(); assert.equal(a.calls.length, 1);
});
