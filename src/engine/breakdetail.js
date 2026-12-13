// 12-14 캐시가 깨진 순간의 정보(사용자 결정: 모양·이름·깨진 자리의 글을 받는다. 따로 동의한 사람만). 순수 함수만 — 보낼지는 본체 data/hub.js가 동의를 보고 정한다
// shape = 글 없이 칸 모양, names = 모듈·플러그인·로어북 항목 이름, text = 깨진 자리 앞뒤 글(동의에서 따로 고른다)
import { hoisted } from "./reqdiff.js";
const est = (t) => { let n = 0; for (const c of String(t)) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return Math.round(n); };
const kind = (t) => (/^\s*\[(System · )?Dusk/.test(t) ? "dusk" : /RISUPOT_/.test(t) ? "wiki" : /^\s*<[^<>\n]{1,40}>\s*$/.test(t) ? "tag" : /^\s*</.test(t) ? "wrap" : "");
const CELLS = 14;
// 칸 하나 → "u1234m=dusk": 역할 첫 글자 · 어림 토큰 · m 리스의 말 표식 있음 · = 직전 요청에도 글자까지 같게 있음 · 종류
const cellOf = (c, old) => `${String(c.r || "?")[0]}${est(c.t)}${c.memo ? "m" : ""}${old?.has(c.t) ? "=" : ""}${kind(c.t)}`;
const row = (cells, old) => cells.slice(-CELLS).map((c) => cellOf(c, old));
// 이번 내 말에 다른 글이 붙었나: 앞·뒤에 붙은 글의 크기와 나뉘는 방식(blank 빈 줄 · line 줄바꿈 · inline 같은 줄)
export function gluedTo(cells, said) {
  const s = String(said ?? "").trim(); if (!s) return { found: "none" };
  const i = cells.findLastIndex((c) => c.t.includes(s)); if (i < 0) return { found: "none" };
  const t = cells[i].t, k = t.lastIndexOf(s), b = t.slice(0, k), a = t.slice(k + s.length), how = (x, end) => (!x.trim() ? "none" : (end ? /\n[ \t]*\n\s*$/ : /^\s*\n[ \t]*\n/).test(x) ? "blank" : (end ? /\n\s*$/ : /^\s*\n/).test(x) ? "line" : "inline");
  return { found: "yes", memo: cells[i].memo ? 1 : 0, fromEnd: cells.length - 1 - i, said: est(s), before: est(b), beforeBy: how(b, true), after: est(a), afterBy: how(a, false) };
}
export function shapeDetail(P, N) {
  if (!N) return null; const set = (c) => new Set((c ?? []).map((x) => x.t)), said = N.chat.findLast?.((m) => m.role === "user")?.data ?? "";
  const o = {}; for (const k of ["raw", "mid", "src", "out"]) { o[k] = row(N[k], set(P?.[k])); o[`${k}N`] = N[k].length; }
  if (P) { o.prevOut = row(P.out, set(N.out)); o.prevOutN = P.out.length; const ids = new Set(N.out.map((c) => c.memo).filter(Boolean)); o.lostMemo = P.out.filter((c) => c.memo && !ids.has(c.memo)).length; }   // 직전에 있던 말 표식 가운데 사라진 수
  return { ...o, glued: gluedTo(N.raw, said), gluedOut: gluedTo(N.out, said) };
}
const FROM = 400, TO = 1600;
// 갈라진 자리 앞뒤의 글. 칸이 바뀌는 곳은 ⟦…⟧로 적는다
function around(segs, k, at) {
  let out = ""; for (let i = k; i < segs.length && out.length < TO; i++) { out += `${i === k ? "" : "\n"}⟦${segs[i].k} · ${segs[i].t.length}자⟧\n`; out += (i === k ? segs[i].t.slice(at) : segs[i].t).slice(0, i === k ? TO : 500); }
  return out.slice(0, TO + 200);
}
export function textDetail(a, b, hoist = false) {
  const A = ((hoist && hoisted(a)) || a)?.segs, B = ((hoist && hoisted(b)) || b)?.segs; if (!A || !B) return null;
  let k = 0; while (k < A.length && k < B.length && A[k].k === B[k].k && A[k].t === B[k].t) k++; if (k >= A.length && k >= B.length) return null;
  let at = 0; if (A[k] && B[k]) while (at < A[k].t.length && at < B[k].t.length && A[k].t[at] === B[k].t[at]) at++;
  const same = at ? (B[k] ?? A[k]).t.slice(Math.max(0, at - FROM), at) : String(B[k - 1]?.t ?? "").slice(-FROM);
  return { same, was: around(A, k, at), now: around(B, k, at) };
}
// 켜 둔 모듈·플러그인 이름. 플러그인은 이름과 버전만 꺼낸다(설정값·코드에는 키가 있을 수 있다)
export function namesDetail({ N, plugins, cause }) {
  const s = (v) => String(v ?? "").slice(0, 60), mods = [...new Set((N?.mods ?? []).map(s).filter(Boolean))].slice(0, 40);
  const pl = (Array.isArray(plugins) ? plugins : []).filter((p) => p && p.enabled !== false).map((p) => `${s(p.displayName || p.name)}${p.versionOfPlugin ? ` ${s(p.versionOfPlugin).slice(0, 16)}` : ""}`).slice(0, 40);
  return { mods, plugins: pl, ...(cause?.name ? { item: s(cause.name) } : {}) };
}
