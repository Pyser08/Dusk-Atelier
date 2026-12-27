// 응답 아래 표시 런타임 (1.8.3): ② 주사위 결과 · ③ 모델 호출 정보(+ 화면 구석 상태 칩).
// · 요청 직전(beforeRequest): 시작 시각·모델·입력 토큰(어림)을 '대기 기록'으로 만든다
// · 응답(output): 응답 앞부분 열쇠를 붙여 저장, 첫 글자·마지막 글자 시각으로 시간을 잰다
// · 화면(display): 열쇠가 맞는 응답 아래에 접는 블록을 붙인다 (저장된 채팅은 건드리지 않음)
// RisuBard(bardWiki 있음)에서는 쓰지 않는다. 훅 안에서는 오래 기다리지 않는다(HOST-COMPAT 3-3).
import { createLateBox, pushBox } from "./latebox.js";
import { sharedPerf } from "./perf.js";
import { loadBoxTone } from "./boxtone.js";
import { createSideCheck } from "./sidecheck.js";
import { createBoxPlacer } from "./boxplace.js";
import { headKey, tailKey, midKey, matchRecord } from "../engine/lorelog.js";
import { quietWait } from "../engine/turndone.js";
import { readLogs, needleOf, withDuskSent, pluginModel, msgModelOf } from "../engine/gemtail.js";
import { onAux, mergeSide } from "../engine/auxlog.js";
import { parseRollMarks } from "../engine/fairplay.js";
import { moveVolatileAfterUser } from "../engine/provider/gemplan.js";
import { estimateTokens, diceHtml, callHtml, fmtSec, fmtTokens, prefixInfo, cacheLine, promptParts, cacheCause, realPct, coldNote, isCold } from "../engine/turninfo.js";

export const DICE_SHOW_KEY = "dusk.ui.diceShow";   // 기본 꺼짐
export const CALL_SHOW_KEY = "dusk.ui.callShow";   // 기본 꺼짐
export const CACHE_ALERT_KEY = "dusk.ui.cacheAlert";   // 기본 켜짐
export const TURN_LOG_KEY = "dusk-turn-info";
const MAX_RECS = 100;
const TICK_MAX = 5 * 60e3;
const MISS_TTL = 15e3;   // 12-11 성능: inChat의 "이 채팅에 없음"을 기억하는 시간
const isOn = (raw) => raw === "on" || raw === true || raw === "true";
export async function loadDiceShow(api) { try { return isOn(await api.pluginStorage.getItem(DICE_SHOW_KEY)); } catch { return false; } }
export async function loadCallShow(api) { try { return isOn(await api.pluginStorage.getItem(CALL_SHOW_KEY)); } catch { return false; } }
export async function loadCacheAlert(api) { try { const v = await api.pluginStorage.getItem(CACHE_ALERT_KEY); return !(v === "off" || v === false || v === "false"); } catch { return true; } }
// 캐시 깨짐 알림 기준: 앞부분이 이 비율보다 적게 같고, 프롬프트가 이만큼은 클 때만(짧은 프롬프트는 캐시 의미가 적다)
export const ALERT_RATIO = 0.5, ALERT_MIN_TOKENS = 1500;
export const isBardHost = (api) => typeof api?.bardWiki?.getDocuments === "function";

const CHIP_CSS = 'position:fixed;left:12px;bottom:84px;z-index:2147483000;max-width:min(92vw,380px);font:12px/1.5 system-ui,sans-serif;background:rgba(24,22,36,.94);color:#e8e4ff;border:1px solid rgba(124,92,240,.5);border-radius:12px;padding:3px 10px;box-shadow:0 4px 16px rgba(0,0,0,.35)';
const KEYFRAMES = "@keyframes dusk-dice-roll{0%{transform:rotate(-220deg) scale(.3);opacity:0}60%{transform:rotate(25deg) scale(1.25);opacity:1}100%{transform:none}}@media (prefers-reduced-motion:reduce){[x-dusk=dice] span{animation:none!important}}";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const textOf = (c) => typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => typeof p === "string" ? p : p?.text ?? "").join("\n") : String(c ?? "");

export function createTurnInfo(api, { lateDoc = null, layout = null, onCacheAlert = null, diceSource = () => null, loreFor = () => null, loreLast = () => null, now = Date.now, chip = true, quietMs = null, watchReplacers = null, relastMs = 300, log = (...a) => console.log("[Dusk 호출표시]", ...a) } = {}) {
  let lastMainAt = 0, cacheAlert = true, prevMsgs = null, cacheLog = [], diceShow = false, callShow = false, recs = null, pending = null, saveTimer = null, hooked = false, quiet = null, names = { at: -Infinity, main: "", sub: "" };
  // RisuBard: 주사위 결과 표시만 쓴다(요청 순서 바꾸기·캐시 알림·호출 표시는 안 씀). 출력 훅이 안 불리는 호스트면 화면에 처음 뜨는 새 응답에 마지막 주사위를 붙인다
  const bard = () => isBardHost(api), supported = () => true;
  let outputSeen = false; const claimed = new Set(); const boxes = createBoxPlacer(api);
  // 신고 #14: 표시 훅은 메시지가 아닌 글(배경 HTML 등)에도 불린다. 지금 채팅에 있는 글인지 확인하고 붙인다. 못 읽는 호스트면 null(모름).
  const trusted = new Set(); let seenChat = null;
  async function chatTexts(fresh) {
    try {
      if (typeof api.getChatFromIndex !== "function") return null;
      const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex();
      const k = `${ci}:${ti}`;   // apiread.js를 쓰지 않는다(본체에 들어가면 애드온 minCore가 올라간다)
      if (fresh || !seenChat || seenChat.k !== k || now() - seenChat.t > 2000) { const p = api.getChatFromIndex(ci, ti); seenChat = { k, t: now(), p }; p.catch?.(() => { seenChat = null; }); }
      const list = (await seenChat.p)?.message;
      return Array.isArray(list) ? list.filter((m) => m && m.role !== "user").map((m) => String(m.data ?? "")) : null;
    } catch { return null; }
  }
  // 12-11 성능: 기록은 맞지만 이 채팅에 없는 글(같은 첫머리의 다른 채팅 등)은 그릴 때마다 채팅을 통째로 두 번(한 번은 캐시 없이) 읽었다
  // → '없음'을 채팅별로 잠깐(MISS_TTL) 기억한다. 막 온 응답은 처음 볼 때 새로 읽으므로 그대로 잡힌다.
  const missed = new Map();   // rec → { k, t }
  async function inChat(rec) {
    if (trusted.has(rec)) return true;
    const m = missed.get(rec);
    if (m && now() - m.t < MISS_TTL) {
      let k = null; try { k = `${await api.getCurrentCharacterIndex()}:${await api.getCurrentChatIndex()}`; } catch { /* 모름 */ }
      if (k === m.k) return false;
    }
    for (const fresh of [false, true]) {   // 막 온 응답이 아직 안 들어 있을 수 있어 한 번 더 새로 읽는다
      const list = await chatTexts(fresh); if (!list) return true;
      if (list.some((t) => matchRecord([rec], t))) { trusted.add(rec); missed.delete(rec); return true; }
    }
    if (seenChat?.k) { missed.set(rec, { k: seenChat.k, t: now() }); if (missed.size > 200) missed.delete(missed.keys().next().value); }
    return false;
  }

  // 신고 #170: 이 글의 판정 표식이 지금 채팅의 응답에 있는지(배경 HTML 같은 글·내 말에는 안 붙이게). 채팅을 못 읽는 호스트면 그대로 믿는다
  async function markInChat(text) {
    const ms = String(text).match(/<!--\s*dusk-roll:[\s\S]*?-->/gi) ?? [];
    for (const fresh of [false, true]) { const list = await chatTexts(fresh); if (!list) return true; if (list.some((t) => ms.some((m) => t.includes(m)))) return true; }
    return false;
  }
  const ensure = async () => {
    if (recs) return recs;
    try { const raw = await api.pluginStorage.getItem(TURN_LOG_KEY); const v = typeof raw === "string" ? JSON.parse(raw) : raw; recs = Array.isArray(v?.recs) ? v.recs : []; } catch { recs = []; }
    return recs;
  };
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => api.pluginStorage.setItem(TURN_LOG_KEY, JSON.stringify({ v: 1, recs: (recs ?? []).slice(-MAX_RECS) })).catch((e) => log("저장 실패", e?.message ?? e)), 800); };

  // 요청 기록으로 알아낸 메인 모델 이름(세션 동안). 처음엔 저장된 지난 기록에서
  let mainModel = "";
  const lastMain = () => mainModel || [...(recs ?? [])].reverse().find((r) => !r.aux && r.model)?.model || "";
  async function modelName(aux) {
    if (now() - names.at > 30e3) {
      try {
        const db = await api.getDatabase?.(["aiModel", "subModel", "plugins"], { include: { plugins: ["name", "displayName", "enabled", "realArg", "arguments"] } });
        // 12-08 신고 #124: 플러그인 프로바이더(aiModel custom·pluginmodel:::, 또는 리스가 aiModel을 안 줌)면 그 플러그인 설정에서 고른 모델을 어림
        const real = (v) => { const t = String(v ?? ""); return t === "custom" || t.startsWith("pluginmodel:::") ? "" : t; };
        // 12-09: 이 채팅 마지막 응답을 만든 모델(리스가 메시지 generationInfo.model에 적음, 유미 "[PM] …"·컵케이크 "🧁 …"도) → 설정 어림보다 먼저
        let gm = null; try { const ci = await api.getCurrentCharacterIndex?.(), ti = await api.getCurrentChatIndex?.(); if (ci >= 0 && ti >= 0) gm = msgModelOf(await api.getChatFromIndex(ci, ti)); } catch { gm = null; }
        const guess = gm?.model || pluginModel(db, String(db?.aiModel ?? ""));
        names = { at: now(), main: real(db?.aiModel) || guess, sub: real(db?.subModel) || (String(db?.subModel ?? "") ? guess : "") };
      } catch { names = { ...names, at: now() }; }
    }
    return aux ? names.sub : names.main;
  }

  // ── 화면 구석 상태 칩 (리스 화면 문서에 직접. 실패해도 응답 아래 블록은 그대로 동작) ──
  const ui = { doc: null, tick: null, hide: null, started: false };
  async function doc() { if (!chip) return null; try { return ui.doc ??= await api.getRootDocument?.(); } catch { return null; } }
  // 신고 #7: 리스의 setInnerHTML은 x-* 속성을 지운다 → 글자 칸을 다시 찾지 못해 빈 칩이 계속 쌓였다.
  // 그래서 요소를 하나씩 만들어 손잡이를 들고 쓴다. 만들기·고치기·치우기는 차례로(겹쳐서 두 개 생기지 않게).
  let chipUi = null, chipQ = Promise.resolve();
  const chipJob = (fn) => (chipQ = chipQ.then(fn).catch((e) => log("상태 칩 실패", e?.message ?? e)));
  async function chipClear(d) {
    const old = chipUi; chipUi = null;
    if (old) try { await old.box.remove(); } catch { /* 이미 없음 */ }
    for (let n = 0; n < 50; n++) { const el = await d.querySelector('[x-dusk="callchip"]'); if (!el) break; try { await el.remove(); } catch { break; } }
  }
  async function chipBuild(d) {
    await chipClear(d);
    if (!(await d.querySelector('[x-dusk="turn-css"]'))) {
      const css = await d.createElement("style"); await css.setAttribute("x-dusk", "turn-css"); await css.setInnerText(KEYFRAMES);
      const head = await d.querySelector("head") ?? await d.querySelector("body"); if (head) await head.appendChild(css);
    }
    const [box, det, sum, t, b, x] = await Promise.all(["div", "details", "summary", "span", "div", "button"].map((x) => d.createElement(x)));
    await sum.setStyleAttribute("cursor:pointer;list-style:none"); await b.setStyleAttribute("padding:2px 0 4px;max-height:40vh;overflow:auto");
    await sum.appendChild(t); await det.appendChild(sum); await det.appendChild(b); await box.appendChild(det);
    // 신고 #79: 중단한 요청은 응답이 안 와서 '추론 중'이 5분 동안 세지고, 칩이 입력창 위를 가렸다 → × 로 이번 칩을 닫는다(끄기는 홈 › 빠른 설정 › 모델 호출 표시)
    try {
      await x.setInnerText("×");   // title 같은 x- 아닌 속성은 호스트가 거절한다(신고 #3)
      await x.setStyleAttribute("position:absolute;top:1px;right:3px;border:0;background:none;color:inherit;opacity:.7;font:15px/1 system-ui;cursor:pointer;padding:2px 4px");
      await box.appendChild(x); await t.setStyleAttribute("padding-right:16px");
      await x.addEventListener("click", () => { stopTick(); chipRemove(); });
    } catch { /* 닫기 버튼 없이 */ }
    await box.setAttribute("x-dusk", "callchip"); await box.setStyleAttribute(CHIP_CSS);
    return { box, t, b };
  }
  function chipSet(text, bodyHtml) {
    return chipJob(async () => {
      const d = await doc(); if (!d) return;
      let u = chipUi; const fresh = !u || !(await d.querySelector('[x-dusk="callchip"]'));
      if (fresh) u = await chipBuild(d);
      // 글을 먼저 채우고 붙인다(빈 칩이 보이지 않게)
      await u.t.setInnerText(text);
      if (bodyHtml != null) await u.b.setInnerHTML(bodyHtml);
      if (fresh) { await (await d.querySelector("body")).appendChild(u.box); chipUi = u; }
    });
  }
  function chipRemove() { return chipJob(async () => { const d = await doc(); if (d) await chipClear(d); }); }
  const stopTick = () => { clearInterval(ui.tick); ui.tick = null; };
  function chipRun(rec) {
    if (!chip || !callShow) return;
    clearTimeout(ui.hide); stopTick();
    const label = () => { const el = now() - rec.startAt; return `${rec.aux ? "보조" : "메인"} · ${rec.model || "모델"} · ${rec.firstAt ? "출력 중" : "추론 중"} ${fmtSec(el)}`; };
    chipSet(label(), "");
    // 응답이 안 오면(실패·중단) 5분 뒤 멈추고 칩을 치운다. 끄면 바로 멈춘다.
    let drawing = false;
    let n = 0, checking = false;
    ui.tick = setInterval(() => { if (rec.done || !callShow) return stopTick(); if (now() - rec.startAt > TICK_MAX) { stopTick(); chipRemove(); return; }
      // 12-18 신고 #160·#272: 429 등으로 요청이 실패하면 리스가 완료를 알리지 않아 '추론 중'이 5분 동안 세졌다 → 추론 중엔 4초마다 요청 기록을 보고, 이번 요청의 마지막 기록이 오류면 멈춘다
      if ((++n % 6 === 0 && n <= 18 || n % 60 === 0) && !rec.firstAt && !rec.aux && !checking) {   /* 12-19 OOM: 요청 기록 사본(PDF 본문 포함)을 생각하는 내내 몇 초마다 받았다 → 처음 세 번만 촘촘히, 그 뒤엔 드물게 */  checking = true; failedOf(rec).then((st) => { if (st && !rec.firstAt && !rec.done && ui.tick) { stopTick(); chipSet(`${rec.aux ? "보조" : "메인"} · ${rec.model || "모델"} · 실패(HTTP ${st}) ${fmtSec(now() - rec.startAt)}`, ""); clearTimeout(ui.hide); ui.hide = setTimeout(chipRemove, 15e3); } }).finally(() => { checking = false; }); }
      if (drawing) return; drawing = true; chipSet(label()).finally(() => { drawing = false; }); }, 700);
  }
  function chipDone(rec) {
    if (!chip || !callShow) return;
    stopTick();
    const lore = loreLast?.(); const names = (lore?.entries ?? []).map((e) => esc(e.n)).filter(Boolean);
    // 12-05: 요청 기록에서 읽은 실제 캐시(공급자가 알려 준 입력·캐시 토큰)가 있으면 그걸 먼저 보여 준다. 앞부분 같음 %는 어림이라 뒤로
    const R = rec.real?.input > 0 ? rec.real : null;
    const cpct = `${R ? ` · 실제 캐시 ${realPct(R)}% (${fmtTokens(R.cached)}/${fmtTokens(R.input)})${coldNote(rec)}` : ""}${rec.cache ? ` · 앞부분 같음 ${Math.round(rec.cache.ratio * 100)}%` : ""}`;   // 2.4.1: 앞부분 같음은 실제 캐시율이 아니다
    const realRow = R ? `<div style="margin-top:2px"><b>실제 캐시 ${realPct(R)}%</b> · 입력 ${R.input.toLocaleString()}토큰 중 ${R.cached.toLocaleString()}토큰을 캐시에서 읽었어요 <span style='opacity:.7'>(모델이 알려 준 값)</span></div>${isCold(rec) ? `<div style='margin-top:2px;opacity:.85'>앞 요청이 ${Math.round(rec.gap / 60e3)}분 전이라 캐시가 이미 식었어요. 응답 사이가 5분쯤 넘으면 0%가 정상이에요(버그 아님).</div>` : ""}` : "";
    chipSet(`${rec.aux ? "보조" : "메인"} · ${rec.model || "모델"} · 완료 ${fmtSec(rec.lastAt - rec.startAt)} · 입력 ${R ? fmtTokens(R.input) : `약 ${fmtTokens(rec.inTok ?? 0)}`} · 출력 약 ${fmtTokens(rec.outTok ?? 0)}${cpct}`, `${realRow}${rec.cache ? `<div style="margin-top:2px">앞부분 비교(실제 캐시 아님) · ${esc(cacheLine(rec.cache))}${R ? "" : "<br><span style='opacity:.7'>실제 캐시 값은 요청 기록을 읽을 수 있을 때 여기와 응답 아래 ⚡ 상자에 나와요. 앞부분이 같아도 공급자·모델이 캐시를 안 쓰면 값은 그대로예요.</span>"}</div>` : ""}<div style="font-weight:700;margin-top:2px">들어간 로어북 ${names.length}개</div>${names.length ? names.map((n) => `<div>· ${n}</div>`).join("") : "<div style='opacity:.7'>없어요</div>"}`);
    clearTimeout(ui.hide); ui.hide = setTimeout(chipRemove, 15e3);
  }

  // 캐시 깨짐 알림: 모델 호출 표시를 꺼 둬도 잠깐 띄운다
  function alertCache(pi, cause = null) {
    try { onCacheAlert?.(pi); } catch { /* 알림만 실패 */ }
    if (!chip || callShow) return;   // 호출 표시가 켜져 있으면 그 칩에 이미 캐시 %가 나온다
    chipSet(`⚠ 캐시가 깨졌어요 · ${cacheLine(pi)}`, `<div style='opacity:.75'>앞부분이 바뀌면 그 뒤 전체를 새로 읽어서 비용·시간이 늘어요. 옛 메시지를 고쳤다면 자연스러운 일이에요.</div>${cause ? `<div style='margin-top:2px'>${esc(cause.text)}</div>` : ""}<div style='opacity:.6;margin-top:2px'>자세히: 장기 기억 → 설정 → 인물 위키 고급 → 캐시 진단</div>`);
    clearTimeout(ui.hide); ui.hide = setTimeout(chipRemove, 9e3);
  }
  // ── 훅 ──
  const isSide = createSideCheck(api);
  async function beforeRequest(messages, type) {
    try {
      if (!supported() || (!diceShow && !callShow && !cacheAlert && !layout)) return messages;
      const side = await isSide(messages, type), aux = side || (!!type && type !== "model");   // 12-14 모듈이 부른 메인 모델 요청은 보조 호출로 센다(본 응답 기록·캐시 비교를 덮지 않게)
      if (bard()) { if (diceShow && !aux) pending = { at: now(), startAt: now(), aux: false, model: "", inTok: 0, firstAt: 0, lastAt: 0 }; return messages; }
      const prompt = (Array.isArray(messages) ? messages : []).map((m) => textOf(m?.content)).join("\n");
      const rec = { at: now(), startAt: now(), aux, model: await modelName(aux && !side), inTok: estimateTokens(prompt), firstAt: 0, lastAt: 0, needle: aux ? "" : needleOf(messages) }; if (!aux) { rec.gap = lastMainAt ? now() - lastMainAt : 0; lastMainAt = now(); }   // 신고 #118: 캐시 식음 표시   // 신고 #99: 메인 요청을 요청 기록에서 '이번 사용자 말이 든 요청'으로 가려낸다
      // 2.2.6 리스 자체 Gemini 연결: 요청 본문은 못 바꾸지만 순서는 바꿀 수 있다 → 바뀌는 블록을 마지막 사용자 말 뒤로(자동 캐시 앞부분 지키기). 이 훅은 늘 맨 뒤라 다른 Dusk 블록이 다 들어온 뒤다.
      // 신고 #80: 리스 설정의 모델 이름은 플러그인이 못 읽어 늘 빈 값이었다 → 재배치가 한 번도 안 켜짐. 요청 기록으로 알아낸 지난 메인 모델 이름도 쓴다
      const mdl = rec.model || (aux ? "" : lastMain());
      const owner = !aux && globalThis.__duskFitOwner?.() === true;   // 12-09: 장기기억 캐시 맞춤이 순서를 정하면 여기서는 손대지 않는다(두 훅의 앞뒤가 바뀌어 모양이 달라졌다)
      if (!owner && /gemini/i.test(mdl) && !/dusk/i.test(mdl)) messages = moveVolatileAfterUser(messages);
      // 하이파 연관·랜덤 분리 · 이어붙이기(설정): 리스 자체 Gemini와 Dusk 프로바이더 요청에만(메인 요청)
      const L = typeof layout === "function" ? layout() : layout;
      if (!aux && !owner && L && /gemini|dusk/i.test(mdl)) messages = (await L.apply(messages)).messages;   // 신고 #80: 기록으로 알아낸 모델 이름도
      if (aux) {   // 보조 호출은 끝을 알 수 없어(출력 훅이 안 불림) 잠깐 알려만 준다
        if (callShow && chip) { chipSet(`보조 · ${rec.model || "모델"} · 호출 중 · 입력 약 ${fmtTokens(rec.inTok)}`, ""); clearTimeout(ui.hide); ui.hide = setTimeout(chipRemove, 4e3); }
        return messages;
      }
      // 캐시 어림: 직전 메인 요청과 앞부분 비교(글만 보관)
      const flatMsgs = (Array.isArray(messages) ? messages : []).map((m) => ({ role: m?.role, content: textOf(m?.content) }));
      const pi = prefixInfo(prevMsgs, flatMsgs);
      if (pi) { cacheLog.push({ at: rec.at, ratio: pi.ratio, same: pi.same, total: pi.total, of: pi.of, cause: cacheCause(prevMsgs, flatMsgs, pi) }); if (cacheLog.length > 12) cacheLog.shift(); }   // 캐시 진단(장기 기억 → 고급)
      prevMsgs = flatMsgs;
      rec.parts = promptParts(messages).slice(0, 8).map((p) => ({ label: p.label, tok: p.tok }));   // 입력 내역(2.1.4)
      if (pi) rec.cache = { ratio: pi.ratio, same: pi.same, total: pi.total, breakAt: pi.breakAt, at: pi.at, of: pi.of, dusk: pi.dusk, cause: cacheLog.at(-1)?.cause ?? null };
      if (cacheAlert && pi && pi.total >= ALERT_MIN_TOKENS && pi.ratio < ALERT_RATIO) alertCache(pi, cacheLog.at(-1)?.cause);
      if (auxBuf.length) { for (const e of auxBuf) rec.side = mergeSide(rec.side, e); auxBuf = []; }   // 첫 메인 요청 전에 나간 보조 호출
      if (diceShow || callShow) { pending = rec; chipRun(rec); } else pending = null;   // 캐시 알림만이면 응답 기록은 남기지 않는다
    } catch (e) { log("요청 확인 실패", e?.message ?? e); }
    return messages;
  }
  function commit(rec, head, text) {
    rec.id = `${rec.at.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    rec.head = head; rec.tail = tailKey(text); rec.mid = midKey(text);
    const d = diceSource?.(); if (d && d.at >= rec.at - 2000) rec.dice = { rolls: d.rolls, cuts: d.cuts, mode: d.mode };
    recs.push(rec);
    if (recs.length > MAX_RECS) { for (const old of recs.splice(0, recs.length - MAX_RECS)) trusted.delete(old); }   // 신고 #31: 잘려 나간 턴은 Set에서도 지운다
    if (claimed.size > MAX_RECS * 2) { const keep = [...claimed].slice(-MAX_RECS); claimed.clear(); for (const k of keep) claimed.add(k); }
  }
  async function onOutput(text) {
    try {
      if (!supported() || !pending || typeof text !== "string") return text;
      const head = headKey(text); if (head.length < 4) return text;
      outputSeen = true;
      await ensure();
      const t = now(), rec = pending;
      if (!rec.firstAt) rec.firstAt = t;
      if (rec.lastAt) rec.maxGap = Math.max(rec.maxGap ?? 0, t - rec.lastAt);   // 신고 #54: 청크 사이 가장 긴 간격
      if (rec.done && rec.id) { rec.done = false; chipRun(rec); }   // 완료로 본 뒤 글이 더 오면 다시 '출력 중'
      rec.lastAt = t; rec.outTok = estimateTokens(text);
      if (!rec.id) { commit(rec, head, text); trusted.add(rec); }
      else if (head.startsWith(rec.head) || rec.head.startsWith(head)) { rec.head = head; rec.tail = tailKey(text); rec.mid = midKey(text); }
      else return text;
      clearTimeout(quiet); quiet = setTimeout(settle, rec.final ? 300 : quietMs ?? quietWait(rec.maxGap)); save();   // 스트림이 아니면(afterRequest) 바로
    } catch (e) { log("응답 기록 실패", e?.message ?? e); }
    return text;
  }
  // 출력이 잠잠해지면 한 번: 완료 처리
  async function settle() {
    clearTimeout(quiet); const rec = pending; if (!rec || rec.done) return;
    rec.done = true;
    // 신고 #54: 리스 설정의 모델 이름은 플러그인이 못 읽는다 → 표시를 켰을 때만 요청 기록의 실제 모델 이름으로(권한이 없으면 그대로)
    // 2.4.1: 응답 아래 상자에 실제 캐시 %도 — 같은 요청 기록에서 공급자가 알려 준 입력·캐시 토큰을 읽는다(권한이 없으면 앞부분 비교만)
    // 신고 #99: 예전엔 기준 시각 2초 전부터 '가장 늦게 시작한 요청'을 골라, 메인 스트리밍 중·직후의 보조 호출(기록·위키·번역) 이름과 토큰이 찍혔다.
    // → 이번 사용자 말(가장 긴 줄)이 본문에 든 요청 중 가장 이른 것만. 가려낼 수 없으면 이름·토큰을 추측하지 않고 '메인'만.
    if (!rec.aux && rec.needle && typeof api.getFetchLogs === "function" && logsOk !== false) {
      try { const logs = withDuskSent(await api.getFetchLogs()); if (logs === null) logsOk = false; else {
        const hit = readLogs(logs, rec.startAt ?? 0, Infinity, rec.needle, true, false);
        if (hit?.model) { rec.model = rec.model || hit.model; mainModel = hit.gemini && !/gemini/i.test(hit.model) ? `gemini ${hit.model}` : hit.model; }   // Gemini 4 내부 이름(argon 등)도 Gemini로
        const withUse = callShow ? readLogs(logs, rec.startAt ?? 0, Infinity, rec.needle, true, true) : null;
        if (withUse?.input > 0) rec.real = { input: withUse.input, cached: withUse.cached ?? 0 };
      } } catch { /* 이름 없이 */ }
    }
    chipDone(rec); save();
  }
  // 스트림이 아닌 응답: 리스가 응답을 다 받으면 afterRequest를 부른다 → 곧바로 완료(스트림은 부르지 않음)
  let logsOk = null;
  // 이번 요청(내 말이 든 기록) 중 가장 늦은 것이 오류로 끝났고 4초 넘게 다른 시도가 없으면 그 상태 코드. 모르면 0
  async function failedOf(rec) {
    if (!rec?.needle || typeof api.getFetchLogs !== "function" || logsOk === false) return 0;
    try {
      const logs = await api.getFetchLogs(); if (logs === null) { logsOk = false; return 0; } if (!Array.isArray(logs)) return 0;
      const mine = logs.filter((l) => Number(l?.timestamp) >= (rec.startAt ?? 0) - 2000 && String(l?.body ?? "").includes(rec.needle)).sort((a, b) => Number(a.timestamp) - Number(b.timestamp));
      const last = mine.at(-1), st = Number(last?.status);
      return last && st >= 400 && now() - Number(last.timestamp) > 4000 ? st : 0;
    } catch { return 0; }
  }
  const onAfter = async (content) => { try { const rec = pending; if (rec && !rec.done && !rec.aux) { rec.final = true; if (rec.firstAt) { clearTimeout(quiet); quiet = setTimeout(settle, 300); } } } catch { /* 표시만 */ } return content; };
  // 12-23 신고 #327·#328: 기록·채팅 읽기가 늦으면 글을 먼저 보여 주고 상자는 나중에 채운다(data/latebox.js). 늦은 뒤에는 주사위를 가져가지 않는다(다음에 그릴 때 붙는다)
  const lateBox = createLateBox({ doc: lateDoc, log, perf: sharedPerf() });
  const onDisplay = (text) => (diceShow || callShow ? lateBox.run(text, (ctx) => compose(text, ctx), (t, h) => boxes.place(t, h, { waitMs: 60 })) : text);
  async function compose(text, ctx) {
    try {
      if (!supported() || typeof text !== "string" || text.includes('x-dusk="turn"') || text.includes('x-dusk="dice"')) return text;
      if (!diceShow && !callShow) return text;
      await ensure(); let rec = matchRecord(recs, text);
      if (!rec && diceShow && !outputSeen && !ctx.late) rec = await claimDice(text, ctx);
      if (rec && !(await inChat(rec))) rec = null;
      let add = ""; const marks = diceShow ? parseRollMarks(text) : [];
      if (diceShow && rec?.dice) add += diceHtml(rec, marks);
      else if (marks.length && (await markInChat(text))) add += diceHtml(null, marks);   // 신고 #170: 기록이 밀려났거나 다른 플러그인·편집이 글을 바꿔 짝이 안 맞아도 본문의 판정 표식으로
      if (!rec && !add) return text;
      if (rec && callShow && !bard()) add += callHtml(rec, await loreFor?.(text));
      pushBox(ctx, add); if (ctx.late) return text;
      return boxes.place(text, add);   // 12-09 신고 #119: 봇 패널 밖으로
    } catch { return text; }
  }

  // 출력 훅이 안 불리는 호스트(RisuBard 등): 아직 어느 응답에도 안 붙은 최근 주사위(10분 안)를 처음 뜨는 새 응답에 붙인다
  async function claimDice(text, ctx = null) {
    const d = diceSource?.(); if (!d || claimed.has(d.at) || now() - d.at > 600e3) return null;
    const head = headKey(text); if (head.length < 4 || (recs ?? []).some((r) => r.dice && r.at >= d.at - 2000)) return null;
    if (!(await inChat({ head, tail: tailKey(text), mid: midKey(text) })) || claimed.has(d.at) || ctx?.late) return null;   // 배경 HTML 같은 글이 주사위를 가져가지 않게
    claimed.add(d.at);
    const rec = pending && pending.at <= d.at + 2000 ? pending : { at: d.at, startAt: d.at, aux: false, model: "", inTok: 0, firstAt: 0, lastAt: 0 };
    pending = null; commit(rec, head, text); rec.done = true; save();
    return rec;
  }
  // 보조 호출 장부(2.1.4): 이 메인 요청부터 다음 메인 요청 전까지 나간 보조 호출을 이 응답 기록에 작업별로 더한다
  let auxBuf = [], unAux = null;
  function noteSide(e) {
    if (!callShow || bard()) return;
    const rec = pending;
    if (!rec) { auxBuf.push(e); if (auxBuf.length > 200) auxBuf.shift(); return; }
    rec.side = mergeSide(rec.side, e);
    if (rec.id) save();
  }
  let unwatch = null, relastTimer = null, relasting = false;
  async function relast() {
    if (relasting || typeof api.removeRisuReplacer !== "function") return;
    relasting = true;
    try { await api.removeRisuReplacer("beforeRequest", beforeRequest); await api.addRisuReplacer("beforeRequest", beforeRequest); } catch { /* 순서만 못 바꿈 */ } finally { relasting = false; }
  }
  beforeRequest[Symbol.for("dusk.lastHook")] = true;   // 장기기억의 맨 뒤 훅(data/lasthook.js)과 서로 밀어내지 않게
  async function hook() {
    if (hooked || !supported()) return hooked;
    try {
      if (typeof api.addRisuReplacer === "function") { await api.addRisuReplacer("beforeRequest", beforeRequest); try { await api.addRisuReplacer("afterRequest", onAfter); } catch { /* 예전 호스트 */ } }
      if (typeof api.addRisuScriptHandler === "function") { onOutput.duskTag = onDisplay.duskTag = "turninfo"; await api.addRisuScriptHandler("output", onOutput); await api.addRisuScriptHandler("display", onDisplay); }
      hooked = true; ensure().catch(() => {});   // 12-23: 기록을 미리 읽어 첫 답이 기다리지 않게
      unAux ??= onAux(noteSide);
      // 요청 훅은 등록 순서대로 불린다. Dusk의 다른 훅(장기 기억 등)이 나중에 붙어도 최종 프롬프트를 보도록 잠시 뒤 맨 뒤로 다시 단다.
      setTimeout(() => relast(), 5000);
      // 2.1.4: 애드온(장기 기억 등)은 5초보다 늦게 붙을 수 있다 → 다른 beforeRequest 훅이 붙을 때마다 다시 맨 뒤로(입력 내역이 최종 프롬프트를 세게)
      // 신고 #305: 장기 기억의 맨 뒤 훅(캐시 맞춤·옛 대화 자르기)도 LAST 표시라 예전엔 무시했다 → 어느 쪽이 마지막인지 정해지지 않아 자르기 전 글로 '앞부분 같음'을 셌다.
      //   이제 그 훅이 다시 붙어도 호출 표시가 그 뒤로 간다(맨 뒤 훅은 LAST 표시인 이 훅을 무시하므로 서로 밀어내지 않는다)
      if (typeof watchReplacers === "function" && !unwatch) unwatch = watchReplacers((type, fn) => { if (type === "beforeRequest" && fn !== beforeRequest) { clearTimeout(relastTimer); relastTimer = setTimeout(() => relast(), relastMs); } });
    } catch (e) { log("훅 등록 실패", e?.message ?? e); }
    return hooked;
  }
  async function start() { await loadBoxTone(api); diceShow = await loadDiceShow(api); callShow = await loadCallShow(api); cacheAlert = await loadCacheAlert(api); if (supported() && (diceShow || callShow || cacheAlert || layout)) await hook(); return supported(); }
  async function setCacheAlert(v) { cacheAlert = !!v; await api.pluginStorage.setItem(CACHE_ALERT_KEY, cacheAlert ? "on" : "off"); if (cacheAlert) await hook(); return cacheAlert; }
  async function setDiceShow(v) { diceShow = !!v; await api.pluginStorage.setItem(DICE_SHOW_KEY, diceShow ? "on" : "off"); if (diceShow) await hook(); return diceShow; }
  async function setCallShow(v) { callShow = !!v; await api.pluginStorage.setItem(CALL_SHOW_KEY, callShow ? "on" : "off"); if (callShow) await hook(); else { stopTick(); chipRemove(); } return callShow; }
  return { start, cacheLog: () => cacheLog.slice(), setCacheAlert, isCacheAlert: () => cacheAlert, setDiceShow, setCallShow, isDiceShow: () => diceShow, isCallShow: () => callShow, supported, beforeRequest, onOutput, onDisplay, settle, current: () => pending };
}
