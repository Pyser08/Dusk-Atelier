// addon-rebuild: 인물 기본 성격 + 채팅별 NSFW 값을 미리 만들어 둔다.
// 1) 위키에 문서만 있고 기본 성격이 없는 인물 → 기본 성격을 묶어서 만들고(최대 4명/호출), 성인 항목이 켜져 있으면 같은 답에 nsfw도 받는다.
// 2) 기본 성격은 있는데 이 채팅 nsfw가 없는 인물 → 위키 성격·성적 욕망·이상성향으로 nsfw만 묶어서 만든다(최대 4명/호출).
// nsfw는 장기기억 폴더(folder.nsfw[문서 id])에 채팅별로 저장한다(Erosync 프로필은 쓰지 않음). 같은 인물이 3번 실패하면 이번 세션엔 더 안 한다.
import { logEvent, logFailure } from "./memlog.js";
import { normalizeNsfw, withRolledSexual, hasAdultNsfw, mergeNsfwPart, AXIS_KEYS } from "../engine/nsfwprofile.js";
import { readSeedOpt } from "./adultseed.js";
import { rollAdult } from "../engine/adultseed.js";
import { USER_NSFW_ID, userNsfwDoc, setUserNsfwNames, myDocs } from "../engine/usernsfw.js";
import { dbRead } from "./dbcache.js";
import { primaryUserName } from "./usernames.js";
import { liveUserNames } from "../engine/pastpersona.js";
import { guessAxes } from "../engine/axisguess.js";
import { fillPositions, aboutOf, worldOf } from "../engine/positionpick.js";

// 지금 페르소나 이름·설명(유저 칸 성인 프로필·성별 짐작에 씀)
// 채팅에 묶인 페르소나(chat.bindedPersona)가 있으면 그쪽이 먼저(기본 페르소나를 가져오던 문제)
export async function personaInfo(api, chat = null) {
  let db = null; try { db = api ? await dbRead(api, ["username", "personas", "selectedPersona"]) : null; } catch { db = null; }
  if (db) setUserNsfwNames(liveUserNames(db, chat));
  const list = Array.isArray(db?.personas) ? db.personas : [];
  const bound = chat?.bindedPersona ? list.find((x) => x?.id === chat.bindedPersona) : null;
  const p = bound ?? list[db?.selectedPersona ?? 0];
  return { name: primaryUserName(db, chat), desc: String(p?.personaPrompt ?? "").trim().slice(0, 2500) };
}
// 유저 칸: 위키 문서·기본 성격이 없으니 페르소나 설명으로 성인 프로필을 만든다(3번 실패하면 이번 세션엔 그만)
// 12-06 신고 #105: 지금 채팅 객체(묶인 페르소나를 읽으려고)
export async function currentChatObj(memory, api) {
  try { const cur = await memory?.switches?.currentChat?.(); if (cur && Number.isInteger(cur.ci) && Number.isInteger(cur.ti)) return await api.getChatFromIndex(cur.ci, cur.ti); } catch { /* 모름 */ }
  return null;
}
export async function userNsfwNeed(api, have, chat = null) {
  if (have?.[USER_NSFW_ID] || (nsfwTries.get(USER_NSFW_ID) ?? 0) >= 3) return null;
  const { name, desc } = await personaInfo(api, chat);
  return { id: USER_NSFW_ID, name: name || userNsfwDoc().title, age: desc, profile: ["플레이어 캐릭터({{user}})", desc && `페르소나 설명: ${desc}`].filter(Boolean).join("\n") };
}

const tries = new Map(), nsfwTries = new Map();   // docId → 실패 횟수(세션)
// 12-04 성향 빈 축: emptySeen = 빈 축인 채로 지나간 턴 수(세션), axTries = 묶음 생성 실패 횟수(세션)
const emptySeen = new Map(), axTries = new Map(), genTries = new Map();   // genTries: 12-11 일반 칸 실패 횟수
// 성향 축이 비어 있는 인물(기본 성격은 있음) — 화면의 '성향 빈 인물 n명'과 채우기 버튼이 쓴다
export function missingAxes(scope) {
  const profiles = scope?.people?.profiles ?? {};
  return Object.values(scope?.documents ?? {}).filter((d) => d?.type === "Character" && (profiles[d.id]?.axesEmpty ?? []).length).map((d) => ({ doc: d, profile: profiles[d.id], missing: profiles[d.id].axesEmpty }));
}
// 빈 축 채우기: 묶음 생성(최대 4명 한 호출) → 2번 실패한 인물은 기질 낱말로 추정(‘추정’ 표시). force면 턴 수를 기다리지 않는다(화면 버튼)
// 12-11 general: 일반 칸(8성향·사람다움)이 빈 인물 [{id,name,profile}] — 성향 축 호출에 함께 묻는다(호출 1번). 반환 general: {id: raw}
export async function fillAxes(rt, imp, { max = 4, force = false, log = () => {}, general = [], slot = null } = {}) {
  const scope = rt?.wiki?.snapshot?.(); if (!scope) return { made: 0, guessed: 0 };
  const need = missingAxes(scope);
  for (const id of [...emptySeen.keys()]) if (!need.some((n) => n.doc.id === id)) emptySeen.delete(id);
  for (const n of need) emptySeen.set(n.doc.id, (emptySeen.get(n.doc.id) ?? 0) + 1);
  // 기록기가 먼저 물을 기회(3턴)를 준다 — 그 뒤에도 비어 있으면 뒤에서 묶어서
  const ripe = need.filter((n) => force || (emptySeen.get(n.doc.id) ?? 0) >= 3);
  const ask = ripe.filter((n) => (axTries.get(n.doc.id) ?? 0) < 2).slice(0, max), guess = ripe.filter((n) => (axTries.get(n.doc.id) ?? 0) >= 2);
  let made = 0, guessed = 0, genOut = {};
  const people = ask.map((n) => ({ id: n.doc.id, name: n.doc.title || n.doc.id, profile: profileText(n.profile), missing: n.missing }));
  for (const g of general) { const p = people.find((x) => x.id === g.id); if (p) p.general = true; else if (people.length < max) people.push({ id: g.id, name: g.name, profile: g.profile, missing: [], general: true }); }
  if (people.length && typeof imp?.runAxes === "function" && (!slot || slot())) {
    const r = await imp.runAxes(people)
      .catch((e) => ({ made: [], failed: people.map((p) => ({ id: p.id, error: e?.message ?? String(e) })) }));
    made = r.made.length; genOut = r.general ?? {};
    if (made) logEvent({ area: "성향 채우기", title: `${made}명 · ${r.made.map((id) => scope.documents?.[id]?.title ?? id).join(", ")}` });
    for (const f of r.failed) { const p = people.find((x) => x.id === f.id); if (p?.missing?.length) fail("성향 채우기", scope.documents?.[f.id]?.title ?? f.id, "성향 숫자", { ...f, error: f.error }, axTries); else if (p?.general) fail("일반 칸 만들기", p.name, "일반 칸", { ...f, error: f.error }, genTries); }
  } else if (ask.length) for (const n of ask) axTries.set(n.doc.id, 2);   // AI를 못 쓰면 바로 추정으로
  if (guess.length) {
    // 저장은 importer(위키 엔진 쪽)가 한다 — 이 파일은 코어 번들이라 위키 엔진을 직접 import하지 않는다
    const ok = typeof imp?.estimateAxes === "function" ? await imp.estimateAxes(guess.map((n) => ({ id: n.doc.id, axes: guessAxes(n.profile, n.missing) }))).catch(() => false) : false;
    if (ok) {
      guessed = guess.length;
      logEvent({ area: "성향 채우기", title: `${guessed}명은 기질 낱말로 추정했어요 · ${guess.map((n) => n.doc.title).join(", ")}` });
    }
  }
  if (made || guessed) log(`성향 빈 칸을 채웠어요 · AI ${made}명 · 추정 ${guessed}명`);
  return { made, guessed, general: genOut };
}
let running = null;

export function missingProfiles(scope) {
  const profiles = scope?.people?.profiles ?? {};
  return Object.values(scope?.documents ?? {}).filter((d) => d?.type === "Character" && !profiles[d.id] && (tries.get(d.id) ?? 0) < 3);
}
// 신고 #382: 나는 유저 칸(actor:user) 하나만 만든다. 내 위키 문서에도 따로 만들어서 화면과 다른 값이 요청에 들어갔다
const mineOf = (scope, aliases) => new Set(myDocs({ wiki: scope, userAliases: aliases }).map((d) => d.id));
export function missingNsfw(scope, nsfwMap, aliases = []) {
  const profiles = scope?.people?.profiles ?? {}, mine = mineOf(scope, aliases);
  return Object.values(scope?.documents ?? {}).filter((d) => d?.type === "Character" && !mine.has(d.id) && profiles[d.id] && !hasAdultNsfw(nsfwMap?.[d.id]) && (nsfwTries.get(d.id) ?? 0) < 3 && profiles[d.id].sexualDesireEnabled !== false);
}
// 12-11 일반 칸(8성향·사람다움)이 빈 인물(성인 기록이 켜진 채팅만 — 예전에도 성인 호출이 같이 채우던 칸)
export function missingGeneral(scope, nsfwMap, aliases = []) {
  const profiles = scope?.people?.profiles ?? {}, mine = mineOf(scope, aliases);
  return Object.values(scope?.documents ?? {}).filter((d) => { if (d?.type !== "Character" || mine.has(d.id) || !profiles[d.id] || (genTries.get(d.id) ?? 0) >= 3) return false; const n = nsfwMap?.[d.id]; return !(n?.human || AXIS_KEYS.some((k) => Number.isFinite(n?.axes?.[k]))) && n?.by !== "user"; });
}
// 위키 성격 → nsfw 만들기에 넘길 글
export function profileText(p) {
  if (!p) return "";
  return [p.summary && `성격: ${p.summary}`, p.coreTraits?.length && `특성: ${p.coreTraits.join(", ")}`, p.values?.length && `가치: ${p.values.join(", ")}`,
    p.emotionExpression && `감정 표현: ${p.emotionExpression}`, p.intimacyStyle && `친밀감: ${p.intimacyStyle}`,
    p.sexualDesire?.text && `성적 욕망: ${p.sexualDesire.text}`, p.paraphilia?.text && `이상성향: ${p.paraphilia.text}`, p.longTermPatterns?.length && `패턴: ${p.longTermPatterns.join(" / ")}`].filter(Boolean).join("\n");
}
const censored = (m) => /^\s*검열[:：]/.test(String(m ?? ""));
function fail(area, name, what, f, list) {
  list.set(f.id, (list.get(f.id) ?? 0) + 1);
  const msg = String(f.error ?? "") || "문제: 이유를 받지 못했어요";
  logFailure({ area, title: `‘${name}’ ${what} ${censored(msg) ? "— 검열" : "— 문제"}`, error: msg, fallback: "다음 턴에 다시 시도해요(3번까지)" });
}

// 12-06 로어북 확인을 마친 인물 기록(채팅 폴더 f.adultLore) — adultseed.seedWikiNow가 이 뒤에만 무작위를 넣는다
async function markLore(memory, cur, ids) {
  if (!cur || !ids.length) return;
  await memory.store.updateFolder(cur.chaId, cur.chatId, (f) => { f.adultLore = [...new Set([...(f.adultLore ?? []), ...ids])].slice(-500); }).catch(() => {});
}
// 12-11 한 호출에 분석할 인물 수: 장기기억 설정 profileBatch(기본 5, 사용자). max를 주면 그 값
export const PROFILE_BATCH_DEFAULT = 5;
export const profileBatchOf = (settings) => { const n = Math.round(Number(settings?.profileBatch)); return n >= 1 && n <= 10 ? n : PROFILE_BATCH_DEFAULT; };
export function ensureProfiles(memory, { max = null, log = () => {}, api = null, wait = 0, step = 3000, slot = null } = {}) {
  // 12-11 보조 호출 3번 안: slot(종류)이 있으면 호출마다 자리를 받는다(턴 자동 실행). 없으면(버튼·지난 대화 분석 뒤) 예전처럼
  const may = (kind) => !slot || slot(kind);
  return running ??= (async () => {
    if (!(max >= 1)) { let st = null; try { st = (await memory?.store?.getIndex?.())?.settings; } catch { st = null; } max = profileBatchOf(st); }
    const flow = memory?.flow, rt = flow?.runtime?.(), tools = flow?.tools?.();
    const imp = tools?.importer;
    if (!rt?.wiki || !imp) return 0;
    let ps = {}; try { ps = rt.settings?.snapshot?.() ?? {}; } catch { /* 설정 없음 */ }
    if (ps.peopleProfileEnabled === false) return 0;
    // addon-rebuild: 성적 욕망·이상성향은 늘 함께 — 욕구 기록이 켜져 있는데 이상성향이 꺼진 예전 설정은 맞춘다
    if (ps.sexualDesireEnabled === true && ps.paraphiliaEnabled !== true) { try { rt.settings.update((s) => { s.paraphiliaEnabled = true; }); ps = rt.settings.snapshot?.() ?? { ...ps, paraphiliaEnabled: true }; logEvent({ kind: "info", area: "설정", title: "욕구 기록과 함께 이상성향 기록도 켰어요(늘 함께)" }); } catch { /* 설정 저장 실패면 이번엔 그대로 */ } }
    // 다른 위키 작업이나 응답 자동 기록 중이면 다음 턴에(겹치면 위키가 바뀌어 호출만 버려진다)
    const autoBusy = () => { try { const st = rt.auto?.status?.(); return !!(st?.running || ["running", "applying", "repairing", "checking"].includes(st?.phase)); } catch { return false; } };
    // 2.2.30: 턴 6초 뒤에 불리는데 그때 위키 기록이 아직 돌고 있으면 매번 그냥 끝나 기본 성격이 거의 안 생겼다 → 끝날 때까지 기다린다(wait ms까지)
    for (const until = Date.now() + wait; (tools.busy?.() || autoBusy()) && Date.now() < until;) await new Promise((r) => setTimeout(r, step));
    if (tools.busy?.() || autoBusy()) { if (wait) log("기본 성격 만들기: 위키 기록이 길어져 다음 응답 때 다시 해요"); return 0; }
    const cur = await memory.switches?.currentChat?.().catch?.(() => null);
    const adult = ps.sexualDesireEnabled === true;
    const chatObj = adult && cur ? await currentChatObj(memory, api) : null; if (adult && cur) await personaInfo(api, chatObj).catch(() => null);   // 어느 문서가 나인지 먼저 안다(#382)
    const scope = rt.wiki.snapshot?.();
    const nameOf = (id) => scope?.documents?.[id]?.title || (id === USER_NSFW_ID ? userNsfwDoc().title : id);
    const nsfwOut = {}, extraOf = {};   // id → raw, id → 그 인물 로어북·페르소나 글(체위·장소·플레이 고르기에 씀)
    const loreDone = [];   // 12-06 로어북 확인을 마친 인물(무작위 성적 욕망·이상성향은 이 뒤에만)
    let made = 0;

    // 1) 기본 성격(+nsfw)
    const todo = missingProfiles(scope).slice(0, max);
    if (todo.length && typeof imp.runCharacters === "function" && may("profile")) {
      // 12-11 한 턴 호출 3번 이내(사용자): 기본 성격은 묶음 1번만(넘친 인물은 다음 턴), 성인 칸은 여기서 묻지 않고 아래 성인 호출이 따로
      const r = await imp.runCharacters(todo.map((d) => d.id), { nsfw: false, maxCalls: 1, max }).catch((e) => ({ made: [], failed: todo.map((d) => ({ id: d.id, error: e?.message ?? String(e) })) }));
      made = r.made.length;
      if (made) logEvent({ area: "기본 성격 만들기", title: `${made}명 · ${r.made.map(nameOf).join(", ")}${r.waiting?.length ? ` · ${r.waiting.length}명은 다음 턴에` : ""}` });
      for (const f of r.failed) fail("기본 성격 만들기", nameOf(f.id), "성격", f, tries);
      if (adult) loreDone.push(...r.made);   // 로어북으로 성격을 만들 때 성적 욕망·이상성향도 로어북에서 받았다
      if (r.deferred) { await markLore(memory, cur, loreDone); return made; }
    }

    // 1-2) 일반 칸 호출 1번: 성향 축이 빈 인물(12-04) + 일반 칸(8성향·사람다움)이 빈 인물(12-11, 성인 기록이 켜진 채팅)
    const genOut = {};
    if (!tools.busy?.() && !autoBusy()) {
      let general = [];
      if (adult && cur) { const folder0 = await memory.store.getFolder(cur.chaId, cur.chatId).catch(() => null), sn = rt.wiki.snapshot?.(), pr0 = sn?.people?.profiles ?? {};
        general = missingGeneral(sn, folder0?.nsfw ?? {}, folder0?.userAliases).slice(0, max).map((d) => ({ id: d.id, name: d.title || d.id, profile: profileText(pr0[d.id]) })); }
      const fr = await fillAxes(rt, imp, { max, log, general, slot: slot ? () => may("general") : null }).catch((e) => { log(`성향 채우기 실패 ${e?.message ?? e}`); return null; });
      Object.assign(genOut, fr?.general ?? {});
    }

    // 2) 성격은 있는데 이 채팅 nsfw가 없는 인물
    if (adult && cur && typeof imp.runNsfw === "function" && !tools.busy?.() && !autoBusy()) {
      const folder = await memory.store.getFolder(cur.chaId, cur.chatId).catch(() => null);
      const have = { ...(folder?.nsfw ?? {}), ...nsfwOut };
      const after = rt.wiki.snapshot?.(), prof = after?.people?.profiles ?? {};
      const lack = missingNsfw(after, have, folder?.userAliases);
      const need = lack.slice(0, max).map((d) => ({ id: d.id, name: d.title || d.id, aliases: d.aliases ?? [], lore: true, profile: profileText(prof[d.id]) }));
      const me = await userNsfwNeed(api, have, chatObj).catch(() => null);
      if (me && need.length < max) need.push(me);
      if (need.length && may("adult")) {
        const r = await imp.runNsfw(need, { part: "adult" }).catch((e) => ({ byId: {}, failed: need.map((p) => ({ id: p.id, error: e?.message ?? String(e) })) }));
        Object.assign(nsfwOut, r.byId);
        Object.assign(extraOf, r.ownLore ?? {}); if (me && nsfwOut[me.id]) extraOf[me.id] = me.profile;
        for (const f of r.failed) fail("성인 프로필 만들기", need.find((p) => p.id === f.id)?.name ?? f.id, "성인 프로필", f, nsfwTries);
        loreDone.push(...(r.loreChecked ?? []), ...need.filter((p) => p.lore && (nsfwTries.get(p.id) ?? 0) >= 3).map((p) => p.id));   // 3번 실패하면 기다리지 않고 무작위로
        if (r.loreFilled?.length) logEvent({ area: "성인 프로필 만들기", title: `로어북에서 성적 욕망·이상성향을 가져왔어요 · ${r.loreFilled.map(nameOf).join(", ")}` });
      }
    }

    // 저장(채팅별). 무작위 성적 수치 옵션이 켜져 있으면 그 값으로 덮는다(기억 옵션 ‘처음 등장 때 성인 항목 무작위로’)
    // 12-11 일반 칸은 따로 받은 것이라 기존 값(성인 칸)에 합친다 — 성인 호출이 거절돼도 남는다
    const gids = Object.keys(genOut);
    if (gids.length && cur) {
      const got = [];
      await memory.store.updateFolder(cur.chaId, cur.chatId, (f) => { f.nsfw ??= {};
        for (const id of gids) { if (f.nsfw[id]?.by === "user") continue; const n = normalizeNsfw(genOut[id]); if (!n) { genTries.set(id, (genTries.get(id) ?? 0) + 1); continue; } f.nsfw[id] = mergeNsfwPart(f.nsfw[id], n, "general"); got.push(id); } });
      if (got.length) logEvent({ area: "일반 칸 만들기", title: `${got.length}명 · 8성향·사람다움 · ${got.map(nameOf).join(", ")}` });
    }
    const ids = Object.keys(nsfwOut);
    if (ids.length && cur) {
      let opt = null; try { opt = api ? await readSeedOpt(api) : null; } catch { opt = null; }
      const saved = [], bad = [], scp = rt.wiki.snapshot?.(), world = worldOf(scp);
      await memory.store.updateFolder(cur.chaId, cur.chatId, (f) => {
        f.nsfw ??= {};
        for (const id of ids) {
          if (f.nsfw[id]?.by === "user") continue;   // 사용자가 고친 값은 덮지 않는다
          let n = normalizeNsfw(nsfwOut[id]);
          if (!n) { bad.push(id); continue; }
          if (opt?.on && opt.sexual) n = withRolledSexual(n, rollAdult(nameOf(id), null, opt).sexual);
          const pr = scp?.people?.profiles?.[id], doc = scp?.documents?.[id] ?? { title: nameOf(id) }, m = mergeNsfwPart(f.nsfw[id], n, "adult");
          f.nsfw[id] = fillPositions(m, { seed: `${id}|${doc.title}`, about: aboutOf(doc, pr, extraOf[id]), world, taste: [pr?.sexualDesire?.text, pr?.paraphilia?.text].filter(Boolean).join("\n"), limits: m.tags?.limits }); saved.push([id, f.nsfw[id].positions?.length ?? 0]);   // 12-11 일반 칸(먼저 받은 8성향·사람다움)은 남긴다
        }
      });
      if (saved.length) logEvent({ area: "성인 프로필 만들기", title: `${saved.length}명 · ${saved.map(([id, k]) => `${nameOf(id)}(체위·장소 ${k})`).join(", ")}` });
      for (const id of bad) fail("성인 프로필 만들기", nameOf(id), "성인 프로필", { id, error: "문제: 답의 nsfw 값이 비었거나 형식이 맞지 않아요" }, nsfwTries);
    }
    await markLore(memory, cur, loreDone);
    if (made) log(`기본 성격이 없던 인물 ${made}명의 성격을 만들었어요`);
    return made;
  })().finally(() => { running = null; });
}
