// 12-13 ⚡ 상자가 안 뜨던 경우: 다음 말을 빨리 보냄 · 출력 정규식이 긴 생각을 지움 · 플러그인 프로바이더 · 화면 권한 없음
import test from "node:test";
import assert from "node:assert/strict";
import { createCacheView } from "../src/data/cacheview.js";
import { createGemTail } from "../src/data/gemtail.js";
import { picksOf, matchBox } from "../src/engine/boxmatch.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const body = (k) => `응답 ${k}: 유우카는 ${k}번째 서류를 넘기다가 고개를 들었다. ` + Array.from({ length: 14 }, (_, i) => `${k}의 ${i}번째 문장에서 그녀는 조용히 웃었다.`).join(" ");
const think = (k) => "<Thoughts>" + Array.from({ length: 40 }, (_, i) => `${k}-${i} 계획을 세운다.`).join(" ") + "</Thoughts>\n";
const FRAME = "\n[오늘의 장면 안내: 이 칸은 언제나 같은 글로 붙는 긴 안내 문구이고 화면에서도 지워지지 않는다. 그래서 짝을 찾을 때 쓰면 안 된다]";
async function setup({ read = async () => ({ input: 20000, cached: 16000, info: {} }), tail = null, doc = true, plugin = false, quietMs = 30 } = {}) {
  const hooks = {}, h = { hooks, reads: 0 }, kv = new Map();
  const api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v) }, addRisuScriptHandler: async (k, f) => { hooks[k] = f; }, removeRisuScriptHandler: async () => {} };
  h.tail = tail ?? { setOnSent: (f) => { h.sent = f; }, read: (...a) => { h.reads++; return read(...a); }, denied: () => false, viaPlugin: () => plugin };
  h.v = createCacheView(api, { tail: h.tail, quietMs, retry: [0, 2, 2, 2, 2, 2], docWait: 2, wireRetry: [0], ensureDoc: async () => (doc ? { querySelector: async () => null } : null) }); await h.v.start(); return h;
}
test("응답이 끝나자마자 다음 말을 보내도 앞 응답의 상자가 생긴다(실패해 응답이 없던 요청은 빼고)", async () => {
  const h = await setup(); h.sent({ key: "c", sentAt: 1, n: 1 }); await h.hooks.output(body(1)); h.sent({ key: "c", sentAt: 2, n: 2 }); h.sent({ key: "c", sentAt: 3, n: 3 }); await h.hooks.output(body(3)); await wait(90);
  assert.deepEqual(h.v.list().map((r) => r.n), [1, 3]); for (const k of [1, 3]) assert.match(await h.hooks.display(body(k)), /캐시 80%/);
});
test("실제 캐시 엔진: 빨리 보낸 다음 요청이 있어도 앞 응답의 숫자는 앞 응답 것", async () => {
  for (const stamped of [true, false]) {
    let t = 1e12; const logs = [], api = { requestPluginPermission: async () => true, getFetchLogs: async () => [...logs], pluginStorage: { getItem: async () => null, setItem: async () => {} }, getDatabase: async () => ({}) };
    const g = createGemTail(api, { now: () => t }), h = await setup({ tail: g }), chat = { message: [] };
    const send = async (k, input) => { chat.message.push({ role: "user", chatId: "u" + k, data: `내 말 ${k} 서류를 묻는다` }); const out = await g.apply([{ role: "system", content: "PRESET" }, ...chat.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: m.data })), { role: "system", content: "[Dusk Memory] 기억" }], chat, "c|t", {}); return () => { t += 5e3; logs.unshift({ url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-neon:generateContent", body: JSON.stringify({ contents: out.map((m) => ({ role: "user", parts: [{ text: m.content }] })) }), response: JSON.stringify({ usageMetadata: { promptTokenCount: input, cachedContentTokenCount: 10, candidatesTokenCount: 5 } }), status: 200, ...(stamped ? { timestamp: t - 5e3 } : {}) }); chat.message.push({ role: "char", chatId: "a" + k, data: body(k), generationInfo: { model: "gemini-4-neon" } }); }; };
    (await send(1, 111))(); await h.hooks.output(body(1)); t += 500; const done = await send(2, 222); await wait(20); done(); await h.hooks.output(body(2)); await wait(120);
    assert.deepEqual(h.v.list().map((r) => r.input), [111, 222], `시각 ${stamped}`);
  }
});
test("출력 정규식이 긴 생각을 지워도 상자 자리를 찾고, 매번 붙는 같은 글로 다른 응답과 헷갈리지 않는다", async () => {
  const h = await setup(); for (const k of [1, 2, 3]) { h.sent({ key: "c", sentAt: k, n: k }); await h.hooks.output(think(k) + body(k) + FRAME); assert.match(await h.hooks.display(body(k)), /x-dusk="cache"><\/div>$/, "확인 전 빈 자리"); await wait(70); assert.match(await h.hooks.display(body(k)), /캐시 80%/); }
  const ids = new Set(); for (const k of [1, 2, 3]) ids.add(/dusk-cache-([a-z0-9]+)/.exec(await h.hooks.display(body(k)))[1]); assert.equal(ids.size, 3);
  const old = "아주 예전 응답이라 기록이 없다. 바다를 오래 걸었다."; assert.equal(await h.hooks.display(old), old);
  const a = picksOf(body(1) + FRAME), b = picksOf(body(2) + FRAME, body(1) + FRAME); assert.ok(a.length && b.length); assert.equal(matchBox([{ head: "둘째답의머리글", picks: b }], old + FRAME), null); assert.deepEqual(picksOf("짧다"), []);
});
test("플러그인 프로바이더는 몇 번만 보고 바로 알리고, 화면 권한이 없으면 빈칸 대신 안내를 둔다", async () => {
  const p = await setup({ plugin: true, read: async () => null }), n = await setup({ read: async () => null }); for (const h of [p, n]) { h.sent({ key: "c", sentAt: 1, n: 1 }); await h.hooks.output(body(1)); await wait(90); }
  assert.equal(p.reads, 4, "미리 읽기 1 + 3번"); assert.equal(n.reads, 7); assert.match(await p.hooks.display(body(1)), /못 읽었어요/);
  const d = await setup({ doc: false }); d.sent({ key: "c", sentAt: 1, n: 1 }); await d.hooks.output(body(1)); assert.match(await d.hooks.display(body(1)), /다시 열면 보여요/); await wait(70); const o = await d.hooks.display(body(1)); assert.match(o, /캐시 80%/); assert.doesNotMatch(o, /다시 열면/);
});
test("모델 이름이 custom뿐인 옛 방식 플러그인도 플러그인으로 알리고, 기록이 읽히는 채팅은 숫자를 그대로 보여 준다", async () => {
  for (const logged of [false, true]) {
    let t = 1e12; const logs = [], api = { requestPluginPermission: async () => true, getFetchLogs: async () => [...logs], pluginStorage: { getItem: async () => null, setItem: async () => {} }, getDatabase: async () => ({}) };
    const g = createGemTail(api, { now: () => t, log: () => {} }), h = await setup({ tail: g }), chat = { message: [{ role: "char", chatId: "a0", data: "첫 인사", generationInfo: { model: "custom" } }] };
    for (const k of [1, 2]) {
      chat.message.push({ role: "user", chatId: "u" + k, data: `내 말 ${k} 서류를 묻는다` }); const out = await g.apply([{ role: "system", content: "[Dusk Memory] 기억" }, ...chat.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: m.data }))], chat, "c|t", {}); t += 5e3;
      if (logged) logs.unshift({ url: "https://x.test/v1/chat/completions", body: JSON.stringify({ model: "m", messages: out.map((m) => ({ role: m.role, content: m.content })) }), response: JSON.stringify({ usage: { prompt_tokens: 100 + k, completion_tokens: 5 } }), status: 200, timestamp: t - 5e3 });
      chat.message.push({ role: "char", chatId: "a" + k, data: body(k), generationInfo: { model: "custom" } }); await h.hooks.output(body(k)); await wait(120);
    }
    assert.equal(g.viaPlugin("c|t"), !logged); const box = await h.hooks.display(body(2)); if (logged) assert.match(box, /입력 102/); else assert.match(box, /프로바이더 플러그인/);
    g.geminiFor("c|t", { message: [{ role: "char", data: "x", generationInfo: { model: "gemini-4-neon" } }] }); assert.equal(g.viaPlugin("c|t"), false, "리스 기본 모델로 바꾸면 풀림");
  }
});
