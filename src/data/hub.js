// Dusk 허브(2.2.46): 개발자 서버로 익명 사용 통계(하루 한 번)와 버그 신고를 보낸다.
// - 통계: 무작위 설치 ID·본체 버전·애드온 id/버전·환경만. 대화·봇·키는 보내지 않는다. 설정에서 끌 수 있다(dusk.hub.stats = "off").
// - 캐시 통계(12-12): 따로 동의한 사람만, 하루 한 번 숫자 요약. 설치 ID와 이어지지 않는 무작위 ID를 쓰고 기기 지문은 안 붙인다. 동의하기 전 기록은 안 보내고, 끄면 ID도 지운다.
// - 버그 신고: 사용자가 미리보기를 보고 '보내기'를 눌렀을 때만. 최근 오류 기록은 키처럼 보이는 글을 가린 뒤 붙인다.
// 서버 주소: pluginStorage 'dusk.hub.url'(시험용) → HUB_URL → 저장소 main의 hub.json {"url": "..."}(하루 한 번 읽어 둠).
// 주소를 바꿀 때 본체를 다시 내지 않아도 되게 hub.json에서 읽는다. 어디에도 없으면 아무것도 보내지 않는다.
import { getCfg } from "./modelhub.js";
import { safeGetText } from "./safeget.js";

export const HUB_URL = "";
export const HUB_CONFIG_URL = "https://raw.githubusercontent.com/Pyser08/Dusk-Atelier/main/hub.json";
const CFG_KEY = "dusk.hub.remote", ID_KEY = "dusk.hub.id", STATS_KEY = "dusk.hub.stats", LAST_KEY = "dusk.hub.lastPing", URL_KEY = "dusk.hub.url";
const CACHE_KEY = "dusk.hub.cacheStats", CACHE_ID = "dusk.hub.cacheId", CACHE_LAST = "dusk.hub.cacheLast", CACHE_SHAPE = "dusk.hub.cacheShape", CACHE_SENT = "dusk.hub.cacheSent", CACHE_FREQ = "dusk.hub.cacheFreq", CACHE_MORE = "dusk.hub.cacheMore", CACHE_WHY = "dusk.hub.cacheWhy";
const BREAK_KEY = "dusk.hub.cacheBreak", BREAK_ID = "dusk.hub.cacheBreakId", BREAK_LAST = "dusk.hub.cacheBreakLast", BREAK_DAY = "dusk.hub.cacheBreakDay", BREAK_PROOF = "dusk.hub.cacheBreakProof", BREAK_ASK = "dusk.hub.cacheBreakTextAsk", BREAK_MAX = 10;
const MINE_KEY = "dusk.hub.mine", MINE_SEEN = "dusk.hub.mineSeen", MINE_LAST = "dusk.hub.mineChecked";
export const REPORT_MAX = 20000;   // 신고 글 한도(자). 서버(hub.cjs REPORT_MAX)와 같은 값. 4,000자일 때 긴 신고의 뒤쪽이 말없이 잘렸다 (신고 #352)
const DAY = 24 * 3600e3, LOG_MAX = 60;

// 내 신고 상태(2.2.53): 서버가 신고마다 확인 키를 주고, 키로만 상태·답장을 본다(내용은 서버가 돌려주지 않음 — 제목 한 줄은 이 기기에만 둔다).
export const REPORT_STATUS = { new: "접수됨", seen: "확인했어요", doing: "고치는 중", done: "해결됐어요", dup: "중복·처리 안 함" };
// 상태가 바뀌었는데 아직 안 본 신고가 있는지(순수): mine [{key}], st {key:{changedAt}}, seen {key:time}
export function hasUnseen(mine, st, seen) {
  return (mine ?? []).some((m) => { const x = st?.[m.key]; return x && Number(x.changedAt) > (Number(seen?.[m.key]) || 0); });
}

// 키·토큰처럼 보이는 글을 가린다(순수)
export function redactSecrets(text) {
  return String(text ?? "")
    .replace(/\b(sk|pk|rk|xai|gsk|hf|ghp|gho|ghs|github_pat)[-_][A-Za-z0-9_\-]{12,}/g, "[가림]")
    .replace(/\bAIza[0-9A-Za-z_\-]{20,}/g, "[가림]")
    .replace(/(Bearer|Basic|token)\s+[A-Za-z0-9._\-+/=]{12,}/gi, "$1 [가림]")
    .replace(/([?&](?:key|api_key|apikey|token|access_token)=)[^&\s"']+/gi, "$1[가림]")
    .replace(/\b[A-Za-z0-9_\-]{40,}\b/g, "[가림]")
    .replace(/\b[0-9a-f]{32,}\b/gi, "[가림]");
}

// 최근 오류 기록(메모리에만). 콘솔의 오류·경고와 Dusk 실패 로그, 잡히지 않은 오류를 모은다.
const logs = [];
// 원인 찾기에 쓸모없는 브라우저 소음(동작에 문제없음)은 모으지 않는다
const NOISE = /ResizeObserver loop|Script error\.?$|Non-Error promise rejection captured/;
export function pushLog(kind, msg) {
  const text = redactSecrets(String(msg ?? "")).slice(0, 1500);
  if (!text || NOISE.test(text)) return;
  const last = logs[logs.length - 1];
  if (last && last.text === text) { last.n = (last.n ?? 1) + 1; return; }
  logs.push({ t: Date.now(), kind, text });
  if (logs.length > LOG_MAX) logs.splice(0, logs.length - LOG_MAX);
}
export const recentLogs = () => logs.slice();
// 가볍게(2.2.47): 객체는 통째로 JSON으로 바꾸지 않는다(큰 채팅·DB 객체가 찍혀도 비용이 없게). 글자는 앞부분만 쓴다.
const brief = (x) => {
  if (x instanceof Error) return `${x.name}: ${x.message}\n${String(x.stack ?? "").slice(0, 1200)}`;
  if (typeof x === "string") return x.length > 600 ? x.slice(0, 600) + "…" : x;
  if (x == null || typeof x !== "object") return String(x);
  if (Array.isArray(x)) return `[배열 ${x.length}]`;
  const msg = typeof x.message === "string" ? `: ${x.message.slice(0, 300)}` : "";
  return `[${x.constructor?.name ?? "객체"}${msg}]`;
};
const fmt = (a) => a.slice(0, 6).map(brief).join(" ");
// 같은 오류가 폭주해도 1초에 5줄까지만 모은다
let budget = 5, budgetAt = 0;
const allow = () => { const t = Date.now(); if (t - budgetAt > 1000) { budgetAt = t; budget = 5; } return budget-- > 0; };
let captured = false;
export function startLogCapture(win = globalThis) {
  if (captured) return; captured = true;
  const c = win.console;
  if (c) {
    for (const k of ["error", "warn"]) { const o = c[k]?.bind(c); if (o) c[k] = (...a) => { try { if (allow()) pushLog(k, fmt(a)); } catch { /* 기록 실패는 무시 */ } o(...a); }; }
    const ol = c.log?.bind(c);
    // log는 첫 인자가 "[Dusk…" 글자이고 실패·오류 낱말이 있을 때만 본다(그 밖에는 글자 검사 하나만 하고 지나감)
    if (ol) c.log = (...a) => { try { const h = a[0]; if (typeof h === "string" && h.startsWith("[Dusk") && /실패|오류|error/i.test(h + (typeof a[1] === "string" ? a[1] : "")) && allow()) pushLog("log", fmt(a)); } catch { /* 무시 */ } ol(...a); };
  }
  try {
    win.addEventListener?.("error", (e) => allow() && pushLog("uncaught", e?.error ? fmt([e.error]) : `${e?.message ?? ""} @${e?.filename ?? ""}:${e?.lineno ?? ""}`));
    win.addEventListener?.("unhandledrejection", (e) => allow() && pushLog("rejection", fmt([e?.reason])));
  } catch { /* 이벤트를 못 다는 환경 */ }
}

export function envInfo(win = globalThis) {
  const nav = win.navigator ?? {};
  const ua = String(nav.userAgent ?? "");
  return {
    ua: ua.slice(0, 300),
    mobile: /Android|iPhone|iPad|Mobile/i.test(ua),
    lang: nav.language ?? "",
    host: globalThis.__duskHostApp === "risunest" ? "risunest" : (() => { try { const p = win.parent?.location ?? win.location; return `${p?.protocol ?? ""}//${p?.host ?? ""}`.includes("localhost") ? "local" : "web"; } catch { return "unknown"; } })(),
    screen: win.screen ? `${win.screen.width}x${win.screen.height}` : ""
  };
}

// 기기 지문(2.2.49): 같은 기기가 설치 ID를 잃어도 서버가 같은 사람으로 합칠 수 있게. 원래 값은 보내지 않고 해시 앞 16자만.
export async function deviceFingerprint(win = globalThis) {
  try {
    const nav = win.navigator ?? {};
    const ua = String(nav.userAgent ?? "").replace(/[\d._]+/g, "#");   // 브라우저 버전이 올라도 같게
    const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ""; } })();
    const src = [ua, nav.platform ?? "", nav.language ?? "", tz, win.screen ? `${win.screen.width}x${win.screen.height}x${win.screen.colorDepth}` : "", nav.hardwareConcurrency ?? ""].join("|");
    const buf = await win.crypto.subtle.digest("SHA-256", new TextEncoder().encode("dusk-hub|" + src));
    return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch { return ""; }
}

// 리스 통로가 막혀도 오래 기다리지 않게(2.2.51)
const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(msg)), ms))]);

const uuid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export function createHub(api, { version, addons, risuVersion } = {}) {
  const store = api.pluginStorage;
  const get = async (k) => { try { const v = await store.getItem(k); return v == null || v === "" ? null : v; } catch { return null; } };
  const set = (k, v) => store.setItem(k, v).catch?.(() => {});
  // 기기마다 따로인 저장소(getLocalPluginStorage). 설치 ID·마지막 핑은 여기에 둔다 — pluginStorage는 기기끼리 같이 쓰일 수 있어서
  // 두 기기가 한 사람으로 세이거나, 한 기기가 핑을 못 보내는 일이 있었다(2.2.49).
  let localP = null;
  const local = () => (localP ??= Promise.resolve().then(() => api.getLocalPluginStorage?.()).then((s) => (s?.getItem && s?.setItem ? s : null)).catch(() => null));
  const lget = async (k) => { const l = await local(); if (!l) return get(k); try { const v = await l.getItem(k); return v == null || v === "" ? null : v; } catch { return null; } };
  const lset = async (k, v) => { const l = await local(); if (!l) return set(k, v); try { await l.setItem(k, v); } catch { /* 못 쓰면 다음에 */ } };
  const okUrl = (u) => /^https:\/\/[^\s"'<>]+$/.test(String(u ?? "")) ? String(u).replace(/\/+$/, "") : "";
  let remote = null;
  // 주소가 있으면 하루, 비어 있으면 10분만 기억한다(2.2.47: 빈 값을 하루 기억해 hub.json을 채워도 늦게 반영됐다). force는 버그 신고 창을 열 때.
  const fresh = (c) => c && Date.now() - c.at < (c.url ? DAY : 600e3);
  async function remoteUrl(force = false) {
    if (!force && fresh(remote)) return remote.url;
    let c = null; try { c = JSON.parse((await get(CFG_KEY)) || "null"); } catch { /* 없음 */ }
    if (!force && fresh(c)) return (remote = c).url;
    let u = c?.url ?? "";
    try {
      // 2.4.1: nativeFetch GET은 다른 플러그인 응답까지 5분 막는다 → safeGet(허브 POST)
      const t = await safeGetText(api, `${HUB_CONFIG_URL}?t=${Math.floor(Date.now() / 6e4)}`, { ms: 5000 });
      if (t) u = okUrl(JSON.parse(t)?.url);
    } catch { /* 못 읽으면 지난 값 */ }
    remote = { at: Date.now(), url: u };
    await set(CFG_KEY, JSON.stringify(remote));
    return u;
  }
  const url = async (force = false) => okUrl(await get(URL_KEY)) || okUrl(HUB_URL) || await remoteUrl(force);
  // 설치 ID: 기기 저장소 → (예전 버전이 남긴) pluginStorage → 새로 만들기. 동시에 불려도 하나만 만든다.
  let idP = null;
  const installId = () => (idP ??= (async () => {
    let id = await lget(ID_KEY);
    if (!id) { id = (await get(ID_KEY)) || uuid(); await lset(ID_KEY, id); }
    return String(id);
  })());
  let fpP = null;
  const fingerprint = () => (fpP ??= deviceFingerprint());
  async function addonList() {
    try { const idx = await addons?.getIndex?.(); return Object.entries(idx ?? {}).map(([id, a]) => ({ id, v: String(a?.version ?? ""), on: a?.on !== false })).slice(0, 80); } catch { return []; }
  }
  async function post(path, body) {
    const base = await url();
    if (!base) throw new Error("버그 신고 서버가 아직 정해지지 않았어요.");
    const init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    let res = null;
    if (typeof api.nativeFetch === "function") res = await withTimeout(api.nativeFetch(base + path, init), 10000, "timeout").catch(() => null);
    if (!res && typeof api.risuFetch === "function") {
      const r = await withTimeout(api.risuFetch(base + path, { method: "POST", headers: init.headers, body, rawResponse: false }), 10000, "timeout").catch(() => null);
      if (r) return { ok: !!r.ok, data: typeof r.data === "string" ? (() => { try { return JSON.parse(r.data); } catch { return {}; } })() : r.data ?? {} };
    }
    if (!res) throw new Error("서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.");
    let data = {}; try { data = await res.json(); } catch { /* 본문 없음 */ }
    if (!res.ok) throw new Error(data?.error || `서버가 받지 못했어요 (HTTP ${res.status})`);
    return { ok: true, data };
  }
  const statsOn = async () => (await get(STATS_KEY)) !== "off";
  async function setStats(on) { await set(STATS_KEY, on ? "on" : "off"); }
  // 하루 한 번만 보낸다. 실패해도 조용히 넘어간다.
  async function pingSoon() {
    if (!(await url()) || !(await statsOn())) return false;
    // 하루가 지났거나 본체·애드온 버전이 바뀌었을 때만(업데이트 직후 버전 통계가 바로 맞게 — 서버는 그 사람의 옛 버전을 새 버전으로 바꿔 센다)
    const list = await addonList();
    const sig = [String(version), ...list.map((a) => `${a.id}@${a.v}${a.on ? "" : "-"}`).sort()].join("|");
    const last = Number(await lget(LAST_KEY)) || 0, lastSig = await lget(LAST_KEY + ".v");
    if (Date.now() - last < DAY && lastSig === sig) return false;
    await lset(LAST_KEY, String(Date.now())); await lset(LAST_KEY + ".v", sig);
    const env = envInfo();
    await post("/api/ping", { id: await installId(), fp: await fingerprint(), v: version, risu: risuVersion?.() ?? "", addons: list, mobile: env.mobile, host: env.host }).catch(() => {});
    return true;
  }
  // 캐시 통계: 값이 없으면 아직 안 물어본 것(보내지 않는다). 기록·동의가 기기끼리 동기화되므로 셋 다 pluginStorage에 둔다
  const cacheAnswer = async () => { const v = await get(CACHE_KEY); return v === "on" || v === "off" ? v : ""; };
  // 12-13 깨진 모양: 처음 동의 문구에 없던 항목이라 따로 답을 받는다. 예전에 켠 사람은 다시 답하기 전까지 숫자만 보낸다
  const shapeAnswer = async () => { const v = await get(CACHE_SHAPE); return v === "on" || v === "off" ? v : ""; };
  // 12-13 사용자 요청: 동의하면 하루를 기다리지 않고 바로 보낸다. 처음 답하는 사람은 이 기기에 이미 모인 기록부터(동의 문구에 적음, At·LAST = 1),
  // '안 보냄'이라고 했다가 켠 사람은 그때부터(꺼 둔 동안의 기록은 보내지 않는다)
  const startAt = (before) => String(before === "" ? 1 : Date.now());
  const markShape = async (on) => { const was = await shapeAnswer(); if (on && was !== "on") { await set(CACHE_SHAPE + "At", startAt(was)); await set(CACHE_SHAPE + "Sent", ""); } await set(CACHE_SHAPE, on ? "on" : "off"); };
  // 12-13 자세한 항목(캐싱 켜짐·적중률 구간·못 읽은 이유·가능했던 캐시·평가 제외 이유·엔진 물러남)도 처음 문구에 없어 따로 답을 받는다. 답하기 전·거절이면 지금까지의 항목만 보낸다
  const moreAnswer = async () => { const v = await get(CACHE_MORE); return v === "on" || v === "off" ? v : ""; };
  const setMore = async (on) => { const was = await moreAnswer(); if (on && was !== "on") await set(CACHE_MORE + "At", startAt(was)); await set(CACHE_MORE, on ? "on" : "off"); };
  const moreFromOf = async () => ((await moreAnswer()) === "on" ? Number(await get(CACHE_MORE + "At")) || Date.now() : null);
  // 12-13 사용자 결정: 무엇이 캐시를 깼는지(로어북·정규식·프리셋 등 정해진 이름)도 처음 문구에 없어 따로 답을 받는다
  const whyAnswer = async () => { const v = await get(CACHE_WHY); return v === "on" || v === "off" ? v : ""; };
  const setWhy = async (on) => { const was = await whyAnswer(); if (on && was !== "on") await set(CACHE_WHY + "At", startAt(was)); await set(CACHE_WHY, on ? "on" : "off"); };
  const whyReady = () => typeof globalThis.__duskCacheCauses === "function";
  const whyFromOf = async () => ((await whyAnswer()) === "on" ? Number(await get(CACHE_WHY + "At")) || Date.now() : null);
  // 12-13 사용자 결정: 6시간마다. '하루 한 번' 문구에 동의한 사람은 새 문구에서 다시 '보내기'를 고르기 전까지 하루 한 번 그대로(FREQ 없음)
  // 확인도 6시간마다라 몇 ms 차이로 한 번을 건너뛰지 않게 10분 여유를 둔다
  const gapMs = async () => ((await get(CACHE_FREQ)) === "6h" ? 6 * 3600e3 - 600e3 : DAY);
  const setShape = async (on) => { await markShape(on); if (on) await set(CACHE_FREQ, "6h"); if (on) sendCacheSoon().catch(() => {}); };
  const cacheReady = () => typeof globalThis.__duskCacheStats === "function";
  async function setCacheStats(on) {
    const was = await cacheAnswer(); if (!on && ["all", "notext"].includes(await breakAnswer())) await setBreaks("off");   // 통계를 끄면 깨진 순간의 정보도 같이 끈다
    await markShape(on); await setMore(on); await setWhy(on);
    if (!(on && was === "on")) { await set(CACHE_ID, on ? uuid() : ""); await set(CACHE_LAST, on ? startAt(was) : ""); await set(CACHE_SENT, ""); await set(CACHE_KEY, on ? "on" : "off"); }
    if (on) { await set(CACHE_FREQ, "6h"); sendCacheSoon().catch(() => {}); }
  }
  // shapeFrom: 모양을 보내면 그 시작 시각, 안 보내면 null
  const cacheBody = (id, from, to, shapeFrom = null, moreFrom = null, whyFrom = null) => { const why = whyFrom !== null && whyReady() ? globalThis.__duskCacheCauses(Math.max(from, whyFrom)) : []; const on = shapeFrom !== null, k = on && typeof globalThis.__duskCacheShapes === "function" ? globalThis.__duskCacheShapes(shapeFrom) : []; return { s: 1, id, from, to, rows: cacheReady() ? globalThis.__duskCacheStats(from, moreFrom).slice(0, 40).map((r) => (on ? r : { ...r, mv: String(r.mv).split("+")[0] })) : [], ...(k.length ? { shapes: k.slice(0, 20) } : {}), ...(why.length ? { causes: why.slice(0, 40).map((x) => (on ? x : { ...x, mv: String(x.mv).split("+")[0] })) } : {}) }; };
  // 모양은 처음 한 번은 동의한 시각부터(통계를 이미 보낸 뒤라도), 그다음부터는 지난번 보낸 뒤부터
  const shapeFromOf = async (from) => { const since = Number(await get(CACHE_SHAPE + "At")) || 0; return (await get(CACHE_SHAPE + "Sent")) === "1" ? Math.max(from, since) : since; };
  // 보낼 내용 보기: 실제로 나가는 것과 같은 모양(답하기 전이면 '보낼게요'를 눌렀을 때 바로 나갈 내용)
  async function previewCacheStats() { const on = (await cacheAnswer()) === "on", from = on ? Number(await get(CACHE_LAST)) || 0 : 0, sh = await shapeAnswer(), more = await moreAnswer(); return cacheBody(on ? await get(CACHE_ID) : "(켜면 새로 만드는 무작위 ID)", from, Date.now(), sh === "off" ? null : sh === "on" ? await shapeFromOf(from) : 0, more === "" ? 0 : await moreFromOf(), (await whyAnswer()) === "" ? 0 : await whyFromOf()); }
  let cacheBusy = false;
  async function sendCacheSoon() {
    if (cacheBusy) return false; cacheBusy = true;
    try {
      if (!cacheReady() || (await cacheAnswer()) !== "on" || !(await url())) return false;
      const from = Number(await get(CACHE_LAST)) || 0, to = Date.now(); if (!from) { await set(CACHE_LAST, String(to)); return false; }
      const shape = (await shapeAnswer()) === "on", first = (await get(CACHE_SENT)) !== "1", newShape = shape && (await get(CACHE_SHAPE + "Sent")) !== "1", gap = await gapMs();
      if (!first && !newShape && to - from < gap) return false;
      const id = await get(CACHE_ID), b = cacheBody(id, from, to, shape ? await shapeFromOf(from) : null, await moreFromOf(), await whyFromOf()); if (!id) return false;
      if (!first && to - from < gap && !b.shapes) return false;   // 아직 보낼 새 모양이 없으면 정해진 간격대로
      const any = b.rows.length > 0 || !!b.shapes; if (any) await post("/api/cache-stats", b); else if (first) return false;
      if ((await cacheAnswer()) === "on" && (await get(CACHE_ID)) === id) { await set(CACHE_LAST, String(to)); if (any) await set(CACHE_SENT, "1"); if (b.shapes) await set(CACHE_SHAPE + "Sent", "1"); }   // 실패하면 그대로 두어 다음에 이어서 보낸다
      return any;
    } catch { return false; } finally { cacheBusy = false; }
  }
  // 12-14 사용자 결정: 캐시가 깨진 순간의 정보(칸 모양·모듈과 플러그인 이름·깨진 자리의 글). 통계와 따로 묻고 ID도 따로 쓴다
  // 답: "" 아직 안 물음 · all 모두 · notext 글 빼고 · off 안 보냄. 하루 10번까지, 끄거나 글을 빼면 서버에 있던 것도 지워 달라고 한다
  const breakAnswer = async () => { const v = await get(BREAK_KEY); return ["all", "notext", "off"].includes(v) ? v : ""; };
  const breakReady = () => typeof globalThis.__duskCacheBreaks === "function";
  // 12-25 사용자 결정: 까닭을 확정하는 데 필요한 것(proof)은 한 번에 다 묻고, 글은 그다음에 따로 묻는다. 예전에 답한 사람에게는 새 항목만 묻고, 거절한 사람에게는 다시 묻지 않는다
  // proof: "" 아직 안 물음 · on · off. 답하기 전에는 새 항목을 보내지 않는다. 애드온이 새 항목을 만들 수 있을 때만 묻는다
  const proofReady = () => breakReady() && !!globalThis.__duskCacheBreaks.proof;
  const proofAnswer = async () => { const v = await get(BREAK_PROOF); return v === "on" || v === "off" ? v : ""; };
  async function setProof(on) { const was = await proofAnswer(), id = await get(BREAK_ID); await set(BREAK_PROOF, on ? "on" : "off"); if (!on && was === "on" && id) await post("/api/cache-breaks", { s: 1, id, forget: "proof" }).catch(() => {}); }
  // 설정 화면: on 모두(글은 따로) · basic 예전 항목만 · off 안 보냄
  const breakMode = async () => { const a = await breakAnswer(); return a === "all" || a === "notext" ? ((await proofAnswer()) === "on" ? "on" : "basic") : a; };
  async function setBreakMode(v) { if (v === "off") { await setBreaks("off"); return; } await setProof(v === "on"); if (!["all", "notext"].includes(await breakAnswer())) await setBreaks("notext"); }
  // 카드: ask = 무엇을 물을지("all" 처음 묻는 사람 · "proof" 예전에 답한 사람 · "text" 글만 · "" 물을 것 없음)
  const breakAsk = async () => { const a = await breakAnswer(); if (a === "off") return ""; if (a === "") return proofReady() ? "all" : ""; if (a === "notext" && (await get(BREAK_ASK)) === "1") return "text"; return proofReady() && (await proofAnswer()) === "" ? "proof" : ""; };
  async function answerBreaks(yes) { if (!yes) { await setBreaks("off"); return; } await setProof(true); await setBreaks("notext", { soon: false }); await set(BREAK_ASK, "1"); }   // 글을 보낼지 답한 뒤에 보낸다(답하지 않고 닫으면 다음에 깨졌을 때 글 없이)
  async function answerText(yes) { await set(BREAK_ASK, ""); if (yes) await setBreaks("all"); sendBreaks().catch(() => {}); }
  async function setBreaks(v, { soon = true } = {}) {
    const was = await breakAnswer(), id = await get(BREAK_ID), now = v === "all" || v === "notext"; await set(BREAK_ASK, ""); if (was === v) return;
    await set(BREAK_KEY, now ? v : "off");
    if (id && (!now || (was === "all" && v === "notext"))) await post("/api/cache-breaks", { s: 1, id, forget: now ? "text" : "all" }).catch(() => {});
    if (!now) { await set(BREAK_ID, ""); return; }
    if (!id) await set(BREAK_ID, uuid());
    if (was !== "all" && was !== "notext") await set(BREAK_LAST, was === "" ? "1" : String(Date.now()));   // 거절했다 켜면 그때부터
    if (soon) sendBreaks().catch(() => {});
  }
  const cleanText = (o) => { try { return JSON.parse(redactSecrets(JSON.stringify(o))); } catch { return null; } };
  const breakItems = (after, withText, proof = false) => (breakReady() ? globalThis.__duskCacheBreaks(after, proof ? { proof: true } : undefined) : []).map(({ text, ...x }) => cleanText({ ...x, core: String(version), ...(withText && text ? { text } : {}) })).filter(Boolean);
  // 보낼 내용 보기: 지금 답 그대로 나가는 모양. 아직 답하기 전이면 '보낼게요'를 눌렀을 때의 모양(글은 따로 물으므로 빠진다)
  async function previewBreaks({ text, proof } = {}) { const a = await breakAnswer(), p = await proofAnswer(); return breakItems(0, text ?? a === "all", proof ?? (["all", "notext"].includes(a) ? p === "on" : true)); }
  let breakBusy = false;
  async function sendBreaks() {
    if (breakBusy) return 0; breakBusy = true; let n = 0;
    try {
      const day = new Date().toISOString().slice(0, 10);
      while (true) {
        const a = await breakAnswer(), id = await get(BREAK_ID); if ((a !== "all" && a !== "notext") || !id || !(await url())) return n;   // 보내는 사이에 껐는지 매번 다시 본다
        const [d, c] = String((await get(BREAK_DAY)) ?? "").split(":"), used = d === day ? Number(c) || 0 : 0; if (used >= BREAK_MAX) return n;
        const items = breakItems(Number(await get(BREAK_LAST)) || 0, a === "all", (await proofAnswer()) === "on").slice(0, Math.min(3, BREAK_MAX - used)); if (!items.length) return n;
        await post("/api/cache-breaks", { s: 1, id, items });
        if ((await get(BREAK_ID)) === id) await set(BREAK_LAST, String(items.at(-1).at)); await set(BREAK_DAY, `${day}:${used + items.length}`); n += items.length;
      }
    } catch { return n; } finally { breakBusy = false; }   // 실패하면 다음에 깨졌을 때 이어서
  }
  // 보낼 신고를 만든다(미리보기에 그대로 보여 준다)
  // 2.2.71 자세한 진단(사용자 지시 11-29): 이 기기에 남은 실패 기록·동작 기록(새로 고쳐도 남음)·모델 설정 요약(키·주소 없음)·화면 상태.
  // 전부 키 가리기를 거치고 합쳐 60KB까지. 대화 본문·봇 내용은 넣지 않는다(각 기록은 원래 짧은 요약만 남긴다).
  async function diagnostics() {
    const cut = (v, n) => String(v ?? "").slice(0, n);
    const fails = (globalThis.__duskMemLog?.items ?? []).slice(-15).map((e) => ({ at: e.at, area: e.area, title: e.title, msg: cut(e.msg, 600), raw: cut(e.raw, 900), ctx: e.ctx, count: e.count, ver: e.ver }));
    const events = (globalThis.__duskMemLogAll?.items ?? []).slice(-50).map((e) => ({ at: e.at, kind: e.kind, area: e.area, title: cut(e.title, 160), detail: cut(e.detail, 300) }));
    let models = null;
    try { const c = await getCfg(api), byId = new Map(c.presets.map((p) => [p.id, p.preset]));
      const brief = (p) => p ? { provider: p.provider, model: cut(p.model, 80), timeoutSeconds: p.timeoutSeconds, maxTokens: p.maxTokens, reasoning: p.reasoningQuickSetting, custom: !!p.baseUrl } : null;
      models = { easy: c.easy.kind, easyPreset: brief(byId.get(c.easy.presetId)), stages: Object.fromEntries(Object.entries(c.stages).map(([k, v]) => [k, v.mode === "dedicated" ? brief(byId.get(v.presetId)) : "shared"])) }; } catch { /* 모델 설정 없음 */ }
    let page = {};
    try { const d = globalThis.document, pm = globalThis.performance?.memory; page = { visible: d?.visibilityState, uptimeMin: Math.round((globalThis.performance?.now?.() ?? 0) / 6e4), ...(pm ? { heapMB: Math.round(pm.usedJSHeapSize / 1048576), heapLimitMB: Math.round(pm.jsHeapSizeLimit / 1048576) } : {}) }; } catch { /* 없음 */ }
    let cache = null; try { cache = globalThis.__duskCacheDiag?.() ?? null; } catch { cache = null; }   // 12-10 최근 캐시 기록 구조(장기기억 애드온, 글 없음)
    let rune = null; try { const raw = await api.pluginStorage?.getItem?.("dusk.rune.doctorUndo"), l = typeof raw === "string" ? JSON.parse(raw) : raw; if (Array.isArray(l) && l.length) rune = l.slice(-6).map((u) => ({ at: u.at, desc: cut(u.desc, 160), type: u.type, ...(u.path ? { path: u.path, before: u.before, after: u.after } : {}), ...(u.key ? { key: u.key, before: u.before, after: u.after } : {}) })); } catch { rune = null; }   // 12-10 #147: 루네가 적용한 것(되돌리기 목록)
    let perf = null; try { perf = globalThis.__duskPerf?.report?.(25) ?? null; } catch { perf = null; }   // 12-11 성능 진단(이름·횟수·ms만)
    let out = { fails, events, models, page, ...(perf?.rows?.length ? { perf } : {}), ...(cache?.length ? { cache } : {}), ...(rune ? { rune } : {}) };
    let json = redactSecrets(JSON.stringify(out));
    while (json.length > 60000 && (out.events.length || out.fails.length > 3)) { out = { ...out, events: out.events.slice(10), fails: out.events.length ? out.fails : out.fails.slice(1) }; json = redactSecrets(JSON.stringify(out)); }
    try { return JSON.parse(json); } catch { return {}; }
  }
  async function buildReport({ text, contact, withLogs = true } = {}) {
    return {
      id: await installId(),
      fp: await fingerprint(),
      v: version,
      risu: risuVersion?.() ?? "",
      text: redactSecrets(String(text ?? "")).slice(0, REPORT_MAX),
      contact: String(contact ?? "").slice(0, 200),
      addons: await addonList(),
      env: { ...envInfo(), ...(globalThis.__duskHostPlatform && globalThis.__duskHostApp !== "risunest" ? { host: globalThis.__duskHostPlatform } : {}) },   // 신고 #331: PC 설치판(tauri)인지 웹인지. 하루 한 번 통계(ping)에는 안 넣는다
      logs: withLogs ? recentLogs().slice(-60) : [],
      ...(withLogs ? { diag: await diagnostics() } : {})
    };
  }
  // 내 신고(이 기기에만): [{no, key, at, title}]
  const jget = async (k, d) => { try { return JSON.parse((await lget(k)) || "null") ?? d; } catch { return d; } };
  const subs = new Set();
  const emit = () => { for (const f of subs) { try { f(); } catch { /* 무시 */ } } };
  let stCache = null;   // {key: {no,status,reply,changedAt}}
  async function myReports() {
    const mine = await jget(MINE_KEY, []), st = stCache ?? (stCache = (await jget(MINE_KEY + ".st", {})) || {}), seen = await jget(MINE_SEEN, {});
    return { list: mine.slice().reverse().map((m) => ({ ...m, ...(st[m.key] ?? {}), unseen: hasUnseen([m], st, seen) })), unseen: hasUnseen(mine, st, seen) };
  }
  // 저장 묶음은 차례대로(확인과 새 신고가 겹쳐 서로 덮지 않게)
  let mineChain = Promise.resolve();
  const mineSerial = (fn) => { const p = mineChain.then(fn, fn); mineChain = p.catch(() => {}); return p; };
  const RETRY = 3600e3;
  // 하루 한 번(force면 바로) 서버에 상태를 묻는다. 신고가 없으면 아무것도 보내지 않는다. 실패하면 한 시간 뒤부터 다시 묻고 failed를 알린다.
  let tryAt = 0;
  async function checkReports({ force = false } = {}) {
    const mine = await jget(MINE_KEY, []);
    if (!mine.length) return myReports();
    const last = Number(await lget(MINE_LAST)) || 0;
    if (!force && (Date.now() - last < DAY || (tryAt && Date.now() - tryAt < RETRY))) return myReports();
    tryAt = Date.now();
    const r = await post("/api/report-status", { keys: mine.map((m) => m.key) }).catch(() => null);
    if (!r?.ok || !Array.isArray(r.data)) return { ...(await myReports()), failed: true };
    tryAt = 0;
    await mineSerial(async () => {
      await lset(MINE_LAST, String(Date.now()));
      const asked = new Set(mine.map((m) => m.key)), old = stCache ?? (await jget(MINE_KEY + ".st", {})) ?? {};
      const st = Object.fromEntries(Object.entries(old).filter(([k]) => !asked.has(k)));   // 묻는 사이 보낸 새 신고는 남긴다
      for (const x of r.data) if (x?.key) st[x.key] = { no: x.no, status: String(x.status ?? ""), reply: String(x.reply ?? "").slice(0, 300), changedAt: Number(x.changedAt) || 0 };
      stCache = st; await lset(MINE_KEY + ".st", JSON.stringify(st));
    });
    emit();
    return myReports();
  }
  // 화면에 보여 준 것만 봤다고 적는다. 기기 시계가 아니라 보여 준 서버 시각(changedAt)으로 적어 그 뒤 소식을 놓치지 않는다.
  async function markSeen(shown) {
    await mineSerial(async () => {
      const mine = await jget(MINE_KEY, []), old = (await jget(MINE_SEEN, {})) ?? {}, seen = {};
      for (const m of mine) if (old[m.key] != null) seen[m.key] = old[m.key];
      for (const x of shown ?? []) if (x?.changedAt && mine.some((m) => m.key === x.key)) seen[x.key] = Math.max(Number(seen[x.key]) || 0, Number(x.changedAt));
      await lset(MINE_SEEN, JSON.stringify(seen));
    });
    emit();
  }
  const sentKeys = new Map();
  async function sendReport(report) {
    const r = await post("/api/report", report);
    const no = r.data?.no ?? null, key = typeof r.data?.key === "string" ? r.data.key : "";
    if (no && key) sentKeys.set(no, key);   // 2.2.71 사진을 붙일 때 쓴다
    if (no && key) {
      const changedAt = Number(r.data.changedAt) || 0;   // 서버 시각
      await mineSerial(async () => {
        const mine = await jget(MINE_KEY, []);
        const title = String(report?.text ?? "").split("\n").find((l) => l.trim())?.trim().slice(0, 80) ?? "";
        mine.push({ no, key, at: Date.now(), title });
        await lset(MINE_KEY, JSON.stringify(mine.slice(-30)));
        stCache = { ...(stCache ?? (await jget(MINE_KEY + ".st", {}))), [key]: { no, status: "new", reply: "", changedAt } };
        await lset(MINE_KEY + ".st", JSON.stringify(stCache));
        const seen = (await jget(MINE_SEEN, {})) ?? {}; seen[key] = changedAt;   // 방금 보낸 신고만
        await lset(MINE_SEEN, JSON.stringify(seen));
      }).catch(() => {});   // 신고는 이미 갔다 — 기기에 못 적어도 실패로 알리지 않는다(다시 보내 중복되지 않게)
      emit();
    }
    return no;
  }
  // 2.2.71 신고 사진: 방금 보낸 신고의 확인 키로 한 장씩
  async function sendShot(no, shot) {
    const key = sentKeys.get(no) ?? (await jget(MINE_KEY, [])).find((x) => x.no === no)?.key;
    if (!key) throw new Error("방금 보낸 신고를 찾지 못했어요.");
    const r = await post("/api/report-shot", { no, key, data: shot.data, w: shot.w, h: shot.h });
    return r.data?.i ?? null;
  }
  const onReports = (f) => { subs.add(f); return () => subs.delete(f); };
  return { breakAnswer, breakReady, setBreaks, previewBreaks, sendBreaks, breakAsk, answerBreaks, answerText, proofAnswer, setProof, breakMode, setBreakMode, whyAnswer, setWhy, whyReady, shapeAnswer, setShape, moreAnswer, setMore, cacheAnswer, cacheReady, setCacheStats, previewCacheStats, sendCacheSoon, url, installId, statsOn, setStats, pingSoon, buildReport, sendReport, sendShot, myReports, checkReports, markSeen, onReports, addonList, risu: () => risuVersion?.() ?? "", configured: async () => !!(await url()) || !!(await url(true)) };
}
