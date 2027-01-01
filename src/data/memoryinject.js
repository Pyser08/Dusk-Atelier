// 장기기억 주입 훅: 요청 사본에만 [Dusk Memory] 블록을 넣는다(저장 데이터 불변).
// 0.3.75 영어 출력(#36): 기억 블록은 한국어로 쌓이지만, 응답은 영어로 쓰라고 못박는다(기억 낱말을 영어로 옮겨 쓰게)
export const LANG_NOTE_EN = "[Language] The memory notes above may be written in Korean. Write your reply entirely in English; translate names of places, items and feelings from the notes naturally, and keep character names as they appear in the story.";
// 12-13 프로필·기억을 본문이 설명하듯 읊는 문제(사용자 제보): 쓰는 법을 기억 글 끝에 못박는다. 고정 글이라 캐시에 영향 없음. 본체와 함께 쓰는 engine/memoryinject.js는 그대로
export const SHOW_NOTE = "[How to use these notes] They are for you, not for the reader. Let traits, feelings and past events come through only in what characters do, say and notice in this scene. Never recite, list or explain a profile or a past event in narration or dialogue, and never reuse the wording of these notes. Weak points, sensitive spots, wounds, fears, secrets and desires are hinted at by default: a pause, a flinch, a changed subject. Neither the narrator nor a character names or explains them unless the scene truly needs it (someone asks, finds out, or chooses to confess). When a fact matters, get it right, but put it in the scene's own words.";
const showNote = (text) => (text ? `${text}\n${SHOW_NOTE}` : text);
export const LANG_NOTE_JA = "[Language] The memory notes above may be written in Korean. Write your reply entirely in Japanese; translate names of places, items and feelings from the notes naturally, and keep character names as they appear in the story.";   // 12-31 일본어 출력
const LANG_NOTES = { en: LANG_NOTE_EN, ja: LANG_NOTE_JA };
const langNote = (text, lang) => (text && LANG_NOTES[lang] ? `${text}\n${LANG_NOTES[lang]}` : text);
import { bridgeScores, isForeignBody, replyLang } from "../engine/bodylang.js";
import { folderWhen } from "../engine/scenenow.js";
import { createMainGate, hasMemo } from "../engine/maincall.js";
import { modulesOf } from "./castlore.js";
import { stageOf } from "../engine/breakcause.js";
import { createCacheLayout } from "./cachelayout.js";
import { coreSection } from "../engine/coresection.js";
import { setRisuSubPdf } from "./wikipdf.js";
import { rippleSection } from "../engine/ripple.js";   // 사건의 여파
import { routineSection, partOf } from "../engine/routine.js";   // 인물의 하루
import { chanceSection, chanceLevel, isTense } from "../engine/chance.js";   // 우연한 일
import { isHotText as hotWords } from "../engine/recorder.js";
import { arcSection } from "../engine/arc.js";   // 좌절·전환점·화면 밖 계획
import { grainSection, grainLevel } from "../engine/grain.js";
import { ensureGrain } from "./grain.js";
import { plusOpts, storySection, contradictionsOf, plusOf } from "../engine/storyplus.js";
import { cleanForMemory, cleanForRecall, dropThinking, stripProviderTraces } from "../engine/cleantext.js";
import { saidOnly } from "../engine/saidonly.js";
import { logFailure, logEvent } from "./memlog.js";
import { extractMessageText, isUserMessage } from "../engine/chattext.js";
import { buildBlock, insertBlock, injectVerdict, upsertLoreEntry, PLACEHOLDER } from "../engine/memoryinject.js";
import { scaleBlock, wikiAware } from "../engine/memoryscale.js";
import { userCycleSection } from "../engine/usercycle.js";
import { nsfwSection, sceneHeated } from "../engine/nsfwprofile.js";
import { adultView } from "../engine/usernsfw.js";
import { personaInfo } from "./profileseed.js";
import { genreSection } from "../engine/genrelore.js";
import { readGenreOpt } from "./genrelore.js";
import { driveSection, seeded } from "../engine/scenedrive.js";
import { nsfwByName } from "./nsfwturn.js";
import { lifeSection, humanSection, lustOfName, hotActors, lifeView, docByName, lustMode, driveFor } from "../engine/nsfwlife.js";
import { guideInject } from "../engine/guides.js";   // 묘사 정확도 지침(심리학·해부학) — 필요할 때만
import { GUIDES } from "./guidelib.js";
import { quirkInject } from "../engine/quirks.js";
import { scopeRule } from "../engine/romancescope.js";   // 0.4.0 버릇 교정: 실제 반복된 버릇만 다음 턴 지시
import { heartInject } from "../engine/heartinject.js";   // 0.4.0 마음 충돌(섞인 감정·겉과 속) — 기억 블록 안, 충돌 있을 때만   // addon-rebuild: 척도 표기·기록 시점·정리 노트 기준(애드온 전용)
import { stateText } from "../engine/storytime.js";
import { extraSection, mentionsOf } from "../engine/memextra.js";
import { fertilitySection } from "../engine/fertility.js";
import { sceneOf, inputWeather } from "../engine/scenepanel.js";
import { weatherLine } from "../engine/weather.js";
import { calSection } from "../engine/storycal.js";
import { raceSection } from "../engine/races.js";   // 0.3.22 기후·예보(장면 상태창 켜졌을 때)   // 0.3.22 소문·목표·세계·흔적·근황·@인물
import { applyLore, loreTokens } from "../engine/memorylore.js";
import { capBlock, PART_NAMES, tailCap } from "../engine/blockcap.js";   // 12-11 상한을 블록 전체(부가 칸 포함)에
import { loadReconciled } from "./memoryload.js";
import { folderIdOf } from "./memorystore.js";
import { chatKeyOf } from "../engine/chatkey.js";
import { untail } from "../engine/gemtail.js";
import { createGemTail } from "./gemtail.js";
import { dropSystem, liftSystem } from "./rolecells.js";
import { estimateTokens } from "../engine/tokens.js";
import { forecastBreak } from "../engine/breakforecast.js";
import { trimCovered, trimSaved, storyBlock, storyIndex, turnsAfter, cutUntil, CUT_EARLY, soloCut, firstInRequest, slidFront, needContext, roomSay, memoIds, chatTokens, tokensOf, CUT_LIMIT, CUT_FULL, STORY_MARK } from "../engine/historytrim.js";
// 위키 훅(pot cleanContent)과 같은 정리: 글 앞뒤 공백 제거(여러 번 해도 같음). 바뀐 칸만 새 객체
const trimPart = (p) => (p && typeof p === "object" && typeof p.text === "string" && p.text !== p.text.trim() ? { ...p, text: p.text.trim() } : p);
export function trimAll(list) {
  if (!Array.isArray(list)) return list; let ch = false;
  const out = list.map((m) => { if (typeof m?.content === "string") { const t = m.content.trim(); if (t !== m.content) { ch = true; return { ...m, content: t }; } return m; }
    if (Array.isArray(m?.content)) { const c = m.content.map(trimPart); if (c.some((p, i) => p !== m.content[i])) { ch = true; return { ...m, content: c }; } } return m; });
  return ch ? out : list;
}
const isStory = (m) => m?.role === "system" && typeof m.content === "string" && m.content.startsWith(STORY_MARK);
import { loadPrimaryUserName } from "./usernames.js";
import { parseDay, annotateDates, annotateBlock } from "../engine/reldate.js";
import { storyDateFromText } from "../engine/pot/cycle-tracking.js";
import { buildChunks, lexScores, rrf, mixRank, timeBoost, asksTime, sceneDates, assemble, RAW_TITLE } from "../engine/rawrecall.js";
import { readChar, readChat, readCharNow } from "./apiread.js";
import { restoreCuts, hasNoteTag } from "../engine/loreguard.js";
import { autoFitDefault, liftPostDefault } from "../engine/cachedefaults.js";
import { collectCbsReferenceContext } from "../engine/pot/cbs-source.js";
import { evaluateCbsVisibility } from "../engine/pot/cbs-visibility.js";

// 12-10 캐시: [Dusk.memory] 자리표시자가 대화보다 앞(시스템 프롬프트 등)에 있으면 매 턴 바뀌는 기억 블록이 그 자리에 들어가 그 뒤 전체가 매 턴 캐시를 잃는다(캐시 맞춤도 못 옮김)
// (engine/memoryinject.js는 코어와 같이 쓰는 모듈이라 새 함수를 넣으면 옛 코어에서 없는 함수가 된다 → 여기 둔다)
export function placeholderBeforeChat(messages) {
  const list = Array.isArray(messages) ? messages : [];
  const has = (m) => (typeof m?.content === "string" ? m.content : Array.isArray(m?.content) ? m.content.map((p) => (typeof p === "string" ? p : p?.text ?? "")).join("") : "").includes(PLACEHOLDER);
  const ph = list.findIndex(has); if (ph < 0) return false;
  const chat = list.findIndex((m) => m?.role === "assistant" || (m?.role === "user" && !has(m)));
  return chat >= 0 && ph < chat;
}
// onRequest: 메인 모델 요청 직전에 부른다(기다리지 않음). 러너가 '다음 입력 때 직전 응답 확정'을 시작하는 데 쓴다.
// 2.2.2 의미 검색 질의: 사용자의 마지막 말이 중심이다(직전 응답까지 섞으면 질문의 뜻이 흐려진다). 말이 아주 짧으면 직전 응답 끝부분을 조금 붙인다.
const bodyOf = (m) => isUserMessage(m) ? extractMessageText(m) : dropThinking(extractMessageText(m));   // 12-12 생각 글 속 이름·날짜는 이야기가 아니다
function semQuery(msgs, minLen = 40) {
  const txt = (m) => cleanForMemory(isUserMessage(m) ? saidOnly(extractMessageText(m)) : stripProviderTraces(extractMessageText(m)));   // 2.2.4 태그·생각 글 빼고 찾기
  let u = -1; for (let i = msgs.length - 1; i >= 0; i--) if (isUserMessage(msgs[i])) { u = i; break; }
  const last = u >= 0 ? txt(msgs[u]).trim() : "";
  if (last.length >= minLen || u < 1) return last || msgs.slice(-2).map(txt).join("\n");
  return txt(msgs[u - 1]).slice(-400) + "\n" + last;
}
// 11-30: 토큰 절약 모드(2.2.4)를 없앴다 — 예전에 저장된 saver 값은 보지 않는다. 옛 대화 빼고 보내기는 기본 켜짐(끈 사람만 false)
const isoDay = (w) => { const d = parseDay(w); return d ? d.toISOString().slice(0, 10) : ""; };
export const effectiveInject = (s) => s ?? {};
// 12-09 옛 대화 자르기: 채팅별 지금 경계(heldUntil)·리스가 정한 한도(learnedLim)·경계별로 얼린 줄거리 블록(storyMemo)
const cap30 = (m) => { while (m.size > 30) m.delete(m.keys().next().value); };
const trimMemo = new Map();   // 신고 #50 B1: 채팅 → { until, limit } (시간 제한에 걸린 경계의 확인 개수)
export const NOTES_HEAD = "[Dusk Memory — scene notes]";
export const HELD_KEY = "dusk-trim-held", LEARN_MIN = 2000, STORY_SAVE_MAX = 200000;   // 12-10 자른 경계 저장 · 배울 수 있는 가장 작은 한도(설정 최소값과 같음)
// Gemini 본문으로 바꿨을 때 마지막 칸이 model인지: 맨 앞 system들은 시스템 지시로 빠지고, 그 뒤 system은 user로 들어간다(리스·컵케이크). 빈 글은 빠진다
export function endsModel(list) {
  let lead = true, last = "";
  for (const m of list ?? []) {
    if (m?.role === "system" && lead) continue; lead = false;
    const has = typeof m?.content === "string" ? !!m.content.trim() : Array.isArray(m?.content) ? m.content.length > 0 : false;
    if (!has && !m?.multimodals?.length) continue;
    last = m.role === "assistant" || m.role === "model" ? "model" : "user";
  }
  return last === "model";
}
export function createMemoryInjector(api, { store, prep = null, storyNow = null, onRequest = null, embedder = null, rerank = null, composeWait = 12000, hookWait = null, log = (...a) => console.log("[Dusk 기억]", ...a) } = {}) {
  let last = null, mode = "none";
  const tailOpts = { log, onStuck: (key, tok) => logEvent({ kind: "info", area: "Gemini 캐시", title: `내 말 뒤에 매 턴 바뀌는 큰 글(약 ${tok.toLocaleString()}토큰)이 있어 Gemini 4 캐시가 매 턴 안 맞아요`, detail: { 고치기: "장기 기억 홈 옵션의 ‘Gemini 4: 내 말 뒤 바뀌는 글 앞으로’를 켜거나, 프리셋에서 그 로어북을 내 말 앞(깊이 1 이상)으로 옮겨 주세요", 채팅: key } }) };   // 11-30 RisuBard 모델 프리셋 Gemini 캐시 맞춤
  const makeTail = (f) => { const t = f(api, { ...tailOpts, onError: (e) => { if (t === gemTail) self.onTailError?.(e); } }); return t; }; let gemTail = makeTail(createGemTail);   // 12-13 캐싱 애드온이 켜지면 useTail로 갈아 끼운다(data/cacheslot.js)
  // 12-09 캐시 불안정: 호출 표시(turninfo)도 요청 순서를 바꿨는데(바뀌는 블록을 마지막 말 뒤로·하이파 분리) 두 훅의 앞뒤가 정해져 있지 않고
  // 모델 이름을 아는지에 따라 켜졌다 꺼졌다 해 턴마다 모양이 달라졌다 → 장기기억이 있으면 순서는 캐시 맞춤 한 곳(runFit)에서만 정한다
  const cacheLayout = createCacheLayout(api, { log });
  globalThis.__duskFitOwner = () => gemTail.fitOn?.() !== false;

  async function current() {
    const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex();
    if (!(ci >= 0) || !(ti >= 0)) return null;
    const character = await readChar(api, ci), chat = await readChat(api, ci, ti);   // 점검 보고(#83) 2-2: 읽기 전용 → 공유 캐시(3초)
    return character && chat ? { ci, ti, character, chat } : null;
  }
  // 기억 강화: 이번 요청에 실제로 들어간 기록의 사용 횟수(u)와 마지막 사용 위치(lu)를 올린다. 요청을 막지 않게 기다리지 않는다.
  function markUsed(character, chat, ids, count) {
    const set = new Set(ids);
    // 신고 #320-25: 이 횟수만으로 폴더를 통째로 저장하지 않는다 → 답이 온 뒤 기록을 저장할 때 함께(memorystore3 touchFolder)
    (store.touchFolder ?? store.updateFolder)(String(character.chaId), chatKeyOf(chat), (f) => {
      for (const p of Object.values(f.people ?? {})) for (const r of p.records ?? []) if (set.has(r.id) && (r.lu ?? -99) < count - 2) { r.u = (r.u ?? 0) + 1; r.lu = count; }
    }).catch((e) => log("사용 기록 실패", e?.message ?? e));
  }
  // 블록을 만든다. 주입하지 않으면 text가 빈 글이고 reason에 이유 코드가 들어간다(화면에서 "왜 빠졌는지" 보여 주는 용도).
  let stage = { load: null, embed: null, build: null };   // 마지막 compose 단계별 걸린 시간(ms, null = 그 단계까지 못 감)
  async function compose({ character, chat }, { focus = null, mark = true, wikiTail = 0, prebuild = false } = {}) {
    const none = (reason) => ({ text: "", manifest: null, position: null, reason });
    const idx = await store.getIndex();
    appendOn = idx.settings?.inject?.appendCache !== false;   // 12-01 Gemini 4 이어붙이기(기본 켬)
    fixedFrontOn = idx.settings?.inject?.fixedFront !== false;   // 12-12 고정 system 지침을 대화 앞으로 + 봇별 지문 기억(설정, 기본 켬)
    cellDiffOn = false;   // 12-15 사용자 결정: '바뀐 줄만(시험)' 토글은 없앰(자동 맞춤과 겹침) — 예전에 켜 둔 값도 쓰지 않는다   // 12-12 시험: 매 턴 조금 바뀌는 프리셋·로어북 글은 바뀐 줄만(기본 꺼짐)
    autoFitOn = autoFitDefault(idx.settings?.inject);   // 12-15 자동 맞춤(사용자 결정: 기본 켬 — 직접 끄거나 필요한 이어붙이기·학습식 유동 지침을 끄면 꺼짐)
    liftPostOn = liftPostDefault(idx.settings?.inject);   // 12-10 내 말 뒤 바뀌는 큰 칸을 내 말 앞으로 — 직접 정하지 않았으면 자동 맞춤을 따라감(연동)
    pdfOn = idx.settings?.inject?.geminiPdf === true;   // 12-06 Gemini 3 PDF 모드(글자 층, 기본 꺼짐, 홈 빠른 설정)
    setRisuSubPdf(idx.settings?.inject?.wikiPdf === true);   // 12-06 장기기억 PDF(보조 모델)
    try { gemTail.setKeepAlive?.(idx.settings?.inject?.keepAlive); } catch (e) { log("캐시 유지 설정 건너뜀", e?.message ?? e); }   // 12-18 캐시 유지 핑(기본 꺼짐)
    if (idx.settings.backend === "off") return none("backend-off");
    if (idx.settings.inject.on === false) return none("inject-off");
    if (idx.bots[String(character.chaId)]?.on === false) return none("bot-off");
    if (idx.chats?.[`${character.chaId}::${chatKeyOf(chat)}`]?.on === false) return none("chat-off");   // 신고 #50 건의: 채팅별 끔
    const msgs = chat.message ?? [];
    const T0 = Date.now(); stage = { load: null, embed: null, build: null };   // 12-16 문의: 기억이 아주 많을 때 12초 넘는 단계 찾기(진단·루네용)
    const folder = await loadReconciled(store, character.chaId, chatKeyOf(chat), msgs);  // 읽기 시점 대조(저장 안 함)
    stage.load = Date.now() - T0;
    const userTurns = msgs.filter(isUserMessage).length;
    const verdict = injectVerdict(folder, idx.settings.inject, userTurns);
    const notesOnly = !verdict.ok && verdict.reason === "no-memory" && (folder?.lore?.add ?? []).some((n) => n.on !== false);  // 내가 쓴 로어만 있어도 넣는다
    if (!verdict.ok && !notesOnly) return none(verdict.reason);
    let now = ""; try { const s = await storyNow?.(character.chaId, chatKeyOf(chat)); now = s ? stateText(s) : ""; } catch { now = ""; }
    const rx = prep ? await prep.entriesFor(character, chat) : [];  // v1.8.1 정규식 전처리: 임베딩·키워드 질의 글에서 군더더기 제거
    const tail = msgs.slice(-2).map((m) => rx.length ? prep.apply(bodyOf(m), rx) : bodyOf(m)).join("\n");
    let sem = null;  // 임베딩이 켜져 있으면 의미 유사도로 기억 고르기를 돕는다(실패하면 기존 방식 그대로)
    const T1 = Date.now(); try { if (embedder && idx.settings.inject.plus !== false) sem = await embedder.scores(folderIdOf(character.chaId, chatKeyOf(chat)), folder, semQuery(msgs, idx.settings.inject.semQueryMin ?? 40)); } catch { sem = null; }
    stage.embed = Date.now() - T1;
    const inj0 = effectiveInject(idx.settings.inject);
    // 12-04 연애·모순: 성인 장면 줄은 '성인 장면에도 적용'이 켜져 있고 이 채팅에 성인 프로필이 있을 때만(성인 기능을 안 쓰는 채팅엔 안 넣는다)
    const inj = { ...inj0, contra: { ...(inj0.contra ?? {}), adultOn: inj0.contra?.adult !== false && Object.keys(folder?.nsfw ?? {}).length > 0 } };
    // 0.3.22 @인물 고정 회상: 내 마지막 말의 @이름은 장면에 있는 인물처럼 기억을 넣는다
    const chars = Object.values(folder?.wiki?.documents ?? {}).filter((d) => d?.type === "Character");
    const pinned = (() => { for (let i = msgs.length - 1; i >= 0; i--) if (isUserMessage(msgs[i])) return mentionsOf(saidOnly(extractMessageText(msgs[i])), chars); return []; })();
    const focus2 = pinned.length ? [...(focus ?? []), ...pinned] : focus;
    // 요약 기록의 날짜: 기록이 속한 장면보다 글에 적힌 날짜가 더 늦으면 그 날짜(새 장면이 안 생긴 다음 날 말에 앞 장면 날짜가 붙던 문제). 저장된 기록은 바꾸지 않는다
    const dateAt = (() => { const sc = (folder?.scenes ?? []).filter((x) => !x.orphan && Number.isInteger(x.at)); if (sc.length < 2) return null;
      const from = Math.max(0, msgs.length - 3000), list = []; for (let i = from; i < msgs.length; i++) list.push({ mi: i, text: bodyOf(msgs[i]) });
      const d = sceneDates(sc, list, { isoOf: isoDay, textDate: storyDateFromText }); return (at) => d.get(at) ?? ""; })();
    const T2 = Date.now(); const built = buildBlock(folder, { dateAt, messageCount: msgs.length, recentText: tail, settings: inj, messages: msgs, focus: focus2, storyNow: now, sem, semMin: embedder?.cfg().minSim });
    stage.build = Date.now() - T2;
    if (built.text) built.text = scaleBlock(built.text, { coveredAt: Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : -1, messageCount: msgs.length });
    // 어제·지난달 같은 말에 실제 날짜를 붙인다 — 내가 때를 물을 때만(늘 붙이면 목록을 묻는 질문의 답이 한 가지로 좁아졌다). absDates: false 끔 · "always" 늘
    const dateOn = inj.absDates === "always" || (inj.absDates !== false && asksTime(semQuery(msgs, 0)));
    if (built.text && dateOn) built.text = annotateBlock(built.text);
    if (built.manifest && sem) built.manifest.sem = sem.size;
    // 2.2.2 원문 회상: 임베딩이 켜져 있으면 지난 대화 원문에서 지금 글과 관련 있는 조각을 날짜와 함께 덧붙인다(요약 기억이 놓친 사실을 받친다).
    if (built.text && embedder && idx.settings.inject.raw !== false && idx.settings.inject.plus !== false) {
      try { const q0 = semQuery(msgs, idx.settings.inject.rawQueryMin ?? 0);
        const r = await rawRecall(folder, msgs, character, chat, q0, { ...inj, dateOn, ...(prebuild ? { rawRerank: false } : {}) }); if (r) { built.text += "\n" + r.text; if (built.manifest) { built.manifest.included.push({ kind: "raw", tokens: r.tokens, count: r.count }); built.manifest.tokens = (built.manifest.tokens ?? 0) + r.tokens; } } } catch (e) { log("원문 회상 건너뜀", e?.message ?? e); logFailure({ area: "원문 회상", title: "지난 대화 원문 조각을 넣지 못했어요", error: e, fallback: "원문 조각 없이 기억만 넣었어요", ctx: { 메시지: msgs.length } }); }
    }
    // addon-rebuild: 이 채팅 성인 프로필(folder.nsfw) — 최근 글에 나온 인물만 짧게(Erosync 대신)
    // 기억 블록이 비어 있어도(새 채팅·기록 전) 성인 프로필·사람다움·몸 상태·장면 계획은 넣는다(예전엔 블록이 비면 다 빠졌다)
    const parts = [];   // 12-11: 부가 칸은 모았다가 상한(capTokens) 안에서만 붙인다
    const lustM = lustMode(idx.settings.inject?.lustMax);   // 12-13 성욕이 가득 찼을 때: 끄기·간접적으로 전달·이벤트 발생
    if (folder) { try {
      let adultF = folder;
      const add = (x, id) => { if (x) parts.push({ id, text: x }); };
      const recent = msgs.slice(-4).map(bodyOf).join("\n");
      // 1:1 봇은 자기 이름을 잘 안 써서 이름 찾기만으론 빠졌다 → 기억 블록에 든 인물·봇 캐릭터도 장면 인물로
      const present = [...(built.manifest?.included ?? []).filter((x) => x.kind === "person").map((x) => x.name), character?.name].filter(Boolean);
      { const low0 = recent.normalize("NFKC").toLowerCase(), inScene = Object.values(folder?.wiki?.documents ?? {}).filter((d) => d?.type === "Character" && (present.includes(d.title) || [d.title, ...(d.aliases ?? [])].some((n) => String(n ?? "").length >= 2 && low0.includes(String(n).normalize("NFKC").toLowerCase()))));
        // 신고 #382: 나는 화면에서 고치는 유저 칸으로(engine/usernsfw.js). 켠 뒤 첫 요청에는 아직 내 이름을 몰라서 먼저 읽는다
        if (folder.nsfw || folder.userAdult) await personaInfo(api, chat).catch(() => null);
        adultF = adultView(folder);
        add(nsfwSection(adultF, recent, 4, { present, full: sceneHeated(recent, lustM !== "off" ? inScene.map((d) => lustOfName(folder, d.title)) : []) }), "nsfw"); }   // 12-11 성인 프로필 줄은 성적인 장면에서만, 성적 욕망·이상성향은 늘
      add(userCycleSection(folder), "cycle");
      // 사람다운 항목·몸과 마음 상태(엔진 계산) — 최근 글에 이름이 나온 인물 + 장면 인물
      { const low = recent.normalize("NFKC").toLowerCase();
        const here = [...present, ...Object.values(folder?.wiki?.documents ?? {}).filter((d) => d?.type === "Character" && [d.title, ...(d.aliases ?? [])].some((n) => String(n ?? "").length >= 2 && low.includes(String(n).normalize("NFKC").toLowerCase()))).map((d) => d.title)];
        const arcOn = idx.settings.inject?.arc !== false, arcTurn = Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : msgs.length;
        add(coreSection(folder, here, { arc: arcOn }), "core");   // 2.4.0 기본 성격(요약·기질·가치·성향) — 정리 노트가 빼도 메인 모델이 보게
        if (arcOn) { try { add(arcSection(folder, { present: here, turn: arcTurn, recent, off: idx.settings.inject?.offscreen !== false }), "arc"); } catch (e) { log("전환점 줄 건너뜀", e?.message ?? e); } }
        { const lv = grainLevel(idx.settings.inject?.grain); if (lv !== "off") { try { await ensureGrain(api, store, folder, { chaId: String(character.chaId), chatId: chatKeyOf(chat), name: character?.name ?? "", level: lv, userTurns, at: arcTurn }); add(grainSection(folder, { present: here, turn: arcTurn, level: lv }), "grain"); } catch (e) { log("이번 판의 결 건너뜀", e?.message ?? e); } } }
        add(humanSection(folder, here), "human");
        try { add(heartInject(folder, { present: here, text: recent, turn: Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : msgs.length, key: `${character?.chaId ?? ""}|${chatKeyOf(chat)}`, on: idx.settings.inject?.heart !== false, user: idx.settings.inject?.meDoc === true }), "heart"); } catch (e) { log("마음 줄 건너뜀", e?.message ?? e); }
        add(scopeRule(idx.settings.inject?.romance), "scope");   // 연애 범위: 꺼진 조합을 고정 문장 한 줄로(설정이 같으면 매 턴 같은 글)
        try { add(quirkInject(msgs.slice(-14).map((m) => ({ user: isUserMessage(m), text: bodyOf(m) })), { key: `${character?.chaId ?? ""}|${chatKeyOf(chat)}`, turn: msgs.length, lore: [...(character.globalLore ?? []), ...(chat.localLore ?? [])].map((l) => l?.content ?? "").join("\n").slice(0, 20000), on: idx.settings.inject?.quirks !== false }), "quirk"); } catch (e) { log("버릇 교정 건너뜀", e?.message ?? e); }
        // 0.4.0 성적 취향 장르 로어: 장면 인물의 성적 욕망·이상성향에 맞는 장르 방향(맞는 게 없으면 안 넣음)
        try { add(genreSection(adultF, here, await readGenreOpt(api)), "genre"); } catch (e) { log("장르 로어 건너뜀", e?.message ?? e); }
        if (Number.isInteger(folder?.cursor?.at)) add(lifeSection(folder, here, folder.cursor.at, 4, lustM), "life");
        { const t = Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : msgs.length, g = idx.settings.guides ?? {};
          const people = [...new Set(here)].map((n) => { const d = docByName(folder, n); const v = d ? lifeView(folder, d, t) : null; return d ? { name: d.title, v: v && lustM === "off" ? { ...v, lust: 0 } : v } : null; }).filter(Boolean);
          add(guideInject(GUIDES, { key: `${character?.chaId ?? ""}|${chatKeyOf(chat)}`, people, text: recent, turn: t, cfg: { on: idx.settings.inject?.guides !== false, off: g.off ?? [], custom: g.custom ?? [] } }), "guide"); }
        const when = folderWhen(folder);
        if (idx.settings.inject?.ripple !== false) { try { add(rippleSection(folder, { present: here, recent, turn: arcTurn, when }), "ripple"); } catch (e) { log("여파 줄 건너뜀", e?.message ?? e); } }
        add(fertilitySection(folder, here, Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : msgs.length, when), "fertility");
        add(extraSection(folder, { present: here, recent, turn: Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : msgs.length, when, pinned, docs: chars, world: idx.settings.inject?.world === true, status: idx.settings.inject?.status !== false, outfit: idx.settings.inject?.outfit !== false }), "extra");
        // 2.4.0 새 기능(뒷이야기 복선·다음 행동·주사위·모순 풀기·사람다움). 주사위만 매 턴 바뀌고, 같은 턴을 다시 보내면 같은 값(턴 고정 난수)
        try { const turnNo = Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : msgs.length, po = plusOpts(idx.settings.inject ?? {});
          const sp = storySection(folder, po, { present: here, turn: turnNo, rng: seeded(`plus|${character?.chaId ?? ""}|${chatKeyOf(chat)}|${msgs.length}`), conflicts: contradictionsOf(folder, { turn: turnNo }) });
          if (sp.text) add(sp.text, "story");
          // 같은 턴 주사위가 이미 저장돼 있으면(다시 보내기·재생성) 폴더를 다시 쓰지 않는다 — 큰 채팅에서 요청마다 저장하면 느려짐
          for (const d of sp.dice) d.reply = msgs.length;   // 이 주사위 결과가 담길 답변 자리(그 답변을 기록한 뒤에 계획을 치운다)
          const newDice = sp.dice.filter((d) => !(folder?.extra?.plus?.dice ?? []).some((x) => x.turn === d.turn && (x.name ?? x.a) === (d.name ?? d.a)));
          if (newDice.length) store.updateFolder(String(character.chaId), chatKeyOf(chat), (f) => { f.extra ??= {}; const pl = plusOf(f.extra); for (const d of sp.dice) if (!pl.dice.some((x) => x.turn === d.turn && (x.name ?? x.a) === (d.name ?? d.a))) { pl.dice.push(d); while (pl.dice.length > 30) pl.dice.shift(); } }).catch(() => {});
        } catch (e) { log("새 기능 블록 건너뜀", e?.message ?? e); }
        // 11-21: 엔진 예보가 먼저, 유저가 입력으로 날씨를 바꾸면 그날은 그걸 따른다(저장해서 상태창·다음 요청도 같은 값)
        { const lastUser = [...msgs].reverse().find((m) => isUserMessage(m));
          const iw = lastUser ? inputWeather(saidOnly(extractMessageText(lastUser)), when) : null;
          if (iw && (folder.extra?.weather?.w !== iw.w || !folder.extra?.weather?.user)) { folder.extra = { ...(folder.extra ?? {}), weather: iw };
            store.updateFolder(String(character.chaId), chatKeyOf(chat), (f) => { f.extra = { ...(f.extra ?? {}), weather: iw }; }).catch(() => {}); } }
        { let sc = null; try { sc = sceneOf("", folder, { seed: `${character.chaId}|${chatKeyOf(chat)}`, hint: [character.name, String(character.desc ?? "").slice(0, 1500)].join(" ") }); } catch { sc = null; }
          if (sc?.forecast && idx.settings.inject?.scenePanel !== false) add(weatherLine(sc.forecast, sc.climate), "weather");
          // 세계가 굴러가는 느낌: 인물의 하루(새로 만날 때만) · 우연한 일(드물게 한 턴만). 성인·긴장 장면, 큰 사건 직후엔 쉰다
          try {
            const last = msgs.findLastIndex((m) => isUserMessage(m)), userText = last >= 0 ? extractMessageText(msgs[last]) : "", before = msgs.slice(Math.max(0, last - 2), Math.max(0, last)).map(bodyOf).join("\n"), near = [before, userText].join("\n");
            const hot = hotWords(near) || sceneHeated(near, []), key = `${character?.chaId ?? ""}|${chatKeyOf(chat)}`, count = last + 1;
            const fresh = (x) => Number.isInteger(x?.at) && arcTurn - x.at <= 6;
            const busy = Object.values(folder?.arc?.p ?? {}).some((p) => [...(p.set ?? []), ...(p.turn ?? [])].some(fresh)) || (folder?.ripples ?? []).some((r) => r.lv >= 3 && fresh(r)) || parts.some((p) => p.id === "arc" && p.text.includes("\n- Offscreen, "));
            const newest = (folder?.scenes ?? []).filter((x) => !x.orphan).reduce((a, x) => Math.max(a, x.at ?? -1), -1);
            if (idx.settings.inject?.routine !== false && !hot && !isTense(near)) add(routineSection(folder, { present: here, clock: sc?.time, day: sc?.date, before, userText, sceneStart: newest >= 0 && newest === arcTurn, seed: folder?.grain?.seed ?? key }), "routine");
            add(chanceSection({ seed: key, count, level: chanceLevel(idx.settings.inject?.chance), recent: near, hot, busy, weather: sc?.weather ?? "", part: partOf(sc?.time) }), "chance");
          } catch (e) { log("하루·우연 줄 건너뜀", e?.message ?? e); }
          if (sc?.date && idx.settings.inject?.scenePanel !== false) add(calSection(folder?.extra, sc.date, sc.climate), "cal");   // 이야기 달력: 7일 안의 생일·기념일·약속·공휴일
          // 0.3.22 종족 체질(몸·생물학만) + 지금 발정·날씨 반응
          if (idx.settings.inject?.race !== false) { try { const h0 = sc?.forecast?.days?.[0]?.half?.find((x) => x?.now); add(raceSection(folder, here, { adult: true, iso: sc?.date ?? "", cal: sc?.climate?.mdays ? sc.climate : null, hemi: sc?.climate?.hemi ?? "N", weather: sc?.weather ?? "", temp: h0?.t ?? null, night: /밤/.test(String(sc?.time ?? "")) || (Number(String(sc?.time ?? "").split(":")[0]) >= 18) }), "race"); } catch {} } } }
      // 장면 판단 계획(Erosync 대신). 같은 턴을 다시 보내도 같은 계획이 나오게 턴 번호로 정한 난수
      const dv = driveSection(driveFor(folder?.drive, lustM), recent, { spont: (n) => nsfwByName(folder, n)?.sexual?.sexualSpontaneity ?? null, limitsOf: (n) => nsfwByName(folder, n)?.tags?.limits ?? [], random: seeded(`${folder?.drive?.turn ?? 0}|${msgs.length}`), present, lustOf: (n) => (lustM === "event" ? lustOfName(folder, n) : null), hot: lustM === "event" ? hotActors(folder) : [] });
      add(dv, "drive");
    } catch { /* 빼고 진행 */ } }
    { const memTok = built.text ? loreTokens(built.text) : 0, cb = capBlock(built.text, parts, tailCap(inj.capTokens, wikiTail)); built.text = cb.text;   // 12-11 꼬리 합계: 위키 꼬리만큼 뺀다(상한을 낮췄을 때만)
      if (built.manifest) { built.manifest.tokens = cb.tokens; if (wikiTail > 0) built.manifest.wikiTailTokens = wikiTail; built.manifest.memTokens = memTok; built.manifest.extraTokens = Math.max(0, cb.tokens - memTok);
        if (cb.dropped.length) built.manifest.capDropped = cb.dropped.map((d) => ({ ...d, name: PART_NAMES[d.id] ?? d.id })); } }
    const raw = built.text, manifest = built.manifest;
    let text = applyLore(raw, folder?.lore);  // 주입 로어 편집(줄 수정·숨김·내 로어)
    // 12-10 캐시: 기억 본문이 빈 턴(새 채팅·고를 기억 없음)엔 블록이 "[Sexual profile…"·"[Scene plan…" 등으로 시작해 Dusk 글로 못 알아봤다 →
    // 캐시 맞춤이 user 칸으로 안 옮겨 system 칸 그대로(system을 맨 앞으로 모으는 연결에선 시스템 프롬프트가 매 턴 바뀜), 요청 기록에서 메인 요청도 못 찾았다
    if (text && !text.startsWith("[Dusk")) text = `${NOTES_HEAD}\n${text}`;
    if (manifest && text !== raw) manifest.tokens = loreTokens(text); if (manifest && text) manifest.tokens = (manifest.tokens ?? 0) + loreTokens(SHOW_NOTE);
    if (mark && text && idx.settings.inject.plus !== false && manifest?.recordIds?.length) markUsed(character, chat, manifest.recordIds, msgs.length);
    return { text: langNote(showNote(text), replyLang(idx.settings.inject.lang, idx.settings.inject.lang === "auto" ? msgs.filter((m) => !isUserMessage(m)).slice(-5).map((m) => cleanForRecall(stripProviderTraces(extractMessageText(m)))) : [])), raw, manifest, position: idx.settings.inject.position, reason: text ? "" : "empty", coveredAt: Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : -1, trim: idx.settings.inject.trimOld !== false ? 1 : 0, limit: Math.max(8000, Number(idx.settings.inject.trimLimit) || CUT_LIMIT), inj: idx.settings.inject };
  }
  async function rawRecall(folder, msgs, character, chat, query, s) {
    if (!String(query ?? "").trim()) return null;
    const skip = Math.max(0, Number(s.rawSkip ?? 20)), lastUser = (() => { for (let i = msgs.length - 1; i >= 0; i--) if (isUserMessage(msgs[i])) return i; return -1; })();
    const upto = Math.max(0, Math.min(lastUser >= 0 ? lastUser : msgs.length, msgs.length - skip));   // 요청에 그대로 실리는 최근 대화·지금 말은 뺀다
    if (upto < 4) return null;
    const scenes = (folder?.scenes ?? []).filter((x) => !x.orphan && Number.isInteger(x.at)).sort((a, b) => a.at - b.at);
    const from = Math.max(0, upto - Math.max(200, Number(s.rawMaxMessages ?? 3000)));   // 아주 긴 채팅은 최근 3000개 메시지까지만 조각낸다(모바일 계산량)
    const rx = prep ? await prep.entriesFor(character, chat).catch(() => []) : [];   // 기록과 같은 사용자 정규식
    const list = []; for (let i = from; i < upto; i++) { const raw = isUserMessage(msgs[i]) ? saidOnly(extractMessageText(msgs[i])) : stripProviderTraces(extractMessageText(msgs[i])), t = cleanForRecall(rx.length ? prep.apply(raw, rx) : raw, { user: isUserMessage(msgs[i]) });   // 2.2.4 태그·생각 글을 빼고 조각낸다(넣는 토큰도 줄어듦)
      if (t.trim()) list.push({ text: t, who: isUserMessage(msgs[i]) ? "{{user}}" : String(character?.name ?? "{{char}}"), mi: i }); }
    // 11-30: 다음 장면 → 앞 장면 + 글에 적힌 날짜(날짜가 며칠 뒤로 잘못 붙던 문제)
    const dates = sceneDates(scenes, list, { isoOf: isoDay, textDate: storyDateFromText });
    const userName = s.rawUserName !== false ? await loadPrimaryUserName(api, { chat }) : "";   // 이름 통일(기본 켜짐): 찾기용 글에만 실제 이름
    const chunks = buildChunks(list, (mi) => dates.get(mi) ?? "", { userName });
    const fid = folderIdOf(character.chaId, chatKeyOf(chat));
    // 응답을 오래 붙잡지 않는다: 원문 벡터가 아직 없으면 1.5초만 기다리고(그 사이 만든 만큼만 쓴다) 나머지는 뒤에서 계속 만든다
    const sem = await embedder.rawScores(fid, chunks, query, { budgetMs: Number(s.rawBudgetMs ?? 1500) }).catch(() => null);
    // 12-31 영출·일출: 본문이 내 말과 다른 언어면 낱말이 하나도 안 겹친다 → 한국어 기록으로 찾아 그 기록이 나온 자리의 원문을 고른다. 같은 언어면 예전 그대로
    // 무게(다리 1·낱말 0.6)는 LoCoMo 0·1번에서 고르고 8·9번으로 확인(tools/locomo/crosslang.mjs). 임베딩 점수가 있으면 쓰지 않는다(함께 쓸 때를 재지 않았다 → 예전과 똑같이)
    const bridge = s.bridge !== false && !sem?.size && isForeignBody(chunks, query) ? bridgeScores(folder, chunks, query, { userNames: userName ? [userName] : [] }) : null, lexW = Number(s.rawLexWeight ?? 0.3);
    const fused = rrf([sem, lexScores(chunks, query), bridge], { k: Number(s.rawRrfK ?? 20), weights: [1, bridge?.size ? 0.6 : lexW, 1] });
    let ranked = [...timeBoost(fused, chunks, query, Number(s.rawTimeBoost ?? 0))].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    // 2.2.4 재정렬(선택): 상위 후보를 고르기 모델(Jev 등)이 0~3점으로 매기고, 기준 넘는 것만 점수 순으로 넣는다 — 같은 정확도를 더 적은 토큰으로
    if (rerank && s.rawRerank !== false && ranked.length) {
      const byId = new Map(chunks.map((c) => [c.id, c])), pool = ranked.slice(0, Math.max(4, Number(s.rawRerankPool ?? 40))).map((id) => byId.get(id)).filter(Boolean);
      const recent = msgs.slice(Math.max(0, msgs.length - 3)).map((m) => `${isUserMessage(m) ? "{{user}}" : String(character?.name ?? "{{char}}")}: ${cleanForMemory(isUserMessage(m) ? saidOnly(extractMessageText(m)) : stripProviderTraces(extractMessageText(m)))}`).join("\n").slice(-1500);
      try {
        const sc = await rerank({ query, recent, items: pool.map((c) => ({ id: c.id, text: `${c.date ? `[${c.date}] ` : ""}${c.find ?? c.t}` })) });
        if (sc?.size && Number(s.rawRerankMix) >= 0 && s.rawRerankMix != null) ranked = mixRank(ranked, sc, Number(s.rawRerankMix));
        else if (sc?.size) { const min = Number(s.rawRerankMin ?? 1.5), order = new Map(ranked.map((id, i) => [id, i])); ranked = [...sc].filter(([, v]) => v >= min).sort((a, b) => b[1] - a[1] || order.get(a[0]) - order.get(b[0])).map(([id]) => id); }
      } catch (e) { log("원문 재정렬 건너뜀", e?.message ?? e); logFailure({ area: "Jev 재정렬", title: "원문 회상 후보를 Jev로 고르지 못했어요", error: e, fallback: "원래 순서로 넣었어요", ctx: { 후보: pool.length } }); }
    }
    const out = assemble(chunks, ranked, { tokens: Number(s.rawTokens ?? 2200), neighbor: Number(s.rawNeighbor ?? 1), maxPicks: Number(s.rawPicks ?? 60), neighborTop: Number(s.rawNeighborTop ?? 2), ...(s.dateOn ? { show: (c) => annotateDates(c.t, c.date) } : {}) });   // 11-30 LoCoMo(네 대화 547문항, 세 채점 다수결): 옛 순위 2,200 84.8% → 글자 무게 0.3·k20·앞 2개만 이웃·최대 60개+이름 통일 87.2%(풀컨텍스트 86.8%), 입력 토큰 같음
    return out.lines.length ? { text: [RAW_TITLE, ...out.lines].join("\n"), tokens: out.tokens, count: out.lines.length } : null;
  }
  // 캐시 맞춤은 다른 훅(나중에 켠 이야기 시간·주사위·이미지 태그 등)이 글을 다 넣은 뒤에 한다: 맨 뒤 훅(finalRequest)이 달려 있으면 그때, 없으면 여기서
  // 12-12 #167: 켜진 모듈(전체·캐릭터·채팅)의 로어북도 '키로 켜지는 글' 목록에 넣는다(예전엔 봇·채팅 로어북만 — 큰 모듈 로어가 처음 켜질 때마다 대화 캐시가 깨졌다).
  // 못 읽거나 늦으면 그 턴은 예전처럼. 모듈이 큰 사람이 있어 1분은 다시 읽지 않는다
  let modL = { key: "", at: 0, list: [] };
  // 12-15 사용자 결정: 요청 정리 정규식(작업 노트 제거 등)이 로어북 속 태그 글자까지 잘라 낸 것을 원래 로어북 글(지금 토글 값으로 계산)로 되돌린다.
  // 대화 말(AI 응답·내 말)은 그대로. 무작위·함수가 든 로어북은 계산할 수 없어 건드리지 않는다. 프리셋은 원본을 못 읽어 되돌리지 못한다
  async function guardLore(messages, cur) {
    try {
      if (!Array.isArray(messages) || !messages.some((m) => !m?.memo && typeof m?.content === "string" && m.content)) return messages;
      const lore = [...(cur.character?.globalLore ?? []), ...(cur.chat?.localLore ?? []), ...(await modLore(cur.character, cur.chat))].filter((l) => typeof l?.content === "string" && hasNoteTag(l.content));
      if (!lore.length) return messages;
      let toggles = {}; try { toggles = (await api.getDatabase?.(["globalChatVariables"]))?.globalChatVariables ?? {}; } catch { toggles = {}; }
      let userName; try { userName = await loadPrimaryUserName(api, { chat: cur.chat }); } catch { userName = undefined; }
      const ctx0 = await collectCbsReferenceContext(api, { character: cur.character, chat: cur.chat, ...(userName ? { userName } : {}) }), ctx = { ...ctx0, globals: Object.freeze({ ...(toggles && typeof toggles === "object" ? toggles : {}) }) };
      const sources = []; for (const l of lore) { const r = evaluateCbsVisibility(l.content, ctx); if (r.unsupported || r.unknownBlocks || r.unknownInline || typeof r.text !== "string") continue; sources.push({ text: r.text, name: String(l.comment || l.key || "로어북").slice(0, 40) }); }
      const r = restoreCuts(messages, sources);
      if (r.fixed.length) logEvent({ area: "기억 넣기", title: `요청 정리 정규식이 잘라 낸 로어북 글 ${r.fixed.length}곳을 원래대로 되돌렸어요`, detail: { 로어북: [...new Set(r.fixed.map((f) => f.name))].join(", ").slice(0, 200), 안내: "정규식 '작업 노트 제거'가 로어북 속 <prewriting> 같은 태그 글자까지 지우고 있어요. 정규식 IN을 ^\\s*<(prewriting|thoughts?)…>…</…> 처럼 응답 맨 앞·닫힌 노트만 지우게 바꾸면 더 확실해요" } });
      return r.messages;
    } catch (e) { log("로어북 되돌리기 건너뜀", e?.message ?? e); return messages; }
  }
  async function modLore(ch, chat) {
    const key = `${ch?.chaId ?? ""}|${chatKeyOf(chat)}`; if (modL.key === key && Date.now() - modL.at < 60e3) return modL.list;
    let t; const mods = await Promise.race([modulesOf(api, ch, chat), new Promise((r) => { t = setTimeout(() => r(null), 1500); })]); clearTimeout(t);
    if (mods) modL = { key, at: Date.now(), mods, list: mods.flatMap((m) => (Array.isArray(m?.lorebook) ? m.lorebook : [])) };
    return modL.key === key ? modL.list : [];
  }
  let finalOn = false, appendOn = true, pdfOn = false, liftPostOn = false, cellDiffOn = false, fixedFrontOn = true, autoFitOn = false;
  // 12-10 신고 #132·#134·#135: 리스 '시스템 역할 바꾸기'(systemRoleReplacement)를 assistant로 둔 사람은 맨 앞이 아닌 system 칸이 assistant가 된다 →
  // 내 말 뒤에 둔 기억 블록(기본 '맨 뒤')이 assistant가 되어 요청이 assistant로 끝나 Gemini가 400(Dusk를 끄면 그 칸이 없어 통과). 그때는 내 말 뒤 system 칸을 user로
  // 12-10 신고 #148: 마지막 응답 뒤에 칸이 붙은 요청(이어쓰기 + 깊이 0 로어북 등)에서 캐시 맞춤이 그 칸을 내 말 앞으로 옮겨 요청이 assistant로 끝났다(Gemini 400 'ending with a model turn').
  // 원래 요청은 model로 안 끝났는데 Dusk를 거친 요청이 끝나면, 원래 마지막 응답 뒤에 있던 글을 끝에 한 번 더 둔다(그 턴만 두 번 들어감)
  function endKeep(src, out) {
    try {
      if (!Array.isArray(src) || !Array.isArray(out) || !endsModel(out) || endsModel(src)) return out;
      const la = src.findLastIndex((m) => m?.role === "assistant" || m?.role === "model");
      const tail = src.slice(la + 1).filter((m) => typeof m?.content === "string" && m.content.trim()).map((m) => ({ role: "user", content: m.content }));
      if (!tail.length) return out;
      log("요청 끝이 응답이 되어 원래 끝 글을 다시 붙였어요", tail.length);
      return [...out, ...tail];
    } catch { return out; }
  }
  let srr = { at: -Infinity, v: "" };
  async function sysRole() { if (Date.now() - srr.at < 10e3) return srr.v; let v = ""; try { v = String((await api.getDatabase?.(["systemRoleReplacement"]))?.systemRoleReplacement ?? ""); } catch { v = ""; } srr = { at: Date.now(), v }; return v; }
  async function endSafe(list) {
    if (!Array.isArray(list) || (await sysRole()) !== "assistant") return list;
    let u = -1; for (let i = list.length - 1; i >= 0; i--) if (list[i]?.role === "user") { u = i; break; }
    if (u < 0 || !list.slice(u + 1).some((m) => m?.role === "system")) return list;
    return list.map((m, i) => (i > u && m?.role === "system" ? { ...m, role: "user" } : m));
  }
  // 신고 #169: 프롬프트 지문에서 뺄 봇·채팅 글
  const botTextsOf = (c, chat) => [c?.desc, c?.personality, c?.scenario, c?.firstMessage, c?.systemPrompt, c?.replaceGlobalNote, c?.exampleMessage, c?.notes, c?.postHistoryInstructions, chat?.note, ...[...(c?.globalLore ?? []), ...(chat?.localLore ?? [])].map((l) => l?.content)].filter((t) => typeof t === "string" && t);
  const runFit = async (j, list) => { if (self.gate) await self.gate; await gemTail.ready(); const fk = `${j.cur.character.chaId}|${chatKeyOf(j.cur.chat, j.cur.ti ?? 0)}`; const src = list;
    if (gemTail.fitOn?.() !== false) {   // 12-10 #147: 판정 없이 토글만
      try { list = (await cacheLayout.apply(list, { splitOnly: true }))?.messages ?? list; } catch (e) { log("하이파 분리 건너뜀", e?.message ?? e); } }
    const extra = await modLore(j.cur.character, j.cur.chat), sent = endKeep(src, await gemTail[j.kind](list, j.cur.chat, fk, { ...j.opts, append: appendOn, pdf: pdfOn, liftPost: liftPostOn, fixedFront: fixedFrontOn, cellDiff: cellDiffOn, autoFit: autoFitOn, botTexts: botTextsOf(j.cur.character, j.cur.chat), lore: [...(j.cur.character.globalLore ?? []), ...(j.cur.chat.localLore ?? []), ...extra] }));
    // 12-13 캐시를 깬 원인: 단계별 글을 이 기기 메모리에만 잠깐 둔다
    try { if (j.raw) gemTail.noteStages?.(fk, stageOf({ raw: j.raw, mid: j.mid, src, out: sent, character: j.cur.character, chat: j.cur.chat, mods: modL.mods ?? [] })); } catch (e) { log("원인 기록 건너뜀", e?.message ?? e); }
    return dropSystem(sent, j.lifted); };
  const LATE = Symbol("late");
  const keepFinal = (out) => { try { gemTail.noteFinal?.(out); } catch { /* 핑만 못 함 */ } return out; };   // 12-18 프로바이더(플러그인 모델) 경로의 캐시 유지 핑이 그대로 다시 보낼 요청
  // 12-25 맞춤 작업은 요청마다 따로 둔다. 예전엔 자리가 하나라, 기억 훅과 맨 뒤 훅 사이에 다른 모듈이 메인 모델을 부르면 본 요청의 작업이 지워져 맞춤 없이 나갔다(매 턴 깨짐)
  //   2.7.2: 다른 플러그인이 훅을 새로 달면 0.4초쯤 맨 뒤 훅이 기억 훅보다 먼저 불려 지난 턴 글이 나가던 것을 '받은 요청의 마지막 말'로 가렸다. 그런데 대화를 모두 system으로 보내는 프리셋은 받을 때 말 표식이 없어
  //   늘 어긋나 보였고, 앱을 켤 때마다 두 턴이 맞춤 없이 나갔다 → 받은 요청이 아니라 '기억 훅이 돌려준 요청'의 마지막 말로 견준다
  const talks = (list) => (Array.isArray(list) ? list : []).filter((m) => m?.memo && m.role !== "system" && !/^(dusk|NewChat|supaMemory|hypaMemory)/i.test(m.memo));
  const talkId = (list) => talks(list).at(-1)?.memo ?? null;
  const JOBS = 4, EARLY_MS = 60e3, MARK_MS = 10e3, jobs = new Map(); let ticket = 0, early = null, handled = [];
  const seen = (id) => { if (id != null) handled = [...handled.filter((x) => x !== id), id].slice(-8); };
  const fitLast = (at, kind, list, cur, opts) => { const j = { kind, cur, opts, raw: at.rawIn, mid: list, lifted: at.lifted, id: talkId(list), t: Date.now() };
    if (at.dead) return list;   // 기다리다 받은 그대로 보낸 요청
    if (finalOn && !at.direct) { jobs.set(at.n, j); while (jobs.size > JOBS) jobs.delete(jobs.keys().next().value); return list; }
    return Promise.resolve(runFit(j, list)).then(endSafe).then(keepFinal); };
  // 이 요청이 그 작업의 것인가. 마지막 말이 같으면 그렇다. 다른 플러그인이 표식을 지웠거나 끝에 자기 글을 붙였으면 글로 본다
  const lastText = (l) => l.filter((m) => typeof m?.content === "string" && m.content.trim()).slice(-3).map((m) => m.content);
  const holds = (messages, j) => { const has = new Set(messages.map((m) => m?.content)), l = lastText(j.mid); return l.length > 0 && l.every((t) => has.has(t)); };
  function takeJob(messages) {
    const id = talkId(messages), all = [...jobs].reverse(); let hit = all.find(([, j]) => j.id === id && (id != null || holds(messages, j)));
    if (!hit) hit = all.find(([, j]) => { if (Date.now() - j.t > MARK_MS || !holds(messages, j)) return false; const l = talks(messages); return id == null || j.id == null || l.length - 1 - l.findLastIndex((m) => m.memo === j.id) <= 1; });
    if (!hit) return null; for (const n of [...jobs.keys()]) if (n <= hit[0]) jobs.delete(n);   // 그보다 앞선 것은 끝까지 못 간 요청
    return hit[1];
  }
  // 12-16 비망록 v3: 필터에 막혀 리스가 다시 보낼 때, 우리가 이미 맞춰 내보낸 요청이 그대로 다시 들어와 또 처리됐다 — 지난 지침이 한 번씩 더 들어감(입력 49k→78k, 캐시 5%).
  //   직전에 내보낸 것과 같은 요청이면 처음 받은 원본으로 되돌려 처리한다. 원본·지문은 메모리에 하나만
  let resend = { out: null, raw: null };
  // 12-19 OOM: 예전엔 보낸 요청 통째 JSON(PDF 턴이면 15MB 넘게)을 다음 요청까지 들고 있었다 → 칸마다 글 지문만(그림·PDF는 길이와 끝부분)
  const sigOf = (x) => { if (!Array.isArray(x)) return null; try { let h = 5381, n = 0; const add = (v) => { const t = String(v ?? ""); n += t.length; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; h = ((h << 5) + h + 31) | 0; };
    for (const m of x) { add(m?.role); add(m?.memo); add(typeof m?.content === "string" ? m.content : JSON.stringify(m?.content ?? "")); for (const mm of Array.isArray(m?.multimodals) ? m.multimodals : []) { const b = String(mm?.base64 ?? mm?.data ?? ""); add(`${mm?.type ?? ""}:${b.length}:${b.slice(-256)}`); } }
    return `${x.length}:${n}:${h}`; } catch { return null; } };
  const dup = (x) => { try { return structuredClone(x); } catch { try { return JSON.parse(JSON.stringify(x)); } catch { return x; } } };
  const sent = (r, raw) => { if (raw) resend = { out: sigOf(r), raw }; return r; };
  async function beforeRequest(messages, type, opt) {
    if (type && type !== "model") return beforeRequest0(messages, type, opt);
    const id = talkId(messages), at = { n: ++ticket, direct: id != null && early?.id === id && Date.now() - early.t < EARLY_MS, rawIn: null, lifted: null, dead: false };   // direct: 맨 뒤 훅이 이미 지나간 요청 — 여기서 맞춤까지 끝낸다
    if (at.direct) early = null;
    if (resend.out != null && Array.isArray(messages) && sigOf(messages) === resend.out && (id == null || talkId(resend.raw) === id)) { messages = dup(resend.raw); log("같은 요청을 다시 보내서 처음 받은 원본으로 되돌려 처리해요"); }
    const raw = dup(messages);
    // 12-19 신고 #291: 저장소 쓰기·읽기가 끝나지 않으면 이 훅이 영영 안 돌아와 본 요청이 나가지 않았다(Dusk를 끄면 바로 나감) → 상한을 넘기면 받은 그대로 보낸다
    const orig = messages, r = await bounded(beforeRequest0(messages, type, { ...opt, at }), () => { at.dead = true; jobs.delete(at.n); return orig; });
    if (!at.direct) { seen(id); seen(talkId(r)); }
    const j = jobs.get(at.n); if (!j) return sent(r, at.dead ? null : raw);
    j.sentRaw = raw; return r;   // 맨 뒤 훅이 마저 맞추면 거기서 기록
  }
  const HOOK_WAIT = hookWait ?? Math.max(composeWait * 4, 30000);
  async function bounded(p, onLate) {
    let t = null; const late = new Promise((res) => { t = setTimeout(() => res(LATE), HOOK_WAIT); t?.unref?.(); });
    const r = await Promise.race([p, late]); clearTimeout(t);
    if (r !== LATE) return r;
    Promise.resolve(p).catch(() => {});
    log(`기억 넣기가 ${Math.round(HOOK_WAIT / 1000)}초 안에 끝나지 않아 이번 요청은 손대지 않고 보냈어요`);
    try { logEvent({ kind: "fail", area: "기억 넣기", title: `기억 넣기가 ${Math.round(HOOK_WAIT / 1000)}초 넘게 걸려 이번 요청은 손대지 않고 보냈어요(본 요청이 막히지 않게)` }); } catch { /* 진단만 */ }
    return onLate();
  }
  async function finalRequest(messages, type) {
    if (type && type !== "model") return messages;
    const j = takeJob(messages), id = talkId(messages);
    if (!j) {   // 할 일이 없다: 기억 훅이 손대지 않은 요청이거나, 훅 순서가 뒤집혀 기억 훅이 아직 안 지나간 요청
      if (id != null && !handled.includes(id)) early = { id, t: Date.now() };
      handled = handled.filter((x) => x !== id); return messages; }
    handled = handled.filter((x) => x !== id && x !== j.id);
    try { return await bounded((async () => sent(keepFinal(await endSafe(await runFit(j, messages))), j.sentRaw))(), () => dropSystem(messages, j.lifted)); } catch (e) { log("캐시 맞춤 건너뜀", e?.message ?? e); try { self.onTailError?.(e); } catch { /* 알림만 실패 */ } const back = dropSystem(messages, j.lifted); return endSafe(back).catch(() => back); }
  }
  // 12-14 모듈이 메인 모델을 직접 부른 요청을 가린다(engine/maincall.js). 채팅마다 마지막 본 요청의 머리만 메모리에 둔다
  const gate = createMainGate();
  async function verdict(messages, type) {
    if (type && type !== "model") return "main";
    try {
      const cur = await current(); if (!cur) return "main";
      let chat = cur.chat; if (!hasMemo(messages)) try { chat = (await api.getChatFromIndex(cur.ci, cur.ti)) ?? chat; } catch { /* 캐시로 */ }
      const v = gate((Array.isArray(messages) ? messages : []).filter((m) => m?.memo !== "dusk-lore"), chat, `${cur.character?.chaId ?? ""}|${chatKeyOf(cur.chat)}`);
      if (v !== "main") log(v === "side" ? "본 대화가 아닌 요청이라 손대지 않았어요" : "본 대화인지 애매해 기억만 넣어요");
      return v;
    } catch { return "main"; }
  }
  async function beforeRequest0(messages, type, { focus = null, tail = 0, verdict: known = null, at = { n: ++ticket, direct: false, rawIn: null, lifted: null, dead: false } } = {}) {
    let lifted = null;   // 신고 #323-1: 이번 요청에서 원래 말로 바꿔 본 것(보내기 직전에 되돌림)
    try {
      if (type && type !== "model") return messages;
      const vd = known ?? (await verdict(messages, type)); if (vd === "side") return messages;
      messages = untail(messages);   // 실패 뒤 다시 불린 요청이면 바꿔 둔 글을 되돌린다
      if (messages.some(isStory)) messages = messages.filter((m) => !isStory(m));
      messages = trimAll(messages);   // 12-10 캐시: 위키 훅은 대부분의 턴에 모든 글을 trim하는데 건너뛰는 턴(리수폿 중지·설정 변경 감지 등)엔 그대로 → 글 끝 공백이 턴마다 달라 대화 전체가 깨지고, 짧은 프리셋 칸은 '매 턴 바뀌는 글'로 배워 끝으로 옮겨졌다. 늘 똑같이 정리한다   // 12-10: 다시 불린 요청에 지난번 줄거리 블록이 남아 있으면 빼고 새로(두 번 들어가 요청이 달라졌다)
      at.rawIn = messages;
      const cur = await current(); if (!cur) return messages;
      // 신고 #323-1: 대화 전체를 system으로 보내는 프리셋 — 처리하는 동안만 원래 말로 보고, 보내기 직전(runFit 끝)에 되돌린다. 캐시 맞춤을 끈 사람은 손대지 않는다
      if (vd === "main" && gemTail.fitOn?.() !== false) { const l = liftSystem(messages, cur.chat); if (l.back) { lifted = at.lifted = l; at.rawIn = messages = l.messages; } }
      messages = await guardLore(messages, cur);   // 12-15 요청 정리 정규식이 잘라 낸 로어북 글 되돌리기
      // 2.2.29: 기억 블록 만들기가 오래 걸리면(저장소가 바쁨 등) 기다리지 않고 원래 요청을 보낸다 — 메인 요청이 안 나가 멈춘 듯 보이던 문제
      let c = await Promise.race([compose(cur, { focus, wikiTail: tail }), new Promise((r) => setTimeout(() => r({ reason: "timeout" }), composeWait))]);
      // 12-13 캐시: 늦은 턴에 기억 없이 보내면 잘라 둔 옛 대화까지 통째로 다시 들어가 그 턴과 다음 턴이 깨졌다 → 직전에 보낸 기억 블록을 다시 써서 자른 자리도 지킨다. 쓸 게 없으면 예전대로 옛 대화를 전부 보낸다
      { const lk = `${cur.character?.chaId ?? ""}|${chatKeyOf(cur.chat)}`;
        if (c?.reason === "timeout") { const g = await reuseBlock(lk, cur.chat); if (g) { c = g; log("기억 블록 만들기가 늦어 직전 기억 블록을 다시 썼어요"); logEvent({ area: "기억 넣기", title: "기억 만들기가 늦어 직전 기억 블록을 다시 썼어요" }); } else log("기억 블록 만들기가 늦어 이번 요청은 기억 없이 보냈어요"); }
        else if (c?.text) keepBlock(lk, cur.chat, c); else lastBlock.delete(lk);
        if (c?.text) { lastTrim.delete(lk); lastTrim.set(lk, { on: !!c.trim, inj: c.inj ?? {} }); cap30(lastTrim); } }
      try { Promise.resolve(onRequest?.()).catch(() => {}); } catch { /* 요청을 막지 않는다 */ }
      if (vd === "unsure") { try { noteTrim({ on: c?.trim ? 1 : 0, msgs: cur.chat?.message?.length ?? 0, skip: "unsure", ol: outLenNow() }); logEvent({ kind: "skip", area: "기억 넣기", title: "본 대화인지 애매해 기억만 넣고 옛 대화 자르기는 건너뛰었어요" }); } catch { /* 진단만 */ } }
      if (vd === "unsure") return c?.text ? insertBlock(messages, wikiAware(c.text, messages), c.position) : messages;   // 기록·한도·자르기는 건드리지 않는다
      if (!c?.text) { try { noteTrim({ on: c?.trim ? 1 : 0, msgs: cur.chat?.message?.length ?? 0, ...(Number.isFinite(c?.coveredAt) ? { covered: c.coveredAt } : {}), skip: String(c?.reason || "empty").slice(0, 30), ol: outLenNow() }); } catch { /* 진단만 */ }
        last = { at: Date.now(), injected: false, manifest: c?.manifest ?? null, reason: c?.reason ?? "", ...(c?.reason === "timeout" ? { stage: { ...stage } } : {}) };
        // 12-16 사용자 결정: 쓸 기억 블록이 없는 늦은 턴은 옛 대화를 자르지 않고 보낸다(그 턴 캐시는 깨져도 잊지 않게). 미리 만들어 두기·저장으로 이런 턴은 드물다
        if (c?.reason === "timeout") logEvent({ area: "기억 넣기", title: "기억 만들기가 늦고 다시 쓸 블록도 없어 옛 대화를 자르지 않고 보냈어요" });
        return fitLast(at, "track", SOLO_WHY.has(c?.reason) ? await trimSolo(messages, cur) : messages, cur, SOLO_WHY.has(c?.reason) ? { cutAt: heldUntil.get(`${cur.character?.chaId ?? ""}|${chatKeyOf(cur.chat)}#off`) ?? -1 } : {}); }
      // 12-09 옛 대화 자르기(설정 trimOld, 기본 켜짐): 대화 기록이 한도를 넘으면 최근 20%만 남기고 자르고 다시 넘을 때까지 경계 유지. 장기기억이 정리한 곳까지만
      let send = messages, dropped = 0, tinfo = { on: c.trim ? 1 : 0, msgs: cur.chat?.message?.length ?? 0, covered: c.coveredAt };
      if (c.trim) await Promise.race([loadHeld(), new Promise((r) => setTimeout(r, 1500))]);   // 저장소가 늦으면 기다리지 않는다
      if (c.trim) { try {
        const tk = `${cur.character?.chaId ?? ""}|${chatKeyOf(cur.chat)}`, msgs = cur.chat.message ?? [], held = heldUntil.get(tk) ?? -1;
        // 리스가 최대 컨텍스트로 이미 자르고 있으면(남긴 첫 대화가 요청에 없음) 리스가 보낸 만큼을 이 채팅의 한도로(매 턴 조금씩 잘려 캐시가 깨지지 않게)
        // 신고 #295: 리스 최대 컨텍스트가 넉넉한데도(30만, 남는 자리 20만) '리스가 자른다'고 잘못 보아 한도를 3천 토큰대로 배워 매 턴 잘랐다(첫 대화가 바뀌는 봇)
        //   → 리스 최대 컨텍스트를 알고 대화 기록이 그 안에 넉넉히 들어가면 리스가 자른 게 아니다: 배우지 않고, 이미 배운 값도 버린다
        // 12-23: 위 어림이 틀리면(리스 토큰 셈이 다름·고정 몫·최근 N개만 보내는 프리셋) 리스가 매 턴 미는 동안 손을 놓아 5~33턴 이어서 깨졌다(시뮬 mid90k4mc·small40k4mc·winRoomy4)
        //   → 직전 요청에 있던 맨 앞 말이 실제로 빠졌으면(slidFront) 어림보다 그 사실을 믿는다. 어림이 아주 넉넉하다고 할 때만(절반 미만) 두 턴 이어질 때까지 본다(하이파처럼 가끔 한 번 빼는 것과 가르기)
        const rMax0 = risuMaxOf(msgs), fill = rMax0 ? (chatTokens(msgs, held + 1) + fixedTokens(messages)) / rMax0 : 1, roomy = fill < 0.8;
        const turnNow = msgs.filter((m) => m?.role === "user").length, seen = slideSeen.get(tk), nowIds = memoIds(messages);
        const slidAt = seen ? slidFront(msgs, held + 1, seen.turn === turnNow ? seen.before : seen.ids, nowIds) : -1, run = slidAt < 0 ? 0 : seen.turn === turnNow ? Math.max(1, seen.run) : seen.run + 1;
        slideSeen.delete(tk); slideSeen.set(tk, { turn: turnNow, ids: nowIds, before: seen?.turn === turnNow ? seen.before : seen?.ids ?? null, run }); cap30(slideSeen);
        const proven = run >= (fill < 0.5 ? 2 : 1); if (proven && roomy) slideProof.set(tk, rMax0);
        if (roomy && !proven && learnedLim.has(tk) && slideProof.get(tk) !== rMax0) { learnedLim.delete(tk); slideProof.delete(tk); saveHeld(); }   // 리스 최대 컨텍스트를 바꾸면 배운 한도를 버린다
        // 12-25 리스가 앞 대화를 밀어도 캐시 맞춤이 붙들어 줄 수 있는 만큼(engine/holdfront.js)은 자르기를 늦춘다 — 자주 자를수록 캐시가 자주 새로 시작된다
        const hold = autoFitOn && appendOn ? await Promise.race([gemTail.holdable?.(`${cur.character.chaId}|${chatKeyOf(cur.chat, cur.ti ?? 0)}`, cur.chat, messages) ?? 0, new Promise((r) => setTimeout(() => r(0), 1500))]).catch(() => 0) : 0;
        let lim = Math.min(c.limit, learnedLim.get(tk) ?? Infinity); const first = Math.max(slidAt, firstInRequest(messages, msgs, held + 1));
        // 12-10 신고 #138: 오탐으로 한도를 3천 토큰대로 배워 2~3턴마다 잘랐다 → 판정은 firstInRequest가 표본으로 확인. 최소값은 예전 그대로(2천) — 정말 작은 최대 컨텍스트(리스가 매 턴 밀어 자름)에선 배워야 캐시가 산다(시뮬 risuCut)
        if (first > held + 1 && (!roomy || proven)) { const sent = Math.floor(chatTokens(msgs, first) * 0.95); if (sent >= LEARN_MIN && sent < lim) { lim = sent; learnedLim.set(tk, sent); cap30(learnedLim); saveHeld(); logEvent({ area: "기억 넣기", title: `리스가 최대 컨텍스트로 옛 대화를 자르고 있어서, 이 채팅은 대화 기록 약 ${sent.toLocaleString()}토큰을 한도로 20%만 남기고 잘라요` }); } }
        // 12-16 (캐시 로그 #799·#812): 리스 최대 컨텍스트(9만)가 Dusk 한도(12만)보다 작으면 리스가 먼저 매 턴 조금씩 잘라 캐시가 깨졌다
        //   → 리스 최대 컨텍스트에서 고정 몫(system 칸·기억 블록)을 뺀 만큼(오차 여유 10%)을 이 채팅의 한도로. 리스를 아주 크게(100만 이상) 둔 사람은 그대로
        const rMax = risuMaxOf(msgs); let room = null;
        if (rMax && rMax < 1e6) { room = Math.floor((rMax - respNow() - fixedTokens(messages) - Number(c.manifest?.tokens ?? estimateTokens(c.text ?? ""))) * 0.9); if (room >= LEARN_MIN && room < lim) lim = room; }
        // 12-26 신고 #347: 붙들기로 늦춘 한도와 '쌓인 기억 글'을 아무도 창에 견주지 않아, 리스 최대 컨텍스트 12만에 12.4만을 보냈다
        //   → 보낼 글 전체가 창(Gemini는 1.3배까지)을 넘으면 늦추지 않고 바로 자른다. 쌓인 글이 곧 새로 시작할 턴에도 함께 잘라 캐시가 두 번 깨질 것을 한 번으로 겹친다
        const pile = autoFitOn && appendOn ? gemTail.piled?.(`${cur.character.chaId}|${chatKeyOf(cur.chat, cur.ti ?? 0)}`) ?? { tok: 0, k: 1 } : { tok: 0, k: 1 };
        const whole = (chatTokens(msgs, held + 1) + fixedTokens(messages) + Number(c.manifest?.tokens ?? estimateTokens(c.text ?? "")) + pile.tok) * pile.k + respNow();   // k: 직전 답에 찍힌 실제 입력 토큰 ÷ 우리 어림
        const full = !!(rMax && rMax < 1e6 && (pile.tok > 0 || hold > 0) && whole > rMax * (pile.loose ?? 1));
        const lim0 = lim; if (hold > 0 && lim < c.limit && !full) lim = Math.min(c.limit, lim + hold);
        // 12-15 사용자 결정: 7분 넘게 쉬어 캐시가 이미 식은 턴(허브 기록: Gemini 4는 7분 넘으면 0%)엔 한도의 70%만 차도 미리 자른다 — 깨짐을 겹친다
        const lastAt = lastReqAt.get(tk), rested = !!(lastAt && Date.now() - lastAt > EARLY_CUT_MS), due = dueOf(tk, msgs), early = due?.cut && !(full && CUT_FULL < due.cut) ? due.cut : full ? CUT_FULL : rested || !!pile.near || !!due; if (due) gemTail.renew?.(`${cur.character.chaId}|${chatKeyOf(cur.chat, cur.ti ?? 0)}`); lastReqAt.delete(tk); lastReqAt.set(tk, Date.now()); cap30(lastReqAt);
        let r = cutUntil(msgs, { held, limit: lim, coveredAt: c.coveredAt, early }), beyond = false;
        // 12-16 사용자 결정: 기억 분석이 밀려 Dusk가 정리된 곳까지만 자르는 사이, 리스가 이미 정리 안 된 곳까지 매 턴 잘라 캐시가 매 턴 깨졌다
        //   → 리스가 이미 잘라 요청에 없는 말은 어차피 모델이 못 본다. 그때는 정리 여부와 상관없이 Dusk가 한꺼번에 잘라 리스 자르기를 대신한다
        //   (자른 말은 기억 분석이 채팅에서 따로 읽으므로 기억은 나중에 쌓인다. 그 사이 요약에는 없다)
        if (!r.moved && first > held + 1 && first - 1 > c.coveredAt) { const r2 = cutUntil(msgs, { held: Math.max(held, first - 1), limit: lim, coveredAt: msgs.length, early }); if (r2.moved) { r = r2; beyond = true; } }
        // 12-16 (BucketTrim 원작자 방식 참고, 사용자 결정): 리스 최대 컨텍스트를 크게 잡아 리스가 자르지 않게 두면 Dusk만 자른다 — 리스가 매 턴 조금씩 잘라 캐시가 깨지는 일이 없다.
        //   그때 기억 분석이 밀려 정리된 곳까지만 자르면 요청이 모델 한도를 넘을 수 있다 → 고정 앞부분(시스템·프리셋·기억 블록)까지 센 전체가 한도의 HARD_OVER배를 넘으면, 정리 안 된 곳까지 자른다(최후 수단)
        let hard = false;
        if (!r.moved && !beyond && first <= held + 1 && !learnedLim.has(tk)) {   // 리스가 자르던 채팅(배운 한도)은 이미 리스 몫에 맞춰 있다 — 고정 몫을 또 얹으면 너무 자주 자른다
          const fixed = fixedTokens(messages) + Number(c.manifest?.tokens ?? estimateTokens(c.text ?? "")), chat = chatTokens(msgs, held + 1);
          // 대화가 한도를 넘었는데 정리가 밀려 못 자른 턴(wait)에, 고정 몫까지 더해 크게 넘을 때만
          if (r.why === "wait" && chat > lim && chat + fixed > lim * HARD_OVER) { const r3 = cutUntil(msgs, { held, limit: Math.max(LEARN_MIN, lim - fixed), coveredAt: msgs.length, early }); if (r3.moved) { r = r3; beyond = true; hard = true; logEvent({ area: "기억 넣기", title: "기억 정리가 밀려 대화가 한도를 크게 넘어서, 정리 안 된 옛 대화까지 잘랐어요(기억 분석이 따라잡으면 줄거리에 들어가요)", detail: { 한도: lim, 고정: fixed, 대화: chat } }); } }
        }
        const tu = r.until;
        cutMemo.delete(tk); cutMemo.set(tk, { at: Date.now(), n: msgs.length, set: c.limit, lim, lim0, hold, held: tu, lag: Math.max(0, msgs.length - 1 - c.coveredAt), fixed: fixedTokens(messages), mem: Number(c.manifest?.tokens ?? estimateTokens(c.text ?? "")), resp: respNow(), rMax }); cap30(cutMemo);   // 신고 #350: 다음 턴 예고가 같은 값으로 돌려 본다
        try { tinfo = { on: 1, lim, set: c.limit, learned: learnedLim.get(tk) ?? null, risuCut: first > held + 1 ? 1 : 0, held, until: tu, moved: r.moved ? 1 : 0, why: hard ? "hard" : beyond ? "beyond" : r.why ?? "", keep: turnsAfter(msgs, tu), afterTok: chatTokens(msgs, tu + 1), msgs: msgs.length, covered: c.coveredAt, risuMax: risuMaxOf(msgs), room }; } catch { /* 진단만 */ }
        // 12-23 창이 작아 자주 잘리는 채팅: 필요한 최대 컨텍스트(이 기기 화면에만 쓰고 진단 tr에는 넣지 않는다 — tr은 신고로 나간다)
        try { const us = msgs.flatMap((m, i) => (m?.role === "user" ? [i] : [])).slice(-11), per = us.length > 3 ? (chatTokens(msgs, us[0]) - chatTokens(msgs, us.at(-1))) / (us.length - 1) : 0;
          ctxNeed = r.moved && !hard ? { at: Date.now(), v: needContext({ risuMax: rMax, lim, set: c.limit, per, over: respNow() + fixedTokens(messages) + Number(c.manifest?.tokens ?? estimateTokens(c.text ?? "")) }) } : null;
          if (ctxNeed?.v) logEvent({ area: "기억 넣기", title: `리스 최대 컨텍스트가 작아 약 ${ctxNeed.v.turns}턴마다 옛 대화를 잘라요. ${ctxNeed.v.need.toLocaleString()} 이상으로 올리면 캐시가 더 오래 이어져요(모델이 그만큼 받을 수 있을 때만)` }); } catch { /* 안내만 */ }
        if (heldUntil.get(tk) !== tu) { heldUntil.delete(tk); heldUntil.set(tk, tu); cap30(heldUntil); saveHeld(); }
        if (r.moved) logEvent({ area: "기억 넣기", title: rested && chatTokens(msgs, held + 1) <= lim ? "오래 쉬어 캐시가 이미 식은 턴이라, 한도 전에 미리 최근 20%만 남기고 옛 대화를 잘랐어요" : "대화 기록이 한도를 넘어 최근 20%만 남기고 옛 대화를 잘랐어요(이번 턴만 캐시가 다시 시작돼요)", detail: { 한도: lim, 남긴턴: turnsAfter(msgs, tu) } });
        if (tu >= 0) {
          const memo = trimMemo.get(tk), lk = memo && memo.until === tu ? memo.limit : null;
          const t = trimCovered(messages, msgs, { keepTurns: Math.max(1, turnsAfter(msgs, tu)), coveredAt: beyond || tu > c.coveredAt ? msgs.length : c.coveredAt, limit: lk, until: tu }); send = t.messages; dropped = t.dropped;
          if (lk == null) { if (t.timedOut) { trimMemo.set(tk, { until: tu, limit: t.checked }); if (trimMemo.size > 30) trimMemo.delete(trimMemo.keys().next().value); logEvent({ area: "기억 넣기", title: "옛 대화 자르기 시간 제한에 닿아 나머지는 그대로 보냈어요(경계가 같은 동안 같은 양만 빼서 캐시를 지켜요)" }); } else trimMemo.delete(tk); }
          if (!dropped && oldInRequest(messages, msgs, tu)) logEvent({ area: "기억 넣기", title: "이 프리셋에서는 옛 대화를 찾지 못해 자르지 못했어요" });
        }
        } catch (e) { send = messages; dropped = 0; log("옛 대화 자르기 실패", e?.message ?? e); logFailure({ area: "기억 넣기", title: "옛 대화를 자르지 못했어요", error: e, fallback: "옛 대화는 그대로 두고 기억 블록만 넣었어요", ctx: { 메시지: (cur.chat.message ?? []).length } }); } }
      // 11-22: 빼기는 리스가 토큰을 센 뒤(요청 직전)라 리스 정보창 '입력 토큰'은 빼기 전 숫자 → 기록에 줄인 양을 알린다
      const tkey = `${cur.character?.chaId ?? ""}|${chatKeyOf(cur.chat)}`;
      // 12-10: 실패 뒤 다시 불린 요청은 옛 대화가 이미 빠져 있어 뺀 게 0개 → 줄거리를 안 넣어 첫 시도와 요청이 달랐다. 옛 대화가 요청에 없으면 넣는다
      const gone = c.trim && !dropped && (heldUntil.get(tkey) ?? -1) >= 0 && !oldInRequest(messages, cur.chat.message ?? [], heldUntil.get(tkey));
      if (c.trim && (dropped || gone)) { try {   // 12-02 줄거리 블록: 뺀 구간의 장면 요약을 앞 system 글들 바로 뒤에(경계가 옮겨질 때만 바뀜)
        const until = heldUntil.get(tkey) ?? -1, story = await storyFor(cur, tkey, until, c.inj ?? {});
        if (story) { const at = storyIndex(send, cur.chat.message ?? [], until); send = [...send.slice(0, at), { role: "system", content: story }, ...send.slice(at)]; }   // 신고 #95: 남긴 첫 대화 바로 앞
      } catch (e) { log("줄거리 블록 실패", e?.message ?? e); } }

      const saved = send !== messages && dropped ? trimSaved(messages, send) : 0;
      try { noteTrim({ ...tinfo, dropped, saved, ol: outLenNow() }); } catch { /* 진단만 */ }
      if (saved) logEvent({ area: "기억 넣기", title: `이번 요청에서 옛 대화 ${dropped}개를 빼서 약 ${saved.toLocaleString()}토큰을 줄였어요`, detail: { 안내: "리스 정보창의 '입력 토큰'은 빼기 전 숫자예요. 실제로 보낸 양은 이만큼 적어요." } });
      last = { at: Date.now(), injected: true, manifest: c.manifest, text: c.text, dropped, saved };
      logEvent({ area: "기억 넣기", title: "요청에 기억 블록을 넣었어요", detail: { 글자: c.text?.length ?? 0, 위치: c.position, 토큰: c.manifest?.tokens, ...(c.manifest?.extraTokens ? { 부가칸토큰: c.manifest.extraTokens } : {}), ...(c.manifest?.capDropped?.length ? { 상한으로뺀칸: c.manifest.capDropped.map((d) => d.name).join(", ") } : {}) } });
      if (!phWarned.has(tkey) && placeholderBeforeChat(send)) { phWarned.add(tkey); logEvent({ kind: "info", area: "기억 넣기", title: "프롬프트의 [Dusk.memory]가 대화보다 앞에 있어 매 턴 캐시가 깨져요", detail: { 이유: "매 턴 바뀌는 기억 블록이 그 자리에 들어가 그 뒤 대화 전체가 매 턴 캐시를 잃어요(캐시 맞춤도 옮기지 못해요)", 고치기: "[Dusk.memory]를 지우면 기본 위치(맨 뒤)에 들어가요. 또는 대화 뒤로 옮겨 주세요" } }); }
      return await fitLast(at, "apply", insertBlock(send, wikiAware(c.text, send), c.position), cur, { dropped, cutAt: c.trim ? heldUntil.get(tkey) ?? -1 : -1 });
    } catch (e) { log("주입 실패", e?.message ?? e); last = { at: Date.now(), injected: false, manifest: null, reason: `실패: ${e?.message ?? e}` }; logFailure({ area: "기억 넣기", title: "이번 요청에 기억 블록을 넣지 못했어요", error: e, fallback: "원래 요청을 그대로 보냈어요" }); return dropSystem(messages, lifted); }
  }
  // 지금 열린 채팅에 다음 요청 때 들어갈 블록을 미리 만들어 본다. 저장 데이터·사용 횟수는 건드리지 않는다.
  async function preview() {
    const cur = await current(); if (!cur) return { ok: false, why: "리스에서 채팅을 연 상태에서 볼 수 있어요." };
    const c = await compose(cur, { mark: false });
    if (!c?.text) return { ok: true, injected: false, raw: c?.raw ?? "", manifest: c?.manifest ?? null, reason: c?.reason ?? "" };
    return { ok: true, injected: true, text: c.text, raw: c.raw, manifest: c.manifest, position: c.position, botId: String(cur.character.chaId), chatId: chatKeyOf(cur.chat, cur.ti ?? 0) };
  }
  // 훅이 없는 환경: 분석 뒤 채팅 localLore의 [Dusk 기억] 항목을 갱신.
  async function syncLore(ci, ti) {
    const cur = { character: await readCharNow(api, ci), chat: await api.getChatFromIndex(ci, ti) };
    if (!cur.chat) return false;
    const c = await compose(cur);
    const next = upsertLoreEntry(cur.chat.localLore, c?.text ?? "");
    if (JSON.stringify(next) === JSON.stringify(cur.chat.localLore ?? [])) return false;
    await api.setChatToIndex(ci, ti, { ...cur.chat, localLore: next });
    return true;
  }
  // 요약된 옛 대화 빼고 보내기(2.2.11, HypaPlus 방식): 리스 처리 단계(process)에서 분석이 끝난 옛 메시지를 번호(chat_index)로 뺀다.
  // 요청 글 모양과 상관없이 빠진다. 메시지마다 불리므로 경계는 한 번 구해 2초 동안 같이 쓴다.
  // 신고 #118: 재생성·재시도 때는 이미 옛 대화를 뺀 요청이 다시 들어와 뺄 게 없다 → 그땐 '찾지 못해'를 알리지 않는다(요청에 옛 대화가 남아 있을 때만)
  const sq = (t) => String(t ?? "").replace(/\s+/g, "");
  function oldInRequest(req, chat, until) {
    { const ids = new Set((req ?? []).map((m) => m?.memo).filter(Boolean)); if (ids.size) for (let i = 0; i <= until && i < chat.length; i++) if (chat[i]?.chatId && ids.has(chat[i].chatId)) return true; }   // 12-14: 글이 바뀐 요청도 말 번호로
    const hay = sq((req ?? []).map((m) => typeof m?.content === "string" ? m.content : "").join("\n")); let probed = 0;
    for (let i = 0; i <= until && i < chat.length && probed < 12; i++) { const t = sq(chat[i]?.data ?? chat[i]?.content ?? ""); if (t.length < 30) continue; probed++; if (hay.includes(t.slice(0, 80))) return true; }
    return probed === 0;
  }
  // 12-12 신고 진단(Gemini 4 캐시 회귀 조사): 턴마다 옛 대화 자르기 상태를 남긴다(숫자만, 글 없음) → 캐시 진단 줄에 붙는다(cacheview __duskCacheDiag)
  let ctxNeed = null; const trimRing = [], noteTrim = (x) => { trimRing.push({ at: Date.now(), ...x }); if (trimRing.length > 8) trimRing.shift(); };
  // __duskRoomSay(신고 #375): 정한 한도가 지금 채팅에서 실제로 얼마인지 한 줄. 문구는 여기서 만들고 화면은 그대로 보여 준다
  try { globalThis.__duskTrimDiag = () => trimRing.slice(); globalThis.__duskRoomSay = (set) => { const x = [...cutMemo.values()].at(-1); return x ? roomSay({ ...x, lim: x.lim0 }, set > 0 ? set : x.set) : null; }; globalThis.__duskCtxNeed = (at) => (ctxNeed?.v && at - ctxNeed.at >= -2000 && at - ctxNeed.at <= 15000 ? { ...ctxNeed.v } : null); } catch { /* 없음 */ }
  let olMemo = { at: -Infinity, on: null };   // 출력량 다짐(코어, 키 dusk.ui.outLen) 켬 여부 — 30초 기억
  const outLenNow = () => { if (Date.now() - olMemo.at >= 30e3) { olMemo = { ...olMemo, at: Date.now() }; (async () => { try { const raw = await api.pluginStorage?.getItem?.("dusk.ui.outLen"), v = typeof raw === "string" ? JSON.parse(raw) : raw; olMemo = { at: Date.now(), on: !!v?.on }; } catch { /* 모름 */ } })(); } return olMemo.on; };   // 요청을 기다리게 하지 않는다(처음 한 번은 null)
  const risuMaxOf = (msgs) => { for (let i = msgs.length - 1; i >= 0; i--) { const g = msgs[i]?.generationInfo; if (g && Number.isFinite(Number(g.maxContext)) && Number(g.maxContext) > 0) return Number(g.maxContext); } return null; };
  // 직전에 보낸(또는 미리 만든) 기억 블록(채팅별, 저장소에도 둔다). 그 뒤로 지난 대화를 지우거나 고쳤으면 안 쓰고, 다시 쓴 채로 REUSE_TURNS턴이 지나면 멈춘다(기억이 계속 낡지 않게)
  const lastBlock = new Map(), REUSE_TURNS = 2;
  // 12-15 신고 #198: 기억 만들기가 늦고 다시 쓸 블록도 없으면(앱을 다시 켬·지난 말을 고침·늦은 턴이 이어짐) 옛 대화를 통째로 보내 '대화 기록 한도'가 무시되고
  // 그 턴과 다음 턴 캐시가 깨졌다 → 기억 블록 없이도 저장해 둔 자른 경계와 줄거리 블록은 그대로 지킨다(경계는 옮기지 않는다). 자르기를 켰던 채팅만
  const lastTrim = new Map();
  async function heldOnly(messages, cur) {
    try {
      const tk = `${cur.character?.chaId ?? ""}|${chatKeyOf(cur.chat)}`, lt = lastTrim.get(tk);
      if (lt && !lt.on) return messages;
      await Promise.race([loadHeld(), new Promise((r) => setTimeout(r, 1500))]);
      const msgs = cur.chat?.message ?? [], held = heldUntil.get(tk) ?? -1;
      if (!(held >= 0) || held >= msgs.length - 1) return messages;
      let inj = lt?.inj;
      if (!lt) { const idx = await Promise.race([store.getIndex().catch(() => null), new Promise((r) => setTimeout(() => r(null), 1500))]); inj = idx?.settings?.inject; if (!inj || inj.trimOld === false) return messages; }   // 앱을 다시 켠 뒤: 설정을 못 읽으면 손대지 않는다
      const memo = trimMemo.get(tk), lk = memo && memo.until === held ? memo.limit : null;
      const t = trimCovered(messages, msgs, { keepTurns: Math.max(1, turnsAfter(msgs, held)), coveredAt: held, limit: lk, until: held });
      if (!t.dropped) return messages;
      // 자른 구간의 줄거리 블록이 있을 때만(없으면 AI가 옛 일을 아무것도 못 보는 턴이 된다 — 12-13 결정 그대로 옛 대화를 전부 보낸다)
      const story = await storyFor(cur, tk, held, inj ?? {}).catch(() => ""); if (!story) return messages;
      let send = t.messages; { const at = storyIndex(send, msgs, held); send = [...send.slice(0, at), { role: "system", content: story }, ...send.slice(at)]; }
      trimRing.pop(); noteTrim({ on: 1, held, until: held, moved: 0, why: "late", keep: turnsAfter(msgs, held), msgs: msgs.length, dropped: t.dropped, ol: outLenNow() });
      logEvent({ area: "기억 넣기", title: "기억 만들기가 늦어 이번 요청은 기억 블록 없이 보냈지만, 잘라 둔 옛 대화는 그대로 빼서 보냈어요", detail: { 뺀대화: t.dropped } });
      return send;
    } catch (e) { log("늦은 턴 옛 대화 자르기 건너뜀", e?.message ?? e); return messages; }
  }
  const marksOf = (chat) => (chat?.message ?? []).map((m) => { const t = String(m?.data ?? ""); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${m?.chatId ?? ""}:${m?.disabled ?? ""}:${t.length}:${h}`; });
  const blockSig = (marks) => { const t = marks.join("|"); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${marks.length}:${h}`; };
  // 12-16 사용자 결정: 직전 기억 블록을 저장소에도 둔다(새로고침·채팅 바꾼 뒤에도 다시 쓰게). 최근 몇 채팅만, 목록·원문은 빼고
  const LB_KEY = "dusk.mem.lastBlock", LB_KEEP = 8; let lbLoad = null, lbTimer = null;
  const loadLast = () => (lbLoad ??= (async () => { try { const raw = await api.pluginStorage?.getItem?.(LB_KEY), j = typeof raw === "string" ? JSON.parse(raw) : raw; if (Array.isArray(j)) for (const [k, g] of j) if (!lastBlock.has(k) && g?.c?.text && Number.isInteger(g.n)) lastBlock.set(k, { c: g.c, n: g.n, sig: g.sig, turns: new Set(g.turns ?? []) }); } catch { /* 없음 */ } })());
  const saveLast = () => { clearTimeout(lbTimer); lbTimer = setTimeout(() => { try { const all = [...lastBlock].slice(-LB_KEEP).map(([k, g]) => [k, { c: { ...g.c, manifest: null, raw: undefined }, n: g.n, sig: g.sig, turns: [...g.turns] }]); Promise.resolve(api.pluginStorage?.setItem?.(LB_KEY, JSON.stringify(all))).catch(() => {}); } catch { /* 저장만 실패 */ } }, 300); };
  const keepBlock = (key, chat, c) => { const marks = marksOf(chat); lastBlock.delete(key); lastBlock.set(key, { c, n: marks.length, sig: blockSig(marks), turns: new Set() }); cap30(lastBlock); saveLast(); };
  // 12-25 화면에서 기억을 지우거나 고치면 늦을 때 다시 쓰려고 둔 묶음도 버린다(ui memstore.js). prefix면 그 봇·전체
  async function dropBlock(key, prefix = false) { await loadLast(); let n = 0; for (const k of [...lastBlock.keys()]) if (prefix ? k.startsWith(key) : k === key) { lastBlock.delete(k); n++; } if (n) saveLast(); return n; }
  async function reuseBlock(key, chat) {
    await Promise.race([loadLast(), new Promise((r) => setTimeout(r, 1500))]);
    const g = lastBlock.get(key); if (!g) return null; const now = marksOf(chat);
    if (now.length < g.n || blockSig(now.slice(0, g.n)) !== g.sig) { lastBlock.delete(key); saveLast(); return null; }
    const turn = (chat?.message ?? []).filter(isUserMessage).length; if (!g.turns.has(turn) && g.turns.size >= REUSE_TURNS) return null;
    if (!g.turns.has(turn)) { g.turns.add(turn); saveLast(); } return g.c;
  }
  // 12-16 사용자 결정: 응답 기록이 끝나면 다음 턴에 넣을 기억 블록을 미리 만들어 둔다 → 보낼 때 늦어도 최신 기억을 넣는다(기다리지 않아 캐시도 안 식음).
  //   보조 모델(Jev 재정렬)은 부르지 않는다. 기억을 끈 채팅·기억이 아직 없는 채팅은 만들지 않는다
  let preparing = null;
  async function prepare(ci, ti) {
    if (preparing) return preparing;
    preparing = (async () => {
      try {
        const character = await readCharNow(api, ci), chat = character ? await api.getChatFromIndex(ci, ti) : null; if (!chat) return false;
        const c = await compose({ character, chat }, { mark: false, prebuild: true }); if (!c?.text) return false;
        keepBlock(`${character.chaId ?? ""}|${chatKeyOf(chat)}`, chat, c); return true;
      } catch (e) { log("기억 블록 미리 만들기 건너뜀", e?.message ?? e); return false; } finally { preparing = null; }
    })();
    return preparing;
  }
  // 12-14 기억을 끈 채팅의 자르기(engine/historytrim.js soloCut). 캐시 맞춤과 '옛 대화 자르기'가 켜져 있고, 하이파 같은 리스 요약 기억을 안 쓸 때만. 경계는 기억을 켠 때와 따로 둔다(#off)
  const SOLO_WHY = new Set(["backend-off", "inject-off", "bot-off", "chat-off"]), soloSeen = new Map();
  async function trimSolo(messages, cur) {
    try {
      if (gemTail.fitOn?.() === false || (await store.getIndex()).settings?.inject?.trimOld === false) return messages;
      if (cur.character?.supaMemory === true || cur.chat?.supaMemory === true || messages.some((m) => m?.memo === "supaMemory" || m?.memo === "hypaMemory")) return messages;
      await Promise.race([loadHeld(), new Promise((r) => setTimeout(r, 1500))]);
      const tk = `${cur.character?.chaId ?? ""}|${chatKeyOf(cur.chat)}#off`, msgs = cur.chat.message ?? [], base = msgs.findLastIndex((m) => m?.disabled === "allBefore") + 1, held = heldUntil.get(tk) ?? -1;
      const first = firstInRequest(messages, msgs, base); const r = soloCut(msgs, { first, base, held, seen: soloSeen.get(tk), atStart: held >= 0 && first <= base && oldInRequest(messages, msgs, base + 1) });
      if (r.moved && r.until > held && autoFitOn && appendOn && gemTail.holding?.(`${cur.character.chaId}|${chatKeyOf(cur.chat, cur.ti ?? 0)}`, messages, cur.chat)) { r.moved = false; r.until = held; }   // 12-25 붙들 수 있는 동안은 자르지 않는다
      const tu = r.until;
      soloSeen.delete(tk); soloSeen.set(tk, r.seen); cap30(soloSeen);
      if (held !== tu) { heldUntil.delete(tk); if (tu >= 0) heldUntil.set(tk, tu); cap30(heldUntil); saveHeld(); }
      if (tu < 0) return messages;
      const memo = trimMemo.get(tk), lk = memo && memo.until === tu ? memo.limit : null;
      const t = trimCovered(messages, msgs, { keepTurns: Math.max(1, turnsAfter(msgs, tu)), coveredAt: msgs.length, limit: lk, until: tu });
      if (lk == null) { if (t.timedOut) { trimMemo.set(tk, { until: tu, limit: t.checked }); cap30(trimMemo); } else trimMemo.delete(tk); }
      trimRing.pop();   // 방금 남긴 '기억 꺼짐' 줄 대신
      noteTrim({ on: 1, solo: 1, msgs: msgs.length, risuCut: first > held + 1 ? 1 : 0, held, until: tu, moved: r.moved ? 1 : 0, keep: turnsAfter(msgs, tu), dropped: t.dropped, ol: outLenNow() });
      if (r.moved && t.dropped) logEvent({ area: "Gemini 캐시", title: "리스가 매 턴 옛 대화를 자르고 있어서, 캐시가 이어지게 최근 절반만 남기고 한꺼번에 잘랐어요(이번 턴만 캐시가 다시 시작돼요)", detail: { 남긴턴: turnsAfter(msgs, tu), 안내: "기억 기능이 꺼져 있어 자른 대화는 요약으로도 들어가지 않아요. 원하지 않으면 장기 기억 홈 옵션에서 ‘옛 대화 자르기’를 꺼 주세요" } });
      return t.messages;
    } catch (e) { log("기억 끈 채팅의 옛 대화 자르기 건너뜀", e?.message ?? e); return messages; }
  }
  const slideSeen = new Map(), slideProof = new Map(), heldUntil = new Map(), learnedLim = new Map(), storyMemo = new Map(), phWarned = new Set();
  // 요청의 system 칸(시스템·프리셋·로어북 등) 토큰 — 자를 수 없는 고정 몫
  // 신고 #350: 답이 온 채팅(chat)으로 다음 턴을 미리 돌려 본다
  const cutMemo = new Map();
  const promised = new Map();
  function forecast(chaId, chat, ti = 0, { promise = true } = {}) { const k = `${chaId ?? ""}|${chatKeyOf(chat)}`, on = autoFitOn && appendOn; const f = forecastBreak(chat?.message, cutMemo.get(k) ?? null, on ? gemTail.piled?.(`${chaId}|${chatKeyOf(chat, ti)}`) : null); promised.delete(k); if (f && promise) { promised.set(k, { id: chat.message.at(-1)?.chatId ?? "", cut: f.cut ?? 0 }); cap30(promised); } return f; }
  // 예고한 바로 그 턴인가: 예고할 때의 마지막 답 다음에 내 말이 하나 온 요청(그 답을 지우고 다시 만들면 아니다). 다시 생성해도 같은 턴이라 지우지 않는다
  function dueOf(k, msgs) { const p = promised.get(k); if (!p) return null; const u = msgs.findLastIndex((m) => m?.role === "user"); return u > 0 && p.id && msgs[u - 1]?.chatId === p.id ? p : null; }
  const fixedTokens = (list) => { let n = 0; for (const m of Array.isArray(list) ? list : []) if (m?.role === "system") n += tokensOf(m, typeof m?.content === "string" ? m.content : JSON.stringify(m?.content ?? "")); return n; };
  const HARD_OVER = 1.3;
  // 리스 '최대 응답' 토큰(리스는 최대 컨텍스트에서 이만큼 비워 두고 자른다). 요청을 기다리게 하지 않게 1분 기억, 모르면 4천
  // 신고 #315: 인자 없이 불러 봇 전체(수십 MB)를 통째로 받아, 크롬 계열에서 플러그인이 죽고 입력이 멈췄다 → 이 칸 하나만 읽는다
  let respMemo = { at: -Infinity, v: 4000 };
  const respNow = () => { if (Date.now() - respMemo.at >= 60e3) { respMemo = { ...respMemo, at: Date.now() }; Promise.resolve(api.getDatabase?.(["maxResponse"])).then((db) => { const v = Number(db?.maxResponse); if (Number.isFinite(v) && v > 64 && v < 1e6) respMemo = { at: Date.now(), v }; }).catch(() => {}); } return respMemo.v; };
  const lastReqAt = new Map(), EARLY_CUT_MS = 60 * 60e3;   // 12-26 7분 → 60분: "7분 넘으면 0%"가 아니었다(허브 1.7.8 이상: 5~60분 쉬고 이어 보낸 약 1,690턴의 깨짐 23%, 5분 안은 27%). 살아 있는 캐시를 미리 깨지 않는다 · 12-15 채팅별 마지막 본 요청 시각(메모리에만) — 오래 쉰 턴에 미리 자르기   // 주입기마다(채팅별) 잘라 둔 경계·리스가 정한 한도·줄거리
  // 12-10 경계는 지난 턴에 따라 정해져서(새로 계산하면 다른 자리) 새로고침·앱 재시작(포켓리스 백그라운드) 뒤 처음부터 다시 재면 경계가 옮겨져
  // 그 턴 캐시가 통째로 깨졌다 → 채팅별 경계를 저장해 둔다(최근 30개 채팅). 줄거리 블록도 같이: 새로 만들면 그사이 바뀐 장면 요약(고치기·정리)이 들어가
  // 대화 앞쪽 글이 바뀌어 통째로 깨졌다(최근 채팅부터 STORY_SAVE_MAX자까지). 배운 한도는 저장하지 않는다(리스 최대 컨텍스트를 늘린 뒤에도 옛 한도가 남지 않게)
  let heldLoad = null, heldTimer = null;
  const loadHeld = () => heldLoad ??= (async () => { try { const raw = await api.pluginStorage?.getItem?.(HELD_KEY), v = typeof raw === "string" ? JSON.parse(raw) : raw;
    for (const [k, e] of Object.entries(v?.chats ?? {})) { if (!heldUntil.has(k) && Number.isInteger(e?.u) && e.u >= -1) heldUntil.set(k, e.u); if (!storyMemo.has(k) && typeof e?.s === "string" && e.u === heldUntil.get(k)) storyMemo.set(k, { until: e.u, text: e.s });
      if (!learnedLim.has(k) && Number.isFinite(e?.l) && e.l >= LEARN_MIN) { learnedLim.set(k, Math.floor(e.l)); if (Number.isFinite(e.p)) slideProof.set(k, e.p); } }   // 2.5.0 배운 한도도(앱을 다시 켤 때마다 리스가 또 먼저 잘라 캐시가 깨졌다)
    cap30(learnedLim);
    cap30(heldUntil); } catch { /* 처음 */ } })();
  const saveHeld = () => { clearTimeout(heldTimer); heldTimer = setTimeout(() => { try { const chats = {}; let room = STORY_SAVE_MAX; const withStory = new Set(); for (const [k, u] of [...heldUntil].reverse()) { const st = storyMemo.get(k); if (st && st.until === u && st.text.length <= room) { room -= st.text.length; withStory.add(k); } }   // 최근 채팅부터 줄거리도(글자 수 한도 안에서)
    for (const [k, u] of heldUntil) chats[k] = { u, ...(withStory.has(k) ? { s: storyMemo.get(k).text } : {}), ...(learnedLim.has(k) ? { l: learnedLim.get(k), ...(slideProof.has(k) ? { p: slideProof.get(k) } : {}) } : {}) };
    for (const [k, l] of learnedLim) if (!chats[k]) chats[k] = { u: -1, l, ...(slideProof.has(k) ? { p: slideProof.get(k) } : {}) };   // 2.5.0 리스가 자르던 채팅의 배운 한도(경계가 아직 없어도)   // 저장 순서 = 오래된 것부터(읽을 때 30개를 넘으면 오래된 것부터 버림)
    Promise.resolve(api.pluginStorage?.setItem?.(HELD_KEY, JSON.stringify({ v: 1, chats }))).catch((e) => log("자른 경계 저장 실패", e?.message ?? e)); } catch (e) { log("자른 경계 저장 실패", e?.message ?? e); } }, 600); };
  async function storyFor(cur, key, until, inj) {
    if (inj.trimStory === false || !(until >= 0)) return "";
    const m = storyMemo.get(key); if (m && m.until === until) return m.text;
    const msgs = cur.chat.message ?? [];
    const folder = await loadReconciled(store, cur.character.chaId, chatKeyOf(cur.chat), msgs).catch(() => null);
    const text = storyBlock(folder?.scenes ?? [], until, { maxChars: Number(inj.trimStoryMax) || 20000 });
    storyMemo.set(key, { until, text }); cap30(storyMemo); saveHeld(); return text;
  }
  // 2.2.29부터 process 단계 번호 빼기는 쓰지 않는다(최근 메시지까지 빠지던 위험) — 요청 직전 맞추기(trimCovered)만. 예전 호출부를 위해 빈 함수로 둔다
  const startTrim = async () => false, stopTrim = async () => {};
  async function start() {
    if (typeof api.addRisuReplacer === "function") {
      try { await api.addRisuReplacer("beforeRequest", beforeRequest); mode = "hook"; return "hook"; } catch (e) { log("beforeRequest 훅 등록 실패", e?.message ?? e); }
    }
    mode = "lore"; return "lore";
  }
  // v1.6.4: 턴 흐름이 요청 직전 훅 하나로 위키·Dusk 블록을 같이 넣을 때는 이 훅을 내려 이중 주입을 막는다.
  async function stop() {
    if (mode !== "hook") return false;
    try { await api.removeRisuReplacer?.("beforeRequest", beforeRequest); mode = "none"; return true; } catch (e) { log("beforeRequest 훅 해제 실패", e?.message ?? e); return false; }
  }
  const self = { forecast, dropBlock, start, stop, startTrim, stopTrim, beforeRequest, verdict, compose, prepare, preview, syncLore, current, lastRequest: () => last, mode: () => mode, get gemTail() { return gemTail; }, makeTail, useTail(t) { const fit = gemTail.fitOn?.() !== false; try { t.takeOver?.(gemTail.handOver?.()); } catch { /* 기록 없이 */ } const old = gemTail; gemTail = t; gemTail.setFit?.(fit); if (old !== t) old.retire?.(); }, onTailError: null, gate: null, finalRequest, setFinal(v) { finalOn = !!v; if (!v) jobs.clear(); } };
  return self;
}
