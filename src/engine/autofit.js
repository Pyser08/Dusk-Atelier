// 12-15 자동 맞춤(시험, 설정 inject.autoFit · 기본 꺼짐) — 사용자 결정: 외부 모델 없이, 지금 규칙(로어북 칸·고정 글·바뀌는 큰 글·Dusk 블럭)이
// 못 잡는 깨짐에도 대처한다. 다른 캐시 맞춤을 다 거친 마지막 단계.
//  · 직전에 보낸 요청의 '지난 내 말'까지는 글자 그대로 다시 보낸다(앞부분 고정). 그 안에서 이번에 달라진 글은 고정된 쪽을 그대로 두고,
//    새 글만 이번 내 말 바로 앞의 '바뀐 글' 칸에 모아 보낸다(앞의 것을 대신함 · 새로 생김 · 이제 적용 안 됨 — 사용자 결정: 모두 허용)
//  · 달라진 글을 어디까지 묶을지: 칸 안을 문단으로 나누되, 태그(<x>…</x>)와 제목(#) 아래 문단은 한 덩어리로 — 맥락이 잘리지 않게
//  · 이미 보낸 바뀐 글은 다시 보내지 않는다(고정된 앞부분과 계속 다르게 보여도). 자리만 옮긴 글은 이미 앞에 있으니 보내지 않는다
//  · 새로 시작: 앞 요청이 없거나 캐시가 식었을 때(공짜), 대화 말을 고치거나 지웠을 때(옛 말을 남기면 안 됨), 쌓인 바뀐 글이 한도를 넘거나
//    한 번에 너무 많이 바뀌었을 때(그만큼 쌓아 보내느니 한 번 새로 시작하는 게 싸다)
// 순수 함수: 상태 S는 이 기기 메모리에만(새로고침하면 첫 턴은 그대로 보내고 다음부터 다시 맞춘다).
import { PK } from "./unpack.js";
import { dropOrphans, liveIn, moved, orphaned, readRule, settleRules } from "./liverules.js";
import { PART_MIN, codeOf, hadPart, kin as alikeText, newestIs, partFrom, segsOf, withoutParts } from "./partdiff.js";
import { backLines } from "./appendledger.js";
export const AF_MARK = "[Dusk · prompt updates";
const HEAD = `${AF_MARK} — earlier text above was kept unchanged so the prompt stays cached. Entries here REPLACE the matching earlier text; entries under "No longer applies" must be ignored from now on. Not the user's words.]`;
export const AF_MIN_CHARS = 30000, AF_SHARE = 0.25, AF_BURST = 0.5, AF_BURST_WHOLE = 0.7;   // WHOLE: 직전 요청 전체가 이어져야 하는 모델은 새로 시작하면 그 턴이 통째로 0이라 조금 더 버틴다
const strOf = (m) => (typeof m?.content === "string" ? m.content : null);
const isChat = (m) => typeof m?.memo === "string" && m.memo !== "" && (m.role === "user" || m.role === "assistant" || m.role === "model");
const isOwn = (m) => typeof m?.content === "string" && m.content.startsWith(AF_MARK);
const duskUnit = (u) => /^\s*\[(?:Dusk|System · Dusk)/.test(u);   // 사라진 Dusk 칸은 '이제 적용 안 됨'으로 알리지 않는다(지난 턴 기억 칸은 장부가 맡고, 새 기억은 뒤에 따로 온다)
// 이미 보낸 글인지 견줄 때는 system·user를 가리지 않는다(12-25): 연결을 아직 모를 때 system 칸을 user로 보내면, 다음 턴에 다른 글로 보여 같은 지침을 턴마다 또 붙였다. 나가는 역할은 그대로다
const keyCell = (m) => `${m?.role === "system" ? "user" : m?.role}\u0001${strOf(m)}`, keyFix = (k) => (typeof k === "string" ? k.replace(/^system\u0001/, "user\u0001") : k);
const head = (t, n = 70) => { const l = String(t).split("\n").map((x) => x.trim()).find((x) => x.length >= 4) ?? String(t).trim(); return l.length > n ? l.slice(0, n) + "…" : l; };
// 12-18 알림에 쓰는 첫머리: 태그만 있는 줄(<lore> 등)은 건너뛰고 그 태그를 앞에 붙인다 — 예전엔 “<lore>”만 적혀 어느 글인지 몰랐다
const label = (t, n = 70) => { const ls = String(t).split("\n").map((x) => x.trim()).filter(Boolean), tags = [];
  for (const l of ls) { if (/^<[A-Za-z][^<>]{0,60}>$/.test(l)) { tags.push(l); continue; } if (l.length < 4) continue; return head(tags.join(" ") + (tags.length ? " " : "") + l, n); }
  return head(t, n); };
// 봉인 문턱: 직전 요청에서 이만큼(토큰 어림)까지는 끝이 달라져도 캐시가 이어진다. 봐주는 양은 약 2,050이지만 어림 오차를 뺀다
export const SEAL_TOK = 1500, CUT_TOK = 2600;   // CUT_TOK: 어림이 틀려도 확실히 깨지는 양
const ONCE_MIN = 400;   // 장부의 고정 지침 기준(appendledger STATIC_MIN)과 같다. 더 짧은 글은 제자리에 매 턴 둔다
const cellTok = (t) => { let n = 0; for (const c of String(t)) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };
const tok = (l) => l.reduce((n, m) => n + cellTok(strOf(m) ?? "") + 4, 0);
const sameTalk = (a, b) => a.role === b.role && strOf(a) === strOf(b);
const isDusk = (m) => /^\s*\[(?:Dusk|System · Dusk)/.test(strOf(m) ?? "");
// 고정한 끝(pe) 뒤에 있던 직전 요청의 글 중, 이번 요청과 이어지지 않는 양
function restOf(P, pe, list, ce, keep = []) {
  const A = P.slice(pe), B = keep.length ? [...keep, ...list.slice(keep.length + ce)] : list.slice(ce); let i = 0;
  while (i < A.length && i < B.length && keyCell(A[i]) === keyCell(B[i])) i++;
  if (i >= A.length) return 0;
  const a = strOf(A[i]), b = i < B.length && A[i].role === B[i].role ? strOf(B[i]) : ""; let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++;
  return cellTok(a.slice(k)) + tok(A.slice(i + 1));
}
const talkOf = (l) => { const out = []; for (const m of l) { if (!isChat(m)) continue; const p = out.at(-1); if (p && p.memo === m.memo && p.role === m.role) { p.last = m; p.content += m.content; p.raw = m.raw; } else out.push({ role: m.role, memo: m.memo, content: strOf(m), raw: m.raw, cell: m, last: m }); } return out; };
function grownText(p, c, talk) {
  const a = p.content, b = c.content; if (p.role !== c.role || !a) return "";
  if (p.role !== "user" && b.startsWith(a)) return b.slice(a.length);
  const add = p.memo === c.memo && p.raw != null ? talk?.added?.(p.memo, p.raw) ?? "" : ""; if (!add.trim()) return "";   // 내 말은 뒤에 덧붙여도 고친 것으로 본다(talk.added가 가린다)
  const key = add.trim().slice(0, 40), at = b.lastIndexOf(key); return at > 0 ? b.slice(at) : add.trim();
}
const noNum = (t) => t.replace(/\d+/g, "#");
const imgs = (m) => Array.isArray(m?.multimodals) && m.multimodals.length > 0;
const clone = (l) => l.map((m) => ({ ...m }));

export function createAutoFit() { return { prev: null, sent: new Set(), chars: 0, turn: 0, carry: new Set() }; }
// 12-15 지난 내 말 뒤 칸(감싼 모듈 지침 등): 이번에 바뀌었고 크기가 중간(Gemini 4가 봐주는 끝 약 2천 토큰을 넘고, 매 턴 다시 보내도 될 만큼)이면
// 지난번 것을 그 자리(지난 내 말 바로 뒤)에 그대로 둔다(허브 #343). 감싸개 태그 칸이 있거나 이미 이번 요청에 그대로 있으면 하지 않는다. 큰 고정 칸은 다른 맞춤(앞으로 옮기기)이 맡는다
export const AF_POST_MIN = 4000, AF_POST_MAX = 40000;
function keepPostOf(P, pu, list, cu) {
  const post = P.slice(pu + 1).filter((m) => !isOwn(m)), len = post.reduce((n, m) => n + strOf(m).length, 0);
  if (!post.length || len < AF_POST_MIN || len > AF_POST_MAX) return [];
  if (post.some((m) => /^\s*<\/?[A-Za-z][^>]{0,60}>\s*$/.test(strOf(m)) )) return [];   // 감싸개(<Past conversations> 같은 태그만 있는 칸)
  const rest = list.slice(cu + 1), r = rest.findIndex(isChat); if (r < 0) return [];   // 다시 생성 — 답이 없다
  const now = new Set(rest.map(keyCell)); if (post.every((m) => now.has(keyCell(m)))) return [];   // 이미 그대로 다시 들어 있음(장부)
  const curPost = rest.slice(rest.findLastIndex((m) => isChat(m) && m.role === "user") + 1);
  if (post.length === curPost.length && post.every((m, i) => keyCell(m) === keyCell(curPost[i]))) return [];   // 바뀌지 않은 뒤 칸 — 다른 맞춤에 맡긴다
  return post;
}
// 새로고침 대비(시뮬: 새로고침 턴에 고정한 앞부분을 잃어 한 번 더 깨졌다). 12-25: 예전엔 원래 요청과 다르게 보낼 때만 저장해, 새로고침한 턴에 로어북·지침이 같이 바뀌면 앞부터 깨졌다 → 늘 저장한다.
// 대화 말은 채팅에 그대로 있으니 글 대신 자리(id)와 지문만 적는다(저장 크기를 줄인다). textOf(id): 채팅에 있는 그 말의 글
export const printOf = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${t.length}:${h >>> 0}`; };
export const autoFitToJSON = (S, textOf = null) => (S?.prev ? { v: 1, prev: S.prev.map((m) => { const memo = { ...(m.memo ? { memo: m.memo } : {}), ...(m.img || imgs(m) ? { img: 1 } : {}), ...(m[PK] ? { [PK]: m[PK] } : {}) }, raw = isChat(m) && m.content.length > 80 ? textOf?.(m.memo) : null;
  if (typeof raw === "string") { if (raw === m.content) return { role: m.role, ref: printOf(m.content), ...memo }; if (raw.trim() === m.content) return { role: m.role, ref: printOf(m.content), trim: 1, ...memo }; }
  const h = isChat(m) ? textOf?.(m.memo) : null, at = typeof h === "string" && !m.ref && h.trim().length > 80 ? m.content.indexOf(h.trim()) : -1; if (at >= 0) return { role: m.role, ref: printOf(h), wrap: [m.content.slice(0, at), m.content.slice(at + h.trim().length)], ...memo };
  if (typeof h === "string" && !m.ref) return { role: m.role, content: m.content, h: printOf(h), ...memo };   // 정규식이 바꿔 보낸 말: 채팅 원문의 지문을 함께(그사이 고쳤는지 본다)
  return m.ref ? { role: m.role, ref: m.ref, ...(m.trim ? { trim: 1 } : {}), ...(m.wrap ? { wrap: m.wrap } : {}), ...memo } : { role: m.role, content: m.content, ...(m.h ? { h: m.h } : {}), ...memo }; }), div: S.diverged ? 1 : 0, sent: [...S.sent], chars: S.chars, age: S.age ?? 0, carry: [...(S.carry ?? [])], gone: [...(S.gone ?? [])], rules: [...(S.rules ?? [])], repl: [...(S.repl ?? new Map())] } : null);
// 알린 글 목록(sent·gone·repl·carry)은 대부분 보낸 칸 안에 그대로 있다 → 글 대신 [앞표시, 칸, 자리, 길이]로 적는다. 예전엔 같은 글을 서너 벌 저장해, 로어북이 자주 바뀌는 채팅은 저장 한도를 넘어 새로고침마다 통째로 깨졌다
const LIST_KEYS = ["sent", "carry", "gone", "rules"];
export function packSaved(j) {
  if (j?.v !== 1) return j; const cells = j.prev.map((m) => (typeof m.content === "string" ? m.content : ""));
  const enc = (t) => { if (typeof t !== "string" || t.length < 60) return t; const cutAt = /^[a-z]:/.test(t) ? 2 : t.indexOf("\u0001") + 1, body = t.slice(cutAt); for (let i = cells.length - 1; i >= 0; i--) { const at = cells[i].length >= body.length ? cells[i].indexOf(body) : -1; if (at >= 0) return [t.slice(0, cutAt), i, at, body.length]; } return t; };
  return { ...j, ...Object.fromEntries(LIST_KEYS.map((k) => [k, (j[k] ?? []).map(enc)])), repl: (j.repl ?? []).map((x) => x.map(enc)) };
}
function unpackSaved(j) {
  const dec = (t) => { if (!Array.isArray(t) || t.length !== 4) return t; const c = j.prev[t[1]]?.content; return typeof c === "string" && typeof t[0] === "string" && c.length >= t[2] + t[3] ? t[0] + c.slice(t[2], t[2] + t[3]) : null; }, l = (x) => (Array.isArray(x) ? x : []);
  return { ...j, ...Object.fromEntries(LIST_KEYS.map((k) => [k, l(j[k]).map(dec)])), repl: l(j.repl).map((x) => l(x).map(dec)) };
}
export function autoFitFromJSON(j, textOf = null) {
  if (j?.v !== 1 || !Array.isArray(j.prev)) return null; j = unpackSaved(j);
  const prev = j.prev.map((m) => (typeof m?.ref === "string" ? { role: m.role, content: "", ref: m.ref, ...(m.trim ? { trim: 1 } : {}), ...(Array.isArray(m.wrap) && m.wrap.length === 2 && m.wrap.every((x) => typeof x === "string") ? { wrap: m.wrap } : {}), ...(m.memo ? { memo: m.memo } : {}), ...(m.img ? { img: 1 } : {}), ...(m[PK] ? { [PK]: m[PK] } : {}) } : m));
  if (prev.some((m) => typeof m?.content !== "string" || typeof m?.role !== "string")) return null;
  const set = (l) => new Set(Array.isArray(l) ? l.filter((x) => typeof x === "string") : []);
  return fillRefs({ prev: prev.map((m) => ({ ...m })), sent: set(j.sent), chars: Number(j.chars) || 0, age: Number(j.age) || 0, turn: 0, diverged: j.div !== 0, carry: set((Array.isArray(j.carry) ? j.carry : []).map(keyFix)), gone: set(j.gone), rules: [...set(j.rules)], repl: new Map(Array.isArray(j.repl) ? j.repl.filter((x) => Array.isArray(x) && x.length === 2 && x.every((y) => typeof y === "string")) : []) }, textOf);
}
// 자리만 적어 둔 대화 말에 채팅의 글을 채운다. 채팅에서 못 찾거나 그사이 고친 말은 빈 글로 둔다 → 그 말부터 뒤는 '고친 말'로 보아 버리고, 앞은 지킨다
export function fillRefs(S, textOf) {
  // 이어쓰기로 뒤에 더 붙은 말은 고친 게 아니다: 보낸 만큼은 그대로 있다(지문의 앞 숫자가 그때 길이)
  const same = (t, h) => typeof t === "string" && (printOf(t) === h || (t.length > parseInt(h, 10) && printOf(t.slice(0, parseInt(h, 10))) === h));
  if (S?.prev && textOf) S.prev = S.prev.map((m) => { const bot = m.role !== "user" || m[PK], raw = m.h || m.ref ? textOf(m.memo) : null, ok = (h) => (bot ? same(raw, h) : raw != null && printOf(raw) === h);
    if (m.h) { const { h, ...o } = m; return ok(h) ? { ...o, raw: h } : { ...o, content: "" }; }
    if (!m.ref) return m; const { ref, trim, wrap, ...o } = m;
    if (wrap) return ok(ref) ? { ...o, content: wrap[0] + raw.slice(0, parseInt(ref, 10)).trim() + wrap[1], raw: ref } : { ...o, content: "" };
    if (trim) { const t = typeof raw === "string" ? raw.trim() : null; return t != null && printOf(t) === ref ? { ...o, content: t, raw: printOf(raw) } : { ...o, content: "" }; }
    return ok(ref) ? { ...o, content: raw.slice(0, parseInt(ref, 10)), raw: ref } : { ...o, content: "" }; });
  return S;
}
// 다음 턴에 견줄 '직전 요청'은 마지막에 실제로 나간 글이어야 한다. 이 단계 뒤에 빼거나(두 번 든 블럭) 더하거나(끝 글 다시 붙이기) 역할을 바꾼 것을 맞춘다. 바뀌었으면 true
// 12-25: 예전엔 뺀 것만 맞춰서, 끝 글을 다시 붙인 채팅은 매 턴 그만큼(2천~수천 토큰) 어긋났다
export function syncSent(S, sent) {
  if (!S?.prev || !Array.isArray(sent) || !sent.length || sent.some((m) => typeof m?.content !== "string")) return false;
  const runs = []; for (const m of S.prev) { const p = m[PK], l = runs.at(-1); if (p && p.id !== -1 && l?.id === p.id) { l.cells.push(m); l.text += p.pre + m.content; } else runs.push({ id: p && p.id !== -1 ? p.id : null, cells: [m], text: (p?.pre ?? "") + m.content }); }   // 합쳐 나간 조각은 합친 글로 견준다
  // '시스템으로 채팅 보내기' 프리셋: 처리하는 동안만 원래 말로 보고 보낼 때 system·"user: 글"로 되돌린다(rolecells.dropSystem) → 같은 말이다. 다음 턴 요청도 원래 말로 바꿔 보므로 원래 말 모양으로 둔다
  const isIt = (r, c) => r.text === c.content || (c.role === "system" && !c.memo && r.cells.length === 1 && isChat(r.cells[0]) && (c.content === `user: ${r.text}` || c.content === `assistant: ${r.text}`));
  const out = []; let i = 0, hit = 0; for (const c of sent) { let j = i; while (j < runs.length && !isIt(runs[j], c)) j++;
    if (j < runs.length) { hit++; i = j + 1; const r = runs[j]; out.push(...(r.cells.length === 1 && !isChat(r.cells[0]) && r.cells[0].role !== c.role ? [{ ...r.cells[0], role: c.role }] : r.cells)); } else out.push({ role: c.role, content: c.content, ...(c.memo ? { memo: c.memo } : {}), ...(imgs(c) ? { multimodals: c.multimodals } : {}) }); }
  if (hit * 2 < sent.length) return false;   // 다른 요청이다
  const same = out.length === S.prev.length && out.every((m, k) => m === S.prev[k]); S.prev = out; return !same;
}

const NOTE_START = /^\s*(?:\(§\d · |\[(?:Dusk|System · Dusk)\b)/;
// 큰 덩어리에서 새 줄만 추린다(12-26). 이미 보낸 줄은 앞에 그대로 있으니 새 줄과 그 줄이 어디 것인지 알 제목만. 절반 넘게 새 글이면 null(통째로 보낸다)
const LEAN_MIN = 1200, LEAN_SHARE = 0.5, LEAN_TITLE = /^\s*(\[|\(§|#{1,6}\s|\*\*|<)|[:：]\s*$/;
const LEAN_HEAD = "### Dusk notes: new or changed lines";
function leanUnit(u, has, any = false) {   // any: 크기를 가리지 않고 추린다(새 줄이 없으면 빈 글)
  if (!any && u.length < LEAN_MIN) return null;
  const L = u.split("\n"), miss = L.map((l) => !!l.trim() && !has(l.trim())), n = L.reduce((x, l, i) => x + (miss[i] ? l.length : 0), 0); if (!any && n > u.length * LEAN_SHARE) return null;
  const out = [], put = new Set(); let ctx = -1;
  L.forEach((l, i) => { if (l.trim() && (LEAN_TITLE.test(l) || !L[i - 1]?.trim())) ctx = i; if (!miss[i]) return; if (ctx >= 0 && ctx < i && !put.has(ctx)) { put.add(ctx); out.push(L[ctx].length > 160 ? L[ctx].slice(0, 160) + "…" : L[ctx]); } put.add(i); out.push(l); });
  return out.join("\n");
}

// 칸 글 → 덩어리: 빈 줄 문단, 단 열린 태그가 닫힐 때까지와 제목 아래 다음 제목 전까지는 한 덩어리
export function unitsOf(text) {
  const paras = String(text ?? "").split(/\n[ \t]*\n/), out = [], TAGS = /<\/?([A-Za-z][\w:.-]{0,40})(?:\s[^<>]*)?>/g;
  let cur = null, open = [];
  // 12-26 허브 기록: 끝내 닫히지 않는 태그(<br>·<START> 같은 것)가 하나만 있어도 그 뒤 전부가 한 덩어리가 됐다 → 다시 뽑을 때 한 줄만 달라져도 기억 글 3~4만 토큰이 통째로 또 붙거나 새로 시작했다. 뒤에 닫는 태그가 남아 있을 때만 연 것으로 본다
  const closes = new Map(); for (const p of paras) for (const m of p.matchAll(TAGS)) if (m[0].startsWith("</")) { const t = m[1].toLowerCase(); closes.set(t, (closes.get(t) ?? 0) + 1); }
  const opens = (p) => { for (const m of p.matchAll(TAGS)) { const tag = m[1].toLowerCase(), left = closes.get(tag) ?? 0; if (m[0].startsWith("</")) { closes.set(tag, left - 1); const i = open.lastIndexOf(tag); if (i >= 0) open.splice(i); } else if (!m[0].endsWith("/>") && left > open.filter((x) => x === tag).length) open.push(tag); } };
  for (const p of paras) {
    if (!p.trim()) { if (cur != null) cur += "\n\n" + p; continue; }
    const startHeader = /^\s{0,3}#{1,6}\s/.test(p) && !open.length, startNote = NOTE_START.test(p); if (startNote) open = [];   // Dusk 글의 새 갈래(§1 위키 · §3 기록 · 기억)는 늘 새 덩어리 — 앞 갈래의 '# 제목'이 뒤 갈래까지 삼켰다
    if (cur == null || startNote || (!open.length && (startHeader || !/^\s{0,3}#{1,6}\s/.test(cur.split("\n")[0])))) { if (cur != null) out.push(cur); cur = p; }
    else cur += "\n\n" + p;
    opens(p);
  }
  if (cur != null) out.push(cur);
  return out.map((u) => u.replace(/\s+$/, "")).filter((u) => u.trim()).flatMap(unwrap);
}
// 12-27 신고 #366: 로어북 전체를 태그 하나(<World Info>…</World Info>)로 감싸면 통째로 한 덩어리라, 인물 하나만 바뀌어도 전체가 '바뀐 글'이었다
// → 안의 글이 저마다 제목을 단 항목들이면 항목으로 나눈다(제목이 없으면 맥락이 잘리므로 그대로)
const WRAPPED = /^\s*(<([A-Za-z][\w:.-]{0,40})(?:\s[^<>]*)?>)[ \t]*\n([\s\S]*)\n[ \t]*(<\/\2(?:\s[^<>]*)?>)$/;
function unwrap(u) {
  const m = u.match(WRAPPED); if (!m) return [u]; const inner = unitsOf(m[3]);
  return inner.length >= 3 && inner.filter((x) => /^\s{0,3}(#{1,6}\s|\[[^\]\n]+\]|\*\*|<[A-Za-z])/.test(x)).length >= inner.length * 0.8 ? [m[1], ...inner, m[4]] : [u];
}

// 두 칸 목록의 같은 칸 짝(최장 공통 부분열, 칸이 많으면 앞뒤 같은 부분만 맞추고 가운데는 짝 없음)
function align(A, B) {
  let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++;
  let e = 0; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const a = A.slice(s, A.length - e), b = B.slice(s, B.length - e), pairs = [];
  if (a.length * b.length <= 250000) {
    const L = Array.from({ length: a.length + 1 }, () => new Int32Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { pairs.push([s + i, s + j]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  }
  const all = []; for (let k = 0; k < s; k++) all.push([k, k]); all.push(...pairs); for (let k = 0; k < e; k++) all.push([A.length - e + k, B.length - e + k]);
  return all;
}

// list: 이번에 보낼 요청(다른 캐시 맞춤을 다 거친 것). 반환 { messages, info: { did, why, added, replaced, removed, chars } }
// raw: Dusk가 손대기 전의 이번 요청. 켜진 지침인지는 이것으로만 정한다(신고 #351)
export function autoFit(S, list, o = {}) { fillImages(S, list); const P0 = S.prev, live = liveIn(o.raw, unitsOf), r = settle(S, P0, autoFit0(S, list, { ...o, live }), live, o.skip, P0 && Array.isArray(list) ? new Set(list.filter((m) => strOf(m) != null && !isChat(m) && !isOwn(m) && !isDusk(m)).flatMap((m) => unitsOf(strOf(m)))) : null);
  if (S.prev && o.talk) for (const m of S.prev) if (isChat(m)) { const now = o.talk.print(m.memo); if (now != null && (m.raw == null || list.some((c) => c.memo === m.memo && c.content === m.content))) m.raw = now; }   // 이 말을 보낼 때의 채팅 원문 지문
  if (globalThis.process?.env?.AF_DEBUG && P0) { const A = P0.map(keyCell), B = r.messages.map(keyCell); let k = 0; while (k < A.length && k < B.length && A[k] === B[k]) k++; if (k < A.length) console.log(`[AF] ${r.info.why} 갈라짐 칸 ${k}/${A.length}: 이전 ${JSON.stringify(String(A[k]).slice(0, 70))} | 지금 ${JSON.stringify(String(B[k] ?? "").slice(0, 70))}`); }   // 시뮬 진단(AF_DEBUG=1)
  return r; }
// 다 만든 요청에서 모델이 아는 '켜진 지침'이 실제와 다르면 한 칸으로 바로잡는다. 직전 요청과 같은 앞부분은 건드리지 않는다
function settle(S, P0, r, live, skip, want) {
  const gone = live && S.prev && orphaned(r.messages, P0, AF_MARK, unitsOf); if (gone) { const fix = (l) => l.flatMap((m, i) => (!gone.has(i) ? [m] : gone.get(i) ? [{ ...m, content: gone.get(i) }] : [])); S.prev = fix(S.prev); r = { ...r, messages: fix(r.messages) }; }
  if (live) S.rules = S.prev ? moved(r.messages, live, S.rules, unitsOf) : [];   // 자르기 등으로 빠진 글은 목록에서도 빠진다
  const x = S.prev && settleRules(r.messages, live, { unitsOf, label, mark: AF_MARK, title: HEAD, known: S.rules, skip, want }); if (!x) return r;
  let k = 0; while (P0 && k < P0.length && k < r.messages.length && keyCell(P0[k]) === keyCell(r.messages[k])) k++;
  const lu = r.messages.findLastIndex((m) => isChat(m) && m.role === "user"); let at = lu >= k ? lu : r.messages.length; if (at === r.messages.length && at > k && at && r.messages[at - 1].role === "assistant" && !isChat(r.messages[at - 1])) at--;   // 프리필은 끝에
  const add = (l) => [...l.slice(0, at), { ...x.cell }, ...l.slice(at)]; S.prev = add(S.prev); S.chars += x.cell.content.length; S.diverged = true;
  return { messages: add(r.messages), info: { ...r.info, did: true, fixed: x.off + x.on } };
}
// 보낸 글을 앞에서부터 읽은 모델에게 이 덩어리가 '꺼진 것'으로 보이나(마지막 소식이 꺼짐·대신함인가)
function offIn(cells, u) {
  return cells.some(isOwn) && readRule(cells, u, { mark: AF_MARK, label }).on === false;
}
// 기록에만 쓰는 표시(원문 지문·자리 표시 등)를 보낼 칸에서 뗀다 — 남으면 모르는 속성이라며 요청을 거절하는 곳이 있다. 기록(S.prev)의 칸은 건드리지 않고 새 칸으로 만든다
const MARKS = ["raw", "img", "ref", "trim", "wrap", "h"];
export const bareCells = (list) => (Array.isArray(list) && list.some((m) => m && MARKS.some((k) => k in m)) ? list.map((m) => { if (!m || !MARKS.some((k) => k in m)) return m; const o = { ...m }; for (const k of MARKS) delete o[k]; return o; }) : list);
// 저장했다 읽어 온 기록에는 그림이 없다 → 이번 요청의 같은 말에서 가져온다
function fillImages(S, list) { if (!Array.isArray(list) || !S?.prev?.some((m) => m.img && !imgs(m))) return; S.prev = S.prev.map((m) => { if (!m.img || imgs(m)) return m; const c = list.find((x) => imgs(x) && (m.memo ? x.memo === m.memo : x.content === m.content)), { img, ...o } = m; return c ? { ...o, multimodals: c.multimodals } : { ...o, content: isChat(m) ? "" : o.content }; }); }
// 이번 요청에서 마지막 내 말 앞뒤에 다시 들어온 큰 묶음 가운데, 절반 넘게 이미 보낸 글인 칸들 → Map(칸 → { body 견줄 칸, rest 제자리에 남길 감싸개 태그 줄 })
// once를 끈 채팅(고정 지침을 앞으로 옮기지 않음)과 내 말 뒤(직전 요청이 통째로 이어져야 하는 모델만 — 옛 묶음이 앞에 얼어 남는다)는 아주 큰 묶음만. 작은 칸은 여럿이 모여 클 때만
const AGAIN_BIG = 4000, AGAIN_SHARE = 0.5, AGAIN_SMALL = 100;
const TAG_ROW = /^\s*<(\/?)([A-Za-z][\w:.-]{0,40})(?:\s[^<>]*)?>\s*$/, closedRows = (L) => { const open = []; for (const l of L) { const m = l.match(TAG_ROW); if (!m || /^(br|hr|start|user|char|bot)$/i.test(m[2])) continue; if (!m[1]) open.push(m[2].toLowerCase()); else if (open.pop() !== m[2].toLowerCase()) return false; } return !open.length; };
function bodyOf(m) {   // 한쪽만 열리거나 닫힌 감싸개 태그가 앞뒤 끝에 있으면 그 줄은 제자리에 남긴다
  const L = strOf(m).split("\n"); if (closedRows(L)) return { body: m, rest: "" }; let a = 0, b = L.length; while (a < b && (!L[a].trim() || TAG_ROW.test(L[a]))) a++; while (b > a && (!L[b - 1].trim() || TAG_ROW.test(L[b - 1]))) b--;
  const mid = L.slice(a, b); return mid.length && closedRows(mid) ? { body: { ...m, content: mid.join("\n") }, rest: [...L.slice(0, a), ...L.slice(b)].filter((l) => l.trim()).join("\n") } : null;
}
function again(tail, frozen, S, once, post) {
  const lu = tail.findLastIndex((m) => isChat(m) && m.role === "user"), from = tail.findIndex(isChat), out = new Map(); if (lu < 0) return out; let segs = null, had = null; const was = new Set([...(S.repl?.values() ?? [])]);
  const can = (m, i) => i >= from && i !== lu && (i < lu || post) && !isChat(m) && !isOwn(m) && !isDusk(m) && !imgs(m) && !m.cachePoint && !/^\s*<!-- RISUPOT_/.test(strOf(m)), sum = tail.reduce((n, m, i) => n + (i < lu && can(m, i) ? strOf(m).length : 0), 0);
  tail.forEach((m, i) => { if (!can(m, i) || strOf(m).length < (i > lu ? AGAIN_BIG : sum >= AGAIN_BIG ? AGAIN_SMALL : once ? ONCE_MIN : AGAIN_BIG)) return;
    had ??= new Set(frozen.filter((x) => !isChat(x) && !isOwn(x)).map(keyCell)); if (once && i < lu && strOf(m).length >= ONCE_MIN && had.has(keyCell(m)) && !unitsOf(strOf(m)).some((u) => S.gone?.has(u) || was.has(u))) return;   // 글자까지 같은 칸은 onceOnly가 뺀다
    const x = bodyOf(m); if (!x) return; segs ??= new Set(frozen.filter((c) => !isChat(c)).flatMap((c) => segsOf(strOf(c)))); let n = 0, hit = 0; for (const t of segsOf(strOf(x.body))) { n += t.length; if (segs.has(t)) hit += t.length; } if (n && hit / n >= AGAIN_SHARE) out.set(m, x); });
  return out;
}
// 제목 없는 짧은 덩어리("위치: 낙양")는 그것만 보내면 누구 것인지 모른다 → 바로 앞 덩어리를 함께 적는다
function spotOf(cells) { const at = new Map(); for (const m of cells) { const U = unitsOf(strOf(m)); U.forEach((u, i) => { if (i && u.length < PART_MIN && !/^\s*(#|\[|<|\*\*)/.test(u)) at.set(u, U[i - 1]); }); } return (u) => (at.has(u) ? ` · right after “${label(at.get(u))}”` : ""); }
function autoFit0(S, list, { cold = false, maxChars = null, capOf = null, whole = false, talk = null, sysMaybe = false, once = false, live = null } = {}) {
  S.carry ??= new Set(); S.sent ??= new Set();
  const pass = (why) => { S.prev = Array.isArray(list) ? clone(list) : null; S.sent = new Set(); S.chars = 0; S.diverged = false; S.carry = new Set(); S.gone = new Set(); S.repl = new Map(); S.age = 0; return { messages: list, info: { did: false, why } }; };
  if (!Array.isArray(list) || list.some((m) => strOf(m) == null)) { S.prev = null; S.sent = new Set(); S.chars = 0; S.diverged = false; S.carry = new Set(); S.gone = new Set(); S.repl = new Map(); return { messages: list, info: { did: false, why: "media" } }; }
  if (!S.prev) return pass("first");
  if (cold) return pass("cold");
  const P = S.prev, total = list.reduce((n, m) => n + strOf(m).length, 0); S.age = (S.age ?? 0) + 1;
  // 12-23 학습기(engine/cachelearn.js): 더 쌓는 게 싼지 이 채팅에서 잰 값으로 본다. 서버가 캐시를 자주 못 쓰는 채팅은 옛 한도(요청의 25%)보다 일찍 비우는 게 싸다
  const capFor = (n) => (maxChars != null || !capOf || n <= AF_MIN_CHARS ? maxChars ?? Math.max(AF_MIN_CHARS, Math.round(total * AF_SHARE)) : Math.max(AF_MIN_CHARS, Number(capOf({ base: total, grown: n, turns: S.age, min: AF_MIN_CHARS })) || 0));
  // 대화 말을 앞에서부터 맞춰 본다(칸 표식은 기기에 따라 바뀌기도 해서 역할과 글로 본다)
  // 이어쓰기로 나눠 보낸 답변(같은 말의 칸 여러 개)은 한 말로 본다: cell 첫 칸 · last 끝 칸 · content 합친 글 · raw 마지막에 보낼 때의 원문
  const chatP = talkOf(P), chatC = talkOf(list); if (!chatP.length || !chatC.length) return pass("nochat");
  // 12-25 무작위 상황 시험: 정규식·모듈이 지난 말의 겉모양(번호·감싸기·상태창·줄임)을 바꾸거나 몇 개를 빼면 그 자리부터 통째로 깨졌다.
  //   → 채팅 원문이 그대로면 고친 게 아니다: 이미 보낸 모양을 그대로 둔다. 요청에서만 빠진 말도 채팅에 살아 있으면 그대로 둔다. 원문을 고쳤거나 지웠거나 숨겼으면 예전대로 그 말부터 뒤를 버린다
  const nowIds = new Set(chatC.map((m) => m.memo)), kin = (p, c) => !!talk && !!strOf(p) && p.role === c.role && p.memo === c.memo && p.raw != null && p.raw === talk.print(p.memo), alive = (p) => !!talk && !!strOf(p) && !nowIds.has(p.memo) && p.raw != null && talk.alive(p.memo, p.raw);
  //   빠진 말을 남기는 양에는 한도가 있다(talk.room, 앞 대화 붙들기와 같은 몫) — 없으면 '최근 N개만' 보내는 프리셋이나 리스가 줄인 대화를 끝없이 붙들어 최대 컨텍스트를 넘긴다. 넘으면 한꺼번에 놓는다
  const walk = (hold) => {
    let n = 0, nc = 0, lastKin = false; const off = [];
    for (; n < chatP.length; n++) { const p = chatP[n], c = chatC[nc]; if (c && sameTalk(p, c)) { nc++; continue; } if (c && kin(p, c)) { lastKin = n === chatP.length - 1; nc++; continue; } if (hold && n < chatP.length - 1 && alive(p)) { off.push(n); continue; } break; }
    // 이번 요청에 다시 들어온 말이, 요청에서 빠졌지만 남겨 두려던 말보다 채팅에서 앞이면 순서가 뒤바뀐다 → 남겨 두기를 물린다
    if (n < chatP.length && nc < chatC.length && talk?.pos) while (off.at(-1) === n - 1 && n > 0 && talk.pos(chatP[n - 1].memo) > talk.pos(chatC[nc].memo)) { n--; off.pop(); }
    return { n, nc, lastKin, tok: off.reduce((x, k) => x + cellTok(chatP[k].content), 0) };
  };
  let { n, nc, lastKin, tok: offTok } = walk(true); if (offTok > (talk?.room ?? 0)) ({ n, nc, lastKin } = walk(false));
  if (!nc && n >= chatP.length) return pass("nochat");
  // 마지막 말에만 붙는 글(이번 턴 지시 등)은 봐주는 끝 안에 들면 프롬프트 뜻대로 바뀐 모양을 보낸다
  if (lastKin) { const pe0 = P.indexOf(chatP.at(-1).cell), ce0 = list.indexOf(chatC[nc - 1].cell); if (!whole || (restOf(P, pe0, list, ce0) <= SEAL_TOK && !(sysMaybe && P.slice(pe0).some((m) => m.role === "system")))) { n--; nc--; } }   // 모으는 연결일지 모르면(sysMaybe) 뒤의 system 칸이 맨 앞에 가 있을 수 있어 봐주는 끝으로 치지 않는다
  // 이어쓰기: 직전 요청의 마지막 말 뒤에 글이 더 붙었으면 고친 게 아니다. 더 붙은 글만 새 글이다
  // 정규식이 답변을 감싸거나 번호를 붙이면 글이 '보낸 글 + 더 쓴 글' 모양이 아니다 → 채팅 원문이 뒤로만 늘었는지 본다
  const grew = n === chatP.length - 1 && nc < chatC.length ? grownText(chatP[n], chatC[nc], talk) : "";
  const cut = n < chatP.length && !grew;   // 지난 말을 고치거나 지웠다 — 그 말부터 뒤는 남기지 않는다(옛 말이 계속 가면 안 된다)
  if (!n && cut && !P.slice(0, P.indexOf(chatP[0].cell)).length) return pass("chat-moved");
  // 고정할 끝(pe)과 이번 요청에서 그에 맞는 끝(ce). 고친 말이 있으면 그 말 바로 앞까지 — 12-25: 예전엔 그 앞 대화까지만 지켜, 사이에 있던 Dusk 기억 칸(수만 토큰)이 새로 만들어지며 통째로 깨졌다
  let pe, ce;
  if (cut) { pe = P.indexOf(chatP[n].cell); ce = nc < chatC.length ? list.indexOf(chatC[nc].cell) : list.length; if (whole && restOf(P, pe, list, ce) > CUT_TOK) return pass("edited"); }   // 어차피 깨지는 턴이면 쌓인 글도 함께 비운다
  else if (grew) { pe = P.indexOf(chatP[n].cell); ce = list.indexOf(chatC[nc].cell); }
  else { pe = P.indexOf(chatP.at(-1).last) + 1; ce = list.indexOf(chatC[nc - 1].last) + 1; }
  // 봉인(12-25): 직전 요청이 통째로 이어져야 캐시되는 방식인데 고정한 끝 뒤에 남는 글(내 말 뒤 지침·위키 등)이 봐주는 양을 넘으면, 직전 요청을 끝까지 그대로 두고 그 뒤에만 붙인다
  const keep = cut || grew ? [] : keepPostOf(P, pe - 1, list, ce - 1);
  // 이미 보낸 '바뀐 글' 칸은 고정한 끝 뒤에 있었어도 가져간다(고정한 앞의 옛 글과 짝 — 빠지면 모델이 옛 지침·꺼진 로어북을 계속 따른다). 답을 다시 뽑은 턴엔 이 칸이 내 말 뒤에 붙는데, 예전엔 다음 턴에 빠졌다
  const owns = cut ? dropOrphans(P.slice(0, pe), P.slice(pe).filter(isOwn), unitsOf) : P.slice(pe).filter(isOwn), K = [...keep, ...owns];
  // sysMaybe(12-25): 중간의 system 글을 맨 앞으로 모으는 연결인지 아직 모른다(첫 턴·기록이 안 남는 플러그인). 그런 연결이면 끝의 작은 system 칸 하나만 빠지거나 새로 붙어도 맨 앞이 바뀌어 통째로 깨진다
  //   → 어느 쪽이든 앞이 그대로이게: 이미 보낸 system 칸은 작아도 그대로 두고(봉인), 새로 붙는 것은 user 칸으로 보낸다(Gemini 요청엔 중간 system 자리가 없어 어차피 user로 가거나 앞으로 모인다)
  const rest = whole && !cut && pe < P.length ? restOf(P, pe, [...K, ...list], ce, K) : 0, seal = rest > SEAL_TOK || (sysMaybe && rest > 0 && P.slice(pe).some((m) => m.role === "system" && strOf(m).trim())), end = seal ? P.length : pe;
  // 12-27 신고 #366: 내 말 바로 앞(대화 사이)에 매 턴 다시 들어오는 큰 글 묶음(로어북·상태창)은 한 글자만 달라도 '새 칸'이라 통째로 얼려 쌓였다(턴마다 1만 토큰 넘게).
  // → 절반 넘게 이미 보낸 글이면 새 칸으로 두지 않고, 앞의 로어북처럼 달라진 덩어리만 '바뀐 글'로 알린다. 처음 나온 묶음은 예전처럼 제자리에 통째로
  const frozen = [...P.slice(0, end), ...(end < P.length ? [] : owns)], frozenText = frozen.filter((m) => !isChat(m)).map(strOf), mine = talk?.mine ?? null, sure = mine == null || list.findLast((m) => isChat(m) && m.role === "user")?.memo === mine, ctx = sure ? again(list.slice(ce), frozen, S, once, whole && mine != null) : new Map(), ctxB = new Set([...ctx.values()].map((x) => x.body));   // 이번 내 말이 어느 칸인지 모르면 접지 않는다(내 말이 든 칸일 수 있다)
  const FC = [...list.slice(0, ce), ...ctxB], FP = P.slice(0, pe).filter((m) => !isOwn(m) && !S.carry.has(keyCell(m)));
  const pairs = align(FP.map(keyCell), FC.map(keyCell)), inP = new Set(pairs.map(([i]) => i)), inC = new Set(pairs.map(([, j]) => j));
  // 고정한 앞부분 뒤에 붙일 글: 이번 요청의 나머지. 장부가 지난 자리에 다시 넣은 글이 고정한 쪽에 이미 있으면 뺀다
  const old = clone(K), tailOf = () => { const t = onceOnly(tailOf0()); for (const m of S.gone?.size ? t.filter((x) => !isChat(x) && !isOwn(x) && !old.includes(x)) : []) for (const u of unitsOf(strOf(m))) if (S.gone.delete(u)) S.sent.delete("d:" + u); const was = sysMaybe && whole ? new Set(seal ? [] : P.slice(pe).filter((m) => m.role === "system" && !K.some((k) => strOf(k) === strOf(m))).map(strOf)) : null;   // 봉인하지 않은 턴에 같은 자리에 다시 놓이는 system 칸은 역할도 그대로(지난 칸을 이미 남겨 두었으면 같은 자리가 아니라 하나 더 붙는 것이다)
    return was ? t.map((m) => (m.role === "system" && !old.includes(m) && !was.has(strOf(m)) ? { ...m, role: "user" } : m)) : t; };
  // once(12-25, '고정 지침 앞으로'를 켠 채팅): 내 말 앞(깊이 1~몇)에 매 턴 다시 들어오는 고정 지침이 고정한 앞부분에 글자까지 같게 있으면 또 붙이지 않는다 — 턴마다 한 벌씩 쌓여 요청이 몇 배로 커졌다
  //   꺼졌다고 알렸거나 다른 글로 대신한 지침이 돌아온 것이면 다시 보낸다(안 보내면 모델은 꺼진 줄 안다)
  const onceOnly = (t) => {
    const lu = once ? t.findLastIndex((m) => isChat(m) && m.role === "user") : -1, from = t.findIndex(isChat); if (lu < 0) return t;   // 첫 새 말보다 앞의 칸은 직전 요청의 끝부분이라 그대로 둔다
    const had = new Set(P.slice(0, end).filter((m) => !isChat(m) && !isOwn(m)).map(keyCell)), was = new Set([...(S.repl?.values() ?? [])]);
    return t.filter((m, i) => { if (i < from || i >= lu || isChat(m) || isOwn(m) || isDusk(m) || imgs(m) || m.cachePoint || strOf(m).length < ONCE_MIN || /^\s*(\[Dusk|\[System · Dusk|<!-- RISUPOT_)/.test(strOf(m)) || !had.has(keyCell(m))) return true;
      const off = unitsOf(strOf(m)).filter((u) => S.gone?.has(u) || was.has(u)); for (const u of off) { S.gone?.delete(u); S.sent.delete("d:" + u); } return off.length > 0; });
  };
  const tailOf0 = () => {
    const lastU = list.findLastIndex((m) => isChat(m) && m.role === "user"), t = clone(list.slice(ce).flatMap((m, i) => (!ctx.has(m) ? [m] : [...(ctx.get(m).rest ? [{ ...m, content: ctx.get(m).rest }] : []), ...(ce + i > lastU ? [{ role: "user", content: `[Dusk · “${label(strOf(ctx.get(m).body))}” above still applies to this reply in full, with any changes listed right before my message]` }] : [])]))), r = t.findIndex(isChat), held = seal ? P.slice(pe) : keep, drop = new Set(held.map(keyCell));
    if (r > 0) for (let i = r - 1; i >= 0; i--) if (drop.has(keyCell(t[i]))) t.splice(i, 1);
    if (seal && grew) { const g = t.findIndex(isChat); t[g] = { ...t[g], content: grew, ...(t[g][PK] ? { [PK]: { ...t[g][PK], pre: "" } } : {}) }; }
    if (!seal && K.length) t.splice(0, 0, ...old);
    if (seal && r < 0) { const now = new Set(P.slice(pe).map(keyCell)); return t.filter((m) => !now.has(keyCell(m)) || (S.gone?.size && unitsOf(strOf(m)).some((u) => S.gone.has(u)))); }   // 다시 생성: 같은 뒤 지침은 이미 끝에 있다. 12-26 단 '이제 적용 안 됨'으로 알린 뒤 다시 켠 지침은 한 번 더 싣는다 — 빼면 모델은 꺼진 줄 안다
    if (held.length) { const add = held.filter((m) => !isOwn(m) && !isChat(m)); for (const m of add) S.carry.add(keyCell(m)); S.chars += add.reduce((x, m) => x + strOf(m).length, 0); }
    return t;
  };
  // 고친 말 자리부터 뒤를 버린 턴: 껐다가 다시 켠 지침은 '다시 켠' 칸이 함께 버려지고 앞의 꺼짐 알림만 남을 수 있다 → 남는 글을 다시 읽어 지금 꺼진 것으로 보이는 지침을 맞춘다(그러면 아래에서 다시 알리거나 다시 보낸다)
  if (cut) { const left = [...P.slice(0, end), ...K]; for (const u of new Set(list.filter((m) => !isChat(m) && !isOwn(m)).flatMap((m) => unitsOf(strOf(m))))) if (!S.gone?.has(u) && offIn(left, u)) (S.gone ??= new Set()).add(u); }
  // 봉인해 남긴 뒤 지침이 이번 요청에서 꺼졌으면 알린다(남은 글을 계속 따르지 않게)
  const stale = (u) => !!live?.stale(u), nowU = new Set(list.flatMap((m) => unitsOf(strOf(m))).filter((u) => !stale(u)).concat(live?.units() ?? [])), nowH = new Set([...nowU].map((u) => noNum(head(u, 40))));
  // 12-25 무작위 안전 시험: 붙들어 대화 중간에 남은 뒤 지침(carry)은 몇 턴 뒤에 꺼져도 알리지 않아 모델이 계속 켜진 줄 알았다 → 붙들어 둔 것도 매 턴 본다(한 번 알린 것은 다시 알리지 않는다)
  const offOf = (l) => [...new Set(l.filter((m) => !isOwn(m) && !isChat(m) && !/^\s*(\[Dusk|\[System · Dusk|<!-- RISUPOT_)/.test(strOf(m))).flatMap((m) => unitsOf(strOf(m))))].filter((u) => u.length >= 40 && !nowU.has(u) && !nowH.has(noNum(head(u, 40))) && !duskUnit(u));
  const postOff = [...new Set([...offOf(seal ? P.slice(pe) : keep), ...(S.carry.size ? offOf(P.slice(0, end).filter((m) => S.carry.has(keyCell(m)))) : [])])].filter((u) => !S.gone?.has(u));
  // 12-26 Dusk 기억 칸의 큰 덩어리는 새 줄만 보낸다: 다시 뽑거나 장부를 새로 시작하면 몇 줄만 다른 기억 글이 통째로 한 벌 더 붙었다(허브: 34,828 → 34,854토큰)
  //   값이 되돌아온 줄(호감도 10 → 8 → 10)은 이미 보냈어도 다시 보낸다 — 모델에게 마지막으로 보이는 값이 8로 남는다. 새 줄만 보낸 적이 있거나 이번에 달라진 기억 칸이 있을 때만 본다
  const edits = [], duskP = [...P.slice(0, end), ...(end < P.length ? owns : [])].filter((m) => isDusk(m) || isOwn(m)), duskC = FC.filter(isDusk);
  // 신고 #369: 턴을 지우면 새 기억 칸이 옛 원본과 같아도 살아남은 갱신 칸 뒤에서 현재 값을 다시 말해야 한다.
  if (cut || duskP.some((m) => isOwn(m) && strOf(m).includes(LEAN_HEAD)) || FC.some((m, j) => !inC.has(j) && isDusk(m))) { const B = backLines(duskP.map(strOf), duskC.map(strOf)); for (const m of B.size ? duskC.reverse() : []) { const t = leanUnit(strOf(m), (l) => !B.has(l), true); if (t) { edits.unshift(t); for (const l of t.split("\n")) B.delete(l.trim()); } } }
  if (!edits.length && pairs.length === FP.length && pairs.length === FC.length && !postOff.length && !S.gone?.size && !S.repl?.size && ![...S.sent].some((k) => k.startsWith("a:"))) {   // 알린 꺼짐·대신함이 남아 있으면 되돌아갔는지 아래에서 본다
    const tail = tailOf(); if (S.chars > capFor(S.chars)) return pass("full");
    S.prev = [...P.slice(0, end), ...tail]; S.diverged = S.prev.length !== list.length || S.prev.some((m, i) => m.content !== list[i].content);
    return { messages: S.prev.slice(), info: { did: S.diverged, why: seal ? "seal" : cut ? "partial" : keep.length ? "post" : S.diverged ? "frozen" : "same" } }; }
  // 달라진 글: 짝 없는 칸들의 덩어리를 비교한다(자리만 옮긴 글은 앞쪽 어딘가에 그대로 있으니 뺀다)
  const say = (m) => !isChat(m), unitsP = new Set(FP.filter(say).flatMap((m) => unitsOf(strOf(m)))), unitsC = new Set(FC.filter(say).flatMap((m) => unitsOf(strOf(m))));
  // 줄 단위로도 본다: 다른 맞춤이 칸을 합치거나 나눠 옮기면(고정 글 앞으로 옮기기 등) 덩어리 모양만 달라지고 글은 그대로다
  const linesOf = (l) => new Set(l.flatMap((m) => withoutParts(strOf(m)).split("\n").map((x) => x.trim()).filter(Boolean))), LP = linesOf([...P.slice(0, end), ...owns]), LC = linesOf(FC);
  const ours = new Set();   // Dusk 기억 칸에서 나온 덩어리: 바뀌면 새 글만 보내고, 빠졌다고 '이제 적용 안 됨'으로 알리지는 않는다
  const within = (u, L) => u.split("\n").map((x) => x.trim()).filter(Boolean).every((x) => L.has(x));
  const LT = linesOf(list.slice(ce).filter((m) => !ctx.has(m)));   // 이번 요청 뒤쪽으로 자리만 옮긴 글(감싸개 태그 등)은 빠진 글이 아니다
  const goneP = FP.filter((m, i) => !inP.has(i) && say(m)).flatMap((m) => { const u = unitsOf(strOf(m)); if (isDusk(m) || m.role === "assistant" || m.role === "model") for (const x of u) ours.add(x); return u; }).filter((u) => !unitsC.has(u) && !within(u, LC) && !within(u, LT));   // 이번 요청 뒤쪽(내 말 뒤 지침 등)에 이미 있는 글을 장부가 옛 자리에 다시 넣은 것은 새 소식이 아니다
  const lean = (u) => { const t = leanUnit(u, (l) => LT.has(l) || LP.has(l)); if (t) edits.push(t); return t != null; };
  const read = { mark: AF_MARK, label, alive: new Set([...unitsC].filter((u) => u.length >= PART_MIN).map(codeOf)) }, knows = (u) => readRule(frozen, u, read).on === true;   // 묶음의 덩어리는 줄 모음이 아니라 모델이 읽은 마지막 소식으로 본다(값이 여럿이면 옛 줄들만으로도 지금 글이 다 채워진다)
  const newC = FC.filter((m, j) => !inC.has(j) && say(m)).flatMap((m) => { if (ctxB.has(m)) return unitsOf(strOf(m)).filter((u) => !knows(u) && !S.gone?.has(u)); const U = unitsOf(strOf(m)).filter((u) => !unitsP.has(u) && !within(u, LP) && !within(u, LT)); return isDusk(m) ? U.filter((u) => !lean(u)) : U; });
  // 바뀜(앞의 것을 대신함): 사라진 덩어리와 첫 줄이 같거나 크게 겹치는 새 덩어리
  // 12-25: '새로 생김·대신함'으로 알린 글은 고정한 앞부분(FP)에 없어, 나중에 꺼져도 아무 말 없이 계속 켜진 것으로 남았다 → 알린 글도 사라졌는지 본다
  const here = (u) => !stale(u) && (unitsC.has(u) || within(u, LC) || !!live?.has(u));
  S.gone ??= new Set(); S.repl ??= new Map();
  const ownOff = [...new Set([...[...S.sent].filter((k) => k.startsWith("a:")).map((k) => k.slice(2)), ...[...S.repl].filter(([, was]) => !here(was)).map(([now]) => now)])].filter((u) => !here(u) && !within(u, LT) && !duskUnit(u) && !S.gone.has(u) && unitsOf(u).length === 1);   // 예전 판이 통째로 알린 묶음(이제 항목으로 나뉜다)은 꺼졌다고 알리지 않는다
  const first = (u) => head(u, 40), used = new Set(), replaced = [], added = [];
  const staleP = live ? [...unitsP].filter((x) => x.length >= PART_MIN && stale(x) && !S.gone.has(x) && !S.sent.has("w:" + x) && !duskUnit(x)) : [];   // 장부가 지난 자리에 다시 넣어 둔 옛 글
  const oldP = FP.filter((m, i) => !inP.has(i) && say(m) && !isDusk(m)).flatMap((m) => unitsOf(strOf(m))).filter((u) => u.length >= PART_MIN && !unitsC.has(u));   // 늘기만 한 묶음: 옛 줄이 지금 묶음에 다 있어 goneP에는 없다
  const near = (u) => { if (u.length < PART_MIN) return null; let best = null, top = 0; for (const x of new Set([...ownOff, ...goneP, ...oldP, ...staleP])) { if (used.has(x)) continue; const n = alikeText(x, u); if (n > top) { top = n; best = x; } } return best; };
  for (const u of new Set(newC)) { const g = [...ownOff, ...goneP].find((x) => !used.has(x) && first(x) === first(u)) ?? near(u); if (g) { used.add(g); replaced.push({ was: g, now: u }); } else added.push(u); }
  const removed = goneP.filter((g) => !used.has(g) && !duskUnit(g) && !ours.has(g) && !S.sent.has("w:" + g));   // 이미 '대신함'으로 알린 옛 글은 사라진 것으로 다시 알리지 않는다
  const fresh = (k) => !S.sent.has(k);
  const ctxU = new Set([...ctxB].flatMap((m) => unitsOf(strOf(m)))), R = replaced.filter((r) => ctxU.has(r.now) || fresh("r:" + r.now)), A = added.filter((u) => ctxU.has(u) || fresh("a:" + u)), bigC = [...unitsC].filter((u) => u.length >= PART_MIN), newer = (x) => x.length >= PART_MIN && bigC.some((u) => label(u) === label(x) && alikeText(x, u) > 0), D = [...[...removed.filter((u) => fresh("d:" + u)), ...ownOff.filter((u) => !used.has(u))].filter((u) => !newer(u)), ...postOff];   // newer: 이름이 같고 절반 넘게 같은 지금 글(이 글의 새 판)이 있으면 '적용 안 됨'은 그 글까지 끈 것으로 읽힌다(켜진 지침 맞추기가 통째로 되살렸다)
  // 12-15 되돌아감(A→B→A): '이제 적용 안 됨'으로 알린 글이 다시 들어왔거나(로어북 켬→끔→켬), '대신함'으로 바꾼 글이 예전 글로 돌아갔으면(800→900→800)
  // 고정된 앞부분과 같아 보여도 다시 알린다 — 안 그러면 모델은 지난 알림(꺼짐·900)을 계속 따른다
  const back = [...S.gone].filter((u) => here(u) && !D.includes(u));
  // 12-18 다시 켜짐은 앞에 본문이 그대로 남아 있으면 첫머리만 다시 가리킨다(Jevcache 로어북 보관소 참고 — 다시 켤 때마다 본문을 또 붙여 쌓이던 것).
  // 고정해 보내는 앞부분(지난 바뀐 글 칸 포함)에 줄이 다 있고, 같은 첫머리를 가진 다른 덩어리가 없을 때만. 아니면(자르기로 사라짐 등) 예전처럼 본문째
  const told = [...S.sent].map((k) => k.slice(2)), backRef = new Set(back.filter((u) => within(u, LP) && !hadPart(frozenText, u) && newestIs(frozenText, u) && ![...unitsP, ...told, ...(S.rules ?? [])].some((x) => x !== u && label(x) === label(u))));
  const rev = [...S.repl].filter(([now, was]) => here(was) && !here(now)).map(([now, was]) => ({ was: now, now: was }));
  for (const r of rev) { const i = A.indexOf(r.now); if (i >= 0) A.splice(i, 1); if (!R.some((x) => x.now === r.now)) R.push(r); }
  const pool = [...unitsP, ...unitsC, ...told], backPart = new Map(back.filter((u) => !backRef.has(u)).map((u) => [u, partFrom(frozenText, pool, u, u)]));   // 다시 켜진 글도 앞의 온전한 글을 가리키고 다른 곳만
  for (const r of R) r.part = partFrom(frozenText, pool, r.was, r.now);   // 달라진 문장만(줄일 수 없으면 null)
  const after = ctx.size ? spotOf(ctxB) : () => "";
  // 한 번에 거의 다 바뀜 판정은 앞에 남는 옛 글(대신함·사라짐)로만 — 새로 생긴 글은 어차피 한 번은 보내야 해서 새로 시작해도 싸지 않다(허브 #324·#335 큰 로어 켜짐)
  const frozenLen = P.slice(0, end).reduce((n, m) => n + strOf(m).length, 0), oldLen = R.reduce((n, r) => n + (r.part ? r.part.length : r.was.length), 0) + D.reduce((n, u) => n + (ownOff.includes(u) || postOff.includes(u) ? 0 : u.length), 0), burst = [...R.map((r) => r.part ?? r.now), ...A, ...back.filter((u) => !backRef.has(u)).map((u) => backPart.get(u) ?? u)].reduce((n, u) => n + u.length, 0) + edits.reduce((n, t) => n + t.length, 0) + (D.length + backRef.size) * 80;
  const cap = capFor(S.chars + burst);
  if (globalThis.process?.env?.AF_DEBUG && Math.max(oldLen, burst) > frozenLen * AF_BURST) console.log("[AF burst]", frozenLen, burst, oldLen, JSON.stringify({ R: R.map((r) => [head(r.was, 50), head(r.now, 50), r.now.length]), A: A.map((u) => [head(u, 60), u.length]), D: D.map((u) => head(u, 60)) }).slice(0, 1500));
  if (oldLen > frozenLen * (whole ? AF_BURST_WHOLE : AF_BURST)) return pass("burst");   // 거의 다 바뀜(프리셋 교체 등) — 쌓아 보내느니 새로 시작
  if (S.chars + burst > cap) return pass("full");   // 쌓인 바뀐 글이 한도를 넘음 — 한 번 새로 시작
  // 이번 바뀐 글 칸
  let upd = null;
  if (R.length || A.length || D.length || back.length || edits.length) {
    const parts = [HEAD]; if (edits.length) parts.push(`${LEAN_HEAD} (every other line of those notes above still applies; where they differ, these win)\n${edits.join("\n\n")}`);
    for (const r of R) parts.push(r.part ? `### Changed parts\n${r.part}` : `### Updated (replaces earlier: “${label(r.was)}”${after(r.now)})\n${r.now}`);
    for (const u of A) parts.push(`### Added${after(u)}\n${u}`);
    for (const u of back) if (!backRef.has(u)) parts.push(backPart.get(u) ? `### Changed parts\n${backPart.get(u)}` : `### Applies again (cancels the earlier “No longer applies”)\n${u}`);
    if (backRef.size) parts.push(`### Applies again (cancels the earlier “No longer applies” — the full text is still above)\n${[...backRef].map((u) => `- “${label(u)}”`).join("\n")}`);
    if (D.length) parts.push(`### No longer applies\n${D.map((u) => `- “${label(u)}”`).filter((x, i, a) => a.indexOf(x) === i).join("\n")}`);
    upd = { role: "user", content: parts.join("\n\n") };
    for (const r of R) { S.sent.add("r:" + r.now); S.sent.add("w:" + r.was); S.sent.delete("r:" + r.was); S.sent.delete("a:" + r.was); S.repl.delete(r.was); for (const [k, w] of S.repl) if (w === r.was) S.repl.delete(k); S.repl.set(r.now, r.was); }
    for (const u of A) { S.sent.add("a:" + u); S.gone.delete(u); } for (const u of D) { S.sent.add("d:" + u); S.sent.delete("a:" + u); S.sent.delete("r:" + u); S.gone.add(u); const w = S.repl.get(u); if (w != null) { S.repl.delete(u); S.gone.add(w); } }
    for (const u of back) { S.sent.delete("d:" + u); S.sent.delete("w:" + u); S.gone.delete(u); if (!unitsP.has(u)) S.sent.add("a:" + u); }
    S.chars += burst;
  }
  // 고정한 앞부분 + 이번 요청의 나머지(새 대화·Dusk 블럭·내 말·뒤 칸). 바뀐 글 칸은 이번 내 말 바로 앞
  const tail = tailOf(), lu = tail.findLastIndex((m) => isChat(m) && m.role === "user");
  if (upd) tail.splice(lu >= 0 ? lu : tail.length, 0, upd);
  const out = [...clone(P.slice(0, end)), ...tail];
  S.prev = clone(out); S.turn++; S.diverged = true;
  return { messages: out, info: { did: true, why: seal ? "seal" : cut ? "partial" : upd ? "update" : "frozen", replaced: R.length, added: A.length + edits.length, removed: D.length, chars: S.chars } };
}
