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
  try { const db = await api?.getDatabase?.(["plugins"], { include: { plugins: ["name", "enabled"] } }); const l = db?.plugins; if (!Array.isArray(l)) return null; return l.some((p) => p?.name === name && p?.enabled !== false); } catch { return null; }
}
// ── 12-16 유미(Provider Manager) 메타데이터 훅 ──
// 유미가 정한 규격(hook-ipc v1): 우리가 'metadata' 훅을 등록하면, 사용자가 유미 훅 탭에서 켰을 때 모델 시도가 끝날 때마다 메타데이터(모델·토큰·결과만, 글 없음)를 보내 준다.
// 요청·응답은 바꾸지 않는다. 등록 응답이 없으면 2초마다 새 ID로 다시(5번 뒤엔 startPmHook 설명대로). 리스는 아직 리스너가 없는 채널로 온 메시지를 버리므로 리스너를 먼저 단다
export const PM_HOOK_ID = "dusk_cache_usage", HOOK_REQ = "hook-ipc.v1/request", HOOK_RES = "hook-ipc.v1/response", HOOK_EVT = "hook-ipc.v1/event";
const rid = () => `dusk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export function pmEnvelope(type, method, params, instanceId, extra = {}) {
  return { protocol: "hook-ipc", version: 1, id: rid(), type, method, sender: { pluginName: SELF_NAME, instanceId }, ...(params !== undefined ? { params } : {}), meta: { traceId: rid(), createdAt: Date.now(), ...extra }, };
}
export const PM_HOOK_DEF = { id: PM_HOOK_ID, name: "Dusk 캐시 상자 사용량", description: "Dusk 캐시 상자에 실제 입력·캐시 토큰을 보여 줘요. 요청과 응답은 바꾸지 않아요(모델·토큰·결과만 받아요).", type: "metadata" };
// 2.5.6 유미가 Dusk보다 늦게 준비되면(폰·모델이 많을 때) 10초 만에 포기해 그 실행 내내 못 받았다 → 뒤에서 몇 분 더, 그 뒤엔 요청을 보낼 때마다(again) 다시 등록한다.
//   등록은 여러 번 해도 같은 자리를 덮을 뿐이다. 유미만 다시 불러와져 등록이 풀렸을 때도 다음 요청에서 이어진다
async function pmAllows(api) {   // 유미 머리말이 Dusk를 허락하나. true·false, 못 읽으면 null. 허락이 없으면 리스가 메시지를 알림 없이 버린다(1.22.0까지가 그랬다)
  try { const db = await api?.getDatabase?.(["plugins"], { include: { plugins: ["name", "allowedIPC"] } }), p = Array.isArray(db?.plugins) ? db.plugins.find((x) => x?.name === PM_NAME) : null; return Array.isArray(p?.allowedIPC) ? p.allowedIPC.includes(SELF_NAME) : null; } catch { return null; }
}
export async function startPmHook(api, { log = () => {}, tries = 5, gapMs = 2000, slowMs = 5000, slowTries = 48, againMs = 20000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now } = {}) {
  if (typeof api?.addPluginChannelListener !== "function" || typeof api?.postPluginChannelMessage !== "function") return { ok: false, why: "no-channel" };
  if (await pluginPresent(api, PM_NAME) === false) return (globalThis.__duskPmHook = { ok: false, why: "absent" });
  const inst = rid(), waits = new Map(); let said = false, stopped = false, lastAt = 0, told = "";
  const state = { ok: false, why: "no-answer", again: () => Promise.resolve(false) }; globalThis.__duskPmHook = state;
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
  const tell = () => { const k = `${state.ok}|${state.why ?? ""}`; if (k === told) return; told = k;
    log(state.ok ? "유미(Provider Manager)에 사용량 훅을 등록했어요 — 유미 훅 탭에서 ‘Dusk 캐시 상자 사용량’을 켜면 실제 캐시 토큰이 보여요" : `유미 사용량 훅 등록 안 됨(${state.why}${state.error ? ": " + state.error : ""})`); };
  // 한 번 등록해 본다. 답이 왔으면 true(거절도 답)
  async function once(waitMs) {
    const env = pmEnvelope("request", "hooks/register", { hooks: [PM_HOOK_DEF] }, inst, { timeoutMs: Math.max(waitMs, 60000) });   // 유미는 뜨는 동안 받은 요청을 모아 두고, 기한이 지난 것은 버린다
    const got = new Promise((r) => { waits.set(env.id, r); }); lastAt = now();
    try { await api.postPluginChannelMessage(PM_NAME, HOOK_REQ, env); } catch (e) { waits.delete(env.id); if (!state.ok) Object.assign(state, { why: "send", error: String(e?.message ?? e) }); return false; }
    const res = await Promise.race([got, sleep(waitMs).then(() => null)]);
    if (!res) { waits.set(env.id, settle); if (waits.size > 60) waits.delete(waits.keys().next().value); return state.ok; }   // 늦게 온 답도 받는다
    settle(res); return true;
  }
  function settle(res) {
    const ok = res.type !== "error" && Array.isArray(res.result?.registered) && res.result.registered.includes(PM_HOOK_ID);
    state.ok = ok; delete state.error; delete state.why;
    if (!ok) Object.assign(state, res.type === "error" ? { why: "error", error: String(res.error?.code ?? "") } : { why: "rejected", error: String(res.result?.errors?.[0]?.reason ?? "").slice(0, 120) });
    tell();
  }
  state.again = () => { if (stopped || state.why === "old" || now() - lastAt < againMs) return Promise.resolve(state.ok); return once(gapMs).catch(() => false); };
  try { api.onUnload?.(() => { stopped = true; return Promise.resolve(api.postPluginChannelMessage(PM_NAME, HOOK_EVT, pmEnvelope("event", "hooks/unregister", { all: true }, inst))).catch(() => {}); }); } catch { /* 없음 */ }
  if (await pmAllows(api) === false) state.why = "old";   // 그래도 처음 몇 번은 보내 본다(모두에게 열어 주는 리스에선 된다)
  for (let k = 0; k < tries && !stopped; k++) if (await once(gapMs)) return state;
  if (state.ok) return state;
  tell(); if (state.why === "old") return state;
  const nap = () => new Promise((r) => { const t = setTimeout(r, slowMs); t?.unref?.(); });
  (async () => { for (let k = 0; k < slowTries && !stopped && !state.ok; k++) { await nap(); if (stopped || state.ok || await once(slowMs)) return; } })().catch(() => {});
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
