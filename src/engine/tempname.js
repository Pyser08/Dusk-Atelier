// 2.4.0 가칭 인물: 이름이 안 나온 인물("20대 여자", "점원", "수상한 남자")은 고유 코드를 붙여 '20대 여자 [T1]'로 둔다.
// 기록기는 이 코드를 그대로 쓰다가, 이야기에서 진짜 이름이 나오면 '유키 [T1]'처럼 코드를 붙여 한 번 알려 준다.
// 그러면 [T1] 인물의 기록·위키를 그 이름으로 옮긴다(이미 '유키'가 따로 생겼으면 둘을 합친다). 순수 로직(folder를 직접 고침).
import { mergeEntries, planEntryMerge, applyEntryMerge } from "./peoplemerge.js";

const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
const TAG = /^(.*?)\s*\[(T\d{1,4})\]\s*$/;

// 기록기에 주는 규칙(영어 — 다른 지침과 같게)
// 알려진 인물 중 가칭([T#])이 있을 때만 규칙을 붙인다(없으면 지침 글자 그대로 — 보조 모델 캐시·길이 영향 없음)
export const hasTempName = (known) => (known ?? []).some((k) => /\[T\d{1,4}\]/.test(typeof k === "string" ? k : `${k?.name ?? ""} ${(k?.aliases ?? []).join(" ")}`));
export const TEMP_RULE = "A known name ending in a code like `[T1]` is a placeholder (real name unknown): keep using it as is; once the real name is revealed, write `RealName [T1]` once. Never invent codes.";

// '20대 여자', '30대 남성', '점원', '수상한 남자', 'young woman', '???' 같은 이름이면 가칭
const AGE = "(?:\\d{1,2}\\s*대(?:\\s*(?:초반|중반|후반))?|\\d{1,2}\\s*살|젊은|어린|늙은|나이\\s*든|중년(?:의)?|노년(?:의)?|10대|20대|30대|40대|50대|60대)";
const ADJ = "(?:낯선|수상한|의문의|정체\\s*불명의?|이름\\s*모를|모르는|키\\s*큰|키\\s*작은|금발(?:의)?|은발(?:의)?|흑발(?:의)?|빨간\\s*머리(?:의)?|안경\\s*(?:쓴|낀)|덩치\\s*큰|가면\\s*쓴|후드\\s*쓴|검은\\s*옷(?:의)?|어느|한|또\\s*다른|다른)";
const NOUN = "(?:여자|남자|여성|남성|소녀|소년|아이|꼬마|아가씨|아줌마|아저씨|할머니|할아버지|노인|노파|청년|여학생|남학생|학생|점원|직원|종업원|알바생?|손님|행인|상인|병사|군인|경비병?|경비원|기사|하녀|메이드|집사|의사|간호사|선생|교사|경찰관?|형사|운전사|기사님|사장님?|주인|여관\\s*주인|술집\\s*주인|마법사|모험가|용병|도적|괴한|남녀|인물|사람|목소리|그림자)";
const KO = new RegExp(`^(?:${ADJ}\\s*)*(?:${AGE}\\s*)?(?:${ADJ}\\s*)*${NOUN}(?:\\s*[A-Za-z0-9가-하](?:\\s*호)?)?$`);
const EN = /^(?:(?:a|an|the|some|unknown|unnamed|mysterious|strange|young|old|tall|short|blonde?|masked|hooded|another)\s+)*(?:(?:man|woman|girl|boy|kid|child|stranger|guard|soldier|clerk|waiter|waitress|maid|shopkeeper|merchant|customer|passerby|knight|figure|person|voice)(?:\s+in\s+(?:her|his|their)\s+\d0s)?|(?:man|woman)\s+\d|\?{2,})$/i;
export function isPlaceholderName(name) {
  const n = String(name ?? "").trim();
  if (!n || n.length > 30 || TAG.test(n) || /^\{\{user\}\}$/i.test(n)) return false;
  return KO.test(n) || EN.test(n) || /^[?？]{2,}$/.test(n);
}
export const parseTag = (name) => { const m = String(name ?? "").match(TAG); return m ? { base: m[1].trim(), code: m[2] } : null; };
export const tagged = (base, code) => `${String(base).trim()} [${code}]`;

const nextCode = (folder) => {
  folder.tempSeq = Math.max(Number(folder.tempSeq) || 0, ...allNames(folder).map((n) => Number(parseTag(n)?.code.slice(1)) || 0)) + 1;
  return "T" + folder.tempSeq;
};
function allNames(folder) {
  const out = [];
  for (const p of Object.values(folder?.people ?? {})) if (p) out.push(p.name, ...(p.aliases ?? []));
  for (const d of Object.values(folder?.wiki?.documents ?? {})) if (d?.type === "Character") out.push(d.title, ...(d.aliases ?? []));
  return out.filter(Boolean);
}
const addAlias = (obj, n) => { if (n && !(obj.aliases ?? []).some((a) => key(a) === key(n)) && key(n) !== key(obj.name ?? obj.title)) obj.aliases = [...(obj.aliases ?? []), String(n).slice(0, 60)].slice(-12); };
const dropAlias = (obj, n) => { if (obj.aliases) obj.aliases = obj.aliases.filter((a) => key(a) !== key(n)); };

// 사람(people)·위키 문서의 이름을 바꾼다. 사람은 키도 새 이름으로 옮긴다(다른 곳은 별칭으로 찾는다).
function renamePeople(folder, pk, to) {
  const p = folder.people?.[pk]; if (!p) return pk;
  const old = p.name, nkey = key(to);
  p.name = to; addAlias(p, old);
  if (nkey !== pk && !folder.people[nkey]) { folder.people[nkey] = p; delete folder.people[pk]; return nkey; }
  return pk;
}
function renameDoc(folder, docId, to) {
  const d = folder.wiki?.documents?.[docId]; if (!d) return;
  const old = d.title; d.title = to; addAlias(d, old);
}
function entryOfCode(folder, code) {
  return mergeEntries(folder).find((e) => {
    const p = e.pk ? folder.people[e.pk] : null, d = e.docId ? folder.wiki?.documents?.[e.docId] : null;
    return [e.name, ...(p?.aliases ?? []), ...(d?.aliases ?? [])].some((n) => parseTag(n)?.code === code);
  }) ?? null;
}

// 가칭에 코드 붙이기: 같은 가칭(코드 없이)으로 또 생긴 인물은 이미 있는 [T#] 인물로 합친다. 반환: 새로 붙인 코드 수
export function assignTemps(folder, { slotDefinitions = [] } = {}) {
  let n = 0;
  for (const e of mergeEntries(folder)) {
    if (!isPlaceholderName(e.name)) continue;
    const cur = mergeEntries(folder).find((x) => x.id === e.id); if (!cur) continue;
    const same = mergeEntries(folder).find((x) => x.id !== cur.id && parseTag(x.name)?.base && key(parseTag(x.name).base) === key(cur.name));
    if (same) { mergeInto(folder, same, cur, slotDefinitions); continue; }
    const code = nextCode(folder), to = tagged(cur.name, code);
    if (cur.docId) renameDoc(folder, cur.docId, to);
    if (cur.pk) renamePeople(folder, cur.pk, to);
    n++;
  }
  return n;
}

function mergeInto(folder, keep, src, slotDefinitions) {
  try {
    const plan = planEntryMerge(folder, keep, src, { slotDefinitions });
    if (plan?.blockers?.length) return false;
    const choices = {}; if (plan) for (const c of plan.conflicts ?? []) choices[c.id] = c.options[0];
    applyEntryMerge(folder, keep, src, plan, choices); return true;
  } catch { return false; }
}

// 진짜 이름이 밝혀진 가칭 정리. 'RealName [T1]' 이름(인물·문서·별칭 어디든)을 찾아
//   [T1] 인물 → RealName으로 이름 바꾸기, 이미 RealName 인물이 따로 있으면 그쪽으로 합치기. 반환: [{code, from, to, merged}]
export function settleTemps(folder, { slotDefinitions = [] } = {}) {
  const done = [];
  for (let guard = 0; guard < 20; guard++) {
    const entries = mergeEntries(folder);
    const hit = entries.map((e) => ({ e, t: parseTag(e.name) })).find(({ t }) => t && !isPlaceholderName(t.base));
    if (!hit) break;
    const { e, t } = hit;
    const temp = entries.find((x) => x.id !== e.id && parseTag(x.name)?.code === t.code && isPlaceholderName(parseTag(x.name).base));
    const real = entries.find((x) => x.id !== e.id && x.id !== temp?.id && key(x.name) === key(t.base));
    // e = 'RealName [T1]'로 새로 생긴 칸. 남길 쪽: 이미 있는 진짜 이름 > 가칭 인물 > e
    let keep = real ?? temp ?? e;
    const from = temp ? parseTag(temp.name).base : t.base;
    for (const src of [temp, e].filter((x) => x && x.id !== keep.id)) {
      const k2 = mergeEntries(folder).find((x) => x.id === keep.id) ?? keep, s2 = mergeEntries(folder).find((x) => x.id === src.id);
      if (s2) mergeInto(folder, k2, s2, slotDefinitions);
    }
    // 남은 칸 이름을 진짜 이름으로(코드 붙은 이름은 별칭에서도 지움 — 다음 가칭과 헷갈리지 않게)
    const k3 = mergeEntries(folder).find((x) => x.id === keep.id) ?? mergeEntries(folder).find((x) => parseTag(x.name)?.code === t.code);
    if (k3) {
      if (k3.docId) { renameDoc(folder, k3.docId, t.base); const d = folder.wiki.documents[k3.docId]; for (const a of [...(d.aliases ?? [])]) if (parseTag(a)?.code === t.code) dropAlias(d, a); addAlias(d, from); }
      if (k3.pk) { const nk2 = renamePeople(folder, k3.pk, t.base); const p = folder.people[nk2]; for (const a of [...(p.aliases ?? [])]) if (parseTag(a)?.code === t.code) dropAlias(p, a); addAlias(p, from); }
    }
    // 코드가 아직 남은 이름이 있으면(합치기가 막힘) 코드만 떼어 무한 반복을 막는다
    for (const x of mergeEntries(folder)) if (parseTag(x.name)?.code === t.code && !isPlaceholderName(parseTag(x.name).base)) {
      if (x.docId) renameDoc(folder, x.docId, parseTag(x.name).base);
      if (x.pk) renamePeople(folder, x.pk, parseTag(x.name).base);
    }
    done.push({ code: t.code, from, to: t.base, merged: !!real });
  }
  return done;
}

// 기록 결과(1단계 분석)의 이름 고치기: 코드 없이 가칭만 쓴 것은 코드 붙은 이름으로 — 새 인물로 갈라지지 않게.
export function tagKnownTemps(result, folder) {
  const temps = new Map();
  for (const n of allNames(folder)) { const t = parseTag(n); if (t && isPlaceholderName(t.base)) temps.set(key(t.base), n); }
  if (!temps.size || !result || typeof result !== "object") return result;
  const fix = (n) => (typeof n === "string" && temps.has(key(n)) ? temps.get(key(n)) : n);
  const pair = (l, a, b) => (Array.isArray(l) ? l.map((x) => ({ ...x, [a]: fix(x?.[a]), [b]: fix(x?.[b]) })) : l);
  const r = { ...result };
  if (Array.isArray(r.people)) r.people = r.people.map((p) => ({ ...p, name: fix(p?.name) }));
  if (Array.isArray(r.rel)) r.rel = pair(r.rel, "from", "to");
  if (Array.isArray(r.emo)) r.emo = pair(r.emo, "from", "to");
  if (Array.isArray(r.ties)) r.ties = pair(r.ties, "a", "b");
  if (r.scene?.who) r.scene = { ...r.scene, who: r.scene.who.map(fix) };
  return r;
}
