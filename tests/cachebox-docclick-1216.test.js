// 12-16 신고 #220: 리스가 상자를 다시 그린 뒤(버튼마다 단 클릭이 없음)에도 화면 전체 클릭으로 버튼이 눌린다
import test from "node:test";
import assert from "node:assert/strict";
import { createCacheView } from "../src/data/cacheview.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const T = "유우카는 서류를 정리하다가 고개를 들었다. 선생님, 또 늦으셨네요. 오늘은 정말 일이 많아요.";
test("다시 그려져 클릭이 안 달린 복사 버튼도 누른 자리로 찾아 복사 · 한 번만", async () => {
  let docClick = null, recId = "";
  const rect = { left: 10, right: 60, top: 100, bottom: 120 };
  const btnEl = { getBoundingClientRect: async () => rect, getAttribute: async () => recId, addEventListener: async () => 1, setAttribute: async () => {} };
  const doc = { querySelector: async () => null, querySelectorAll: async (s) => (s.startsWith("[data-dusk-copy]") ? [btnEl] : []), addEventListener: async (t, f) => { docClick = f; return "d1"; }, removeEventListener: async () => {} };
  const hooks = {}, copied = []; let sent;
  const v = createCacheView({ pluginStorage: { getItem: async () => null, setItem: async () => {} }, addRisuScriptHandler: async (k, f) => { hooks[k] = f; } },
    { tail: { setOnSent: (f) => { sent = f; }, read: async () => ({ gemini: true, input: 20000, cached: 500 }), denied: () => false }, quietMs: 1, retry: [0], wireRetry: [0], ensureDoc: async () => doc, copy: async (t) => { copied.push(t); return true; } });
  await v.start(); sent({ key: "c", sentAt: 1e6, n: 3 }); await hooks.output(T); await wait(30);
  recId = v.list().at(-1).id; await hooks.display(T); await wait(450);
  assert.ok(docClick, "화면 클릭을 달았음");
  await docClick({ clientX: 500, clientY: 500 }); assert.equal(copied.length, 0, "버튼 밖");
  await docClick({ clientX: 20, clientY: 110 }); assert.equal(copied.length, 1);
  await docClick({ clientX: 20, clientY: 110 }); assert.equal(copied.length, 1, "곧바로 두 번은 안 함");
  await v.stop();
});
