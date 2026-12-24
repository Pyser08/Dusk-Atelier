// 12-16 유미(Provider Manager) 메타데이터 훅: 등록 → 이벤트로 받은 사용량이 캐시 상자 장부에 들어가는지
import test from "node:test";
import assert from "node:assert/strict";
import { startPmHook, PM_HOOK_ID, HOOK_REQ, HOOK_RES } from "../src/data/providerhook.js";
import { usageFromPm, pickUsage, pmHeard, PM_NAME, IPC_PLUGINS } from "../src/engine/providerusage.js";

function fakeRisu({ answer = true, drop = 0 } = {}) {
  const ch = new Map(), sent = [];
  const api = {
    addPluginChannelListener: async (c, fn) => { ch.set(c, fn); },
    postPluginChannelMessage: async (to, c, env) => {
      sent.push({ to, c, env });
      if (to === PM_NAME && env.method === "hooks/register" && answer && sent.filter((x) => x.env.method === "hooks/register").length > drop)
        setTimeout(() => ch.get(HOOK_RES)?.({ protocol: "hook-ipc", version: 1, id: env.id, type: "response", sender: { pluginName: PM_NAME, instanceId: "pm" }, result: { ok: true, registered: env.params.hooks.map((h) => h.id) }, meta: {} }, { sender: PM_NAME }), 5);
    },
  };
  const event = (params, sender = PM_NAME) => ch.get(HOOK_REQ)?.({ protocol: "hook-ipc", version: 1, id: "e1", type: "event", method: "hooks/metadata", sender: { pluginName: sender, instanceId: "pm" }, params, meta: {} }, { sender });
  return { api, sent, event };
}
const ev = (over = {}) => ({ hookId: PM_HOOK_ID, requestId: "r" + Math.random(), kind: "main", mode: "model", outcome: { status: "success" },
  metadata: { attemptIndex: 0, startedAt: Date.now(), durationMs: 900, model: { id: "m", modelId: "gemini-4-carbon", name: "Gemini 4" }, usage: { inputTokens: 100000, cachedInputTokens: 90000, outputTokens: 800 } }, ...over });

test("헤더 허용 목록에 유미와 자기 이름이 들어간다", () => { assert.ok(IPC_PLUGINS.includes("provider-manager") && IPC_PLUGINS.includes("dusk_atelier")); });
test("등록하고, 응답이 늦으면 다시 보낸다", async () => {
  const f = fakeRisu({ drop: 2 }), st = await startPmHook(f.api, { gapMs: 40 });
  assert.equal(st.ok, true); const regs = f.sent.filter((x) => x.env.method === "hooks/register");
  assert.equal(regs.length, 3); assert.equal(regs[0].env.params.hooks[0].type, "metadata"); assert.equal(regs[0].env.sender.pluginName, "dusk_atelier");
  assert.notEqual(regs[0].env.id, regs[1].env.id, "새 ID로 다시");
});
test("유미가 없으면 몇 번 보내고 조용히 그만둔다", async () => { const f = fakeRisu({ answer: false }), st = await startPmHook(f.api, { gapMs: 10, tries: 3 }); assert.equal(st.ok, false); assert.equal(f.sent.length, 3); });
test("메인 채팅 이벤트는 캐시 상자 장부로, 보조·다른 이의 이벤트는 본 답변으로 안 쓴다", async () => {
  globalThis.__duskProviderUsage = [];
  const f = fakeRisu(); await startPmHook(f.api, { gapMs: 40 }); const since = Date.now() - 10;
  f.event(ev({ kind: "auxiliary", mode: "model" })); f.event(ev(), "someone-else");
  assert.equal(pickUsage(since), null, "보조 요청·다른 발신자는 안 씀");
  f.event(ev()); const u = pickUsage(since);
  assert.equal(u.input, 100000); assert.equal(u.cached, 90000); assert.equal(u.model, "gemini-4-carbon");
});
test("입력에 캐시가 안 들어간 셈법이면 더해서 전체 입력으로", () => {
  const u = usageFromPm(ev({ metadata: { ...ev().metadata, usage: { inputTokens: 5000, cacheReadTokens: 95000, cacheWriteTokens: 0, outputTokens: 10 } } }));
  assert.equal(u.input, 100000); assert.equal(u.cached, 95000);
});
// 신고 #234: 429 뒤 재시도로 성공한 요청(attemptIndex 1+)도 본 답변 값으로 쓴다. 재시도가 15초 넘게 늦어도 첫 시도 기준
test("재시도 끝에 성공한 요청도 캐시 값을 읽는다", async () => {
  globalThis.__duskProviderUsage = [];
  const f = fakeRisu(); await startPmHook(f.api, { gapMs: 40 }); const since = Date.now() - 10, rid = "r-retry", t = Date.now();
  for (let i = 0; i < 5; i++) f.event(ev({ requestId: rid, outcome: { status: "error" }, metadata: { attemptIndex: i, startedAt: t + i * 6000, durationMs: 300, model: { modelId: "gemini-4-carbon" }, usage: {} } }));
  f.event(ev({ requestId: rid, metadata: { attemptIndex: 5, startedAt: t + 30000, durationMs: 900, model: { modelId: "gemini-4-carbon" }, usage: { inputTokens: 100000, cachedInputTokens: 90000, outputTokens: 800 } } }));
  const u = pickUsage(since);
  assert.ok(u, "재시도 성공 값이 읽혀야 함"); assert.equal(u.cached, 90000);
});

// 2.5.6 유미 1.22.3 실물로 확인한 네 가지
test("유미가 늦게 떠도 뒤에서 계속 등록하고, 등록이 풀려도 다음 요청에서 다시 등록한다", async () => {
  const f = fakeRisu({ drop: 4 }); let t = 1e6; const st = await startPmHook(f.api, { gapMs: 10, tries: 2, slowMs: 10, now: () => t });
  assert.equal(st.ok, false); assert.equal(st.why, "no-answer");
  for (let i = 0; i < 60 && !st.ok; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(st.ok, true, "뒤에서 다시 시도해 연결됨"); assert.equal(globalThis.__duskPmHook, st);
  const regs = () => f.sent.filter((x) => x.env.method === "hooks/register").length, n = regs();
  await st.again(); assert.equal(regs(), n, "방금 했으면 또 보내지 않음"); t += 30000; await st.again(); assert.equal(regs(), n + 1);
});
test("Dusk를 허락하지 않는 예전 유미면 까닭을 old로 남기고 되풀이하지 않는다", async () => {
  const f = fakeRisu({ answer: false }); f.api.getDatabase = async () => ({ plugins: [{ name: PM_NAME, enabled: true, allowedIPC: ["*", "risu64"] }] });
  const st = await startPmHook(f.api, { gapMs: 5, tries: 2, slowMs: 5, againMs: 0 }); assert.equal(st.why, "old");
  const n = f.sent.length; await st.again(); await new Promise((r) => setTimeout(r, 40)); assert.equal(f.sent.length, n);
});
const aux = (at, dur, id = "a" + Math.random()) => usageFromPm(ev({ requestId: id, kind: "auxiliary", mode: "v3", metadata: { ...ev().metadata, startedAt: at, durationMs: dur } }));
test("표식이 지워져 보조로 온 본 답변은 답이 끝난 때에 맞고 하나뿐일 때만 쓴다", () => {
  const T = Date.now() - 60000, done = T + 30000, pick = (l) => { globalThis.__duskProviderUsage = l; return pickUsage(T, Infinity, { near: 120e3, doneAt: done }); };
  assert.equal(pick([aux(T + 100, 29500)])?.cached, 90000);
  assert.equal(pick([aux(T + 100, 2000)]), null, "답보다 훨씬 먼저 끝난 진짜 보조 요청"); assert.equal(pick([aux(done + 500, 1000)]), null, "답이 끝난 뒤 시작한 보조 요청");
  assert.equal(pick([aux(T + 100, 29500), aux(T + 200, 29000)]), null, "둘이면 모름");
  globalThis.__duskProviderUsage = [aux(T + 100, 29500)]; assert.equal(pickUsage(T), null, "끝난 때를 모르면 안 씀");
});
test("도구를 쓴 답은 첫 요청의 입력·캐시, 비용은 제공사가 알려 준 값만", () => {
  const md = { ...ev().metadata, usage: { input: 3000, uncachedInput: 1200, cacheRead: 1800, output: 70 }, turns: [{ usage: { input: 1000, uncachedInput: 100, cacheRead: 900, output: 20 } }, { usage: { input: 2000, uncachedInput: 1100, cacheRead: 900, output: 50 } }], cost: { usd: 0.5, tier: "reported" } };
  const u = usageFromPm(ev({ metadata: md })); assert.deepEqual([u.input, u.cached, u.out, u.cost], [1000, 900, 70, 0.5]);
  assert.equal(usageFromPm(ev({ metadata: { ...md, cost: { usd: 0.5, tier: "estimated" } } })).cost, undefined);
});
test("알림은 왔는데 숫자가 없으면 empty, 아무것도 없으면 none", () => {
  const T = Date.now() - 1000; globalThis.__duskProviderUsage = []; assert.equal(pmHeard(T), "none");
  globalThis.__duskProviderUsage = [usageFromPm(ev({ metadata: { ...ev().metadata, usage: undefined } }))]; assert.equal(pmHeard(T), "empty");
});
