// 응답 아래 캐시 상자 런타임 (11-30, 장기기억 애드온): 기억이 들어간 요청마다 응답이 끝난 뒤 요청 기록에서 실제 캐시 토큰을 읽어
// 로어북·주사위 상자 아래에 붙인다(저장된 채팅은 그대로). 요청을 기다리게 하지 않고, 못 읽으면 이유를 적은 작은 상자를 붙인다(12-06).
import { createCacheFx } from "../ui/cachefx.js";
import { breakShape, shapeRows } from "./breakshape.js";
import { cacheStats, routeKind, isWarm } from "../engine/cachestats.js";
import { causeKey, causeRows, memState, causeLine } from "../engine/breakcause.js";
import { namesDetail } from "../engine/breakdetail.js";
import { proofDone, promptDiff } from "../engine/breakproof.js";
import { createBoxPlacer } from "./boxplace.js";
import { headKey, tailKey, midKey } from "../engine/lorelog.js";
import { againstOlds, keysOf, picksOf, prunePicks, matchBox } from "../engine/boxmatch.js";
import { reportText, holderHtml, holderClass, cacheInner, cacheText, isMiss, cachePct, recReport, pdfSavedTok, UNREAD_WHY, runeOutHtml, diffLines, verdict, HOIST_HOST, restAfter, aheadSlot, aheadHtml, AHEAD_TEXT } from "../engine/cacheview.js";
import { keepSummary, lostWhy } from "../engine/cachescore.js";
import { priceFor, costOf } from "../engine/costcalc.js";
import { halfTier } from "../engine/pricetier.js";
import { pluginModel, msgModelOf } from "../engine/gemtail.js";
import { usageSeen, pmHeard, pmEver } from "../engine/providerusage.js";
import { probeState } from "../engine/reqprobe.js";
export const CACHE_LOG_KEY = "dusk-cache-log", ALERT_KEY = "dusk.ui.cacheAlert", FIT_KEY = "dusk-cache-fit", BOX_KEY = "dusk.ui.cacheBox", AHEAD_KEY = "dusk.ui.cacheAhead";   // 12-10 신고 #146: 응답 아래 상자 보이기(기본 켬)
const MAX = 200, RETRY = [0, 1500, 3500, 7000, 12000, 20000], STATS_RETRY = [400, 500, 700, 1000, 1500, 3500];   // 12-06 리스 기록은 최근 20개뿐 → 보조 호출에 밀리기 전에 일찍·자주
export function createCacheView(api, { version = "", tail, ensureDoc = async () => null, notify = () => {}, onRecord = null, quietMs = 2000, retry = RETRY, wireRetry = [0, 600, 1500, 3000, 6000], docWait = 400, log = () => {}, openDoctor = null, prices = null, copy = null, say = null, diagnose = null, forecast = null } = {}) {   // diagnose(rec, diff): 12-07 루네 이유 정리 · prices(): 가격표(12-01 비용 표시), copy(text): 복사
  const fx = createCacheFx(api);   // 12-16 캐시 적중 이펙트
  const boxes = createBoxPlacer(api);   // 12-09 신고 #119: 봇 패널 안으로 들어가지 않게
  const diffs = new Map();   // 달라진 글 조각은 저장하지 않고 켜 둔 동안만
  let recs = [], pending = null, timer = null, peekT = null, nearT = null, saving = null, saveNow = null, on = false, show = true, aheadOn = true, noRead = 0, noReadSaid = false; const prev = new Map(), waits = new Set(), lastBrk = new Map(), lastCause = new Map();
  // 12-14 깨진 순간의 정보(모양·이름·글): 이 기기 메모리에만 최근 12번. 저장하지 않고, 따로 동의한 사람의 것만 본체 data/hub.js가 가져가 보낸다
  const breaks = [], perChat = new Map(), said = new Map();
  // 12-15 허브 기록 #101~#268: '비교할 앞 요청 없음'(first)·'정상'(ok)이 21건 섞여 왔다 — 깨진 게 아니므로 보내지 않는다(이 채팅의 3번 몫도 쓰지 않는다)
  const NOT_BREAK = new Set(["first", "ok", "plugin"]);   // plugin: 신고 #237 프로바이더 플러그인 요청이라 글 비교 불가
  async function noteBreak(rec, r) {
    const hook = rec.vd === "plugin" && !!rec.hook && !!r.detail; if (NOT_BREAK.has(rec.vd) && !hook) return;   // hook(12-25): Dusk가 낸 글끼리는 견줄 수 있다 — 확정 정보에 동의한 사람 것만 나간다
    const n = (perChat.get(rec.key) ?? 0) + 1; perChat.set(rec.key, n); if (n > 3) return;   // 매 턴 깨지는 채팅은 켜 둔 동안 3번이면 충분하다
    const d = r.detail?.(rec.vd); if (!d?.shape && !d?.text) return;
    let plugins = []; try { plugins = (await api.getDatabase?.(["plugins"], { include: { plugins: ["name", "displayName", "enabled", "versionOfPlugin"] } }))?.plugins ?? []; } catch { plugins = []; }
    const diag = cacheDiagOf(rec, diffs.get(rec.id)); if (diag?.info) { const { host, sid, ...info } = diag.info; diag.info = info; }   // 주소 대신 연결 종류만, 세션 번호도 뺀다
    // 12-16: 깨짐 기록에 그 턴 옛 대화 자르기 상태(숫자·이유 이름만)도 — #225·#226처럼 '리스가 자름'인데 Dusk가 왜 안 잘랐는지 볼 수 없었다
    try { const t = trimFor(globalThis.__duskTrimDiag?.() ?? [], rec.at); if (diag && t) diag.tr = Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === "number" || typeof v === "boolean" || v === null || (typeof v === "string" && v.length <= 30))); } catch { /* 진단만 */ }
    const cause = hook ? d.cause : rec.cause; let proof = null;
    try { let prompt = promptDiff(await curChat(rec.key)); for (const ms of [1500, 4000]) { if (!prompt.wait) break; await sleep(ms); prompt = promptDiff(await curChat(rec.key)); }   // 답변이 아직 채팅에 안 적혔으면 잠깐 기다린다(프롬프트 정보를 적는 사람만)
      proof = proofDone(d.proof, { rest: hook ? rec.own?.rest ?? null : restAfter(rec, diffs.get(rec.id)), own: rec.own, sent: rec.sentTok, prompt, owner: cause?.o ?? "", gap: rec.gap }); if (proof && hook && cause && !proof.whole) proof.cause = causeKey({ ...cause, r: "once" }); } catch (e) { log("확정 근거 건너뜀", e?.message ?? e); }
    breaks.push({ at: rec.at, mv: version, route: rec.route, diag, shape: d.shape, names: namesDetail({ N: d.N, plugins, cause }), text: d.text, ...(proof ? { proof } : {}), ...(hook ? { hook: 1 } : {}) }); if (breaks.length > 12) breaks.shift();
    try { globalThis.__duskOnCacheBreak?.(); } catch { /* 알림만 */ }
  }
  const curChat = async (key) => { try { const ci = await api.getCurrentCharacterIndex?.(), ti = await api.getCurrentChatIndex?.(); if (!(ci >= 0 && ti >= 0)) return null; const c = await api.getChatFromIndex(ci, ti); return !c?.id || String(key).includes(String(c.id)) ? c : null; } catch { return null; } };
  const save = () => { clearTimeout(saving); saving = setTimeout(saveNow = () => { saveNow = null; return Promise.resolve(api.pluginStorage.setItem(CACHE_LOG_KEY, JSON.stringify({ v: 1, recs }))).catch((e) => log("캐시 기록 저장 실패", e?.message ?? e)); }, 600); };
  let before = { key: "", text: "", prev: "" };   // 바로 앞 응답과 그 앞 응답(뽑은 조각에서 되풀이되는 글을 빼는 데만, 저장 안 함)
  // 앞 답에 글을 덧붙이는 중이면(이어쓰기) 앞 답이 곧 제 글이다 → 그보다 앞의 답과 견준다(신고 #323-3)
  const prevOf = (p) => (before.key !== p.key ? "" : before.text && p.text.startsWith(before.text.trimEnd()) ? before.prev : before.text);
  const picked = (p) => { if (p.text != null && p.pickedOf !== p.text) { p.pickedOf = p.text; Object.assign(p, keysOf(p.text)); p.picks = picksOf(p.text, prevOf(p)); p.thin = 0; const o = recs.findLast((x) => x.key === p.key && x.at < p.at); if (o) prunePicks([o], p.text); } return p; };
  // 12-28 신고 #368: 답이 끝나면 한 번 — 앱을 막 켰으면 채팅에 있는 지난 답들과도 견주고, 되풀이되는 조각은 옛 기록 모두에서 뺀다
  async function settle(p, first) {
    picked(p); if (p.text == null) return; prunePicks(recs.filter((x) => x.id !== p.id), p.text); if (!first) return;
    const m = (await curChat(p.key))?.message, olds = (Array.isArray(m) ? m : []).filter((x) => x && x.role !== "user" && !x.isComment && typeof x.data === "string").slice(-4).map((x) => x.data); if (!olds.length) return;
    const r = againstOlds(p.text, p.picks, olds); p.picks = r.picks; if (r.thin) p.thin = 1; p.solo = r.solo;
  }
  const marks = (p) => ({ head: p.head, tail: p.tail, mid: p.mid, picks: p.picks ?? [], ...(p.thin ? { thin: 1 } : {}), ...(p.solo ? { solo: 1 } : {}) });
  // 지금 나오는 응답(아직 확인 전)도 옛 기록과 나란히 견줘 가장 많이 맞는 쪽을 고른다(신고 #323-3: 새 답에 옛 상자가, 옛 답에 빈자리가 붙었다)
  const findBox = (text) => { const live = pending?.head && !pending.done ? picked(pending) : null; return matchBox(live ? [...recs.filter((r) => r.id !== live.id), live] : recs, text); };
  const sleep = (ms) => new Promise((r) => { const t = setTimeout(() => { waits.delete(t); r(); }, ms); waits.add(t); });
  function sent({ key, sentAt, n, dropped = 0, moved = false, forcedOff = false, fallback = 0, wikiKept = false, newVol = 0, volN = 0, needle = "", append = null, prevAt = 0 }) {
    // 신고 #67·#68: 앱이 다시 켜진 뒤(모바일에서 탭이 다시 로드됨)엔 메모리 기록이 없어 간격을 몰랐다 → 저장된 마지막 기록의 시각으로
    const p = prev.get(key) ?? (() => { const l = recs.filter((x) => x.key === key).at(-1); return l ? { sentAt: l.at, dropped, saved: true } : null; })(); prev.set(key, { sentAt, dropped });
    // 12-13 신고 #173: 토큰을 못 읽은 채 앱이 꺼진 턴은 기록이 없어, 실제 간격 149분을 332분이라고 했다 → 캐시 맞춤이 저장한 마지막 요청 시각이 더 새것이면 그것으로
    const before = Math.max(p?.sentAt ?? 0, prevAt < sentAt ? prevAt : 0);
    clearTimeout(timer); dropAhead(key);
    if (tail.viaPlugin?.(key)) { try { globalThis.__duskPmHook?.again?.(); } catch { /* 연결만 */ } }   // 2.5.6 유미가 늦게 떴거나 다시 불러와졌어도 이번 요청부터 받게
    // 12-13 응답이 끝나고 2초 안에 다음 말을 보내면 앞 응답의 확인 예약이 지워져 그 상자가 영영 안 떴다 → 지우지 말고 바로 확인한다
    { const q = pending; if (q && !q.started && q.head) { q.started = true; finish(q).catch((e) => log("캐시 확인 실패", e?.message ?? e)); } }
    pending = { id: `${sentAt.toString(36)}${Math.random().toString(36).slice(2, 6)}`, key, at: sentAt, n, moved, forcedOff, fallback, wikiKept, newVol, volN, needle, append, gap: before ? sentAt - before : 0, trim: !!p && dropped > p.dropped, head: "", started: false };
  }
  // 신고 #304: 유미·CPM에 사용량 훅이 걸려 있으면 숫자는 요청이 '끝날 때' 온다 → 답이 이어지는 동안 확정하지 않고, 다시 출력이 오면 기다림을 처음부터
  // 12-22 유미가 깔려 있으면(훅이 꺼져 있어도) 유미의 사용량 통계에서 읽어 볼 수 있다. 유미는 답이 끝나고 2초 뒤에 저장한다
  const pmStats = () => { const w = globalThis.__duskPmHook; return !!w && w.why !== "absent" && !!tail.learn; };
  // 첫 턴·리스 모델에서 막 프로바이더로 바꾼 턴은 앞 답만 보고는 플러그인인 줄 모른다 → 못 읽었을 때 이번 답에 적힌 모델을 한 번 본다
  async function learnModel(p) {
    if (p.learned || !tail.learn || tail.viaPlugin?.(p.key)) return; p.learned = true;
    try { const ci = await api.getCurrentCharacterIndex?.(), ti = await api.getCurrentChatIndex?.(); if (!(ci >= 0 && ti >= 0)) return; const c = await api.getChatFromIndex(ci, ti); if (c?.id && String(p.key).includes(String(c.id))) tail.learn(p.key, p.at, msgModelOf(c)); } catch { /* 모름 */ }
  }
  const usageHooked = () => !!(globalThis.__duskPmHook?.ok || globalThis.__duskCpmHook?.ok);
  // 12-22 보낸 글 확인 결과(숫자만). 예전 엔진(probe 없음)이면 null
  async function sentOf(p) { try { if (!tail.probe) return null; const r = await tail.probe(p.key, p.at); if (r?.pdf) return null; return { s: probeState(r), need: r?.mem?.need ?? 0, got: r?.mem?.got ?? 0, res: r?.res ?? "" }; } catch { return null; } }
  // 읽은 숫자로 이 응답의 기록을 만들고 상자를 채운다. at: 못 읽음으로 적어 둔 자리(늦게 온 숫자로 바꿀 때)
  async function accept(p, r, gen, at = -1) {
      // 12-26 답을 못 받고 다시 보낸 턴: 간격은 마지막으로 답을 받은 요청부터 잰다(예전엔 답을 못 받은 7초 전 요청부터 재서 식은 턴을 서버 탓으로 봤다)
      const lostN = r.base?.lost > 0 && r.base.gap >= p.gap ? r.base.lost : 0, gap = lostN ? r.base.gap : p.gap;
      const rec = { id: p.id, append: p.append ?? null, key: p.key, at: p.at, n: p.n, gap, ...(lostN ? { lostN } : {}), trim: p.trim, gemini: !!r.gemini, ...(r.hook ? { hook: true } : {}), ...(r.from === "stats" ? { stat: 1 } : {}), input: r.input, cached: r.cached, out: r.out ?? null, think: r.think ?? null, cacheWrite: r.cacheWrite ?? 0, cost: r.cost ?? null, outHasThink: !!r.outHasThink, ...(r.info && !r.info.hasCacheField && !r.info.geminiUsage && !(r.cached > 0) ? { nf: 1 } : {}),   /* 2.5.0 응답에 캐시 숫자가 없음: 깨짐으로 세지 않는다 */ ...(halfTier(r.tier ?? r.info?.tier) ? { tier: halfTier(r.tier ?? r.info?.tier) } : {}), moved: p.moved, off: p.forcedOff, fb: p.fallback || 0, wk: !!p.wikiKept, newVol: p.newVol, volN: p.volN, sameTok: r.diff ? Math.round(r.diff.tokRatio * r.input) : null, canTok: r.diff ? Math.round((HOIST_HOST.test(r.info?.host ?? "") && r.hoist ? r.hoist.tokRatio : r.diff.tokRatio) * r.input) : null, model: r.info?.model ?? "", same: r.diff ? Math.round(r.diff.ratio * 100) : null, ...marks(p) };
      // 12-23 이어진 비율(engine/cachescore.js): 바로 앞 요청의 입력 토큰(사이에 못 읽은 턴이 끼면 재지 않는다)·우리가 낸 글의 비교·이번 턴에 옛 대화를 잘랐는지. 이 기기에만 남는다(허브로 보내지 않음)
      { const pr = recs.filter((x) => x.key === p.key && x.at < p.at).at(-1); if (pr && !pr.unread && !pr.pdf && pr.input > 0 && gap > 0 && Math.abs(p.at - pr.at - gap) < 2000) rec.prevIn = pr.input; }
      if (r.own) rec.own = r.own; if (r.sentTok > 0) rec.sentTok = r.sentTok; try { if (trimFor(globalThis.__duskTrimDiag?.() ?? [], p.at)?.moved) rec.cut = 1; const w = rec.cut ? globalThis.__duskCtxNeed?.(p.at) : null; if (w) rec.ctx = w; } catch { /* 모름 */ }
      if (!rec.model && !r.model) { try { const db = await api.getDatabase?.(["aiModel", "plugins"], { include: { plugins: ["name", "displayName", "enabled", "realArg", "arguments"] } }); let gm = null; try { const ci = await api.getCurrentCharacterIndex?.(), ti = await api.getCurrentChatIndex?.(); if (ci >= 0 && ti >= 0) gm = msgModelOf(await api.getChatFromIndex(ci, ti)); } catch { gm = null; } rec.model = gm?.model || pluginModel(db, String(db?.aiModel ?? "")); } catch { /* 모름 */ } }   // 12-08 신고 #124: 플러그인 프로바이더 모델
      const pdf = tail.pdfOf?.(p.key, p.at); if (pdf) rec.pdf = { cells: pdf.cells ?? 0, pages: pdf.pages, textTok: pdf.textTok ?? 0, ...(Number.isFinite(r.docTok) ? { docTok: r.docTok } : {}) };
      else { const off = tail.pdfOffOf?.(p.key, p.at); if (off) rec.pdfOff = off; }   // 12-07 PDF 모드를 켰는데 이번엔 글로 보낸 이유   // 12-06 Gemini 3 이미지 PDF로 보낸 턴
      try { const P = prices ? await prices() : null, pp = priceFor(P, rec.model || r.model), c = costOf(rec, pp); if (c) rec.price = c; if (rec.pdf && pp?.prompt != null) rec.pdf.saved = pdfSavedTok(rec.pdf) * pp.prompt; } catch (e) { log("가격 계산 건너뜀", e?.message ?? e); }   // 12-01: 이번 응답 값·캐시로 아낀 값(표시만)
      diffs.set(rec.id, { prevProvider: r.prevProvider ?? "", prevHost: r.prevHost ?? "", diff: r.diff ?? null, hoist: r.hoist ?? null, layout: r.layout ?? null, brk: r.brk ?? null, older: r.older ?? [], info: r.info ?? null, ownHead: r.ownHead ?? "", prevModel: r.prevModel ?? "", prevConf: !!r.prevConf, signs: r.signs ?? 0 }); if (diffs.size > 20) diffs.delete(diffs.keys().next().value);
      rec.mv = version; rec.route = routeKind(r.info?.host, !!tail.viaPlugin?.(p.key)); try { rec.vd = verdict(rec, diffs.get(rec.id))[0]; } catch { /* 판정 없음 */ }
      try { const w = lostWhy(rec); if (w) rec.lost = w; diffs.get(rec.id).keep = keepSummary([...recs.filter((x) => x.key === p.key && x.at < p.at), rec]); } catch { /* 재기만 */ }   // 12-12 버전별 캐시 통계용(종류만, 글 없음)
      try { const d = cacheDiagOf(rec, diffs.get(rec.id)), s = breakShape(rec, d, lastBrk.get(p.key) ?? null); if (s) rec.shape = s; lastBrk.set(p.key, d?.brk ? d.brk.at : null); } catch { /* 모양 없음 */ }   // 12-13 깨진 모양(정해진 이름만)
      // 12-13 무엇이 캐시를 깼는지: 이어져야 할 턴이 깨졌을 때만 이 기기에서 가린다(이름은 이 기기에만 남고 통계에는 정해진 종류만)
      try { const miss = isWarm(rec) && cachePct(rec) <= 40, c = miss ? r.cause?.(rec.vd) : null;
        if (c) { let tr = []; try { tr = globalThis.__duskTrimDiag?.() ?? []; } catch { tr = []; } rec.cause = { ...c, r: lastCause.get(p.key) === c.o ? "cont" : "once", ...memState(trimFor(tr, rec.at)) }; }
        lastCause.set(p.key, c?.o ?? ""); if (lastCause.size > 30) lastCause.delete(lastCause.keys().next().value); } catch (e) { log("원인 판정 건너뜀", e?.message ?? e); }
      if (isWarm(rec) && cachePct(rec) <= 40 && !r.doubt) noteBreak(rec, r).catch((e) => log("깨진 정보 건너뜀", e?.message ?? e));
      try { if (!r.doubt && !p.played) { p.played = true; fx.play({ pct: cachePct(rec), warm: isWarm(rec), cached: rec.cached }); } } catch (e) { log("캐시 이펙트 건너뜀", e?.message ?? e); }   // 12-16 캐시 적중 이펙트(기본 꺼짐)
      { const s = await sentOf(p); if (s) rec.sent = s; if (p.gen !== gen) return; }
      // 12-28 신고 #368: 통계로 읽은 값은 임시다 — 답이 다시 이어지면 물리고(onOutput), 유미가 본 답변 숫자를 직접 알려 주면 그것으로 바꾼다(tryLate)
      p.soft = r.from === "stats"; if (p.soft && usageHooked() && !lates.includes(p)) { lates.push(p); if (lates.length > 3) lates.shift(); }
      p.done = true; if (at >= 0) recs.splice(at, 0, rec); else recs.push(rec); if (recs.length > MAX) recs.splice(0, recs.length - MAX); save();
      try { onRecord?.(rec, cacheText(rec)); } catch { /* 기록만 실패 */ }
      await fill(rec);
      // 2.5.0 사용자가 고칠 수 있는 원인이면 알림에 무엇이 깼는지와 바꿀 것을 바로(같은 채팅에서 같은 원인은 30분에 한 번만 자세히)
      if (show && !r.doubt && isMiss(rec) && (await alertOn())) { const line = causeLine(rec.cause), tk = `${rec.key}|${rec.cause?.o ?? ""}`, again = line && Date.now() - (said.get(tk) ?? 0) < 30 * 60e3; if (line && !again) { said.delete(tk); said.set(tk, Date.now()); if (said.size > 40) said.delete(said.keys().next().value); }
        Promise.resolve(notify(line && !again ? `이번 응답은 ${cachePct(rec)}%만 캐시에서 왔어요. ${line.replace(/^캐시를 깬 것: /, "깬 것: ")}` : `이번 응답은 ${cachePct(rec)}%만 캐시에서 왔어요. 장기 기억 → 도구 → 기록 로그에서 볼 수 있어요.`)).catch((e) => log("캐시 알림 실패", e?.message ?? e)); }
      noRead = 0;
      if (at < 0 || recs.at(-1) === rec) foresee(rec).catch((e) => log("캐시 예고 건너뜀", e?.message ?? e));
  }
  // 신고 #350: 다음 턴에 캐시가 새로 시작될지 미리 알린다. forecast(chat, key)는 장기기억 주입기가 실제 자르기를 돌려 본 결과 — 알린 턴에는 주입기가 꼭 새로 시작한다(예고가 틀리지 않게)
  const aheads = new Map();   // 채팅 → 예고가 붙은 답의 기록 id. 저장하지 않는다(앱을 다시 켜면 약속도 없으므로 예고도 없다)
  async function foresee(rec) {
    if (!forecast || !aheadOn || rec.unread || rec.pdf || !(tail.fitOn?.() !== false)) return;
    const mine = recs.filter((x) => x.key === rec.key), last = () => on && aheadOn && mine.at(-1) === rec && !(pending && pending.key === rec.key && pending.at > rec.at);
    if (!mine.slice(-4).some((x) => x.cached > 0)) return;   // 캐시가 한 번도 안 되는 채팅엔 알릴 게 없다
    for (const ms of [0, 1500, 4000]) {   // 답이 아직 채팅에 안 적혔으면 잠깐 기다린다
      if (ms) await sleep(ms); if (!last()) return;
      const chat = await curChat(rec.key), m = chat?.message; if (!last()) return; if (!m?.length || (m.at(-1)?.role === "user")) continue;
      const f = await forecast(chat, rec.key); if (!f || !last()) return;
      aheads.delete(rec.key); aheads.set(rec.key, rec.id); if (aheads.size > 30) aheads.delete(aheads.keys().next().value);
      if (show) await putAhead(rec, true); else await (say ?? notify)?.(`${AHEAD_TEXT[0]}. ${AHEAD_TEXT[1]}.`);
      return;
    }
  }
  async function putAhead(rec, v) {
    try { const d = await ensureDoc(), c = `${holderClass(rec.id)}-ahead`; if (!d) return;
      for (const ms of v ? [0, 600, 1500] : [0]) { if (ms) await sleep(ms); if (v && aheads.get(rec.key) !== rec.id) return; const el = await d.querySelector(`.${c}, .x-risu-${c}`); if (el) { await el.setInnerHTML(v ? aheadHtml() : ""); return; } } }
    catch (e) { log("캐시 예고 그리기 실패", e?.message ?? e); }
  }
  function dropAhead(key) { const id = aheads.get(key); if (!id) return; aheads.delete(key); const rec = recs.find((x) => x.id === id); if (rec && show) putAhead(rec, false); }
  async function finish(p) {
    try { if (p.head || p.outAt) tail.answered?.(p.key, p.at); } catch { /* 기준만 */ }   // 12-26 답이 나왔으면 다음 턴이 견줄 기준이 된다(토큰을 못 읽어도)
    const first = p.text != null && !prevOf(p); picked(p); before = { key: p.key, text: p.text ?? "", prev: p.text == null ? "" : prevOf(p) }; const gen = p.gen = (p.gen ?? 0) + 1;
    try { await settle(p, first); } catch (e) { log("상자 짝 다듬기 건너뜀", e?.message ?? e); } if (p.gen !== gen) return;
    // 12-13 플러그인 프로바이더로 보낸 요청은 리스 기록에 안 남는다 → 44초를 다 기다리지 않고 몇 번만 본다(Dusk 프로바이더는 응답과 함께 기록됨)
    // 12-25 유미 통계로 읽는 사람은 저장 직후(답 뒤 2초 남짓)를 촘촘히 본다 — 보조 호출이 그동안 기다리므로 늦게 보면 그만큼 늦어진다
    const byStats = !usageSeen() && pmStats() && !!tail.statsWait?.(p.key, p.at);
    for (const ms of byStats ? STATS_RETRY : tail.viaPlugin?.(p.key) && !usageSeen() && !usageHooked() ? retry.slice(0, pmStats() ? 4 : 3) : retry) {   // 12-14 사용량을 보내 주는 프로바이더면 끝까지 기다린다
      if (ms && !p.early) await sleep(ms); if (!on || p.gen !== gen) return;
      const r = p.early ?? await tail.read(p.key, p.at, p.needle, p.outAt, p.firstAt); p.early = null; if (p.gen !== gen) return; if (tail.denied?.() && !r?.hook && !pmStats()) break;
      if (!(r?.input > 0)) { await learnModel(p); continue; }
      return accept(p, r, gen);
    }
    // 신고 #69: 요청 기록에서 이 응답을 못 찾으면 ⚡ 상자가 조용히 안 떴다 → 3번 연속이면 이유를 전체 기록에 한 번 남긴다
    // 신고 #99: 못 찾은 경우는 권한 문제가 아니면 사용자가 할 일이 없어(호스트 기록 20칸이 다른 요청으로 밀림·스트리밍 응답 미기록) 화면 안내 대신 기록에만 남긴다
    // 12-06 상자를 숨기지 않는다: 못 읽은 이유를 적은 작은 상자(같은 응답에 다시 그려질 때도 보이게 기록에 남김, 비용 합계·보고서에서는 뺌)
    if (p.gen !== gen) return;   // 신고 #304: 확인 도중 답이 이어져 다시 시작됨 → 새 차례가 끝을 낸다
    // 신고 #304: 이번 실행에서 유미의 본 답변 숫자를 받은 적이 있는데 이번만 못 읽었으면 '켜 주세요'·'볼 수 없어요' 대신 '늦게 옴'
    const unreadWhy = () => { const pm = globalThis.__duskPmHook, cp = globalThis.__duskCpmHook, h = pmHeard(p.at);
      if (pm?.ok && h === "empty") return UNREAD_WHY.pmEmpty; if (pm?.ok && pmEver()) return UNREAD_WHY.late; if (pm?.ok && !usageSeen()) return UNREAD_WHY.pmOff;
      if (cp?.ok && !cp.enabled && !usageSeen()) return UNREAD_WHY.cpmOff;
      return !usageSeen() && pm?.why === "old" ? UNREAD_WHY.pmOld : !usageSeen() && pm?.why === "no-answer" ? UNREAD_WHY.pmWait : UNREAD_WHY.plugin; };
    if (on) { const rec = { id: p.id, key: p.key, at: p.at, n: p.n, unread: true, mv: version, route: tail.viaPlugin?.(p.key) ? "plugin" : "unknown", why: tail.denied?.() ? UNREAD_WHY.denied : tail.viaPlugin?.(p.key) ? unreadWhy() : UNREAD_WHY.gone, ...marks(p) };
      const pdf = tail.pdfOf?.(p.key, p.at); if (pdf) rec.pdf = { cells: pdf.cells ?? 0, pages: pdf.pages, textTok: pdf.textTok ?? 0 };
      else { const off = tail.pdfOffOf?.(p.key, p.at); if (off) rec.pdfOff = off; }
      { const s = await sentOf(p); if (p.gen !== gen) return; if (s) { rec.sent = s; if (s.res === "hidden" && rec.why === UNREAD_WHY.plugin) rec.why = UNREAD_WHY.hidden; } }
      p.done = true; p.soft = rec.route === "plugin"; recs.push(rec); if (recs.length > MAX) recs.splice(0, recs.length - MAX); save(); if (p.soft) waitLate(p); await fill(rec); }
    if (on && show) hintOnce(recs.at(-1)).catch(() => {});
    if (++noRead === 3 && !noReadSaid && !tail.denied?.()) { noReadSaid = true; log("⚡ 상자: 요청 기록에서 이 응답을 3번 연속 못 찾았어요(호스트 기록이 다른 요청으로 밀렸거나 스트리밍 응답이 기록되지 않음). 상자만 숨겨요."); }
    if (tail.denied?.() && !noReadSaid) { noReadSaid = true; try { (say ?? notify)?.("⚡ 상자: ‘요청 기록 보기’ 권한이 꺼져 있어 캐시·비용을 못 읽어요. 플러그인 권한에서 켜 주세요."); } catch { /* 안내만 */ } }
  }
  // 12-22 숫자가 확인을 마친 뒤에 오면(답을 받은 뒤 프로바이더가 하는 일이 길 때) '못 읽음'으로 굳어 버렸다 → 숫자가 도착하거나 조금 뒤에 다시 읽어 상자를 바꿔 준다
  const lates = [];
  function waitLate(p) { lates.push(p); if (lates.length > 3) lates.shift(); (async () => { for (const ms of [15e3, 45e3]) { await sleep(ms); if (!on || !lates.includes(p)) return; await tryLate(p); } })().catch(() => {}); }
  async function tryLate(p) {
    if (!on || p.lateBusy || !lates.includes(p)) return; p.lateBusy = true;
    try {
      const r = await tail.read(p.key, p.at, p.needle, p.outAt, p.firstAt); if (!on || !(r?.input > 0) || !lates.includes(p)) return;
      const i = recs.findIndex((x) => x.id === p.id); if (r.from === "stats" && i >= 0 && !recs[i].unread) return;   // 이미 통계로 채운 상자는 유미가 직접 알려 준 숫자로만 바꾼다
      lates.splice(lates.indexOf(p), 1); if (i >= 0) recs.splice(i, 1);
      p.gen = (p.gen ?? 0) + 1; await accept(p, r, p.gen, i);
    } catch (e) { log("늦은 숫자 채우기 실패", e?.message ?? e); } finally { p.lateBusy = false; }
  }
  const onNews = () => { for (const p of [...lates]) setTimeout(() => tryLate(p), 50); };
  // 2.5.6 유미 쪽에서 켜거나 업데이트해야 하는 것은 상자를 펼치지 않아도 알게 한 번만(까닭마다 평생 한 번) 알린다
  async function hintOnce(rec) {
    const k = rec?.why === UNREAD_WHY.pmOff ? "off" : rec?.why === UNREAD_WHY.pmOld ? "old" : ""; if (!k) return;
    const key = `dusk.ui.pmHint.${k}`; if (await api.pluginStorage.getItem(key)) return; await api.pluginStorage.setItem(key, "1");
    await (say ?? notify)?.(k === "off" ? "유미 설정 → 훅 탭에서 ‘Dusk 캐시 상자 사용량’을 켜면 실제 토큰과 캐시가 보여요." : "유미를 최신 버전으로 업데이트하면 실제 토큰과 캐시를 볼 수 있어요.");
  }
  const alertOn = async () => { try { const v = await api.pluginStorage.getItem(ALERT_KEY); return !(v === "off" || v === false || v === "false"); } catch { return true; } };
  // 이미 그려진 응답의 빈 자리를 채운다(메인 화면 권한이 없으면 다음에 그릴 때 보인다). 리스바드는 클래스에 x-risu-를 붙인다
  async function fill(rec) {
    // 12-06 화면이 아직 빈 자리를 안 그렸으면(출력 훅보다 그리기가 먼저 끝난 경우) 잠깐씩 다시 찾는다
    if (!show) return;   // 상자를 숨겼으면 기록만(전체 기록·신고 진단엔 남는다)
    try { const d = await ensureDoc(); if (!d) return; const c = holderClass(rec.id);
      for (const ms of [0, 600, 1500, 3000]) { if (ms) await sleep(ms); if (!on) return; const el = await d.querySelector(`.${c}, .x-risu-${c}`); if (el) { await el.setInnerHTML(cacheInner(rec, diffs.get(rec.id)) + aheadSlot(rec, aheads.get(rec.key) === rec.id)); await wire(rec); return; } }
      log("⚡ 상자: 응답 화면에 상자 자리가 없어 못 붙였어요(채팅을 다시 열면 보여요)"); }
    catch (e) { log("캐시 상자 채우기 실패", e?.message ?? e); }
  }
  // 12-01 복사 버튼: 메시지 HTML엔 스크립트가 없어 그려질 때마다 그 응답의 버튼에 클릭을 다시 건다(옛 연결은 뗀다)
  const wired = new Map(), wiring = new Map();
  // 12-12 신고 #165: 리스 화면을 쓸 수 있는지(못 쓰면 버튼 대신 안내). 권한 창이 떠 있어 늦으면 되는 것으로 보고, 클릭은 wire가 기다렸다 단다
  const clickable = async () => { let t; try { return await Promise.race([Promise.resolve(ensureDoc()).then((d) => !!d, () => false), new Promise((r) => { t = setTimeout(() => r(true), docWait); })]); } finally { clearTimeout(t); } };
  // 12-14 신고 #188: 화면이 늦게 바뀌면 곧 사라질 옛 버튼에 클릭을 달고 끝나, 새로 그려진 버튼이 안 눌렸다 → 단 버튼에 표시(x-dusk-w)를 남기고, 남은 차례마다 표시 없는 새 버튼이 생겼는지 다시 본다
  const MARK = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, FRESH = `:not([x-dusk-w="${MARK}"])`;
  const mark = async (el) => { try { await el.setAttribute?.("x-dusk-w", MARK); return typeof el.setAttribute === "function"; } catch { return false; } };
  async function wire(rec) {
    try {
      const d = await ensureDoc(); if (!d) return;
      // 화면 처리가 느리면(신고 #165: 응답 하나에 평균 1.1초) 한 번 찾을 때 버튼이 아직 없다 → 나올 때까지 몇 번 더. 같은 응답이 다시 그려지면 새 차례만 남긴다
      const turn = {}; wiring.set(rec.id, turn); if (wiring.size > 40) wiring.delete(wiring.keys().next().value);
      for (const ms of wireRetry) { if (ms) await sleep(ms); if (!on || wiring.get(rec.id) !== turn) return; const el = await d.querySelector(`[data-dusk-copy="${rec.id}"]${FRESH}`); if (el && !(await wireOne(d, rec, el))) return; }
    } catch (e) { log("복사 버튼 연결 실패", e?.message ?? e); }
  }
  // 돌려주는 값: 표시를 남겼는지(못 남기는 환경이면 같은 버튼에 겹쳐 달지 않게 한 번만 한다)
  async function wireOne(d, rec, el) {
      const marked = await mark(el), old = wired.get(rec.id); if (old) { try { await old.el.removeEventListener("click", old.lid); } catch { /* 이미 사라진 요소 */ } }
      const lid = await el.addEventListener("click", () => doCopy(rec));
      await wireRune(d, rec);
      wired.set(rec.id, { el, lid }); if (wired.size > 20) { const [k, v] = wired.entries().next().value; wired.delete(k); try { await v.el.removeEventListener("click", v.lid); } catch { /* 무시 */ } }
      return marked;
  }
  // 12-16 신고 #220(#188·#192 재발): 리스가 응답 칸을 나중에 다시 그리면(모바일·느린 화면·스크롤) 새 버튼엔 클릭이 없다
  //   → 버튼마다 다는 것과 별개로 화면 전체에 클릭 하나를 달고, 누른 자리에 있는 캐시 상자 버튼을 찾아 같은 동작을 한다. 같은 클릭이 두 번 돌지 않게 잠깐 막는다.
  const recent = new Map();
  const once = (k) => { const t = Date.now(); if (t - (recent.get(k) ?? 0) < 700) return false; recent.set(k, t); if (recent.size > 30) recent.delete(recent.keys().next().value); return true; };
  async function doCopy(rec) {
    if (!once("c" + rec.id)) return;
    const ok = copy ? await Promise.resolve(copy(recReport(rec, diffs.get(rec.id)))).catch(() => false) : false;
        Promise.resolve((say ?? ((t) => notify(t, { title: ok ? "복사했어요" : "복사가 막혔어요" })))(ok ? "응답 비용·캐시 내용을 복사했어요." : "복사가 막혔어요. 상세 정보를 펼쳐 맨 아래 글을 길게 눌러 복사해 주세요.")).catch(() => {});
  }
  // 12-07 '루네에게 이유 묻기': 답은 켜 둔 동안 기억해 다시 그려져도 보이게. 같은 응답은 한 번에 하나만
  const runeRes = new Map(), runeBusy = new Set(), runeWired = new Map();
  async function wireRune(d, rec) {
    const out = await d.querySelector(`[data-dusk-rune-out="${rec.id}"]`).catch?.(() => null);
    if (out && runeRes.has(rec.id)) { await out.setInnerHTML(runeOutHtml(runeRes.get(rec.id))).catch?.(() => {}); await wireFix(d, rec); }
    const b = await d.querySelector(`[data-dusk-rune="${rec.id}"]${FRESH}`); if (!b || !diagnose) return; await mark(b);
    const old = runeWired.get(rec.id); if (old) { try { await old.el.removeEventListener("click", old.lid); } catch { /* 사라짐 */ } }
    const lid = await b.addEventListener("click", () => doRune(rec));
    runeWired.set(rec.id, { el: b, lid }); if (runeWired.size > 20) { const [k, v] = runeWired.entries().next().value; runeWired.delete(k); try { await v.el.removeEventListener("click", v.lid); } catch { /* 무시 */ } }
  }
  async function doRune(rec) {
    if (!diagnose || !once("r" + rec.id)) return;
      if (runeBusy.has(rec.id)) return; runeBusy.add(rec.id);
      const slot = async (html) => { try { const o = await (await ensureDoc())?.querySelector(`[data-dusk-rune-out="${rec.id}"]`); if (o) await o.setInnerHTML(html); } catch { /* 화면 없음 */ } };
      try { await slot(runeOutHtml({ busy: true })); const res0 = await diagnose(rec, diffs.get(rec.id) ?? null), res = res0 && openDoctor ? { ...res0, fixId: rec.id } : res0; if (res) { runeRes.set(rec.id, res); if (runeRes.size > 20) runeRes.delete(runeRes.keys().next().value); await slot(runeOutHtml(res)); await wireFix(await ensureDoc(), rec); } else await slot(""); }
      catch (e) { log("루네 캐시 진단 실패", e?.message ?? e); await slot(runeOutHtml({ verdict: "unknown", title: "루네가 대답하지 못했어요", text: String(e?.message ?? e).slice(0, 200) })); }
      finally { runeBusy.delete(rec.id); }
  }
  // 12-10 '루네에게 고쳐 달라기': 이 응답의 캐시 기록(글 없이)을 붙여 루네 점검 창을 연다
  async function wireFix(d, rec) {
    if (!openDoctor) return;
    try { const b = await d.querySelector(`[data-dusk-rune-fix="${rec.id}"]${FRESH}`); if (!b) return; await mark(b);
      await b.addEventListener("click", () => doFix(rec)); } catch (e) { log("고쳐 달라기 버튼 연결 실패", e?.message ?? e); }
  }
  function doFix(rec) {
    if (!openDoctor || !once("f" + rec.id)) return;
    { const x = diffs.get(rec.id) ?? null; let ctxText = ""; try { ctxText = [cacheText(rec), ...diffLines(rec, x, { withText: false })].join("\n"); } catch { ctxText = cacheText(rec); }
        Promise.resolve(openDoctor({ focus: "cache", question: "이 응답의 캐시가 왜 이런지 보고, 고칠 수 있는 건 고쳐 주세요.", context: ctxText, title: "루네 점검 · 캐시", auto: true })).catch((e) => log("루네 점검 열기 실패", e?.message ?? e)); }
  }
  // 누른 자리(clientX·Y)에 있는 캐시 상자 버튼 찾기. 리스 이벤트엔 target이 없어 위치로 맞춘다
  const KINDS = [["data-dusk-copy", (r) => doCopy(r)], ["data-dusk-rune", (r) => doRune(r)], ["data-dusk-rune-fix", (r) => doFix(r)]];
  const at = async (list, i) => (typeof list.at === "function" ? list.at(i) : typeof list.item === "function" ? list.item(i) : list[i]);
  const lenOf = async (list) => (typeof list?.length === "function" ? list.length() : list?.length ?? 0);
  async function onDocClick(ev) {
    try {
      if (!on || !Number.isFinite(ev?.clientX) || !Number.isFinite(ev?.clientY)) return;
      const d = await ensureDoc(); if (!d) return;
      for (const [attr, act] of KINDS) {
        // 신고 #324-1: 접힌 상자 안의 단추도 펼쳤을 때의 자리를 돌려줘, 그 자리를 누르면 루네 요청이 나갔다 → 접힌 것 안에 있으면 뺀다
        let list; try { list = await d.querySelectorAll(`[${attr}]:not(details:not([open]) *)`); } catch { list = await d.querySelectorAll(`[${attr}]`); }
        const n = await lenOf(list);
        for (let i = 0; i < n; i++) {
          const el = await at(list, i), r = await el?.getBoundingClientRect?.();
          if (!r || ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) continue;
          let id = null; try { id = await el.getAttribute?.(attr); } catch { id = null; }
          let rec = id ? recs.find((x) => x.id === id) : null;
          if (!rec) for (const x of recs.slice(-30).reverse()) { const hit = await d.querySelector(`[${attr}="${x.id}"]`); const hr = await hit?.getBoundingClientRect?.(); if (hr && hr.left === r.left && hr.top === r.top) { rec = x; break; } }   // getAttribute가 없는 판
          if (rec) await act(rec);
          return;
        }
      }
    } catch (e) { log("캐시 상자 클릭 처리 실패", e?.message ?? e); }
  }
  let docWired = null;
  async function wireDoc() {
    if (docWired) return; docWired = "wiring";
    try { const d = await ensureDoc(); if (!d || !on) { docWired = null; return; } const id = await d.addEventListener("click", onDocClick); docWired = { d, id }; }
    catch (e) { docWired = null; log("화면 클릭 연결 실패", e?.message ?? e); }
  }
  async function onOutput(text) {
    try {
      const p = pending, head = headKey(text);
      // 신고 #304: 확인을 시작한 뒤에도 답이 이어지면(스트림이 2초 멈췄던 것) 사용량 훅이 걸린 경우 앞 확인을 무효로 하고 다시 2초 조용히 기다린다
      //   12-28 신고 #368: 훅 없이 통계로 읽는 유미도 같다. 이미 임시 값이나 '못 읽음'을 적은 뒤여도, 같은 답이 더 길어졌으면 그 기록을 물리고 다시 읽는다
      if (p?.started && (!p.done || (p.soft && head.startsWith(p.head0 ?? "\0") && text.trimEnd().length > (p.text ?? "").trimEnd().length)) && (usageHooked() || pmStats()) && head.length >= 4 && text !== p.text) {
        if (p.done) { const i = recs.findIndex((x) => x.id === p.id); if (i >= 0) { recs.splice(i, 1); save(); } if (lates.includes(p)) lates.splice(lates.indexOf(p), 1); p.done = p.soft = false; tail.statsUndo?.(p.key, p.at); }
        p.gen = (p.gen ?? 0) + 1; p.started = false; p.early = null; }
      if (!p || p.started || head.length < 4) return text;
      p.head = p.head0 = head; p.tail = tailKey(text); p.mid = midKey(text); p.text = text;   // 생각을 뺀 열쇠는 상자를 찾을 때·답이 끝났을 때(picked) 다시 뽑는다
      p.outAt = Date.now();
      // 12-06 응답이 끝나 기록에 막 남았을 때 한 번 미리 읽어 둔다(보조 호출이 이어 나가 최근 20개 밖으로 밀리기 전에)
      // 신고 #323-12: 답이 나오는 내내 0.5초마다 요청 기록(본문까지 통째)을 읽었다 → 글이 잠깐 멎었을 때만, 앞의 읽기가 끝난 뒤 3초에 한 번까지. 사용량을 직접 알려 주는 프로바이더면 읽지 않는다
      p.firstAt ??= p.outAt; clearTimeout(peekT); clearTimeout(nearT); if (!usageSeen() && pmStats()) nearT = setTimeout(() => { if (on && !p.done) tail.statsNear?.(p.at); }, 250);
      if (!p.early && !p.peeking && !(p.outAt - (p.peeked ?? 0) < 3000) && !(usageHooked() && tail.viaPlugin?.(p.key))) peekT = setTimeout(() => { if (!on || p.started || p.done) return; p.peeked = Date.now(); p.peeking = true;
        Promise.resolve(tail.read(p.key, p.at, p.needle)).then((r) => { if (r?.input > 0 && !p.started) p.early = r; }).catch(() => {}).finally(() => { p.peeking = false; }); }, Math.min(400, quietMs / 4));
      clearTimeout(timer); timer = setTimeout(() => { p.started = true; finish(p).catch((e) => log("캐시 확인 실패", e?.message ?? e)); }, quietMs);
    } catch { /* 표시만 실패 */ }
    return text;
  }
  async function onDisplay(text) {
    try {
      if (!show || typeof text !== "string" || text.includes('x-dusk="cache"')) return text;
      const got = findBox(text), rec = got === pending ? null : got; if (rec) { setTimeout(() => { if (on) { wire(rec); wireDoc(); } }, 400); return boxes.place(text, holderHtml(rec.id, rec, diffs.get(rec.id), { noClick: !(await clickable()), ahead: aheads.get(rec.key) === rec.id })); }
      if (!got) return text;
      const html = holderHtml(pending.id);   // 화면 권한이 없으면 나중에 못 채운다 → 빈칸 대신 언제 보이는지 적는다
      return boxes.place(text, (await clickable()) ? html : html.replace("></div>", `><div style="margin-top:8px;font-size:12px;opacity:.6">⚡ 캐시 정보는 채팅을 다시 열면 보여요(Dusk가 리스 화면에 접근할 수 없어서 지금은 못 채워요)</div></div>`));
    } catch { return text; }
  }
  // 12-25 훅을 꺼 둔 유미: 유미는 답이 끝나고 2초 뒤 하루 합계를 저장하는데, 그 사이 Dusk 기억 분석이 같은 유미로 짧게 끝나면 둘이 한 줄로 합쳐져 본 답의 숫자를 못 가려 상자가 사라졌다
  //   → 답 뒤에 시작하는 보조 호출은 이 턴의 숫자를 읽을 때까지(길어도 HOLD_MS) 잠깐 기다린다. 훅으로 숫자가 오거나 유미 통계가 없는 사람은 기다리지 않는다
  const HOLD_MS = 6500;
  const holding = () => { const p = pending; return on && p?.outAt && !p.done && !usageSeen() && pmStats() && !!tail.statsWait?.(p.key, p.at) && Date.now() - p.outAt < HOLD_MS; };
  async function hold(signal) { const t0 = Date.now(); while (!signal?.aborted && Date.now() - t0 < HOLD_MS && holding()) await new Promise((r) => setTimeout(r, 100)); }
  async function start() {
    on = true; globalThis.__duskStatsHold = hold;
    try { const raw = await api.pluginStorage.getItem(CACHE_LOG_KEY), v = typeof raw === "string" ? JSON.parse(raw) : raw; if (Array.isArray(v?.recs)) recs = [...v.recs, ...recs]; } catch { /* 처음 */ }
    try { tail.setFit?.((await api.pluginStorage.getItem(FIT_KEY)) !== "off"); } catch { /* 켜진 채로 */ }
    try { show = (await api.pluginStorage.getItem(BOX_KEY)) !== "off"; } catch { /* 보이는 채로 */ }
    try { aheadOn = (await api.pluginStorage.getItem(AHEAD_KEY)) !== "off"; } catch { /* 켜진 채로 */ }
    await fx.load();
    tail.setOnSent(sent); (globalThis.__duskUsageNews ??= new Set()).add(onNews);
    onOutput.duskTag = onDisplay.duskTag = "cacheview";
    await api.addRisuScriptHandler("output", onOutput); await api.addRisuScriptHandler("display", onDisplay);   // 코어의 로어북·주사위보다 늦게 달려 그 아래에 붙는다
  }
  async function stop() {
    on = false; if (globalThis.__duskStatsHold === hold) globalThis.__duskStatsHold = null; lates.length = 0; globalThis.__duskUsageNews?.delete(onNews); clearTimeout(timer); clearTimeout(peekT); clearTimeout(nearT); if (docWired?.d) { try { await docWired.d.removeEventListener("click", docWired.id); } catch { /* 이미 없음 */ } } docWired = null; for (const t of waits) clearTimeout(t); waits.clear(); tail.setOnSent(null); pending = null; clearTimeout(saving); await saveNow?.();   // 12-13 미뤄 둔 기록을 먼저 저장(다음 표시가 옛 목록을 읽지 않게)
    for (const [k, f] of [["output", onOutput], ["display", onDisplay]]) { try { await api.removeRisuScriptHandler?.(k, f); } catch { /* 이미 없음 */ } }
  }
  // 12-10 신고 진단: '여전히 캐시가 안 된다'는 신고에 깨진 자리가 없어 원인을 못 찾았다 → 최근 캐시 기록의 구조만(대화·프롬프트 글은 빼고) 본체 신고 진단에 싣는다
  globalThis.__duskCacheStats = (after = 0, moreFrom = null) => cacheStats(recs.filter((r) => r.at > after), moreFrom);   // 12-12 동의한 사람의 캐시 통계(본체 data/hub.js가 하루 한 번)
  globalThis.__duskCacheShapes = (after = 0) => shapeRows(recs.filter((r) => r.at > after));   // 12-13 모양까지 보내기로 동의한 사람만
  globalThis.__duskCacheCauses = (after = 0) => causeRows(recs.filter((r) => r.at > after));   // 12-13 깨진 원인까지 보내기로 동의한 사람만
  // 12-25 확정 근거(proof)와 프로바이더 경로 기록(hook)은 새로 동의한 사람만: 본체가 { proof: true }로 청할 때만 준다(예전 본체는 청하지 않으므로 그대로 빠진다)
  globalThis.__duskCacheBreaks = (after = 0, opt = null) => breaks.filter((b) => b.at > after && (opt?.proof || !b.hook)).map(({ proof, hook, ...b }) => (opt?.proof && proof ? { ...b, proof } : b)); globalThis.__duskCacheBreaks.proof = 1;   // 12-14 깨진 순간의 정보에 동의한 사람만(본체 data/hub.js)
  globalThis.__duskCacheDiag = () => { let tr = []; try { tr = globalThis.__duskTrimDiag?.() ?? []; } catch { tr = []; }
    return recs.slice(-6).map((r) => { const o = cacheDiagOf(r, diffs.get(r.id)), t = trimFor(tr, r.at); return o && t ? { ...o, tr: t } : o; }); };   // 12-12 그 턴 옛 대화 자르기 상태(장기기억 주입기)
  return { start, stop, sent, onOutput, onDisplay, list: () => recs.filter((r) => !r.unread), detail: (id) => diffs.get(id) ?? null, fitOn: () => tail.fitOn?.() !== false,
    async setFit(v) { tail.setFit?.(v); await api.pluginStorage.setItem(FIT_KEY, v ? "on" : "off"); },
    fxOn: () => fx.on(), setFx: (v) => fx.set(v), fxTest: (pct) => fx.test(pct),   // 12-16 캐시 적중 이펙트
    aheadOf: (key) => aheads.has(key), aheadOn: () => aheadOn && !!forecast, async setAhead(v) { aheadOn = !!v; await api.pluginStorage.setItem(AHEAD_KEY, aheadOn ? "on" : "off"); if (!aheadOn) for (const k of [...aheads.keys()]) dropAhead(k); },   // 신고 #350 다음 턴 예고
    boxOn: () => show, async setBox(v) { show = !!v; await api.pluginStorage.setItem(BOX_KEY, show ? "on" : "off"); },
    report: (withText = false, max = 12) => reportText(recs.filter((r) => !r.unread).slice(-max).map((r) => [r, diffs.get(r.id) ?? null]), { withText, fit: tail.fitOn?.() !== false }), denied: () => tail.denied?.() === true, needed: () => typeof api.bardWiki?.getDocuments === "function" };
}

// 캐시 기록 한 줄 → 신고용 요약(글 없음). 깨진 줄은 종류만: Dusk 글·위키·태그·system: 접두·일반 글, 숫자만 바뀌었는지
const lineKind = (t) => { t = String(t ?? "").replace(/^…/, ""); return /^\s*\[System · Dusk/.test(t) ? "dusk-tail" : /^\s*\[Dusk/.test(t) ? "dusk" : /RISUPOT_/.test(t) ? "wiki" : /^\s*<\/?[A-Za-z][\w:.-]*/.test(t) ? "tag" : /^\s*system\s*:/i.test(t) ? "system:" : /^\s*$/.test(t) ? "empty" : "text"; };
// 12-12 캐시 기록(보낸 때) 바로 앞 15초 안의 자르기 기록 → 진단용 숫자만
export function trimFor(list, at) {
  if (!Array.isArray(list) || !Number.isFinite(at)) return null;
  let best = null; for (const t of list) { if (!t || !Number.isFinite(t.at)) continue; const d = at - t.at; if (d >= -2000 && d <= 15000 && (!best || Math.abs(d) < Math.abs(at - best.at))) best = t; }
  if (!best) return null; const { at: _a, ...rest } = best; return rest;
}
export function cacheDiagOf(r, d) {
  if (!r) return null;
  const pct = r.input > 0 ? Math.round((r.cached / r.input) * 100) : null, b = d?.brk, l = b?.line;
  return { at: r.at, n: r.n, model: String(r.model ?? "").slice(0, 60), input: r.input, cached: r.cached, pct, gap: r.gap, trim: !!r.trim, moved: !!r.moved, off: !!r.off, unread: !!r.unread, ...(r.why ? { why: String(r.why).slice(0, 80) } : {}), ...(r.cause ? { cause: causeKey(r.cause) } : {}),
    ...(r.append ? { append: { on: !!r.append.on, reset: !!r.append.reset, why: String(r.append.why ?? "").slice(0, 60), blocks: r.append.blocks ?? 0, ...(r.append.postStuck ? { postStuck: r.append.postStuck } : {}), ...(r.append.packed ? { packed: r.append.packed } : {}), ...(r.append.af ? { af: String(r.append.af).slice(0, 12) } : {}), ...(r.append.roleBack ? { roleBack: r.append.roleBack } : {}), ...(r.append.guard ? { guard: r.append.guard } : {}), ...(r.append.guardDrop ? { guardDrop: r.append.guardDrop } : {}), ...(r.append.revive ? { revive: r.append.revive } : {}), ...(r.append.reviveDrop ? { reviveDrop: r.append.reviveDrop } : {}), ...(r.append.reviveAi ? { reviveAi: r.append.reviveAi } : {}), ...(r.append.add ? { add: r.append.add } : {}), ...(Array.isArray(r.append.left) ? { left: r.append.left.slice(0, 16).map((x) => String(x).slice(0, 16)) } : {}) } } : {}),
    ...(r.pdf ? { pdf: 1 } : r.pdfOff ? { pdfOff: String(r.pdfOff).slice(0, 60) } : {}),
    ...(d?.diff ? { diff: { ratio: Math.round((d.diff.ratio ?? 0) * 100), sysSame: d.diff.sysSame, cfgSame: d.diff.cfgSame, msgs: d.diff.msgs, where: d.diff.where ?? "" } } : {}),
    ...(d?.hoist && r.input > 0 ? { hoist: { tok: Math.round((d.hoist.tokRatio ?? 0) * r.input), where: String(d.hoist.where ?? "").slice(0, 40), kind: String(d.hoist.kind ?? "").slice(0, 30) } } : {}),   // 12-12 #161: 업체가 system을 앞으로 모은다면 같은 토큰(캐시 값과 비교해 모으는지 가린다)
    ...(b ? { brk: { at: b.brk, keep: Math.round((b.keepTok ?? 0) * 100), ...(l ? { cell: l.k, swap: l.swap || "", line: l.n ?? 0, col: l.col ?? 0, kind: `${lineKind(l.prev)}→${lineKind(l.cur)}`, digitsOnly: !!(l.prev && l.cur && String(l.prev).replace(/\d+/g, "#") === String(l.cur).replace(/\d+/g, "#")) } : {}),
      cells: (b.cells ?? []).filter((c) => c.state !== "same").slice(0, 30).map((c) => `${c.k}:${c.state}${c.d ? `(${c.d > 0 ? "+" : ""}${c.d})` : ""}`), gone: (b.gone ?? []).length } } : {}),
    ...(!r.unread && r.input > 0 ? (() => { try { let [k, t] = verdict(r, d ? { ...d, ownHead: "" } : null);   /* 밖으로 나가는 보고라 글 조각은 뺀다 */ if (k === "first" && !d && r.vd && r.vd !== "first") { k = r.vd; t = "그때 판정(비교 글은 이 기기 메모리에서 이미 지워짐)"; } return { verdict: k, why: String(t ?? "").slice(0, 160) }; } catch { return {}; } })() : {}),   // 12-10 #147: 루네·신고가 같은 판정을 보게
    ...(d?.info ? { info: { host: d.info.host, provider: d.info.provider, sid: d.info.sid, status: d.info.status, tier: d.info.tier, cacheField: !!d.info.hasCacheField } } : {}) };
}
