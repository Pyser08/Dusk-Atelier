// 대화 앞 글의 '뼈대' (순수, 12-13 사용자 요청): 리스가 프리셋·설명·로어북을 한 칸으로 합쳐 보내거나 프리셋 첫 칸에 시각·호감도 같은 값이 들어 있으면,
// 한 줄만 바뀌어도 그 뒤(대화 전체)의 캐시가 깨졌다. → 그대로인 줄만 제자리(뼈대)에 두고, 바뀌는 문단은 꺼내 기존 '바뀌는 글'처럼 마지막 내 말 앞으로 보낸다.
// · 글은 빼거나 고치지 않는다(남은 줄 + 꺼낸 줄 = 원래 줄 전부, 빈 줄 수만 꺼낸 자리에서 달라질 수 있음)
// · 한 번 바뀐 것(토글·프리셋 고침)은 옮기지 않는다. 숫자만 바뀌었거나, 최근 WIN번 안에 또 바뀌었을 때만
// · 꺼낼 글이 크면(MOVE_MAX 초과 또는 칸의 절반 초과) 옮기지 않는다 — 큰 지침이 자리를 잃지 않게
// · 캐시가 식은 턴(cold)에는 요즘 안 바뀐 줄을 제자리로 돌린다
export const PARA_MAX = 1200, MOVE_MAX = 12000, WIN = 4, KEEP = 4;
const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
// 글 → 빈 줄을 뺀 줄들 { t 글, h 지문, g 바로 앞 빈 줄 수 }
function rowsOf(text) { const out = []; let g = 0; for (const t of String(text).split("\n")) { if (!t.trim()) { g++; continue; } out.push({ t, h: hash(t), g }); g = 0; } return out; }
const textOf = (rows) => rows.map((r, i) => (i ? "\n".repeat(r.g + 1) : "\n".repeat(r.g)) + r.t).join("");
const size = (rows) => rows.reduce((n, r) => n + r.t.length, 0);
// a에서 b와 순서대로 공통인 줄 표시(가장 긴 것). 너무 크면 null
function common(a, b) {
  const keep = new Uint8Array(a.length); let s = 0, e = 0; while (s < a.length && s < b.length && a[s] === b[s]) keep[s++] = 1;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) keep[a.length - 1 - e++] = 1;
  const n = a.length - s - e, m = b.length - s - e; if (!n || !m) return keep; if (n * m > 4e6 || Math.min(n, m) > 65000) return null;
  const w = m + 1, T = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * w + j] = a[s + i] === b[s + j] ? T[(i + 1) * w + j + 1] + 1 : Math.max(T[(i + 1) * w + j], T[i * w + j + 1]);
  for (let i = 0, j = 0; i < n && j < m;) { if (a[s + i] === b[s + j]) { keep[s + i] = 1; i++; j++; } else if (T[(i + 1) * w + j] >= T[i * w + j + 1]) i++; else j++; }
  return keep;
}
// 뼈대 S가 지금 줄 h에 순서대로 다 있으면 그 자리 표시, 아니면 null
const place = (S, h) => { const k = common(h, S); return k && k.reduce((n, x) => n + x, 0) === S.length ? k : null; };
const digitless = (l) => l.replace(/\d+(?:[.,:]\d+)*/g, "#");
const HEAD = /^\s*(#{1,6}\s|\[[^\]\n]+\]\s*$|\*\*[^*\n]+\*\*\s*:?\s*$)/;
const tagOf = (r) => r?.t.trim().match(/^<(\/?)([^<>\s/][^<>\n]{0,60})>$/), tags = (rows) => { const open = []; let bad = 0; for (const r of rows) { const m = tagOf(r); if (!m) continue; if (!m[1]) open.push(m[2]); else if (open.at(-1) === m[2]) open.pop(); else bad++; } return open.length + bad; };
// 바뀐 줄이 든 작은 문단은 통째로 꺼낸다(값만 떠나고 설명이 남지 않게). 여닫는 태그가 한쪽만 걸리면 짝까지 넓히되, 커지면 그만둔다
function widen(rows, keep) {
  for (let i = 0; i < rows.length;) { let j = i + 1; while (j < rows.length && !rows[j].g) j++;
    if (size(rows.slice(i, j)) <= PARA_MAX && rows.slice(i, j).some((_, k) => !keep[i + k])) keep.fill(0, i, j); i = j; }
  for (let i = 0; i < rows.length;) { if (keep[i]) { i++; continue; } let j = i; while (j < rows.length && !keep[j]) j++;
    if (tags(rows.slice(i, j))) { let a = i, b = j, ok = false; for (let n = 0; n < 40 && !ok; n++) { if (a > 0) a--; if (!tags(rows.slice(a, b))) { ok = true; break; } if (b < rows.length) b++; if (size(rows.slice(a, b)) > PARA_MAX) break; ok = !tags(rows.slice(a, b)); } if (ok && size(rows.slice(a, b)) <= PARA_MAX + size(rows.slice(i, j))) keep.fill(0, a, b); }
    i = j; }
  for (let i = 0; i < rows.length;) { if (keep[i]) { i++; continue; } let j = i; while (j < rows.length && !keep[j]) j++;   // <상태> 값 </상태>: 속이 다 빠지면 태그도 함께(빈 태그만 남기지 않는다)
    const o = tagOf(rows[i - 1]), c = tagOf(rows[j]); if (o && c && !o[1] && c[1] && o[2] === c[2]) { keep[i - 1] = keep[j] = 0; i = j + 1; } else i = j; }
  return keep;
}
export const createFront = () => ({ S: null, g: null, on: false, raw: [], prev: null, n: 0, chg: [] });
// 지금 글 → { rest 제자리에 남길 글, moved 꺼낸 글들 }. 꺼낼 것이 없으면 rest는 원래 글 그대로
export function stepFront(text, F, { cold = false } = {}) {
  const rows = rowsOf(text), h = rows.map((r) => r.h), prev = F.prev, whole = () => ({ rest: text, moved: [] });
  const base = () => { F.S = h; F.g = null; F.on = false; return whole(); };   // 지금 글을 통째로 뼈대로
  const cut = (keep) => { F.S = h.filter((_, i) => keep[i]); F.g = rows.filter((_, i) => keep[i]).map((r) => r.g); F.on = true; };
  const tooBig = (keep) => { const n = size(rows.filter((_, i) => !keep[i])); return n > MOVE_MAX || n > size(rows) / 2; };
  const sharedBy = (lists) => { let idx = h.map((_, i) => i); for (const l of lists) { const k = common(idx.map((i) => h[i]), l); if (!k) return null; idx = idx.filter((_, j) => k[j]); } const keep = new Uint8Array(h.length); for (const i of idx) keep[i] = 1; return keep; };
  F.n++; F.prev = rows; if (h.join() !== F.raw.at(-1)?.join()) F.raw = [...F.raw, h].slice(-KEEP);
  if (!F.S) return base();
  if (cold && F.on) { const k = sharedBy(F.raw); if (!k) return base(); if (!k.includes(0)) return base(); widen(rows, k); if (tooBig(k)) return base(); cut(k); }
  let at = place(F.S, h);
  if (!at || (!F.on && F.S.length < h.length)) {
    const k = common(h, F.S); if (!k || size(rows.filter((_, i) => k[i])) < size(rows) / 2) { F.raw = [h]; F.chg = []; return base(); }   // 다른 프리셋·봇으로 본다
    if (F.on) { widen(rows, k); if (tooBig(k)) return base(); cut(k); }
    else {
      F.chg = [...F.chg, F.n].filter((x) => F.n - x < WIN);
      const old = prev?.map((r) => r.h), a = old ? common(old, h) : null, b = old ? common(h, old) : null, was = a ? prev.filter((_, i) => !a[i]) : [], now = b ? rows.filter((_, i) => !b[i]) : [];
      const value = was.length > 0 && was.length === now.length && was.every((r, i) => digitless(r.t) === digitless(now[i].t));
      if (!value && F.chg.length < 2) return base();
      const s = sharedBy(F.raw); if (!s) return base(); widen(rows, s); if (tooBig(s)) return base(); cut(s);
    }
    at = place(F.S, h); if (!at) return base();
  }
  if (!F.on) return whole();
  if (tooBig(at)) return base();
  // 남는 글의 빈 줄 수는 배운 때의 값으로 → 꺼낸 글이 있든 없든 글자까지 같다
  const rest = textOf(rows.filter((_, i) => at[i]).map((r, i) => ({ ...r, g: F.g?.[i] ?? r.g }))), moved = []; let run = null;
  rows.forEach((r, i) => { if (at[i]) { run = null; return; } if (!run) { moved.push(run = []); const p = rows[i - 1]; if (p && at[i - 1] && HEAD.test(p.t) && !HEAD.test(r.t)) run.push({ ...p, g: 0 }); } run.push(r); });   // 바로 위 제목은 꺼낸 글에도 붙인다(무엇의 값인지 알게)
  return { rest, moved: moved.map((r) => textOf(r.map((x, i) => (i ? x : { ...x, g: 0 })))) };
}
// 새로고침 대비: 줄 지문만(글 없음). 옮기는 중인 칸만
export const frontToJSON = (F) => (F?.on ? { S: F.S.join(" "), g: F.g.join(""), raw: F.raw.slice(-2).map((r) => r.join(" ")) } : null);
export function frontFromJSON(j) {
  if (!j || typeof j.S !== "string" || typeof j.g !== "string" || !Array.isArray(j.raw) || !j.raw.every((r) => typeof r === "string")) return null;
  const F = createFront(); F.S = j.S ? j.S.split(" ") : []; F.g = [...j.g].map(Number); if (F.g.length !== F.S.length || F.g.some(Number.isNaN)) return null; F.raw = j.raw.map((r) => r.split(" ")); F.on = true; return F;
}
// 하이파 등 리스 장기기억 요약 칸(memo가 있어 예전엔 대화로 보고 안 옮겼다)
export const isHypa = (m) => m?.role === "system" && (m.memo === "supaMemory" || m.memo === "hypaMemory") && typeof m.content === "string";
const CELL_MIN = 200, BIG = 1500, MAX_CELLS = 6;
// 요청 → 앞 칸들에 적용. A = { cells: [칸 기억], hypa: 요약 지문, hypaOn }. 꺼낸 글(back)은 placeFront가 마지막 대화 말 앞에 넣는다
// from: 대화가 시작되는 칸, last: 마지막 대화 말. 첫 칸과 큰 칸(BIG)만 — 작은 칸은 volatile.js가 칸 통째로 다룬다
// skip(m, i): 다른 기능이 맡는 칸(키워드 로어북 등)
export function shiftFront(messages, A, { from, last, cold = false, skip = () => false } = {}) {
  const list = Array.isArray(messages) ? messages : []; if (!(from >= 0) || !(last >= from)) return { messages: list, back: [] };
  A.cells ??= []; const back = [], out = list.slice(); let nth = 0;
  list.forEach((m, i) => {
    if (i > last) return;
    if (isHypa(m)) { const s = hash(m.content); if (A.hypa && A.hypa !== s) A.hypaOn = true; A.hypa = s; if (A.hypaOn) { out[i] = null; back.push(m.content); } return; }
    if (i >= from || m?.role !== "system" || typeof m.content !== "string" || m.memo || m.multimodals?.length || m.content.length < (i ? BIG : CELL_MIN) || /^\s*(\[Dusk|<!-- RISUPOT_)/.test(m.content) || skip(m, i) || nth >= MAX_CELLS) return;
    const r = stepFront(m.content, A.cells[nth] ??= createFront(), { cold }); nth++;
    if (r.moved.length) { out[i] = { ...m, content: r.rest }; back.push(...r.moved); }
  });
  return { messages: back.length ? out.filter(Boolean) : list, back };
}
export function placeFront(messages, back, at, wrap) { return back.length && at >= 0 ? [...messages.slice(0, at), ...back.map((t) => ({ role: "user", content: wrap(t) })), ...messages.slice(at)] : messages; }
// 진짜 대화(하이파 요약 칸 빼고)가 놓인 범위
const isTalk = (m) => typeof m?.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore" && !isHypa(m);
export const talkRange = (l) => { let a = l.findIndex(isTalk), b = l.findLastIndex(isTalk); if (a < 0) { a = l.findIndex((m) => m?.role === "assistant"); b = l.findLastIndex((m) => m?.role === "user"); } return [a, b]; };
export const frontsToJSON = (A) => { if (!A) return null; const c = (A.cells ?? []).map(frontToJSON); return A.hypaOn || c.some(Boolean) ? { c, h: A.hypa ?? "", on: A.hypaOn === true } : null; };
export function frontsFromJSON(j) { if (!j || !Array.isArray(j.c)) return null; return { cells: j.c.slice(0, MAX_CELLS).map((x) => frontFromJSON(x) ?? createFront()), hypa: typeof j.h === "string" ? j.h : "", hypaOn: j.on === true }; }
