// 12-04 모순 엔진(순수) — 설계 HandOff/ROMANCE-CONTRA.md 3·4·5장.
// 기록기 2단계 줄 → 저장(folder.romance.pairs / people) · 리롤 되돌리기 · 프로그램 판정(모순 단계 · 주변의 눈 · 다음 날 어색함 · '하필 그때').
//   pairs["a>b"] = { a, b, except[], unsaid[], firsts[], noted[], jokes[], guess, cs:{s,at,by?,end?}, awk:{scene,why} }
//   people[k]   = { name, contra:{look?, want?}, tells[] }
// 메인 요청 글은 저장값·단계에서만 만든다(같은 상태 = 같은 글). 확률은 (채팅, 메시지 수) 시드라 다시 요청해도 같다.
import { srcOf } from "./memsrc.js";
import { isLover, loverPairs, pairKey } from "./lover.js";

const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
const nk = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[\s'"“”‘’.,!?~·…]/g, "");
const cut = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const ROM_MAX = 8;
export const ROM_KINDS = Object.freeze(["except", "contra", "guess", "unsaid", "firstact", "noted", "joke", "tell"]);
export const CSTAGES = Object.freeze(["숨김", "새어 나옴", "남이 눈치챔", "들킴·맞닥뜨림", "받아들임 / 무너짐"]);
export const CSTAGE_EN = Object.freeze(["hidden", "leaking", "noticed by others", "confronted", "resolved"]);
export const CSTAGE_DIR = Object.freeze([
  "keep it hidden; nothing shows on the surface yet",
  "small slips may leak through, but it must not be found out yet",
  "someone around may notice before the two of them admit anything",
  "when confronted they dodge or admit it — never resolve it within one turn",
  "they accepted it or it broke them; show the aftermath",
]);

const R = (folder) => (folder.romance ??= { events: [] });
const pairOf = (folder, a, b) => { const r = R(folder); r.pairs ??= {}; return (r.pairs[`${key(a)}>${key(b)}`] ??= { a, b }); };
const personOf = (folder, a) => { const r = R(folder); r.people ??= {}; return (r.people[key(a)] ??= { name: a }); };
export const romPair = (folder, a, b) => folder?.romance?.pairs?.[`${key(a)}>${key(b)}`] ?? null;
export const romPerson = (folder, a) => folder?.romance?.people?.[key(a)] ?? null;
// 되돌리기용 이전 값은 한 단계만(이전 값의 이전 값은 버린다 — 저장이 끝없이 커지지 않게)
const one = (x) => { if (!x) return null; const { back, ...rest } = x; void back; return rest; };
const push = (list, item, same) => { const l = list ?? []; if (l.some((x) => same(x))) return l; return [...l, item].slice(-ROM_MAX); };
// 쌓인 횟수('너한테만' n번째): 목록은 8개까지만 두지만 횟수는 따로 센다
export const exceptCount = (folder, a, b) => romPair(folder, a, b)?.exceptN ?? romPair(folder, a, b)?.except?.length ?? 0;

// ── 검증: memoryprompt.validate가 부른다. obj.rom = [{kind, a, b?, ...}] ──
export function validateRom(obj) {
  const out = [];
  for (const x of Array.isArray(obj?.rom) ? obj.rom : []) {
    const kind = String(x?.kind ?? ""), a = cut(x?.a, 60), b = cut(x?.b, 60);
    if (!ROM_KINDS.includes(kind) || !a) continue;
    const needB = !["contra", "tell"].includes(kind);
    if (needB && (!b || key(a) === key(b))) continue;
    const t = (n, k) => cut(x?.[k], n);
    if (kind === "except" && t(80, "did") && t(60, "usual")) out.push({ kind, a, b, usual: t(60, "usual"), did: t(80, "did"), ...(t(60, "q") ? { q: t(60, "q") } : {}) });
    else if (kind === "contra" && t(60, "surf") && t(60, "deep") && nk(x.surf) !== nk(x.deep)) out.push({ kind, a, type: x?.type === "want" ? "want" : "look", surf: t(60, "surf"), deep: t(60, "deep"), ...(t(60, "when") ? { when: t(60, "when") } : {}), ...(b ? { b } : {}) });
    else if (["guess", "unsaid", "noted", "joke"].includes(kind) && t(80, "text")) out.push({ kind, a, b, text: t(80, "text") });
    else if (kind === "firstact" && t(40, "what")) out.push({ kind, a, b, what: t(40, "what"), ...(t(60, "q") ? { q: t(60, "q") } : {}) });
    else if (kind === "tell" && t(40, "text")) out.push({ kind, a, text: t(40, "text") });
    if (out.length >= 12) break;
  }
  return out;
}

// ── 저장: 응답 하나 분석 뒤(memoryapply) ──
export function applyRom(folder, list, anchor, now = Date.now(), { scene = null } = {}) {
  let n = 0;
  const src = srcOf(anchor), at = anchor?.at ?? null, stamp = { at, ...(src ? { src } : {}) };
  for (const x of list ?? []) {
    if (x.kind === "tell") { const p = personOf(folder, x.a), old = (p.tells ?? []).find((t) => nk(t.text) === nk(x.text)); if (old) old.n = (old.n ?? 1) + 1; else p.tells = push(p.tells, { text: x.text, n: 1, ...stamp }, () => false); n++; continue; }
    if (x.kind === "contra") { const p = personOf(folder, x.a); p.contra = { ...(p.contra ?? {}), [x.type]: { surf: x.surf, deep: x.deep, ...(x.when ? { when: x.when } : {}), ...(x.b ? { b: x.b } : {}), back: one(p.contra?.[x.type]), ...stamp } }; n++; continue; }
    const q = pairOf(folder, x.a, x.b);
    if (x.kind === "except") { const before = q.except?.length ?? 0, dup = (q.except ?? []).some((y) => nk(y.did) === nk(x.did)); if (!dup) { q.except = push(q.except, { usual: x.usual, did: x.did, ...(x.q ? { q: x.q } : {}), ...stamp }, () => false); q.exceptN = (q.exceptN ?? before) + 1; } }
    else if (x.kind === "guess") q.guess = { text: x.text, back: one(q.guess), ...stamp };
    else if (x.kind === "unsaid") q.unsaid = push(q.unsaid, { text: x.text, ...stamp }, (y) => nk(y.text) === nk(x.text));
    else if (x.kind === "noted") q.noted = push(q.noted, { text: x.text, ...stamp }, (y) => nk(y.text) === nk(x.text));
    else if (x.kind === "joke") q.jokes = push(q.jokes, { text: x.text, ...stamp }, (y) => nk(y.text) === nk(x.text));
    else if (x.kind === "firstact") { const had = q.firsts?.length ?? 0; q.firsts = push(q.firsts, { what: x.what, ...(x.q ? { q: x.q } : {}), ...stamp }, (y) => nk(y.what) === nk(x.what)); if ((q.firsts?.length ?? 0) > had) q.big = { ...stamp, why: x.what, scene }; }
    n++;
  }
  return n;
}

// ── 리롤·삭제로 사라진 응답에서 생긴 것은 되돌린다(memoryreconcile) ──
export function revertRom(folder, alive) {
  const r = folder?.romance; if (!r) return 0;
  let n = 0;
  const keep = (x) => !x?.src || alive(x.src);
  for (const q of Object.values(r.pairs ?? {})) {
    for (const k of ["except", "unsaid", "noted", "jokes", "firsts"]) if (Array.isArray(q[k])) { const before = q[k].length; q[k] = q[k].filter(keep); const gone = before - q[k].length; n += gone; if (k === "except" && gone) q.exceptN = Math.max(q[k].length, (q.exceptN ?? before) - gone); }
    if (q.guess && !keep(q.guess)) { q.guess = q.guess.back ?? null; n++; }
    if (q.cs && !keep(q.cs)) { q.cs = q.cs.back ?? null; n++; }
    if (q.big && !keep(q.big)) { delete q.big; n++; }
    if (q.awk && !keep(q.awk)) { delete q.awk; n++; }
  }
  for (const p of Object.values(r.people ?? {})) {
    if (Array.isArray(p.tells)) { const b = p.tells.length; p.tells = p.tells.filter(keep); n += b - p.tells.length; }
    for (const t of ["look", "want"]) if (p.contra?.[t] && !keep(p.contra[t])) { const back = p.contra[t].back; if (back) p.contra[t] = back; else delete p.contra[t]; n++; }
  }
  return n;
}

// ── 프로그램 판정: 모순 단계 · 주변의 눈 · 다음 날 어색함 (memoryapply가 저장 뒤 부른다) ──
// axesOf(name) → 성향 10축(없으면 null). pace: slow|normal|fast (단계 사이 최소 응답 수)
const GAP = { slow: 6, normal: 3, fast: 1 };
const att = (folder, a, b) => Math.round(folder?.emo?.[`${key(a)}>${key(b)}`]?.tags?.attraction ?? 0);
const hasEv = (folder, kind, a, b) => (folder?.romance?.events ?? []).some((e) => e.kind === kind && pairKey(e.a, e.b) === pairKey(a, b));
export function stepRom(folder, anchor, { axesOf = () => null, pace = "slow", scene = null, off = [] } = {}) {
  const r = folder?.romance; if (!r?.pairs && !r?.people) return [];
  const at = anchor?.at ?? 0, src = srcOf(anchor), moves = [], gap = GAP[pace] ?? GAP.slow;
  const who = (scene?.who ?? []).map(String);
  const sharp = (n) => { const v = axesOf(n)?.perceptiveness; return Number.isFinite(v) && v >= 65; };
  for (const q of Object.values(r.pairs ?? {})) {
    const p = romPerson(folder, q.a), contra = p?.contra?.look ?? p?.contra?.want;
    const a1 = att(folder, q.a, q.b), ex = exceptCount(folder, q.a, q.b);
    if (!contra && ex < 1) continue;                       // 모순이 없으면 단계도 없다
    if (a1 < 3 && ex < 2 && !q.cs) continue;               // 마음이 아직 작다
    const cur = q.cs?.s ?? 0, since = at - (q.cs?.at ?? -99);
    let next = cur, by = null;
    if (cur === 0 && (ex >= 2 || a1 >= 6 || (p?.tells ?? []).length)) next = 1;
    else if (cur === 1 && since >= gap) {
      const eye = off.includes("eyes") ? null : who.find((w) => key(w) !== key(q.a) && key(w) !== key(q.b) && sharp(w));
      if (eye) { next = 2; by = eye; } else if (ex >= 4) next = 2;
    } else if (cur === 2 && since >= gap && (hasEv(folder, "confess", q.a, q.b) || ex >= 5 || (sharp(q.b) && ex >= 3))) next = 3;
    else if (cur === 3 && since >= gap) { if (isLover(folder, q.a, q.b)) next = 4; else if (hasEv(folder, "reject", q.a, q.b)) { next = 4; by = by ?? null; } }
    if (!q.cs && next === 0) { q.cs = { s: 0, at, ...(src ? { src } : {}) }; continue; }
    if (next !== cur) { const end = next === 4 ? (isLover(folder, q.a, q.b) ? "accept" : "collapse") : undefined; q.cs = { s: next, at, ...(by ? { by } : {}), ...(end ? { end } : {}), back: one(q.cs), ...(src ? { src } : {}) }; moves.push({ a: q.a, b: q.b, s: next, by }); }
  }
  // 다음 날 어색함: 크게 가까워진(처음 한 일) 뒤 장면이 바뀌면, (채팅·메시지) 시드 확률 50%로 그 장면 동안 어색함
  for (const q of Object.values(r.pairs ?? {})) {
    if (!q.big || !scene?.id || q.big.scene === scene.id || q.awk?.from === q.big.at) continue;
    if (seeded(`${seedOf(folder)}|awk|${q.a}|${q.b}|${q.big.at}`) < 0.5) q.awk = { scene: scene.id, why: q.big.why, from: q.big.at, ...(src ? { src } : {}) };
    delete q.big;
  }
  return moves;
}

// ── 시드 확률 ──
export const seedOf = (folder) => String((folder?.scenes ?? []).find((s) => s && !s.orphan)?.id ?? folder?.chatName ?? "");
export function seeded(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; }
// '하필 그때' 확률(0~1): off·직접 %·자동(긴장 = 단계·서로의 끌림·모순 단계)
export function interruptChance(folder, a, b, { mode = "auto", pct = 15 } = {}) {
  if (mode === "off") return 0;
  if (mode === "manual") return Math.max(0, Math.min(0.5, Number(pct) / 100 || 0));
  const x = att(folder, a, b), y = att(folder, b, a), cs = romPair(folder, a, b)?.cs?.s ?? 0, lov = isLover(folder, a, b);
  if (Math.min(x, y) < 5 && !(lov && x >= 5)) return 0;    // 무르익지 않았으면 없음
  return Math.min(0.25, 0.06 + 0.02 * Math.max(0, Math.min(x, y) - 5) + 0.02 * cs + (lov ? 0 : 0.03));
}
export const interruptFires = (folder, a, b, messageCount, opt) => { const p = interruptChance(folder, a, b, opt); return p > 0 && seeded(`${seedOf(folder)}|int|${pairKey(a, b)}|${messageCount}`) < p; };
export { loverPairs };

// ── 인물 합치기·이름 바꾸기(memoryuser.relinkWith): side(이름) → 새 이름. 겹치면 목록을 합치고, 자기 자신과의 쌍은 버린다 ──
export function relinkRom(folder, side) {
  const r = folder?.romance; if (!r) return;
  if (r.pairs) {
    const out = {};
    for (const q0 of Object.values(r.pairs)) {
      const q = { ...q0, a: side(q0.a), b: side(q0.b) }; if (key(q.a) === key(q.b)) continue;
      const k = `${key(q.a)}>${key(q.b)}`, o = out[k];
      if (!o) { out[k] = q; continue; }
      for (const f of ["except", "unsaid", "noted", "jokes", "firsts"]) o[f] = [...(o[f] ?? []), ...(q[f] ?? [])].slice(-ROM_MAX);
      o.exceptN = (o.exceptN ?? o.except?.length ?? 0) + (q.exceptN ?? 0);
      o.guess ??= q.guess; if ((q.cs?.s ?? -1) > (o.cs?.s ?? -1)) o.cs = q.cs;
    }
    r.pairs = out;
  }
  if (r.people) {
    const out = {};
    for (const p0 of Object.values(r.people)) {
      const p = { ...p0, name: side(p0.name) }, k = key(p.name), o = out[k];
      if (!o) { out[k] = p; continue; }
      o.contra = { ...(p.contra ?? {}), ...(o.contra ?? {}) };
      o.tells = [...(o.tells ?? []), ...(p.tells ?? []).filter((t) => !(o.tells ?? []).some((x) => nk(x.text) === nk(t.text)))].slice(-ROM_MAX);
    }
    r.people = out;
  }
  for (const e of r.events ?? []) for (const f of ["a", "b", "by", "c"]) if (typeof e[f] === "string") e[f] = side(e[f]);
}
