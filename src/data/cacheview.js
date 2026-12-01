// 응답 아래 캐시 상자 런타임 (11-30, 장기기억 애드온): 기억이 들어간 요청마다 응답이 끝난 뒤 요청 기록에서 실제 캐시 토큰을 읽어
// 로어북·주사위 상자 아래에 붙인다(저장된 채팅은 그대로). 요청을 기다리게 하지 않고, 못 읽으면 아무것도 안 붙인다.
import { headKey, tailKey, midKey, matchRecord } from "../engine/lorelog.js";
import { reportText, holderHtml, holderClass, cacheInner, cacheText, isMiss, cachePct } from "../engine/cacheview.js";
export const CACHE_LOG_KEY = "dusk-cache-log", ALERT_KEY = "dusk.ui.cacheAlert", FIT_KEY = "dusk-cache-fit";
const MAX = 200, RETRY = [0, 3000, 8000, 20000];
export function createCacheView(api, { tail, ensureDoc = async () => null, notify = () => {}, onRecord = null, quietMs = 2000, retry = RETRY, log = () => {} } = {}) {
  const diffs = new Map();   // 달라진 글 조각은 저장하지 않고 켜 둔 동안만
  let recs = [], pending = null, timer = null, saving = null, on = false; const prev = new Map(), waits = new Set();
  const save = () => { clearTimeout(saving); saving = setTimeout(() => { Promise.resolve(api.pluginStorage.setItem(CACHE_LOG_KEY, JSON.stringify({ v: 1, recs }))).catch((e) => log("캐시 기록 저장 실패", e?.message ?? e)); }, 600); };
  const sleep = (ms) => new Promise((r) => { const t = setTimeout(() => { waits.delete(t); r(); }, ms); waits.add(t); });
  function sent({ key, sentAt, n, dropped = 0, moved = false, forcedOff = false, fallback = 0, wikiKept = false, newVol = 0, volN = 0, needle = "", append = null }) {
    const p = prev.get(key); prev.set(key, { sentAt, dropped });
    clearTimeout(timer);
    pending = { id: `${sentAt.toString(36)}${Math.random().toString(36).slice(2, 6)}`, key, at: sentAt, n, moved, forcedOff, fallback, wikiKept, newVol, volN, needle, append, gap: p ? sentAt - p.sentAt : 0, trim: !!p && dropped > p.dropped, head: "", started: false };
  }
  async function finish(p) {
    for (const ms of retry) {
      if (ms) await sleep(ms); if (!on) return;
      const r = await tail.read(p.key, p.at, p.needle); if (tail.denied?.()) return;
      if (!(r?.input > 0)) continue;
      const rec = { id: p.id, append: p.append ?? null, key: p.key, at: p.at, n: p.n, gap: p.gap, trim: p.trim, gemini: !!r.gemini, input: r.input, cached: r.cached, moved: p.moved, off: p.forcedOff, fb: p.fallback || 0, wk: !!p.wikiKept, newVol: p.newVol, volN: p.volN, sameTok: r.diff ? Math.round(r.diff.tokRatio * r.input) : null, canTok: r.diff ? Math.round((/openrouter\.ai$/i.test(r.info?.host ?? "") && r.hoist ? r.hoist.tokRatio : r.diff.tokRatio) * r.input) : null, model: r.info?.model ?? "", same: r.diff ? Math.round(r.diff.ratio * 100) : null, head: p.head, tail: p.tail, mid: p.mid };
      diffs.set(rec.id, { prevProvider: r.prevProvider ?? "", diff: r.diff ?? null, hoist: r.hoist ?? null, layout: r.layout ?? null, older: r.older ?? [], info: r.info ?? null }); if (diffs.size > 20) diffs.delete(diffs.keys().next().value);
      recs.push(rec); if (recs.length > MAX) recs.splice(0, recs.length - MAX); save();
      try { onRecord?.(rec, cacheText(rec)); } catch { /* 기록만 실패 */ }
      await fill(rec);
      if (isMiss(rec) && (await alertOn())) Promise.resolve(notify(`이번 응답은 ${cachePct(rec)}%만 캐시에서 왔어요. 장기 기억 → 전체 기록에서 볼 수 있어요.`)).catch((e) => log("캐시 알림 실패", e?.message ?? e));
      return;
    }
  }
  const alertOn = async () => { try { const v = await api.pluginStorage.getItem(ALERT_KEY); return !(v === "off" || v === false || v === "false"); } catch { return true; } };
  // 이미 그려진 응답의 빈 자리를 채운다(메인 화면 권한이 없으면 다음에 그릴 때 보인다). 리스바드는 클래스에 x-risu-를 붙인다
  async function fill(rec) {
    try { const d = await ensureDoc(); if (!d) return; const c = holderClass(rec.id); const el = await d.querySelector(`.${c}, .x-risu-${c}`); if (el) await el.setInnerHTML(cacheInner(rec, diffs.get(rec.id))); }
    catch (e) { log("캐시 상자 채우기 실패", e?.message ?? e); }
  }
  async function onOutput(text) {
    try {
      const p = pending, head = headKey(text); if (!p || p.started || head.length < 4) return text;
      p.head = head; p.tail = tailKey(text); p.mid = midKey(text);
      clearTimeout(timer); timer = setTimeout(() => { p.started = true; finish(p).catch((e) => log("캐시 확인 실패", e?.message ?? e)); }, quietMs);
    } catch { /* 표시만 실패 */ }
    return text;
  }
  async function onDisplay(text) {
    try {
      if (typeof text !== "string" || text.includes('x-dusk="cache"')) return text;
      const rec = matchRecord(recs, text); if (rec) return text + holderHtml(rec.id, rec, diffs.get(rec.id));
      return pending?.head && matchRecord([pending], text) ? text + holderHtml(pending.id) : text;
    } catch { return text; }
  }
  async function start() {
    on = true;
    try { const raw = await api.pluginStorage.getItem(CACHE_LOG_KEY), v = typeof raw === "string" ? JSON.parse(raw) : raw; if (Array.isArray(v?.recs)) recs = [...v.recs, ...recs]; } catch { /* 처음 */ }
    try { tail.setFit?.((await api.pluginStorage.getItem(FIT_KEY)) !== "off"); } catch { /* 켜진 채로 */ }
    tail.setOnSent(sent);
    await api.addRisuScriptHandler("output", onOutput); await api.addRisuScriptHandler("display", onDisplay);   // 코어의 로어북·주사위보다 늦게 달려 그 아래에 붙는다
  }
  async function stop() {
    on = false; clearTimeout(timer); for (const t of waits) clearTimeout(t); waits.clear(); tail.setOnSent(null); pending = null;
    for (const [k, f] of [["output", onOutput], ["display", onDisplay]]) { try { await api.removeRisuScriptHandler?.(k, f); } catch { /* 이미 없음 */ } }
  }
  return { start, stop, sent, onOutput, onDisplay, list: () => recs.slice(), detail: (id) => diffs.get(id) ?? null, fitOn: () => tail.fitOn?.() !== false,
    async setFit(v) { tail.setFit?.(v); await api.pluginStorage.setItem(FIT_KEY, v ? "on" : "off"); },
    report: (withText = false, max = 12) => reportText(recs.slice(-max).map((r) => [r, diffs.get(r.id) ?? null]), { withText, fit: tail.fitOn?.() !== false }), denied: () => tail.denied?.() === true, needed: () => typeof api.bardWiki?.getDocuments === "function" };
}
