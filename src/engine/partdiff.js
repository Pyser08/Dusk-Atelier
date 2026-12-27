// 12-27 입력 폭증 제보: 줄바꿈 없는 긴 문단(연표·상태창·인물 설명)은 값 하나만 바뀌어도 한 줄 전체가 '새 줄'이라 매 턴 통째로 다시 붙었다(새로 붙은 글의 90% 이상이 이미 앞에 있던 글).
// → 앞에 온전히 보낸 글(base)이 있으면 달라진 문장만 보낸다. 자동 맞춤(autofit)·이어붙이기(appendledger)·켜진 지침 맞추기(liverules)가 함께 쓴다.
//  · 늘 '온전히 보낸 글'과 견준다(부분 수정 위에 부분 수정을 쌓지 않는다) → A→B→C→A로 돌아와도 마지막 한 칸만 읽으면 지금 글을 안다
//  · 무엇의 어떤 상태인지는 머리말의 번호(base>now, 글의 지문)로 보낸 글 안에 남긴다 → 따로 저장할 것이 없어 새로고침·되감기·지운 턴에도 어긋나지 않는다
//  · 만든 수정을 스스로 적용해 보고 지금 글과 다르면 쓰지 않는다(null → 부르는 쪽이 예전처럼 통째로 보낸다)
// 번호는 숫자로만 적는다: 다시 생성할 때 '숫자만 다른 글'로 알아보는 장부 규칙(digitless)이 그대로 듣게
export const PART_MIN = 400;   // 이보다 짧은 글은 통째로 보내는 게 낫다(머리말 값)
const PART_SHARE = 0.5, SEG_LONG = 160, SAVE_MIN = 120, KIN = 0.5, JOIN = " ⏎ ", RUN = 3;
export const PART_HEAD = "[Dusk · partly updated ";
const HEAD_RE = /\[Dusk · partly updated (\d+)>(\d+) — “([^“”\n]*)…”/g;
const squash = (t) => String(t).replace(/\s+/g, " ").trim(), noNum = (t) => t.replace(/\d+/g, "#");
const memo = new Map();
export function codeOf(t) {
  const s = String(t); let c = memo.get(s); if (c) return c; const k = squash(s); let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); }
  c = String((h >>> 0) % 9000000 + 1000000); if (memo.size > 1500) memo.clear(); memo.set(s, c); return c;
}
// 글 → 문장들. 짧은 줄은 줄 그대로, 긴 줄은 문장 끝·구분 기호(/ | ·)에서, 그래도 길면 쉼표에서 나눈다
const SENT = /(?<=[.!?。！？…;；]["'”’」』)\]]*)\s+|(?<=[。！？])(?=\S)|\s+[/|·•]\s+/, COMMA = /(?<=[,，、])\s+|(?<=,)(?=["{[])/;
const segMemo = new Map();   // 같은 글을 한 턴에 여러 번 나눈다. 돌려준 목록은 고치지 않는다
export function segsOf(text) {
  const key = String(text), old = segMemo.get(key); if (old) return old; const out = []; if (segMemo.size > 600) segMemo.clear(); segMemo.set(key, out); for (const raw of key.split("\n")) { const l = squash(raw); if (!l) continue; if (l.length <= SEG_LONG) { out.push(l); continue; }
    for (const s of l.split(SENT)) { const x = s?.trim(); if (!x) continue; if (x.length <= SEG_LONG) out.push(x); else for (const y of x.split(COMMA)) if (y?.trim()) out.push(y.trim()); } }
  return out;
}
const lcp = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
// A의 k번째 문장을 가리키는 가장 짧은 첫머리. 첫머리로 가릴 수 없으면(같은 문장이 둘) null
function cite(A, k, min = 12) {
  const s = A[k]; for (let n = Math.min(min, s.length); ; n = Math.min(s.length, n + 8)) { const p = s.slice(0, n); if (/[“”]/.test(p)) return null; const whole = n === s.length; if (A.every((x, i) => i === k || !(whole ? x === p || x.startsWith(p) : x.startsWith(p)))) return whole ? p : p + "…"; if (whole) return null; }
}
const find = (A, c) => { const cut = c.endsWith("…"), p = cut ? c.slice(0, -1) : c, l = []; A.forEach((x, i) => { if (cut ? x.startsWith(p) : x === p) l.push(i); }); return l.length === 1 ? l[0] : -1; };
// 첫머리가 같은 새 문장은 옛 문장을 적지 않아도 어느 것인지 안다: 가장 길게 겹치는 옛 문장이 하나뿐일 때
const NEAR = 8;
function nearest(A, s) { let best = NEAR - 1, at = -1, tie = false; A.forEach((x, i) => { const n = lcp(noNum(x), noNum(s)); if (n > best) { best = n; at = i; tie = false; } else if (n === best) tie = true; }); return tie ? -1 : at; }
// 두 문장 목록의 다른 곳: [{ i, a: 빠진 수, add: [새 문장] }] (i = 옛 목록 자리)
function hunks(A, B) {
  let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++; let e = 0; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const a = A.slice(s, A.length - e), b = B.slice(s, B.length - e), out = []; if (!a.length && !b.length) return out; if (a.length * b.length > 250000) return null;
  const L = Array.from({ length: a.length + 1 }, () => new Int32Array(b.length + 1)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, cur = null; while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { cur = null; i++; j++; continue; }
    if (!cur) out.push(cur = { i: s + i, a: 0, add: [] }); if (j >= b.length || (i < a.length && L[i + 1][j] >= L[i][j + 1])) { cur.a++; i++; } else cur.add.push(b[j++]); }
  return out;
}
/** 부분 수정을 적용한 문장 목록(풀 수 없으면 null). 시험과 스스로 확인하기에 쓴다 */
export function applyItems(base, items) {
  const A = segsOf(base), put = new Map(), after = new Map(); let start = [];
  for (const it of items) { const l = it.replace(/^- /, ""), segs = (t) => t.split(JOIN); let m;
    if ((m = l.match(/^(removed )?from “([^“”]*)” through “([^“”]*)” \((\d+) parts\)(?: → ([\s\S]*))?$/))) { const a = find(A, m[2]), b = find(A, m[3]); if (a < 0 || b - a + 1 !== +m[4] || !m[1] !== (m[5] != null)) return null; for (let k = a; k <= b; k++) { if (put.has(k)) return null; put.set(k, k === a && m[5] != null ? segs(m[5]) : []); } continue; }
    if ((m = l.match(/^removed: “([^“”]*)”$/))) { const k = find(A, m[1]); if (k < 0 || put.has(k)) return null; put.set(k, []); }
    else if ((m = l.match(/^after “([^“”]*)”: ([\s\S]*)$/))) { const k = find(A, m[1]); if (k < 0 || after.has(k)) return null; after.set(k, segs(m[2])); }
    else if ((m = l.match(/^at the start: ([\s\S]*)$/))) start = segs(m[1]);
    else if ((m = l.match(/^“([^“”]*)” → ([\s\S]*)$/))) { const k = find(A, m[1]); if (k < 0 || put.has(k)) return null; put.set(k, segs(m[2])); }
    else { const k = nearest(A, l); if (k < 0 || put.has(k)) return null; put.set(k, [l]); } }
  return [...start, ...A.flatMap((x, k) => [...(put.get(k) ?? [x]), ...(after.get(k) ?? [])])];
}
function itemsOf(base, now) {
  const A = segsOf(base), B = segsOf(now), H = hunks(A, B); if (!H) return null; const out = [];
  for (const h of H) {
    if (!h.a) { if (!h.i) out.push(`- at the start: ${h.add.join(JOIN)}`); else { const c = cite(A, h.i - 1); if (!c) return null; out.push(`- after “${c}”: ${h.add.join(JOIN)}`); } continue; }
    const n = Math.min(h.a, h.add.length); let near = 0; for (let x = 0; x < n; x++) if (nearest(A, h.add[x]) === h.i + x) near++;
    const run = (a, b, add) => { const f = cite(A, a), t = cite(A, b); if (f && t) out.push(add ? `- from “${f}” through “${t}” (${b - a + 1} parts) → ${add.join(JOIN)}` : `- removed from “${f}” through “${t}” (${b - a + 1} parts)`); return !!(f && t); };
    if (h.a >= RUN && n && near * 2 < n) { if (!run(h.i, h.i + h.a - 1, h.add)) return null; continue; }   // 여러 문장이 통째로 다른 글이 됐다
    for (let x = 0; x < h.a; x++) { const k = h.i + x; if (x >= n && h.a - n >= RUN) { if (!run(k, h.i + h.a - 1)) return null; break; } if (x >= n) { const c = cite(A, k); if (!c) return null; out.push(`- removed: “${c}”`); continue; }
      const add = x === n - 1 ? h.add.slice(x) : [h.add[x]], t = add.join(JOIN); if (nearest(A, t) === k && add.length === 1 && !/^(removed |removed: |after |from |at the start: |“)/.test(t)) { out.push(`- ${t}`); continue; }
      const c = cite(A, k); if (!c) return null; out.push(`- “${c}” → ${t}`); } }
  const got = applyItems(base, out); return got && got.length === B.length && got.every((x, i) => x === B[i]) ? out : null;
}
export const startOf = (t) => { const s = String(t); for (let a = 0; a <= s.length;) { const e = s.indexOf("\n", a), l = squash(s.slice(a, Math.min(e < 0 ? s.length : e, a + 400))); if (l.length >= 2) return l.replace(/[“”]/g, "").slice(0, 40); if (e < 0) break; a = e + 1; } return ""; };
/** 온전히 보낸 글 base에서 지금 글 now로 바뀐 곳만 적은 글. 줄일 수 없거나 풀 수 없으면 null */
export function partOf(base, now) {
  if (String(now).length < PART_MIN || String(base).length < PART_MIN) return null; const id = `${PART_HEAD}${codeOf(base)}>${codeOf(now)} — `;
  if (codeOf(base) === codeOf(now)) return `${id}“${startOf(base)}…” above is back to exactly its full text; ignore the partial updates to it.]`;
  const it = itemsOf(base, now); if (!it?.length) return null;
  const t = `${id}“${startOf(base)}…” above still applies in full, except for these parts (this replaces any earlier partial update to it):]\n${it.join("\n")}`; return t.length <= now.length * PART_SHARE && t.length + SAVE_MIN <= now.length ? t : null;
}
/** 글 속의 부분 수정들 [{ base, now, name, at }] (name = 글의 첫머리, at = 머리말 끝 자리) */
export function partsIn(text) { const t = String(text ?? ""); if (!t.includes(PART_HEAD)) return []; return [...t.matchAll(HEAD_RE)].map((m) => ({ base: m[1], now: m[2], name: m[3], at: Math.max(m.index, t.indexOf("\n", m.index) < 0 ? t.length : t.indexOf("\n", m.index)) })); }
/** 이 글(첫머리가 같은 글)의 부분 수정을 보낸 적이 있나: 있으면 '본문은 위에 있다'만으로는 되돌아온 것인지 알 수 없다 */
export const hadPart = (texts, u) => u.length >= PART_MIN && texts.some((t) => partsIn(t).some((p) => p.name === startOf(u)));
/** 첫 줄이 같은 글이 여러 판 보내졌을 때, 가장 나중에 온전히 보낸 판이 이 글인가('본문은 위에 있다'는 그 판을 뜻한다). 첫 줄이 안 보이면 true */
export function newestIs(texts, u) {
  const F = u.split("\n", 1)[0]; if (F.length === u.length) return true;
  for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; for (let p = t.lastIndexOf(F + "\n"); p >= 0; p = p ? t.lastIndexOf(F + "\n", p - 1) : -1) if (!p || t[p - 1] === "\n") return t.startsWith(u, p); }
  return true;
}
// 같은 글이 바뀐 것인가: 첫 문장이 숫자만 다르고(또는 같은 제목 아래이고) 문장의 절반 이상이 같다
export function kin(a, b, sameTitle = false) {
  const A = segsOf(a), B = segsOf(b); if (!A.length || !B.length || !(sameTitle || noNum(A[0]) === noNum(B[0]) || lcp(A[0], B[0]) >= 24)) return 0;
  const left = new Map(); for (const x of A) left.set(x, (left.get(x) ?? 0) + 1); let n = 0; for (const x of B) { const k = left.get(x) ?? 0; if (k) { n++; left.set(x, k - 1); } } const s = n / Math.max(A.length, B.length); return s >= KIN ? s : 0;
}
/** 보낸 글(앞에서부터)에서 긴 줄의 온전한 글과 지금 상태를 읽는다. of(줄, 지금 요청의 줄들) → "same" 모델이 이미 이 글로 안다 · 글(보낼 것) · null 모르는 글(부르는 쪽이 예전대로) */
export function lineStates(texts, isTitle = () => false) {
  const full = new Map();   // 줄 → { n 마지막 소식, title, state 지금 상태의 번호 }
  let n = 0; for (const t of texts) { let title = ""; for (const raw of String(t).split("\n")) { const l = raw.trim(); n++; if (!l) continue;
    if (l.startsWith(PART_HEAD)) { const p = partsIn(l)[0]; if (p) for (const [k, v] of full) if (codeOf(k) === p.base) { v.n = n; v.state = p.now; } continue; }
    if (l.length >= PART_MIN) { full.delete(l); full.set(l, { n, title, state: codeOf(l) }); } if (isTitle(l)) title = l; } }
  return { any: full.size > 0, of(line, now, title = "") {
    const l = line.trim(); if (l.length < PART_MIN || !full.size) return null; let best = null;
    for (const [k, v] of full) { if (k !== l && (now.has(k) || !kin(k, l, !!title && v.title === title))) continue; if (!best || v.n > best[1].n) best = [k, v]; }
    if (!best) return null; const [k, v] = best, c = codeOf(l); if (v.state === c) return "same"; return partOf(k, l) ?? (full.has(l) ? l : null); } };
}
/** 덩어리용: 보낸 칸들(texts)에 온전히 있는 글을 기준으로 was → now의 바뀐 곳만. was가 부분 수정으로만 간 글이면 그 기준 글(pool에서 찾음)과 견준다. 기준이 안 남아 있으면 null */
export function partFrom(texts, pool, was, now) {
  if (String(now).length < PART_MIN) return null; const sent = (u) => texts.some((t) => t.includes(u)); if (sent(was)) return partOf(was, now);
  const c = codeOf(was); let b = null; for (const t of texts) for (const p of partsIn(t)) if (p.now === c) b = p.base; if (!b) return null;
  for (const u of pool) if (u.length >= PART_MIN && codeOf(u) === b && sent(u)) return partOf(u, now); return null;
}
/** 부분 수정 칸(머리말과 그 아래 '- ' 줄)을 뺀 글: 줄 단위로 '이미 보낸 줄'을 셀 때 쓴다 */
export function withoutParts(text) { const t = String(text ?? ""); if (!t.includes(PART_HEAD)) return t; let cut = false; return t.split("\n").filter((l) => { if (l.startsWith(PART_HEAD)) return !(cut = true); if (cut && l.startsWith("- ")) return false; cut = false; return true; }).join("\n"); }
