// 12-18 캐시 유지 핑(사용자 요청): Gemini 4는 캐시 시간을 고를 수 없고(명시적 캐시 없음) 자동 캐시는 최소 5분만 보장된다.
// 쉬는 동안 정한 분마다 직전 본 요청과 똑같은 요청을 출력 아주 짧게 다시 보내 캐시를 살려 둔다. 여기는 순수 계산만(data/keepalive.js가 쓴다)
//  - 리스 기본 경로: 플러그인이 메인 모델을 부르고(runLLMModel), 바디 인터셉터가 그 요청 본문을 직전 본 요청 본문으로 바꾸되 출력 길이만 줄인다
//  - 프로바이더 플러그인 경로: 직전 본 요청의 최종 메시지를 그대로 넘긴다. 리스는 프로바이더에 '최대 응답'(maxResponse)을 출력 한도로 넘기므로,
//    부르는 순간에만 그 값을 낮췄다가 바로 되돌린다(12-23, data/keepalive.js withCap — 리스·포켓리스·바드 모두 부르는 즉시 읽는다)
export const KEEPALIVE_DEFAULTS = Object.freeze({ on: false, every: 3, idle: 30, maxOut: 10 });   // 2.5.0 기본 4→3분: 허브 깨짐 표본 대부분이 3~5분 간격(자동 캐시가 5분보다 일찍 사라짐)
export const KEEPALIVE_CHANNEL = "dusk-keepalive";
const clamp = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
// 저장값(idx.settings.inject.keepAlive) → 쓸 값. every: 몇 분마다(1~55), idle: 실제 메시지 없이 몇 분 지나면 멈출지(5~240)
export function keepAliveCfg(raw) {
  const r = raw && typeof raw === "object" ? raw : {}, D = KEEPALIVE_DEFAULTS;
  return { on: r.on === true, every: clamp(r.every, 1, 55, D.every), idle: clamp(r.idle, 5, 240, D.idle), maxOut: D.maxOut };
}
// 다음에 할 일: { kind: "none" } · { kind: "stop", why } · { kind: "ping", at }
export function nextAction(st, cfg, now) {
  if (!cfg?.on || !st?.lastMainAt || st.stopWhy) return { kind: "none" };
  const idleMs = cfg.idle * 60e3, at = Math.max(st.lastMainAt, st.lastPingAt || 0) + cfg.every * 60e3;
  if (now - st.lastMainAt >= idleMs || at - st.lastMainAt > idleMs) return { kind: "stop", why: "idle" };
  return { kind: "ping", at };
}
// 신고 #363: 폰 화면이 꺼지거나 컴퓨터가 잠들면 브라우저가 타이머를 멈춰, 밀린 핑이 돌아온 뒤에야 나간다. 그때는 캐시가 이미 식어 입력 값만 다시 낸다
//   slept: 타이머가 정한 때보다 SLIP_MS 넘게 늦게 불렸다(뒤로 간 탭은 1분에 한 번만 돌아 조금 늦는 일은 흔하다)
//   cold: 마지막으로 데운 뒤 자동 캐시가 남는 시간(5분)과 정한 간격을 모두 넘겼다. 간격을 5분보다 길게 정한 사람은 오래 남는 캐시를 쓰는 것이라 그 간격을 따른다
export const SLIP_MS = 20e3, WARM_MS = 5 * 60e3, COLD_SLACK = 90e3;
export const slept = (dueAt, now) => dueAt > 0 && now - dueAt > SLIP_MS;
export const cold = (warmAt, cfg, now) => now - warmAt > Math.max(WARM_MS, cfg.every * 60e3 + COLD_SLACK);
// 리스 기본 경로에서 보낼 표시 메시지(인터셉터가 이 글자로 핑 요청을 알아보고 본문을 통째로 바꾼다. 못 바꾸면 이 짧은 글만 나가 비용이 거의 없다)
export const pingTag = (id) => `[Dusk keepalive ${id}]`;
export const nonceMessages = (id) => [{ role: "user", content: `${pingTag(id)} 짧게 답해 주세요.` }];
// 직전 본 요청 본문(JSON 글) → 출력 한도만 줄인 핑 본문. 못 읽거나 한도를 걸 수 없는 모양이면 null
// 12-23 추론 단계·예산은 절대 건드리지 않는다: 12-19에 low로 내렸는데, 구글 문서상 thinking_level은 요청 맨 앞에 읽히는 값이라 바꾸면 앞부분이 통째로 달라진다
//   → 핑이 데운 것은 '다른 요청'의 캐시라 본 대화에는 쓸모가 없었다. 출력은 한도(추론까지 합친 값)로만 묶는다
// 한도 칸은 본문 모양으로 고른다(모델 이름을 보지 않는다): contents → maxOutputTokens · messages → max_completion_tokens/max_tokens · input(Responses API) → max_output_tokens(최소 16)
export const RESPONSES_MIN = 16;
export const outCapOf = (b, maxOut) => (b && !Array.isArray(b.contents) && !Array.isArray(b.messages) && b.input != null ? Math.max(RESPONSES_MIN, maxOut) : maxOut);
export function patchBody(body, maxOut = KEEPALIVE_DEFAULTS.maxOut) {
  let b = body; if (typeof body === "string") { try { b = JSON.parse(body); } catch { return null; } } else if (body && typeof body === "object") b = { ...body };
  if (!b || typeof b !== "object" || Array.isArray(b)) return null;
  if (Array.isArray(b.contents)) {
    const k = b.generation_config ? "generation_config" : b.generationConfig ? "generationConfig" : "generation_config";
    const g = { ...(b[k] && typeof b[k] === "object" ? b[k] : {}) }; delete g.max_output_tokens; b[k] = { ...g, maxOutputTokens: maxOut };
  } else if (Array.isArray(b.messages)) {
    if (Number(b.thinking?.budget_tokens) >= maxOut) return null;   // Claude 고정 추론 예산: 한도가 예산보다 작으면 오류, 예산을 바꾸면 캐시가 깨진다 → 핑을 보내지 않는다
    if (b.max_completion_tokens != null) { b.max_completion_tokens = maxOut; delete b.max_tokens; } else b.max_tokens = maxOut;
  } else if (Array.isArray(b.input) || typeof b.input === "string") b.max_output_tokens = outCapOf(b, maxOut);
  else return null;
  // 핑은 한 번에 받는 요청으로 나간다(runLLMModel) → 흘려 받기 표시를 뗀다(그대로 두면 답을 못 읽는다)
  delete b.stream; delete b.stream_options;
  return JSON.stringify(b);
}
// 핑 출력(추론 포함)이 이보다 크면 출력 한도가 안 걸린 것(제공자·프로바이더가 한도를 무시).
// 12-23 세 번 → 한 번: 그런 핑은 그 자리에서 멈추고, 같은 연결로는 COSTLY_REST 동안 다시 보내지 않는다(전엔 메시지를 보낼 때마다 세 번씩 다시 나갔다)
export const PING_OUT_MAX = 200, COSTLY_REST = 6 * 60 * 60e3;
// Gemini 응답 사용량(리스가 인터셉터에 'meta_gemini'로 넘겨 준 것) → { input, cached, out }
export function usageFromMeta(meta) {
  const u = meta?.usageMetadata; if (!u || typeof u !== "object") return null;
  const n = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  const input = n(u.promptTokenCount); if (input == null) return null;
  return { input, cached: n(u.cachedContentTokenCount) ?? 0, out: (n(u.candidatesTokenCount) ?? 0) + (n(u.thoughtsTokenCount) ?? 0) };
}
// OpenAI 형식은 리스가 사용량을 넘겨 주지 않는다 → 핑 뒤 리스 요청 기록에서 이번 핑의 답을 찾아 읽는다(read: 응답 글 → { input, cached, output, … }). 못 찾으면 null
export function usageFromLogs(logs, since, read) {
  const ts = (l) => { const n = Number(l?.timestamp ?? NaN); return Number.isFinite(n) ? n : Date.parse(l?.date ?? "") || null; };
  for (const l of Array.isArray(logs) ? logs : []) { if (!isPingLog(l)) continue; const at = ts(l); if (at != null && at < since - 2000) continue;
    let u = null; try { u = read(typeof l.response === "string" ? l.response : JSON.stringify(l.response ?? "")); } catch { /* 모양이 다름 */ }
    if (u?.input > 0) return { input: u.input, cached: u.cached ?? null, out: Math.max(Number(u.output ?? u.out) || 0, Number(u.think) || 0) }; }
  return null;
}
// 캐시가 실제로 이어졌나: hit(입력의 절반 이상이 캐시) · miss · unknown(값 없음)
export function judgePing(u) {
  if (!u || !(u.input > 0) || u.cached == null) return "unknown";
  return u.cached >= u.input * 0.5 ? "hit" : "miss";
}
// 핑 요청이 리스 요청 기록에 남아 캐시 상자가 그것을 그 턴 값으로 읽지 않게: 보낸 핑의 본문 길이와 한도를 기억해 두고 기록에서 뺀다
// 프로바이더 경로는 최종 본문을 못 보니 길이 없이 한도와 보낸 동안(from~to)으로 가린다
const book = () => (globalThis.__duskPingBodies ??= []);
export function notePingBody(body, maxOut = KEEPALIVE_DEFAULTS.maxOut, span = null) {
  const l = book(), e = { len: body == null ? null : String(body).length, maxOut, ...(span ?? {}) }; l.push(e); if (l.length > 20) l.splice(0, l.length - 20); return e;
}
// 12-18 본문을 못 바꿔 표시 글만 나간 핑도 기록에 남는다 → 표시 글('[Dusk keepalive ')이 든 기록도 핑으로 본다
const PING_MARK = "[Dusk keepalive ", CAP_KEYS = "maxOutputTokens|max_output_tokens|max_completion_tokens|max_tokens";
export function isPingLog(log) {
  if (!log) return false;
  const body = typeof log.body === "string" ? log.body : log.body != null ? (() => { try { return JSON.stringify(log.body); } catch { return ""; } })() : "";
  if (!body) return false;
  if (body.includes(PING_MARK)) return true;
  const l = book(); if (!l.length) return false;
  const at = Number(log.timestamp ?? NaN);
  return l.some((p) => new RegExp(`"(?:${CAP_KEYS})"\\s*:\\s*${p.maxOut}\\s*[,}\\n]`).test(body) && (p.len != null ? Math.abs(body.length - p.len) <= Math.max(256, p.len * 0.05) : !Number.isFinite(at) || (at >= p.from - 1000 && at <= (p.to ?? Infinity) + 1000)));
}
export const dropPingLogs = (logs) => (Array.isArray(logs) ? logs.filter((l) => !isPingLog(l)) : logs);
// 설정 화면 한 줄(상태 → 글)
const kaWhen = (at) => { try { return new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
export function keepAliveLine(s) {
  if (!s?.on) return "꺼져 있어요.";
  const last = s.last ? ` · 마지막 ${kaWhen(s.last.at)} ${s.last.verdict === "hit" ? "캐시 맞음" : s.last.verdict === "miss" ? "캐시 안 맞음" : s.last.verdict === "unknown" ? "캐시 확인 못 함" : "실패"}${s.last.costly ? " · 출력 과다" : ""}${s.last.input ? `(입력 ${s.last.input.toLocaleString()} 중 캐시 ${Number(s.last.cached ?? 0).toLocaleString()}, 출력 ${Number(s.last.out ?? 0).toLocaleString()})` : ""}` : "";
  const head = s.restUntil ? `${s.why}(${kaWhen(s.restUntil)}까지 쉬어요). 껐다 켜면 바로 다시 해 봐요` : s.stopWhy ? `${s.why}. 다음 메시지를 보내면 다시 시작해요` : s.nextAt ? `다음 핑 ${kaWhen(s.nextAt)}` : "다음 메시지를 보내면 시작해요";
  return `${head}${s.n ? ` · 보낸 핑 ${s.n}번` : ""}${last}${s.route === "plugin" ? " · 프로바이더 경로" : ""}`;
}
// 새 화면(달)에 보일 한 줄(신고 #363: 멈춰 있어도 '지키고 있어요'로만 보였다). ok: 지금 지키는 중인가
const KA_SAY = { idle: "오래 쉬어서 멈췄어요.", chat: "다른 채팅으로 옮겨서 멈췄어요.", miss: "캐시가 이미 식어 있어서 멈췄어요.", late: "화면이 꺼진 동안 지키지 못했어요.", nobody: "보낸 글을 읽지 못해서 멈췄어요.", denied: "리스가 요청 바꾸기를 허락하지 않아서 멈췄어요.", fail: "보내지 못해서 멈췄어요.", noswap: "이 연결에서는 짧게 보낼 수 없어서 멈췄어요.", stopped: "생성 중지를 눌러서 멈췄어요.", costly: "답을 짧게 끊지 못하는 연결이라 멈췄어요.", nocap: "답을 짧게 끊을 수 없는 연결이라 보내지 않아요.", rest: "이 연결에서는 캐시가 지켜지지 않아요." };
export function keepAliveSay(s) {
  if (!s?.on) return null;
  if (s.stopWhy) return { ok: false, t: `${KA_SAY[s.stopWhy] ?? "멈췄어요."} ${s.restUntil ? `${kaWhen(s.restUntil)}까지 쉬어요. 껐다 켜면 바로 다시 해 봐요.` : "다음 메시지부터 다시 지켜요."}` };
  return s.nextAt ? { ok: true, t: `다음은 ${kaWhen(s.nextAt)}에 보내요.${s.n ? ` 지금까지 ${s.n}번 보냈어요.` : ""}` } : { ok: false, t: "다음 메시지부터 지켜요." };
}
