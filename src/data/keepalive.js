// 12-18 캐시 유지 핑(사용자 요청, 순수 계산은 engine/keepalive.js). 캐시 엔진(gemtail)마다 하나 — 캐싱 애드온이 끼우면 같이 바뀐다(data/cachekit.js).
// 본 요청이 나갈 때마다(onSent) 시계를 다시 맞추고, 정한 분이 지나도록 실제 메시지가 없으면 직전 본 요청을 출력 짧게 다시 보낸다.
//  - 리스 기본 경로: runLLMModel로 메인 모델을 부르고, 바디 인터셉터가 그 요청을 직전 본 요청 본문(출력 길이만 줄임)으로 바꾼다. 키는 리스가 붙인다(우리는 못 본다)
//  - 프로바이더 플러그인 경로: 직전 최종 메시지를 그대로 넘긴다(allowPlugins)
// 첫 핑에서 캐시가 안 맞으면(입력 절반 미만) 다음 실제 메시지까지 멈춘다. 생성 중지 버튼에 '캐시 유지'로 잡힌다.
import { KEEPALIVE_CHANNEL, PING_OUT_MAX, COSTLY_PINGS, keepAliveCfg, nextAction, pingTag, nonceMessages, patchBody, usageFromMeta, judgePing, notePingBody } from "../engine/keepalive.js";
import { MARKER } from "../engine/memoryinject.js";
import { pickUsage, IPC_PLUGINS, SELF_NAME } from "../engine/providerusage.js";
import { aiTask, isStopError } from "../engine/aistop.js";
import { chatKeyOf } from "../engine/chatkey.js";
// 생성 중인지(engine/safety.js isGenerating과 같은 판정 — safety.js는 tide를 끌고 와 여기서 바로 못 부른다)
const isGenerating = (ch) => (ch?.chats ?? []).some((c) => c?.isStreaming === true || c?.message?.at?.(-1)?.isStreaming === true || c?.message?.at?.(-1)?.streaming === true);
const WHY = { idle: "쉬는 시간이 길어 멈춤", chat: "다른 채팅으로 옮겨 멈춤", miss: "캐시가 안 맞아 멈춤", nobody: "본 요청을 못 잡아 멈춤", denied: "요청 바꾸기 권한이 없어 멈춤", fail: "핑이 실패해 멈춤", noswap: "요청을 바꾸지 못해 멈춤", stopped: "생성 중지로 멈춤", costly: "출력 제한이 안 걸려 세 번 보내고 멈춤" };
// 본문은 JSON 글이라 줄바꿈·따옴표가 이스케이프돼 있다 → 둘 다 본다. 표시가 없으면 기억 블록 표시로
const hasNeedle = (body, n) => { const s = String(n ?? "").slice(-200); if (!s) return body.includes(MARKER); let j = s; try { j = JSON.stringify(s).slice(1, -1); } catch { /* 그대로 */ } return body.includes(s) || body.includes(j) || body.includes(MARKER); };
export const keepAliveWhy = (k) => WHY[k] ?? (k ? String(k) : "");
export function createKeepAlive(api, { now = () => Date.now(), timers = globalThis, log = () => {}, viaPlugin = () => false, busyRetryMs = 30e3, captureMs = 60e3 } = {}) {
  let cfg = keepAliveCfg(null), key = "", lastMainAt = 0, lastPingAt = 0, stopWhy = "", timer = null, main = null, arm = null, final = null, ping = null, hook = null, hooking = null, retired = false, seq = 0, sent = 0, costlyRun = 0;
  const stats = { n: 0, hit: 0, miss: 0, unknown: 0, fail: 0, costly: 0, last: null };
  const clear = () => { if (timer) timers.clearTimeout(timer); timer = null; };
  // 12-18 OOM: 잡아 둔 본문(PDF·그림이 든 턴이면 몇 MB)과 최종 메시지는 핑에만 쓴다 → 멈추거나 끄면 바로 놓는다
  const drop = () => { main = null; final = null; arm = null; };
  const stop = (why) => { stopWhy = why; clear(); drop(); if (why) log(`캐시 유지 ${keepAliveWhy(why)}`); };
  function schedule() {
    clear(); if (retired) return;
    const a = nextAction({ lastMainAt, lastPingAt, stopWhy }, cfg, now());
    if (a.kind === "stop") return stop(a.why);
    if (a.kind === "ping") timer = timers.setTimeout(() => { timer = null; fire().catch((e) => log("캐시 유지 핑 오류", e?.message ?? e)); }, Math.max(0, a.at - now()));
  }
  // 바디 인터셉터: 핑 표시가 든 요청은 직전 본 요청 본문으로 바꾸고, 본 요청 본문은 한 장 잡아 둔다. 그 밖은 그대로
  function intercept(body, type) {
    try {
      const t = String(type ?? "");
      if (t === "meta_gemini") { if (ping?.native && ping.swapped && !ping.usage) ping.usage = usageFromMeta(body); return body; }
      if (typeof body !== "string") return body;
      // 신고 #298: OpenRouter 같은 OpenAI 형식 본문도 — 핑 바꾸기와, 내 마지막 말이 든 본 요청 잡기만(스트리밍 추측은 Gemini만)
      if (!/^gemini/.test(t) && !(ping?.native && body.includes(ping.tag)) && !(arm && body.includes('"messages"'))) return body;
      if (ping?.native && body.includes(ping.tag)) {
        const out = main ? patchBody(main.body, cfg.maxOut) : null; if (!out) return body;   // 못 바꾸면 짧은 표시 글만 나간다
        ping.swapped = true; notePingBody(out, cfg.maxOut); return out;
      }
      // 본 요청 알아보기: 내 마지막 말(또는 기억 블록 표시)이 든 본문. 그 표시가 없으면 15초 안의 스트리밍 요청(보조 호출은 runLLMModel이라 스트리밍이 아니다)
      if (arm && t !== "gemini_tool" && now() - arm.at < captureMs && (hasNeedle(body, arm.needle) || (t === "gemini_base_stream" && now() - arm.at < 15e3))) { if (patchBody(body, cfg.maxOut)) { main = { body, at: arm.at }; arm = null; } }
    } catch (e) { log("캐시 유지 본문 보기 실패", e?.message ?? e); }
    return body;
  }
  async function ensureHook() {
    if (hook || typeof api?.registerBodyIntercepter !== "function") return !!hook;
    hooking ??= Promise.resolve(api.registerBodyIntercepter(intercept)).then((r) => { hook = r ?? false; return r; }).catch(() => { hook = false; return null; }).finally(() => { hooking = null; });
    await hooking; return !!hook;
  }
  async function unhook() { const h = hook; hook = null; if (h?.id) try { await api.unregisterBodyIntercepter?.(h.id); } catch { /* 이미 없음 */ } }
  async function here() {
    try {
      const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex(); if (!(ci >= 0) || !(ti >= 0)) return null;
      const ch = await api.getCharacterFromIndex(ci); if (!ch?.chaId) return null;
      return { key: `${ch.chaId}|${chatKeyOf(ch.chats?.[ti], ti)}`, busy: isGenerating(ch) };
    } catch { return null; }
  }
  async function fire() {
    if (retired || !cfg.on || stopWhy) return;
    const cur = await here(); if (!cur) { timer = timers.setTimeout(() => { timer = null; fire().catch(() => {}); }, busyRetryMs); return; }
    if (cur.key !== key) return stop("chat");
    if (cur.busy || ping) { timer = timers.setTimeout(() => { timer = null; fire().catch(() => {}); }, busyRetryMs); return; }
    const native = !viaPlugin(key);
    if (native && !main) return stop("nobody");
    if (!native && !final) return stop("nobody");
    if (native && !(await ensureHook())) return stop("denied");
    const id = `${now().toString(36)}-${++seq}`; ping = { id, tag: pingTag(id), native, start: now(), sent, swapped: false, usage: null };
    if (!native) await Promise.all(IPC_PLUGINS.filter((n) => n !== SELF_NAME).map((to) => Promise.resolve(api.postPluginChannelMessage?.(to, KEEPALIVE_CHANNEL, { type: "ping", maxTokens: cfg.maxOut, thinking: "least", at: ping.start })).catch(() => {})));   // 프로바이더가 따르면 이 요청만 출력 짧게
    let res = null, err = null;
    try {
      res = await aiTask("캐시 유지", () => api.runLLMModel({ mode: "model", messages: native ? nonceMessages(id) : final, allowPlugins: true }));
      const s = res?.result; if (s && typeof s.getReader === "function") { try { const r = s.getReader(); await r.read(); await r.cancel(); } catch { /* 끊기만 */ } }
    } catch (e) { err = e; }
    const p = ping; ping = null; lastPingAt = now();
    // 12-18 핑이 나가는 사이에 실제 메시지가 나갔으면(noteSent가 이미 시계·본문 잡기를 새로 시작함) 이 핑 결과는 버린다.
    // 그 사이 본 요청 본문이 비어 못 바꾸거나, 생성 중지에 함께 끊기거나, 본 요청의 사용량이 섞일 수 있어서 — 여기서 멈추면 잡아 둘 본문까지 놓아 버린다
    if (sent !== p.sent) { stats.n++; log("캐시 유지: 핑 도중 실제 메시지가 나가 이번 핑 결과는 넘김"); return schedule(); }
    if (err && isStopError(err)) return stop("stopped");
    let u = p.native ? p.usage : null;
    if (!p.native && !err) for (let i = 0; i < 10 && !u; i++) {   // 프로바이더 사용량 알림은 응답보다 조금 늦게 온다(최대 3초 기다림)
      const x = pickUsage(p.start); if (x) u = { input: x.input, cached: x.cached ?? 0, out: x.out ?? 0 }; else await new Promise((r) => timers.setTimeout(r, 300)); }
    const failed = !!err || res?.type === "fail";
    const costly = !failed && (u?.out ?? 0) > PING_OUT_MAX;   // 12-19 출력 제한이 안 걸렸으면(추론 수천) 쉬는 동안 세 번까지만
    const verdict = failed ? "fail" : p.native && !p.swapped ? "noswap" : judgePing(u);
    stats.n++; if (stats[verdict] != null) stats[verdict]++; else stats.fail++; if (costly) stats.costly++;
    stats.last = { at: lastPingAt, verdict, route: p.native ? "native" : "plugin", ...(costly ? { costly: true } : {}), ...(u ? { input: u.input, cached: u.cached, out: u.out } : {}), ...(failed ? { error: String(err?.message ?? res?.result ?? "").slice(0, 160) } : {}) };
    if (verdict === "fail" || verdict === "noswap" || verdict === "miss") return stop(verdict);
    if (costly && ++costlyRun >= COSTLY_PINGS) return stop("costly");
    schedule();
  }
  return {
    setCfg(raw) { const was = cfg.on; cfg = keepAliveCfg(raw); if (!cfg.on) { clear(); drop(); if (was) unhook().catch(() => {}); } else if (!was) stopWhy = ""; },   // 켠 뒤 다음 실제 메시지부터 잰다(그 본문을 잡아야 하니)
    // 본 요청이 나갔다(gemtail onSent): 새로 세고, 이번 본문을 잡을 준비
    noteSent({ key: k, sentAt, needle } = {}) { if (!k) return; key = k; sent++; lastMainAt = sentAt || now(); stopWhy = ""; costlyRun = 0; if (cfg.on) { main = null; arm = { at: lastMainAt, needle: String(needle ?? "") }; ensureHook().catch(() => {}); } schedule(); },
    // 맨 뒤 훅까지 거친 최종 메시지(프로바이더 경로에서 그대로 다시 보낸다)
    noteFinal(messages) { if (cfg.on && Array.isArray(messages) && viaPlugin(key)) final = messages; },   // 꺼져 있거나 기본 경로면 붙잡지 않는다(OOM)
    status: () => ({ on: cfg.on, every: cfg.every, idle: cfg.idle, stopWhy, why: keepAliveWhy(stopWhy), nextAt: cfg.on && !stopWhy && lastMainAt ? (nextAction({ lastMainAt, lastPingAt, stopWhy }, cfg, now()).at ?? null) : null, route: key ? (viaPlugin(key) ? "plugin" : "native") : "", ...stats, last: stats.last ? { ...stats.last } : null }),
    retire() { retired = true; clear(); drop(); unhook().catch(() => {}); },
    _intercept: intercept, _fire: fire
  };
}
