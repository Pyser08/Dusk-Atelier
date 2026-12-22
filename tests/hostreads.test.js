import test from "node:test";
import assert from "node:assert/strict";
import { createReadShare, scopedReplacer } from "../src/data/hostreads.js";
import { createReplacerWatch } from "../src/data/replacerorder.js";
import { createHookBus } from "../src/data/hookbus.js";

const tick = () => new Promise((r) => setTimeout(r, 0));
function host() {
  let n = 0, chat = { message: [{ data: "a" }] }, idx = 0;
  const calls = [];
  return {
    calls, setChat: (c) => { chat = c; }, setIdx: (i) => { idx = i; },
    getChatFromIndex: async (ci, ti) => { calls.push(["chat", ci, ti]); await tick(); return structuredClone(chat); },
    getCurrentCharacterIndex: async () => { calls.push(["ci"]); n++; await tick(); return idx; }
  };
}

test("동시에 같은 것을 물으면 리스에는 한 번만, 객체는 저마다 사본", async () => {
  const h = host(), s = createReadShare();
  const get = s.wrap("getChatFromIndex", h.getChatFromIndex, { copy: true });
  const [a, b, c] = await Promise.all([get(0, 0), get(0, 0), get(0, 1)]);
  assert.equal(h.calls.filter((x) => x[0] === "chat").length, 2);   // (0,0) 한 번 + (0,1) 한 번
  assert.deepEqual(a, b); assert.notEqual(a, b);
  a.message.push("고침"); assert.equal(b.message.length, 1);
  assert.ok(c);
});

test("먼저 부른 쪽이 받자마자 고쳐도 같이 기다린 쪽 사본은 깨끗", async () => {
  const h = host(), s = createReadShare();
  const get = s.wrap("getChatFromIndex", h.getChatFromIndex, { copy: true });
  const first = get(0, 0).then((v) => { v.message.length = 0; v.x = 1; return v; });
  const second = get(0, 0);
  const [, b] = await Promise.all([first, second]);
  assert.equal(b.message.length, 1); assert.equal(b.x, undefined);
});

test("요청 훅 밖에서는 다 읽은 뒤 다시 물으면 다시 읽는다(예전과 같음)", async () => {
  const h = host(), s = createReadShare();
  const ci = s.wrap("getCurrentCharacterIndex", h.getCurrentCharacterIndex);
  await ci(); await ci();
  assert.equal(h.calls.length, 2);
});

test("본 요청 훅 동안: 한 번 읽은 번호·채팅을 다시 쓰고, 끝나고 300ms 지나면 다시 읽는다", async () => {
  let t = 1000; const h = host(), s = createReadShare({ now: () => t });
  const ci = s.wrap("getCurrentCharacterIndex", h.getCurrentCharacterIndex);
  const chat = s.wrap("getChatFromIndex", h.getChatFromIndex, { copy: true });
  const hookA = scopedReplacer(s, async (m) => { await ci(); const c = await chat(0, 0); c.message.push("A가 고침"); return m; });
  const hookB = scopedReplacer(s, async (m) => { await ci(); const c = await chat(0, 0); assert.equal(c.message.length, 1); return m; });
  await hookA([], "model"); t += 50; await hookB([], "model");
  assert.equal(h.calls.filter((x) => x[0] === "ci").length, 1);
  assert.equal(h.calls.filter((x) => x[0] === "chat").length, 1);
  t += 400; await hookB([], "model");
  assert.equal(h.calls.filter((x) => x[0] === "chat").length, 2);
});

test("부수 요청(type이 model 아님)은 나눠 쓰지 않는다", async () => {
  const h = host(), s = createReadShare();
  const ci = s.wrap("getCurrentCharacterIndex", h.getCurrentCharacterIndex);
  const hook = scopedReplacer(s, async (m) => { await ci(); return m; });
  await hook([], "otherAx"); await hook([], "otherAx");
  assert.equal(h.calls.length, 2);
});

test("쓰기·스크립트 훅이 지나가면 바로 버린다", async () => {
  const h = host(), s = createReadShare();
  const chat = s.wrap("getChatFromIndex", h.getChatFromIndex, { copy: true });
  s.begin();
  await chat(0, 0);
  h.setChat({ message: [{ data: "a" }, { data: "b" }] });
  s.invalidate();
  assert.equal((await chat(0, 0)).message.length, 2);
  s.end();
});

test("읽기 실패는 나눠 두지 않는다", async () => {
  let fail = true; const s = createReadShare(); let n = 0;
  const get = s.wrap("getChatFromIndex", async () => { n++; await tick(); if (fail) throw new Error("x"); return { ok: 1 }; }, { copy: true });
  s.begin();
  await assert.rejects(get(0, 0)); fail = false;
  assert.deepEqual(await get(0, 0), { ok: 1 }); assert.equal(n, 2);
  s.end();
});

test("요청 훅 감싸기: 같은 fn은 같은 감싼 함수로 달고 떼며, 알림은 원래 fn으로", async () => {
  const reg = [], rem = [], seen = [];
  const raw = { addRisuReplacer: async (t, f) => reg.push([t, f]), removeRisuReplacer: async (t, f) => rem.push([t, f]) };
  const s = createReadShare();
  const w = createReplacerWatch(raw, { wrapBefore: (fn) => scopedReplacer(s, fn) });
  w.onAdded((t, f) => seen.push(f));
  const fn = async (m) => m, after = async (c) => c;
  await w.add("beforeRequest", fn); await w.add("beforeRequest", fn); await w.add("afterRequest", after);
  assert.equal(reg[0][1], reg[1][1]); assert.notEqual(reg[0][1], fn); assert.equal(reg[2][1], after);
  assert.deepEqual(seen, [fn, fn, after]);
  await w.remove("beforeRequest", fn); await w.remove("afterRequest", after);
  assert.equal(rem[0][1], reg[0][1]); assert.equal(rem[1][1], after);
  // 감싼 함수는 결과를 그대로 넘긴다
  assert.deepEqual(await reg[0][1]([1, 2], "model"), [1, 2]);
});

test("훅 묶음은 훅이 돌 때 onRun을 부른다", async () => {
  const runs = [];
  const raw = { addRisuScriptHandler: async (t, f) => { raw.h = f; }, removeRisuScriptHandler: async () => {} };
  const bus = createHookBus(raw, { onRun: (t) => runs.push(t), log: () => {} });
  await bus.add("display", (x) => x + "!");
  assert.equal(await raw.h("a"), "a!");
  assert.deepEqual(runs, ["display"]);
});

test("스크립트 훅 한 바퀴 안에서는 번호를 나누고, 바퀴가 끝나면 바로 그친다", async () => {
  const h = host(), s = createReadShare();
  const ci = s.wrap("getCurrentCharacterIndex", h.getCurrentCharacterIndex);
  const raw = { addRisuScriptHandler: async (t, f) => { raw.h = f; }, removeRisuScriptHandler: async () => {} };
  const bus = createHookBus(raw, { onRun: () => { s.invalidate(); s.begin(); }, onEnd: () => s.end(0), log: () => {} });
  await bus.add("input", async (x) => { await ci(); return x + "1"; });
  await bus.add("input", async (x) => { await ci(); return x + "2"; });
  assert.equal(await raw.h("a"), "a12");
  assert.equal(h.calls.length, 1);
  assert.equal(s.active(), false);
  await ci(); assert.equal(h.calls.length, 2);
  h.setIdx(3); assert.equal(await raw.h("b"), "b12");   // 새 바퀴는 처음부터 다시 읽는다
  assert.equal(h.calls.length, 3);
});

test("저장소: 같은 키를 동시에 읽으면 한 번, 쓰고 나면 새로, 다 읽은 값은 기억하지 않음", async () => {
  const { createGetShare } = await import("../src/data/hostreads.js");
  let n = 0, val = "a"; const s = createGetShare(async (k) => { n++; const v = val; await tick(); return k === "o" ? { v } : v; });
  const [a, b] = await Promise.all([s.getItem("x"), s.getItem("x")]);
  assert.equal(a, "a"); assert.equal(b, "a"); assert.equal(n, 1);
  val = "b"; assert.equal(await s.getItem("x"), "b"); assert.equal(n, 2);
  const p1 = s.getItem("x"); s.forget("x"); val = "c"; const p2 = s.getItem("x");
  assert.equal(await p1, "b"); assert.equal(await p2, "c");
  const [o1, o2] = await Promise.all([s.getItem("o"), s.getItem("o")]);
  assert.deepEqual(o1, o2); assert.notEqual(o1, o2);
});
