// 캐시가 깨진 자리 보기 (순수, 12-09): 직전 요청과 이번 요청을 모델이 읽는 순서로 펴서
// ① 캐시가 이어지는 선(같은 앞부분)까지 칸을 늘어놓고 ② 처음 달라진 줄을 그 자리에서 바로 보여 주고(이전 줄 / 이번 줄, 갈라진 글자부터 표시)
// ③ 칸마다 직전 턴과 어떻게 달라졌는지(같음·바뀜·새로·빠짐, 길이 변화)를 적는다. 글 조각은 짧게 잘라 기억에만 둔다(저장 안 함).
import { hard, hardName } from "./hardtext.js";
const est = (s) => { let n = 0; for (const c of String(s ?? "")) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };
const CTX = 2, LINE_MAX = 220, CELL_MAX = 60;
const clip = (t, at, max = LINE_MAX) => {   // at 근처가 보이게 자른다 → { t, from }
  t = String(t ?? ""); if (t.length <= max) return { t, from: 0 };
  const from = Math.max(0, Math.min(t.length - max, at - Math.floor(max / 3))); return { t: (from ? "…" : "") + t.slice(from, from + max) + (from + max < t.length ? "…" : ""), from: from ? from - 1 : 0 };
};
// 한 칸 안에서 at 글자째가 든 줄과 앞뒤 줄
function lineAt(text, at) {
  const lines = String(text ?? "").split("\n"); let pos = 0, i = 0;
  for (; i < lines.length; i++) { if (at <= pos + lines[i].length) break; pos += lines[i].length + 1; }
  i = Math.min(i, lines.length - 1); return { lines, i, col: Math.max(0, at - pos) };
}
const firstDiff = (a, b) => { let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++; return k; };
// 같은 줄에서 뒤쪽 공통 부분까지 빼서 바뀐 가운데만 표시(이전: 지운 글, 이번: 넣은 글)
function midSpan(a, b) {
  const s = firstDiff(a, b); let e = 0; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  return { s, ea: a.length - e, eb: b.length - e };
}
// a·b = reqdiff.parseRequest 결과
export function breakMap(a, b) {
  if (!a?.segs || !b?.segs) return null;
  const A = a.segs, B = b.segs, total = b.total || B.reduce((n, s) => n + est(s.t), 0) || 1;
  let brk = -1, tok = 0;
  const cells = B.map((y, i) => {
    const x = A[i], same = !!x && x.k === y.k && x.t === y.t, t = est(y.t);
    if (brk < 0 && !same) brk = i;
    if (brk < 0) tok += t;
    const state = brk < 0 ? "same" : i === brk ? "break" : !x ? "new" : x.t === y.t ? "same-after" : "changed";
    return { k: y.k, tok: t / total, state, d: x ? y.t.length - x.t.length : y.t.length, head: String(y.t).slice(0, CELL_MAX).replace(/\s+/g, " ") };
  });
  const gone = A.slice(B.length).map((x) => ({ k: x.k, tok: est(x.t) / total, state: "gone", d: -x.t.length, head: String(x.t).slice(0, CELL_MAX).replace(/\s+/g, " ") }));
  const out = { cells, gone, keepTok: tok / total, brk, line: null, prevTok: (a.total || 0) / total };
  if (brk < 0) return out;
  const x = A[brk], y = B[brk];
  if (!x || x.k !== y.k) { out.line = { k: y.k, swap: x ? x.k : "", n: 1, col: 0, before: [], prev: null, cur: clip(y.t.split("\n")[0], 0).t, prevMark: null, curMark: null, after: [] }; return out; }
  const at = firstDiff(x.t, y.t); { const kt = est(y.t.slice(0, at)) / total; out.keepTok += kt; out.cells[brk].keep = kt; }
  const P = lineAt(x.t, at), C = lineAt(y.t, at), pl = P.lines[P.i], cl = C.lines[C.i];
  const m = midSpan(pl, cl), pc = clip(pl, m.s), cc = clip(cl, m.s);
  const sh = (c, s, e, max = LINE_MAX) => { const a0 = Math.max(0, s - c.from + (c.from ? 1 : 0)), e0 = Math.min(c.t.length, Math.max(a0, e - c.from + (c.from ? 1 : 0))); return [a0, Math.min(e0, a0 + max)]; };
  out.line = {
    k: y.k, n: C.i + 1, col: C.col, at,
    before: C.lines.slice(Math.max(0, C.i - CTX), C.i).map((t) => clip(t, 0, 120).t),
    prev: pc.t, prevMark: sh(pc, m.s, m.ea), cur: cc.t, curMark: sh(cc, m.s, m.eb),
    after: { prev: P.lines.slice(P.i + 1, P.i + 1 + CTX).map((t) => clip(t, 0, 120).t), cur: C.lines.slice(C.i + 1, C.i + 1 + CTX).map((t) => clip(t, 0, 120).t) },
  };
  return out;
}
// 짧은 글 요약(복사·시험용)
export function breakText(m, input = 0) {
  if (!m) return [];
  const n = (v) => Math.round(v * (input || 1)).toLocaleString(), L = [];
  if (m.brk < 0) return [`직전 요청과 끝까지 같아요(약 ${n(m.keepTok)}토큰)${m.gone.length ? ` · 직전에 있던 뒤 칸 ${m.gone.length}개가 빠짐` : ""}`];
  const l = m.line; L.push(`캐시가 이어지는 선: 약 ${n(m.keepTok)}토큰 · ${m.cells[m.brk].k}에서 끊김${l?.n ? ` (${l.n}번째 줄 ${l.col + 1}자째)` : ""}`);
  if (l?.prev != null) L.push(`이전 줄: ${l.prev}`); if (l?.cur != null) L.push(`이번 줄: ${l.cur}`);
  const ch = m.cells.filter((c) => c.state !== "same" && c.state !== "same-after");
  L.push(`직전 턴과 달라진 칸 ${ch.length + m.gone.length}개: ${[...ch, ...m.gone].slice(0, 8).map((c) => `${c.k} ${LABEL[c.state]}${c.d ? `(${c.d > 0 ? "+" : ""}${c.d.toLocaleString()}자)` : ""}`).join(", ")}`);
  return L;
}
export const LABEL = { same: "같음", break: "여기서 깨짐", changed: "바뀜", new: "새로", gone: "빠짐", "same-after": "같음(캐시 밖)" };
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]).replace(/\{/g, "&#123;").replace(/\[/g, "&#91;");
const DAY = { same: "72,187,120", break: "224,108,117", changed: "224,176,80", new: "91,156,240", gone: "160,160,176", "same-after": "157,153,193" };
const NIGHT = { same: "128,214,168", break: "255,150,142", changed: "255,205,140", new: "160,200,255", gone: "190,196,220", "same-after": "188,196,226" };   // 12-23 채팅 상자(밤하늘 바탕)에서 읽히는 밝기
// 메시지 HTML에도 들어가게 인라인 스타일만
export function breakHtml(m, input = 0, night = false) {
  if (!m) return "";
  const C = night ? NIGHT : DAY, BAD = night ? "#ffa8a0" : "#c8505a", GOOD = night ? "#8fe0b4" : "#2f8f5b";
  const n = (v) => Math.round(v * (input || 1)).toLocaleString(), MUTE = "opacity:.8", MONO = "font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px";
  const mark = (t, [s, e], rgb, strike) => `${hard(t.slice(0, s))}<span style="background:rgba(${rgb},.32);border-radius:3px;${strike ? "text-decoration:line-through;" : ""}outline:1px solid rgba(${rgb},.6)">${hard(t.slice(s, e)) || "&#8203;"}</span>${hard(t.slice(e))}`;
  // ① 이어지는 선: 칸 막대(같음 초록 → 깨진 칸 빨강 → 그 뒤 회색), 깨진 자리에 세로선
  const seg = (c) => c.state === "break" && c.keep > 0 ? seg({ ...c, state: "same", tok: c.keep }) + seg({ ...c, keep: 0, tok: Math.max(0, c.tok - c.keep) }) : `<span title="${esc(`${c.k} · ${LABEL[c.state]} · 약 ${n(c.tok)}토큰`)}" style="flex:${Math.max(0.004, c.tok)} 0 0;min-width:2px;background:rgba(${C[c.state]},${c.state === "same" ? ".75" : c.state === "break" ? ".9" : ".45"})"></span>`;
  const bar = `<div style="position:relative;display:flex;gap:1px;height:12px;border-radius:6px;overflow:hidden;background:rgba(157,153,193,.18)">${m.cells.map(seg).join("")}</div>`;
  const pct = Math.round(m.keepTok * 100);
  const ruler = `<div style="margin:4px 0 8px"><div style="display:flex;justify-content:space-between;font-size:13px;${MUTE};margin-bottom:3px"><span>이어지는 선 약 ${n(m.keepTok)}토큰(${pct}%)</span><span>${m.brk < 0 ? "끝까지 같음" : `✂ ${hardName(m.cells[m.brk].k)}`}</span></div>${bar}</div>`;
  // ② 깨진 줄 바로 보기
  const l = m.brk < 0 ? null : m.line, row = (lab, t, rgb) => `<div style="display:flex;gap:6px;align-items:flex-start;padding:3px 6px;border-radius:6px;background:rgba(${rgb},.1)"><b style="flex:0 0 auto;width:32px;color:rgb(${rgb});font-size:13px">${lab}</b><span style="${MONO};white-space:pre-wrap;word-break:break-all;min-width:0">${t}</span></div>`;
  const ctx = (t) => `<div style="${MONO};${MUTE};padding:1px 6px 1px 44px;white-space:pre-wrap;word-break:break-all">${hard(t) || "&nbsp;"}</div>`;
  const lineBox = m.brk < 0 || !l ? "" : `<div style="margin:6px 0 10px;padding:8px;border-radius:10px;border:1px solid rgba(224,108,117,.4);background:rgba(224,108,117,.05)">`
    + `<div style="font-size:15px;font-weight:600;color:${BAD};margin-bottom:5px">✂ 여기서 깨졌어요 · ${hardName(l.k)}${l.swap ? ` (직전엔 ${hardName(l.swap)})` : ` · ${l.n}번째 줄 ${l.col + 1}자째`}</div>`
    + (l.before ?? []).map(ctx).join("")
    + (l.prev != null ? row("이전", mark(l.prev, l.prevMark, C.break, true), C.break) : "")
    + row("이번", l.curMark ? mark(l.cur, l.curMark, C.same, false) : hard(l.cur), C.same)
    + (l.after?.cur ?? []).map(ctx).join("") + `</div>`;
  // ③ 직전 턴과 칸별 비교
  const list = [];
  for (const c of [...m.cells, ...m.gone]) { if (c.state === "same") continue; const last = list.at(-1);
    if (c.state === "same-after" && last?.state === "same-after") { last.run++; last.tok += c.tok; last.k = `${last.k0} ~ ${c.k}`; last.head = `${last.run}칸 그대로지만 깨진 자리 뒤라 캐시 밖`; continue; }
    list.push({ ...c, k0: c.k, run: 1 }); }
  const chip = (s) => `<span style="flex:0 0 auto;padding:0 7px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(${C[s]},.18);color:rgb(${C[s]})">${LABEL[s]}</span>`;
  const delta = (d) => (d ? `<span style="flex:0 0 auto;${MONO};color:${d > 0 ? GOOD : BAD}">${d > 0 ? "+" : ""}${d.toLocaleString()}자</span>` : "");
  const sameN = m.cells.filter((c) => c.state === "same").length;
  const table = `<div style="font-size:15px;font-weight:600;margin:2px 0 4px">직전 턴과 비교</div>`
    + `<div style="font-size:13px;${MUTE};margin-bottom:4px">앞 ${sameN}칸은 그대로(캐시) · 아래는 직전 요청과 다른 칸이에요</div>`
    + list.slice(0, 14).map((c) => `<div style="display:flex;gap:6px;align-items:center;padding:3px 0;border-top:1px solid rgba(157,153,193,.18);font-size:14px">${chip(c.state)}<span style="flex:0 0 auto;font-weight:700">${hardName(c.k)}</span>${delta(c.d)}<span style="flex:1 1 auto;min-width:0;${MUTE};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${hard(c.head)}</span><span style="flex:0 0 auto;${MUTE};font-size:13px">≈${n(c.tok)}</span></div>`).join("")
    + (list.length > 14 ? `<div style="font-size:13px;${MUTE};padding-top:3px">… ${list.length - 14}칸 더</div>` : "");
  return `<div x-dusk-break="1">${ruler}${lineBox}${list.length ? table : ""}</div>`;
}
