// 12-18 캐시 유지 핑(사용자 요청): Gemini 4는 캐시 시간을 고를 수 없고(명시적 캐시 없음) 자동 캐시는 최소 5분만 보장된다.
// 쉬는 동안 정한 분마다 직전 본 요청과 똑같은 요청을 출력 아주 짧게 다시 보내 캐시를 살려 둔다. 여기는 순수 계산만(data/keepalive.js가 쓴다)
//  - 리스 기본 경로: 플러그인이 메인 모델을 부르고(runLLMModel), 바디 인터셉터가 그 요청 본문을 직전 본 요청 본문으로 바꾸되 출력 길이만 줄인다
//  - 프로바이더 플러그인 경로: 직전 본 요청의 최종 메시지를 그대로 넘긴다(출력 길이는 프로바이더가 'dusk-keepalive' 알림을 따를 때만 줄어든다)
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
// 리스 기본 경로에서 보낼 표시 메시지(인터셉터가 이 글자로 핑 요청을 알아보고 본문을 통째로 바꾼다. 못 바꾸면 이 짧은 글만 나가 비용이 거의 없다)
export const pingTag = (id) => `[Dusk keepalive ${id}]`;
export const nonceMessages = (id) => [{ role: "user", content: `${pingTag(id)} 짧게 답해 주세요.` }];
// 직전 본 요청 본문(JSON 글) → 출력만 줄인 핑 본문. 대화·시스템·도구·안전 설정은 손대지 않는다. 못 읽으면 null
export function patchBody(body, maxOut = KEEPALIVE_DEFAULTS.maxOut) {
  let b; try { b = JSON.parse(String(body ?? "")); } catch { return null; }
  if (!b || typeof b !== "object") return null;
  // 신고 #298: OpenRouter 같은 OpenAI 형식 본문(messages)도 — 앞부분은 그대로 두고 출력 한도만 10, 추론은 가장 낮게(설정이 있을 때만)
  if (Array.isArray(b.messages) && !Array.isArray(b.contents)) {
    if (b.max_completion_tokens != null) b.max_completion_tokens = maxOut; else b.max_tokens = maxOut;
    if (b.reasoning && typeof b.reasoning === "object") { if (b.reasoning.effort != null) b.reasoning.effort = "low"; if (Number(b.reasoning.max_tokens) > PING_BUDGET) b.reasoning.max_tokens = PING_BUDGET; }
    if (typeof b.reasoning_effort === "string") b.reasoning_effort = "low";
    return JSON.stringify(b);
  }
  if (!Array.isArray(b.contents)) return null;
  const k = b.generation_config ? "generation_config" : b.generationConfig ? "generationConfig" : "generation_config";
  b[k] = { ...(b[k] && typeof b[k] === "object" ? b[k] : {}), maxOutputTokens: maxOut };
  leastThinking(b[k]);
  return JSON.stringify(b);
}
// 12-19 핑은 추론을 가장 낮게(사용자 요청: 추론이 4천 가까이 나옴). Gemini 4는 추론을 끌 수 없고 가장 낮은 단계가 low(minimal은 오류),
// 출력 한도(maxOutputTokens)가 추론까지 합친 한도라 10으로 이미 막히지만, 설정에 적힌 추론 단계·예산도 최소로 내린다. 생각 글은 받지 않는다.
// 설정이 없으면 새로 넣지 않는다(모델마다 받는 키가 달라 오류가 나면 핑이 실패한다 — 한도 10이 막는다)
export const PING_BUDGET = 128;   // 2.5 Pro 최솟값(Flash는 0~, Pro는 128~)
function leastThinking(gc) {
  for (const tk of ["thinkingConfig", "thinking_config"]) {
    const t = gc[tk]; if (!t || typeof t !== "object") continue;
    const c = { ...t };
    for (const lk of ["thinkingLevel", "thinking_level"]) if (lk in c) c[lk] = "low";
    for (const bk of ["thinkingBudget", "thinking_budget"]) if (bk in c) { const v = Number(c[bk]); c[bk] = Number.isFinite(v) && v >= 0 && v <= PING_BUDGET ? v : PING_BUDGET; }
    for (const ik of ["includeThoughts", "include_thoughts"]) if (ik in c) c[ik] = false;
    gc[tk] = c;
  }
}
// 핑 출력(추론 포함)이 이보다 크면 출력 제한이 안 걸린 것(프로바이더가 알림을 안 따를 때 등).
// 그런 핑은 쉬는 동안 세 번까지만 보낸다(사용자 결정 12-19: 추론 수천짜리 핑 세 번 ≈ 캐시 한 번 깨지는 값). 실제 메시지가 나가면 다시 센다
export const PING_OUT_MAX = 200;
export const COSTLY_PINGS = 3;
// Gemini 응답 사용량(리스가 인터셉터에 'meta_gemini'로 넘겨 준 것) → { input, cached, out }
export function usageFromMeta(meta) {
  const u = meta?.usageMetadata; if (!u || typeof u !== "object") return null;
  const n = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  const input = n(u.promptTokenCount); if (input == null) return null;
  return { input, cached: n(u.cachedContentTokenCount) ?? 0, out: (n(u.candidatesTokenCount) ?? 0) + (n(u.thoughtsTokenCount) ?? 0) };
}
// 캐시가 실제로 이어졌나: hit(입력의 절반 이상이 캐시) · miss · unknown(값 없음)
export function judgePing(u) {
  if (!u || !(u.input > 0) || u.cached == null) return "unknown";
  return u.cached >= u.input * 0.5 ? "hit" : "miss";
}
// 핑 요청이 리스 요청 기록에 남아 캐시 상자가 그것을 그 턴 값으로 읽지 않게: 보낸 핑 본문의 길이를 기억해 두고 기록에서 뺀다
const book = () => (globalThis.__duskPingBodies ??= []);
export function notePingBody(body, maxOut = KEEPALIVE_DEFAULTS.maxOut) {
  const l = book(); l.push({ len: String(body ?? "").length, maxOut }); if (l.length > 20) l.splice(0, l.length - 20);
}
// 12-18 본문을 못 바꿔 표시 글만 나간 핑도 기록에 남는다 → 표시 글('[Dusk keepalive ')이 든 기록도 핑으로 본다
const PING_MARK = "[Dusk keepalive ";
export function isPingLog(log) {
  if (!log) return false;
  const body = typeof log.body === "string" ? log.body : log.body != null ? (() => { try { return JSON.stringify(log.body); } catch { return ""; } })() : "";
  if (!body) return false;
  if (body.includes(PING_MARK)) return true;
  const l = book(); if (!l.length) return false;
  return l.some((p) => new RegExp(`"maxOutputTokens"\\s*:\\s*${p.maxOut}\\s*[,}\\n]`).test(body) && Math.abs(body.length - p.len) <= Math.max(256, p.len * 0.05));
}
export const dropPingLogs = (logs) => (Array.isArray(logs) ? logs.filter((l) => !isPingLog(l)) : logs);
// 설정 화면 한 줄(상태 → 글)
const kaWhen = (at) => { try { return new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };
export function keepAliveLine(s) {
  if (!s?.on) return "꺼져 있어요.";
  const last = s.last ? ` · 마지막 ${kaWhen(s.last.at)} ${s.last.verdict === "hit" ? "캐시 맞음" : s.last.verdict === "miss" ? "캐시 안 맞음" : s.last.verdict === "unknown" ? "캐시 확인 못 함" : "실패"}${s.last.costly ? " · 출력 과다" : ""}${s.last.input ? `(입력 ${s.last.input.toLocaleString()} 중 캐시 ${Number(s.last.cached ?? 0).toLocaleString()}, 출력 ${Number(s.last.out ?? 0).toLocaleString()})` : ""}` : "";
  const head = s.stopWhy ? `${s.why}. 다음 메시지를 보내면 다시 시작해요` : s.nextAt ? `다음 핑 ${kaWhen(s.nextAt)}` : "다음 메시지를 보내면 시작해요";
  return `${head}${s.n ? ` · 보낸 핑 ${s.n}번` : ""}${last}${s.route === "plugin" ? " · 프로바이더 경로(출력 제한은 프로바이더가 따라야 걸려요)" : ""}`;
}
