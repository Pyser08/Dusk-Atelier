// 12-14 프로바이더 사용량 훅: 플러그인 프로바이더가 보내 준 실제 토큰이 캐시 상자에 나온다. 가릴 수 없는 값은 쓰지 않는다
import test from "node:test";
import assert from "node:assert/strict";
import { createCacheView } from "../src/data/cacheview.js";
import { createGemTail } from "../src/data/gemtail.js";
import { startProviderHook } from "../src/data/providerhook.js";
import { cleanUsage, noteUsage, pickUsage, usageSeen, USAGE_CHANNEL } from "../src/engine/providerusage.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), T = 1.8e12, clear = () => { globalThis.__duskProviderUsage = []; };
const msg = (o = {}) => ({ requestId: "r1", step: 1, startedAt: T + 10, endedAt: T + 4000, mode: "model", model: "gemini-4-pro", inputTokens: 20000, cachedTokens: 16000, cacheWriteTokens: null, outputTokens: 700, ok: true, ...o });
const put = (o, s = "maru-provider-hub") => noteUsage(cleanUsage(msg(o), s));
// 원본 리스 postPluginChannelMessage와 같은 규칙: 양쪽이 서로를 허락해야 전달
function host(allowed) {
  const ch = new Map(), me = "dusk_atelier";
  return { api: { addPluginChannelListener: async (c, f) => void ch.set(me + c, f) }, post: (from, theirs, message) => { if (!allowed.includes(from) || !theirs.includes(me)) return; ch.get(me + USAGE_CHANNEL)?.(structuredClone(message), { sender: from, channel: USAGE_CHANNEL }); } };
}
test("허락한 플러그인의 값만 받고, 모양이 틀리면 버린다", async () => {
  clear(); const logs = [], h = host(["maru-provider-hub", "other"]); assert.equal(await startProviderHook(h.api, { log: (m) => logs.push(m) }), true);
  h.post("maru-provider-hub", [], msg()); h.post("other", ["dusk_atelier"], msg()); assert.equal(usageSeen(), false);
  for (const bad of [null, "글", [], {}, msg({ requestId: "" }), msg({ startedAt: "어제" }), msg({ startedAt: 1800000000 }), msg({ mode: "" })]) h.post("maru-provider-hub", ["dusk_atelier"], bad); assert.equal(usageSeen(), false);
  h.post("maru-provider-hub", ["dusk_atelier"], msg({ secret: "대화 글" })); assert.equal(pickUsage(T).input, 20000); assert.ok(!JSON.stringify(globalThis.__duskProviderUsage).includes("대화 글")); assert.equal(logs.length, 2);
  assert.equal(await startProviderHook({}), false, "채널이 없는 예전 리스");
  assert.equal(cleanUsage(msg({ model: "<img src=x>g" }), "m").model, "img src=xg");
});
test("이번 본 답변의 값만 고른다", () => {
  const pick = (list, until) => { clear(); for (const o of list) put(o); return pickUsage(T, until); };
  assert.equal(pick([{}])?.cached, 16000); assert.equal(pick([{ cachedTokens: 0 }])?.cached, 0);
  assert.equal(pick([{ mode: "submodel" }]), null, "보조 호출"); assert.equal(pick([{ startedAt: T - 5 }]), null, "앞 턴"); assert.equal(pick([{}], T + 5), null, "다음 턴"); assert.equal(pick([{ startedAt: T + 16e3 }]), null, "너무 늦음");
  assert.equal(pick([{ cachedTokens: null }]), null, "모르는 값을 0으로 보지 않는다"); assert.equal(pick([{ inputTokens: null }]), null); assert.equal(pick([{ cachedTokens: 30000 }]), null);
  assert.equal(pick([{ step: 2, startedAt: T + 900, inputTokens: 21000, cachedTokens: 20000 }, {}])?.cached, 16000, "도구를 쓴 턴은 첫 요청"); assert.equal(pick([{ step: 2 }]), null);
  assert.equal(pick([{ requestId: "r2", startedAt: T + 50 }, {}]), null, "겹친 두 본 답변"); assert.equal(pick([{ requestId: "r2", startedAt: T + 5000, endedAt: T + 6000, cachedTokens: 1 }, {}])?.cached, 16000, "끝난 뒤의 호출");
  assert.equal(pick([{ requestId: "r0", ok: false, inputTokens: null }, { startedAt: T + 300 }])?.cached, 16000, "실패 뒤 다시 보냄");
  clear(); put({ outputTokens: 1 }); put({ outputTokens: 2 }); assert.equal(globalThis.__duskProviderUsage.length, 1, "같은 요청은 새 값으로"); for (let i = 0; i < 100; i++) put({ requestId: "x" + i }); assert.ok(globalThis.__duskProviderUsage.length <= 60);
});
const body = (k) => `응답 ${k}: 유우카는 ${k}번째 서류를 넘기다가 고개를 들었다. ` + Array.from({ length: 14 }, (_, i) => `${k}의 ${i}번째 문장에서 그녀는 조용히 웃었다.`).join(" ");
async function play({ model, perm = true, send }) {
  clear(); let t = T; const hooks = {}, kv = new Map(), outs = [];
  const api = { requestPluginPermission: async () => perm, getFetchLogs: async () => (perm ? [] : null), getDatabase: async () => ({}), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v) }, addRisuScriptHandler: async (k, f) => { hooks[k] = f; }, removeRisuScriptHandler: async () => {} };
  const g = createGemTail(api, { now: () => t }), v = createCacheView(api, { tail: g, quietMs: 20, retry: [0, 2, 2, 2, 2, 2], docWait: 2, wireRetry: [0], ensureDoc: async () => ({ querySelector: async () => null }) }); await v.start();
  const chat = { message: [{ role: "char", chatId: "a0", data: "첫 인사", generationInfo: { model } }] };
  for (const k of [1, 2, 3]) {
    chat.message.push({ role: "user", chatId: "u" + k, data: `내 말 ${k} 서류를 묻는다` });
    outs.push(await g.apply([{ role: "system", content: "PRESET" }, ...chat.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: m.data })), { role: "system", content: "[Dusk Memory] 기억" }], chat, "c|t", {}));
    const at = t; t += 5e3; send?.(k, at); chat.message.push({ role: "char", chatId: "a" + k, data: body(k), generationInfo: { model } }); await hooks.output(body(k)); await wait(80);
  }
  const box = await hooks.display(body(3)), recs = v.list(); await v.stop(); return { box, recs, outs };
}
const YUMI = "pluginmodel:::[PM] gemini-4-pro (Vertex AI)", hook = (k, at) => put({ requestId: "r" + k, startedAt: at + 10, endedAt: at + 4000, inputTokens: 20000 + k, cachedTokens: 16000 });
test("플러그인 프로바이더: 훅 값이 상자에 나오고, 요청 기록 권한이 없어도 된다", async () => {
  for (const perm of [true, false]) { const r = await play({ model: YUMI, perm, send: hook }); assert.deepEqual(r.recs.map((x) => [x.input, x.cached, !!x.unread]), [[20001, 16000, false], [20002, 16000, false], [20003, 16000, false]], `권한 ${perm}`); assert.match(r.box, /캐시 80%/); assert.equal(r.recs[0].route, "plugin"); }
});
test("훅이 없으면 예전 그대로, 있어도 보내는 요청은 한 글자도 안 달라진다", async () => {
  const a = await play({ model: YUMI }), b = await play({ model: YUMI, send: (k, at) => { hook(k, at); noteUsage(cleanUsage(msg({ requestId: "r" + k, startedAt: at + 10, endedAt: at + 4000, cachedTokens: 0 }), "maru-provider-hub")); } });
  assert.match(a.box, /프로바이더 플러그인/); assert.ok(a.recs.every((x) => x.unread)); assert.ok(b.recs.every((x) => x.cached === 0 && !x.unread)); assert.deepEqual(a.outs, b.outs);
});
test("리스 직결 채팅에는 프로바이더의 보조 호출 값을 쓰지 않는다", async () => {
  const r = await play({ model: "gemini-4-pro", send: hook }); assert.ok(r.recs.every((x) => x.unread));
});
