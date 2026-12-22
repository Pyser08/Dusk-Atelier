// 프로바이더 사용량 훅 받기(12-14). 리스는 양쪽 헤더가 서로를 허락한 플러그인의 메시지만 전달하고 보낸 이름(sender)을 붙여 준다. 허용 목록 밖이면 버린다
import { USAGE_CHANNEL, IPC_PLUGINS, cleanUsage, noteUsage, PM_NAME, SELF_NAME, usageFromPm, CPM_NAME, usageFromCpm } from "../engine/providerusage.js";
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

// 신고 #304: 설치 안 된 프로바이더에 계속 보내면 리스가 보낼 때마다 콘솔에 '없는 플러그인' 경고를 남긴다 → 플러그인 목록에서 그 이름이 켜져 있을 때만 시작.
//   목록을 못 읽으면(권한·예전 리스) 예전처럼 시도한다(false만 '없음'으로 본다)
export async function pluginPresent(api, name) {
  try { const db = await api?.getDatabase?.(["plugins"]); const l = db?.plugins; if (!Array.isArray(l)) return null; return l.some((p) => p?.name === name && p?.enabled !== false); } catch { return null; }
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
  if (await pluginPresent(api, PM_NAME) === false) return (globalThis.__duskPmHook = { ok: false, why: "absent" });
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

// ── 12-19 컵케이크 프로바이더 매니저(CPM) 요청 정보 알림 ──
// CPM 규격(github.com/ruyari-cupcake/cupcake-provider-manager-ipc): cpm:metadata-subscribe로 구독하면, 사용자가 CPM 글로벌 탭 '플러그인 요청 정보 공유'를 켰을 때
// 요청이 끝날 때마다 cpm:request-metadata(모델·토큰·비용·시간만, 글 없음)를 보내 준다. CPM이 늦게 뜨면 요청이 사라지니 첫 답까지 3초마다, 그 뒤엔 CPM을 다시 불러와 구독이 풀려도 이어지게 1분마다 다시 신청한다.
// 보낸 이는 리스가 붙인 info.sender로만 가린다. 끌 때 구독 해제. 요청·응답은 바꾸지 않는다
export const CPM_CH = { SUB: "cpm:metadata-subscribe", SUB_RES: "cpm:metadata-subscribe-response", UNSUB: "cpm:metadata-unsubscribe", EVENT: "cpm:request-metadata" };
export async function startCpmHook(api, { log = () => {}, retryMs = 3000, everyMs = 60000, maxTries = 20, timers = globalThis } = {}) {
  if (typeof api?.addPluginChannelListener !== "function" || typeof api?.postPluginChannelMessage !== "function") return { ok: false, why: "no-channel" };
  if (await pluginPresent(api, CPM_NAME) === false) return { state: (globalThis.__duskCpmHook = { ok: false, enabled: false, why: "absent" }), stop: () => {} };
  const state = (globalThis.__duskCpmHook = { ok: false, enabled: false, why: "no-answer" });
  let n = 0, tries = 0, timer = null, stopped = false, said = false, saidOn = null;
  const fromCpm = (info) => info?.sender === CPM_NAME;
  await api.addPluginChannelListener(CPM_CH.SUB_RES, (data, info) => {
    try {
      if (!fromCpm(info) || !data || data.ok !== true) return;
      const first = !state.ok; state.ok = true; state.enabled = data.enabled === true; state.why = "";
      if (first && !stopped) { timers.clearTimeout(timer); timer = timers.setTimeout(loop, everyMs); }   // 첫 답이 오면 3초 재시도 대신 1분 뒤로
      if (saidOn !== state.enabled) { saidOn = state.enabled; log(state.enabled ? "컵케이크 프로바이더 매니저에 구독했어요 — 요청이 끝날 때마다 실제 캐시 토큰을 받아요" : "컵케이크 프로바이더 매니저에 구독했지만 알림이 꺼져 있어요 — CPM 글로벌 탭 ‘플러그인 요청 정보 공유’를 켜 주세요"); }
    } catch { /* 무시 */ }
  });
  await api.addPluginChannelListener(CPM_CH.EVENT, (data, info) => {
    try {
      if (!fromCpm(info)) return;
      const u = usageFromCpm(data); if (u) noteUsage(u);
      if (state.ok) state.enabled = true;   // 알림이 왔으면 켜진 것
      if (!said && (u || data?.kind === "main")) { said = true; log(u ? "컵케이크 프로바이더 매니저에서 사용량을 받고 있어요" : "컵케이크 프로바이더 매니저가 보낸 요청 정보 모양이 예상과 달라 쓰지 않았어요"); }
    } catch (e) { log("컵케이크 사용량 받기 실패", e?.message ?? e); }
  });
  const loop = () => {
    if (stopped) return;
    if (!state.ok && ++tries > maxTries) { log("컵케이크 프로바이더 매니저가 답하지 않아 구독을 그만뒀어요(없거나 꺼져 있음)"); return; }   // CPM이 없으면 1분쯤 뒤 조용히 끝
    Promise.resolve().then(() => api.postPluginChannelMessage(CPM_NAME, CPM_CH.SUB, { _reqId: `dusk-sub-${Date.now().toString(36)}-${++n}` })).catch(() => {});
    timer = timers.setTimeout(loop, state.ok ? everyMs : retryMs);
  };
  loop();
  // 신고 #304: 해제는 구독에 성공했을 때만(구독한 적 없으면 보낼 곳도 없다)
  const stop = () => { if (stopped) return; stopped = true; timers.clearTimeout(timer); if (state.ok) Promise.resolve().then(() => api.postPluginChannelMessage(CPM_NAME, CPM_CH.UNSUB, {})).catch(() => {}); };
  try { api.onUnload?.(stop); } catch { /* 없음 */ }
  return { state, stop };
}
