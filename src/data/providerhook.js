// 프로바이더 사용량 훅 받기(12-14). 리스는 양쪽 헤더가 서로를 허락한 플러그인의 메시지만 전달하고 보낸 이름(sender)을 붙여 준다. 허용 목록 밖이면 버린다
import { USAGE_CHANNEL, IPC_PLUGINS, cleanUsage, noteUsage, PM_NAME, SELF_NAME, usageFromPm } from "../engine/providerusage.js";
export async function startProviderHook(api, { allow = IPC_PLUGINS, log = () => {} } = {}) {
  if (typeof api?.addPluginChannelListener !== "function") return false;   // 채널이 없는 예전 리스
  const told = new Set();
  await api.addPluginChannelListener(USAGE_CHANNEL, (message, info) => {
    try {
      const sender = String(info?.sender ?? ""); if (!allow.includes(sender)) return;
      const u = cleanUsage(message, sender); if (u) noteUsage(u);
      const k = `${sender}:${!!u}`; if (!told.has(k)) { told.add(k); log(u ? `${sender}에서 사용량을 받고 있어요` : `${sender}가 보낸 사용량의 모양이 규격과 달라 쓰지 않았어요`); }
    } catch (e) { log("사용량 받기 실패", e?.message ?? e); }
  });
  return true;
}

// ── 12-16 유미(Provider Manager) 메타데이터 훅 ──
// 유미가 정한 규격(hook-ipc v1): 우리가 'metadata' 훅을 등록하면, 사용자가 유미 훅 탭에서 켰을 때 모델 시도가 끝날 때마다 메타데이터(모델·토큰·결과만, 글 없음)를 보내 준다.
// 요청·응답은 바꾸지 않는다. 등록 응답이 없으면 2초마다 새 ID로 다시(최대 5번 — 유미 공식 클라이언트와 같게). 리스는 아직 리스너가 없는 채널로 온 메시지를 버리므로 리스너를 먼저 단다
export const PM_HOOK_ID = "dusk_cache_usage", HOOK_REQ = "hook-ipc.v1/request", HOOK_RES = "hook-ipc.v1/response", HOOK_EVT = "hook-ipc.v1/event";
const rid = () => `dusk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export function pmEnvelope(type, method, params, instanceId, extra = {}) {
  return { protocol: "hook-ipc", version: 1, id: rid(), type, method, sender: { pluginName: SELF_NAME, instanceId }, ...(params !== undefined ? { params } : {}), meta: { traceId: rid(), createdAt: Date.now(), ...extra }, };
}
export const PM_HOOK_DEF = { id: PM_HOOK_ID, name: "Dusk 캐시 상자 사용량", description: "Dusk 캐시 상자에 실제 입력·캐시 토큰을 보여 줘요. 요청과 응답은 바꾸지 않아요(모델·토큰·결과만 받아요).", type: "metadata" };
export async function startPmHook(api, { log = () => {}, tries = 5, gapMs = 2000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  if (typeof api?.addPluginChannelListener !== "function" || typeof api?.postPluginChannelMessage !== "function") return { ok: false, why: "no-channel" };
  const inst = rid(), waits = new Map(); let said = false, state = { ok: false, why: "no-answer" };
  const fromPm = (env, info) => { const s = info?.sender; return env?.protocol === "hook-ipc" && env?.version === 1 && (s ? s === PM_NAME : env?.sender?.pluginName === PM_NAME); };
  await api.addPluginChannelListener(HOOK_RES, (env, info) => { try { if (!fromPm(env, info)) return; const w = waits.get(env.id); if (w) { waits.delete(env.id); w(env); } } catch { /* 무시 */ } });
  await api.addPluginChannelListener(HOOK_REQ, (env, info) => {
    try {
      if (!fromPm(env, info) || env.type !== "event") return;   // 응답을 보내지 않는다(유미 규격)
      if (env.method !== "hooks/metadata" || env.params?.hookId !== PM_HOOK_ID) return;
      const u = usageFromPm(env.params); if (u) noteUsage(u);
      if (!said) { said = true; log(u ? "유미(Provider Manager)에서 사용량을 받고 있어요" : "유미가 보낸 사용량 모양이 예상과 달라 쓰지 않았어요"); }
    } catch (e) { log("유미 사용량 받기 실패", e?.message ?? e); }
  });
  for (let k = 0; k < tries; k++) {
    const env = pmEnvelope("request", "hooks/register", { hooks: [PM_HOOK_DEF] }, inst, { timeoutMs: gapMs * tries });
    const got = new Promise((r) => { waits.set(env.id, r); });
    try { await api.postPluginChannelMessage(PM_NAME, HOOK_REQ, env); } catch (e) { return { ok: false, why: "send", error: String(e?.message ?? e) }; }
    const res = await Promise.race([got, sleep(gapMs).then(() => null)]); waits.delete(env.id);
    if (!res) continue;
    if (res.type === "error") { state = { ok: false, why: "error", error: String(res.error?.code ?? "") }; break; }
    const ok = Array.isArray(res.result?.registered) && res.result.registered.includes(PM_HOOK_ID);
    state = ok ? { ok: true } : { ok: false, why: "rejected", error: String(res.result?.errors?.[0]?.reason ?? "").slice(0, 120) }; break;
  }
  log(state.ok ? "유미(Provider Manager)에 사용량 훅을 등록했어요 — 유미 훅 탭에서 ‘Dusk 캐시 상자 사용량’을 켜면 실제 캐시 토큰이 보여요" : `유미 사용량 훅 등록 안 됨(${state.why}${state.error ? ": " + state.error : ""})`);
  try { api.onUnload?.(() => api.postPluginChannelMessage(PM_NAME, HOOK_EVT, pmEnvelope("event", "hooks/unregister", { all: true }, inst)).catch?.(() => {})); } catch { /* 없음 */ }
  globalThis.__duskPmHook = state;
  return state;
}
