// 이름이 같은 인물을 한 번에 합치는 순수 로직. 같은 이름 = 제목이 같거나(띄어쓰기·기호 무시), 한쪽 제목이 다른 쪽의 별칭일 때.
// 별칭끼리만 겹치는 건 합치지 않는다(별명이 같은 다른 사람일 수 있음 — 리스바드 BardWiki와 같은 원칙).
import { mergeEntries, planEntryMerge, applyEntryMerge } from "./peoplemerge.js";
import { soundAlike } from "./soundname.js";

const key = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
// 성+이름과 이름만(예: 김민지 · 민지, 남궁민 · 민은 제외 — 이름이 두 글자 이상일 때만). 서양식은 'John Smith' · 'John'.
const HANGUL = /^[\uAC00-\uD7A3]+$/u;
export function fullAndGiven(a, b) {
  const ka = key(a), kb = key(b);
  if (!ka || !kb || ka === kb) return false;
  const [long, short] = ka.length > kb.length ? [ka, kb] : [kb, ka];
  if (HANGUL.test(long) && HANGUL.test(short) && short.length >= 2 && long.length - short.length <= 2 && long.endsWith(short)) return true;
  const wa = String(a ?? "").trim().split(/\s+/), wb = String(b ?? "").trim().split(/\s+/);
  const [many, one] = wa.length > wb.length ? [wa, wb] : [wb, wa];
  if (one.length === 1 && many.length === 2 && key(one[0]).length >= 3 && key(many[0]) === key(one[0])) return true;
  // 2.2.4 일본식 '성 이름'(하나오카 유즈 · 유즈): 이름(끝 토큰)만 부른 경우. 성만 부른 경우는 duplicateGroups에서 그 성이 한 사람일 때만
  return one.length === 1 && many.length === 2 && key(one[0]).length >= 2 && key(many[1]) === key(one[0]);
}
// 성만 부른 이름(텐도)이 '텐도 ○○'인 사람 딱 한 명과 겹치는가 — 같은 성 가족(텐도 아리스·텐도 유즈)은 합치지 않는다
function surnameOnly(short, all) {
  const ks = key(short); if (String(short ?? "").trim().split(/\s+/).length !== 1 || ks.length < 2) return null;
  const hits = all.filter((e) => { const w = String(e.name ?? "").trim().split(/\s+/); return w.length === 2 && key(w[0]) === ks; });
  return hits.length === 1 ? hits[0] : null;
}

// 항목 목록 → 중복 묶음 [[entry, entry, ...], ...]. 각 묶음의 첫 항목이 '남길 인물'이다.
export function duplicateGroups(folder, { visible, exact = false } = {}) {
  const items = mergeEntries(folder, visible ? { visible } : {});
  const docOf = (e) => (e.docId ? folder.wiki?.documents?.[e.docId] : null);
  const nick = (e) => new Set((docOf(e)?.aliases ?? []).map(key));
  const parent = items.map((_, i) => i), find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j], ka = key(a.name), kb = key(b.name);
    if (!ka || !kb) continue;
    if (ka === kb || (!exact && (nick(a).has(kb) || nick(b).has(ka) || fullAndGiven(a.name, b.name) || soundAlike(a.name, b.name)))) parent[find(j)] = find(i);
  }
  if (!exact) for (let i = 0; i < items.length; i++) { const h = surnameOnly(items[i].name, items); if (h) parent[find(i)] = find(items.indexOf(h)); }
  const groups = new Map();
  items.forEach((e, i) => { const r = find(i); groups.set(r, [...(groups.get(r) ?? []), e]); });
  const size = (e) => (docOf(e)?.sections?.length ?? 0) + (e.pk ? 1 : 0);
  // 남길 쪽: 문서 있는 쪽 → 내용 많은 쪽 → 이름이 긴 쪽(성+이름)
  return [...groups.values()].filter((g) => g.length > 1).map((g) => [...g].sort((a, b) => (b.docId ? 1 : 0) - (a.docId ? 1 : 0) || size(b) - size(a) || key(b.name).length - key(a.name).length));
}

// folder를 직접 고친다(updateFolder 안에서 부른다). 겹치는 항목은 남길 쪽 값을 쓴다.
// 막힌 합치기(blockers)는 건너뛴다. 반환: {merged, skipped:[이름…]}
export function mergeAllDuplicates(folder, { slotDefinitions = [], visible, exact = false, only = null } = {}) {   // only: 이 항목 id가 든 묶음만
  let merged = 0; const skipped = [];
  for (const group of duplicateGroups(folder, { visible, exact })) {
    if (only && !group.some((e) => only.includes(e.id))) continue;
    let keepName = group[0].name;
    for (const src of group.slice(1)) {
      // 앞선 합치기로 항목이 바뀌었을 수 있어 매번 새로 읽는다.
      const cur = mergeEntries(folder, visible ? { visible } : {}), keep = cur.find((e) => e.docId === group[0].docId && e.pk === group[0].pk) ?? cur.find((e) => e.name === keepName), s = cur.find((e) => e.id === src.id) ?? cur.find((e) => e.docId && e.docId === src.docId);
      if (!keep || !s || keep.id === s.id) continue;
      try {
        const plan = planEntryMerge(folder, keep, s, { slotDefinitions });
        if (plan?.blockers?.length) { skipped.push(src.name); continue; }
        const choices = {}; if (plan) for (const c of plan.conflicts ?? []) choices[c.id] = c.options[0];
        applyEntryMerge(folder, keep, s, plan, choices); merged++;
      } catch { skipped.push(src.name); }
    }
  }
  return { merged, skipped };
}

// 11-23: 이름(제목)이 완전히 같은 인물은 묻지 않고 하나로 합친다(턴마다). 성+이름·별칭만 겹치는 건 그대로 둔다(다른 사람일 수 있음)
export function mergeExactDuplicates(folder, { slotDefinitions = [] } = {}) { return mergeAllDuplicates(folder, { slotDefinitions, exact: true }); }
