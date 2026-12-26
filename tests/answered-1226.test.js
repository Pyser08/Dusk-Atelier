// 12-26 답을 못 받고 다시 보낸 턴: 마지막으로 답을 받은 요청과 견준다 · 유미가 알려 준 것으로 까닭 가리기 · 생각 서명 표식
import test from "node:test";
import assert from "node:assert/strict";
import { noteSend, noteAnswer, baseOf, signCount, KEEP_SENDS } from "../src/engine/answered.js";
import { createGemTail } from "../src/data/gemtail.js";
import { noteUsage, cleanUsage, usageFromPm } from "../src/engine/providerusage.js";
import { verdict } from "../src/engine/cacheview.js";
import { sureOf } from "../src/engine/breakproof.js";
import { createCacheView } from "../src/data/cacheview.js";
import { isWarm } from "../src/engine/cachestats.js";

const chatOf = (...m) => ({ message: m.map(([role, id]) => ({ role, chatId: id, data: id })) });
test("기준: 답을 받은 요청만 기준이 되고, 모르면 null", () => {
  let l = noteSend(null, { at: 1, chat: chatOf(["user", "u1"]) }); assert.equal(baseOf(l, 1), null);
  l = noteSend(l, { at: 2, chat: chatOf(["user", "u1"]) }); assert.equal(baseOf(l, 2), null, "답을 받은 기록이 없으면 추측하지 않는다");
  noteAnswer(l, 1); assert.deepEqual([baseOf(l, 2).at, baseOf(l, 2).lost], [1, 0]);
  l = noteSend(l, { at: 3, chat: chatOf(["user", "u1"]) }); assert.deepEqual([baseOf(l, 3).at, baseOf(l, 3).lost], [1, 1], "2번 요청은 답이 없었다");
  l = noteSend(l, { at: 4, chat: chatOf(["user", "u1"], ["char", "a1"], ["user", "u2"]) }); assert.deepEqual([baseOf(l, 4).at, baseOf(l, 4).lost], [3, 0], "채팅이 이어졌으면 토큰을 못 읽었어도 답을 받은 것");
  for (let i = 5; i < 30; i++) noteSend(l, { at: i }); assert.equal(l.length, KEEP_SENDS);
});
test("생각 서명 표식은 지난 답에 있는 것만 센다", () => {
  const m = "<!-- pm:think:v1:s:ab-1 -->"; assert.equal(signCount([{ role: "assistant", content: "답" + m }, { role: "user", content: m }, { role: "assistant", content: "답 <!-- pm:tool:v1:s:x -->" }, { role: "assistant", content: m + m }]), 3); assert.equal(signCount(null), 0);
});

function host() {
  const h = { t: 1.79e12, store: new Map(), sent: [] };
  h.g = createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, pluginStorage: { getItem: async (k) => h.store.get(k) ?? null, setItem: async (k, v) => { h.store.set(k, v); } } }, { now: () => h.t, onSent: (e) => { h.last = e; } });
  h.send = async (n, { sys = "본문 ", reply = true, cached = 0, model = "gemini-4-pro", conf = "c1", mark = "" } = {}) => {
    const L = "긴 글이에요 ".repeat(400), message = Array.from({ length: n }, (_, i) => [{ role: "user", data: `U${i} ${L}`, chatId: `u${i}` }, { role: "char", data: `A${i} ${L}${mark}`, chatId: `a${i}`, generationInfo: { model: "pluginmodel:::gemini-4-pro" } }]).flat(); message.push({ role: "user", data: "끝" + n, chatId: "u" + n });
    const out = await h.g.track([{ role: "system", content: sys + L }, ...message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId }))], { message }, "p", { autoFit: false });
    h.g.noteStages?.("p", { out: out.map((m) => ({ r: m.role, t: m.content })), raw: [], chat: [], mods: [] }); h.g.noteOwn(out); const at = h.t; if (!reply) return null;
    noteUsage(cleanUsage({ requestId: `q${at}`, mode: "model", startedAt: at + 100, endedAt: at + 3000, inputTokens: 60000 + n * 1000, cachedTokens: cached, model, conf }, "provider-manager")); return h.g.read("p", at, "", at + 3000, at + 500);
  };
  return h;
}
const fresh = (t) => { globalThis.__duskProviderUsage = []; globalThis.__duskPmHook = { ok: true }; t.after(() => { delete globalThis.__duskPmHook; globalThis.__duskProviderUsage = []; }); };
test("답을 못 받은 요청이 끼면 간격과 글 비교를 마지막으로 답을 받은 요청부터 잰다", async (t) => {
  fresh(t); const h = host(); await h.send(3, { cached: 50000 }); h.t += 60e3; const ok = await h.send(4, { cached: 60000 }); assert.equal(ok.base, undefined, "보통 턴은 예전과 같다"); assert.ok(ok.own.rest < 10);
  h.t += 400e3; await h.send(5, { sys: "바뀐 본문 ", reply: false }); h.t += 7e3; await h.send(5, { sys: "바뀐 본문 ", reply: false }); h.t += 7e3;
  const r = await h.send(5, { sys: "바뀐 본문 " }); assert.deepEqual(r.base, { gap: 414e3, lost: 2 });
  assert.ok(r.own.at === 0 && r.own.rest > 2050, "직전(답 없음)과는 같아도, 답을 받은 요청과는 맨 앞부터 다르다: " + JSON.stringify(r.own));
});
test("앞 요청을 못 읽었어도 채팅이 이어졌으면 답을 받은 것으로 본다", async (t) => {
  fresh(t); const h = host(); await h.send(3, { cached: 50000 }); h.t += 60e3; await h.send(4, { reply: false }); h.t += 60e3; const r = await h.send(5, { cached: 60000 }); assert.equal(r.base, undefined);
});
test("유미가 알려 준 모델·모델 설정이 앞 요청과 다르면 그것을 까닭으로 말한다", async (t) => {
  fresh(t); const h = host(); await h.send(3); h.t += 30e3; const a = await h.send(4, { conf: "c2" }); assert.deepEqual([a.prevConf, a.prevModel], [true, "gemini-4-pro"]); h.t += 30e3; const b = await h.send(5, { conf: "c2" }); assert.equal(b.prevConf, false);
  const V = (x, r = {}) => verdict({ n: 5, gap: 30e3, input: 60000, cached: 0, hook: true, model: "gemini-4-pro", own: { at: 9, same: 58000, rest: 0 }, ...r }, { info: { model: "gemini-4-pro" }, ...x });
  assert.match(V({ prevConf: true })[1], /다른 모델 설정/); assert.match(V({ prevModel: "gemini-3.8-flash" })[1], /모델이 바뀌었어요/); assert.match(V({ signs: 11 })[1], /추론 서명 복원 제한/); assert.doesNotMatch(V({ signs: 10 })[1], /서명/);
  assert.match(V({}, { gap: 200e3 })[1], /3분 20초 떨어졌어요/); assert.match(V({})[1], /키·지역 돌려 쓰기/); assert.match(V({}, { lostN: 2 })[1], /바로 앞 요청 2번은 답을 받지 못해/); assert.equal(V({ prevConf: true })[0], "plugin");
  assert.equal(usageFromPm({ kind: "main", requestId: "r", outcome: { status: "success" }, metadata: { startedAt: 1.79e12, durationMs: 10, model: { id: "cfg-1", modelId: "gemini-4-pro" }, usage: { input: 10, cacheRead: 0 } } }).conf, "cfg-1");
  const p = { whole: true, seen: "dusk", prov: "same", path: "unk", cfg: "unk", mver: "same" }; assert.equal(sureOf(p, "server"), "below"); assert.equal(sureOf({ ...p, mver: "diff" }, "server"), "mver"); assert.equal(sureOf({ ...p, path: "diff" }, "server"), "path"); assert.equal(sureOf(p, "server", 200e3), "rest");
});

test("⚡ 상자 기록: 답을 못 받은 요청이 끼면 간격은 마지막으로 답을 받은 요청부터, 답이 나온 요청은 엔진에 알린다", async () => {
  const hooks = {}, recs = [], saw = [], T0 = 1.79e12, base = { [T0 + 420e3]: { gap: 420e3, lost: 1 }, [T0 + 430e3]: { gap: 5e3, lost: 1 } }; let sent;
  const api = { pluginStorage: { getItem: async () => null, setItem: async () => {} }, addRisuScriptHandler: async (k, f) => { hooks[k] = f; }, removeRisuScriptHandler: async () => {} };
  const v = createCacheView(api, { tail: { setOnSent: (f) => { sent = f; }, answered: (k, at) => { saw.push(at); }, read: async (k, at) => ({ gemini: true, input: 60000, cached: 0, info: { hasCacheField: true, model: "gemini-4-pro" }, ...(base[at] ? { base: base[at] } : {}) }), denied: () => false, viaPlugin: () => false }, quietMs: 5, retry: [0], docWait: 1, wireRetry: [0], ensureDoc: async () => ({ querySelector: async () => null }), onRecord: (r) => recs.push(r) }); await v.start();
  const turn = async (at, n, out = true) => { sent({ key: "c", sentAt: at, n }); if (out) { await hooks.output(`답 ${n} ` + "본문이에요 ".repeat(30)); await new Promise((r) => setTimeout(r, 60)); } };
  await turn(T0, 3); await turn(T0 + 413e3, 4, false); await turn(T0 + 420e3, 5); await turn(T0 + 430e3, 6); await v.stop();
  assert.deepEqual(recs.map((r) => [r.gap, r.lostN]), [[0, undefined], [420e3, 1], [10e3, undefined]], "기준이 더 가까울 수는 없으니 그런 값은 안 쓴다"); assert.deepEqual(saw, [T0, T0 + 420e3, T0 + 430e3]);
  assert.equal(isWarm(recs[1]), false, "7분 전에 마지막으로 답을 받았으니 이어져야 할 턴이 아니다"); assert.equal(recs[1].vd, "cold");
});
