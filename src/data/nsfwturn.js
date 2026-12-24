// addon-rebuild: 매 턴 기록기가 보고한 성인 프로필 변화(taste·sexval)를 이 채팅 폴더(folder.nsfw)에 반영한다.
import { raceFor, raceZones } from "../engine/races.js";
import { applyNsfwReports } from "../engine/nsfwprofile.js";
import { applyDrive, emptyDrive } from "../engine/scenedrive.js";
import { sameKoreanPerson } from "../engine/namekr.js";
import { logEvent } from "./memlog.js";
import { applyHumanReports } from "../engine/humanitems.js";
import { tickLife, usesToPrefs, ensureHotGoals, lustMode } from "../engine/nsfwlife.js";
import { readGauge } from "./gaugemult.js";
import { pruneWiki } from "../engine/wikiprune.js";
import { applyExtra, EXTRA_KINDS } from "../engine/memextra.js";
import { randomZones, sexZones } from "../engine/zonegen.js";
import { characterDocs, setUserNsfwNames, USER_NSFW_ID } from "../engine/usernsfw.js";
import { genderOf, setGender, guessGender } from "../engine/gender.js";
import { BODY_PARTS } from "../engine/humanitems.js";
import { userAdultText, addStoryUserAdult } from "../engine/useradult.js";
import { applyStoryAdult } from "../engine/adultseed.js";
import { personaInfo, currentChatObj } from "./profileseed.js";
import { restoreBody, saveBody } from "../engine/bodysnap.js";
import { aliveIn } from "../engine/memoryreconcile.js";
import { adultStatuses } from "./adultgate.js";
import { isCycleSection } from "../engine/pot/cycle-tracking.js";
import { EXT_TRAITS } from "../engine/recorder.js";

// 12-12 나이 확인: 성인으로 확인되지 않은 인물의 성적인 보고를 뺀다. ages: { 문서 id: 상태 }
const SEX_KINDS = new Set(["adultpref", "taste", "sexval", "zone", "act", "touch", "sat", "past", "gauge", "cum", "hist", "mark"]);
const docOfName = (f, name) => { const docs = characterDocs(f); return docs.find((x) => [x.title, ...(x.aliases ?? [])].some((n) => key(n) === key(name))) ?? docs.find((x) => sameKoreanPerson(x.title, name)); };
export function dropNonAdult(f, reports, ages) {
  return (reports ?? []).filter((r) => {
    if (r?.kind === "gauge" && r.key === "fat") return true;   // 피로는 성적인 값이 아니다
    if (!SEX_KINDS.has(r?.kind) && !(r?.kind === "trait" && EXT_TRAITS.has(String(r.field ?? "").toLowerCase()))) return true;
    const d = docOfName(f, r.name); return !!d && ages[d.id] === "adult";
  });
}
// 월경·임신 보고: 성인으로 확인된 인물 것만(상대도 미성년이면 그 관계는 뺀다)
export function dropNonAdultCycle(f, reports, ages) {
  return (reports ?? []).filter((r) => ages[docOfName(f, r?.name)?.id] === "adult").map((r) => r.sex?.length ? { ...r, sex: r.sex.filter((x) => ages[docOfName(f, x?.partner)?.id] !== "minor") } : r);
}
// 성관계 계획: 하는 쪽은 성인 확인 필요, 상대가 NPC면 그쪽도. 상대가 나면 미성년일 때만 뺀다
export const sexPairOk = (f, ages, actor, target) => { const x = docOfName(f, actor), y = docOfName(f, target); return ages[x?.id] === "adult" && (y?.id === USER_NSFW_ID ? ages[y.id] !== "minor" : ages[y?.id] === "adult"); };
export const hasSexual = (f) => Object.keys(f?.nsfw ?? {}).length > 0 || (f?.userAdult ?? []).length > 0 || !!f?.userCycle?.state || (f?.extra?.marks ?? []).length > 0 || Object.values(f?.wiki?.documents ?? {}).some((d) => d?.sections?.some(isCycleSection)) || Object.values(f?.life?.p ?? {}).some((L) => L?.lust > 0 || L?.sex?.n > 0) || Object.values(f?.drive?.goals ?? {}).some((g) => g?.kind === "sex") || Object.values(f?.wiki?.people?.profiles ?? {}).some((x) => x?.sexualDesire?.text || x?.paraphilia?.text);
// 미성년으로 확인된 인물의 성인 값은 답변 AI에게도 넣지 않는다. 저장본은 그대로 두고, 넣을 때 쓰는 사본에서만 뺀다
export function hideMinors(f, ages) {
  const ids = Object.keys(ages ?? {}).filter((id) => ages[id] === "minor"); if (!f || !ids.length) return f;
  const drop = (o, fix) => { if (!o) return o; const r = { ...o }; for (const id of ids) if (r[id]) { if (fix) r[id] = fix(r[id]); else delete r[id]; } return r; };
  const g = { ...f, nsfw: drop(f.nsfw, (n) => ({ axes: n.axes ?? {}, human: n.human, sexual: {}, pref: null, positions: [], seduction: null, humor: null, by: n.by, at: n.at, log: [] })), life: f.life ? { ...f.life, p: drop(f.life.p, (L) => ({ ...L, lust: 0, sex: undefined, uses: {}, sat: [], cum: undefined, hist: undefined })) } : f.life };
  const pr = f.wiki?.people?.profiles; if (pr) g.wiki = { ...f.wiki, people: { ...f.wiki.people, profiles: drop(pr, (x) => ({ ...x, sexualDesire: undefined, paraphilia: undefined })) } };
  if (g.wiki?.documents) g.wiki = { ...g.wiki, documents: Object.fromEntries(Object.entries(g.wiki.documents).map(([k, d]) => [k, ids.includes(k) && d?.sections?.some(isCycleSection) ? { ...d, sections: d.sections.filter((s) => !isCycleSection(s)) } : d])) };
  if (f.extra?.marks?.length) g.extra = { ...f.extra, marks: f.extra.marks.filter((m) => !ids.includes(docOfName(f, m.name)?.id)) };
  if (ids.includes(USER_NSFW_ID)) { g.userAdult = undefined; g.userCycle = undefined; }
  if (f.drive?.goals) g.drive = { ...f.drive, goals: Object.fromEntries(Object.entries(f.drive.goals).filter(([, x]) => x?.kind !== "sex" || ![x.actor, x.target].some((n) => ids.includes(docOfName(f, n)?.id)))) };
  return g;
}
export function dropNonAdultAims(f, list, ages) {
  const ok = (a) => a?.kind !== "sex" || sexPairOk(f, ages, a.actor, a.target);
  return (list ?? []).map((o) => (o?.aims ? { ...o, aims: o.aims.filter(ok) } : o));
}

const key = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const empty = () => ({ sexual: {}, axes: {}, pref: null, positions: [], seduction: null, humor: null, by: "ai", at: new Date().toISOString(), log: [] });

// 순수: 폴더(f) 안에서 반영. 반환 [{name, changed:[…]}]
// 성별이 바뀌었을 때(이야기·직접 고름) 새 성별 부위 성감대가 하나도 없으면 1~2곳 채운다(예전 부위는 지우지 않고 숨김). 반환: 채운 곳 수
export function fillSexZones(f, id, g) {
  const n0 = f?.nsfw?.[id];
  if (!n0 || (g !== "m" && g !== "f") || (n0.zones ?? []).some((z) => BODY_PARTS.find((p) => p.id === z.part)?.sex === g)) return 0;
  const add = sexZones(id, g, n0.zones ?? []);
  if (add.length) f.nsfw[id] = { ...n0, zones: [...(n0.zones ?? []), ...add] };
  return add.length;
}
export function applyNsfwQueue(f, reports) {
  const docs = characterDocs(f);
  const byDoc = new Map();
  for (const r of reports ?? []) {
    const doc = docs.find((d) => [d.title, ...(d.aliases ?? [])].some((n) => key(n) === key(r.name))) ?? docs.find((d) => sameKoreanPerson(d.title, r.name));
    if (!doc) continue;
    if (!byDoc.has(doc.id)) byDoc.set(doc.id, { doc, list: [] });
    byDoc.get(doc.id).list.push(r);
  }
  const out = [];
  // 12-06 대화에서 드러난 성적 욕망·이상성향 → 위키 인물 칸(나는 userAdult)에 바로. 그 칸의 무작위 줄은 빠진다
  const AX = { sexual_desire: "성적 욕망", paraphilia: "이상성향" };
  for (const r of reports ?? []) {
    if (r?.kind !== "adultpref" || !/^\{\{user\}\}$/i.test(String(r.name ?? "").trim())) continue;
    if (addStoryUserAdult(f, r.axis, r.text)) out.push({ name: "{{user}}", changed: [`${AX[r.axis]}: ${r.text}`] });
  }
  for (const { doc, list } of byDoc.values()) {
    for (const r of list.filter((x) => x.kind === "adultpref")) if (f.wiki && applyStoryAdult(f.wiki, doc.id, r.axis, r.text, { quote: r.quote, locks: f.adultLocks })) out.push({ name: doc.title, changed: [`${AX[r.axis]}: ${r.text}`] });
    f.nsfw ??= {};
    // 성별이 이야기에서 바뀌면 그 턴에 바로 바꾸고, 새 성별 부위 성감대가 하나도 없으면 1~2곳 채운다(예전 부위는 지우지 않고 숨김)
    const sx = list.filter((r) => r.kind === "sex").at(-1);
    if (sx && setGender(f, doc.id, sx.g, { by: "story", quote: sx.quote })) {
      const changed = [`성별 → ${sx.g === "m" ? "남성" : "여성"}`];
      const k = fillSexZones(f, doc.id, sx.g); if (k) changed.push(`성감대 ${k}곳 채움`);
      out.push({ name: doc.title, changed });
    }
    const a = applyNsfwReports(f.nsfw[doc.id] ?? empty(), list.filter((r) => r.kind === "taste" || r.kind === "sexval"));
    const b = applyHumanReports(a.nsfw, list.filter((r) => r.kind === "trait" || r.kind === "zone"));
    const changed = [...a.changed, ...b.changed];
    if (changed.length) { f.nsfw[doc.id] = b.nsfw; out.push({ name: doc.title, changed }); }
  }
  return out;
}

// 이름 → 이 채팅 성인 프로필(없으면 null)
export function nsfwByName(f, name) {
  const docs = characterDocs(f);
  const d = docs.find((x) => [x.title, ...(x.aliases ?? [])].some((n) => key(n) === key(name))) ?? docs.find((x) => sameKoreanPerson(x.title, name));
  return d ? f?.nsfw?.[d.id] ?? null : null;
}
// 장면 판단: 이번 턴 관찰 묶음들을 차례로 반영
export function applyDriveQueue(f, list) {
  const changed = [];
  for (const obs of list ?? []) { const r = applyDrive(f.drive ?? emptyDrive(), obs, { spont: (n) => nsfwByName(f, n)?.sexual?.sexualSpontaneity ?? null }); f.drive = r.drive; changed.push(...r.changed); }
  return changed;
}

// 엔진 계산(성욕·피로·경험·기념일 등): 이번 턴 행위·잠 보고와 장면 인물로 folder.life를 한 턴 진행. 반환: 바뀐 글
export function applyLifeTurn(f, { events = [], present = [], gauge = null, text = "", evKey = "", lust = "event", ages = null } = {}) {   // ages를 주면 달아오름 계획은 성인끼리만
  if (!f) return [];
  // 신고 #10: 기억 분석 전(첫 응답)이나 기억 분석을 끈 채팅은 cursor가 없어 행위·게이지 보고를 통째로 버렸다 → 마지막 번호(없으면 0)로 반영
  const turn = Number.isInteger(f.cursor?.at) ? f.cursor.at : Number.isFinite(f.life?.turn) ? f.life.turn : 0;
  const actors = events.map((e) => e.name), who = [...new Set([...present, ...actors])];
  const when = [...(f?.scenes ?? [])].filter((x) => !x.orphan && x.when).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0]?.when ?? "";
  const profOf = (d) => { const n = f?.nsfw?.[d.id], pr = d.id === USER_NSFW_ID ? { sexualDesire: { text: userAdultText(f, "sexual_desire") }, paraphilia: { text: userAdultText(f, "paraphilia") } } : f?.wiki?.people?.profiles?.[d.id];
    return { interest: n?.sexual?.eroticInterest ?? 50, mult: n?.lustMult ?? 1, spont: n?.sexual?.sexualSpontaneity, initiative: n?.axes?.initiative, when, boost: [n?.boost?.desire !== false && pr?.sexualDesire?.text, n?.boost?.para !== false && pr?.paraphilia?.text].filter(Boolean) }; };
  const date = String(when).match(/\d{1,5}-\d{1,2}-\d{1,2}/)?.[0] ?? "";   // 2.2.22 이야기 날짜(종족 발정기·첫 관계 날짜)
  const changed = tickLife(f, { turn, present: who, events, gauge, text, date, evKey }, profOf);
  changed.push(...ensureHotGoals(f, 90, lust, ages ? (a, b) => sexPairOk(f, ages, a, b) : undefined));   // 달아오름 90↑ → 장면 판단에 성관계 계획을 실제로 저장
  // 자주 쓴 체위·플레이 → 선호
  for (const [id, L] of Object.entries(f.life?.p ?? {})) {
    if (!f.nsfw?.[id] || !Object.keys(L.uses ?? {}).length) continue;
    const r = usesToPrefs(f.nsfw[id], L.uses); if (r.changed.length) { f.nsfw[id] = r.nsfw; changed.push(...r.changed); }
  }
  return changed;
}

const latestWhen = (f) => [...(f?.scenes ?? [])].filter((x) => !x.orphan && x.when).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0]?.when ?? "";
// 0.3.22 성감대가 비어 있는 성인 프로필 인물(이번 턴 장면 인물)에게 무작위 성감대를 넣는다. 반환: 채운 인물 이름
export function seedZones(f, present = [], ages = null) {   // ages를 주면 성인으로 확인된 인물만
  const docs = characterDocs(f).filter((d) => !ages || ages[d.id] === "adult"), done = [];
  const here = new Set(present.map(key));
  for (const d of docs) {
    const n = f?.nsfw?.[d.id];
    if (!n || n.zonesSeeded || (n.zones ?? []).length || !Object.keys(n.sexual ?? {}).length) continue;
    if (here.size && ![d.title, ...(d.aliases ?? [])].some((x) => here.has(key(x)))) continue;
    f.nsfw[d.id] = { ...n, zones: randomZones(d.id, { sex: genderOf(f, d) ?? "f" }), zonesSeeded: true };   // 모르면 예전처럼 여성
    done.push(d.title);
  }
  // 0.3.22 종족 성감대 기본값(종족이 정해지거나 바뀌면 한 번) — 직접 고친 부위는 건드리지 않음
  for (const d of docs) {
    const n = f?.nsfw?.[d.id]; if (!n || !Object.keys(n.sexual ?? {}).length) continue;
    const r = raceFor(f, [d.title, ...(d.aliases ?? [])]); if (!r.known || n.raceSeeded === r.id) continue;
    const zs = [...(n.zones ?? [])];
    for (const z of raceZones(r)) { const i = zs.findIndex((x) => x.part === z.part); if (i < 0) zs.push(z); else if (zs[i].src === "random" || zs[i].src === "race") zs[i] = { ...zs[i], level: Math.max(zs[i].level ?? 0, z.level), note: zs[i].note || z.note }; }
    f.nsfw[d.id] = { ...n, zones: zs, raceSeeded: r.id };
    if (raceZones(r).length) done.push(`${d.title}(${r.label})`);
  }
  return done;
}
export async function applyNsfwTurn(memory, log = () => {}, info = null, api = null) {
  const q0 = memory?.flow?.takeNsfw?.() ?? [], dq = memory?.flow?.takeDrive?.() ?? [];
  const ex = q0.filter((r) => EXTRA_KINDS.has(r.kind)), q1 = q0.filter((r) => !ex.includes(r));
  const events = q1.filter((r) => ["act", "sleep", "gauge", "past", "mood", "bond", "touch", "sat"].includes(r.kind)), q = q1.filter((r) => !events.includes(r));
  const present = (info?.people ?? []).map((p) => p?.name).filter(Boolean);
  if (!q.length && !dq.length && !events.length && !present.length && !ex.length) return 0;
  const cur = await memory.switches?.currentChat?.().catch?.(() => null);
  if (!cur) return 0;
  try { const ui = memory.flow?.runtime?.()?.wiki?.userIdentity; if (ui?.title) setUserNsfwNames([ui.title, ...(ui.aliases ?? []), ...((await memory.store.peekFolder?.(cur.chaId, cur.chatId).catch(() => null))?.userAliases ?? [])]); } catch { /* 이름 모름 → {{user}}만 */ }
  let personaG = null, personaDesc = ""; try { personaDesc = api ? (await personaInfo(api, await currentChatObj(memory, api)))?.desc ?? "" : ""; personaG = api ? guessGender(personaDesc) : null; } catch { personaG = null; }
  const ages = await adultStatuses(api, characterDocs(await memory.store.getFolder(cur.chaId, cur.chatId).catch(() => null)), { userAge: personaDesc });
  const gauge = await readGauge(api).catch(() => null);
  // 12-09 지운 응답(삭제·리롤)에서 바뀐 몸 상태(성욕·피로·경험·성감대·장면 계획)는 그 응답 직전으로 돌린 뒤 이번 응답을 반영한다
  let alive = null; try { const msgs = api ? (await currentChatObj(memory, api))?.message : null; if (Array.isArray(msgs) && msgs.length) alive = aliveIn(msgs); } catch { alive = null; }
  const lust = lustMode((await memory.store.getIndex?.().catch?.(() => null))?.settings?.inject?.lustMax);
  let out = [], drive = [], life = [], pruned = [], extra = [], zoned = [], undone = 0;
  await memory.store.updateFolder(cur.chaId, cur.chatId, (f) => { if (alive) undone = restoreBody(f, alive); saveBody(f, f.cursor);
    if (personaG) setGender(f, USER_NSFW_ID, personaG, { by: "persona" }); if (q.length) out = applyNsfwQueue(f, dropNonAdult(f, q, ages));
    if (ex.length) extra = applyExtra(f, dropNonAdult(f, ex, ages), { turn: Number.isInteger(f?.cursor?.at) ? f.cursor.at : 0, when: latestWhen(f) });
    zoned = seedZones(f, present, ages); if (dq.length) drive = applyDriveQueue(f, dropNonAdultAims(f, dq, ages)); life = applyLifeTurn(f, { events: dropNonAdult(f, events, ages), present, gauge, text: String(info?.rp ?? ""), evKey: String(info?.key ?? "").slice(0, 600), lust, ages });
    if (f.wiki?.documents) { const pr = pruneWiki(f.wiki); if (pr.removed.length) { f.wiki = pr.wiki; pruned = pr.removed; } } });
  if (undone) logEvent({ area: "몸·마음 계산", title: `지운 응답 ${undone}개에서 바뀐 몸 상태(성욕·피로·경험·성감대)를 그 전으로 되돌렸어요` });
  if (pruned.length) logEvent({ area: "위키 정리", title: `중요도 낮은 정보 ${pruned.length}개를 지웠어요 · ${[...new Set(pruned.map((x) => x.doc))].join(", ")}`, detail: pruned.map((x) => `${x.doc}: ${x.text}`) });
  if (extra.length) logEvent({ area: "이야기 기록", title: extra.join(" · ").slice(0, 160), detail: extra });
  if (zoned.length) logEvent({ area: "성감대", title: `성감대를 무작위로 채웠어요 · ${zoned.join(", ")}` });
  if (life.length) logEvent({ area: "몸·마음 계산", title: life.join(" · ").slice(0, 160), detail: life });
  for (const o of out) logEvent({ area: "성인 프로필", title: `${o.name} · ${o.changed.join(" · ")}` });
  if (drive.length) logEvent({ area: "장면 판단", title: drive.join(" · ").slice(0, 160), detail: drive });
  else if (dq.length) logEvent({ kind: "skip", area: "장면 판단", title: "이번 응답엔 새 계획·반응이 없었어요" });
  if (out.length) log(`성인 프로필 변화 반영: ${out.map((o) => o.name).join(", ")}`);
  return out.length + drive.length;
}
