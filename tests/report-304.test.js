import test from "node:test";
import assert from "node:assert/strict";
import { usageFromPm, noteUsage, pickUsage, PM_NAME, CPM_NAME } from "../src/engine/providerusage.js";
import { startPmHook, startCpmHook, pluginPresent, CPM_CH } from "../src/data/providerhook.js";
import { createCacheView } from "../src/data/cacheview.js";
const wait = (ms = 12) => new Promise((r) => setTimeout(r, ms));
const ev = (usage, extra = {}) => ({ hookId: "dusk_cache_usage", requestId: "r1", kind: "main", outcome: { status: "success" }, metadata: { startedAt: Date.now(), durationMs: 10, model: { modelId: "gemini" }, usage }, ...extra });

test("신고 #304: 유미가 캐시 칸 없이 uncachedInput만 보내면 0%로 읽는다(캐시 쓰기는 빼고)", () => {
  assert.equal(usageFromPm(ev({ input: 1000, uncachedInput: 1000, output: 5 })).cached, 0);
  assert.equal(usageFromPm(ev({ input: 1000, uncachedInput: 300, cacheWrite: 200, output: 5 })).cached, 500);
  assert.equal(usageFromPm(ev({ input: 1000, cacheRead: 800, uncachedInput: 1000 })).cached, 800, "캐시 칸이 오면 그것을 쓴다");
  assert.equal(usageFromPm(ev({ input: 1000, output: 5 })).cached, null, "둘 다 없으면 여전히 모름");
  globalThis.__duskProviderUsage = []; const since = Date.now() - 5; noteUsage(usageFromPm(ev({ input: 900, uncachedInput: 900 })));
  assert.equal(pickUsage(since)?.cached, 0, "pickUsage가 버리지 않는다"); globalThis.__duskProviderUsage = [];
});

const fakeApi = (plugins) => { const sent = []; return { sent, api: { getDatabase: async () => (plugins === "throw" ? Promise.reject(new Error("x")) : { plugins }), addPluginChannelListener: async () => {}, postPluginChannelMessage: async (to, ch, m) => { sent.push({ to, ch, m }); } } }; };
test("신고 #304: 유미·컵케이크가 설치돼 있지 않으면 등록·구독 요청을 아예 보내지 않는다", async () => {
  const a = fakeApi([{ name: "something-else", enabled: true }]);
  assert.equal(await pluginPresent(a.api, PM_NAME), false);
  assert.equal((await startPmHook(a.api, { gapMs: 5, tries: 2 })).why, "absent");
  const h = await startCpmHook(a.api, { retryMs: 5 }); assert.equal(h.state.why, "absent"); h.stop(); await wait();
  assert.equal(a.sent.length, 0, "경고가 쌓일 메시지가 없다");
  const off = fakeApi([{ name: CPM_NAME, enabled: false }]); assert.equal(await pluginPresent(off.api, CPM_NAME), false, "꺼진 플러그인도 없는 것으로");
  const unknown = fakeApi("throw"); assert.equal(await pluginPresent(unknown.api, PM_NAME), null, "목록을 못 읽으면 예전처럼 시도");
});
test("신고 #304: 구독에 성공한 적이 없으면 끌 때 해제 요청도 보내지 않는다", async () => {
  const a = fakeApi([{ name: CPM_NAME }]); const t = { setTimeout: () => 1, clearTimeout: () => {} };
  const h = await startCpmHook(a.api, { timers: t }); await wait(); h.stop(); await wait();
  assert.equal(a.sent.filter((x) => x.ch === CPM_CH.UNSUB).length, 0);
});

const T = "유우카는 서류를 정리하다가 고개를 들었다. 선생님, 또 늦으셨네요. 오늘은 정말 일이 많아요.";
function setup(reads) {
  const kv = new Map(), h = { kv, html: null, hooks: {}, reads: 0 };
  h.api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, addRisuScriptHandler: async (k, f) => { h.hooks[k] = f; }, removeRisuScriptHandler: async (k) => { delete h.hooks[k]; } };
  h.tail = { setOnSent: (f) => { h.sent = f; }, read: async () => { h.reads++; return reads(h.reads); }, denied: () => false, viaPlugin: () => true };
  h.v = createCacheView(h.api, { tail: h.tail, quietMs: 3, retry: [0, 4, 4, 4, 4, 4], ensureDoc: async () => ({ querySelector: async () => ({ setInnerHTML: async (x) => { h.html = x; } }) }) });
  return h;
}
test("신고 #304: 유미 훅이 걸린 답은 확인을 시작한 뒤 출력이 다시 오면 기다림을 처음부터 다시 건다", async () => {
  globalThis.__duskPmHook = { ok: true }; globalThis.__duskProviderUsage = [];
  let ready = false; const h = setup(() => (ready ? { gemini: true, input: 20000, cached: 16000 } : null)); await h.v.start();
  h.sent({ key: "c", sentAt: 1e6, n: 3 }); await h.hooks.output(T.slice(0, 20)); await wait(8);   // 스트림이 멈춰 확인 시작
  await h.hooks.output(T.slice(0, 40)); await wait(8); await h.hooks.output(T);   // 답이 이어짐
  ready = true; await wait(80);
  assert.equal(h.v.list().length, 1, "늦게 온 숫자로 상자를 채운다"); assert.doesNotMatch(h.html ?? "", /못 읽었어요/);
  delete globalThis.__duskPmHook;
});
test("신고 #304: 이번 실행에서 유미 숫자를 받은 적이 있으면 못 읽음 이유는 '늦게 옴'", async () => {
  globalThis.__duskPmHook = { ok: true }; globalThis.__duskProviderUsage = [{ sender: PM_NAME, requestId: "x", step: 1, mode: "model", ok: true, startedAt: 1, input: 10, cached: 1 }];
  const h = setup(() => null); await h.v.start(); h.sent({ key: "c", sentAt: 1e6, n: 3 }); await h.hooks.output(T); await wait(80);
  assert.match(h.html, /아직 보내지 않았어요/);
  delete globalThis.__duskPmHook; globalThis.__duskProviderUsage = [];
});
