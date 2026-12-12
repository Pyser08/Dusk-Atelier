// 12-12 신고 #165: ⚡ 상자 '복사'·'루네에게 이유 묻기'가 안 눌림 — 화면 권한 없음 / 화면이 늦게 그려짐
import test from "node:test";
import assert from "node:assert/strict";
import { createCacheView } from "../src/data/cacheview.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const T = "유우카는 서류를 정리하다가 고개를 들었다. 선생님, 또 늦으셨네요. 오늘은 정말 일이 많아요.";
async function boot({ doc, ...o } = {}) {
  const hooks = {}; let sent; const copied = [], asked = [];
  const v = createCacheView({ pluginStorage: { getItem: async () => null, setItem: async () => {} }, addRisuScriptHandler: async (k, f) => { hooks[k] = f; } },
    { tail: { setOnSent: (f) => { sent = f; }, read: async () => ({ gemini: true, input: 20000, cached: 16000 }), denied: () => false }, quietMs: 1, retry: [0], wireRetry: [0, 20, 40, 80], ensureDoc: doc, copy: async (t) => { copied.push(t); return true; }, diagnose: async () => { asked.push(1); return { title: "t", text: "x", verdict: "normal" }; }, ...o });
  await v.start(); sent({ key: "c", sentAt: 1e6, n: 3 }); await hooks.output(T); await wait(20); return { v, hooks, copied, asked };
}
test("화면 권한이 없으면 안 눌리는 버튼 대신 안내를 보이고, 상세 정보는 남는다", async () => {
  const h = await boot({ doc: async () => null }), html = await h.hooks.display(T);
  assert.ok(!html.includes("data-dusk-copy") && !html.includes('data-dusk-rune="')); assert.match(html, /리스 화면 권한이 없어/); assert.match(html, /상세 정보/); await h.v.stop();
});
test("버튼이 늦게 화면에 나와도 클릭이 연결되고, 한 번 누르면 한 번만 실행된다", async () => {
  let shown = false; const on = new Map(); let id = 0;
  const el = (k) => ({ addEventListener: async (_, f) => { on.set(++id, { k, f }); return id; }, removeEventListener: async (_, i) => { on.delete(i); }, setInnerHTML: async () => {} });
  const doc = { querySelector: async (s) => (!shown ? null : s.includes("data-dusk-copy") ? el("copy") : s.includes("data-dusk-rune=") ? el("rune") : null) };
  const h = await boot({ doc: async () => doc }), html = await h.hooks.display(T); await h.hooks.display(T); assert.match(html, /data-dusk-copy/);
  await wait(450); shown = true; await wait(200);
  for (const k of ["copy", "rune"]) { const l = [...on.values()].filter((x) => x.k === k); assert.equal(l.length, 1, k); await l[0].f(); }
  await wait(5); assert.equal(h.copied.length, 1); assert.equal(h.asked.length, 1); await h.v.stop();
});
test("권한 창을 아직 안 눌렀으면 그리기를 오래 막지 않고 버튼을 보인다", async () => {
  const h = await boot({ doc: () => new Promise(() => {}), docWait: 10 }), t = Date.now(), html = await h.hooks.display(T);
  assert.ok(Date.now() - t < 200); assert.match(html, /data-dusk-copy/); await h.v.stop();
});
