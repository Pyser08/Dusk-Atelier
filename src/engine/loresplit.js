// 합쳐진 앞 글에서 키워드 로어북만 꺼내기 (순수, 12-13, 사용자 제보: 동적 로어북 봇에서 캐시가 심하게 깨짐)
// 리스는 OpenRouter·프록시·GPT·Claude로 보낼 때 이어진 system을 한 칸으로 합친다(index.svelte.ts pushPrompts). 프리셋·설명·항상 켜진 로어북·키워드 로어북이
// 한 덩어리라, '매 턴 바뀌는 글' 찾기(volatile.js)가 키워드 로어북을 못 알아보고 하나만 켜지거나 꺼져도 대화 전체의 캐시가 깨졌다.
// → 항목의 줄이 순서대로 모두 맞을 때만 그 부분을 따로 된 system 칸으로 꺼내 바로 뒤에 둔다. 글은 빼거나 고치지 않는다. 하나라도 안 맞으면 그대로 둔다.
import { talkRange } from "./frontcells.js";
const MIN = 20, ANCHOR = 6, BODY_MAX = 60000, CACHE_MAX = 4000, cache = new Map();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const solid = (s) => s.replace(/[^\p{L}\p{N}]+/gu, "").length;
// 항목 원문 → 맞춰 볼 모양들 [{ lines: [{ t 그대로 맞출 글 | re 매크로가 든 줄 | any 매크로뿐인 줄, opt 없어도 됨 }], at 기준 줄 }]
// 조건문 밖의 줄은 모두 있어야 한다. 글 전체가 조건문 안이면(토글로 감싼 인물 로어) 조건문 덩어리마다 '그 덩어리가 켜진 모양'을 하나씩 만든다
function parse(raw) {
  let hit = cache.get(raw); if (hit !== undefined) return hit;
  const all = []; let path = [], block = 0;   // path: 지금 들어와 있는 조건문 덩어리 번호들
  if (raw.length <= BODY_MAX) for (const line of raw.replace(/\r\n?/g, "\n").replace(/^[ \t]*@@.*$/gm, "").split("\n")) {
    let s = line;   // 안쪽 매크로부터 표시로: \u0001 여는 조건 · \u0002 닫는 조건 · \u0004 아니면(:else) · \u0003 값
    for (let p = ""; p !== s;) { p = s; s = s.replace(/\{\{([^{}]*)\}\}/g, (_, b) => { b = b.trim(); return b.startsWith("//") ? "" : b[0] === "#" ? "\u0001" : b[0] === "/" ? "\u0002" : b[0] === ":" ? "\u0004" : "\u0003"; }); }
    let at = null, broke = false, tag = false;   // at: 글이 든 덩어리, broke: 글 중간에 조건이 바뀌는 줄
    for (const c of s) {
      if (c === "\u0001") { path = [...path, ++block]; tag = true; } else if (c === "\u0002") { path = path.slice(0, -1); tag = true; } else if (c === "\u0004") { path = [...path.slice(0, -1), ++block]; tag = true; }
      else if (c.trim()) { if (!at) at = path; else if (tag) broke = true; tag = false; }
    }
    const bare = s.replace(/[\u0001\u0002\u0004]/g, "").trim(); if (!bare) continue;
    const l = { path: at }; all.push(l);
    if (!bare.replace(/\u0003/g, "").trim()) { l.any = true; continue; }
    if (!broke && !bare.includes("\u0003")) { l.t = bare; continue; }
    let re = "", d = 0;   // 한 줄 안의 조건문은 글이 있거나 없거나, 값은 아무 글이나
    for (const x of (broke ? s.trim() : bare).split(/([\u0001\u0002\u0003\u0004])/)) { if (x === "\u0001") { re += "(?:"; d++; } else if (x === "\u0002") { if (d) { re += ")?"; d--; } } else if (x === "\u0004") { if (d) re += ")?(?:"; } else if (x === "\u0003") re += ".*?"; else re += esc(x); }
    while (d-- > 0) re += ")?"; l.re = new RegExp(`^\\s*${re}\\s*$`); l.loose = broke;
  }
  const shape = (must) => { const lines = all.map((l) => ({ t: l.t, re: l.re, any: l.any, opt: l.any || l.loose || !must(l) })), at = lines.findIndex((l) => !l.opt && l.t && solid(l.t) >= ANCHOR);
    return at >= 0 && lines.reduce((n, l) => n + (l.opt ? 0 : solid(l.t ?? "")), 0) >= MIN ? { lines, at } : null; };
  // 가장 바깥 글부터: 그 깊이에 글이 있으면 그것이 '꼭 있어야 하는 줄', 없으면 덩어리마다 한 단계 안으로
  const shapes = (ls, k) => { if (!ls.length || k > 8) return []; const must = new Set(ls.filter((l) => l.path.length <= k)); if (must.size) return [shape((l) => must.has(l))];
    return [...new Set(ls.map((l) => l.path[k]))].slice(0, 12).flatMap((id) => shapes(ls.filter((l) => l.path[k] === id), k + 1)); };
  hit = shapes(all, 0).filter(Boolean).slice(0, 24);
  if (cache.size >= CACHE_MAX) cache.clear(); cache.set(raw, hit); return hit;
}
const fits = (l, s) => (l.t != null ? l.t === s.trim() : l.re ? l.re.test(s) : false);
// lines의 at번째 줄(기준 줄)이 rows[i]일 때 항목 전체가 차지하는 줄 범위 [처음, 끝]. 안 맞으면 null
function spanAt(p, rows, i, used) {
  const walk = (list, start, step) => {
    let k = start, end = start - step, any = 0;
    for (const l of list) {
      if (l.any) { any++; continue; }
      let ok = false, j = k;
      for (let spare = any; ; spare--) {
        while (j >= 0 && j < rows.length && !rows[j].trim()) j += step;
        if (j < 0 || j >= rows.length || used[j]) break;
        if (fits(l, rows[j])) { ok = true; break; }
        if (spare <= 0) break; j += step;
      }
      if (ok) { end = j; k = j + step; any = 0; } else if (!l.opt) return null;
    }
    return end;
  };
  const b = walk(p.lines.slice(p.at + 1), i + 1, 1); if (b === null) return null;
  const a = walk(p.lines.slice(0, p.at).reverse(), i - 1, -1); return a === null ? null : [a, b];
}
const keyed = (e) => e && e.mode !== "folder" && e.mode !== "constant" && !e.alwaysActive && String(e.key ?? "").trim() && !String(e.key).includes("folder") && String(e.content ?? "").trim();
// 한 칸의 글 → { rest 남는 글, lores 꺼낸 글들(원래 순서) } · 꺼낼 것이 없으면 null
export function splitCell(text, entries) {
  const rows = String(text).split("\n"), idx = new Map(), used = new Uint8Array(rows.length), spans = [];
  rows.forEach((r, i) => { const t = r.trim(); if (t) idx.has(t) ? idx.get(t).push(i) : idx.set(t, [i]); });
  const fixed = new Set((entries ?? []).filter((e) => e?.alwaysActive).map((e) => String(e.content ?? "").trim()));
  const list = [...new Set((entries ?? []).filter(keyed).map((e) => String(e.content)))].filter((c) => !fixed.has(c.trim())).flatMap(parse).sort((x, y) => y.lines.length - x.lines.length);   // 긴 항목 먼저(짧은 항목이 긴 항목의 일부일 때)
  for (const p of list) for (const i of idx.get(p.lines[p.at].t) ?? []) {
    if (used[i]) continue; const s = spanAt(p, rows, i, used); if (!s) continue;
    // 리스는 항목 사이를 빈 줄로 잇는다 → 앞뒤가 빈 줄(또는 칸의 끝)이 아니면 다른 글의 일부
    if ((s[0] > 0 && rows[s[0] - 1].trim()) || (s[1] < rows.length - 1 && rows[s[1] + 1].trim())) continue;
    for (let k = s[0]; k <= s[1]; k++) used[k] = 1; spans.push(s);
  }
  if (!spans.length) return null;
  spans.sort((x, y) => x[0] - y[0]); const keep = []; let at = 0;
  // 항목과 그 뒤 빈 줄을 같이 뺀다 → 켜졌든 꺼졌든 남는 글이 똑같다
  for (const [a, b] of spans) { for (let k = at; k < a; k++) keep.push(rows[k]); at = b + 1; while (at < rows.length && !rows[at].trim()) at++; }
  if (at >= rows.length) while (keep.length && !keep.at(-1).trim()) keep.pop(); else for (let k = at; k < rows.length; k++) keep.push(rows[k]);
  return { rest: keep.join("\n"), lores: spans.map(([a, b]) => rows.slice(a, b + 1).join("\n")) };
}
// 대화보다 앞의 system 칸만. 남는 글이 없으면 칸을 없애고, 맨 앞 칸이면 건드리지 않는다
export function splitLore(messages, entries) {
  const list = Array.isArray(messages) ? messages : [], [a] = talkRange(list); if (a <= 0 || !(entries ?? []).some(keyed)) return list;
  const out = []; let n = 0;
  list.forEach((m, i) => {
    const s = i < a && m?.role === "system" && typeof m.content === "string" && !m.memo && !m.multimodals?.length && !/^\s*(\[Dusk|<!-- RISUPOT_)/.test(m.content) ? splitCell(m.content, entries) : null;
    if (!s || !s.rest.trim()) { out.push(m); return; }
    n += s.lores.length; out.push({ ...m, content: s.rest }, ...s.lores.map((content) => ({ role: "system", content })));
  });
  return n ? out : list;
}
