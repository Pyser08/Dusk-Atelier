// Gemini 캐시 맞춤 런타임 (11-30): 플러그인은 모델 이름을 볼 수 없어, 호스트 요청 기록의 주소로 이 채팅이 Gemini로 가는지 안다(fetchLogs 권한, 사용자 결정).
// 요청을 막지 않는다: 확인은 최대 1.5초만 기다리고, 권한 창은 요청 길에서 기다리지 않는다. 거절·실패면 요청 그대로.
import { splitLore } from "../engine/loresplit.js";
import { unpack, repack } from "../engine/unpack.js";
import { splitLast, learnTemp, splitTemp, tempFromJSON } from "../engine/lastsplit.js";
import { shiftFront, placeFront, talkRange, frontsToJSON, frontsFromJSON } from "../engine/frontcells.js";
import { parseRequest, diffParsed, diffHoisted, layoutOf } from "../engine/reqdiff.js";
import { breakMap } from "../engine/cachebreak.js";
import { causeOf } from "../engine/breakcause.js";
import { shapeDetail, textDetail } from "../engine/breakdetail.js";
import { proofOf, logTrail, segsOf, eq3 } from "../engine/breakproof.js";
import { packedChat } from "../engine/packedchat.js";
import { createVolatile, shiftVolatile, keyedLoreKeys, headKey } from "../engine/volatile.js";
// 12-10 캐시 안 됨: 리스는 커스텀 API면 응답 모델을 'custom-gemini-…'로 적는데, 예전 판정(/(^|\/)gemini/)은 앞에 글이 붙으면 Gemini로 못 봐
// 캐시 맞춤이 꺼졌다(요청 기록 권한이 없으면 영영, 있어도 새로고침마다 처음 두 턴). 이름 어디에 있든·밑줄 구분(vertex_gemini_3_pro)도 알아본다. gemma는 뺀다
import { isGeminiName, wholePrefix, isGen4 } from "../engine/cachemodel.js";
export { isGeminiName };
import { steadyBlanks, fitGemini, tagged, readLogs, needleOf, wikiStay, withDuskSent, addLayout, msgModelOf, PROVIDER_PLUGIN_RE, dropDupDusk } from "../engine/gemtail.js";
import { keepSent, recordSent, sentFromJSON, joinTalk } from "../engine/keepsent.js";   // 12-01 태그 무관한 보낸 글 유지(태그 목록식 선택지 옮기기는 없앰)
import { createAutoFit, autoFit as runAutoFit, autoFitToJSON, autoFitFromJSON, packSaved, fillRefs, syncSent, bareCells, printOf as rawPrint, SEAL_TOK } from "../engine/autofit.js";   // 12-15 자동 맞춤(시험)
import { SNAP_MS, CAP_SHARE, cloneFit, leftOf, addSnap, snapAlive, sharedCells, toSave, worthKeeping } from "../engine/rewind.js";   // 12-26 되감기
import { goneMatcher, scrubLedger, scrubFit } from "../engine/forget.js";
import { createScript, scriptPrint, scriptToJSON, scriptFromJSON } from "../engine/scriptedit.js";
import { holdFront, holdBudget, listTok, HOLD_SHARE } from "../engine/holdfront.js";
import { packText, readPacked, canPack } from "./packstore.js";
import { tagTalk, untag } from "../engine/tagtalk.js";
import { appendLedger, staticKey, createLedger, ledgerToJSON, ledgerFromJSON, tailCut, lastSegBreak, learnPostAll } from "../engine/appendledger.js";
import { moveDrift, createDrift, driftToJSON, driftFromJSON, chatHead } from "./driftstatic.js";
// 표식(chatId) 없는 대화 말만 모아 둔다(표식 있는 말은 이미 대화로 걸러짐) — 대화 원문 첫머리
const chatHeadsOf = (chat) => { const l = Array.isArray(chat?.message) ? chat.message : []; const out = new Set(); for (const m of l) if (!(typeof m?.chatId === "string" && m.chatId)) { const h = chatHead(m?.data); if (h.length >= 8) out.add(h); } return out; };
import { BATCH, REVIVE_MOST, REVIVE_RUN, KNOWN_HIT, KNOWN_STAY, MIN_LINES, lostCount, reviveUsers, holdSent, heldToJSON, heldFromJSON, promptPrint, printHit } from "../engine/revive.js";   // 신고 #169
import { packSent, cutsFromJSON, fillSent } from "./sentcuts.js";
import { createGuard, guardSend, guardSent, guardToJSON, guardFromJSON } from "./sendguard.js";
import { dropSystem, restoreRoles } from "./rolecells.js";   // 신고 #174
import { isGem3 } from "../engine/gempdf.js";
import { printOf, comparePrints, keepOf, WARM_MS, SLACK as TAIL_OK } from "../engine/cachescore.js";
import { noteSend, noteAnswer, baseOf, signCount } from "../engine/answered.js";
import { midSystems, judgeHoist, hoistNow } from "../engine/hoist.js";
import { estimateTokens } from "../engine/tokens.js";
import { createLearn, observe, missRate, capFor, learnToJSON, learnFromJSON, backRate, countBack, coldOdds, coldNote, COLD_MOST, coldFromJSON } from "../engine/cachelearn.js";
import { mainSeen, pickUsage } from "../engine/providerusage.js";
import { createPmStats } from "./pmstats.js";
import { probeKeys, probeLogs } from "../engine/reqprobe.js";
import { createGemPdf } from "./gempdf.js";
const WAIT = 1500, FRESH = 3 * 60e3, SLACK = 1000;
// 12-06 오래 쉬면 캐시는 이미 사라졌다 → 그 턴에 이어붙이기 장부를 새로 시작한다(쌓인 지난 턴 글·로어북을 정가로 다시 보내지 않게)
// 12-10: 10분 → 60분. Gemini 자동 캐시가 언제 사라지는지 정해진 값이 없어, 10분에 새로 시작하면 캐시가 아직 살아 있을 때 대화 전체를 깼다(시뮬 36%).
// 식은 뒤에 장부를 계속 써도 손해는 쌓인 Dusk 글(새 줄만, 한도 9만 자) 한 번 값이지만, 산 캐시를 깨면 요청 전체 값이다. 바뀌는 글 되돌리기(relax)·위키 제자리도 같은 기준
export const COLD_RESET_MS = 60 * 60e3;
// 효과 없으면 원래 순서(12-01, 사용자 결정): 옮겨 보낸 턴에서 캐시가 MISS_RATIO 미만인 턴이 MISS_RUN번 이어지면 FALLBACK_TURNS턴 동안 원래 순서로 보내고 다시 시도
export const MISS_RATIO = 0.05, MISS_RUN = 3, FALLBACK_TURNS = 15;
const rawHash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${t.length}:${h >>> 0}`; };
const pdfPool = (logs) => (Array.isArray(logs) ? logs : []).filter((l) => String(l?.body ?? "").includes("conversation PDF"));
// 신고 #293: 이어붙이기로 입력은 느는데 캐시 토큰이 같은 숫자에 멈춘 채 STUCK_RUN턴 → 이 채팅은 APPEND_STUCK_TTL 동안 이어붙이기를 끈다
export const AF_BAD = 3, TRIAL = 3, STUCK_RUN = 3, APPEND_STUCK_TTL = 6 * 3600e3;
// 이슈 #33: 캐시를 약 8천 토큰 묶음으로만 늘려 주는 연결(Ollama Cloud)은 잘 이어지는 중(93~95%)에도 몇 턴씩 같은 숫자다
// → 멈춘 사이 입력이 그 묶음보다 확실히 많이(STUCK_GROW) 늘었고, 적중률도 STUCK_FINE보다 낮을 때만 멈춘 것으로 본다
export const STUCK_GROW = 12000, STUCK_FINE = 0.9;
const PDF_BLOCK_TTL = 6 * 3600e3, PDF_STRIKES = 2, PDF_REJECT = new Set([400, 413, 415, 422]);
// 12-07 리스 설정 → 지금 메인 모델(순수). 플러그인 프로바이더면 plugin, 무료 자동 고르기 등 모르면 빈 글
export function routeOf(d) {
  const ai = String(d?.aiModel ?? ""), plugin = ai === "custom" || ai.startsWith("pluginmodel:::");
  const or = String(d?.openrouterRequestModel ?? ""), model = plugin ? "" : ai === "openrouter" ? (or === "risu/free" ? "" : or) : ai === "reverse_proxy" ? String(d?.customProxyRequestModel ?? "") : ai;
  return { plugin, model };
}
// 모델 이름만으로 PDF 판정(순수): true(Gemini 3) · false(다른 모델로 확실) · null(모름 → 요청 기록으로)
export function pdfVerdict(model) {
  const m = String(model ?? "").toLowerCase(); if (!m) return null;
  if (/gemini/.test(m)) return isGem3(m);
  return /claude|gpt|(^|[\/\s:_-])o\d|deepseek|grok|llama|mistral|qwen|kimi|glm|command|sonar|anthropic|openai/.test(m) ? false : null;
}
// 12-10 위키 제자리(wikiStay)는 위키가 대화보다 앞(시스템 프롬프트 뒤)일 때만 뜻이 있다. 대화 뒤(기본 '맨 뒤'·'마지막 말 앞')면 옮겨도 어차피 끝이라 캐시 차이가 없는데,
// 제자리에 두면 system 칸으로 남아 system 글을 맨 앞으로 모으는 연결(OpenRouter 등)에서 시스템 프롬프트에 붙었다가, 위키가 바뀌는 턴에 다시 빠지며 대화 전체 캐시가 깨졌다
const WIKI_HEAD = /^\s*<!-- RISUPOT_(WIKI_REFERENCE|DIRECTOR_NOTE)_START -->/;
export function wikiBeforeChat(messages) {
  const list = Array.isArray(messages) ? messages : [];
  const w = list.findIndex((m) => m?.role === "system" && typeof m.content === "string" && WIKI_HEAD.test(m.content)); if (w < 0) return false;
  const c = list.findIndex((m) => m?.role === "user" || m?.role === "assistant");
  return c >= 0 && w < c;
}
export function createGemTail(api, { now = () => Date.now(), onSent = null, log = () => {}, pdfMaker = null, onStuck = null, onError = null, guard = true } = {}) {   // guard: 비교 시험용(끄면 보내기 직전 검사 없음)
  const failed = (e) => { try { onError?.(e); } catch { /* 알림만 실패 */ } };   // 12-13 안쪽에서 막은 오류도 알린다(캐싱 애드온이면 예비 엔진으로 돌아감)
  let closed = false;   // 12-13 물러난 엔진: 늦게 끝난 요청이 새 엔진의 저장 기록을 덮지 않게 더는 저장하지 않는다
  let handed = new Map();   // 12-13 엔진을 갈아 끼울 때 앞 엔진이 넘겨준 보내기 직전 검사 기록(메모리에만 있어 안 넘기면 한 번 깨진다)
  const chats = new Map(); let allowed = null, asking = null, busy = null, fit = true;   // fit: 비교 시험용 스위치(끄면 글을 전혀 바꾸지 않고 재기만 한다)
  // 12-01 사용자 결정: 일반 연결도 켠다(OpenRouter가 system을 앞으로 모으는 정황·토글 로어북·Gemini 4 이어붙이기·캐시 상자). 요청 기록 API만 있으면
  const usable = () => typeof api?.getFetchLogs === "function";
  // 권한은 켜진 동안 한 번만 묻는다. 리스가 답을 기억한다.
  function ask() {
    return asking ??= (async () => { try { allowed = typeof api.requestPluginPermission === "function" ? (await api.requestPluginPermission("fetchLogs")) === true : true; } catch (e) { allowed = false; log("요청 기록 권한 확인 실패", e?.message ?? e); } return allowed; })();
  }
  // 매 턴 바뀌는 글의 지문(글 없음)을 봇별로 저장해 새로고침·새 채팅에서도 처음부터 옮긴다
  const VOL = "dusk-cache-volatile", VMAX = 300; let vol = null, loading = null, saving = null, saveVol = null;
  const ready = () => loading ??= (async () => { await loadLast(); try { const raw = await api.pluginStorage?.getItem?.(VOL), v = typeof raw === "string" ? JSON.parse(raw) : raw; vol = v && typeof v === "object" ? v : {}; } catch { vol = {}; }
    try { const raw = await api.pluginStorage?.getItem?.(FIXED), v = typeof raw === "string" ? JSON.parse(raw) : raw; fixed = v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { fixed = {}; }
    try { const raw = await api.pluginStorage?.getItem?.(REVIVE), v = typeof raw === "string" ? JSON.parse(raw) : raw; prints = Array.isArray(v?.p) ? v.p.filter((x) => Array.isArray(x?.l)) : []; } catch { prints = []; } })();
  // 신고 #169(사용자 결정): 내 말을 지우거나 바꾸는 프롬프트의 지문(글 없음). 같은 프롬프트면 새 채팅·다른 봇에서도 처음부터 되살린다
  const REVIVE = "dusk-cache-revive", PMAX = 20, STAY = 3; let prints = [];
  const savePrints = () => Promise.resolve(api.pluginStorage?.setItem?.(REVIVE, JSON.stringify({ v: 1, p: prints }))).catch((e) => log("되살리기 지문 저장 실패", e?.message ?? e));
  function revive(st, list, chat, key, botTexts, cold = false) {
    const R = (st.revive ??= { on: false, run: 0, l: null, held: new Map() }); R.gone ??= new Set(); R.n = R.ai = R.drop = 0; R.began = false;
    const print = promptPrint(list, botTexts), enough = print.length >= MIN_LINES;
    if (R.on && R.l && enough && printHit(R.l, print) < KNOWN_STAY) { R.on = false; R.run = 0; R.l = null; log("프롬프트가 바뀌어 내 말 되살리기를 멈춤", key); }
    if (!R.on && enough) { const hit = prints.find((p) => printHit(p.l, print) >= KNOWN_HIT); if (hit) {
      R.on = true; R.l = hit.l;
      const bot = key.split("|")[0]; if (hit.bot !== bot) { const both = hit.l.filter((x) => print.includes(x)); if (both.length >= MIN_LINES && both.length < hit.l.length) { hit.l = R.l = both; savePrints(); } } } }   // 다른 봇에서도 맞은 줄만 남기면 봇 글이 섞인 지문이 깨끗해진다
    const turn = (Array.isArray(chat?.message) ? chat.message : []).findLast((m) => m?.role === "user")?.chatId ?? "";
    if (!R.on && turn !== R.turn) {   // 리롤은 세지 않는다
      R.run = lostCount(list, chat, R.held, st.sentMap) > 0 ? R.run + 1 : 0;
      if (R.run >= REVIVE_RUN) { R.on = R.began = true; R.l = enough ? print : null; if (enough) { prints = [...prints, { at: now(), bot: key.split("|")[0], l: print }].slice(-PMAX); savePrints(); } log("프롬프트가 지난 글을 빼거나 바꿔 되살리기 시작", key); }
    }
    R.turn = turn; if (!R.on) return list;
    if (R.gone.size) { const raw = new Set(chat.message.map((m) => m?.chatId)), inReq = new Set(list.map((c) => c?.memo)); for (const k of [...R.gone]) if (!raw.has(k) || inReq.has(k)) R.gone.delete(k); }
    const v = reviveUsers(list, chat, R.held, R.gone);
    // 12-13 매 턴 바뀌는 값(시각·턴 수 등)이 지난 내 말에 붙으면 적용한 다음 턴에 또 20개가 넘어 매 턴 적용하고 매 턴 깨졌다(시뮬 0/30).
    // → 적용한 지 BATCH턴이 안 됐으면, 요청에 온 글이 STAY턴째 그대로인 것(한 번 바뀌고 멈춘 것)이 BATCH개일 때만 적용한다
    if (turn !== R.seenTurn) { R.seenTurn = turn; R.since = Math.min(BATCH, (R.since ?? (st.afOn ? 0 : BATCH)) + 1); const now1 = new Map(list.filter((c) => c?.memo && typeof c.content === "string").map((c) => [c.memo, c.content])), old = R.seen ?? new Map();
      R.seen = new Map(v.ids.map((k) => { const t = now1.get(k) ?? null, p = old.get(k); return [k, { t, n: p && p.t === t ? p.n + 1 : 1 }]; })); }
    if (st.afOn && !R.paced) { R.paced = true; R.since = Math.min(R.since ?? 0, 1); }
    // 12-25 자동 맞춤이 켜져 있으면 보낸 모양을 그대로 지키므로 서둘러 바꿀 까닭이 없다 → 처음 알아챈 턴에도 바로 바꾸지 않고, 바꾸는 간격을 BATCH턴으로 지킨다(번호를 붙이는 정규식은 알아챈 턴에 대화 전체가 바뀌어 통째로 깨졌다)
    const ripe = R.since >= BATCH || (!st.afOn && v.ids.filter((k) => (R.seen.get(k)?.n ?? 0) >= STAY).length >= BATCH);
    // 12-26 자동 맞춤이 켜져 있으면 20개가 모였다고 바로 깨지 않는다: 바꿔서 아끼는 값(안 뺀 글을 캐시 값으로 읽는 값)은 턴당 몇십 토큰인데 바꾸는 턴엔 입력 전체를 새로 낸다
    //   → 어차피 깨지는 턴(옛 대화 자르기·예고한 새로 시작·식은 턴)에 겹치고, 그 밖에는 아낄 수 있던 값이 깨짐 값만큼 쌓였거나 REVIVE_MOST개가 모였을 때만
    let wait = false, free = cold; if (st.afOn) { const len = new Map(list.filter((c) => c?.memo && typeof c.content === "string").map((c) => [c.memo, c.content.length])), chars = list.reduce((n, m) => n + (typeof m?.content === "string" ? m.content.length : 0), 0), base = listTok(list), extra = v.ids.reduce((n, k) => n + Math.max(0, (R.held.get(k)?.s.length ?? 0) - (len.get(k) ?? 0)), 0) * (base / Math.max(1, chars));
      if (R.owedTurn !== turn) { R.owedTurn = turn; if (st.appendInfo?.reset) R.owed = 0; R.owed = (R.owed ?? 0) + 0.1 * Math.max(extra, st.piled ?? 0);   /* 토큰. 적용하는 턴엔 쌓인 로어북·기억 글도 같이 비워지므로 직전에 보낸 '더 얹힌 글' 전체(st.piled)로 센다 */ }
      const cut = (st.cutAt ?? -1) > (R.cutAt ?? Infinity); R.cutAt = st.cutAt ?? -1;   // 12-26 자른 바로 그 요청에서만. 예전엔 턴이 바뀔 때만 봐서, 다시 생성한 턴에 자르면 한 턴 늦게 적용해 또 깨지고 그 턴을 다시 생성할 때마다 또 깨졌다
      free ||= !!st.due || cut; wait = !free && R.owed < 0.9 * base && v.ids.length < REVIVE_MOST; }
    if ((v.ids.length >= BATCH && ripe && !wait) || (free && v.ids.length)) { R.since = R.owed = 0;   // 모인 글을 프롬프트 뜻대로 한 번에 적용(캐시가 이미 식은 턴이면 개수와 관계없이)
      for (const k of v.ids) { st.sentMap.delete(k); st.kept?.delete(k); } for (const k of v.lost) R.gone.add(k);
      R.drop = v.ids.length; return list;
    }
    R.n = v.n; R.ai = v.bots.length; st.kept ??= new Set(); for (const k of v.bots) st.kept.add(k); return v.messages;   // kept: 새로고침 뒤에도 되돌릴 응답 글을 저장
  }
  // 12-12 고정 지침 지문(글 없음)을 봇별로: { 봇: { 지문: 바뀐 횟수 } }. 옮긴 뒤 두 번 사라지면 뺀다(켜졌다 꺼지는 로어북). 프리셋을 바꾸면 지문이 달라 저절로 새로 배운다
  const FIXED = "dusk-cache-fixed", FMAX = 80, FBOTS = 60; let fixed = null, fixedTimer = null, saveFixed = null;
  const knownFixed = (bot) => new Set(Object.keys(fixed?.[bot] ?? {}));
  function learnFixed(st, bot) {
    const L = st.ledger, now1 = [...(L?.moved ?? [])].map(staticKey), was = JSON.stringify(fixed?.[bot] ?? {}), m = { ...(fixed?.[bot] ?? {}) };
    if (L?.gone?.length && st.goneTurn !== L.turn?.key) { st.goneTurn = L.turn?.key; for (const k of L.gone) if (k in m && ++m[k] >= 2) delete m[k]; }
    else if (!L?.gone?.length) for (const k of now1) m[k] ??= 0;
    if (JSON.stringify(m) === was) return;
    fixed ??= {}; delete fixed[bot]; fixed[bot] = Object.fromEntries(Object.entries(m).slice(-FMAX));
    const bots = Object.keys(fixed); for (const b of bots.slice(0, Math.max(0, bots.length - FBOTS))) delete fixed[b];
    if (closed) return; clearTimeout(fixedTimer); fixedTimer = setTimeout(saveFixed = () => { saveFixed = null; return Promise.resolve(api.pluginStorage?.setItem?.(FIXED, JSON.stringify(fixed))).catch((e) => log("고정 지침 지문 저장 실패", e?.message ?? e)); }, 500);
  }
  // 새로고침 대비(12-01): 이어붙이기 기록·보낸 글(필요한 것만)·Gemini 판정을 채팅별로 저장. 최근 SMAX개 채팅, 글자 수 SCAP 넘으면 오래된 채팅부터 버린다
  const SAVED = "dusk-cache-ledger", SMAX = 10, SCAP = canPack() ? 1800000 : 600000; let saved = null, savedNow = null, sChain = Promise.resolve(); const sTimers = new Map();
  const loadSaved = () => saved ??= (async () => { try { const v = await readPacked(await api.pluginStorage?.getItem?.(SAVED)); return v && typeof v === "object" && v.v === 1 && v.chats && typeof v.chats === "object" ? v.chats : {}; } catch { return {}; } })();
  async function restore(st, key, chat = null) {
    await afRestore(st, key, chat);   // 12-15 자동 맞춤 상태(저장한 채팅만)
    if (st.restored) return; st.restored = true;
    savedNow = await loadSaved(); const e = savedNow[key]; if (!e) return;
    const m = sentFromJSON(e.sent); st.sentMap ??= new Map(); for (const [k, v] of m) if (!st.sentMap.has(k)) st.sentMap.set(k, v);   // track이 먼저 기록했으면 그쪽 우선
    if (Array.isArray(e.raws) && !st.rawSig) st.rawSig = new Map(e.raws.filter((x) => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "string"));   // 12-25: 새로고침한 사이에 고친 말을 알아본다
    st.cuts = cutsFromJSON(e.cuts); st.savedSent = Number(e.at) || 0;
    st.kept = new Set([...(st.kept ?? []), ...(e.kept ?? [])]);
    if (e.script && !st.script) st.script = scriptFromJSON(e.script);
    if (e.revive && !st.revive) st.revive = { on: e.revive.on === true, run: Number(e.revive.run) || 0, l: Array.isArray(e.revive.l) ? e.revive.l : null, turn: e.revive.turn ?? "", ...(Number.isInteger(e.revive.since) ? { since: e.revive.since } : {}), held: heldFromJSON(e.revive.held, m), gone: new Set(Array.isArray(e.revive.gone) ? e.revive.gone : []) };
    if (e.guard) st.savedGuard = e.guard;
    if (Array.isArray(e.piled) && st.piled == null && e.piled.every((x) => Number.isFinite(x) && x >= 0)) [st.piled, st.sentEst, st.heldTok = 0] = e.piled;
    if (e.learn && !st.learn) st.learn = learnFromJSON(e.learn); if (e.back && !st.back) { const b = learnFromJSON(e.back); if (b.ok + b.bad > 0) st.back = { ok: b.ok, bad: b.bad }; } if (!st.rests?.length) st.rests = coldFromJSON(e.rests);
    if (e.hoist && st.hoist == null) { st.hoist = true; st.hoistAt = String(e.hoistAt ?? ""); }
    if (e.temp && !st.temp) st.temp = { id: null, text: "", marks: tempFromJSON(e.temp) };
    if (e.front && !st.front) st.front = frontsFromJSON(e.front) ?? undefined;
    if (e.drift && !st.drift) st.drift = driftFromJSON(e.drift);
    if (e.ledger && !st.ledger) { st.ledger = ledgerFromJSON(e.ledger) ?? undefined; st.savedAt = Number(e.at) || 0; }
    if (st.gemini === null && typeof e.gemini === "boolean") { st.gemini = e.gemini; st.model = e.model || st.model; if (typeof e.native === "boolean") st.native ??= e.native; if (typeof e.router === "boolean") st.router ??= e.router; }
    if (Number(e.appendStuckAt) && now() - Number(e.appendStuckAt) < APPEND_STUCK_TTL) { st.appendStuck = true; st.appendStuckAt = Number(e.appendStuckAt); if (Number.isFinite(e.appendTrial?.was)) st.appendTrial = { best: 0, n: 0, last: 0, ...e.appendTrial }; }
    else if (Number(e.appendStuckAt)) st.unstuck = true;   // 이슈 #33: 앱을 꺼 둔 사이 6시간이 지나 다시 켜진 채팅도 새로 시작한다
    if (Number(e.stuckRest) > now()) st.stuckRest = Number(e.stuckRest);
    if (e.afV === 2 && Number(e.afRest) > now()) st.afRest = Number(e.afRest);   // afV 2(12-25): 2.7.2에서 맞춤이 통째로 빠지던 턴 때문에 꺼진 채팅은 다시 켠다
    if (e.pdfBlocked && e.pdfModel === (st.model || e.model) && now() - (Number(e.pdfBlockedAt) || 0) < PDF_BLOCK_TTL) { st.pdfBlocked = true; st.pdfBlockedAt = Number(e.pdfBlockedAt); st.pdfBlockWhy = String(e.pdfBlockWhy ?? ""); }   // 12-07 막힘은 6시간만(예전엔 한 번 막히면 그 채팅은 영영 글로)
  }
  const KEEP = 20;   // 저장해 두는 채팅(SMAX)보다 넉넉히 — 오가는 채팅의 캐시 기록을 잃지 않게
  function trimChats(cur) { if (chats.size <= KEEP) return; for (const [k] of [...chats].filter(([k]) => k !== cur && !sTimers.has(k)).sort((a, b) => (a[1].sentAt ?? 0) - (b[1].sentAt ?? 0)).slice(0, chats.size - KEEP)) chats.delete(k); }
  function persist(st, key) {
    // 12-07 채팅마다 따로 예약(예전엔 하나를 같이 써서 0.8초 안에 다른 채팅이 저장하면 앞 채팅 기록이 빠졌다). 쓰기는 차례대로
    if (closed) return; clearTimeout(sTimers.get(key)?.t); const run = () => { sTimers.delete(key); sChain = sChain.then(async () => {
      try {
        // 신고 #323-13: 저장에 쓰려고 붙든 채팅을 놓지 않아, 오간 채팅이 모두 메모리에 남았다 → 저장할 모양으로 바꾼 뒤 놓고, 채팅별 상태도 최근 KEEP개만 둔다
        if (st.guardChat) { st.guardJson = guardToJSON(st.guard, st.guardChat); st.guardChat = null; } trimChats(key);
        const all = await loadSaved(); delete all[key];
        const pack = packSent(st.sentMap ?? new Map(), st.kept, st.base, { recent: st.revive?.on ? 24 : 8, plain: !!(st.revive?.on || st.revive?.run) });   // 되살리기(#169)는 글 통째가 필요하다
        all[key] = { at: now(), ...((st.afRest ?? 0) > now() ? { afRest: st.afRest, afV: 2 } : {}), gemini: st.gemini, native: st.native ?? null, router: st.router ?? null, ...(learnToJSON(st.learn) ? { learn: learnToJSON(st.learn) } : {}), ...(learnToJSON(st.back) ? { back: learnToJSON(st.back) } : {}), ...(st.rests?.length ? { rests: st.rests } : {}), ...(st.piled != null ? { piled: [st.piled, st.sentEst ?? 0, st.heldTok ?? 0] } : {}), ...(scriptToJSON(st.script) ? { script: scriptToJSON(st.script) } : {}), ...(st.hoist === true ? { hoist: 1, hoistAt: st.hoistAt ?? "" } : {}), model: st.model ?? "", ...(st.pdfBlocked ? { pdfBlocked: 1, pdfModel: st.model ?? "", pdfBlockedAt: st.pdfBlockedAt ?? now(), pdfBlockWhy: st.pdfBlockWhy ?? "" } : {}), ...(st.appendStuck ? { appendStuckAt: st.appendStuckAt ?? now(), ...(st.appendTrial ? { appendTrial: st.appendTrial } : {}) } : (st.stuckRest ?? 0) > now() ? { stuckRest: st.stuckRest } : {}), ledger: st.ledger ? ledgerToJSON(st.ledger) : null, drift: driftToJSON(st.drift), ...(st.temp?.marks.length ? { temp: st.temp.marks } : {}), ...(frontsToJSON(st.front) ? { front: frontsToJSON(st.front) } : {}), ...(st.guard ? { guard: st.guardJson ?? null } : {}), ...(st.revive?.on || st.revive?.run ? { revive: { on: st.revive.on, run: st.revive.run, l: st.revive.l, turn: st.revive.turn, since: st.revive.since ?? BATCH, held: heldToJSON(st.revive.held), gone: [...(st.revive.gone ?? [])] } } : {}), sent: pack.full, cuts: pack.cuts, raws: [...pack.full, ...pack.cuts].map(([k]) => [k, st.rawSig?.get(k)]).filter(([, h]) => h), kept: [...(st.kept ?? [])].filter((k) => st.sentMap?.has(k)) };
        let keys = Object.keys(all).sort((a, b) => (all[a].at ?? 0) - (all[b].at ?? 0)); while (keys.length > SMAX) delete all[keys.shift()];
        let text = JSON.stringify({ v: 1, chats: all });
        for (const k of keys) if (text.length > SCAP && all[k].guard) { all[k] = { ...all[k], guard: null }; text = JSON.stringify({ v: 1, chats: all }); }   // 한도를 넘으면 검사 기록부터(오래된 채팅부터) 버린다 — 이것 때문에 다른 채팅 기록이 빠지지 않게
        while (text.length > SCAP && keys.length > 1) { delete all[keys.shift()]; text = JSON.stringify({ v: 1, chats: all }); }
        // 12-13: 이 채팅 하나로도 한도를 넘으면 예전엔 저장을 통째로 건너뛰어 새로고침 뒤 옛 기록으로 이어졌다 → 보낸 글은 빼고 이어붙이기 기록만이라도 저장
        if (text.length > SCAP) { all[key] = { ...all[key], sent: pack.full.slice(-8), cuts: [], guard: null }; text = JSON.stringify({ v: 1, chats: all }); }
        // 12-26 그래도 넘치면 되살리기용 글까지 빼고라도 반드시 적는다 — 건너뛰면 며칠 전 기록이 남아 다음에 앱을 열 때 "며칠 쉬었다"고 잘못 보고 통째로 새로 시작한다(신고 #344)
        if (text.length > SCAP) { const { revive: rv, ...rest } = all[key]; all[key] = { ...rest, sent: [], ...(rv ? { revive: { ...rv, held: [] } } : {}) }; text = JSON.stringify({ v: 1, chats: all }); }
        if (text.length > SCAP) { all[key] = { ...all[key], ledger: null }; text = JSON.stringify({ v: 1, chats: all }); log("이어붙이기 기록이 너무 커서 이번 것은 시각만 저장", key); }
        await api.pluginStorage?.setItem?.(SAVED, await packText(text));
      } catch (e) { log("이어붙이기 기록 저장 실패", e?.message ?? e); }
    }); }; sTimers.set(key, { t: setTimeout(run, 800), run });
  }
  // 12-09 캐시 불안정: 캐시 맞춤은 요청 기록으로 Gemini를 확인해야만 켜졌다 → 유미·컵케이크 같은 플러그인 프로바이더는 기록에 안 남아 영영 원래 순서,
  // 새 채팅·새로고침 직후 확인 전 턴도 원래 순서라 그 경계마다 캐시가 깨졌다. 리스가 응답 메시지에 적는 모델 이름으로 바로 판정한다(요청 기록 판정이 오면 그쪽이 덮음).
  function fromMsg(st, chat) {
    const gm = msgModelOf(chat);
    // 12-13 옛 방식 플러그인은 모델 이름이 'custom'뿐이라 플러그인인 줄 몰라, ⚡ 상자가 46초를 기다린 뒤 '기록이 밀려났다'고 틀리게 알렸다.
    // 모델을 모르니 캐시 맞춤 판정은 그대로 두고 상자의 기다림·이유에만 쓴다. 기록이 실제로 읽히는 채팅(readSig)은 플러그인으로 치지 않는다
    if (gm) { const x = gm.plugin && !gm.model; if (x && !st.nameless) st.readSig = null; st.nameless = x; }
    if (!gm?.model) return;
    st.msgRaw = gm.raw;
    if (gm.plugin) st.viaPlugin = true;
    else if (st.viaPlugin) { st.viaPlugin = false; st.logModel = null; st.native = st.router = null; st.fromMsg = true; }   // 12-13 신고 #179: 플러그인 모델을 쓰다 리스 기본 모델로 바꿔도 표시가 안 풀렸다
    if (st.gemini !== null && !st.viaPlugin && !st.fromMsg) return;   // 리스 직결은 요청 기록 판정이 우선
    st.gemini = isGeminiName(gm.model); st.model = gm.model; st.fromMsg = true;   // 프로바이더 안에서 모델을 바꿔도 따라간다
    if (gm.plugin) { st.native = false; st.router = false; }
  }

  // 12-09 이어붙이기(사용자 결정): Gemini 4 + Gemini 3. PDF 모드로 보낼 Gemini 3 턴은 뺀다(지난 턴 메모가 PDF에 들어가 쪽 수·값이 늘지 않게)
  // 12-12 신고 #161: 플러그인 프로바이더(컵케이크 등)는 응답에 사용자가 지은 이름('🧁 [GPT] 메인')만 남아 Gemini 4인지 못 읽었다 → 캐시 맞춤은 돌고
  // 이어붙이기는 꺼진 채(38% 고정)였다. 기억 표식이 든 메인 요청 기록에 Gemini 모델이 보이면 그 이름으로 판정한다(이름에 gemini가 있으면 이름 우선)
  const logModelOf = (st, r) => { if (!r?.marked || !r.model) return; st.logModel = isGeminiName(r.model) || wholePrefix(r.model) ? String(r.model) : null; };   // 12-23 처음 보는 이름도(다른 회사 계열만 뺀다)
  const modelOf = (st) => (st.viaPlugin && !isGeminiName(st.model) && st.logModel ? st.logModel : st.model);
  // 12-12 사용자 결정(#147 연장): 이어붙이기도 모델 이름과 관계없이 토글만 따른다(#161: 프로바이더 이름에서 Gemini 4를 못 읽어 캐시 맞춤은 켜졌는데 이어붙이기만 꺼졌다).
  // 빼는 경우는 Gemini 3 PDF가 실제로 붙을 때뿐(PDF 묶음과 겹침)
  // 신고 #293: 캐시가 같은 곳에 멈춘 채팅은 6시간 이어붙이기를 끈다(쌓은 글만큼 입력만 늘고 캐시는 안 늘어 비용이 커졌다)
  const stuckNow = (st) => { if (st.appendStuck && now() - (st.appendStuckAt ?? 0) >= APPEND_STUCK_TTL) { st.appendStuck = false; st.appendTrial = null; freshFit(st); } return !!st.appendStuck; };
  // 이슈 #33: 이어붙이기를 끄거나 다시 켜면 요청 모양이 통째로 바뀐다. 자동 맞춤이 옛 모양을 붙든 채 새 모양을 얹어 같은 지침·로어북이 두세 벌로 쌓였다(13만 → 21만 토큰)
  // → 켜고 끄는 턴에는 쌓아 둔 글을 모두 비우고 새로 시작한다(그 턴은 어차피 캐시가 깨진다)
  function freshFit(st, key = st.key) { st.ledger = undefined; st.af = null; st.snaps = []; if (key) afSave(key, null); }
  const appendModel = (st, noPdf) => !stuckNow(st) && (noPdf || !isGem3(modelOf(st)));
  // 지난 턴 로어북 칸 다시 넣기: 직전 요청 전체가 이어져야 하는 모델에만 필요(앞부분만 같으면 걸리는 옛 모델은 입력만 는다) — 모르는 이름은 필요하다고 본다(engine/cachemodel.js)
  // 12-26 Gemini 3도 넣는다(engine/cachemodel.js). 단 PDF로 보낼 Gemini 3 턴은 예전 그대로 — 지난 글이 PDF에 들어가 쪽 수·값이 늘지 않게
  const cellsFor = (st) => wholePrefix(modelOf(st)) && !(st.pdfTurn && isGem3(modelOf(st)));
  // 12-13 대화를 한 칸으로 합쳐 보내는 프리셋: 처리하는 동안만 말 단위로 나눠 본다(보낼 때 원래대로 합친다)
  function shape(st, list, key, lore, append = true, noPdf = true, liftPost = false, chat = null, ...rest) {
    const u = fit && append && appendModel(st, noPdf) && cellsFor(st) ? unpack(list, chat) : null; if (!u?.n) return shapeCells(st, list, key, lore, append, noPdf, liftPost, chat, ...rest);
    const run = shapeCells(st, u.messages, key, lore, append, noPdf, liftPost, chat, ...rest); return () => { const out = run(); if (st.appendInfo) st.appendInfo.packed = 0; return out; };   // 12-25 다시 합치기는 자동 맞춤까지 끝난 뒤(afStep) — 먼저 합치면 새 답변이 '바뀐 지침'으로 섞였다
  }
  function shapeCells(st, list, key, lore, append = true, noPdf = true, liftPost = false, chat = null, fixedFront = true, cellDiff = false, botTexts = []) {
    if (st.unstuck) { st.unstuck = false; freshFit(st, key); }
    const last = st.lastAt || st.savedAt || 0, cold = coldOf(st, last, chat);
    const bot = String(key).split("|")[0];
    st.once = fixedFront; if (fit && st.afOn) list = tagTalk(list, chat).messages;   // 12-25 표식이 지워진 대화
    st.roleBack = 0; let undo = null; if (fit) { const r = restoreRoles(list, chat); list = r.messages; if (append && appendModel(st, noPdf)) st.roleBack = r.n; else undo = r; }   // 신고 #174: 리스가 system으로 바꿔 보낸 지난 대화를 원래 말로. #323-1: 이어붙이기를 안 쓰면 처리하는 동안만(지난 말에 지침 꼬리표가 붙지 않게)
    st.held = null; st.released = null; if (fit && append && st.afOn && !cold && appendModel(st, noPdf) && cellsFor(st)) { const h = holdOf(st, list, chat); if (h.n || h.over) st.held = { n: h.n, tok: h.tok || h.over }; if (h.over) st.released = new Set(h.ids); list = h.messages; }   // 12-25 리스가 밀어낸 앞 대화 붙들기
    if (fit && append && appendModel(st, noPdf) && cellsFor(st)) { learnTemp(chat, st.temp ??= { id: null, text: "", marks: [] }); const t = splitTemp(list, st.temp); list = t.n ? t.messages : splitLast(list, chat).messages; }   // 12-13 내 마지막 말에만 붙는 큰 지침(Gemini 4처럼 직전 요청 전체가 이어져야 하는 모델만)
    if (fit) list = splitLore(list, lore);   // 12-13 동적 로어북: 리스가 프리셋·설명과 한 칸으로 합친 키워드 로어북을 따로 꺼내야 아래에서 알아보고 옮긴다
    st.vol ??= createVolatile(); st.vol.seed(vol?.[bot]); st.sentMap ??= new Map();
    let frontBack = [];   // 12-13 앞 글 속 바뀌는 문단(시각·호감도·Lua 명부 등)과 하이파 요약
    if (fit) { const lk = new Set(keyedLoreKeys(list, lore)), [from, end] = talkRange(list), r = shiftFront(list, st.front ??= {}, { from, last: end, cold, skip: (m) => lk.has(headKey(m.content)) || st.vol.has(headKey(m.content)) }); list = r.messages; frontBack = r.back; }
    const added = st.vol.step(list, keyedLoreKeys(list, lore)), relaxed = cold ? st.vol.relax() : [];   // 12-09 오래 안 바뀐 큰 글(토글로 한 번 바뀐 프리셋)은 캐시가 식은 턴에 제자리로
    if (relaxed.length) { vol ??= {}; vol[bot] = (vol[bot] ?? []).filter((k) => !relaxed.includes(k)); log(`바뀌는 글에서 뺌 ${relaxed.length}개(오래 안 바뀐 큰 글 — 다음부터 제자리)`); }
    if (added.length || relaxed.length) { vol ??= {}; vol[bot] = [...new Set([...(vol[bot] ?? []).filter((k) => !relaxed.includes(k)), ...st.vol.keys()])].slice(-VMAX); clearTimeout(saving); if (!closed) saving = setTimeout(saveVol = () => { saveVol = null; return Promise.resolve(api.pluginStorage?.setItem?.(VOL, JSON.stringify(vol))).catch((e) => log("바뀌는 글 저장 실패", e?.message ?? e)); }, 500); }
    st.newVol = added.length;
    // 보낸 글 유지(12-01): 봇 정규식이 지난 응답에서 블록을 지우기만 했으면 지난번 보낸 글 그대로. 기록은 apply·track이 보낸 요청으로 남긴다
    // 12-10: 사용자가 이미 보낸 응답을 직접 고치면(문장 지움 등) '지우기만 한 모양'이라 지난번 글로 되돌려, 지운 문장이 계속 모델에 갔다.
    // 봇 정규식은 보낼 때만 글을 바꾸고 채팅 원문은 그대로다 → 원문이 바뀐 메시지는 되돌리지 않고 기록에서도 뺀다
    { const raw = (st.rawSig ??= new Map()), seen = new Set();
      for (const cm of Array.isArray(chat?.message) ? chat.message : []) { const id = cm?.chatId; if (typeof id !== "string" || !id) continue; seen.add(id); const h = rawHash(String(cm.data ?? ""));
        if (raw.has(id) && raw.get(id) !== h) { st.sentMap.delete(id); st.kept?.delete(id); st.cuts?.delete(id); } raw.set(id, h); }
      if (raw.size > 2000) for (const id of [...raw.keys()]) if (!seen.has(id)) raw.delete(id); }
    if (fit && append && appendModel(st, noPdf)) list = revive(st, list, chat, String(key), botTexts, cold);   // 신고 #169: 이어붙이기를 쓸 때만
    const run = () => { fillSent(list, st.cuts, st.sentMap); const k = keepSent(list, st.sentMap); { const ks = new Set(k.keys ?? []); st.base = new Map(list.filter((m) => ks.has(m?.memo)).map((m) => [m.memo, m.content])); } st.kept ??= new Set(); for (const m of k.keys ?? []) st.kept.add(m); st.liftWhy = k.kept ? `보낸 글 유지 ${k.kept}개` : "";
      st.wiki ??= { sig: "", run: 0 }; st.wikiKept = append && appendModel(st, noPdf) ? false : wikiStay(k.messages, st.wiki, cold || !last) && wikiBeforeChat(k.messages);   // 12-10: 대화 뒤 위키는 제자리에 둬도 얻는 게 없고, system 글을 맨 앞으로 모으는 연결에선 시스템 프롬프트에 붙었다 떨어지며 통째로 깼다   // 12-06 Gemini 4 이어붙이기: 옮긴 글은 이미 앞 블럭과 겹치는 줄이 빠져 공짜 — 제자리로 되돌리면 그 턴 캐시만 깨진다
      const sv = shiftVolatile(moveDrift(k.messages, st.drift ??= createDrift(), { chatHeads: chatHeadsOf(chat) }), st.vol), r = { messages: fitGemini(placeFront(sv, frontBack, talkRange(sv)[1], (t) => tagged("sys", t)), { keepWiki: st.wikiKept }) };   // 12-11 깊이 고정 블록이 밀리는 자리
      // Gemini 4: Dusk 글을 그 턴 자리에 얼려 이어붙이기(engine/appendledger.js). 기록은 채팅별 pluginStorage(dusk-cache-ledger)에 저장해 새로고침 뒤에도 이어짐
      // 12-10: 새로 시작해도 대화 앞으로 옮긴 지침 기록은 이어받는다(버리면 끝으로 돌아갔다가 3턴 뒤 다시 옮겨지며 한 번 더 깨짐)
      if (append && appendModel(st, noPdf)) { const coldReset = (cold || !!st.revive?.drop) && st.ledger?.order?.length > 0; if (coldReset || !st.ledger) { const o = st.ledger; st.ledger = createLedger(); if (o) Object.assign(st.ledger, { postAll: o.postAll, boxes: o.boxes, boxOn: o.boxOn, statics: o.statics, runs: o.runs, moved: o.moved, demote: o.demote, after: o.after }); } st.savedAt = 0; st.ledger.known = knownFixed(bot); const due = !!st.due; st.due = false; const a = appendLedger(r.messages, st.ledger, { due, liftNow: st.afOn && liftPost && editedAfterReset(st, chat), ...(st.afOn && !coldReset && !due ? { rewind: backable(st, chat), sure: backStat(st).sure } : {}), capOf: capOf(st, chat, list), ...(!coldReset && last && now() - last > COLD_RESET_MS ? { rest: { p: oddsOf(st, now() - last), min: Math.round((now() - last) / 60e3) } } : {}), extra: st.afOn ? st.af?.chars ?? 0 : 0, cells: cellsFor(st), liftPost, fixedFront, cellDiff, ...(st.afOn ? { staticRun: 2 } : {}) }); if (fixedFront) learnFixed(st, bot); if (a.reset) st.coldTry = null; st.appendInfo = { on: true, reset: a.reset || coldReset, why: coldReset ? (cold ? `${Math.round((now() - last) / 60e3)}분 쉬어 캐시가 사라졌을 때라 새로 시작` : `모아 둔 지난 글 ${st.revive.drop}개를 프롬프트 뜻대로 바꾸는 턴이라, 쌓인 글도 함께 비움`) : a.why ?? "", blocks: st.ledger.order.length, ...(a.add ? { add: a.add } : {}), diff: st.ledger.diffed || 0, packed: packedChat(list, chat), lift: st.liftWhy, ...(st.roleBack ? { roleBack: st.roleBack } : {}), ...(st.revive?.n || st.revive?.ai ? { revive: st.revive.n, reviveAi: st.revive.ai, ...(st.revive.began ? { reviveNew: 1 } : {}) } : {}), ...(st.revive?.drop ? { reviveDrop: st.revive.drop } : {}), ...(a.postStuck ? { postStuck: a.postStuck } : {}), ...(a.left?.length ? { left: a.left } : {}) };
        { const t = st.ledger.order.at(-1) ?? ""; if (st.appendInfo.reset) st.resetOf = { t, why: st.appendInfo.why }; else if (st.resetOf?.t === t && !st.appendInfo.why) st.appendInfo.why = st.resetOf.why; else if (st.resetOf?.t !== t) st.resetOf = null; }   // 12-26 첫 시도가 실패해 같은 턴을 다시 보내면 새로 시작한 까닭이 빈칸이었다(허브 4803)
        if (a.postStuck && !st.postWarned) { st.postWarned = true; onStuck?.(key, a.postStuck); }
        if (!guard) return a.messages;
        const v = guardSend(a.messages, chat, st.guard ??= handed.get(key) ?? guardFromJSON(st.savedGuard, chat) ?? createGuard(), { pass: cold || !!st.revive?.drop, batch: st.afOn ? Infinity : undefined }); if (v.n) st.appendInfo.guard = v.n; if (v.drop) st.appendInfo.guardDrop = v.drop; return v.messages; }
      st.guard = null;
      st.appendInfo = { on: false, lift: st.liftWhy, why: !append ? "설정 꺼짐" : stuckNow(st) ? "캐시가 같은 곳에 멈춰 이 채팅은 6시간 동안 끔(신고 #293)" : !appendModel(st, noPdf) ? `모델 ${String(modelOf(st) ?? "?").slice(0, 40)}${st.viaPlugin ? "(플러그인)" : ""}${noPdf ? "" : "·PDF"}` : "" }; return r.messages; };   // 12-12 #161: 캐시 맞춤은 켰는데 이어붙이기가 꺼진 이유(설정·모델 판정)
    return undo?.back ? () => dropSystem(run(), undo) : run;
  }
  // 12-26 새로 시작한 턴(st.resetOf)의 마지막 내 말을 고쳐 다시 보냈나. 한 번 그랬으면 그 턴을 다시 보내는 동안 계속 같은 모양으로 보낸다(engine/appendledger.js liftNow)
  function editedAfterReset(st, chat) {
    const m = (Array.isArray(chat?.message) ? chat.message : []).findLast((x) => x?.role === "user" && !x.disabled), t = m?.chatId ? `u:${m.chatId}` : ""; if (!t) return false; if (st.liftTurn === t) return true;
    const p = st.resetOf?.t === t ? st.af?.prev?.findLast((x) => x.memo === m.chatId) : null; if (!p || p.raw == null || p.raw === rawPrint(String(m.data ?? ""))) return false;
    st.liftTurn = t; return true;
  }
  // 리스가 자른 앞 대화를 얼마나 붙들지(토큰): 리스 최대 컨텍스트의 HOLD_SHARE. 캐시가 실제로 되는 연결(이 기기에서 잰 값)이거나 Gemini일 때만 — 창이 꽉 찬 다른 모델에 더 보내면 거절당한다
  function holdRoom(st, chat, list, wide = false) {
    const max = Number((Array.isArray(chat?.message) ? chat.message : []).findLast((m) => Number(m?.generationInfo?.maxContext) > 0)?.generationInfo?.maxContext) || 0; if (!(max > 0) || (max >= 1e6 && !wide)) return 0;   // wide: 리스 창을 아주 크게 둔 채팅에서 프리셋·정규식이 뺀 말
    const most = holdBudget(list, Math.min(max, 1e6)); if (isGeminiName(modelOf(st) ?? "") || (st.learn?.ok ?? 0) > 0) return most;
    return Math.max(0, Math.min(most, Math.min(max, 1e6) * (wide ? 1 : 0.9) - listTok(list) - (wide ? 0 : st.piled ?? 0)));   // 이름을 모르는 모델: 최대 컨텍스트에 남은 자리만큼만(넘겨서 거절당하지 않게). 12-26: 최근 몇 개만 보내는 프리셋이면 자리가 넉넉한데도 안 붙들어 자주 깨졌다(시뮬 win24plug)
  }
  // 옛 대화 자르기가 물어본다: 리스가 앞 대화를 더 밀어도 이만큼(토큰)은 붙들어 줄 수 있다. 앱을 다시 켠 첫 턴이면 저장해 둔 기록으로 본다
  async function holdable(key, chat, list) {
    if (!fit) return 0; const st = chats.get(key), t = st ?? {}; if (!st) fromMsg(t, chat);
    if (t.lastAt && now() - t.lastAt > COLD_RESET_MS && !coldGo(t, t.lastAt, chat)) return 0;
    const prev = st?.af?.prev ?? (st?.afRestored ? null : autoFitFromJSON((await afLoad())[key], chatText(chat))?.prev); if (!prev) return 0;
    const ok = afPlug(t, !!msgModelOf(chat)?.plugin) && (!hoistHost(t) || canHoist(t)) && cellsFor(t) && appendModel(t, true), room = ok ? holdRoom(t, chat, list) : 0;
    return room > 0 && !holdFront(list, prev, { chat, room }).over ? room : 0;   // 이번 턴에 놓을 거면 자르기도 같은 턴에(깨짐을 겹친다)
  }
  // 12-26 신고 #347: 옛 대화 자르기가 물어본다 — 직전 요청에 얹힌 쌓인 글(토큰)과, 곧 한도에 닿아 새로 시작할지
  const piled = (key) => { const st = chats.get(key); return st?.piled != null ? { tok: st.piled, near: !!(st.appendInfo?.on && st.ledger?.near), next: !!(st.appendInfo?.on && st.ledger?.next), k: st.tokK ?? 1, loose: looseOf(st) } : { tok: 0, near: false, next: false, k: 1, loose: 1 }; };
  const renew = (key) => { const st = chats.get(key); if (st) st.due = true; };   // 신고 #350: 예고한 턴이면 한도 바로 앞이어도 이번에 새로 시작한다(예고가 틀리지 않게)
  // 창을 조금 넘겨도 되는 만큼: Gemini나 캐시가 되는 걸 잰 연결은 붙들기와 같은 몫(1.3배). 딱 1배로 막으면 처음 보는 채팅에서 깨짐이 2.7→5.3%로 늘었다(시뮬 72채팅)
  const looseOf = (st) => (isGeminiName(modelOf(st) ?? "") || (st.learn?.ok ?? 0) > 0 ? 1 + HOLD_SHARE : 1);
  const estList = (l) => l.reduce((n, m) => n + (typeof m?.content === "string" ? estimateTokens(m.content) : 0), 0);
  const holdOf = (st, list, chat) => { const raw = st.rawSig; return holdFront(list, st.af?.prev, { chat, cutAt: st.cutAt ?? -1, room: holdRoom(st, chat, list), intact: (id, t) => !raw?.has(id) || raw.get(id) === rawHash(t) }); };
  const holding = (key, list, chat) => { const st = chats.get(key); return !!(st?.afOn && st.af?.prev && cellsFor(st) && appendModel(st, true) && holdOf(st, list, chat).n); };
  const fellBack = (st) => (st.fbUntil ?? 0) > (st.n ?? 0);
  // 12-10 신고 #147(사용자 결정): 캐시 맞춤은 모델 판정 없이 토글(기억 옵션 'Gemini 캐시 맞춤')만 따른다. 켜져 있으면 늘 맞춘다.
  // 예전엔 Gemini로 확인돼야만 켜서, 이름을 모르는 연결(Copilot·플러그인 별칭 등)은 매 턴 원래 순서로 나가 위키·기억 칸이 바뀔 때마다 캐시가 깨졌다
  const fitNow = () => fit;
  // 12-06 첫 요청부터 PDF(사용자 기준: 첫 실행부터 입력이 줄어야 성공): 아직 판정 전인 채팅은 가장 최근에 확인한 모델(LAST_FRESH 안)로 미리 본다(PDF만 — 캐시 맞춤 순서는 원래대로 판정 뒤).
  // 틀렸으면(다른 모델로 바꿈) 그 응답 기록을 읽을 때 PDF가 안 실린 걸 보고 그 채팅은 끈다.
  const LAST = "dusk-cache-lastmodel", LAST_FRESH = 12 * 3600e3; let last = null, lastLoad = null;
  const loadLast = () => lastLoad ??= (async () => { try { const raw = await api.pluginStorage?.getItem?.(LAST), v = typeof raw === "string" ? JSON.parse(raw) : raw; if (v && typeof v.model === "string") last = v; } catch { /* 처음 */ } })();
  function seen(r) { if (!r?.model) return; const v = { model: r.model, native: r.native === true, router: r.router === true, gemini: !!r.gemini, at: now() }; if (last && last.model === v.model && last.native === v.native && last.router === v.router && v.at - last.at < 600e3) return; last = v; Promise.resolve(api.pluginStorage?.setItem?.(LAST, JSON.stringify(v))).catch(() => {}); }
  const guess = (st) => (st.gemini === null && last && now() - last.at < LAST_FRESH ? last : null);
  // 12-06 Gemini 3 글자 층 PDF(홈 빠른 설정, 기본 꺼짐): 캐시 맞춤이 다 만든 사본의 옛 대화를 고정 묶음 PDF로. 원래 Gemini 요청 모양(contents)으로 가는 Gemini 3만
  let pdfs = pdfMaker;
  // 12-06 사용자 결정: 토글을 켜면 모델을 몰라도 기본으로 PDF. 요청 기록(또는 최근 12시간 기록)으로 모델을 알게 되면 Gemini 3일 때만 계속 —
  // Gemini 4(사용자: PDF 너프)·2.5·다른 회사 모델로 확인되면 그 채팅은 안 싣는다. 플러그인 프로바이더(유미 등, 이미지 아닌 첨부를 버림)는 withPdf에서 aiModel로 뺀다.
  // 경로는 가리지 않는다(리스 직결 Gemini·Vertex·OpenRouter·커스텀 주소) — 실려 갔는데 거절·입력이 안 줄면 read()가 그 채팅을 글로 되돌린다
  const known = (st) => (st.gemini !== null && st.model ? st : guess(st));
  // 12-07 신고(메인 모델 PDF가 자주 안 붙음): ① 리스 설정의 지금 메인 모델을 먼저 본다(요청 기록·다른 채팅 기록은 늦거나 틀림 — 모델을 바꾼 첫 턴, 12시간 안에 다른 모델을 쓴 뒤 새 채팅)
  // ② 한 번의 일시 오류(429·5xx)로 그 채팅을 영영 끄지 않는다 ③ 켰는데 안 붙으면 이유를 ⚡ 상자에 보여 준다
  let route = { at: -Infinity, plugin: false, model: "" };
  async function readRoute() {
    if (now() - route.at < 5e3) return route;
    let d = null; try { d = await api.getDatabase?.(["aiModel", "openrouterRequestModel", "customProxyRequestModel", "plugins"], { include: { plugins: ["name", "displayName", "enabled"] } }); } catch { /* 못 읽으면 기록으로 판단 */ }
    // 12-09: 유미·컵케이크 같은 프로바이더 플러그인이 켜져 있는지(리스는 aiModel을 안 줘서 지금 그걸로 보내는지는 모른다)
    const provider = (Array.isArray(d?.plugins) ? d.plugins : []).some((p) => p && p.enabled !== false && PROVIDER_PLUGIN_RE.test(`${p.name ?? ""} ${p.displayName ?? ""}`));
    route = { at: now(), ...routeOf(d), provider }; return route;
  }
  // 12-14 켜진 플러그인이 Dusk뿐인가(캐시를 깬 원인 표시용). 플러그인 목록은 커서 10분에 한 번만 읽고, 못 읽으면 모름(false)
  let solo = { at: -Infinity, on: false };
  async function onlyDusk() {
    if (now() - solo.at < 600e3) return solo.on;
    let l = null; try { l = (await api.getDatabase?.(["plugins"], { include: { plugins: ["name", "displayName", "enabled"] } }))?.plugins; } catch { /* 모름 */ }
    const on = Array.isArray(l) ? l.filter((p) => p && p.enabled !== false) : []; solo = { at: now(), on: on.length > 0 && on.every((p) => /^\s*dusk\b/i.test(String(p.displayName || p.name || "").replace(/_/g, " "))) }; return solo.on;
  }
  const pdfReset = (pdf) => { if (pdf && pdfFlag === false) for (const [k, st] of chats) if (st.pdfBlocked) { st.pdfBlocked = false; st.pdfFail = 0; persist(st, k); } pdfFlag = !!pdf; };   // 토글을 껐다 켜면 막힘을 푼다
  let pdfFlag = null, noLogAt = 0;
  // 12-08 PDF 턴이 다음 턴까지 요청 기록에서 안 보이면 플러그인 프로바이더 경로로 본다 → 이 채팅은 6시간 글로, 새 채팅도 확인 전엔 PDF 없음
  // 12-18 PDF 모드를 켜면 늘 PDF. 예전 판정(모델·연결 확인)은 시험에서 globalThis.__duskPdfGate = true로만 켠다
  // 신고 #332: 프로바이더의 PDF 설정은 Dusk가 볼 수 없다. '켜 주세요'라고 적었더니 이미 켠 사람에게도 상자와 루네가 켜라고 했다
  const PROV_PDF = "PDF는 프로바이더가 맡아요. 그쪽에서 이미 켰다면 그대로 두면 돼요";
  const pdfForce0 = () => globalThis.__duskPdfGate !== true;
  async function pdfUnseen(st, key) {
    if (pdfForce0()) return;
    if (!st.pdfAt || st.pdfSeenAt === st.pdfAt || !allowed || !st.pdfNeedle) return;
    const at = st.pdfAt; let logs = null;
    try { logs = withDuskSent(await api.getFetchLogs()); } catch { return; }
    if (!Array.isArray(logs)) return;
    if (pdfPool(logs).some((l) => String(l?.body ?? "").includes(st.pdfNeedle))) { st.pdfSeenAt = at; return; }
    st.pdfBlocked = true; st.pdfBlockedAt = now(); st.pdfBlockWhy = "PDF 요청이 요청 기록에 남지 않아(플러그인 프로바이더 등) 이 채팅은 6시간 동안 글로 보내요"; st.pdfFail = 0;
    st.pdfAt = 0; noLogAt = now(); last = null; persist(st, key); log(st.pdfBlockWhy, key);
  }
  async function pdfDecide(st, pdf, chat = null) {
    if (!pdf) return null;
    // 12-09 신고 #131: 이 채팅 마지막 응답을 만든 모델(리스가 메시지에 적음). 플러그인 프로바이더면 PDF를 붙이지 않는다 — 유미는 image/video 아닌 첨부를 버려
    // 대화 기록이 통째로 빠진 채(안내 + 마지막 말만) 갔고, 모델이 맥락 없이 엉뚱한 이야기를 이어 갔다
    // 12-19 '다른 봇 정보를 읽는다'(PDF 끄면 정상) 신고: 12-18 '늘 PDF' 뒤로 이 막음까지 꺼져 #131이 돌아왔다 → 첨부를 버리는 연결임을 아는 경우만은 늘 PDF 모드에서도 막는다
    const gm = msgModelOf(chat);
    if (gm?.plugin) return `플러그인 프로바이더(${gm.raw.replace(/^pluginmodel:::/i, "").slice(0, 60)})로 보내는 채팅이라 Dusk가 PDF를 붙이지 않아요. ${PROV_PDF}`;
    // 12-18 사용자 결정: PDF 모드를 켰으면 모델·연결·지난 실패와 상관없이 늘 PDF로 보낸다(예전엔 아래 조건 하나라도 걸리면 글로 보내 '안 보내지는' 경우가 있었다)
    if (pdfForce0()) { const r = await readRoute(); if (r.plugin) return `플러그인 프로바이더(유미 등)로 보내는 중이라 Dusk가 PDF를 붙이지 않아요. ${PROV_PDF}`; if (!gm && r.provider) return "프로바이더 플러그인이 켜져 있어, 첫 응답으로 연결을 확인하기 전엔 PDF를 붙이지 않아요"; return ""; }
    if (st.pdfBlocked && now() - (st.pdfBlockedAt ?? 0) >= PDF_BLOCK_TTL) { st.pdfBlocked = false; st.pdfFail = 0; }
    if (st.pdfBlocked) return st.pdfBlockWhy || "앞 요청에서 PDF가 통하지 않아 이 채팅은 잠시 글로 보내요";
    const r = await readRoute();
    if (!gm && r.provider && st.gemini === null) return "프로바이더 플러그인이 켜져 있어, 이 채팅이 어느 연결로 가는지 확인하기 전엔 PDF를 붙이지 않아요";
    if (r.plugin) return `플러그인 프로바이더(유미 등)로 보내는 중이라 Dusk가 PDF를 붙이지 않아요. ${PROV_PDF}`;
    if (gm?.model) { const v0 = pdfVerdict(gm.model); if (v0 === true) return ""; if (v0 === false) return `메인 모델이 Gemini 3이 아니에요(${gm.model})`; }   // 12-09 리스 직결: 메시지에 적힌 모델
    const v = pdfVerdict(r.model); if (v === true) return ""; if (v === false) return `메인 모델이 Gemini 3이 아니에요(${r.model})`;
    // 12-08 다른 봇 대화가 끼어듦(신고 #131 등, PDF 켠 사람만): 리스는 플러그인에 aiModel을 안 줘서 위 r.plugin 판정이 늘 거짓이었다 → 유미 등 플러그인 프로바이더에도
    // 대화 통째 PDF가 붙었고, 그 요청은 리스 요청 기록에 안 남아 '안 실림' 안전장치도 안 돌았다. 이제 요청 기록으로 경로·모델을 확인한 뒤에만 붙인다.
    if (noLogAt && now() - noLogAt < PDF_BLOCK_TTL && st.gemini === null) return "요청 기록에 남지 않는 연결(플러그인 프로바이더 등)이라 PDF를 붙이지 않아요";
    const k = known(st); if (!k?.model) return "아직 요청 기록으로 모델을 확인하지 못해 이번엔 글로 보내요";
    return isGem3(k.model) ? "" : `메인 모델이 Gemini 3이 아니에요(${k.model})`;
  }
  const pdfSkip = (st, why) => { st.pdfInfo = { used: 0, off: why }; st.pdfInfoAt = st.sentAt; st.pdfAt = 0; };
  async function withPdf(st, out) {
    pdfs ??= createGemPdf({ log });
    const c = await pdfs.convert(out); st.pdfInfo = c.info; st.pdfInfoAt = st.sentAt; st.pdfAt = c.info?.used ? st.sentAt : 0; if (st.pdfAt) st.pdfNeedle = needleOf(out);
    if (c.info?.used || c.info?.off) log("Gemini 3 PDF", JSON.stringify(c.info));
    return c.messages;
  }
  async function check(st, sent) {
    if (!allowed) return;
    const since = sent - SLACK;
    try {
      busy ??= Promise.resolve(api.getFetchLogs()).finally(() => { busy = null; });
      const logs = withDuskSent(await busy); if (logs === null) { allowed = false; return; }
      // 신고 #54: 기억 블록이 없는 요청(기억 끔·새 채팅)도 판정 — 표식이 없으면 내 마지막 말이 든 가장 이른 요청(메인)으로, 응답 내용 없이
      const r = readLogs(logs, since) ?? (st.needle ? readLogs(st.pdfAt && st.pdfAt === sent ? pdfPool(logs) : logs, since, Infinity, st.needle, true, false) : null); if (!r) return;   // 12-07 PDF 턴은 Dusk PDF 요청만(보조 모델 기록도 내 마지막 말을 담아 모델을 잘못 읽었다)
      if (!st.viaPlugin) { st.gemini = r.gemini; st.native = r.native; st.router = r.router; st.model = r.model || st.model; st.fromMsg = false; } else logModelOf(st, r); st.checkedAt = now(); if (!st.viaPlugin) seen(r);
      if (st.hoist == null && st.midSys?.length && st.lastAt === sent) learnHoist(st, st.key, parseRequest(r.body), r.info?.host ?? "");   // 캐시 상자를 꺼 둔 사람도 다음 턴부터 맞게   // 12-09 플러그인 프로바이더 채팅: 기록의 요청은 보조 호출이라 판정을 덮지 않는다
    } catch (e) { log("요청 기록 읽기 실패", e?.message ?? e); }
  }
  // 기억이 들어간 최종 요청 → 필요하면 바꾼 사본
  async function apply(messages, chat, key, { dropped = 0, cutAt = -1, lore = [], append = true, pdf = false, liftPost = false, fixedFront = true, cellDiff = false, botTexts = [], autoFit = false } = {}) {
    try {
      // 12-10 #147: 요청 기록 기능이 없는 호스트도 토글대로 맞춘다(기록은 재기에만 쓴다)
      const st = chats.get(key) ?? { gemini: null, sentAt: 0, checkedAt: 0, n: 0 }; chats.set(key, st); st.key = key; st.cutAt = cutAt; fromMsg(st, chat); if (fit) messages = steadyBlanks(messages, st.blanks ??= new Map()); st.rawNow = messages; st.loreNow = lore;
      if (allowed === null && usable()) ask();
      else if (allowed && usable() && st.sentAt) {
        const askHoist = st.hoist == null && !!st.midSys?.length && !hoistHost(st) && (st.hoistTry ?? 0) < 2; if (askHoist) st.hoistTry = (st.hoistTry ?? 0) + 1;
        if ((st.gemini === null && (st.misses ?? 0) < 3) || askHoist) {
          let t; const late = await Promise.race([check(st, st.sentAt).then(() => false), new Promise((r) => { t = setTimeout(() => r(true), WAIT); })]); clearTimeout(t);
          st.misses = st.gemini === null ? (late ? 3 : (st.misses ?? 0) + 1) : 0;   // 기록이 늦거나 계속 없으면 이 채팅은 더 기다리지 않는다(12-07 채팅별 — 예전엔 한 채팅이 늦으면 모든 채팅이 판정을 멈춤)
        }
        else if (st.gemini !== null && now() - st.checkedAt > FRESH) check(st, st.sentAt);
      }
      st.afOn = !!autoFit && afPlug(st, !!msgModelOf(chat)?.plugin) && (!hoistHost(st) || canHoist(st)); const afCold = coldOf(st, st.lastAt, chat);
      await ready(); await restore(st, key, chat); st.pdfTurn = !!pdf && !st.pdfBlocked && !msgModelOf(chat)?.plugin; const fitted = shape(st, messages, key, lore, append, !st.pdfTurn, liftPost, chat, fixedFront, cellDiff, botTexts);
      st.prevSentAt = st.lastAt || 0; st.cutSeen = st.cutAt; st.sentAt = st.lastAt = now(); st.sends = noteSend(st.sends, { at: st.sentAt, chat }); ownKey = key; st.n = (st.n ?? 0) + 1; st.needle = needleOf(messages);   // 신고 #54: 다음 턴 판정용
      const on = fitNow(st); let sendOut = on ? fitted() : fit && st.everMoved ? addLayout(messages) : messages; if (on) st.everMoved = true;
      sendOut = afStep(st, sendOut, on && st.afOn, afCold, key, chat); { const d = dropDupDusk(sendOut); if (d.dropped) { sendOut = d.messages; if (st.af) { syncSent(st.af, sendOut); afSave(key, st.af, chat); } if (st.appendInfo) st.appendInfo.dup = d.dropped; log(`같은 Dusk 블럭 ${d.dropped}개가 두 번 들어 있어 뒤의 것을 뺐어요`); } }   // 12-18 신고 #257   // 12-06 신고 #104: 원래 순서로 돌아가도 layout 안내는 그 자리에 둔다(붙었다 빠지면 시스템 글이 바뀌어 캐시가 깨짐)
      { const a = estList(sendOut); st.piled = on ? Math.max(0, a - estList(messages) - (st.held?.n ? st.held.tok : 0)) : 0; st.heldTok = on && st.held?.n ? st.held.tok : 0; st.sentEst = a; }
      st.moved = !!on; const said = joinTalk(sendOut); recordSent(said, st.sentMap); st.probeKeys = probeKeys(sendOut); st.probed = null; st.probeSkip = null; if (st.guard) { guardSent(said, chat, st.guard); st.guardChat = chat; st.savedGuard = null; } if (st.revive) holdSent(said, chat, st.revive.held); persist(st, key);
      pdfReset(pdf); await pdfUnseen(st, key); const why = await pdfDecide(st, pdf, chat); if (why === "") sendOut = await withPdf(st, sendOut); else if (why) pdfSkip(st, why);   // 보낸 글 기록(keepSent)은 PDF로 바꾸기 전 글로
      stats.mark(st.sentAt); try { onSent?.({ key, sentAt: st.sentAt, prevAt: st.prevSentAt || st.savedSent || 0, n: st.n, dropped, moved: !!on, forcedOff: !fit, fallback: fellBack(st) ? st.fbUntil - st.n : 0, wikiKept: !!(on && st.wikiKept), newVol: st.newVol, volN: st.vol.keys().length, append: on ? st.appendInfo : null, ...(st.pdfAt === st.sentAt && st.needle ? { needle: st.needle } : {}) }); } catch { /* 표시만 실패 */ }   // 12-06 PDF 턴은 기억 블록이 PDF 안에 들어가 표식으로 못 찾는다 → 글로 남는 내 마지막 말로 찾는다
      return sendOut;
    } catch (e) { log("캐시 맞춤 건너뜀", e?.message ?? e); failed(e); return messages; }
  }
  // 기억이 아직 없는 요청: 캐시 상자가 보이게 표시해 두고, Gemini로 확인됐으면 기억이 있는 턴과 똑같이 맞춘다(턴마다 모양이 달라지지 않게)
  function track(messages, chat, key, { cutAt = -1, lore = [], append = true, pdf = false, liftPost = false, fixedFront = true, cellDiff = false, botTexts = [], autoFit = false } = {}) {
    try {
      const st = chats.get(key) ?? { gemini: null, sentAt: 0, checkedAt: 0, n: 0 }; chats.set(key, st); st.key = key; st.cutAt = cutAt; fromMsg(st, chat);
      // 12-07 새로고침 뒤 첫 요청: 저장된 판정·이어붙이기 기록을 먼저 읽는다(예전엔 안 기다려 그 턴은 원래 순서로 나가 캐시가 두 번 깨졌다)
      if (!st.restored || st.afRefs) return (async () => { await ready(); await restore(st, key, chat); return track(messages, chat, key, { cutAt, lore, append, pdf, liftPost, fixedFront, cellDiff, botTexts, autoFit }); })().catch((e) => { failed(e); return messages; });
      if (fit) messages = steadyBlanks(messages, st.blanks ??= new Map()); st.rawNow = messages; st.loreNow = lore;
      if (allowed === null && usable()) ask();
      else if (allowed && st.sentAt && st.gemini === null && (st.misses ?? 0) < 3) check(st, st.sentAt).then(() => { st.misses = st.gemini === null ? (st.misses ?? 0) + 1 : 0; }).catch(() => {});   // 신고 #54: 기억 없는 요청도 판정(기다리지 않음, 다음 턴부터 적용)
      st.afOn = !!autoFit && afPlug(st, !!msgModelOf(chat)?.plugin) && (!hoistHost(st) || canHoist(st));   // 12-15 자동 맞춤이면 고정 지침을 첫 턴부터 앞으로
      st.pdfTurn = !!pdf && !st.pdfBlocked && !msgModelOf(chat)?.plugin; const fitted = shape(st, messages, key, lore, append, !st.pdfTurn, liftPost, chat, fixedFront, cellDiff, botTexts);
      const needle = needleOf(messages);   // 12-07 말이 없어도(그림만 등) 맞춤은 그대로 — 예전엔 원본을 보내 그 턴 순서·layout이 바뀌어 캐시가 깨졌다
      const afCold = coldOf(st, st.lastAt, chat);
      const on = fitNow(st); let sendOut = on ? fitted() : fit && st.everMoved ? addLayout(messages) : messages; if (on) st.everMoved = true;
      sendOut = afStep(st, sendOut, on && st.afOn, afCold, key, chat); { const d = dropDupDusk(sendOut); if (d.dropped) { sendOut = d.messages; if (st.af) { syncSent(st.af, sendOut); afSave(key, st.af, chat); } if (st.appendInfo) st.appendInfo.dup = d.dropped; log(`같은 Dusk 블럭 ${d.dropped}개가 두 번 들어 있어 뒤의 것을 뺐어요`); } }   // 12-18 신고 #257   // 12-06 신고 #104: 원래 순서로 돌아가도 layout 안내는 그 자리에 둔다(붙었다 빠지면 시스템 글이 바뀌어 캐시가 깨짐)
      st.moved = !!on; const said = joinTalk(sendOut); recordSent(said, st.sentMap); st.probeKeys = probeKeys(sendOut); st.probed = null; st.probeSkip = null; if (st.guard) { guardSent(said, chat, st.guard); st.guardChat = chat; st.savedGuard = null; } if (st.revive) holdSent(said, chat, st.revive.held); persist(st, key);
      st.prevSentAt = st.lastAt || 0; st.cutSeen = st.cutAt; st.sentAt = st.lastAt = now(); st.sends = noteSend(st.sends, { at: st.sentAt, chat }); ownKey = key; st.needle = needle; st.n = (st.n ?? 0) + 1; stats.mark(st.sentAt); onSent?.({ key, sentAt: st.lastAt, prevAt: st.prevSentAt || st.savedSent || 0, n: st.n, dropped: 0, moved: !!on, forcedOff: !fit, fallback: fellBack(st) ? st.fbUntil - st.n : 0, wikiKept: !!(on && st.wikiKept), newVol: st.newVol, volN: st.vol.keys().length, needle, append: on ? st.appendInfo : null });
      pdfReset(pdf); if (!pdf) return sendOut;
      return pdfUnseen(st, key).then(() => pdfDecide(st, pdf, chat)).then((why) => { if (why === "") return withPdf(st, sendOut); pdfSkip(st, why); return sendOut; }).catch(() => sendOut);   // PDF 토글이 켜졌을 때만 Promise(부르는 쪽 runFit은 await)
    } catch (e) { log("캐시 표시 건너뜀", e?.message ?? e); failed(e); return messages; }
  }
  // 응답이 끝난 뒤 그 턴의 실제 토큰을 읽는다(표시용, 요청과 무관). 아직 기록에 없으면 null
  // 12-14 프로바이더가 직접 알려 준 값(표시용 — 효과 판정·경로 판정에는 쓰지 않는다. 12-19 #293 이어붙이기 멈춤 판정만 예외). 리스 직결로 아는 채팅에서는 보조 호출 값일 수 있어 쓰지 않는다
  // 유미가 메시지에 적는 이름은 사용자가 지은 별칭일 수 있다 → 모델 이름처럼 생긴 것(회사 이름이 든 영문)만 견준다
  const modelTail = (raw) => { const t = String(raw ?? "").split(":::").at(-1); return /^[\w./:-]*(gemini|claude|gpt|deepseek|grok|glm|kimi|qwen)[\w./:-]*$/i.test(t) ? t : ""; };
  const ownSize = (st, sentAt) => (st?.ownAt === sentAt && st.own ? st.own.reduce((n, x) => n + x.k, 0) : 0);   // Dusk가 이번에 내보낸 글의 크기(어림 토큰). 모르면 0
  function fromHook(st, sentAt, doneAt = 0, firstAt = 0) {
    if (!plug(st, sentAt)) return null;
    const u = pickUsage(sentAt, st.lastAt > sentAt ? st.lastAt : Infinity, { near: 120e3, doneAt, firstAt, size: ownSize(st, sentAt), model: st.answerAt === sentAt ? modelTail(st.msgRaw) : "" }); if (!u) return null;   // 2.5.6 near: 다른 플러그인·트리거가 요청 직전에 오래 걸리면 15초를 넘겨 시작한다
    return { at: u.startedAt, model: u.model, gemini: isGeminiName(u.model), input: u.input, cached: u.cached, cacheWrite: u.write ?? 0, out: u.out, think: null, hook: true, ...(u.cost != null ? { cost: u.cost } : {}), ...(u.tier ? { tier: u.tier } : {}), info: { host: "", provider: u.sender, model: u.model, status: 200, out: u.out, hasCacheField: true, seen: 1, keys: [], tier: u.tier ?? "", ...(u.conf ? { conf: u.conf } : {}) } };
  }
  // 12-22 프로바이더로 보낸 턴인가. 앞 답에 적힌 모델로만 알면 첫 턴·리스 모델에서 막 바꾼 턴은 놓친다 → 이번 답에 적힌 모델(learn)도 본다
  const plug = (st, sentAt) => !!st && !!(st.viaPlugin || st.nameless || !st.model || st.answerAt === sentAt);
  function learn(key, sentAt, gm) { const st = chats.get(key); if (!st || st.sentAt !== sentAt || !gm) return; st.msgRaw = gm.raw; if (gm.plugin) st.answerAt = sentAt; }
  // 12-22 훅이 꺼진 유미: 유미가 스스로 저장하는 사용량 통계의 앞뒤 차이로 읽는다(engine/pmstats.js). 훅·요청 기록에서 못 읽었을 때만
  const stats = createPmStats(api, { now, log });
  async function fromStats(key, sentAt, doneAt) {
    const st = chats.get(key); if (!doneAt || !plug(st, sentAt)) return null;
    // 글을 PDF로 바꿔 보내는 유미는 실제 입력이 우리 글보다 훨씬 작다 → 이 채팅에서 확인된 비율(fileK)을 다음 턴부터 크기에 곱해 견준다
    const own = ownSize(st, sentAt), fk = st.fileK, k = (fk?.at === sentAt ? fk.was : fk?.k) ?? 1, u = await stats.take(sentAt, doneAt, st.msgRaw ?? "", { size: own * k, guess: !mainSeen() }); if (!u) return null;
    if (own > 0 && st.sentAt === sentAt) st.fileK = u.input < own * 0.5 ? { at: sentAt, k: u.input / own, was: k } : null;
    return { at: u.startedAt, model: u.model, gemini: isGeminiName(u.model), input: u.input, cached: u.cached, cacheWrite: u.write, out: u.out, think: null, hook: true, from: "stats", ...(u.doubt ? { doubt: true } : {}), ...(u.cost != null ? { cost: u.cost } : {}), info: { host: "", provider: "provider-manager", model: u.model, status: 200, out: u.out, hasCacheField: u.hasCache, seen: 1, keys: [], tier: "" } };
  }
  // 12-22 프로바이더 끝단 확인: 이번 요청이 실제로 나간 본문을 기록에서 찾아 기억이 남아 있는지 센다(engine/reqprobe). 못 가려내면 null
  function noteProbe(st, sentAt, logs) {
    if (!st?.probeKeys || st.sentAt !== sentAt) return null;
    try {
      const r = probeLogs(logs, st.pdfAt === sentAt ? { ...st.probeKeys, mem: [] } : st.probeKeys, { since: sentAt, skip: (st.probeSkip ??= new Set()) });
      // 시각 없는 기록(원본 리스): 앞 턴에 본 것과 똑같으면 이번 요청이 아닐 수 있다(다시 생성 등) → 모름
      if (r && !r.timed && st.probeSig?.sig === r.sig && st.probeSig.at !== sentAt) return null;
      if (r) { st.probeSig = { sig: r.sig, at: sentAt }; const { sig, log: hit, ...rest } = r; if (hit?.body && st.midSys?.length && st.hoist == null) learnHoist(st, st.key, parseRequest(hit.body), rest.host ?? ""); st.probed = { at: sentAt, r: { ...rest, pdf: st.pdfAt === sentAt } }; return hit; }
    } catch (e) { log("보낸 글 확인 건너뜀", e?.message ?? e); }
    return null;
  }
  async function probe(key, sentAt) {
    const st = chats.get(key); if (!st || st.sentAt !== sentAt || !usable() || allowed === false) return null;
    if (!st.probed?.r) { try { const logs = await api.getFetchLogs(); if (logs !== null) noteProbe(st, sentAt, withDuskSent(logs)); } catch { return null; } }
    return st.probed?.at === sentAt ? st.probed.r : null;
  }
  async function read(key, sentAt, needle = "", doneAt = 0, firstAt = 0) { const r = (await readOne(key, sentAt, needle, doneAt, firstAt)) ?? (await fromStats(key, sentAt, doneAt)), stR = chats.get(key); if (r?.input > 0 && stR) noteAnswer(stR.sends, sentAt); const lb = r && stR ? lostBase(stR, sentAt) : null; if (lb) { r.base = { gap: sentAt - lb.at, lost: lb.lost }; if (lb.e.f && stR.ownAt === sentAt && stR.own) { const c = comparePrints(lb.e.f, stR.own); stR.ownCmp = c ? { at0: sentAt, ...c, head: stR.heads?.[c.at] ?? "" } : null; } } if (r?.hook && stR?.ownAt === sentAt && stR.signs > 0) r.signs = stR.signs; const own = stR?.ownCmp; if (r && own?.at0 === sentAt) { const { at0, head, ...o } = own; r.own = o; if (head) r.ownHead = head; } if (r?.hook) { const k = ownSize(stR, sentAt); if (k > 0) r.sentTok = k; } if (r?.hook) await hookDetail(chats.get(key), sentAt, r); if (r && !r.doubt) { plugCheck(chats.get(key), key, sentAt, r); if (r.input > 0 && chats.get(key)?.lastAt === sentAt) learnServer(chats.get(key), sentAt, r); } return r; }
  // 12-23 Dusk가 마지막으로 내보낸 글의 지문을 앞 요청과 비교해 둔다(글은 안 남김). 프로바이더 경로는 실제 본문을 못 보니, 우리 쪽에서 갈라졌는지는 이걸로 가린다
  let ownKey = "";
  const headLine = (t) => (typeof t === "string" ? (t.split("\n").map((l) => l.trim()).find((l) => l.length >= 4) ?? "").slice(0, 40) : "");
  // 12-26 답을 못 받은 요청이 사이에 끼었으면 마지막으로 답을 받은 요청이 기준(engine/answered.js). 모르면 null → 예전처럼 바로 앞 요청
  const lostBase = (st, sentAt) => { const b = baseOf(st?.sends, sentAt); return b?.lost > 0 ? b : null; };
  const rested = (st, sentAt) => { const b = lostBase(st, sentAt), p = b ? b.at : st.prevSentAt; return !!p && sentAt - p > 5 * 60e3; };
  function answered(key, sentAt) { const st = chats.get(key); if (st) noteAnswer(st.sends, sentAt); }
  function noteOwn(messages) { try { const st = chats.get(ownKey); if (!st?.sentAt || !Array.isArray(messages)) return; const f = printOf(messages), c = comparePrints(st.ownAt === st.sentAt ? st.ownPrev : st.own, f); if (st.ownAt !== st.sentAt) st.ownPrev = st.own; st.own = f; st.ownAt = st.sentAt; { const e = st.sends?.find((x) => x.at === st.sentAt); if (e) e.f = f; } st.heads = messages.map((m) => headLine(m?.content)); st.signs = signCount(messages); if (st.af?.prev && !st.pdfAt && syncSent(st.af, messages)) afSave(ownKey, st.af, st.afChat); st.afChat = null; const cell = c ? messages[c.at] : null; st.ownCmp = c ? { at0: st.sentAt, ...c, head: headLine(cell?.content) } : null; } catch { /* 재기만 */ } }
  // 12-25 프로바이더 플러그인으로 나간 요청은 실제 본문을 못 봐 깨져도 아무 정보가 없었다 → Dusk가 낸 글끼리 견준 근거를 만든다(새로 동의한 사람 것만 본체가 보낸다)
  async function hookDetail(st, sentAt, r) {
    if (!st) return; const me = { prov: r.info?.provider ?? "", mver: r.info?.model ?? "", path: r.info?.conf ?? "" }; if (st.hookAt !== sentAt) { st.hookPrev = st.hookNow ?? null; st.hookAt = sentAt; } st.hookNow = me; const was = st.hookPrev;
    const S = st.stages ?? [], i = S.findIndex((x) => x.at === sentAt), lb = lostBase(st, sentAt), P = lb ? S.find((x) => x.at === lb.at)?.s ?? null : i > 0 && (st.sentAt !== sentAt || S[i - 1].at === st.prevSentAt) ? S[i - 1].s : null, N = i >= 0 ? S[i].s : null; if (was) { r.prevModel = was.mver; r.prevConf = eq3(was.path, me.path) === "diff"; } if (!P || !N) return; const alone = await onlyDusk();
    Object.defineProperty(r, "detail", { enumerable: false, value: () => { const a = segsOf(P), b = segsOf(N); let map = null; try { map = breakMap(a, b); } catch { map = null; }
      const cause = causeOf({ vd: "gen4tail", a, b, P, N, keep: map?.keepTok ?? null, brk: map?.brk ?? -1, alone }); return { N, shape: shapeDetail(P, N), text: textDetail(a, b), cause, proof: proofOf({ seen: "dusk", A: was, B: me, P, N, line: map?.line, d: map?.cells?.[map.brk]?.d ?? 0, alone }) }; } });
  }
  async function readOne(key, sentAt, needle, doneAt, firstAt) {
    const told = fromHook(chats.get(key), sentAt, doneAt, firstAt); if (told) { const s0 = chats.get(key); if (s0.lastAt === sentAt) { if (s0.viaPlugin) logModelOf(s0, { marked: true, model: told.model }); stuckLearn(s0, key, sentAt, told); } return told; }   // 신고 #293: 플러그인 경로는 이 값만 안다(본 답변 값만 오니 멈춤 판정엔 쓴다)
    if (allowed === null) await ask();   // 12-06 첫 턴: 권한 확인이 아직 안 끝났으면 기다린다(예전엔 바로 null → 1턴 상자 없음)
    const st = chats.get(key); if (!allowed || !st) return null;
    try {
      const logs = withDuskSent(await api.getFetchLogs()); if (logs === null) { allowed = false; return null; }
      let r = readLogs(st.pdfAt && st.pdfAt === sentAt ? pdfPool(logs) : logs, needle ? sentAt : sentAt - SLACK, st.lastAt > sentAt ? st.lastAt - SLACK : Infinity, needle, true);   // 12-07 PDF 턴: 원본 리스 기록엔 시각이 없어 내 마지막 말이 든 가장 새 기록(응답 뒤 기억 기록 같은 보조 호출)을 골라 "PDF가 안 실림"으로 PDF를 껐다 → Dusk PDF 요청 글이 든 기록만
      // 12-06 신고 #104: 시각 없는 요청 기록(원본 리스)에 플러그인 프로바이더(유미 등)를 거친 요청은 안 남는다 → 예전 턴의 같은 기록을 매번 다시 읽어
      // 상자가 옛 숫자에 멈추고, 그 숫자로 '효과 없음'을 판정해 캐시 맞춤이 3턴마다 꺼졌다. 앞 턴과 똑같은 기록이면 이번 턴 값은 모르는 것으로 본다
      const sigOf = (r) => `${r.at ?? ""}|${String(r.body ?? "").length}|${r.input}|${r.cached}|${r.output ?? ""}|${String(r.body ?? "").slice(-200)}`;
      const old = (r) => st.readSig?.sig === sigOf(r) && st.readSig.at !== sentAt;
      // 12-22 못 찾았거나 앞 턴 기록이 잡혔으면(프로바이더가 기억을 빼 표식이 없음·바로 이어진 요청) 내 말과 지침으로 가려낸 이번 요청의 기록에서 읽는다
      if ((!r || old(r)) && st.pdfAt !== sentAt) { const hit = noteProbe(st, sentAt, logs); r = hit && st.needle ? readLogs([hit], 0, Infinity, st.needle, true) : null; }
      if (!r || old(r)) return null;
      st.readSig = { sig: sigOf(r), at: sentAt };
      // 12-06 PDF를 붙여 보냈는데 실제 본문에 없으면(모델에 이미지 입력 표시가 없어 리스가 첨부를 버림 등) 옛 대화가 빠진 것 → 이 채팅은 PDF를 끈다
      const pdfTurn = st.pdfAt && st.pdfAt === sentAt && st.pdfJudged !== sentAt, status = Number(r.info?.status) || 0;
      const block = (why) => { st.pdfBlocked = true; st.pdfBlockedAt = now(); st.pdfBlockWhy = why; st.pdfFail = 0; persist(st, key); log(why, key); };
      const strike = (why) => { st.pdfFail = (st.pdfFail ?? 0) + 1; if (st.pdfFail >= PDF_STRIKES) block(why); else log(`${why} (한 번 더 그러면 글로 바꿔요)`, key); };
      if (pdfTurn) st.pdfJudged = sentAt;
      if (pdfTurn && r.body && !String(r.body).includes("application/pdf")) strike("PDF가 요청에 실리지 않아 이 채팅은 6시간 동안 글로 보내요");
      // 12-06 실려 갔는데 거절(오류)됐거나 입력이 줄지 않았으면(중계가 PDF를 못 받음 등) 이 채팅·모델은 글로 돌아간다
      else if (pdfTurn && PDF_REJECT.has(status)) block(`PDF 요청이 거절돼(HTTP ${status}) 이 채팅은 6시간 동안 글로 보내요`);   // 429·5xx·인증 오류는 PDF 탓이 아니라 세지 않는다
      else if (pdfTurn && status < 400 && r.input > 0 && st.pdfInfo?.textTok > 0 && r.input >= st.pdfInfo.textTok * 0.8 + (st.pdfInfo.images ?? 0) * 1200) strike("PDF로 보내도 입력이 줄지 않아 이 채팅은 6시간 동안 글로 보내요");
      else if (pdfTurn && status < 400 && r.input > 0) st.pdfFail = 0;
      if (st.lastAt === sentAt) st.host = r.info?.host ?? st.host;   // 12-15 자동 맞춤: system을 앞으로 모으는 연결 가리기
      if (st.lastAt === sentAt) { if (!st.viaPlugin) { st.gemini = r.gemini; st.native = r.native; st.router = r.router; st.model = r.model || st.model; st.fromMsg = false; seen(r); } else logModelOf(st, r); st.checkedAt = now();
        // 옮겨 보낸 턴의 실제 캐시로 효과 판정(첫 두 요청·캐시 값을 안 주는 곳은 세지 않음 — 12-07 캐시 칸을 아예 안 주는 곳(Gemini 원래 응답은 0이면 칸을 빼므로 예외)은 usageIn이 0을 줘서 3턴마다 순서가 뒤집혔다)
        if (st.moved && st.pdfAt !== sentAt && st.n >= 3 && r.input > 0 && (r.info?.hasCacheField || r.info?.geminiUsage) && Number.isFinite(r.cached) && sentAt !== st.judged && !rested(st, sentAt)) {   // 12-06 5분 넘게 쉰 턴은 시간 탓이라 세지 않음
          st.judged = sentAt;
          st.miss = r.cached / r.input < MISS_RATIO ? (st.miss ?? 0) + 1 : 0;
          if (st.miss >= MISS_RUN) { st.miss = 0; st.lowRuns = (st.lowRuns ?? 0) + 1; log("캐시가 계속 낮아요. 되돌리면 캐시가 또 깨져서 순서는 그대로 둬요", key); } /* 12-09 캐시 불안정: 예전엔 15턴 원래 순서로 되돌렸다가 다시 옮겨 전환마다 통째로 깨졌다 */ }
        stuckLearn(st, key, sentAt, r); }
      // 지난 요청들과 비교(글은 이 기기 메모리에만, 채팅마다 최근 4개). 어디서 달라졌는지 캐시 상자에 보여 준다
      const { body, at: _at, net, ...out } = r;
      if (r.input > 0) {
        const p = parseRequest(body), hist = (st.hist ??= []);
        // 12-12 #164: 같은 응답을 두 번 읽으면(응답 중 먼저 읽기 + 끝난 뒤 읽기) 방금 넣은 자기 자신과 비교해 '앞 요청과 100% 같은데 0토큰 → 서버 쪽'으로 잘못 판정했다 → 이번 요청은 빼고 비교
        const past = hist.filter((h) => h.at !== sentAt), before = past.at(-1);
        if (st.lastAt === sentAt) learnHoist(st, key, p, r.info?.host ?? "");
        out.diff = diffParsed(before?.p, p); out.hoist = diffHoisted(before?.p, p); out.layout = layoutOf(p); try { out.brk = breakMap(before?.p, p); } catch { out.brk = null; }
        out.prevProvider = before?.provider ?? ""; out.prevHost = before?.host ?? "";   // 12-18 #261: 보낸 주소가 바뀌었는지
        { const S = st.stages ?? [], P = before ? S.find((x) => x.at === before.at)?.s : null, N = S.find((x) => x.at === sentAt)?.s, a = before?.p, alone = before ? await onlyDusk() : false; Object.defineProperty(out, "cause", { enumerable: false, value: (vd) => causeOf({ vd, a, b: p, P, N, info: r.info, keep: out.brk?.keepTok ?? null, brk: out.brk?.brk ?? -1, alone, hoist: /(^|\.)(openrouter\.ai|githubcopilot\.com)$/i.test(r.info?.host ?? "") }) });
          Object.defineProperty(out, "detail", { enumerable: false, value: (vd) => ({ N, shape: shapeDetail(P, N), text: textDetail(a, p, vd !== "gen4sys" && (vd === "hoist" || /(^|\.)(openrouter\.ai|githubcopilot\.com)$/i.test(r.info?.host ?? ""))),
            // 12-25 까닭을 확정할 근거: 주소·제공자·모델 버전·설정·모듈이 앞 요청과 같은지(같음/다름만), 다시 보낸 횟수, 사이에 낀 요청 수
            proof: before ? proofOf({ A: { ...before.net, prov: before.provider, cfg: a?.cfg }, B: { ...net, prov: r.info?.provider ?? "", cfg: p?.cfg }, P, N, line: out.brk?.line, d: out.brk?.cells?.[out.brk.brk]?.d ?? 0, ratio: out.diff?.ratio ?? null, older: out.older ?? [], alone, trail: logTrail(logs, { from: before.logAt, at: _at, body, path: net?.path ?? "" }), status: r.info?.status, use: net?.use ?? [] }) : null }) }); }   // 12-13 캐시를 깬 원인(부를 때만 계산)
        // 12-16 작은 꼬리 깨짐 배우기: 이번 턴 캐시가 거의 없고(5분 안·첫 두 요청 아님) 직전 요청의 마지막 칸이 끝만 줄었으면 이 채팅은 작은 꼬리도 다시 넣는다(appendledger postAll)
        if (st.ledger && !st.ledger.postAll && before && st.n >= 3 && Number.isFinite(r.cached) && r.cached / r.input < 0.5 && !rested(st, sentAt)) {
          try { const cut = lastSegBreak(before.p, p) || tailCut(textDetail(before.p, p)); if (cut && learnPostAll(st.ledger)) { persist(st, key); log(`지난 요청 마지막 칸(내 말 뒤 글·끝 프리필 ${cut}자)이 바뀌어 캐시가 깨져서, 이 채팅은 그 글도 보낸 그대로 다시 넣어요`, key); } } catch { /* 판정 실패는 넘김 */ }
        }
        out.older = past.slice(0, -1).map((h) => ({ ago: sentAt - h.at, d: diffParsed(h.p, p) })).filter((x) => x.d).map((x) => ({ ago: x.ago, ratio: x.d.ratio, tokRatio: x.d.tokRatio }));
        if (p && hist.at(-1)?.at !== sentAt) { hist.push({ at: sentAt, p, provider: r.info?.provider ?? "", host: r.info?.host ?? "", net, logAt: _at }); if (hist.length > 4) hist.shift(); }
      }
      return out;
    } catch (e) { log("캐시 토큰 읽기 실패", e?.message ?? e); return null; }
  }
  // 신고 #293(Gemini 3 · 플러그인 프로바이더): 이어붙이기 블럭이 쌓여 입력이 81k→115k로 느는데 캐시 토큰은 첫 요청 앞부분(49,537)에 그대로 → 61%→43%.
  // 이어붙이기가 쌓은 글을 캐시가 따라오지 못하는 연결이다. 5분 안에 이어진 턴에서 캐시 토큰이 똑같고 입력만 느는 게 STUCK_RUN턴이면 이 채팅은 6시간 이어붙이기를 끈다.
  // 직전 요청 전체가 이어져야 하는 모델에는 이어붙이기가 유일한 길이라, 이름이 확실하면 건드리지 않는다.
  // 12-23 이름을 모르는 모델까지 6시간 꺼서(helium) 그동안 매 턴 깨졌다 → 끄는 것도 시험으로 한다: 끈 뒤 TRIAL턴 안에 전보다 나아지지 않으면 바로 다시 켜고, 6시간은 다시 끄지 않는다
  function trialStep(st, key, sentAt, r) {
    const T = st.appendTrial; if (!T || T.last === sentAt || !(r.input > 0) || !Number.isFinite(r.cached)) return;
    T.last = sentAt; if (rested(st, sentAt)) return;   // 쉰 턴은 세지 않는다
    T.n++; if (T.n > 1) T.best = Math.max(T.best, r.cached / r.input);   // 끈 첫 턴은 모양이 바뀌어 늘 깨진다
    if (T.n < TRIAL) return; st.appendTrial = null;
    if (T.best >= T.was + 0.05) log(`이어붙이기를 끈 뒤 캐시가 ${Math.round(T.was * 100)}% → ${Math.round(T.best * 100)}%로 나아져, 이 채팅은 6시간 동안 꺼 둬요`, key);
    else { st.appendStuck = false; st.stuckRest = now() + APPEND_STUCK_TTL; freshFit(st, key); log("이어붙이기를 꺼도 캐시가 나아지지 않아 다시 켰어요", key); }
    persist(st, key);
  }
  function stuckLearn(st, key, sentAt, r) {
    if (st.appendStuck) return trialStep(st, key, sentAt, r);
    if (!st.appendInfo?.on || isGen4(modelOf(st), r.gemini === true) || (st.stuckRest ?? 0) > now() || !(r.input > 0) || !Number.isFinite(r.cached) || !(r.cached > 0) || st.stuckJudged === sentAt) return;
    st.stuckJudged = sentAt; const p = st.stuckRun, near = !rested(st, sentAt);
    st.stuckRun = near && p && p.c === r.cached && r.input > p.i ? { c: r.cached, i: r.input, from: p.from, n: p.n + 1 } : { c: r.cached, i: r.input, from: r.input, n: 1 };
    if (st.stuckRun.n < STUCK_RUN || r.input - st.stuckRun.from < STUCK_GROW || r.cached / r.input >= STUCK_FINE) return;
    st.appendStuck = true; st.appendStuckAt = now(); st.appendTrial = { was: r.cached / r.input, best: 0, n: 0, last: sentAt }; const run = st.stuckRun.n; st.stuckRun = null; freshFit(st, key);
    persist(st, key); log(`이어붙이기로 입력은 느는데 캐시가 ${r.cached}토큰에서 ${run}턴째 그대로라, 이 채팅은 이어붙이기를 꺼 보고 나아지는지 볼게요`, key);
  }
  // 12-15 자동 맞춤(시험, 설정 inject.autoFit): 다른 맞춤을 다 거친 요청에 마지막으로. 끄면 상태를 비운다
  // OpenRouter·Copilot처럼 system을 맨 앞으로 모으는 연결은 앞부분 고정과 맞지 않아 쓰지 않는다(시뮬 sys164h·somak162h)
  const AF_KEY = "dusk-autofit-v1", AF_CAP = canPack() ? 1800000 : 500000, AF_CHATS = 6;   // 12-26 채팅 수 5·3 → 10·6: 채팅을 여러 개 오가다 앱을 다시 켜면 밀려난 채팅이 처음부터 다시 시작했다. 글자 한도는 그대로고, 캐시가 남았을 리 없는(COLD_MOST) 채팅은 셋까지만 둔다
  let afSaved = null; const afTimers = new Map();   // 12-25 채팅마다 따로(하나를 같이 써서 0.8초 안에 다른 채팅을 보내면 앞 채팅 기록이 빠졌다)
  const afLoad = async () => afSaved ??= await Promise.resolve(api.pluginStorage?.getItem?.(AF_KEY)).then(readPacked).then((v) => (v?.chats && typeof v.chats === "object" ? v.chats : {})).catch(() => ({}));
  const chatText = (chat) => { let m = null; return (id) => { m ??= new Map((Array.isArray(chat?.message) ? chat.message : []).map((x) => [x?.chatId, x?.data])); const t = m.get(id); return typeof t === "string" ? t : null; }; };
  function afSave(key, S, chat = null) {
    if (closed) return; clearTimeout(afTimers.get(key)?.t); const text0 = chatText(chat), j = autoFitToJSON(S, text0), st = chats.get(key);
    // 12-26 되감기: 돌아갈 앞 요청도 몇 개 저장한다. 지금 채팅과 온전히 맞는 것만 — 그사이 고친 말이 든 요청을 적으면 새로고침 뒤 옛 말이 되살아난다
    const back = j && st?.af === S && chat ? toSave((st.snaps ?? []).filter((x) => x.S.prev !== S.prev && now() - x.at <= SNAP_MS && snapAlive(x, talkPrint(st, chat)))).map((x) => ({ x, n: sharedCells(x.S.prev, S.prev) })) : [];
    const run = async () => { afTimers.delete(key); try { const all = await afLoad(); delete all[key]; if (j) { all[key] = { at: now(), sentAt: st?.afAt ?? 0, tk: st?.afKey ?? "", ...packSaved(j) }; const b = back.map(({ x, n }) => { const o = packSaved(autoFitToJSON(x.S, text0)); return { at: x.at, key: x.key, ...(x.pile ? { pile: x.pile } : {}), n, ...o, prev: o.prev.slice(n) }; }); if (b.length) all[key].back = b; }
      let keys = Object.keys(all).sort((a, b) => (all[a].at ?? 0) - (all[b].at ?? 0)), text = JSON.stringify({ v: 1, chats: all });
      for (const k of keys) while (text.length > AF_CAP && all[k].back?.length) { all[k].back = all[k].back.slice(1); text = JSON.stringify({ v: 1, chats: all }); }   // 한도를 넘으면 되감기용부터(오래된 채팅·오래된 요청부터) 버린다
      while (keys.length && (keys.length > AF_CHATS || text.length > AF_CAP || (keys.length > 3 && now() - (all[keys[0]].at ?? 0) > COLD_MOST))) { delete all[keys.shift()]; text = JSON.stringify({ v: 1, chats: all }); }
      await api.pluginStorage?.setItem?.(AF_KEY, await packText(text)); } catch (e) { log("자동 맞춤 저장 실패", e?.message ?? e); } };
    afTimers.set(key, { t: setTimeout(run, 800), run });
  }
  async function afRestore(st, key, chat = null) { const text = chat ? chatText(chat) : null; if (st.afRestored) { if (text && st.afRefs) { st.afRefs = false; for (const S of [st.af, ...(st.snaps ?? []).map((x) => x.S)]) fillRefs(S, text); } return; } st.afRestored = true; try { const e = (await afLoad())[key]; if (e && !st.af) { st.af = autoFitFromJSON(e, text); st.afRefs = !text; st.afAt = Number(e.sentAt) || Number(e.at) || 0; st.afKey = String(e.tk ?? ""); st.snaps = (Array.isArray(e.back) ? e.back : []).flatMap((b) => { const S = Array.isArray(b?.prev) && Number.isInteger(b.n) ? autoFitFromJSON({ ...b, prev: [...e.prev.slice(0, b.n), ...b.prev] }, text) : null; return S ? [{ at: Number(b.at) || 0, key: String(b.key ?? ""), pile: Array.isArray(b.pile) && b.pile.every(Number.isFinite) ? b.pile : null, S }] : []; }); } } catch { /* 처음 */ } }
  // 12-23 프로바이더 플러그인 경로의 자동 맞춤. 12-17엔 실사용 29턴 중 22턴이 깨져 껐는데(#249·#254), 딸린 설정(afOn)만 꺼지고 본체(afStep)는 계속 돌아 반쪽이었다.
  //   → 모든 프로바이더에서 켠다(사용자 12-23: "항상 프로바이더까지 지원하게"). 캐시 숫자를 읽을 수 있을 때 이어질 턴이 AF_BAD번 연달아 절반도 안 이어지면 그 채팅만 6시간 끈다
  function afPlug(st, plugin) { st.afPlug = plugin && !((st.afRest ?? 0) > now()); return !plugin || st.afPlug; }
  function plugCheck(st, key, sentAt, r) {
    if (!r?.hook || !st || st.sentAt !== sentAt || st.plugIn?.at === sentAt || !(r.input > 0) || !Number.isFinite(r.cached) || r.info?.hasCacheField === false) return;
    const p = st.plugIn, af = !!(st.afOn && st.afPlug); st.plugIn = { at: sentAt, input: r.input, af };
    if (!af || !p?.af || p.at !== st.prevSentAt || sentAt - p.at > WARM_MS) return;   // 켠 채로 이어진 턴끼리만 견준다
    const k = keepOf({ prevIn: p.input, input: r.input, cached: r.cached, hook: true, sentTok: r.sentTok }); if (!k) return;
    if (k.pct >= 0.5) { st.afBad = 0; return; }
    if ((st.afBad = (st.afBad ?? 0) + 1) < AF_BAD) return;
    st.afBad = 0; st.afRest = now() + APPEND_STUCK_TTL; log(`이 연결에서는 자동 맞춤을 켜도 캐시가 ${AF_BAD}턴 연달아 안 이어져, 이 채팅은 6시간 꺼요`, key); persist(st, key);
  }
  // 12-23 자체 학습기(engine/cachelearn.js): 이 채팅에서 서버가 캐시를 못 쓴 비율을 재서, 쌓인 글을 언제 비울지 정한다. 리스 최대 컨텍스트를 아는 채팅은 그 안에서만 늘린다
  function learnServer(st, sentAt, r) {
    if (st.sentAt === sentAt && st.sentEst > 2000 && st.pdfAt !== sentAt && r.input > 0) { const k = Math.min(2, Math.max(0.7, r.input / st.sentEst)); st.tokK = st.tokK ? st.tokK * 0.5 + k * 0.5 : k; }   // 12-26 우리 어림과 실제 입력 토큰의 비율(글·모델마다 다르다)
    if (st.coldTry && st.sentAt === sentAt && r.input > 0 && r.info?.hasCacheField !== false) { const gap = st.coldTry; st.coldTry = null; if (!(r.own?.rest > TAIL_OK)) st.rests = coldNote(st.rests, { gap, cached: r.cached, tok: r.input * 0.7 }); }   // 오래 쉬고 이어 보내 본 턴(글이 우리 쪽에서 달라졌으면 재는 데 안 쓴다)
    if (st.backAt && !st.backAt.seen && st.sentAt === sentAt && r.input > 0 && r.info?.hasCacheField !== false) { st.backAt.seen = true; const got = { gap: st.backAt.gap, cached: r.cached, tok: st.backAt.tok * (st.tokK ?? 1) }; if (got.gap > COLD_RESET_MS) st.rests = coldNote(st.rests, got); else st.back = countBack(st.back, got) ?? null; }   // 12-26 되감은 턴에 그 앞 요청의 캐시가 정말 걸렸나
    const p = st.lastIn; if (p?.at !== sentAt) st.lastIn = { at: sentAt, input: r.input, prev: p ?? null }; const was = st.lastIn.prev; if (!was || was.at !== st.prevSentAt) return;
    const host = r.info?.host || r.info?.provider || ""; if (host && st.learnHost && st.learnHost !== host) st.learn = createLearn(); if (host) st.learnHost = host;
    observe(st.learn ??= createLearn(), r, { prevIn: was.input, gap: sentAt - was.at, own: r.own, at: sentAt });
  }
  function learnedAll(st) { const o = { ok: 0, bad: 0 }; for (const x of chats.values()) if (x !== st && x.learn) { o.ok += x.learn.ok; o.bad += x.learn.bad; } for (const [k, e] of Object.entries(savedNow ?? {})) if (!chats.has(k) && e?.learn) { o.ok += Number(e.learn.ok) || 0; o.bad += Number(e.learn.bad) || 0; } return o; }
  const oddsOf = (st, gap) => (gap <= COLD_RESET_MS ? 1 : coldOdds(gap, triesOf(st)));
  const triesOf = (st) => { const l = [...(st.rests ?? [])]; for (const x of chats.values()) if (x !== st && x.rests) l.push(...x.rests); for (const [id, e] of Object.entries(savedNow ?? {})) if (!chats.has(id) && e?.rests) l.push(...coldFromJSON(e.rests)); return l; };   // 다른 채팅에서 배운 것도 함께
  // 오래 쉰 턴을 새로 시작할지. 그대로 이어 가기 · 덜 쌓였던 앞 요청으로 돌아가기 · 새로 시작을 앞으로 REST_AHEAD턴의 비용으로 견준다(토큰). 새로 시작이 가장 쌀 때만 비운다
  //   여기(맨 처음)서 정해야 한다 — 이어붙이기 단계에서 비우면 붙들어 둔 앞 대화·되돌린 옛 글은 이미 실려, 새로 시작하고도 1만 토큰 넘게 남았다
  function coldGo(st, last, chat) {
    if (!st.afOn || !cellsFor(st) || st.piled == null || !(st.sentEst > 0)) return false; const p = oddsOf(st, now() - last); if (!(p > 0)) return false;
    const now0 = { p, pile: st.piled + (st.heldTok ?? 0), sent: st.sentEst }; if (worthKeeping(now0)) return true;
    const b = backStat(st); if (b.dead) return false; noteSnap(st);
    return worthKeeping({ ...now0, backs: liveSnaps(st, chat ?? st.afChat).filter((x) => x.pile).map((x) => ({ p: b.p * oddsOf(st, now() - x.at), pile: x.pile[0], sent: x.pile[1] })) });
  }
  function coldOf(st, last, chat = null) {
    if (!last || now() - last <= COLD_RESET_MS) return false; if (st.coldMemo?.last === last) return st.coldMemo.v;
    if (st.cutSeen != null && st.cutAt !== st.cutSeen) { st.coldMemo = { last, v: true }; return true; }   // 이번에 옛 대화 자르는 자리도 옮겨졌으면 어차피 앞이 달라진다 — 새로 시작하고, 캐시가 남았는지 재는 데 세지 않는다
    const v = !coldGo(st, last, chat); st.coldMemo = { last, v }; st.coldTry = v ? null : now() - last; return v;
  }
  const sumOf = (st, k) => { const o = { ok: Number(st[k]?.ok) || 0, bad: Number(st[k]?.bad) || 0 }, add = (b) => { o.ok += Number(b?.ok) || 0; o.bad += Number(b?.bad) || 0; }; for (const x of chats.values()) if (x !== st) add(x[k]); for (const [id, e] of Object.entries(savedNow ?? {})) if (!chats.has(id)) add(e?.[k]); return o; };
  const backStat = (st) => { const o = sumOf(st, "back"); return backRate(st.back, { ok: o.ok - (Number(st.back?.ok) || 0), bad: o.bad - (Number(st.back?.bad) || 0) }); };
  function capOf(st, chat, list) {
    return ({ base, grown, turns, min, soft = false }) => {
      const max = Number((Array.isArray(chat?.message) ? chat.message : []).findLast((m) => Number(m?.generationInfo?.maxContext) > 0)?.generationInfo?.maxContext) || 0; let room = null;
      if (max && max < 1e6) { const tok = estList(list) * (st.tokK ?? 1), len = list.reduce((n, m) => n + (typeof m?.content === "string" ? m.content.length : 0), 0); room = tok > 0 ? Math.max(1, Math.floor((max * looseOf(st) - tok) * (len / tok))) : null; }
      return capFor({ base, grown, turns, min, room, soft, p: missRate(st.learn, learnedAll(st)) });
    };
  }
  // 12-23 system을 앞으로 모으는 연결: 주소로 아는 곳(OpenRouter·Copilot — 본문엔 안 보이고 그쪽 서버가 모은다)과, 나간 본문을 보고 알아낸 곳(st.hoist, engine/hoist.js)
  const hoistHost = (st) => !!st.router || /githubcopilot/i.test(st.host ?? ""), canHoist = (st) => wholePrefix(modelOf(st) ?? "") || (st.router && isGeminiName(modelOf(st) ?? ""));   // 12-25 OpenRouter의 Gemini 3도(허브: 자동 맞춤이 아예 안 돌던 기록 38건 중 15건)
  function learnHoist(st, key, p, where) {
    if (!st.key || !p) return;
    if (st.hoistAt && st.hoistAt !== where) { st.hoist = null; st.hoistTry = 0; } st.hoistAt = where;   // 연결이 바뀌면 다시 본다
    if (st.hoist === true) return;   // 먼저 모아 보내는 동안엔 중간 system 칸이 없어 다시 가릴 수 없다
    const v = judgeHoist(p, st.midSys); if (v === null || v === st.hoist) return;
    st.hoist = v; persist(st, key); if (v) log("이 연결은 중간의 system 글도 맨 앞으로 모아 보내서, 먼저 모은 모양으로 맞춰요", key);
  }
  // 자동 맞춤이 물어본다: 그 말의 채팅 원문 지문 · 요청에서 빠졌어도 채팅에 그대로 살아 있는지(지움·고침·숨김·Dusk가 자름·한꺼번에 놓음·프롬프트 뜻대로 뺌이면 아니다)
  function talkOf(st, chat, list) {
    const all = Array.isArray(chat?.message) ? chat.message : [], at = new Map(all.map((m, i) => [m?.chatId, i])), hidden = all.findLastIndex((m) => m?.disabled === "allBefore"), memo = new Map();
    const print0 = (id) => { if (!at.has(id)) return null; if (!memo.has(id)) memo.set(id, rawPrint(String(all[at.get(id)]?.data ?? ""))); return memo.get(id); };
    const added = (id, was) => { const m = all[at.get(id)], t = String(m?.data ?? ""), n = parseInt(was, 10); return m && m.role !== "user" && t.length > n && rawPrint(t.slice(0, n)) === was ? t.slice(n) : ""; };   // 이어쓰기로 뒤에 더 붙은 글
    const print = scriptPrint(st.script ??= createScript(), [...new Map((st.af?.prev ?? []).filter((m) => m?.memo && m.raw != null && m.role !== "user").map((m) => [m.memo, m.raw]))], chat, print0, added);   // 신고 #347
    return { mine: all.findLast((m) => m?.role === "user" && !m.disabled && !m.isComment)?.chatId ?? null, print, added, room: Math.max(0, holdRoom(st, chat, list, true) - (st.held?.n ? st.held.tok : 0)), pos: (id) => at.get(id) ?? -1, alive: (id, was) => { const i = at.get(id); return i != null && i > hidden && i > (st.cutAt ?? -1) && !all[i].disabled && !st.released?.has(id) && !st.revive?.gone?.has(id) && print(id) === was; } };
  }
  // 키워드로 켜지는 로어북인지(신고 #351): 장면마다 켜졌다 꺼지므로 '이제 적용 안 됨'으로 알리지 않는다. 남은 글마다 매 턴 다시 재지 않게 적어 둔다
  function keyedSkip(st) { const lore = st.loreNow ?? []; if (st.loreMemo?.n !== lore.length) st.loreMemo = { n: lore.length, at: new Map() }; const memo = st.loreMemo.at; if (memo.size > 400) memo.clear();
    return (u) => { if (!memo.has(u)) memo.set(u, keyedLoreKeys([{ role: "system", content: "" }, { role: "system", content: u }], lore).length > 0); return memo.get(u); }; }
  // 12-26 되감기(engine/rewind.js): 직전 요청과 이어지지 않는 턴이면(말을 고침·지움·앞으로 되돌아감, 쌓인 글이 한도를 넘음) 지금 채팅과 온전히 맞는 앞 요청으로 돌아가 거기서 이어 붙인다
  function noteSnap(st) { if (st.af?.prev && st.snapOf !== st.af.prev) { st.snapOf = st.af.prev; addSnap(st.snaps ??= [], st.af, { at: st.afAt ?? st.lastAt ?? now(), key: st.afKey ?? "", pile: st.piled != null && st.sentEst > 0 ? [st.piled + (st.heldTok ?? 0), st.sentEst] : null }); } }
  const liveSnaps = (st, chat) => { if (!st.snaps?.length || !cellsFor(st)) return []; const f = talkPrint(st, chat); return st.snaps.filter((x) => now() - x.at <= SNAP_MS && snapAlive(x, f)).reverse(); };
  function talkPrint(st, chat) { const all = Array.isArray(chat?.message) ? chat.message : [], at = new Map(all.map((m, i) => [m?.chatId, i])), hidden = all.findLastIndex((m) => m?.disabled === "allBefore"), memo = new Map(); return (id) => { if (!memo.has(id)) { const i = at.get(id); memo.set(id, i == null || i <= hidden || i <= (st.cutAt ?? -1) || all[i].disabled ? null : rawPrint(String(all[i].data ?? ""))); } return memo.get(id); }; }
  const backable = (st, chat) => { noteSnap(st); const b = backStat(st); return b.dead ? null : liveSnaps(st, chat).filter((x) => x.key && x !== st.snaps.at(-1)).map((x) => ({ key: x.key, extra: x.S.chars, p: b.p * oddsOf(st, now() - x.at) })); };   // 직전 요청 자신은 돌아갈 곳이 아니다. dead: 되감은 턴이 모두 안 걸린 연결 — 한도를 넘으면 예전처럼 새로 시작한다
  function fitBack(st, out, o) {
    const S0 = st.af ??= createAutoFit(), P = S0.prev, was = P && o.whole && !o.cold ? cloneFit(S0) : null, to = st.appendInfo?.on ? st.ledger?.back : null; st.backAt = null; if (st.appendInfo) st.appendInfo.rewind = 0;
    const tryAt = (x) => { const S = cloneFit(x.S), r = runAutoFit(S, out, o); if (leftOf(x.S.prev, r.messages) > SEAL_TOK) return null; const n = st.snaps.length - st.snaps.indexOf(x) - 1; st.af = S; st.backAt = { n, tok: estList(x.S.prev), gap: now() - x.at }; st.coldTry = null; if (st.appendInfo) st.appendInfo.rewind = n; r.info = { ...r.info, rewind: n }; return r; };
    if (was && to) { const x = st.snaps?.find((y) => y.key === to), r = x && tryAt(x); if (r) return r; }
    const r = runAutoFit(S0, out, o); if (!was || leftOf(was.prev, r.messages) <= SEAL_TOK) return r;
    const max = r.info.why === "full" ? was.chars * CAP_SHARE : Infinity;
    for (const x of liveSnaps(st, st.afChat)) { if (x.S.chars > max) continue; const b = tryAt(x); if (b) return b; }
    st.af = S0; return r;
  }
  const afStep = (...a) => bareCells(untag(repack(afStep0(...a))));   // 나가는 문은 여기 하나: 처리하는 동안만 쓰는 표시를 어느 길로 나가든 모두 뗀다
  function afStep0(st, out, on, cold, key, chat = null) {
    st.afChat = chat; noteSnap(st);
    if (!on) { st.midSys = midSystems(out); st.snaps = []; if (st.af) { st.af = null; afSave(key, null); } return out; }
    if (st.hoist === true || hoistHost(st)) { out = hoistNow(out); for (const S of [st.af, ...(st.snaps ?? []).map((x) => x.S)]) if (S?.prev && midSystems(S.prev)?.length) S.prev = hoistNow(S.prev); }   // 12-25 첫 턴엔 모으는 연결인 줄 몰라 모으지 않은 모양으로 적어 뒀다 — 실제로는 그쪽이 모아 보냈다
    try { const o = { cold: cold || !!(st.appendInfo?.on && st.appendInfo.reset), capOf: capOf(st, chat, out), maxChars: st.appendInfo?.on ? Infinity : null, whole: cellsFor(st), talk: talkOf(st, chat, out), sysMaybe: st.hoist == null && !hoistHost(st), once: st.once !== false, raw: st.rawNow, skip: keyedSkip(st) }, r = fitBack(st, out, o); st.rawNow = null; st.afAt = now(); if (r.info.fixed) log(`자동 맞춤: 켜고 끈 지침 ${r.info.fixed}개를 지금 설정대로 다시 알림`); st.afKey = st.ledger?.order?.at(-1) ?? ""; if (st.appendInfo) st.appendInfo.af = r.info.why; if (r.info.did && r.info.why === "update") log(`자동 맞춤: 바뀐 글 ${r.info.replaced}·새 글 ${r.info.added}·빠진 글 ${r.info.removed}개를 내 말 앞으로`); afSave(key, st.af, chat); if (st.hoist !== true && !hoistHost(st)) st.midSys = midSystems(r.messages); return r.messages; }   // 12-25 견줄 칸은 실제로 나간 글에서 뽑는다 — 맞춤 전 글로 뽑으면 고정한 앞부분에 있던 글을 '앞으로 모았다'고 잘못 봐 한 번 통째로 깨졌다
    catch (e) { st.af = null; st.snaps = []; log("자동 맞춤 건너뜀", e?.message ?? e); return out; }
  }
  // 12-13 이번 요청이 단계마다 어떤 글이었는지(메모리에만, 최근 채팅 3개의 2턴). 원인 판정에만 쓴다
  const staged = [];
  function noteStages(key, s) {
    const st = chats.get(key); if (!st?.sentAt) return; const l = (st.stages ??= []); if (l.at(-1)?.at === st.sentAt) l.pop(); l.push({ at: st.sentAt, s }); while (l.length > 3) { const i = l.findIndex((x, k) => k < l.length - 1 && st.sends?.some((e) => e.ok) && st.sends.some((e) => e.at === x.at && !e.ok)); l.splice(Math.max(0, i), 1); }
    const i = staged.indexOf(key); if (i >= 0) staged.splice(i, 1); staged.push(key); while (staged.length > 2) { const old = chats.get(staged.shift()); if (old) old.stages = []; }   // 12-19 OOM: 단계마다 채팅 통째 사본을 붙잡아 3채팅×3턴이 쌓였다 → 2채팅
  }
  const handOver = () => new Map([...chats].filter(([, st]) => st.guard).map(([k, st]) => [k, st.guard]));
  const takeOver = (m) => { handed = new Map([...(m instanceof Map ? m : [])].filter(([, g]) => g?.last instanceof Map && g.held instanceof Set)); };
  // 미뤄 둔 저장을 지금 끝낸다(엔진을 갈아 끼우기 직전). retire 뒤에는 저장하지 않는다
  async function flush() {
    for (const x of [...sTimers.values()]) { clearTimeout(x.t); x.run(); }
    clearTimeout(saving); clearTimeout(fixedTimer); for (const x of [...afTimers.values()]) { clearTimeout(x.t); await x.run(); } await Promise.all([saveVol?.(), saveFixed?.(), sChain]);
  }
  // 12-25 화면에서 지우거나 고친 기억을 이미 보낸 글에서도 뺀다(engine/forget.js). texts가 null이면 그 채팅에 쌓은 글을 모두 버린다(기억을 통째로 지움)
  async function forget(key, texts = null) {
    if (closed) return 0; const hit = texts && goneMatcher(texts); let st = chats.get(key);
    if (!st) { if (!(await loadSaved())[key] && !(await afLoad())[key]) return 0; st = chats.get(key) ?? { gemini: null, sentAt: 0, checkedAt: 0, n: 0 }; chats.set(key, st); }
    await restore(st, key); let n = 0;
    if (hit) n = scrubLedger(st.ledger, hit) + scrubFit(st.af, hit); else if (st.ledger || st.af) { n = 1; if (st.ledger) { st.ledger.blocks = new Map(); st.ledger.base = null; } st.af = null; } st.snaps = [];
    if (n) { persist(st, key); afSave(key, st.af ?? null); log(`직접 지우거나 고친 기억을 앞에 보낸 글에서도 뺐어요(${n}곳) — 다음 요청은 그 자리부터 캐시가 한 번 새로 시작돼요`, key); }
    return n;
  }
  // 봇 하나(prefix "봇 id|")나 전체("")의 기억을 지웠을 때
  async function forgetAll(prefix = "") { let n = 0; for (const k of new Set([...chats.keys(), ...Object.keys(await loadSaved()), ...Object.keys(await afLoad())])) if (k.startsWith(prefix)) n += await forget(k); return n; }
  const retire = () => { closed = true; stats.stop(); for (const x of sTimers.values()) clearTimeout(x.t); sTimers.clear(); for (const x of afTimers.values()) clearTimeout(x.t); afTimers.clear(); clearTimeout(saving); clearTimeout(fixedTimer); chats.clear(); };
  return { renew, holdable, holding, piled, statsNear: (sentAt) => stats.near(sentAt), statsUndo(key, sentAt) { const st = chats.get(key); if (st?.fileK?.at === sentAt) st.fileK = st.fileK.was < 1 ? { at: 0, k: st.fileK.was } : null; }, statsWait: (key, sentAt) => stats.has() && plug(chats.get(key), sentAt), forget, forgetAll, answered, noteStages, noteOwn, noteFinal: noteOwn, flush, retire, handOver, takeOver, setFit(v) { fit = v !== false; }, fitOn: () => fit, viaPlugin: (key) => { const st = chats.get(key); return !!(st?.viaPlugin || (st?.nameless && !st.readSig) || (st?.answerAt && st.answerAt === st.sentAt)); }, learn, geminiFor(key, chat) { const st = chats.get(key) ?? { gemini: null, sentAt: 0, checkedAt: 0, n: 0 }; chats.set(key, st); fromMsg(st, chat); return (st.gemini === true || (st.viaPlugin && isGeminiName(st.logModel))) && !fellBack(st); }, pdfOf: (key, at) => { const st = chats.get(key); return st && st.pdfInfoAt === at && st.pdfInfo?.used ? st.pdfInfo : null; }, pdfOffOf: (key, at) => { const st = chats.get(key); return st && st.pdfInfoAt === at && !st.pdfInfo?.used && st.pdfInfo?.off ? String(st.pdfInfo.off) : ""; }, ready, apply, track, read, probe, setOnSent(f) { onSent = f; }, denied: () => allowed === false };
}
