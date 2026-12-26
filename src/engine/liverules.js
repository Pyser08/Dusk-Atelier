// 12-26 신고 #351: 모듈·프리셋 토글을 켰다 껐다 하면(그림을 본문에 넣기 ↔ 보조 모델에 맡기기) 어느 순간부터 새로 고른 쪽이 안 먹었다.
// 캐시를 이으려고 장부(appendledger)가 지난 턴 자리에 다시 넣은 옛 지침을 '이번에도 켜진 지침'으로 보아, 꺼졌다고도 다시 켜졌다고도 알리지 않았다.
// → 켜졌는지는 Dusk가 손대기 전의 요청(raw)으로만 정한다. 다 만든 요청을 모델처럼 앞에서부터 읽어, 모델이 아는 것과 실제가 다르면 내 말 앞에 한 칸으로 바로잡는다.
// 순수 함수. 이미 알린 것은 보낸 글에 남아 있으므로 따로 기억하지 않는다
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
// 보낸 글을 앞에서부터 읽은 모델이 이 글을 켜진 것으로 아는지: { on, at } (at = 마지막 소식이 있는 칸)
// 메모 칸은 앞에 이미 보낸 줄을 빼고 담는다 → 글이 통째로 없어도, 지금까지 본 줄로 다 채워지고 그 칸에 이 글만의 줄이 있으면 그 칸이 새 소식이다(omit: 짝이 되는 글과 함께 쓰는 줄)
export function readRule(cells, u, { mark, label, omit = null, rows = rowsOf() }) {
  const L = `“${label(u)}”`, W = `(replaces earlier: ${L}`, left = new Set(lines(u)), own = [...left].filter((x) => !omit?.has(x)); let on = null, at = -1;
  cells.forEach((m, i) => { const t = text(m); if (!t.startsWith(mark)) { if (isChat(m)) { if (t.includes(u)) { on = true; at = i; } return; }
      if (t.includes(u)) { on = true; at = i; left.clear(); return; } const R = rows(m); for (const x of left) if (R.has(x)) left.delete(x);
      if (!left.size && NOTE.test(t) && own.some((x) => R.has(x))) { on = true; at = i; } return; }
    if (left.size) { const R = rows(m); for (const x of left) if (R.has(x)) left.delete(x); }
    const d = t.lastIndexOf("\n\n### No longer applies\n"), l = t.lastIndexOf(L), offAt = Math.max(d >= 0 && l > d ? l : -1, t.lastIndexOf(W)), onAt = Math.max(t.lastIndexOf("\n" + u), l >= 0 && (d < 0 || l < d) && t.includes("still above)\n") ? l : -1);
    if (offAt > onAt) { on = false; at = i; } else if (onAt >= 0) { on = true; at = i; } });
  return { on, at };
}
const rowsOf = () => { const memo = new Map(); return (m) => { if (!memo.has(m)) memo.set(m, new Set(lines(text(m)))); return memo.get(m); }; };

// Dusk 메모 칸으로 옮겨져 남은 지침: 그 칸만 봐서는 Dusk 글과 섞여 가릴 수 없어, 앞 요청에서 켜져 있던 글(known)로 찾는다. 다음 턴에 볼 목록을 돌려준다
export function moved(cells, live, known, unitsOf) {
  if (!live) return []; const all = new Set(), note = new Set(); for (const m of cells) if (!isChat(m)) for (const x of lines(text(m))) { all.add(x); if (NOTE.test(text(m))) note.add(x); }
  return [...new Set([...(known ?? []), ...live.units()])].filter((u) => u.length >= MIN && !DUSK.test(u) && lines(u).every((x) => all.has(x)) && lines(u).some((x) => note.has(x)));
}

// 바로잡을 글 칸(없으면 null). skip: 알리지 않을 글(키워드로 켜지는 로어북 — 장면마다 켜졌다 꺼지고, 남아 있어도 틀린 말이 아니다)
export function settleRules(cells, live, { unitsOf, label, mark, title, known = [], skip = null }) {
  if (!live) return null;
  const o = { mark, label, rows: rowsOf() }, key = (u) => noNum(label(u, 60)), read = new Map(), of = (u, twin = "") => { const k = `${u}\u0001${twin}`; if (!read.has(k)) read.set(k, readRule(cells, u, twin ? { ...o, omit: new Set(lines(twin)) } : o)); return read.get(k); };
  const now = live.units().filter((u) => u.length >= MIN && !DUSK.test(u)), twins = new Map(); for (const u of now) twins.set(key(u), u);
  const old = [...new Set([...cells.filter(isRule).flatMap((m) => unitsOf(text(m))), ...known])].filter((u) => u.length >= MIN && live.stale(u) && !skip?.(u));
  const off = [], swap = new Map();
  for (const u of old) { const v = twins.get(key(u)), r = of(u, v); if (!r.on) continue; if (!v) { off.push(u); continue; } const w = of(v, u); if (w.at >= 0 && (!w.on || w.at < r.at)) swap.set(v, u); }   // 제목이 같은 새 글이 더 뒤에 있으면 모델은 그쪽을 따른다
  const told = cells.some((m) => text(m).startsWith(mark)), back = told ? now.filter((u) => !swap.has(u) && of(u).on === false) : [];
  if (!off.length && !swap.size && !back.length) return null;
  const labels = new Map(); for (const u of [...now, ...old]) labels.set(label(u), (labels.get(label(u)) ?? 0) + 1);
  const point = back.filter((u) => labels.get(label(u)) === 1 && cells.some((m) => text(m).includes(u))), full = back.filter((u) => !point.includes(u)), parts = [title], list = (l) => [...new Set(l.map((u) => `- “${label(u)}”`))].join("\n");
  for (const [v, u] of swap) parts.push(`### Updated (replaces earlier: “${label(u)}”)\n${v}`);
  for (const u of full) parts.push(`### Applies again (cancels the earlier “No longer applies”)\n${u}`);
  if (point.length) parts.push(`### Applies again (cancels the earlier “No longer applies” — the full text is still above)\n${list(point)}`);
  if (off.length) parts.push(`### No longer applies\n${list(off)}`);
  return { cell: { role: "user", content: parts.join("\n\n") }, off: off.length, on: back.length + swap.size };
}
