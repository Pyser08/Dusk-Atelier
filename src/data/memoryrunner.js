// 장기기억 러너: output 훅 → 디바운스 → 마지막 AI 응답 분석 → 폴더 반영. 훅 안에서는 await 하지 않는다.
import { auxSlots } from "../engine/auxslots.js";
import { effectiveTags, talkForPrompt, beliefsForPrompt, riftsForPrompt } from "../engine/memoryhuman.js";
import { customWithLang, recordKoOn } from "../engine/recordlang.js";
import { cleanForMemory, stripProviderTraces, splitParts, mergeParts } from "../engine/cleantext.js";
import { dropOoc } from "../engine/ooc.js";
import { saidOnly } from "../engine/saidonly.js";
import { contentHash, rescueAnchors } from "../engine/memanchor.js";
import { logFailure, logEvent } from "./memlog.js";
import { extractMessageText, isUserMessage, messageIdentity, messageIdOf, confirmedAiIndex, isChatGenerating as isGenerating, isChatStreaming } from "../engine/chattext.js";
import { skillBlock } from "../engine/skillhook.js";
import { appendToMessages } from "../engine/skillcfg.js";
import { noteStreamChunk, recentlyStreamed, lastChunk, replyWaitMs } from "./genstate.js";
import { analyze } from "../engine/memoryprompt.js";
import { isLightModel } from "../engine/memorylines.js";
import { gaugeMessages, parseGaugeLines } from "../engine/recorder.js";
import { customPromptPlain } from "../engine/pot/custom-prompts.js";
import { reconcile } from "../engine/memoryreconcile.js";
import { loadReconciled } from "./memoryload.js";
import { applyAnalysis, knownPeople, doneHashes } from "../engine/memoryapply.js";
import { storyDateOf } from "../engine/storydate.js";
import { dayShiftOf } from "../engine/scenenow.js";
import { addMilestones } from "../engine/cyclememo.js";
import { runAI } from "../engine/runai.js";
import { getCfg } from "./modelhub.js";
import { pickFor } from "../engine/modelcfg.js";

// 11-18 제보: 위키 설정 ‘AI 모델’을 ‘내 API’로 바꿔도 지난 대화 분석은 리스 메모리 모델(기본값)로 가서 키 없음 오류가 났다.
// 분석 모델이 기본값(메모리·보조 모델)이면 위키의 ‘내 API’를 따라간다. 메인 모델 등 직접 고른 건 그대로.
export function followHubPick(base, hub) {
  if (!["memory", "submodel", undefined].includes(base?.mode)) return base;
  if (hub) return { ...hub, timeoutSec: base.timeoutSec };
  // 11-19 제보: 기본값이 리스 ‘메모리 모델’(하이파 요약용, 보통 키 없는 OpenAI)이라 위키에서 ‘리스 보조 모델’을 골라도 지난 대화 분석은
  // 그쪽으로 가서 ‘You didn't provide an API key’가 났다. 직접 메모리 모델을 고른 경우(explicit)만 그대로 두고, 기본값은 보조 모델로.
  // 12-17: 메모리 모델 기본값을 그대로 둔다(키 오류면 runAI가 보조 모델로 다시 보낸다)
  return base;
}
// 11-19 제보: 위키 ‘고급: 단계별 모델’에서 장면 정리(Writer)만 내 API로 두면 위 규칙이 못 보고 리스 보조 모델로 가서 같은 키 오류가 났다.
// 기억 분석은 Writer와 같은 일이라 Writer 단계 모델을 먼저 보고, 없으면 전체 설정(내 API)을 본다.
export const hubPickOf = (cfg) => { try { return pickFor(cfg, "writer") ?? pickFor(cfg, ""); } catch { return null; } };
import { aiTask, isStopError } from "../engine/aistop.js";
import { indexMessages } from "../engine/memoryreconcile.js";
import { applyRegex } from "../engine/regexprep.js";
import { openForPrompt } from "../engine/memoryplus.js";
import { emoForPrompt } from "../engine/memoryemo.js";
import { loverPairs } from "../engine/lover.js";
import { readGauge } from "./gaugemult.js";
import { loadFairOn, loadDiceOn } from "./fairplay.js";
import { hintsForPrompt } from "../engine/memoryinner.js";
import { needsDigest, digestTargets, digestMessages, applyDigest } from "../engine/memorydigest.js";
import { loadLiveUserNames } from "./liveusernames.js";
import { personaInfo } from "./profileseed.js";
import { modulesOf } from "./castlore.js";
import { setupFor } from "../engine/knownsetup.js";
import { withoutPast } from "../engine/pastpersona.js";
import { memoryState, potState } from "../engine/memoryswitch.js";
import { chatKeyOf, legacyChatKeyOf, SCOPE_FIELD } from "../engine/chatkey.js";
import { readCharNow } from "./apiread.js";
import { createForkSplit } from "./forksplit.js";
import { createCallResume, askKey } from "./callresume.js";
import { createWorldAsk } from "../engine/worldask.js";
import { applyExtra } from "../engine/memextra.js";
import { folderWhen } from "../engine/scenenow.js";

const MAX_FAILS = 5;
const orphanCount = (f) => Object.values(f?.people ?? {}).reduce((n, p) => n + (p.records ?? []).filter((r) => r.orphan && !r.side).length, 0);
// 자동 기록 시점: next(기본) = 다음 입력을 보낼 때 직전 응답을 확정해 기록 | now = 응답 직후
const confirmOf = (idx) => idx?.settings?.confirm === "now" ? "now" : "next";

// 지난 대화 분석 묶음 크기(1~10, 기본 3)·동시 처리 수(1~3, 기본 1)
const batchSize = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 1 ? Math.min(10, n) : 3; };
const parallelOf = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 1 ? Math.min(3, n) : 1; };
// 신호 여러 개 중 하나라도 끊기면 끊기는 신호
function anySignal(...list) {
  const xs = list.filter(Boolean); if (xs.length <= 1) return xs[0] ?? null;
  const c = new AbortController();
  for (const x of xs) { if (x.aborted) { c.abort(); break; } x.addEventListener?.("abort", () => c.abort(), { once: true }); }
  return c.signal;
}
// 신고 #62: 요청 한도·검열은 연달아 나기 쉬워 두 번 이어지면 멈춘다(남은 묶음은 미처리로 남아 다음에 이어서)
export const HARD_FAIL = /429|rate.?limit|too many|quota|resource.?exhausted|safety|blocked|prohibited|content.?filter|refus|검열|거부|차단/i;
// 신고 #365: 요청 한도(잠깐 쉬어야 풀림). 검열과 달리 다음 묶음을 보내도 똑같이 걸린다
export const LIMIT_HIT = /429|rate.?limit|too many|quota|resource.?exhausted/i;
const TRANSIENT = /429|rate.?limit|too many|timeout|timed out|overload|busy|unavailable|\b5\d\d\b|ECONN|network|fetch failed|failed to fetch/i;
export function createMemoryRunner(api, { store, prep = null, prompts = null, afterAnalyze = null, log = (...a) => console.log("[Dusk 기억]", ...a), notify = () => {}, retryMs = 2000, call = null, link = null, server = null, gauge = null, fork = null } = {}) {
  let timer = null, dirty = false, running = false, started = false;
  let session = { calls: 0, hooks: 0, displays: 0, hookAt: 0, tick: null }; const lastTried = new Map(); let lastTickAt = 0;
  const note = (result, extra = {}) => { session.tick = { at: Date.now(), result, ...extra }; };
  // 보조 모델 호출 제한시간(초): 기록·주입 세부 설정에서 바꾼다. 기본 600초
  const baseModelOf = (s) => ({ ...s.model, timeoutSec: Number.isFinite(s.modelTimeoutSec) ? s.modelTimeoutSec : 600 });
  const resume = createCallResume(api, { log });   // 신고 #365: 읽은 데까지 이어서
  const hubPick = async () => { try { return hubPickOf(await getCfg(api)); } catch { return null; } };
  const modelOf = async (s) => followHubPick(baseModelOf(s), call ? null : await hubPick());
  const run = call ?? (async (msgs, pick, signal) => runAI(api, appendToMessages(msgs, await skillBlock("analysis")), pick, signal));   // 스킬 주입(꺼짐이면 원문 그대로, v1.8.1)

  const aiIndexes = (messages) => { const out = []; for (let i = 0; i < messages.length; i++) { const m = messages[i]; if (!isUserMessage(m) && /\S/.test(extractMessageText(m))) out.push(i); } return out; };   // 12-21 가볍게: 배열 두 번 만들지 않고 trim 사본 없이
  const noRoll = (t) => String(t ?? "").replace(/<!--\s*dusk-roll:[\s\S]*?-->\s*/g, "");   // 주사위 판정 표식은 기억 분석에 안 보낸다(1.8.3)
  const clean = (m, rx, ooc = false) => { const raw0 = isUserMessage(m) ? saidOnly(extractMessageText(m)) : stripProviderTraces(extractMessageText(m)), raw = ooc ? dropOoc(raw0) : raw0; return cleanForMemory(noRoll(rx?.length ? applyRegex(raw, rx) : raw)); };   // 신고 #253·#255 OOC는 읽는 사본에서만 뺀다   // 2.2.4 HTML 태그·생각 글 정리  // v1.8.1 정규식 전처리(읽는 글 사본에만)
  const line = (m, i, n = 1500, rx = null, ooc = false) => `[${i}] ${isUserMessage(m) ? "{{user}}" : "{{char}}"}: ${clean(m, rx, ooc).trim().slice(0, n)}`;
  // 지금 페르소나 이름(리스가 {{user}}를 이 이름으로 바꿔 보낼 수 있음) → 분석 결과에서 {{user}}로 모은다
  let userCache = { at: 0, names: [] };
  async function userNames() {
    if (Date.now() - userCache.at < 60e3) return userCache.names;
    const names = await loadLiveUserNames(api);   // 신고 #22 지금 페르소나만 · 11-23 옛 페르소나 이름은 나로 묶지 않음   // 없으면 일반 이름만
    userCache = { at: Date.now(), names };
    return names;
  }
  const nameOf = (c, chat, i) => ({ botName: String(c?.name ?? "").slice(0, 160), chatName: String(chat?.name ?? chat?.chatName ?? `채팅 ${i + 1}`).slice(0, 160) });

  async function bump(chaId, fn) { return store.updateIndex((idx) => { const b = idx.bots[chaId] ??= { on: true, ignore: [], fails: 0 }; return fn(b, idx); }); }
  async function status(patch) { 
    // 신고 #11: 이미 같은 상태면 쓰지 않는다(시작할 때마다 저장돼 표시 캐시가 무효화됐다)
    try { const cur = (await (store.peekIndex ?? store.getIndex)()).status ?? {}; if (Object.entries(patch).every(([k, v]) => JSON.stringify(cur[k]) === JSON.stringify(v))) return; } catch { /* 못 읽으면 쓴다 */ }
    return store.updateIndex((idx) => { Object.assign(idx.status, patch); }).catch(() => {}); }

  // 신고 #13: 복사·분기 채팅은 원본의 범위 ID를 들고 온다 → 기록하기 전에 가른다(인물 위키가 켜져 있어도, 신고 #378).
  const splitter = fork ?? createForkSplit(api, { store, log });
  async function splitCopy(character, chat, ci, ti) {
    if (!chat[SCOPE_FIELD] || typeof api.setChatToIndex !== "function") return;
    if ((await splitter.ensure(ci, ti, { character, chat })).shared) throw new Error("분기한 채팅의 기억을 원래 채팅과 나누지 못했어요.");
  }

  const stoppedH = new Set();   // 사용자가 중지한 응답(이 실행 동안)
  const LONG_MAX = 36000;
  // 분석 대상 한 묶음의 공통 자료(채팅·앵커·설정). 모델 호출 없음.
  // shared: 일괄 분석이 한 번만 읽어 둔 {character, chat}. 묶음마다 캐릭터·채팅을 통째로 다시 복사하면 큰 봇에서 메모리가 폭증한다(아이폰 OOM).
  async function gather(charIndex, chatIndex, group, shared = null) {
    const character = shared?.character ?? await readCharNow(api, charIndex), chat = shared?.chat ?? await api.getChatFromIndex(charIndex, chatIndex);
    if (!character || !chat) throw new Error("캐릭터 또는 채팅을 찾지 못했어요.");
    await splitCopy(character, chat, charIndex, chatIndex);
    const chaId = String(character.chaId ?? charIndex), chatId = chatKeyOf(chat, chatIndex);
    if (chatId !== legacyChatKeyOf(chat, chatIndex)) await store.adoptFolder?.(chaId, legacyChatKeyOf(chat, chatIndex), chatId).catch(() => {});
    const messages = chat.message ?? [];
    // 2.2.2: 응답 하나를 기록할 때 바로 앞 사용자 말(최대 3개)도 새 내용에 함께 넣는다. 사용자가 말한 사실·계획·날짜가 기록에서 빠지던 문제.
    if (group.length === 1 && !isUserMessage(messages[group[0]])) { const pre = []; for (let k = group[0] - 1; k >= 0 && pre.length < 3 && isUserMessage(messages[k]); k--) if (extractMessageText(messages[k]).trim()) pre.unshift(k); if (pre.length) group = [...pre, group[0]]; }
    const last = group.at(-1), m = messages[last];
    const rx = prep ? await prep.entriesFor(character, chat) : [];
    // 12-16 신고 #227: 묶음(앞 내 말을 붙인 평소 자동 기록 포함)이면 AI 응답도 앞 3,000자에서 잘려 긴 응답의 뒤 85~90%가 기록되지 않았고, 6,000자 나눠 읽기도 못 돌았다
    //   → 묶음에서도 AI 응답은 나눠 읽기 한도(6,000자×6조각)까지 그대로 두고, 내 말만 3,000자로 자른다
    const ooc = (await (store.peekIndex ?? store.getIndex)())?.settings?.skipOoc !== false;
    const text = group.map((i) => ({ i, t: group.length > 1 ? line(messages[i], i, isUserMessage(messages[i]) ? 3000 : LONG_MAX, rx, ooc) : clean(messages[i], rx, ooc).trim() })).filter((x) => !ooc || group.length === 1 || !/^\[\d+\] \{\{(?:user|char)\}\}:\s*$/.test(x.t)).map((x) => x.t).join("\n\n");
    const h = messageIdentity(m), anchor = { at: last, mid: messageIdOf(m), h, c: contentHash(m) };
    const idx = await store.getIndex(), bot = idx.bots[chaId] ?? { on: true, ignore: [] };
    return { character, chat, chaId, chatId, messages, last, text, h, anchor, idx, bot, rx, group };
  }
  // 12-23 이야기 시작 전 설정(첫 인사·봇 설명·페르소나·로어북의 관계 줄): 이 채팅에 아직 안 알려 준 것만. 봇은 이미 읽은 것(g)을 쓰고 새로 읽지 않는다
  async function setupOf(g, existing) {
    try {
      const [persona, mods] = await Promise.all([personaInfo(api, g.chat).then((p) => p?.desc ?? "", () => ""), modulesOf(api, g.character, g.chat)]);
      const entries = [...(g.character.globalLore ?? []), ...(g.chat?.localLore ?? []), ...mods.flatMap((m) => m?.lorebook ?? [])];
      return setupFor({ ch: g.character, chat: g.chat, persona, entries, text: g.text, had: existing?.setup ?? null });
    } catch (e) { log("시작 설정 읽기 건너뜀", e?.message ?? e); return null; }
  }
  // 자동 기록 조건. 문자열이면 기록하지 않는 이유, null이면 기록 대상.
  function gate(g, manual) {
    if (manual) return null;
    // 켜짐 여부는 memoryState 한 곳에서(홈 '모든 채팅' 끔·저장 위치 '끔'·봇별 끔). 따로 읽으면 끈 뒤에도 보조 호출이 나갔다(PROMISES M-2).
    if (!memoryState(g.idx, g.chaId, g.chatId).on || g.bot.paused || g.idx.settings.autoRecord === false) return "off";
    const ordinal = aiIndexes(g.messages).filter((i) => i <= g.last).length;
    if (ordinal < (g.idx.settings.startTurn ?? 1)) return "early";
    if (g.text.length < g.idx.settings.minChars) return "short";
    if ((g.idx.settings.everyN ?? 1) > 1 && ordinal % g.idx.settings.everyN !== 0) return "skip";
    return null;
  }
  // 설정의 '내 프롬프트' 중 장기기억 분석에 쓸 것을 위치별로 모은다. 실패해도 기록은 계속한다.
  async function customOf(chaId, chatId) {
    try {
      const s = await prompts?.(); if (!s) return null;
      const sc = { characterId: chaId, chatKey: chatId };
      return { front: customPromptPlain(s, "memory", sc, "front"), middle: customPromptPlain(s, "memory", sc, "middle"), back: customPromptPlain(s, "memory", sc, "back") };
    } catch { return null; }
  }
  // 분석 모델에 보낼 입력(기존 폴더 기준).
  // v1.8.3: 감정 식기가 켜져 있으면 분석 입력에도 지금 시점의 식은 값을 준다
  const coolOf = (g) => (g.idx.settings?.inject?.cool !== false ? { now: g.last, eff: effectiveTags } : {});
  function inputOf(g, existing, group) {
    const recent = g.messages.slice(Math.max(0, group[0] - 6), group[0]).map((mm, k) => line(mm, Math.max(0, group[0] - 6) + k, 1500, g.rx));
    return { bot: g.character.name, known: existing ? knownPeople(existing, 40, group.map((i) => extractMessageText(g.messages[i])).join("\n")) : [], ignore: [...(g.bot.ignore ?? [])],
      previousScene: existing ? (({ sum, facts, when: when0, nowWhen } = {}, when = nowWhen || when0) => sum ? { sum, facts, ...(when ? { when } : {}) } : null)([...(existing.scenes ?? [])].reverse().find((s) => !s.orphan)) : null, openItems: existing ? openForPrompt(existing, 24, { text: g.text, turn: g.last }) : [], emoState: existing ? emoForPrompt(existing, 6, coolOf(g)) : [], lovers: existing ? loverPairs(existing).map((p) => `${p.a} & ${p.b}`) : [], talkState: existing ? talkForPrompt(existing, null) : [], rifts: existing ? riftsForPrompt(existing) : [], beliefsOn: g.idx.settings?.inject?.beliefs === true, beliefs: existing && g.idx.settings?.inject?.beliefs === true ? beliefsForPrompt(existing) : [], selfHint: existing ? hintsForPrompt(existing) : [], recent, newest: { index: g.last, text: g.text, ais: g.group.filter((i) => !isUserMessage(g.messages[i])).length }, dayShift: dayShiftOf(g.text), storyDate: storyDateOf(g.text, existing) };
  }
  // 리수폿 Writer 호출에 같이 실을 때 쓰는 준비물. 기록 대상이 아니면 null.
  // rp(2.5.7): 지금 기록 중인 응답 글. 밀린 응답을 다시 기록할 때 그 결과가 가장 최근 응답의 기억으로 들어가지 않게, 글이 같은 응답을 찾아 그 자리로 준비한다
  async function prepareLatest(charIndex, chatIndex, rp = "") {
    let i = await targetIndex(charIndex, chatIndex, confirmOf(await store.getIndex()));
    const nz = (t) => String(t ?? "").replace(/\s+/g, ""), want = nz(rp).slice(0, 300);
    if (want.length >= 20) {
      const ms = (await api.getChatFromIndex(charIndex, chatIndex))?.message ?? [];
      const same = aiIndexes(ms).slice(-12).reverse().find((k) => nz(cleanForMemory(stripProviderTraces(extractMessageText(ms[k])))).startsWith(want));
      if (same != null) i = same;
    }
    if (i < 0) return null;
    const g = await gather(charIndex, chatIndex, [i]);
    if (gate(g, false)) return null;
    const existing = await loadReconciled(store, g.chaId, g.chatId, g.messages);  // 옛 장면·떡밥이 새 요약에 섞이지 않게 먼저 대조
    if (existing && doneHashes(existing).has(g.h)) return null;
    return { h: g.h, ignore: [...(g.bot.ignore ?? [])], input: { ...inputOf(g, existing, g.group), setup: await setupOf(g, existing) } };
  }

  // 2.2.4 긴 응답 나눠 읽기: 기록 모델은 새 응답을 6,000자까지만 읽어서 그 뒤 세부가 빠졌다 → 조각마다 따로 읽고 결과를 합친다(조각 수만큼 호출).
  //   다음 조각을 읽을 때는 앞 조각 끝부분을 '최근 대화'로 같이 준다.
  // afterPart: 조각 하나를 다 읽을 때마다(신고 #365: 여기까지 저장)
  async function analyzeLong(call, input, opts, afterPart = async () => {}) {
    const parts = splitParts(input?.newest?.text ?? "", Number(input?.partChars ?? 6000));
    if (parts.length <= 1) { const one = await analyze(call, input, opts); await afterPart(1); return one; }
    const results = [];
    // 12-16 #227: 묶음엔 AI 응답이 여럿 들어 있을 수 있다 → 응답 하나당 6조각까지(전엔 묶음 전체가 6조각)
    const maxParts = 6 * Math.max(1, Number(input?.newest?.ais ?? 1));
    if (parts.length > maxParts) log(`응답이 아주 길어 앞 ${maxParts * Number(input?.partChars ?? 6000)}자까지만 기록해요`);
    for (let i = 0; i < parts.length && i < maxParts; i++) {
      const recent = [...(input.recent ?? []), ...(i ? [`[앞부분] ${parts[i - 1].slice(-1500)}`] : [])];
      results.push(await analyze(call, { ...input, recent, newest: { ...input.newest, text: parts[i] } }, opts)); await afterPart(parts.length);
    }
    const merged = mergeParts(results); if (merged && typeof merged === "object") Object.defineProperty(merged, "parts", { value: results.length, enumerable: false }); return merged;
  }
  // 한 메시지(또는 묶음)를 분석해 반영. group: 같은 입력에 합칠 메시지 인덱스들(마지막이 앵커).
  async function analyzeAt(charIndex, chatIndex, group, { signal, manual = false, combine = false, redo = false, shared = null, batch = false, keepAhead = false, wikiToo = null } = {}) {
    const g = await gather(charIndex, chatIndex, group, shared);
    group = g.group;   // 앞 사용자 말이 붙었을 수 있다
    const { character, chat, chaId, chatId, messages, last, text, h, anchor, idx, bot } = g;
    const why = gate(g, manual); if (why) return why;
    const existing = await loadReconciled(store, chaId, chatId, messages, shared?.index ?? null);  // 옛 장면·떡밥이 새 요약에 섞이지 않게 먼저 대조(지난 대화 분석은 미리 만든 색인을 쓴다)
    if (!redo && existing?.cursor?.h === h && existing.cursor.at === last) return "done";
    if (!redo && !manual && existing && doneHashes(existing).has(h)) return "done";   // 2.5.7 커서가 다른 응답을 가리켜도(놓친 턴을 채운 뒤 등) 끝난 응답은 전송·리롤 때 다시 하지 않는다   // redo: 사용자가 이미 분석한 응답을 다시 분석하라고 한 경우
    const tryKey = chaId + "::" + chatId;
    if (!manual && lastTried.get(tryKey) === h) return "done";
    lastTried.set(tryKey, h);
    const firstTime = !existing && !bot.notified;
    const input = inputOf(g, existing, group);
    let ready = manual && !combine ? null : link?.take?.(h) ?? null;
    if (!ready) input.setup = await setupOf(g, existing);
    input.recordKo = recordKoOn(g.idx?.settings);
    input.custom = customWithLang(await customOf(g.chaId, g.chatId), input.recordKo);   // 12-01 기록 언어: 본문이 영어여도 한국어로
    const ais = shared?.ais ?? aiIndexes(messages);
    const ordinalNow = ais.filter((i) => i <= last).length;
    let result = ready;
    // 2.5.7 분석이 여러 번 돌던 것: 인물 위키 기록이 실패하면 같은 응답을 여기서 처음부터 따로 분석했다(다시 묻기·인물별 호출까지, 호출 한도 밖)
    //   → 남는 자리가 있을 때 호출 한 번만. 자리가 없거나 한 번에 못 읽을 긴 응답이면 '아직 분석 안 한 응답'으로 남긴다(다음 턴이나 ‘지난 대화 분석’이 채움)
    const once = !manual && !result && !!link?.settle && potState(idx, chaId, chatId).on;
    if (once && (splitParts(input?.newest?.text ?? "", Number(input?.partChars ?? 6000)).length > 1 || !auxSlots().take("memory"))) { if (auxSlots().halted?.()) stoppedH.add(h); lastTried.delete(tryKey); return "later"; }
    // 2.0.0: 게이지는 분석과 따로 작은 호출로 묻는다(예전엔 리수폿과 합친 기록에서 게이지를 아예 묻지 않아 갱신이 안 됐다).
    const gx0 = gauge ? gauge.prepare(idx, existing, chaId, ordinalNow) : null;
    const gx = gx0 && (manual || auxSlots().take("gauge")) ? gx0 : null;   // 12-11 보조 호출 3번 안: 자리가 없으면 다음 턴에(주기가 지난 채로 남아 다음 턴에 다시 묻는다)
    if (result) session.combined = (session.combined ?? 0) + 1;
    else session.calls++;
    // 12-10 속도(사용자): 게이지 호출은 분석 결과가 필요 없다 → 분석과 동시에 보낸다(예전엔 분석이 끝난 뒤에 따로)
    const gaugeP = gx ? (async () => {
      const since = Math.max(0, (existing?.gauge?.run != null ? ais[Math.max(0, existing.gauge.run - 1)] ?? 0 : last - 16));
      const recentG = messages.slice(Math.max(since, last - 16), last).filter((mm) => mm && !isUserMessage(mm)).map((mm) => clean(mm, g.rx).trim().slice(0, 1500));
      return parseGaugeLines(await run(gaugeMessages(gx.input.gauges ?? [], { recent: recentG, newest: text, suggest: !!gx.input.suggestGauge }), { ...(await modelOf(idx.settings)), noUserPrompts: true }, signal));
    })() : null;
    gaugeP?.catch(() => {});   // 분석이 실패해 기다리지 않을 때 처리 안 된 거부로 남지 않게
    // 신고 #365: 받은 답은 모아 뒀다가 다시 물을 때 쓴다. 한도에 걸린 뒤에는(직접 누른 정리) 남은 인물을 더 묻지 않고 바로 멈춘다 — 인물별 답이 빠진 채 '끝남'이 되지 않게
    const keep = result ? null : await resume.open(tryKey), world = result ? null : await worldAskOf(g, input, { batch, wikiToo, once }); let limited = null;
    const ask = async (msgs0) => {
      const msgs = world ? world.msgs(msgs0) : msgs0, pick = { ...(await modelOf(idx.settings)), noUserPrompts: true }, k = askKey(msgs, pick), first = !!world?.first(msgs), had = keep.get(k);
      if (had) { if (first) world.see(had); return had; }
      if (manual && limited) throw limited;
      try { const raw = await run(msgs, pick, signal); keep.put(k, raw); if (first) world.see(raw); return raw; }
      catch (e) { if (LIMIT_HIT.test(String(e?.message ?? e))) limited = e; throw e; }
    };
    const afterPart = async (n) => { if (manual && limited) throw limited; world?.nextPart(); keep.nextPart(); if (n > 1) await keep.save(); };
    try { if (!result) result = await analyzeLong(ask, input, { staged: idx.settings?.staged !== false, format: idx.settings?.format, light: isLightModel(idx.settings), group: batch, once, onWarn: (name, e) => log(`${name} 세부 분석 실패(개요만 기록)`, String(e?.message ?? e).slice(0, 120)) }, afterPart); }
    catch (e) {
      if (!isStopError(e) && !signal?.aborted && (e?.raw !== undefined || !(TRANSIENT.test(String(e?.message ?? e)) || HARD_FAIL.test(String(e?.message ?? e))))) keep.dropPart();
      await keep.save();   // 다음에 이어서(새로고침해도)
      if (isStopError(e) || signal?.aborted) { if (manual) lastTried.delete(tryKey); else { stoppedH.add(h); if (stoppedH.size > 200) stoppedH.delete(stoppedH.values().next().value); } throw e; }   // 2.5.7 저절로 하던 기록을 중지했으면 리롤·다음 전송 때 다시 시작하지 않는다
        // 2.2.11 생성 중지는 실패로 세지 않는다
      if (once) { lastTried.delete(tryKey); log("기록이 실패한 응답을 한 번 더 읽었지만 못 읽었어요(다음에 다시)", String(e?.message ?? e).slice(0, 160)); return "later"; }   // 2.5.7 실패는 위키 기록 쪽에서 이미 세고 알렸다
      // 신고 #365: 정리하다 한도에 걸린 것은 고장이 아니다(읽은 데까지 저장했고 이어서 한다) → 세지 않는다. 전에는 몇 번 누르면 이 봇의 자동 기록까지 꺼졌다
      const soft = batch && LIMIT_HIT.test(String(e?.message ?? e)), fails = soft ? 0 : await bump(chaId, (b) => ++b.fails);
      await status({ lastError: String(e?.message ?? e).slice(0, 300) });
      logFailure({ area: "장기 기억 기록", title: `‘${character.name}’ 응답 기록 실패`, error: e, fallback: soft ? "읽은 데까지 저장했어요. 다시 정리하면 이어서 해요" : fails >= MAX_FAILS ? "이 봇의 자동 기록을 멈췄어요" : "다음 응답 때 다시 기록해요",
        ctx: { 봇: character.name, 채팅: chat?.name ?? "", "응답 위치": last, "연속 실패": fails, 모델: (() => { try { const mo = baseModelOf(idx.settings); return [mo?.provider, mo?.model].filter(Boolean).join(" / "); } catch { return ""; } })(), "응답 길이": text?.length ?? 0 } });
      if (fails >= MAX_FAILS) { await bump(chaId, (b) => { b.paused = true; }); notify(`"${character.name}"의 장기 기억 분석이 ${MAX_FAILS}번 연속 실패해서 이 봇의 자동 기록을 멈췄어요. 기억을 껐다 켜면 다시 시작해요.`); }
      lastTried.delete(tryKey);
      throw e;
    }
    if (gx && result) {
      try { const got = await gaugeP; if (got) result = { ...result, ...got }; }
      catch (e) { if (isStopError(e) || signal?.aborted) throw e; log("게이지 호출 실패(다음 주기에 다시)", String(e?.message ?? e).slice(0, 120)); }
    }
    if (result && input.setup && !result.setup) result = { ...result, setup: { g: input.setup.g, sent: input.setup.sent } };
    const names = nameOf(character, chat, chatIndex);
    const uNames = await userNames();
    const gaugeMult = await readGauge(api);   // 2.2.6 게이지 배수(오를 때·내릴 때)
    const userGuard = (await loadFairOn(api)) && (await loadDiceOn(api));   // 2.2.6 유저 편향 없애기가 켜졌으면 {{user}}를 향한 이성적 호감을 더 엄격하게
    let gaugeOut = null, hidden = 0, worldOut = []; const worldIn = world?.reports() ?? [];
    const out = await store.updateFolder(chaId, chatId, (folder) => {
      Object.assign(folder, names, { chatIndex });
      const ix = shared?.index ?? indexMessages(messages), hid0 = orphanCount(folder); rescueAnchors(folder, messages, ix); reconcile(folder, messages, ix);   // 0.4.0 꾸밈만 고친 응답은 같은 근거로
      hidden = orphanCount(folder) - hid0;
      const res = applyAnalysis(folder, result, anchor, { romance: idx.settings?.inject?.romance ?? null, contra: idx.settings?.inject?.contra ?? null, storyDate: input.storyDate, dayShift: input.dayShift ?? 0, ignore: bot.ignore ?? [], covered: group.map((i) => messageIdentity(messages[i])), cool: idx.settings?.inject?.cool !== false, smooth: idx.settings?.staged !== false, userNames: uNames, gauge: gaugeMult, userGuard, keepAhead });
      const ev = link?.takeCycle?.() ?? [];
      if (ev.length) res.cycle = addMilestones(folder, ev);
      if (worldIn.length) { try { worldOut = applyExtra(folder, worldIn, { turn: last, when: result.scene?.when || folderWhen(folder) }); } catch (e) { log("장소·물건 반영 실패", e?.message ?? e); } }   // 신고 #364
      if (gx) { try { gaugeOut = gauge.apply(folder, idx, chaId, result, anchor, { ordinal: ordinalNow, text }); } catch (e) { log("게이지 반영 실패", e?.message ?? e); } }
      return res;
    });
    await keep?.done();
    if (worldOut.length) logEvent({ area: "이야기 기록", title: worldOut.join(" · ").slice(0, 160), detail: worldOut });
    // 12-27 중간 기억 증발을 다음엔 바로 가릴 수 있게: 채팅에서 원래 응답을 못 찾아 한꺼번에 숨긴 기록이 있으면 남긴다
    if (hidden >= 5) logEvent({ area: "기억 정리", title: `원래 응답이 채팅에 없어 기록 ${hidden}개를 숨겼어요`, detail: { 봇: character.name, 채팅: chat?.name ?? "", "지금 채팅 길이": messages.length, "분석한 자리": last, 까닭: "응답을 지웠거나 글을 고쳤거나, 리스가 대화를 일부만 넘겼을 때 생겨요. 응답이 돌아오면 저절로 다시 보여요" } });
    if (gaugeOut) await gauge.afterAnalyze(chaId, chatId, gaugeOut).catch((e) => log("게이지 후처리 실패", e?.message ?? e));
    await bump(chaId, (b) => { b.fails = 0; b.paused = false; b.lastRunAt = Date.now(); b.notified = true; });   // 신고 #365: 한 번이라도 되면 멈춘 자동 기록도 다시 시작(paused는 연속 실패로만 켜진다)
    await status({ processed: (idx.status.processed ?? 0) + 1, lastSuccessAt: Date.now(), lastError: "" });
    logEvent({ area: "장기 기억 기록", title: `‘${character.name}’ 응답 기록`, detail: { 채팅: chat?.name ?? "", "응답 위치": last, 합침: !!session.combined, 게이지: !!gaugeOut } });
    modelOf(idx.settings).then((mo) => digestIfNeeded(chaId, chatId, mo)).catch((e) => log("digest 실패", e?.message ?? e));
    try { await afterAnalyze?.(charIndex, chatIndex); } catch (e) { log("후처리 실패", e?.message ?? e); }
    if (firstTime) notify("이 봇의 장기 기억 자동 기록을 시작했어요 (기억 탭에서 끌 수 있어요)");
    return out;
  }

  // 신고 #364: 장소·물건·소문을 여기서도 물을지. 인물 위키 기록이 같은 응답을 맡으면(그쪽이 묻는다) 묻지 않는다 — 두 번 세지 않게
  async function worldAskOf(g, input, { batch = false, wikiToo = null, once = false } = {}) {
    if (once || g.idx?.settings?.inject?.world !== true) return null;
    let wiki = false; if (potState(g.idx, g.chaId, g.chatId).on) { try { wiki = batch && wikiToo != null ? wikiToo : typeof link?.backfillPotReady === "function" && await link.backfillPotReady(g.character) !== false; } catch { wiki = false; } }
    return wiki ? null : createWorldAsk({ known: input.known, ignore: g.bot?.ignore ?? [], json: g.idx.settings?.staged === false || g.idx.settings?.format === "json" });
  }
  // 신고 #365: 아주 긴 응답은 묶어 봐야 호출이 줄지 않고(6,000자마다 한 번) 다 읽을 때까지 하나도 저장되지 않는다 → 꾸밈을 뺀 글이 이만큼을 넘으면 나눈다
  const GROUP_CHARS = 24e3;
  async function splitHeavy(groups, messages, character, chat) {
    const rawLen = (g) => g.reduce((n, i) => n + extractMessageText(messages[i]).length, 0);
    if (!groups.some((g) => g.length > 1 && rawLen(g) > GROUP_CHARS)) return groups;
    const rx = prep ? await prep.entriesFor(character, chat).catch(() => []) : [], out = [];
    for (const g of groups) {
      if (g.length < 2 || rawLen(g) <= GROUP_CHARS) { out.push(g); continue; }
      let cur = [], sum = 0;
      for (const i of g) { const n = clean(messages[i], rx).length; if (cur.length && sum + n > GROUP_CHARS) { out.push(cur); cur = []; sum = 0; } cur.push(i); sum += n; }
      out.push(cur);
    }
    return out;
  }
  // 지연 압축: 조건이 맞는 인물 1명만, 호출은 큐 밖에서 하고 결과만 큐 안에서 반영. 실패하면 다음 분석 때 재시도.
  async function digestIfNeeded(chaId, chatId, model) {
    const f = await (store.peekFolder ?? store.getFolder)(chaId, chatId); if (!f) return false;   // 12-21 가볍게: 읽기만(반영은 아래 updateFolder가 새로 읽음) → 폴더 통째 복사 없이
    const pk = Object.keys(f.people).find((k) => needsDigest(f.people[k], f.runs ?? 0)); if (!pk) return false;
    const targets = digestTargets(f.people[pk]); if (!targets.length) return false;
    if (!auxSlots().take("digest")) return false;   // 12-11 보조 호출 3번 안
    const raw = await run(digestMessages(f.people[pk], targets), model);
    await store.updateFolder(chaId, chatId, (folder) => {
      const p = folder.people[pk]; if (!p || p.digestUser) return;
      const ids = new Set(targets.map((r) => r.id));
      applyDigest(p, p.records.filter((r) => ids.has(r.id)), raw, folder.runs ?? 0);
    });
    return true;
  }

  async function latestAiIndex(charIndex, chatIndex) {
    const chat = await api.getChatFromIndex(charIndex, chatIndex);
    const ai = aiIndexes(chat?.message ?? []); return ai.at(-1) ?? -1;
  }
  // 이번에 기록할 응답: now면 가장 최근 AI 응답, next면 마지막 사용자 메시지 앞의 확정된 응답
  async function targetIndex(charIndex, chatIndex, mode) {
    if (mode === "now") return latestAiIndex(charIndex, chatIndex);
    const chat = await api.getChatFromIndex(charIndex, chatIndex);
    return confirmedAiIndex(chat?.message ?? []);
  }

  // 메인 모델이 생성 중이면 2초마다 다시 확인한다(최대 3분). 훅이 다시 불리지 않아도 놓치지 않는다.
  const WAIT_MS = 180000;
  async function tick(since = Date.now()) {
    if (running) { dirty = true; return; }
    running = true; dirty = false; lastTickAt = Date.now();
    try {
      const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex();
      if (!(ci >= 0) || !(ti >= 0)) { note("nochat"); return; }
      const mode = confirmOf(await store.getIndex());
      // 응답 직후(now) 방식은 생성이 끝나길 기다린다. 다음 입력(next) 방식은 이미 끝난 직전 응답을 보므로 기다리지 않는다.
      // 생성 여부는 '현재 채팅 하나'만 읽어 확인한다(getCharacterFromIndex는 딸린 채팅을 전부 복사해 큰 봇에서 수백 ms 걸린다).
      if (mode === "now" && isChatStreaming(await api.getChatFromIndex(ci, ti))) {
        if (Date.now() - since < WAIT_MS) { note("generating"); running = false; timer = setTimeout(() => tick(since), retryMs); } else note("generating-timeout");
        return;
      }
      // 신고 #307: '다음 입력 때' 기록은 내가 말을 보낸 4초 뒤 시작해 본 답변(요청 만들기·PDF·스트리밍)과 겹쳐 메모리가 2GB를 넘었다(지난 대화 분석 버튼은 겹치지 않아 괜찮았다)
      //   → 본 답변이 끝날 때까지(출력이 오다가 3초 조용해지거나, 출력 없이 90초) 기다린다. 채팅을 읽지 않고 출력 훅 시각만 본다
      if (mode === "next" && confirmAt && Date.now() - since < WAIT_MS) {
        const waitingReply = lastChunk() < confirmAt && Date.now() - confirmAt < replyWaitMs();
        if (waitingReply || recentlyStreamed(3000)) { note("generating"); running = false; timer = setTimeout(() => tick(since), retryMs); return; }
      }
      const i = await targetIndex(ci, ti, mode);
      if (i < 0) { note(mode === "next" ? "noconfirmed" : "noai"); return; }
      if (link?.settle) await link.settle(ci, ti).catch(() => {});  // 리수폿 Writer가 같은 응답을 처리 중이면 끝날 때까지 기다려 호출을 합친다
      const r = await aiTask("장기기억 자동 기록", () => analyzeAt(ci, ti, [i]));
      note(typeof r === "string" ? r : "ok", { at_msg: i });
      if (typeof r !== "string") await fillGaps(ci, ti, i).catch((e) => log("빈 턴 채우기 건너뜀", e?.message ?? e));
    } catch (e) { note("error", { error: String(e?.message ?? e).slice(0, 200) }); log("자동 분석 실패", e?.message ?? e); }
    finally { if (running) running = false; if (dirty) schedule(lastKind).catch(() => {}); }
  }
  // 12-16 신고 #227: 자동 기록은 가장 최근 응답 하나만 봐서, 기록이 실패·취소됐거나 기록 중에 두 턴 넘게 주고받았거나 AI 응답이 연달아 붙으면 그 턴이 영영 빠졌다
  //   → 기록이 된 뒤 바로 앞 GAP_LOOK개 AI 응답 중 기록 안 된 것을 한 번에 GAP_MAX개까지 채운다(오래된 몫은 '지난 대화 분석' 몫 — 토큰을 조금씩만)
  const GAP_LOOK = 6, GAP_MAX = 2;
  async function fillGaps(ci, ti, i) {
    const chat = await api.getChatFromIndex(ci, ti), messages = chat?.message ?? []; if (!messages.length) return;
    const ais = aiIndexes(messages).filter((k) => k < i).slice(-GAP_LOOK); if (!ais.length) return;
    const folder = await (store.peekFolder ?? store.getFolder)(String((await readCharNow(api, ci))?.chaId ?? ci), chatKeyOf(chat, ti)).catch(() => null);   // 12-21 가볍게: planBackfill이 따로 복사하므로 읽기 전용으로
    if (!folder) return;
    { const done = doneHashes(folder); if (ais.every((k) => done.has(messageIdentity(messages[k])))) return; }   // 신고 #323-13: 놓친 턴이 없으면(대부분) 폴더를 통째로 복사하지 않는다
    const todo = planBackfill(messages, { from: ais[0], to: i - 1, size: 1 }, folder).groups.flat().filter((k) => !stoppedH.has(messageIdentity(messages[k]))).slice(-GAP_MAX);
    for (const k of todo) { const r = await aiTask("장기기억 자동 기록(놓친 턴)", () => analyzeAt(ci, ti, [k], { keepAhead: true })); log(`놓친 턴 기록: ${k}번 → ${typeof r === "string" ? r : "ok"}`); if (typeof r === "string") break; }
  }
  // kind: "output"(응답 직후 훅) | "confirm"(다음 입력을 보낼 때). 설정한 자동 기록 시점과 맞는 쪽만 일정을 잡는다.
  let lastKind = "output";
  // 3.0.8(채팅 속도): 출력 훅은 스트리밍 조각마다 불린다. 조각마다 인덱스 전체를 읽어 풀던 것을 3초 동안은 지난 값으로 쓴다(바뀐 설정은 늦어도 3초 뒤 반영).
  let schedCache = { at: -Infinity, confirm: false, ms: 4000 };
  async function schedule(kind = "output") {
    if (Date.now() - schedCache.at > 3000) {
      const idx = await store.getIndex().catch(() => null);
      schedCache = { at: Date.now(), confirm: confirmOf(idx) === "next", ms: Math.max(0, Number(idx?.settings?.debounceSec ?? 4) * 1000) };   // 화면 설정은 없앰(기본 4초). 시험은 짧은 값을 넣어 쓴다
    }
    if ((kind === "confirm") !== schedCache.confirm) return;
    clearTimeout(timer); dirty = true; lastKind = kind;
    timer = setTimeout(() => tick(), schedCache.ms);
  }
  const onOutput = (text) => { noteStreamChunk(); session.hooks++; session.hookAt = Date.now(); schedule("output").catch(() => {}); return text; };  // 본문은 그대로 반환
  // 사용자가 다음 말을 보내는 순간(요청 직전 훅)에 부른다: 직전 응답을 확정해 기록하기 시작한다.
  let confirmAt = 0;
  const confirmNext = () => { confirmAt = Date.now(); return schedule("confirm"); };
  // 출력 훅이 안 불리는 환경 대비: 화면 갱신 때 30초에 한 번, 현재 채팅의 마지막 AI 응답이 최근 것이면 점검한다(같은 응답은 해시로 중복 방지).
  const onDisplay = (text) => {
    session.displays++;
    if (!running && !timer && Date.now() - lastTickAt > 30000) { lastTickAt = Date.now(); recentCheck().catch(() => {}); }
    return text;
  };
  onDisplay.duskTag = "memoryrunner";
  async function recentCheck() {
    // 신고 #5: next(기본)에서는 출력 일정이 어차피 잡히지 않는다 → 채팅을 통째로 읽기 전에 끝낸다
    if (confirmOf(await (store.peekIndex ?? store.getIndex)()) !== "now") return;
    const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex();
    if (!(ci >= 0) || !(ti >= 0)) return;
    const chat = await api.getChatFromIndex(ci, ti), i = aiIndexes(chat?.message ?? []).at(-1) ?? -1;
    const t = chat?.message?.[i]?.time;
    if (i < 0 || (typeof t === "number" && Date.now() - t > 10 * 60e3)) return;
    schedule().catch(() => {});
  }

  async function start() {
    await store.migrate().catch((e) => log("v1 이전 실패", e?.message ?? e));
    if (typeof api.addRisuScriptHandler !== "function") { await status({ hook: "unavailable", lastError: "이 환경에서는 출력 훅 API를 사용할 수 없어요." }); return false; }
    try {
      await api.addRisuScriptHandler("output", onOutput); started = true;
      try { await api.addRisuScriptHandler("display", onDisplay); } catch (e) { log("display 보조 훅 등록 실패", e?.message ?? e); }
      await status({ hook: "ready" }); return true;
    }
    catch (e) { await status({ hook: "error", lastError: String(e?.message ?? e).slice(0, 300) }); return false; }
  }

  // 수동·일괄 분석. range: {from,to} 메시지 인덱스(포함). AI 응답 3개씩 묶음.
  // 반환: groups·calls·tokens + 현황(total 범위 안 AI 응답 수, done 분석됨, todo 미처리, failed 미처리 중 지난번 실패한 것)
  // holdLast(12-11 #145): '다음 입력 때 기록' 방식이면 맨 끝 응답은 아직 확정 전(리롤 중일 수 있음)이라 미분석으로 세지 않는다(held로 따로)
  // 신고 #377: 계획에는 '어느 응답까지 기억했나'만 필요한데 폴더(수 MB)를 통째로 복사했다 → 그 판단에 쓰는 칸만 옮긴다
  const markOf = (r) => ({ h: r.h, mid: r.mid, at: r.at, c: r.c, legacy: r.legacy, carried: r.carried, orphan: r.orphan }), marksOf = (l) => (l ?? []).filter(Boolean).map(markOf), copyOf = (l) => (Array.isArray(l) ? [...l] : l);
  const progressOf = (f) => ({ people: Object.fromEntries(Object.entries(f.people ?? {}).map(([k, p]) => [k, { records: marksOf(p?.records) }])), scenes: marksOf(f.scenes), cursor: f.cursor ? { ...f.cursor } : null, done: copyOf(f.done), failedBackfill: copyOf(f.failedBackfill) });
  // index: 같은 메시지로 만든 indexMessages 결과(있으면 말의 지문을 다시 계산하지 않는다)
  function planBackfill(messages, { from = 0, to = Infinity, all = false, size = 3, holdLast = false, index = null } = {}, folder = null) {   // all: 이미 분석한 응답도 포함(다시 분석)
    let ai = aiIndexes(messages).filter((i) => i >= from && i <= to), held = 0;
    if (holdLast && !all && ai.length && ai.at(-1) === messages.length - 1) { ai = ai.slice(0, -1); held = 1; }
    // 예전 완료 목록·앵커를 새 식별자로 맞춘 복사본으로 계획한다(저장된 폴더 자체는 여기서 수정하지 않는다).
    const normalized = folder ? progressOf(folder) : null, ix = index ?? indexMessages(messages);
    if (normalized) { rescueAnchors(normalized, messages, ix); reconcile(normalized, messages, ix); }
    const done = doneHashes(normalized), failedSet = new Set(normalized?.failedBackfill ?? []);
    const hOf = (i) => ix.list[i].h;
    const todo = all ? ai : ai.filter((i) => !done.has(hOf(i)));
    const per = batchSize(size);
    const groups = []; for (let k = 0; k < todo.length; k += per) groups.push(todo.slice(k, k + per));
    const chars = groups.reduce((n, g) => n + g.reduce((s, i) => s + extractMessageText(messages[i]).length, 0) + 4000, 0);
    return { groups, calls: groups.length, tokens: Math.round(chars / 1.5), total: ai.length, done: ai.length - todo.length, todo: todo.length, held, failed: todo.filter((i) => failedSet.has(hOf(i))).length };
  }
  // 서버 분석 중계: 서버가 요청한 모델 호출을 기존 방식(리스 보조 모델·내 API 모델·인증 포함)으로 한다
  const relayCall = (settings, signal) => async (msgs, pick) => run(msgs, { ...(await modelOf(settings)), noUserPrompts: true, ...(pick?.timeoutSec ? { timeoutSec: pick.timeoutSec } : {}) }, signal);
  // 리스 화면을 다시 열었을 때 서버에서 중계를 기다리던 분석을 이어서 한다
  //   이어받을 작업이 있을 때만 aiTask("지난 대화 분석")로 묶어 '생성 중지'가 server.resume·중계 호출에 닿게 한다(중지 → Cellar cancel).
  async function resumeServer({ signal, onProgress } = {}) {
    if (!server?.resume) return null;
    const idx = await store.getIndex();
    if (idx.settings?.serverAnalysis === false) return null;
    const pending = server.pendingResume ? await server.pendingResume() : undefined;
    if (pending === null) return null;
    const out = await aiTask("지난 대화 분석", (taskSignal) => { const sg = anySignal(signal, taskSignal);
      return server.resume({ relay: relayCall(idx.settings, sg), signal: sg, onProgress, ...(pending ? { pending } : {}) }); });
    if (out?.job?.chaId && out.job.state !== "cancelled") {
      store.dropCache?.();
      await store.updateFolder(String(out.job.chaId), String(out.job.chatId), () => {}).catch(() => {});
      notify(`서버에서 이어서 한 지난 대화 분석이 끝났어요 (${out.total - out.failed.length}/${out.total}).`);
    }
    return out;
  }
  // 2.2.11: '생성 중지'로 멈추게 aiTask로 묶는다(중지 → 작업 신호가 끊겨 다음 묶음으로 안 넘어가고, 서버 분석이면 Cellar에 cancel).
  //   묶음 크기(설정 backfillBatch, 기본 3)·동시 처리(backfillParallel, 기본 1, 최대 3 — 요청 한도(429)가 나면 하나씩 줄인다).
  async function backfill(charIndex, chatIndex, range, opts = {}) {
    return aiTask("지난 대화 분석", (taskSignal) => backfillRun(charIndex, chatIndex, range, { ...opts, signal: anySignal(opts.signal, taskSignal) }));
  }
  async function backfillRun(charIndex, chatIndex, range, { signal, onProgress, redo = false, control = null } = {}) {
    // 캐릭터·채팅·폴더는 처음에 한 번만 읽는다(묶음마다 읽으면 수백 번 통째 복사 → 모바일 메모리 부족).
    const chat = await api.getChatFromIndex(charIndex, chatIndex), character = await readCharNow(api, charIndex);   // 이어지는 분석 내내 붙잡으므로 다른 채팅의 글은 뺀 사본(#320-19)
    const folder = await store.getFolder(String(character.chaId), chatKeyOf(chat, chatIndex));
    const s0 = (await store.getIndex()).settings ?? {};
    const { groups: planned } = planBackfill(chat.message ?? [], { ...range, all: redo, size: s0.backfillBatch }, folder), groups = await splitHeavy(planned, chat.message ?? [], character, chat);
    if (groups.length && isGenerating(character)) throw new Error("응답을 생성하는 중이에요. 끝난 뒤 다시 시도해 주세요.");
    // Dusk Cellar 서버 분석: 쓸 수 있으면(서버 연결·기억이 서버에 저장·서버가 부를 수 있는 모델) 서버에서 돌린다. 아니면 아래 기기 방식.
    if (server && groups.length && (await store.getIndex()).settings?.serverAnalysis !== false) {
      const idx = await store.getIndex(), chaId = String(character.chaId), chatId = chatKeyOf(chat, chatIndex);
      const smId = idx.settings?.serverModel?.presetId;   // 서버 분석 전용 '내 API' 프리셋(없으면 분석 모델 그대로 → 리스 쪽 모델이면 중계)
      const prep0 = await server.prepare(smId ? { mode: "custom", presetId: smId } : await modelOf(idx.settings));
      if (prep0?.notice) notify(prep0.notice);   // 서버 분석 엔진 버전이 플러그인과 다름
      if (prep0) {
        const out = await server.run(prep0, {
          chaId, chatId, charName: character.name, chatName: chat.name ?? chat.chatName ?? "", messages: server.slim(chat.message ?? []),
          settings: idx.settings, bot: { ...(idx.bots[chaId] ?? {}), paused: false }, userNames: await userNames(), regex: prep ? await prep.entriesFor(character, chat) : [],
          prompts: await prompts?.().catch(() => null) ?? null, range: { from: range?.from ?? 0, to: Number.isFinite(range?.to) ? range.to : null, all: redo }, redo
        }, { signal, onProgress, relay: relayCall(idx.settings, signal) });
        if (out) {
          store.dropCache?.();   // 서버가 쓴 기억을 다시 읽게 하고, 인덱스의 폴더 요약을 맞춘다
          await store.updateFolder(chaId, chatId, () => {}).catch(() => {});
          return signal?.aborted ? { ...out, stopped: true } : out;
        }
      }
    }
    const msgs0 = chat.message ?? [];
    // 2.2.11 기기 처리 비용: 채팅 전체 해시 색인·AI 응답 위치는 한 번만 만들어 묶음마다 다시 쓴다(대조 reconcile 두 번 × 묶음 수 → 한 번)
    const shared = { character, chat, index: groups.length ? indexMessages(msgs0) : null, ais: groups.length ? aiIndexes(msgs0) : null };
    const failed = [], reasons = []; let n = 0, hardRun = 0, paused = "";
    if (groups.length && typeof link?.beforeBackfill === "function") { try { await link.beforeBackfill(); } catch (e) { log("지난 대화 분석 준비 실패", e?.message ?? e); } }   // 2.2.6 성적 지향 옮기기 등
    const extras = await backfillExtras(charIndex, chatIndex, shared, groups.length);
    let limit = parallelOf(s0.backfillParallel), busy = 0, next = 0, streamErr = null;
    const keepAhead = limit > 1;
    const one = async (g) => {   // 2.2.4 batch: 일괄 처리는 인물을 묶어 묻는다(memoryprompt analyzeLines group)
      // 요청 한도·시간 초과·서버 오류 같은 일시적 오류는 간격을 늘려 가며 2번까지 다시 시도한다(실패 원인은 reasons로 돌려준다).
      for (let attempt = 0; ; attempt++) {
        try { await analyzeAt(charIndex, chatIndex, g, { signal, manual: true, redo, shared, batch: true, keepAhead, wikiToo: !!extras?.potOn }); if (extras) extras.pot(g.at(-1)); hardRun = 0; return true; }
        catch (e) {
          const msg = String(e?.message ?? e).slice(0, 160);
          if (signal?.aborted || isStopError(e)) return false;   // 중지로 끊긴 묶음은 실패가 아니다(다음에 다시 분석 대상)
          const hitLimit = LIMIT_HIT.test(msg);
          if (hitLimit && limit > 1) { limit--; log(`요청 한도 — 동시 처리를 ${limit}개로 줄여요`); }
          if (attempt < 2 && TRANSIENT.test(msg)) { await new Promise((r) => setTimeout(r, retryMs * (attempt + 1) * (hitLimit ? 3 : 1))); continue; }
          // 신고 #365: 쉬었다 두 번 더 물어도 한도면 다음 묶음도 똑같이 걸린다 → 바로 멈춘다(예전엔 다음 묶음까지 해 보고 멈춤). ‘계속’을 누르면 같은 묶음을 읽은 데부터
          if (hitLimit && control?.pause && control.wait) { control.pause("요청 한도(429)에 걸려 멈췄어요. 읽은 데까지 저장해 뒀어요. 한도가 풀리면 ‘계속’을 눌러 주세요"); await control.wait(signal); if (signal?.aborted) return false; attempt = -1; continue; }
          failed.push(g); if (!reasons.includes(msg) && reasons.length < 5) reasons.push(msg);
          if (hitLimit) paused = "요청 한도(429)";
          else if (HARD_FAIL.test(msg) && ++hardRun >= 2) { const why = "검열·차단"; hardRun = 0; if (control?.pause) control.pause(`${why} 실패가 이어져 멈췄어요. 잠시 뒤 ‘계속’을 눌러 주세요`); else paused = why; }
          else if (!HARD_FAIL.test(msg)) hardRun = 0;
          return false;
        }
      }
    };
    await new Promise((done) => {
      const pump = () => {
        if (signal?.aborted || streamErr || paused) { if (!busy) done(); return; }
        if (next >= groups.length) { if (!busy) done(); return; }
        while (busy < limit && next < groups.length && !signal?.aborted && !streamErr && !paused) {
          const k = next++;
          busy++;
          (async () => {
            // 생성 중인지는 현재 채팅 하나만 5묶음마다 확인한다(캐릭터 전체 복사 금지).
            if (k > 0 && k % 5 === 0) { try { if (isChatStreaming(await api.getChatFromIndex(charIndex, chatIndex))) throw new Error("응답을 생성하는 중이에요. 끝난 뒤 다시 시도해 주세요."); } catch (e) { streamErr = e; return; } }
            if (control?.wait) { await control.wait(signal); if (signal?.aborted) return; }   // 신고 #62: 일시정지·한 단계씩
            await one(groups[k]);
            if (!signal?.aborted) onProgress?.(++n, groups.length, failed.length);
          })().catch((e) => { streamErr ??= e; }).finally(() => { busy--; pump(); });
        }
      };
      pump();
    });
    if (streamErr) throw streamErr;
    if (groups.length && typeof link?.afterBackfill === "function") { try { await link.afterBackfill({ turns: (chat.message ?? []).filter((m) => !isUserMessage(m)).length }); } catch (e) { log("지난 대화 분석 뒤처리 실패", e?.message ?? e); } }   // 2.2.6 처음 등장 성인 항목 무작위 등
    if (failed.length) {  // 실패한 응답은 기억해 두었다가 현황에 '실패'로 보여 준다(성공하면 applyAnalysis가 지운다)
      const msgs = chat.message ?? [], hs = failed.flat().map((i) => messageIdentity(msgs[i]));
      await store.updateFolder(String(character.chaId), chatKeyOf(chat, chatIndex), (f) => { f.failedBackfill = [...new Set([...(f.failedBackfill ?? []), ...hs])].slice(-500); }).catch(() => {});
    }
    if (extras && !signal?.aborted) await extras.finish({ signal });
    return { total: groups.length, failed, reasons, done: n, ...(paused ? { paused } : {}), ...(signal?.aborted ? { stopped: true } : {}) };
  }
  // 지난 대화 분석에 리수폿 위키 기록·Erosync도 함께(설정 '지난 대화 분석에 함께 기록', 기본 켜짐).
  // 리수폿: 묶음마다 마지막 응답을 리수폿 Writer에 맡긴다(묶음당 호출 1번 더). Erosync: 끝나고 한 번, 인물 성향이 비어 있으면 전체 분석.
  // 둘 다 꺼져 있거나 쓸 수 없으면 아무것도 하지 않는다(지금처럼 기억만).
  async function backfillExtras(charIndex, chatIndex, shared, count) {
    if (!count) return null;
    let on = true; try { on = (await store.getIndex()).settings?.backfillExtras !== false; } catch { /* 기본 켜짐 */ }
    if (!on) return null;
    let potOk = typeof link?.backfillPot === "function";
    if (potOk && typeof link.backfillPotReady === "function") { try { potOk = await link.backfillPotReady(shared.character) !== false; } catch { potOk = false; } }
    return {
      potOn: potOk,
      pot: (i) => { if (!potOk) return; try { link.backfillPot(charIndex, chatIndex, i, shared); } catch (e) { log("리수폿 함께 기록 실패", e?.message ?? e); } },
      async finish({ signal } = {}) {
        if (potOk && typeof link.backfillPotWait === "function") { try { await link.backfillPotWait(charIndex, chatIndex, signal); } catch (e) { log("리수폿 기록 대기 실패", e?.message ?? e); } }
        if (typeof link?.backfillErosync === "function") { try { await link.backfillErosync(); } catch (e) { log("Erosync 함께 분석 실패", e?.message ?? e); } }
      }
    };
  }

  return { start, onOutput, confirmNext, tick, analyzeAt, prepareLatest, analyzeLatest: async (ci, ti) => { const i = await latestAiIndex(ci, ti); if (i < 0) throw new Error("분석할 AI 응답이 없어요.");
    // 2.5.7 인물 위키도 이때 같이 기록한다(예전엔 기억만 해서, 다음 말을 보내면 같은 응답을 또 분석했다). 위키 기록 결과를 기억이 그대로 써서 호출은 1번
    let pot = false; try { const x = await backfillExtras(ci, ti, { chat: await api.getChatFromIndex(ci, ti), character: await api.getCharacterFromIndex(ci) }, 1); if (x?.potOn) { x.pot(i); pot = true; await link.backfillPotWait?.(ci, ti); } } catch (e) { log("마지막 응답 위키 기록 실패", e?.message ?? e); }
    return analyzeAt(ci, ti, [i], { manual: true, combine: pot }); },
    planBackfill, backfill, resumeServer, digestIfNeeded, session: () => ({ ...session }), isStarted: () => started, stop: () => clearTimeout(timer) };
}
