// 12-25 유미 호환: 변환 턴 표시·값 비교 / 훅을 끈 유미에서 보조 호출이 기다림 / 기록 실패 까닭
import test from "node:test";
import assert from "node:assert/strict";
import { convertCost } from "../src/engine/cachescore.js";
import { cacheNote, holderHtml } from "../src/engine/cacheview.js";
import { cacheFacts } from "../src/engine/runecache.js";
import { createCacheView } from "../src/data/cacheview.js";
import { hiddenCause } from "../src/data/pot/auto-wiki.js";
const box = (r) => holderHtml("x", r);
const R = (o) => ({ id: "x", hook: true, n: 6, gap: 60e3, cached: 0, model: "gemini-4-neon", at: 1, ...o });

test("변환 턴: 입력이 얼마나 줄었는지와 어느 쪽이 싼지 말한다", () => {
  const big = R({ sentTok: 31000, input: 11962 }), small = R({ sentTok: 60000, input: 1200 }), mid = R({ sentTok: 60000, input: 9000 }), text = R({ sentTok: 31000, input: 30500 });
  assert.deepEqual([big, small, mid].map((r) => convertCost(r).side), ["text", "file", "same"]); assert.equal(convertCost(text), null);
  assert.match(cacheNote(big), /변환을 끄고 글로 보내면/); assert.match(cacheNote(small), /이대로 두는 쪽이 더 싸요/); assert.doesNotMatch(cacheNote(big), /거의 이어지지/);
  assert.match(box(big), /입력 61% 줄임/); assert.doesNotMatch(box(big).split("</summary>")[0], />캐시 0%</); assert.match(box(text), />캐시 0%</);
  assert.equal(cacheFacts(small)[0].kind, "normal"); assert.equal(cacheFacts(big)[0].kind, "setting");
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function view({ stats = true, input = 5000 } = {}) {
  let sent, out; const outs = [];
  const tail = { setOnSent: (f) => { sent = f; }, learn: () => {}, viaPlugin: () => true, statsWait: () => stats, read: async (k, at) => (outs.length && Date.now() - at > 150 ? { input, cached: 4000, model: "m", hook: true, from: "stats" } : null) };
  const v = createCacheView({ pluginStorage: { getItem: async () => null, setItem: async () => {} }, addRisuScriptHandler: async (t, f) => { if (t === "output") out = f; }, removeRisuScriptHandler: async () => {} }, { tail, quietMs: 60, retry: [0, 100, 100, 100] });
  await v.start(); return { v, send: () => sent({ key: "k", sentAt: Date.now(), n: 3, dropped: 0 }), answer: async () => { outs.push(1); await out("그녀는 천천히 고개를 끄덕이며 창밖을 바라보았다."); } };
}
test("훅을 끈 유미: 답 뒤 보조 호출은 숫자를 읽을 때까지만 기다린다", async () => {
  globalThis.__duskPmHook = { ok: true }; const { v, send, answer } = await view(), took = async (s) => { const t = Date.now(); await globalThis.__duskStatsHold(s); return Date.now() - t; };
  send(); assert.ok(await took() < 60, "답이 오기 전 호출은 안 막는다"); await answer(); const ms = await took(); assert.ok(ms >= 90 && ms < 2500, `기다린 시간 ${ms}`); assert.ok(await took() < 60, "읽은 뒤에는 바로");
  send(); await answer(); const c = new AbortController(); setTimeout(() => c.abort(), 20); assert.ok(await took(c.signal) < 200, "중지하면 바로 끝난다");
  await v.stop(); assert.equal(globalThis.__duskStatsHold, null); delete globalThis.__duskPmHook;
});
test("유미 통계가 없거나 유미가 없으면 기다리지 않는다", async () => {
  for (const [hook, stats] of [[{ ok: true }, false], [{ ok: false, why: "absent" }, true]]) { globalThis.__duskPmHook = hook; const { v, send, answer } = await view({ stats }); send(); await answer(); const t = Date.now(); await globalThis.__duskStatsHold(); assert.ok(Date.now() - t < 60); await v.stop(); }
  delete globalThis.__duskPmHook;
});
test("기록 실패의 까닭이 남고, 이야기 글은 섞이지 않는다", () => {
  const E = (m) => Object.assign(new Error("Dusk 기록기 실패 — " + m), { code: "dusk-recorder-failed" });
  assert.equal(hiddenCause(E("RisuAI 보조모델 요청 실패 · HTTP 429")), "RisuAI 보조모델 요청 실패 · HTTP 429");
  assert.equal(hiddenCause(E("형식이 달라요 — 응답 앞부분: 그녀는 웃었다")), "형식이 달라요"); assert.match(hiddenCause(new TypeError("x is undefined")), /^안쪽 오류 TypeError: x is undefined/);
  assert.match(hiddenCause(E("기록기 응답 형식 오류 — 응답 앞부분: (빈 응답 · 길이 초과)")), /빈 응답 · 길이 초과/);
  assert.equal(hiddenCause(new Error("source-changed")), "");
});
