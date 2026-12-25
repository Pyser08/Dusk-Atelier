import test from "node:test";
import assert from "node:assert/strict";
import { createUnloadCleaner, CLEAN_SEL } from "../src/data/unloadclean.js";

// 신고 #54: 플러그인을 꺼도 떠 있는 버튼이 남음 — RisuAI는 끌 때 정리 함수를 1초만 기다린다 → 왕복을 줄여 한 번에 지운다
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
function fakeDoc(n, rtt) {
  const removed = []; let calls = 0;
  const els = Array.from({ length: n }, (_, i) => ({ remove: async () => { calls++; await delay(rtt); removed.push(i); } }));
  return { removed, calls: () => calls, doc: { querySelectorAll: async (s) => { calls++; await delay(rtt); assert.equal(s, CLEAN_SEL); return els; } } };
}
test("미리 받아 둔 문서로, 여러 요소를 동시에 지워 1초 안에 끝난다(왕복 80ms라도)", async () => {
  const f = fakeDoc(6, 80); const c = createUnloadCleaner({ getRootDocument: async () => { throw new Error("이미 꺼짐"); } });
  c.prime(f.doc);
  const t0 = Date.now(); await c.clean(); const ms = Date.now() - t0;
  assert.equal(f.removed.length, 6); assert.ok(ms < 400, `${ms}ms`);
});
test("받아 둔 문서가 없으면 한 번 받아 쓰고, 오래 걸리면 기다리지 않는다", async () => {
  const f = fakeDoc(2, 5); const c = createUnloadCleaner({ getRootDocument: async () => f.doc });
  await c.clean(); assert.equal(f.removed.length, 2);
  const slow = createUnloadCleaner({ getRootDocument: () => delay(5000).then(() => f.doc) }, { waitMs: 50 });
  const t0 = Date.now(); await slow.clean(); assert.ok(Date.now() - t0 < 300);
});
test("화면 권한이 없거나 오류여도 조용히 끝난다", async () => {
  await createUnloadCleaner({}).clean();
  await createUnloadCleaner({ getRootDocument: async () => ({ querySelectorAll: async () => { throw new Error("x"); } }) }).clean();
});

test("다른 곳이 받아 둔 문서(docOf)를 쓴다", async () => {
  const f = fakeDoc(3, 5); const c = createUnloadCleaner({}, { docOf: async () => f.doc });
  await c.clean(); assert.equal(f.removed.length, 3);
});

test("리스 V3가 주는 원격 목록(펼칠 수 없고 length()·at()만 있음)도 모두 지운다", async () => {
  const gone = [], list = { length: async () => 3, at: async (i) => ({ remove: async () => { gone.push(i); } }), get [Symbol.iterator]() { throw new Error("could not be cloned"); } };
  const c = createUnloadCleaner({}); c.prime({ querySelectorAll: async () => list }); await c.clean(); assert.deepEqual(gone.sort(), [0, 1, 2]);
});
