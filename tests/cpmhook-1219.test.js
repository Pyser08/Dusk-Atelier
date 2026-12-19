// 12-19 컵케이크 프로바이더 매니저(CPM) 요청 정보 알림: 구독 → 알림으로 받은 사용량이 캐시 상자 장부에 들어가는지
import test from "node:test";
import assert from "node:assert/strict";
import { startCpmHook, CPM_CH } from "../src/data/providerhook.js";
import { usageFromCpm, pickUsage, CPM_NAME, IPC_PLUGINS } from "../src/engine/providerusage.js";

function fakeTimers() {
  let t = 0, id = 0; const q = new Map();
  return { setTimeout: (fn, ms) => { q.set(++id, { at: t + ms, fn }); return id; }, clearTimeout: (i) => q.delete(i),
    async advance(ms) { const end = t + ms; for (;;) { const next = [...q.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!next) break; q.delete(next[0]); t = next[1].at; next[1].fn(); await Promise.resolve(); } t = end; }, pending: () => q.size };
}
function fakeRisu({ answer = true, enabled = true } = {}) {
  const ch = new Map(), sent = []; let unload = null;
  const api = {
    addPluginChannelListener: async (c, fn) => { ch.set(c, fn); },
    postPluginChannelMessage: async (to, c, data) => { sent.push({ to, c, data }); if (to === CPM_NAME && c === CPM_CH.SUB && answer) ch.get(CPM_CH.SUB_RES)?.({ _reqId: data._reqId, ok: true, enabled, version: 1 }, { sender: CPM_NAME, channel: CPM_CH.SUB_RES }); },
    onUnload: (fn) => { unload = fn; },
  };
  const event = (data, sender = CPM_NAME) => ch.get(CPM_CH.EVENT)?.(data, { sender, channel: CPM_CH.EVENT });
  return { api, sent, event, unload: () => unload?.() };
}
const tick = () => new Promise((r) => setTimeout(r, 0));
const ev = (over = {}) => ({ v: 1, requestId: "r" + Math.random(), kind: "main", selected: true, status: "success", httpStatus: 200,
  model: { id: "gemini-4", apiModelId: "gemini-4-carbon", name: "[Google] Gemini 4", provider: "Google" }, startedAt: Date.now(), durationMs: 900, durationKind: "full",
  usage: { input: 100000, cacheRead: 90000, output: 800, reasoning: 1200 }, cost: { usd: 0.0123 }, ...over });

test("헤더 허용 목록에 CPM 이름이 들어간다(공백 없음)", () => { assert.ok(IPC_PLUGINS.includes("Cupcake_Provider_Manager")); assert.ok(!/\s/.test(CPM_NAME)); });

test("알림 → 장부 한 줄: 입력·캐시·출력(추론 포함)·비용·모델", () => {
  const t = Date.now(), u = usageFromCpm(ev({ requestId: "a1", startedAt: t, serviceTier: "flex" }));
  assert.equal(u.sender, CPM_NAME); assert.equal(u.mode, "model"); assert.equal(u.model, "gemini-4-carbon");
  assert.equal(u.input, 100000); assert.equal(u.cached, 90000); assert.equal(u.out, 2000); assert.equal(u.cost, 0.0123); assert.equal(u.tier, "flex");
  assert.equal(u.endedAt, t + 900); assert.equal(u.ok, true);
});
test("모르는 값은 추측하지 않는다 · 보조·답으로 안 쓴 요청·다른 버전", () => {
  const u = usageFromCpm(ev({ usage: { input: 5000 }, cost: { unknown: true } })); assert.equal(u.cached, null); assert.equal(u.out, null); assert.equal(u.cost, undefined);
  assert.equal(usageFromCpm(ev({ usage: undefined, cost: undefined })).input, null);
  assert.equal(usageFromCpm(ev({ kind: "aux", slot: "translation" })).mode, "aux:translation");
  assert.equal(usageFromCpm(ev({ selected: false })), null); assert.equal(usageFromCpm(ev({ v: 2 })), null); assert.equal(usageFromCpm(null), null);
  assert.equal(usageFromCpm(ev({ status: "error" })).ok, false);
  assert.equal(usageFromCpm(ev({ durationKind: "ttfb" })).endedAt, null, "첫 응답까지 잰 시간은 끝난 시각이 아니다");
});

test("구독: 첫 답까지 3초마다, 그 뒤 1분마다 · 받은 알림은 캐시 상자 값으로", async () => {
  globalThis.__duskProviderUsage = [];
  const tm = fakeTimers(), f = fakeRisu({ answer: false }), logs = [];
  const h = await startCpmHook(f.api, { timers: tm, log: (m) => logs.push(m) }); await tick();
  assert.equal(f.sent.length, 1); assert.equal(f.sent[0].to, CPM_NAME); assert.equal(f.sent[0].c, CPM_CH.SUB); assert.ok(f.sent[0].data._reqId);
  await tm.advance(3000); await tick(); assert.equal(f.sent.length, 2); assert.notEqual(f.sent[0].data._reqId, f.sent[1].data._reqId, "매번 새 _reqId");
  assert.equal(h.state.ok, false);
  h.stop();
  const g = fakeRisu();   // 답하는 CPM
  const tm2 = fakeTimers(), h2 = await startCpmHook(g.api, { timers: tm2, log: (m) => logs.push(m) }); await tick();
  assert.equal(h2.state.ok, true); assert.equal(h2.state.enabled, true);
  await tm2.advance(59000); await tick(); assert.equal(g.sent.filter((x) => x.c === CPM_CH.SUB).length, 1, "답을 받았으면 1분 뒤에야");
  await tm2.advance(1000); await tick(); assert.equal(g.sent.filter((x) => x.c === CPM_CH.SUB).length, 2);
  const since = Date.now() - 10; g.event(ev({ requestId: "m1", startedAt: since + 50 }));
  g.event(ev({ requestId: "x", startedAt: since + 60 }), "someone-else");   // 보낸 이가 다르면 버린다
  const u = pickUsage(since); assert.equal(u.requestId, "m1"); assert.equal(u.cached, 90000);
  assert.ok(logs.some((m) => /사용량을 받고 있어요/.test(m)));
  assert.ok(!JSON.stringify(globalThis.__duskProviderUsage).includes("[Google]"), "모델 표시 이름 대신 API 모델 ID만");
  g.unload(); await tick(); assert.ok(g.sent.some((x) => x.c === CPM_CH.UNSUB), "끌 때 구독 해제"); assert.equal(tm2.pending(), 0);
  globalThis.__duskProviderUsage = [];
});
test("알림이 꺼진 CPM: 구독은 되지만 enabled false로 남는다", async () => {
  const tm = fakeTimers(), f = fakeRisu({ enabled: false }), h = await startCpmHook(f.api, { timers: tm }); await tick();
  assert.equal(h.state.ok, true); assert.equal(h.state.enabled, false); assert.equal(globalThis.__duskCpmHook.enabled, false); h.stop();
});
test("CPM이 없으면 정해진 횟수만 보내고 그만둔다", async () => {
  const tm = fakeTimers(), f = fakeRisu({ answer: false }), h = await startCpmHook(f.api, { timers: tm, maxTries: 4 }); await tick();
  await tm.advance(60000); await tick(); assert.equal(f.sent.length, 4); assert.equal(tm.pending(), 0); h.stop();
});
test("채널이 없는 예전 리스", async () => { assert.deepEqual(await startCpmHook({}), { ok: false, why: "no-channel" }); });
