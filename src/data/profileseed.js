// addon-rebuild: 인물 기본 성격 + 채팅별 NSFW 값을 미리 만들어 둔다.
// 1) 위키에 문서만 있고 기본 성격이 없는 인물 → 기본 성격을 묶어서 만들고(최대 4명/호출), 성인 항목이 켜져 있으면 같은 답에 nsfw도 받는다.
// 2) 기본 성격은 있는데 이 채팅 nsfw가 없는 인물 → 위키 성격·성적 욕망·이상성향으로 nsfw만 묶어서 만든다(최대 4명/호출).
// nsfw는 장기기억 폴더(folder.nsfw[문서 id])에 채팅별로 저장한다(Erosync 프로필은 쓰지 않음). 같은 인물이 3번 실패하면 이번 세션엔 더 안 한다.
import { logEvent, logFailure } from "./memlog.js";
import { normalizeNsfw, withRolledSexual } from "../engine/nsfwprofile.js";
import { readSeedOpt, seedWikiNow } from "./adultseed.js";
import { rollAdult } from "../engine/adultseed.js";
import { userAdultProfile } from "../engine/useradult.js";
import { USER_NSFW_ID, userNsfwDoc, setUserNsfwNames } from "../engine/usernsfw.js";
import { dbRead } from "./dbcache.js";
import { primaryUserName } from "./usernames.js";
import { liveUserNames } from "../engine/pastpersona.js";
import { guessAxes } from "../engine/axisguess.js";

// 지금 페르소나 이름·설명(유저 칸 성인 프로필·성별 짐작에 씀)
// 채팅에 묶인 페르소나(chat.bindedPersona)가 있으면 그쪽이 먼저(기본 페르소나를 가져오던 문제)
export async function personaInfo(api, chat = null) {
  let db = null; try { db = api ? await dbRead(api, ["username", "personas", "selectedPersona"]) : null; } catch { db = null; }
  if (db) setUserNsfwNames(liveUserNames(db));
  const list = Array.isArray(db?.personas) ? db.personas : [];
  const bound = chat?.bindedPersona ? list.find((x) => x?.id === chat.bindedPersona) : null;
  const p = bound ?? list[db?.selectedPersona ?? 0];
  return { name: primaryUserName(db, chat), desc: String(p?.personaPrompt ?? "").trim().slice(0, 2500) };
}
// 유저 칸: 위키 문서·기본 성격이 없으니 페르소나 설명으로 성인 프로필을 만든다(3번 실패하면 이번 세션엔 그만)
export async function userNsfwNeed(api, have) {
  if (have?.[USER_NSFW_ID] || (nsfwTries.get(USER_NSFW_ID) ?? 0) >= 3) return null;
  const { name, desc } = await personaInfo(api);
  return { id: USER_NSFW_ID, name: name || userNsfwDoc().title, profile: ["플레이어 캐릭터({{user}})", desc && `페르소나 설명: ${desc}`].filter(Boolean).join("\n") };
}

const tries = new Map(), nsfwTries = new Map();   // docId → 실패 횟수(세션)
// 12-04 성향 빈 축: emptySeen = 빈 축인 채로 지나간 턴 수(세션), axTries = 묶음 생성 실패 횟수(세션)
const emptySeen = new Map(), axTries = new Map();
// 성향 축이 비어 있는 인물(기본 성격은 있음) — 화면의 '성향 빈 인물 n명'과 채우기 버튼이 쓴다
export function missingAxes(scope) {
  const profiles = scope?.people?.profiles ?? {};
  return Object.values(scope?.documents ?? {}).filter((d) => d?.type === "Character" && (profiles[d.id]?.axesEmpty ?? []).length).map((d) => ({ doc: d, profile: profiles[d.id], missing: profiles[d.id].axesEmpty }));
}
// 빈 축 채우기: 묶음 생성(최대 4명 한 호출) → 2번 실패한 인물은 기질 낱말로 추정(‘추정’ 표시). force면 턴 수를 기다리지 않는다(화면 버튼)
export async function fillAxes(rt, imp, { max = 4, force = false, log = () => {} } = {}) {
  const scope = rt?.wiki?.snapshot?.(); if (!scope) return { made: 0, guessed: 0 };
  const need = missingAxes(scope);
  for (const id of [...emptySeen.keys()]) if (!need.some((n) => n.doc.id === id)) emptySeen.delete(id);
  for (const n of need) emptySeen.set(n.doc.id, (emptySeen.get(n.doc.id) ?? 0) + 1);
  // 기록기가 먼저 물을 기회(3턴)를 준다 — 그 뒤에도 비어 있으면 뒤에서 묶어서
  const ripe = need.filter((n) => force || (emptySeen.get(n.doc.id) ?? 0) >= 3);
  const ask = ripe.filter((n) => (axTries.get(n.doc.id) ?? 0) < 2).slice(0, max), guess = ripe.filter((n) => (axTries.get(n.doc.id) ?? 0) >= 2);
  let made = 0, guessed = 0;
  if (ask.length && typeof imp?.runAxes === "function") {
    const r = await imp.runAxes(ask.map((n) => ({ id: n.doc.id, name: n.doc.title || n.doc.id, profile: profileText(n.profile), missing: n.missing })))
      .catch((e) => ({ made: [], failed: ask.map((n) => ({ id: n.doc.id, error: e?.message ?? String(e) })) }));
    made = r.made.length;
    if (made) logEvent({ area: "성향 채우기", title: `${made}명 · ${r.made.map((id) => scope.documents?.[id]?.title ?? id).join(", ")}` });
    for (const f of r.failed) fail("성향 채우기", scope.documents?.[f.id]?.title ?? f.id, "성향 숫자", { ...f, error: f.error }, axTries);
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
  return { made, guessed };
}
let running = null;

export function missingProfiles(scope) {
  const profiles = scope?.people?.profiles ?? {};
  return Object.values(scope?.documents ?? {}).filter((d) => d?.type === "Character" && !profiles[d.id] && (tries.get(d.id) ?? 0) < 3);
}
export function missingNsfw(scope, nsfwMap) {
  const profiles = scope?.people?.profiles ?? {};
  return Object.values(scope?.documents ?? {}).filter((d) => d?.type === "Character" && profiles[d.id] && !nsfwMap?.[d.id] && (nsfwTries.get(d.id) ?? 0) < 3 && profiles[d.id].sexualDesireEnabled !== false);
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

// seed: 무작위 성인 항목(성적 욕망·이상성향)을 성인 프로필보다 먼저 넣는다(지난 대화 분석에서 이미 진행한 채팅이면 false)
export function ensureProfiles(memory, { max = 4, log = () => {}, api = null, wait = 0, step = 3000, seed = true } = {}) {
  return running ??= (async () => {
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
    const scope = rt.wiki.snapshot?.();
    const nameOf = (id) => scope?.documents?.[id]?.title || (id === USER_NSFW_ID ? userNsfwDoc().title : id);
    const nsfwOut = {};   // id → raw
    let made = 0;
    // 12-05 신고: 무작위 성적 욕망·이상성향이 성인 프로필에 안 들어갔다 — 예전엔 성인 프로필을 먼저 만들고 무작위 항목은 그 뒤에 넣었다.
    // 무작위가 켜져 있으면 ① 기본 성격만 만들고 ② 무작위 항목을 넣은 뒤 ③ 그 글로 성인 프로필을 만든다
    let opt = null; try { opt = api ? await readSeedOpt(api) : null; } catch { opt = null; }
    const seedOn = !!(seed && api && opt?.on && (opt.desires || opt.kinks));

    // 1) 기본 성격(+nsfw)
    const todo = missingProfiles(scope).slice(0, max);
    if (todo.length && typeof imp.runCharacters === "function") {
      const r = await imp.runCharacters(todo.map((d) => d.id), { nsfw: adult && !seedOn }).catch((e) => ({ made: [], failed: todo.map((d) => ({ id: d.id, error: e?.message ?? String(e) })) }));
      made = r.made.length;
      if (made) logEvent({ area: "기본 성격 만들기", title: `${made}명 · ${r.made.map(nameOf).join(", ")}${adult ? ` · 성인 프로필 ${r.made.filter((id) => r.nsfw?.[id]).length}명 함께` : ""}` });
      for (const f of r.failed) fail("기본 성격 만들기", nameOf(f.id), "성격", f, tries);
      Object.assign(nsfwOut, r.nsfw ?? {});
      if (r.deferred) return made;
    }

    // 1-2) 12-04 기본 성격은 있는데 성향 축이 빈 인물(새 4축이 생기기 전 인물 포함)
    if (!tools.busy?.() && !autoBusy()) await fillAxes(rt, imp, { max, log }).catch((e) => log(`성향 채우기 실패 ${e?.message ?? e}`));

    // 1-3) 12-05 무작위 성인 항목을 성인 프로필보다 먼저
    if (seedOn) await seedWikiNow(api, memory, log).catch((e) => log(`성인 항목 무작위 기록 실패 ${e?.message ?? e}`));

    // 2) 성격은 있는데 이 채팅 nsfw가 없는 인물
    if (adult && cur && typeof imp.runNsfw === "function" && !tools.busy?.() && !autoBusy()) {
      const folder = await memory.store.getFolder(cur.chaId, cur.chatId).catch(() => null);
      const have = { ...(folder?.nsfw ?? {}), ...nsfwOut };
      // 방금 넣은 무작위 항목은 저장본에 먼저 들어가 있다(실행 중 위키 사본은 늦을 수 있음)
      const after = rt.wiki.snapshot?.(), prof = { ...(after?.people?.profiles ?? {}), ...(folder?.wiki?.people?.profiles ?? {}) };
      const need = missingNsfw(after, have).slice(0, max).map((d) => ({ id: d.id, name: d.title || d.id, profile: profileText(prof[d.id]) }));
      const me = await userNsfwNeed(api, have).catch(() => null);
      // 12-05: 내 칸에 적어 둔(또는 뽑은) 성적 욕망·이상성향도 함께 — 예전엔 페르소나 설명만 보내 '다시 만들기'와 결과가 달랐다
      if (me) { const ua = userAdultProfile(folder); if (ua) me.profile = [me.profile, ua].join("\n"); }
      if (me && need.length < max) need.push(me);
      if (need.length) {
        const r = await imp.runNsfw(need).catch((e) => ({ byId: {}, failed: need.map((p) => ({ id: p.id, error: e?.message ?? String(e) })) }));
        Object.assign(nsfwOut, r.byId);
        for (const f of r.failed) fail("성인 프로필 만들기", need.find((p) => p.id === f.id)?.name ?? f.id, "성인 프로필", f, nsfwTries);
      }
    }

    // 저장(채팅별). 무작위 성적 수치 옵션이 켜져 있으면 그 값으로 덮는다(기억 옵션 ‘처음 등장 때 성인 항목 무작위로’)
    const ids = Object.keys(nsfwOut);
    if (ids.length && cur) {
      const saved = [], bad = [];
      await memory.store.updateFolder(cur.chaId, cur.chatId, (f) => {
        f.nsfw ??= {};
        for (const id of ids) {
          if (f.nsfw[id]?.by === "user") continue;   // 사용자가 고친 값은 덮지 않는다
          let n = normalizeNsfw(nsfwOut[id]);
          if (!n) { bad.push(id); continue; }
          if (opt?.on && opt.sexual) n = withRolledSexual(n, rollAdult(nameOf(id), null, opt).sexual);
          f.nsfw[id] = n; saved.push(id);
        }
      });
      if (saved.length) logEvent({ area: "성인 프로필 만들기", title: `${saved.length}명 · ${saved.map((id) => `${nameOf(id)}(체위·장소 ${nsfwOut[id]?.positions?.length ?? 0})`).join(", ")}` });
      for (const id of bad) fail("성인 프로필 만들기", nameOf(id), "성인 프로필", { id, error: "문제: 답의 nsfw 값이 비었거나 형식이 맞지 않아요" }, nsfwTries);
    }
    if (made) log(`기본 성격이 없던 인물 ${made}명의 성격을 만들었어요`);
    return made;
  })().finally(() => { running = null; });
}
