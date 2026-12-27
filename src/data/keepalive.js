// 12-18 캐시 유지 핑(사용자 요청, 순수 계산은 engine/keepalive.js). 캐시 엔진(gemtail)마다 하나 — 캐싱 애드온이 끼우면 같이 바뀐다(data/cachekit.js).
// 본 요청이 나갈 때마다(onSent) 시계를 다시 맞추고, 정한 분이 지나도록 실제 메시지가 없으면 직전 본 요청을 출력 짧게 다시 보낸다.
//  - 리스 기본 경로: runLLMModel로 메인 모델을 부르고, 바디 인터셉터가 그 요청을 직전 본 요청 본문(출력 길이만 줄임)으로 바꾼다. 키는 리스가 붙인다(우리는 못 본다)
//  - 프로바이더 플러그인 경로: 직전 최종 메시지를 그대로 넘긴다(allowPlugins). 출력 한도는 리스 '최대 응답'을 부르는 순간만 낮춰서 건다(withCap)
// 12-23 출력 4천 토큰짜리 핑 고침: ① OpenAI 형식은 리스가 본문을 글자가 아니라 객체로 넘겨 바꾸지 못했다 ② 프로바이더 경로는 한도를 걸 길이 없었다
//   ③ 추론을 low로 낮춰 캐시가 다른 요청 것이 됐다(engine/keepalive.js patchBody) → 셋 다 고치고, 그래도 한도가 안 걸리는 연결은 한 번 만에 쉰다
// 첫 핑에서 캐시가 안 맞으면(입력 절반 미만) 다음 실제 메시지까지 멈춘다. 생성 중지 버튼에 '캐시 유지'로 잡힌다.
import { KEEPALIVE_CHANNEL, PING_OUT_MAX, COSTLY_REST, keepAliveCfg, nextAction, pingTag, nonceMessages, patchBody, outCapOf, usageFromMeta, usageFromLogs, judgePing, notePingBody } from "../engine/keepalive.js";
import { MARKER } from "../engine/memoryinject.js";
import { pickUsage, usageCount, IPC_PLUGINS, SELF_NAME } from "../engine/providerusage.js";
import { usageIn } from "../engine/gemtail.js";
import { aiTask, isStopError } from "../engine/aistop.js";
import { chatKeyOf } from "../engine/chatkey.js";
// 생성 중인지(engine/safety.js isGenerating과 같은 판정 — safety.js는 tide를 끌고 와 여기서 바로 못 부른다)
const isGenerating = (ch) => (ch?.chats ?? []).some((c) => c?.isStreaming === true || c?.message?.at?.(-1)?.isStreaming === true || c?.message?.at?.(-1)?.streaming === true);
const WHY = { idle: "쉬는 시간이 길어 멈춤", chat: "다른 채팅으로 옮겨 멈춤", miss: "캐시가 안 맞아 멈춤", nobody: "본 요청을 못 잡아 멈춤", denied: "요청 바꾸기 권한이 없어 멈춤", fail: "핑이 실패해 멈춤", noswap: "요청을 바꾸지 못해 멈춤", stopped: "생성 중지로 멈춤", costly: "이 연결은 출력 제한이 안 걸려 멈춤", nocap: "출력 제한을 걸 수 없어 보내지 않음", rest: "이 연결에서는 핑이 듣지 않아 쉬는 중", late: "기기가 쉬는 동안 핑을 못 보내 멈춤" };
// 신고 #363: 폰 화면이 꺼지거나 컴퓨터가 잠들면 브라우저가 타이머를 멈춰, 밀린 핑이 돌아온 뒤에야 나간다. 그때는 캐시가 이미 식어 입력 값만 다시 낸다
//   slept: 타이머가 정한 때보다 SLIP_MS 넘게 늦게 불렸다(뒤로 간 탭은 1분에 한 번만 돌아 조금 늦는 일은 흔하다)
//   cold: 마지막으로 데운 뒤 자동 캐시가 남는 시간(5분)과 정한 간격을 모두 넘겼다. 간격을 5분보다 길게 정한 사람은 오래 남는 캐시를 쓰는 것이라 그 간격을 따른다
export const SLIP_MS = 20e3, WARM_MS = 5 * 60e3, COLD_SLACK = 90e3;
export const slept = (dueAt, now) => dueAt > 0 && now - dueAt > SLIP_MS;
export const cold = (warmAt, cfg, now) => now - warmAt > Math.max(WARM_MS, cfg.every * 60e3 + COLD_SLACK);
//   engine/keepalive.js에 두지 않는다: 그 파일은 코어가 넘겨줘서, 새 함수를 거기 두면 코어가 아직 옛 버전인 사람은 이 애드온이 켜지지 않는다
export const KA_KEY = "dusk-keepalive", PLUGIN_CAP = 16, MISS_REST = 2, REST_V = 2;   // PLUGIN_CAP: 프로바이더 뒤가 Responses API면 16이 최소라 10 대신 16
// 본문은 JSON 글이라 줄바꿈·따옴표가 이스케이프돼 있다 → 둘 다 본다. 표시가 없으면 기억 블록 표시로
const hasNeedle = (body, n) => { const s = String(n ?? "").slice(-200); if (!s) return body.includes(MARKER); let j = s; try { j = JSON.stringify(s).slice(1, -1); } catch { /* 그대로 */ } return body.includes(s) || body.includes(j) || body.includes(MARKER); };
// 응답 글 → 사용량(추론 포함 출력까지). 캐시 칸이 아예 없으면 모름(null) — Gemini 원래 응답은 0이면 칸을 빼므로 0으로 본다
const last = (s, k) => { const m = [...String(s ?? "").matchAll(new RegExp(`"${k}"\\s*:\\s*(\\d+)`, "g"))].at(-1); return m ? Number(m[1]) : 0; };
export function readPingUsage(res) {
  const u = usageIn(res); if (!(u?.input > 0)) return null;
  const known = /"(promptTokenCount|cached_tokens|cache_read_input_tokens)"/.test(res);
  return { input: u.input, cached: known ? u.cached : null, output: /"promptTokenCount"/.test(res) ? last(res, "candidatesTokenCount") + last(res, "thoughtsTokenCount") : last(res, "completion_tokens") || last(res, "output_tokens") };
}
export const keepAliveWhy = (k) => WHY[k] ?? (k ? String(k) : "");
export function createKeepAlive(api, { now = () => Date.now(), timers = globalThis, log = () => {}, viaPlugin = () => false, busyRetryMs = 30e3, captureMs = 60e3 } = {}) {
  let cfg = keepAliveCfg(null), key = "", lastMainAt = 0, lastPingAt = 0, stopWhy = "", timer = null, main = null, arm = null, final = null, ping = null, hook = null, hooking = null, retired = false, seq = 0, sent = 0, undoCap = null, undoing = null, offOnce = false, dueAt = 0, late = false, route = "";   // offOnce: 이번 실행에서 껐다 켰으면 쉬던 연결도 다시 해 본다
  const stats = { n: 0, hit: 0, miss: 0, unknown: 0, fail: 0, costly: 0, last: null };
  // 핑이 듣지 않는 연결(한도 무시 · 본문을 못 바꿈 · 두 번 이어 캐시가 안 맞음)은 COSTLY_REST 동안 쉰다. 연결 = 경로 + 모델 이름(이름은 구별에만 쓴다). 다시 켜도 남게 저장
  const rest = new Map(), missRun = new Map();
  const saved = async (strict = false) => { try { const raw = await api.pluginStorage?.getItem?.(KA_KEY); const v = typeof raw === "string" ? JSON.parse(raw) : raw; return v && typeof v === "object" ? v : {}; } catch (e) { if (strict) throw e; return {}; } };
  const save = async (patch) => { try { const v = { ...(await saved()), ...patch }; await api.pluginStorage?.setItem?.(KA_KEY, JSON.stringify(v)); return true; } catch { return false; } };
  const restRoute = (r) => { rest.set(r, now() + COSTLY_REST); while (rest.size > 20) rest.delete(rest.keys().next().value); save({ rest: Object.fromEntries(rest), rv: REST_V }); };
  // '최대 응답'을 낮춘 채 앱이 꺼졌으면(몇십 ms 사이) 켤 때 원래 값으로 되돌린다
  const ready = (async () => {
    let v = {}; for (let i = 0; i < 10; i++) { try { v = await saved(true); break; } catch { await new Promise((r) => timers.setTimeout(r, 3000)); } }   // 막 켰을 때는 저장소를 못 읽을 수 있다
    // 신고 #363: 예전에는 기기가 쉬다 늦게 나간 핑도 '듣지 않는 연결'로 세어 6시간 쉬었다 → 그때(rv 없음) 적은 쉼은 까닭을 알 수 없으니 풀고 다시 본다(정말 안 듣는 연결이면 한두 번 만에 다시 쉰다)
    if (v.rv === REST_V) for (const [k, t] of Object.entries(v.rest ?? {})) if (Number(t) > now() && !rest.has(k)) rest.set(k, Number(t));
    if (Number(v.cap?.v) > 0) { await putBack(Number(v.cap.v)); await save({ cap: null }); }
  })().catch(() => {});
  const maxNow = async () => Number((await api.getDatabase?.(["maxResponse"]))?.maxResponse);
  // 지금 값이 우리가 낮춘 값일 때만 되돌린다(그사이 사용자가 바꿨으면 그대로 둔다)
  async function putBack(v, now0 = false) { for (let i = 0; i < 3; i++) { try { if (!(now0 && !i) && await maxNow() !== PLUGIN_CAP) return true; await api.setDatabaseLite({ maxResponse: v }); if (await maxNow() !== PLUGIN_CAP) return true; } catch (e) { log("최대 응답 되돌리기 다시 시도", e?.message ?? e); } await new Promise((r) => timers.setTimeout(r, 300)); } return false; }
  // 리스 '최대 응답'을 낮춘 채로 run()을 부르고, 리스가 값을 읽자마자(부르는 즉시 읽는다) 되돌린다. 낮추지 못했으면 부르지 않고 null
  // 실제 메시지가 그 사이에 나가면 noteSent가 undoCap으로 바로 되돌린다(본 답변이 짧게 잘리지 않게)
  async function withCap(tag, run) {
    if (typeof api.setDatabaseLite !== "function" || typeof api.getDatabase !== "function") return null;
    const was = await maxNow().catch(() => NaN); if (!(was > 0)) return null;
    if (was <= PLUGIN_CAP) return { p: run() };
    if (!(await save({ cap: { v: was, at: now() } }))) return null;
    let p = null, undone = null; const undo = (fast) => (undone ??= putBack(was, fast).then(async (ok) => { if (ok) await save({ cap: null }); return ok; }));
    const n0 = sent; undoCap = undo;
    try {
      await api.setDatabaseLite({ maxResponse: PLUGIN_CAP });
      if (n0 !== sent || await maxNow() !== PLUGIN_CAP) return null;
      let hit; const called = new Promise((r) => { hit = r; }), old = globalThis.__duskLLMSent;
      globalThis.__duskLLMSent = (t) => { if (t === tag) hit(); else old?.(t); };
      p = run(); p.catch(() => {});
      await Promise.race([called, p.catch(() => {}), new Promise((r) => timers.setTimeout(r, 400))]);   // 본체가 '방금 불렀다'고 알려 준다. 옛 본체면 0.4초
      globalThis.__duskLLMSent = old;
      return { p };
    } catch (e) { log("최대 응답 낮추기 실패", e?.message ?? e); return p ? { p } : null; }
    finally { undoCap = null; await undo(); }
  }
  // 지금 연결이 쉬는 중이면 언제까지인지(마지막으로 핑을 보내려던 연결 기준). 쉬는 까닭과 상관없이 화면이 이 값을 보여 준다(신고 #363: 쉬는 중인데 '지키고 있어요'로 보였다)
  const restUntil = () => { const t = rest.get(route) ?? 0; return t > now() ? t : 0; };
  const clear = () => { if (timer) timers.clearTimeout(timer); timer = null; };
  // 12-18 OOM: 잡아 둔 본문(PDF·그림이 든 턴이면 몇 MB)과 최종 메시지는 핑에만 쓴다 → 멈추거나 끄면 바로 놓는다
  const drop = () => { main = null; final = null; arm = null; };
  const stop = (why) => { stopWhy = why; clear(); drop(); if (why) log(`캐시 유지 ${keepAliveWhy(why)}`); };
  function schedule() {
    clear(); if (retired) return;
    const a = nextAction({ lastMainAt, lastPingAt, stopWhy }, cfg, now());
    if (a.kind === "stop") return stop(a.why);
    if (a.kind === "ping") wait(a.at);
  }
  // 불릴 때를 적어 둔다: 그보다 한참 늦게 불리면 기기가 쉬었던 것(신고 #363)
  function wait(at) { clear(); dueAt = Math.max(at, now()); timer = timers.setTimeout(() => { timer = null; fire().catch((e) => log("캐시 유지 핑 오류", e?.message ?? e)); }, dueAt - now()); }
  // 바디 인터셉터: 핑 표시가 든 요청은 직전 본 요청 본문으로 바꾸고, 본 요청 본문은 한 장 잡아 둔다. 그 밖은 그대로
  function intercept(body, type) {
    try {
      const t = String(type ?? "");
      if (t === "meta_gemini") { if (ping?.native && ping.swapped && !ping.usage) ping.usage = usageFromMeta(body); return body; }
      // 12-23 OpenAI 형식(한 번에 받는 요청)은 리스가 본문을 객체로 넘긴다 → 볼 일이 있을 때만 글자로 바꿔 보고, 돌려줄 땐 받은 모양 그대로
      const obj = !!body && typeof body === "object"; if (typeof body !== "string" && !(obj && (ping?.native || arm))) return body;
      if (obj && !Array.isArray(body.messages) && !Array.isArray(body.contents) && body.input == null) return body;
      const text = obj ? JSON.stringify(body) : body;
      if (ping?.native && text.includes(ping.tag)) {
        const out = main ? patchBody(main.body, cfg.maxOut) : null; if (!out) return body;   // 못 바꾸면 짧은 표시 글만 나간다(그 연결은 다음부터 안 보낸다)
        const o = JSON.parse(out); ping.swapped = true; notePingBody(out, outCapOf(o, cfg.maxOut)); return obj ? o : out;
      }
      // 본 요청 알아보기: 내 마지막 말(또는 기억 블록 표시)이 든 본문. 그 표시가 없으면 15초 안의 스트리밍 요청(보조 호출은 runLLMModel이라 스트리밍이 아니다)
      if (arm && !/_tool$/.test(t) && now() - arm.at < captureMs && (hasNeedle(text, arm.needle) || (t === "gemini_base_stream" && now() - arm.at < 15e3))) { if (patchBody(text, cfg.maxOut)) { main = { body: text, at: arm.at }; arm = null; } }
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
      return { key: `${ch.chaId}|${chatKeyOf(ch.chats?.[ti], ti)}`, busy: isGenerating(ch), model: String([...(ch.chats?.[ti]?.message ?? [])].reverse().find((m) => m?.generationInfo?.model)?.generationInfo.model ?? "") };
    } catch { return null; }
  }
  async function fire() {
    if (retired || !cfg.on || stopWhy) return;
    if (slept(dueAt, now())) late = true; dueAt = 0;
    // 늦었고 캐시도 이미 식었을 때는 보내지 않는다(입력 값만 다시 낸다). 연결 탓이 아니니 세지도 않는다
    if (late && cold(Math.max(lastMainAt, lastPingAt), cfg, now())) return stop("late");
    const cur = await here(); if (!cur) return wait(now() + busyRetryMs);
    if (cur.key !== key) return stop("chat");
    if (cur.busy || ping) return wait(now() + busyRetryMs);
    const native = !viaPlugin(key);
    if (native && !main) return stop("nobody");
    if (!native && !final) return stop("nobody");
    if (native && !(await ensureHook())) return stop("denied");
    route = `${native ? "native" : "plugin"}|${cur.model}`; await ready; if (restUntil()) return stop("rest");
    const id = `${now().toString(36)}-${++seq}`; ping = { id, tag: pingTag(id), native, route, start: now(), sent, swapped: false, usage: null };
    if (!native) await Promise.all(IPC_PLUGINS.filter((n) => n !== SELF_NAME).map((to) => Promise.resolve(api.postPluginChannelMessage?.(to, KEEPALIVE_CHANNEL, { type: "ping", maxTokens: PLUGIN_CAP, at: ping.start })).catch(() => {})));
    let res = null, err = null, capped = true; const span = native ? null : notePingBody(null, PLUGIN_CAP, { from: ping.start });
    // duskRaw: 이미 다 거친 글이니 본체가 Risu64 난독화를 한 번 더 하지 않게(표시 글이 바뀌어 핑을 못 알아보거나, 두 번 바뀐 글이 나가 캐시가 안 맞았다)
    const run = () => aiTask("캐시 유지", () => api.runLLMModel({ mode: "model", messages: native ? nonceMessages(id) : final, allowPlugins: true, duskRaw: id }));
    try {
      if (native) res = await run(); else { const c = await withCap(id, run); if (c) res = await c.p; else capped = false; }
      const s = res?.result; if (s && typeof s.getReader === "function") { try { const r = s.getReader(); await r.read(); await r.cancel(); } catch { /* 끊기만 */ } }
    } catch (e) { err = e; }
    if (span) span.to = now();
    const p = ping, doneAt = now(); ping = null; lastPingAt = Math.min(doneAt, p.start + 60e3);   // 핑이 나간 채로 기기가 쉬었으면 캐시는 나간 때 데워진 것이다(신고 #363)
    // 12-18 핑이 나가는 사이에 실제 메시지가 나갔으면(noteSent가 이미 시계·본문 잡기를 새로 시작함) 이 핑 결과는 버린다.
    // 그 사이 본 요청 본문이 비어 못 바꾸거나, 생성 중지에 함께 끊기거나, 본 요청의 사용량이 섞일 수 있어서 — 여기서 멈추면 잡아 둘 본문까지 놓아 버린다
    if (sent !== p.sent) { stats.n++; log("캐시 유지: 핑 도중 실제 메시지가 나가 이번 핑 결과는 넘김"); return schedule(); }
    if (err && isStopError(err)) return stop("stopped");
    if (!capped) { stats.last = { at: doneAt, verdict: "nocap", route: "plugin" }; return stop("nocap"); }
    let u = p.native ? p.usage : null;
    if (!p.native && !err) for (let i = 0; i < 10 && !u; i++) {   // 프로바이더 사용량 알림은 응답보다 조금 늦게 온다(최대 3초 기다림)
      const x = pickUsage(p.start, Infinity, { doneAt }); if (x) u = { input: x.input, cached: x.cached ?? 0, out: x.out ?? 0 }; else await new Promise((r) => timers.setTimeout(r, 300)); }
    // 리스가 사용량을 안 넘겨 주는 형식(OpenAI 형식 등)·알림이 없는 프로바이더 → 리스 요청 기록의 이번 핑 응답에서 읽는다
    if (!u && !err && (!p.native || p.swapped)) try { u = usageFromLogs(await api.getFetchLogs?.(), p.start, readPingUsage); } catch { /* 기록을 못 봄 */ }
    // 출력이 한도에서 끊겨 글이 하나도 없으면 리스·프로바이더가 '실패'로 돌려준다 → 사용량이 있으면 나간 핑으로 센다
    const failed = !!err || (res?.type === "fail" && !(u?.input > 0));
    const costly = !failed && ((u?.out ?? 0) > PING_OUT_MAX || (!p.native && usageCount(p.start, doneAt) >= 3));   // 한도가 안 걸렸거나, 빈 답이라고 프로바이더가 되풀이해 보냄
    const verdict = failed ? "fail" : p.native && !p.swapped ? "noswap" : judgePing(u);
    stats.n++; if (stats[verdict] != null) stats[verdict]++; else stats.fail++; if (costly) stats.costly++;
    stats.last = { at: doneAt, verdict, route: p.native ? "native" : "plugin", ...(costly ? { costly: true } : {}), ...(u ? { input: u.input, cached: u.cached, out: u.out } : {}), ...(failed ? { error: String(err?.message ?? res?.result ?? "").slice(0, 160) } : {}) };
    const tardy = late; late = false; if (tardy && verdict === "miss" && !costly) return stop("late");   // 늦게 나가 안 맞은 것은 연결 탓이 아니다
    const misses = verdict === "miss" ? (missRun.get(p.route) ?? 0) + 1 : verdict === "hit" ? 0 : missRun.get(p.route) ?? 0; missRun.set(p.route, misses);
    if (costly || verdict === "noswap" || misses >= MISS_REST) restRoute(p.route);
    if (costly) return stop("costly");
    if (verdict === "fail" || verdict === "noswap" || verdict === "miss") return stop(verdict);
    schedule();
  }
  return {
    setCfg(raw) { const was = cfg.on, old = `${cfg.every}|${cfg.idle}`; cfg = keepAliveCfg(raw); if (!cfg.on) { clear(); drop(); lastMainAt = lastPingAt = 0; if (was) unhook().catch(() => {}); } else if (!was) { stopWhy = ""; if (rest.size && offOnce) { rest.clear(); missRun.clear(); save({ rest: {}, rv: REST_V }); } } else if (timer && old !== `${cfg.every}|${cfg.idle}`) schedule(); if (!cfg.on) offOnce = true; },   // 켠 뒤 다음 실제 메시지부터 잰다(그 본문을 잡아야 하니)
    // 본 요청이 나갔다(gemtail onSent): 새로 세고, 이번 본문을 잡을 준비
    noteSent({ key: k, sentAt, needle } = {}) { if (!k) return; if (k !== key) route = ""; key = k; sent++; undoing = undoCap?.(true) ?? null; lastMainAt = sentAt || now(); stopWhy = ""; late = false; if (cfg.on) { main = null; arm = { at: lastMainAt, needle: String(needle ?? "") }; ensureHook().catch(() => {}); } schedule(); },
    // 핑 때문에 낮춘 '최대 응답'을 되돌리는 중이면 그 약속: 본 요청 훅이 이걸 기다린 뒤 끝나야 리스가 원래 값을 읽는다(cachekit.js)
    settle: () => undoing,
    // 맨 뒤 훅까지 거친 최종 메시지(프로바이더 경로에서 그대로 다시 보낸다)
    noteFinal(messages) { if (cfg.on && Array.isArray(messages) && viaPlugin(key)) final = messages; },   // 꺼져 있거나 기본 경로면 붙잡지 않는다(OOM)
    status: () => { const until = cfg.on ? restUntil() : 0, why = stopWhy || (until ? "rest" : ""); return { on: cfg.on, every: cfg.every, idle: cfg.idle, stopWhy: why, why: keepAliveWhy(why), restUntil: until, nextAt: cfg.on && !why && lastMainAt ? (nextAction({ lastMainAt, lastPingAt, stopWhy }, cfg, now()).at ?? null) : null, route: key ? (viaPlugin(key) ? "plugin" : "native") : "", ...stats, last: stats.last ? { ...stats.last } : null }; },
    retire() { retired = true; clear(); drop(); unhook().catch(() => {}); },
    _intercept: intercept, _fire: fire
  };
}
