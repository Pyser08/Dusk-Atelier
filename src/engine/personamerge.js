// 12-15 신고 #201: '페르소나와 합치기' — 페르소나(나)가 다른 인물로 갈라져 생긴 인물을 나에게 합친다(순수, folder를 직접 고침).
// · 이름(제목·별칭)은 '나의 다른 이름'(folder.userAliases)으로 → 장기기억 기록기와 위키 Writer가 다음부터 나로 본다
// · 사건 기록은 나({{user}}) 인물로, 관계·감정 기록의 이름도 {{user}}로
// · 위키 인물 문서는 지우고, 다른 문서가 그 문서를 가리키던 대상(target_refs)은 actor:user로 바꾼다(링크는 뺀다).
//   NPC끼리 감정 칸이 이 사람을 향했다면 나를 향한 NPC 감정은 그 칸에 둘 수 없어서 뺀다(나를 향한 마음은 관계 칸 몫)
// 되돌리기용으로 바뀌기 전 값(backup)을 돌려준다: 지운 인물·문서, 바뀐 다른 문서, 위키 인물 정보, 나의 다른 이름
import { duskMerge } from "./peoplemerge.js";
import { addUserAlias } from "./useralias.js";
import { relinkNames } from "./memoryuser.js";
import { NPC_EMOTION_SLOT } from "./pot/npc-emotion.js";
import { normalizeWikiScope } from "./pot/wiki-schema.js";

const USER = /^\{\{user\}\}$/i, ME = "actor:user";
const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
export const userKeyOf = (folder) => Object.keys(folder?.people ?? {}).find((k) => USER.test(String(folder.people[k]?.name ?? "").trim())) ?? null;

// 문서 하나 안에서 sid를 가리키는 곳을 바꾼다. 바뀌었으면 true
function retarget(doc, sid) {
  let changed = false;
  const swap = (list) => { if (!Array.isArray(list) || !list.includes(sid)) return list; changed = true; return [...new Set(list.map((r) => (r === sid ? ME : r)))]; };
  const drop = (list) => { if (!Array.isArray(list) || !list.includes(sid)) return list; changed = true; return list.filter((r) => r !== sid); };
  const touched = new Set(), set = (o, k, f, owner = o) => { if (Array.isArray(o?.[k])) { const v = f(o[k]); if (v !== o[k]) { o[k] = v; touched.add(owner); } } };
  set(doc, "links", drop);
  if (Array.isArray(doc.sections)) {
    const before = doc.sections.length;
    doc.sections = doc.sections.filter((s) => !(s?.provenance?.slotId === NPC_EMOTION_SLOT && (s.provenance.targetRefs ?? []).includes(sid)));
    if (doc.sections.length !== before) changed = true;
    for (const s of doc.sections) if (s?.provenance) { set(s.provenance, "targetRefs", swap, s); set(s.provenance, "links", drop, s); }
  }
  for (const m of Array.isArray(doc.metrics) ? doc.metrics : []) if (m) set(m, "targetRefs", swap);
  // 이미 나를 향한 같은 칸·수치가 있으면 옮겨 온 쪽을 뺀다(같은 칸이 둘이면 위키가 깨진다 — 원래 나를 향하던 쪽을 남김)
  const sig = (slot, refs) => `${slot}|${[...(refs ?? [])].sort().join(",")}`;
  const dedupe = (list, slotOf, refsOf, wasSid) => { if (!Array.isArray(list)) return list; const seen = new Set(list.filter((x) => !wasSid(x)).map((x) => sig(slotOf(x), refsOf(x)))); return list.filter((x) => !wasSid(x) || !seen.has(sig(slotOf(x), refsOf(x))) || ((changed = true), false)); };
  if (Array.isArray(doc.sections)) doc.sections = dedupe(doc.sections, (x) => x?.provenance?.slotId, (x) => x?.provenance?.targetRefs, (x) => touched.has(x));
  if (Array.isArray(doc.metrics)) doc.metrics = dedupe(doc.metrics, (x) => x?.slotId, (x) => x?.targetRefs, (x) => touched.has(x));
  return changed;
}

// entry: mergeEntries 항목 {id, name, pk, docId}. 반환 { backup, names }
export function mergeIntoPersona(folder, entry) {
  if (!folder || !entry) throw new Error("합칠 인물을 골라 주세요.");
  if (entry.pk && USER.test(String(folder.people?.[entry.pk]?.name ?? "").trim())) throw new Error("이미 나(페르소나)예요.");
  const doc = entry.docId ? folder.wiki?.documents?.[entry.docId] ?? null : null, person = entry.pk ? folder.people?.[entry.pk] ?? null : null;
  if (!doc && !person && !entry.ghost) throw new Error("합칠 인물을 찾지 못했어요.");
  const names = [...new Set([entry.name, person?.name, ...(person?.aliases ?? []), doc?.title, ...(doc?.aliases ?? [])].map((n) => String(n ?? "").trim()).filter((n) => n && !USER.test(n)))];
  const backup = { userAliases: clone(folder.userAliases ?? []), people: {}, docs: {}, removedDoc: doc ? clone(doc) : null, wikiPeople: null, wikiRevision: folder.wiki?.revision ?? null };
  const uk = userKeyOf(folder);
  if (uk) backup.people[uk] = clone(folder.people[uk]);
  if (person) backup.people[entry.pk] = clone(person);
  // 사건 기록: 나 인물이 있으면 합치고(duskMerge가 나를 남기고 이름을 별칭으로 배운다), 없으면 이 인물을 나로 바꾼다
  if (person && uk) duskMerge(folder, uk, entry.pk);
  else if (person) { delete folder.people[entry.pk]; folder.people["{{user}}"] = { ...person, name: "{{user}}", aliases: [...new Set([...(person.aliases ?? []), person.name])] }; }
  for (const n of names) addUserAlias(folder, n);
  relinkNames(folder, names, "{{user}}");
  if (doc && folder.wiki) {
    const sid = doc.id, W = folder.wiki;
    for (const d of Object.values(W.documents ?? {})) { if (!d || d.id === sid) continue; const before = clone(d); if (retarget(d, sid)) backup.docs[d.id] = before; }
    if (W.people) {
      backup.wikiPeople = clone({ profile: W.people.profiles?.[sid] ?? null, pins: W.people.pins?.[sid] ?? null, candidates: Object.fromEntries(Object.entries(W.people.candidates ?? {}).filter(([, c]) => c?.documentId === sid)) });
      if (W.people.profiles) delete W.people.profiles[sid];
      if (W.people.pins) delete W.people.pins[sid];
      for (const [k, c] of Object.entries(W.people.candidates ?? {})) if (c?.documentId === sid) delete W.people.candidates[k];
    }
    if (W.identityRedirects) for (const [k, t] of Object.entries(W.identityRedirects)) if (t === sid || k === sid) { (backup.redirects ??= {})[k] = t; delete W.identityRedirects[k]; }
    delete W.documents[sid];
    W.revision = (Number(W.revision) || 0) + 1;   // 위키 자동 기록이 들고 있는 사본도 다시 읽게
    normalizeWikiScope(W);   // 깨진 위키를 저장하지 않게(던지면 저장소가 이번 고침을 버린다)
  }
  return { backup, names };
}

// 되돌리기: mergeIntoPersona가 돌려준 backup으로. 합친 뒤 나에게 새로 쌓인 기록은 나 인물 백업으로 덮이므로 바로 되돌릴 때만 쓴다
export function undoPersonaMerge(folder, backup, { pk = null } = {}) {
  if (!folder || !backup) return false;
  folder.userAliases = clone(backup.userAliases ?? []);
  const uk = userKeyOf(folder);
  if (uk && !backup.people[uk]) delete folder.people[uk];   // 합칠 때 새로 만든 나 인물
  for (const [k, p] of Object.entries(backup.people ?? {})) folder.people[k] = clone(p);
  if (pk && !backup.people[pk]) delete folder.people[pk];
  if (folder.wiki) {
    const W = folder.wiki;
    if (backup.removedDoc) W.documents[backup.removedDoc.id] = clone(backup.removedDoc);
    for (const [id, d] of Object.entries(backup.docs ?? {})) W.documents[id] = clone(d);
    if (backup.wikiPeople && W.people && backup.removedDoc) {
      const sid = backup.removedDoc.id;
      if (backup.wikiPeople.profile) (W.people.profiles ??= {})[sid] = clone(backup.wikiPeople.profile);
      if (backup.wikiPeople.pins) (W.people.pins ??= {})[sid] = clone(backup.wikiPeople.pins);
      for (const [k, c] of Object.entries(backup.wikiPeople.candidates ?? {})) (W.people.candidates ??= {})[k] = clone(c);
    }
    if (backup.redirects) W.identityRedirects = { ...(W.identityRedirects ?? {}), ...backup.redirects };
    W.revision = (Number(W.revision) || 0) + 1;
  }
  return true;
}
