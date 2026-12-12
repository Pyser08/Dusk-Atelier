// 인물 합치기 순수 로직. 합치기 대상은 'Dusk 인물'이 아니라 '목록에 보이는 항목'이다:
//  · Dusk 인물 한 명(문서가 있으면 같이 묶임)   · 어떤 Dusk 인물과도 이어지지 않은 위키 문서(예전에 Dusk 쪽만 합쳐서 남은 중복 등)
// 위키 문서 합치기는 리수폿 엔진(pot/person-merge.js)이 맡고, 여기서는 Dusk 인물·별칭 정리를 이어 붙인다.
import { addUserAlias } from "./useralias.js";
import { findDoc } from "./personview.js";
import { planPersonMerge, applyPersonMerge } from "./pot/person-merge.js";
import { relinkNames } from "./memoryuser.js";

const keyOf = (s) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, "");

// 항목: {id, name, pk, docId}. pk = folder.people 키(없으면 null), docId = 위키 Character 문서(없으면 null)
export function mergeEntries(folder, { visible = () => true } = {}) {
  const out = [], claimed = new Set();
  for (const [pk, p] of Object.entries(folder?.people ?? {})) {
    if (!p || !visible(p)) continue;
    const d = findDoc(folder.wiki, p);
    if (d) claimed.add(d.id);
    out.push({ id: "p:" + pk, name: p.name, pk, docId: d?.id ?? null });
  }
  for (const d of Object.values(folder?.wiki?.documents ?? {})) if (d?.type === "Character" && !claimed.has(d.id)) out.push({ id: "d:" + d.id, name: d.title, pk: null, docId: d.id });
  return out;
}

// 관계도 점(id = 이름 키) → 합치기 항목(12-12). 인물·위키 문서가 없고 관계·감정 기록에만 이름이 남은 점은 ghost 항목으로 만든다
// (기존 합치기 목록엔 안 나와서 관계도에 겹쳐 보여도 합칠 수 없었다). ghost는 합칠 쪽으로만 쓴다.
export function entryForNode(folder, id, name = "", items = mergeEntries(folder)) {
  const own = items.find((i) => i.pk && (keyOf(folder.people[i.pk]?.name) === id || i.pk === id));
  if (own) return own;
  const docs = items.filter((i) => !i.pk && [folder.wiki.documents[i.docId].title, ...(folder.wiki.documents[i.docId].aliases ?? [])].some((n) => keyOf(n) === id));
  if (docs.length === 1) return docs[0];
  let raw = "";
  for (const x of [...Object.values(folder?.rels ?? {}), ...Object.values(folder?.emo ?? {})]) for (const n of [x?.from, x?.to]) if (!raw && keyOf(n) === id) raw = String(n);
  return { id: "n:" + id, name: raw || name || id, pk: null, docId: null, ghost: true };
}

// 사건 기록·별칭 합치기(Dusk 쪽). 합칠 인물은 지워진다.
export function duskMerge(f, ka, kb) {
  // 11-22: 유저({{user}})와 합칠 때는 늘 유저 쪽을 남기고, 합친 이름을 유저 별칭으로 배운다(다음 기록에서 다시 갈라지지 않게)
  if (/^\{\{user\}\}$/i.test(f.people[kb]?.name ?? "") && !/^\{\{user\}\}$/i.test(f.people[ka]?.name ?? "")) [ka, kb] = [kb, ka];
  const pa = f.people[ka], pb = f.people[kb];
  if (pa && pb && /^\{\{user\}\}$/i.test(pa.name ?? "")) for (const n of [pb.name, ...(pb.aliases ?? [])]) addUserAlias(f, n);
  if (!pa || !pb || ka === kb) throw new Error("두 이름이 서로 다른 기존 인물이어야 해요.");
  pa.aliases = [...new Set([...(pa.aliases ?? []), pb.name, ...(pb.aliases ?? [])])];
  const seen = new Set(pa.records.map((r) => r.act));
  for (const r of pb.records) if (!seen.has(r.act)) pa.records.push(r);
  pa.records.sort((x, y) => (x.at ?? -1) - (y.at ?? -1)); delete f.people[kb];
  relinkNames(f, [pb.name, ...(pb.aliases ?? [])], pa.name);  // 버그 2: 관계·감정 기록이 합친 이름으로 남아 관계도에 둘 다 보이던 문제
}

// 문서 제목을 새 이름으로(옛 제목은 별칭으로). 위키 프로필 이름도 같이 맞춘다.
export function renameDoc(folder, doc, name) {
  if (!doc || !name || keyOf(doc.title) === keyOf(name)) return false;
  const old = doc.title, have = new Set([name, ...(doc.aliases ?? [])].map(keyOf));
  doc.aliases = [...(doc.aliases ?? []).filter((a) => keyOf(a) !== keyOf(name)), ...(have.has(keyOf(old)) ? [] : [old])];
  doc.title = name;
  const prof = folder.wiki?.people?.profiles?.[doc.id]; if (prof) prof.name = name;
  if (folder.wiki) folder.wiki.revision = (Number(folder.wiki.revision) || 0) + 1;   // 위키 자동 기록이 들고 있는 사본도 다시 읽게(안 그러면 옛 이름으로 되돌린다)
  return true;
}
// 이미 합쳐진 상태 고치기: 인물 이름과 다른 제목(별칭)으로 이어진 문서를 인물 이름으로 맞춘다. 반환: 고친 [{from, to}]
export function alignDocTitles(folder) {
  const out = [];
  for (const p of Object.values(folder?.people ?? {})) {
    if (!p?.name || keyOf(p.name) === keyOf("{{user}}")) continue;   // {{user}}는 페르소나 이름 별칭으로 남의 문서를 잡을 수 있어 건드리지 않는다
    const d = findDoc(folder.wiki, p); if (!d || keyOf(d.title) === keyOf(p.name)) continue;
    if (Object.values(folder.wiki?.documents ?? {}).some((x) => x !== d && x?.type === "Character" && keyOf(x.title) === keyOf(p.name))) continue;   // 같은 이름 문서가 따로 있으면 합치기로 해결
    const from = d.title; if (renameDoc(folder, d, p.name)) { relinkNames(folder, [from], p.name); out.push({ from, to: p.name }); }
  }
  return out;
}
const sameEntry = (a, b) => a.id === b.id || (a.pk && a.pk === b.pk);
const twoDocs = (a, b) => a.docId && b.docId && a.docId !== b.docId;

// 위키 문서가 서로 다른 두 개일 때만 계획이 나온다(아니면 null → Dusk 쪽만 합침). 같은 항목이면 던진다.
export function planEntryMerge(folder, keep, src, { slotDefinitions = [] } = {}) {
  if (!keep || !src || sameEntry(keep, src)) throw new Error("서로 다른 인물을 골라 주세요.");
  return twoDocs(keep, src) ? planPersonMerge(folder.wiki, keep.docId, src.docId, { slotDefinitions }) : null;
}

// folder를 직접 고친다(updateFolder 안에서 부른다). plan이 있으면 위키 문서를 합치고, Dusk 인물·별칭을 이어 맞춘다.
export function applyEntryMerge(folder, keep, src, plan, choices = {}) {
  if (!keep || !src || sameEntry(keep, src)) throw new Error("서로 다른 인물을 골라 주세요.");
  if (keep.ghost && !src.ghost) throw new Error("이름만 남은 기록은 남길 인물로 고를 수 없어요.");
  const kd = keep.docId ? folder.wiki?.documents?.[keep.docId] : null, sd = src.docId ? folder.wiki?.documents?.[src.docId] : null;
  const names = (d) => d ? [d.title, ...(d.aliases ?? [])] : [];
  if (plan) folder.wiki = applyPersonMerge(folder.wiki, plan, choices).scope;  // 반환값은 {scope, report}
  const addAliases = (pk, list) => {
    const p = folder.people[pk]; if (!p) return;
    const have = new Set([p.name, ...(p.aliases ?? [])].map(keyOf));
    p.aliases = [...(p.aliases ?? []), ...list.filter((n) => n && !have.has(keyOf(n)) && have.add(keyOf(n)))];
  };
  const kp = folder.people?.[keep.pk], sp = folder.people?.[src.pk];
  // 2.2.2 버그: 남길 인물에 문서가 없고 합칠 인물에만 문서가 있으면, 그 문서가 옛 이름으로 남아 인물 화면이 옛 이름으로 바뀌고
  // (별칭으로 문서를 찾음) 위키 호감도와 관계도가 서로 다른 이름을 가리켰다 → 문서를 남길 인물 이름으로 바꿔 남길 인물의 문서로 만든다.
  if (!kd && sd && kp) renameDoc(folder, sd, kp.name);
  if (kp && sp) duskMerge(folder, keep.pk, src.pk);
  else if (kp) addAliases(keep.pk, [src.name, ...names(sd)]);          // 합칠 쪽이 문서뿐: 이름을 별칭으로 남겨 이후 분석이 같은 인물로 이어지게
  else if (sp) addAliases(src.pk, [keep.name, ...names(kd)]);          // 남길 쪽이 문서뿐: 남은 문서와 인물을 별칭으로 잇는다
  if (kp) addAliases(keep.pk, names(kd).concat(names(sd)));
  // 이름만 남은 기록을 위키 문서뿐인 인물에 합칠 때: 문서 별칭으로 남겨야 다음 기록에서 다시 갈라지지 않는다
  if (src.ghost && kd && !kp && !names(kd).some((n) => keyOf(n) === keyOf(src.name))) { kd.aliases = [...(kd.aliases ?? []), src.name]; folder.wiki.revision = (Number(folder.wiki.revision) || 0) + 1; }
  const keepName = folder.people?.[keep.pk]?.name ?? kd?.title ?? keep.name;
  if (keepName) relinkNames(folder, [src.name, ...names(sd)], keepName);
  // 11-23: 문서 id로 저장된 성인 기록(관계 횟수·체내 정액·성욕 등 life, 성인 프로필 nsfw)도 남길 문서로 — 예전엔 합칠 쪽 기록이 사라졌다
  const kid = keep.docId ?? (kd ? kd.id : null) ?? (sd && !kd ? sd.id : null), sid = src.docId;
  if (kid && sid && kid !== sid) moveDocData(folder, sid, kid);
}
const num = (v) => Number(v) || 0;
export function moveDocData(folder, sid, kid) {
  const lp = folder.life?.p;
  if (lp?.[sid]) {
    const a = lp[kid], b = lp[sid];
    if (!a) lp[kid] = b;
    else {
      const sex = { ...(b.sex ?? {}), ...(a.sex ?? {}) };
      sex.by = { ...(b.sex?.by ?? {}) };
      for (const [k, x] of Object.entries(a.sex?.by ?? {})) sex.by[k] = sex.by[k] ? { ...sex.by[k], ...x, n: num(sex.by[k].n) + num(x.n) } : x;
      sex.n = num(a.sex?.n) + num(b.sex?.n);
      const cum = a.cum || b.cum ? { ...(b.cum ?? {}), ...(a.cum ?? {}), ml: num(a.cum?.ml) + num(b.cum?.ml), sperm: num(a.cum?.sperm) + num(b.cum?.sperm) } : undefined;
      lp[kid] = { ...b, ...a, sex, ...(cum ? { cum } : {}), hist: [...(b.hist ?? []), ...(a.hist ?? [])].slice(-20), uses: { ...(b.uses ?? {}), ...(a.uses ?? {}) } };
    }
    delete lp[sid];
  }
  if (folder.nsfw?.[sid]) { folder.nsfw[kid] ??= folder.nsfw[sid]; delete folder.nsfw[sid]; }
}
