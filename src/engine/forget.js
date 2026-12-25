// 12-25 사용자 결정: 화면에서 직접 지우거나 고친 기억은 이미 보낸 글(이어붙이기 장부·자동 맞춤)에서도 바로 뺀다.
// 예전엔 앞 턴에 이어 붙인 블럭이 글자 그대로 남아, 장부를 새로 시작할 때까지 AI가 지운 기억을 계속 봤다.
// 장부를 통째로 비우지 않고 그 줄만 빼서, 그 줄 앞까지는 캐시가 이어진다. 같이 빠진 지금 기억은 다음 요청에서 '안 보낸 줄'이 되어 다시 실린다.
import { TAIL_MARK } from "./gemtail.js";
import { AF_MARK } from "./autofit.js";
const SKIP_TREE = new Set(["history", "tomb", "regrade", "undo", "cursor", "scope", "provenance"]), SKIP_KEY = /^(?:id|h|hash|src|rev|version|key|when|date|day|time|at|state|status|type|kind)$|(?:Id|At|Ref|_ms)$/, NAMED = /^(?:name|title|thing|what|text|act|goal|place|label|say|said|meant)$|alias/i;
// 폴더 안의 글을 줄마다 센다. 위키 이력·지운 목록처럼 지운 글을 일부러 남겨 두는 칸은 보지 않는다
export function linesIn(folder) {
  const out = new Map(), put = (v, k) => { for (const raw of v.split("\n")) { const l = raw.trim(); if (l.length < 2 || !/\p{L}/u.test(l) || (/^[\x21-\x7e]+$/.test(l) && !NAMED.test(k))) continue; out.set(l, (out.get(l) ?? 0) + 1); } };
  const walk = (v, k, d) => { if (typeof v === "string") { if (!SKIP_KEY.test(k)) put(v, k); } else if (v && typeof v === "object" && d < 14) for (const [x, y] of Object.entries(v)) if (!SKIP_TREE.has(x)) walk(y, Array.isArray(v) ? k : x, d + 1); };
  walk(folder, "", 0); return out;
}
/** 고치기 전보다 줄어든 글. before·after는 linesIn 결과 */
export const goneLines = (before, after) => [...before].filter(([l, n]) => (after.get(l) ?? 0) < n).map(([l]) => l);

const norm = (t) => String(t).toLowerCase().replace(/[\s*_`"'“”‘’.,…!?~()[\]<>:;·-]+/g, "");
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LONG = 40;   // 긴 글은 넣을 때 뒤가 잘리기도 해서 앞부분만 맞아도 같은 글로 본다
/** 지운 글이 이 줄에 들어 있나. {{user}} 자리는 이름으로 바뀌어 나갔으니 나머지 글이 차례로 있는지 본다. 짧은 말은 낱말로 떨어져 있을 때만 */
export function goneMatcher(texts) {
  const long = [], short = [];
  for (const t of texts ?? []) { const p = String(t).split(/\{\{[^{}]*\}\}/).map(norm).filter(Boolean), n = p.reduce((s, x) => s + x.length, 0); if (n >= 6) { if (p.length === 1 && n > LONG) p[0] = p[0].slice(0, LONG); long.push(p); } else if (n >= 2 && p.length === 1) short.push(esc(String(t).trim())); }
  const re = short.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${short.join("|")})(?=$|[^\\p{L}\\p{N}]|(?:이|가|은|는|을|를|의|와|과|도|에게|에|랑|이랑)(?![\\p{L}\\p{N}]))`, "u") : null;
  return (line) => { if (re?.test(line)) return true; const n = norm(line); return n.length >= 6 && long.some((p) => { let at = 0; for (const x of p) { const i = n.indexOf(x, at); if (i < 0) return false; at = i + x.length; } return true; }); };
}
const HEAD_ONLY = (t) => t.split("\n").every((l) => !l.trim() || /^\s*\[(?:Dusk|System · Dusk)[^\n]*\]\s*$/.test(l) || /^\(§\d · /.test(l.trim()));
/** 맞는 줄을 뺀 글. 안내 머리줄만 남으면 "" */
export function scrubText(text, hit) {
  const L = String(text).split("\n"), keep = L.filter((l) => /^\s*\[(?:Dusk|System · Dusk)/.test(l) || !hit(l)); if (keep.length === L.length) return text;
  const out = keep.join("\n"); return HEAD_ONLY(out) ? "" : out;
}
/** 이어붙이기 장부에서 뺀다. 뺀 블럭 수 */
export function scrubLedger(L, hit) {
  let n = 0; for (const [k, v] of L?.blocks ?? []) { const t = scrubText(v, hit); if (t !== v) { L.blocks.set(k, t); n++; } }
  if (n) L.base = null; return n;
}
const OWN = ["[Dusk", TAIL_MARK.trim(), AF_MARK];
/** 자동 맞춤이 그대로 다시 보내려고 들고 있는 지난 요청에서도 뺀다(대화와 봇·프리셋 글은 두고 Dusk가 넣은 칸만) */
export function scrubFit(S, hit) {
  if (!S?.prev) return 0; let n = 0;
  S.prev = S.prev.flatMap((m) => { if (m.memo || typeof m.content !== "string" || !OWN.some((h) => m.content.trimStart().startsWith(h))) return [m]; const t = scrubText(m.content, hit); if (t === m.content) return [m]; n++; return t ? [{ ...m, content: t }] : []; });
  return n;
}
