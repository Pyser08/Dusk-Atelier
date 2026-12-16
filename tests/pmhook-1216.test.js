// 12-16 유미(Provider Manager) 메타데이터 훅: 등록 → 이벤트로 받은 사용량이 캐시 상자 장부에 들어가는지
import test from "node:test";
import assert from "node:assert/strict";
import { startPmHook, PM_HOOK_ID, HOOK_REQ, HOOK_RES } from "../src/data/providerhook.js";
import { usageFromPm, pickUsage, PM_NAME, IPC_PLUGINS } from "../src/engine/providerusage.js";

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
