// 12-26 신고 #351: 모듈·프리셋 토글을 켰다 껐다 하면(그림을 본문에 넣기 ↔ 보조 모델에 맡기기) 어느 순간부터 새로 고른 쪽이 안 먹었다.
// 캐시를 이으려고 장부(appendledger)가 지난 턴 자리에 다시 넣은 옛 지침을 '이번에도 켜진 지침'으로 보아, 꺼졌다고도 다시 켜졌다고도 알리지 않았다.
// → 켜졌는지는 Dusk가 손대기 전의 요청(raw)으로만 정한다. 다 만든 요청을 모델처럼 앞에서부터 읽어, 모델이 아는 것과 실제가 다르면 내 말 앞에 한 칸으로 바로잡는다.
// 순수 함수. 이미 알린 것은 보낸 글에 남아 있으므로 따로 기억하지 않는다
import { PART_MIN, codeOf, hadPart, kin, newestIs, partFrom, partsIn, segsOf, startOf } from "./partdiff.js";
const text = (m) => (typeof m?.content === "string" ? m.content : ""), isChat = (m) => typeof m?.memo === "string" && m.memo !== "" && (m.role === "user" || m.role === "assistant" || m.role === "model");
const DUSK = /^\s*(\[Dusk|\[System · Dusk|<!-- RISUPOT_)/, MIN = 40;
const lines = (t) => t.split("\n").map((x) => x.trim()).filter(Boolean), noNum = (t) => t.replace(/\d+/g, "#");
const isRule = (m) => !!text(m).trim() && !isChat(m) && m.role !== "assistant" && m.role !== "model" && !DUSK.test(text(m));

// 이번 요청에 정말 들어 있는 글인지 묻는 함수. 마지막 내 말에 붙어 온 지침도 센다
export function liveIn(raw, unitsOf) {
  if (!Array.isArray(raw) || !raw.length) return null;
  const lu = raw.findLastIndex((m) => isChat(m) && m.role === "user"), units = new Set(), L = new Set();
  raw.forEach((m, i) => { if (isChat(m) && i !== lu) return; for (const u of unitsOf(text(m))) units.add(u); for (const x of lines(text(m))) L.add(x); });
  const memo = new Map(), has = (u) => { if (!memo.has(u)) memo.set(u, units.has(u) || lines(u).every((x) => L.has(x))); return memo.get(u); };
  return { has, stale: (u) => !DUSK.test(u) && !has(u), units: () => [...new Set(raw.filter(isRule).flatMap((m) => unitsOf(text(m))))] };
}

const NOTE = /^\s*\[(Dusk|System · Dusk)/;
// 이 제목 아래 목록에 그 이름이 있나(있으면 자리). 같은 칸의 다른 목록에 있는 이름과 섞지 않는다(12-27)
const listed = (t, head, L) => { const a = t.lastIndexOf(head); if (a < 0) return -1; const b = t.indexOf("\n\n", a + head.length), l = t.indexOf(`\n- ${L}`, a + head.length - 1); return l >= 0 && (b < 0 || l < b) ? l : -1; };
// 보낸 글을 앞에서부터 읽은 모델이 이 글을 켜진 것으로 아는지: { on, at } (at = 마지막 소식이 있는 칸)
// 메모 칸은 앞에 이미 보낸 줄을 빼고 담는다 → 글이 통째로 없어도, 지금까지 본 줄로 다 채워지고 그 칸에 이 글만의 줄이 있으면 그 칸이 새 소식이다(omit: 짝이 되는 글과 함께 쓰는 줄)
// alive: 지금 켜진 글들의 번호 — 첫머리가 같은 부분 수정이 다른 켜진 글의 것인지 가린다
export function readRule(cells, u, { mark, label, omit = null, rows = rowsOf(), alive = null }) {
  const L = `“${label(u)}”`, W = `(replaces earlier: ${L}`, left = new Set(lines(u)), own = [...left].filter((x) => !omit?.has(x)), mine = u.length >= PART_MIN ? codeOf(u) : "", bases = new Set([mine]); let on = null, at = -1, name = null;
  cells.forEach((m, i) => { const t = text(m); if (!t.startsWith(mark)) { if (isChat(m)) { if (t.includes(u)) { on = true; at = i; } return; }
      if (t.includes(u)) { on = true; at = i; left.clear(); return; } const R = rows(m); for (const x of left) if (seenIn(R, x)) left.delete(x);
      if (!left.size && NOTE.test(t) && own.some((x) => seenIn(R, x))) { on = true; at = i; } return; }
    if (left.size) { const R = rows(m); for (const x of left) if (seenIn(R, x)) left.delete(x); }
    let pOn = -1, pOff = -1; if (mine) for (const p of partsIn(t)) { if (p.now === mine) { bases.add(p.base); pOn = p.at; } else if (bases.has(p.base) || (p.name === (name ??= startOf(u)) && !alive?.has(p.now))) pOff = p.at; }   // 부분 수정: 이 글이 됐나, 이 글에서 다른 글로 바뀌었나
    const offAt = Math.max(listed(t, "\n\n### No longer applies\n", L), t.lastIndexOf(W), pOff), onAt = Math.max(t.lastIndexOf("\n" + u), !left.size && listed(t, "still above)\n", L) >= 0 && newestIs(cells.slice(0, i + 1).map((c) => (isChat(c) ? "" : text(c))), u) ? listed(t, "still above)\n", L) : -1, pOn);   // '본문은 위에 있다'는 이 글을 본 적이 있을 때만 이 글 얘기다(이름이 같은 다른 판일 수 있다)
    if (onAt >= 0 && t.includes("\n" + u)) left.clear();
    if (offAt > onAt) { on = false; at = i; } else if (onAt >= 0) { on = true; at = i; } });
  return { on, at, seen: !left.size };
}
const NOW = "\u0001";   // 12-27 신고 #366: 바뀐 문장만 보낸 긴 줄(partdiff)도 '본 줄'로 센다
const rowsOf = () => { const memo = new Map(); return (m) => { if (!memo.has(m)) memo.set(m, new Set([...lines(text(m)), ...partsIn(text(m)).map((p) => NOW + p.now)])); return memo.get(m); }; };
const seenIn = (R, x) => R.has(x) || (x.length >= PART_MIN && R.has(NOW + codeOf(x)));

// Dusk 메모 칸으로 옮겨져 남은 지침: 그 칸만 봐서는 Dusk 글과 섞여 가릴 수 없어, 앞 요청에서 켜져 있던 글(known)로 찾는다. 다음 턴에 볼 목록을 돌려준다
export function moved(cells, live, known, unitsOf) {
  if (!live) return []; const all = new Set(), note = new Set(); for (const m of cells) if (!isChat(m)) for (const x of [...lines(text(m)), ...partsIn(text(m)).map((p) => NOW + p.now)]) { all.add(x); if (NOTE.test(text(m))) note.add(x); }
  return [...new Set([...(known ?? []), ...live.units()])].filter((u) => u.length >= MIN && !DUSK.test(u) && lines(u).every((x) => seenIn(all, x)) && lines(u).some((x) => seenIn(note, x)));
}

// '바뀐 글' 칸에 실어 보낸 글들. 글 안에도 ### 제목이 있을 수 있어 우리가 쓰는 제목에서만 나눈다
const SECTION = /\n\n(?=### (?:Added|Updated \(replaces|Changed parts|Applies again|No longer applies|Dusk notes:))/;
const carried = (t) => t.split(SECTION).slice(1).filter((x) => /^### (?:Added|Updated|Applies again \(cancels the earlier “No longer applies”\)\n)/.test(x)).map((x) => x.slice(x.indexOf("\n") + 1));
// 앞의 말을 고쳐 기준 글이 버려지면, 남겨 둔 '바뀐 글' 칸에서 그 글의 부분 수정도 뺀다(cells: 남는 글, owns: 남겨 둘 칸)
export function dropOrphans(cells, owns, unitsOf) {
  if (!owns.some((m) => partsIn(text(m)).length)) return owns; const have = new Set(), add = (t) => { for (const u of [...unitsOf(t), ...lines(t)]) if (u.length >= PART_MIN) have.add(codeOf(u)); }; for (const m of cells) if (!isChat(m)) add(text(m));
  return owns.flatMap((m) => { const [h, ...S] = text(m).split(SECTION), keep = S.filter((x) => { if (x.startsWith("### Changed parts")) return partsIn(x).every((p) => have.has(p.base)); for (const u of carried(`${h}\n\n${x}`)) if (u.length >= PART_MIN) { have.add(codeOf(u)); add(u); } return true; }); return keep.length === S.length ? [m] : keep.length ? [{ ...m, content: [h, ...keep].join("\n\n") }] : []; });
}
// 직전 요청(before)에는 있던 기준 글이 이번 요청에서 빠졌으면(내 말 뒤 묶음처럼 매 턴 자리가 바뀌는 글) 그것을 가리키던 부분 수정도 뺀다 → 칸 번호별 새 글(""이면 칸째 뺌). 기준 글이 먼저 빠진 자리 뒤라 캐시는 더 깨지지 않는다
export function orphaned(cells, before, mark, unitsOf) {
  const at = cells.flatMap((m, i) => (text(m).startsWith(mark) && partsIn(text(m)).length ? [i] : [])); if (!at.length || !before) return null; const bases = new Set(at.flatMap((i) => partsIn(text(cells[i])).map((p) => p.base))), src = new Map(), T = cells.map((m) => (isChat(m) ? "" : text(m))), out = new Map();
  for (const m of before) if (!isChat(m)) for (const u of new Set([...(text(m).startsWith(mark) ? carried(text(m)) : unitsOf(text(m))), ...lines(text(m))])) if (u.length >= PART_MIN && bases.has(codeOf(u))) src.set(codeOf(u), [...(src.get(codeOf(u)) ?? []), u]);
  for (const i of at) { const [h, ...S] = T[i].split(SECTION), keep = S.filter((x) => !x.startsWith("### Changed parts") || partsIn(x).every((p) => !src.has(p.base) || src.get(p.base).some((u) => T.slice(0, i + 1).some((t) => t.includes(u))))); if (keep.length < S.length) out.set(i, keep.length ? [h, ...keep].join("\n\n") : ""); }
  return out.size ? out : null;
}

// want: 자동 맞춤이 받은 요청에 글자 그대로 있던 덩어리들 — 다 만든 요청에서 안 보이면 우리가 빠뜨린 것이다(12-27)
// 바로잡을 글 칸(없으면 null). skip: 알리지 않을 글(키워드로 켜지는 로어북 — 장면마다 켜졌다 꺼지고, 남아 있어도 틀린 말이 아니다)
export function settleRules(cells, live, { unitsOf, label, mark, title, known = [], skip = null, want = null }) {
  if (!live) return null;
  const o = { mark, label, rows: rowsOf(), alive: new Set(live.units().filter((u) => u.length >= PART_MIN).map(codeOf)) }, key = (u) => noNum(label(u, 60)), read = new Map(), of = (u, twin = "") => { const k = `${u}\u0001${twin}`; if (!read.has(k)) read.set(k, readRule(cells, u, twin ? { ...o, omit: new Set(lines(twin)) } : o)); return read.get(k); };
  const now = live.units().filter((u) => u.length >= MIN && !DUSK.test(u)), twins = new Map(); for (const u of now) twins.set(key(u), [...(twins.get(key(u)) ?? []), u]);
  // 이 옛 글의 새 판: 이름이 같은 글, 없으면 숫자만 다른 글이 하나일 때 그 글, 여럿이면 문장이 가장 많이 겹치는 글(인물2의 옛 글을 인물10의 옛 글로 보지 않게)
  const twinOf = (u) => { const l = twins.get(key(u)) ?? [], same = l.filter((v) => label(v) === label(u)); if (same.length) return same.at(-1); if (l.length < 2 && !old.some((x) => x !== u && key(x) === key(u) && label(x) !== label(u)) && (!l.length || segsOf(u).length <= 2 || kin(u, l[0]) > 0)) return l[0]; let best, top = 0; for (const v of l) { const n = kin(u, v); if (n > top) { top = n; best = v; } } return best; };
  const old = [...new Set([...cells.flatMap((m) => (text(m).startsWith(mark) ? carried(text(m)) : isRule(m) ? unitsOf(text(m)) : [])), ...known])].filter((u) => u.length >= MIN && live.stale(u) && !skip?.(u));
  const off = [], swap = new Map();
  for (const u of old) { const v = twinOf(u), r = of(u, v); if (!r.on) continue; if (!v) { off.push(u); continue; } const w = of(v, u); if ((w.at >= 0 || want?.has(v)) && (!w.on || w.at < r.at)) swap.set(v, u); }   // 제목이 같은 새 글이 더 뒤에 있으면 모델은 그쪽을 따른다
  const told = cells.some((m) => text(m).startsWith(mark)), back = now.filter((u) => { if (swap.has(u)) return false; const r = of(u); return r.on === false ? told : r.on === null && !r.seen && !!want?.has(u); });
  if (!off.length && !swap.size && !back.length) return null;
  const labels = new Map(); for (const u of [...now, ...old]) labels.set(label(u), (labels.get(label(u)) ?? 0) + 1);
  const T = cells.map(text), point = back.filter((u) => labels.get(label(u)) === 1 && !hadPart(T, u) && cells.some((m) => text(m).includes(u)) && newestIs(cells.map((c) => (isChat(c) ? "" : text(c))), u)), full = back.filter((u) => !point.includes(u)), pool = [...now, ...old], parts = [title], list = (l) => [...new Set(l.map((u) => `- “${label(u)}”`))].join("\n");
  for (const [v, u] of swap) { const p = partFrom(T, pool, u, v); parts.push(p ? `### Changed parts\n${p}` : `### Updated (replaces earlier: “${label(u)}”)\n${v}`); }
  for (const u of full) { const p = partFrom(T, pool, u, u); if (p) parts.push(`### Changed parts\n${p}`); else parts.push(of(u).on === false ? `### Applies again (cancels the earlier “No longer applies”)\n${u}` : `### Added\n${u}`); }
  if (point.length) parts.push(`### Applies again (cancels the earlier “No longer applies” — the full text is still above)\n${list(point)}`);
  if (off.length) parts.push(`### No longer applies\n${list(off)}`);
  return { cell: { role: "user", content: parts.join("\n\n") }, off: off.length, on: back.length + swap.size };
}
