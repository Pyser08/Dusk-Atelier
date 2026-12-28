// 이어붙이기 기록 (12-01, Gemini 4 전용, 유저 지시): Gemini 4 자동 캐시는 '직전 요청 전체'(끝 2,050토큰은 봐줌)가 새 요청 앞부분일 때만 걸린다.
// 매 턴 마지막 내 말 앞으로 옮기던 Dusk 글(기억·위키·이야기 시간·마음 줄 등 TAIL_MARK 글)을 이번 턴엔 대화 끝(대화 감싸개 앞)에 넣고,
// 다음 턴부터는 그 턴의 내 말 바로 앞에 보냈던 글자 그대로 다시 넣는다 → 새 요청 = 직전 요청 + 덧붙인 것.
// 이미 앞 블럭에 있는 줄은 빼고 새·바뀐 줄만 넣는다(TokenSaver 방식). 앞쪽 대화가 빠지거나 한도를 넘으면 새로 시작. 원본은 바꾸지 않는다.
import { TAIL_MARK } from "./gemtail.js";
import { DIFF_HEAD, diffCell, firstLine, sharedShare } from "./celldiff.js";
import { PART_HEAD, PART_MIN, lineStates, withoutParts } from "./partdiff.js";
import { CAP_MOST, REWIND_BIAS, perTurn, ahead } from "./rewind.js";
export const LEDGER_HEAD = "[Dusk · notes for this turn — earlier Dusk notes above still apply unless changed here]\n";
export const LEDGER_SHORT = "[Dusk · notes for this turn — background for you, not the user's words; show it through behavior, never recite or explain it; weak points, secrets and desires are only hinted at unless the scene needs them said]\n";   // 두 번째 블럭부터(같은 안내 반복 안 함)
// 머리줄 짧은 이름: "[Dusk Memory — 안내…]" → "[Dusk Memory]"
const shortHead = (h) => { const m = h.trim().match(/^\[([^\]]*?)(?:\s+[—–-]\s+|[.:]\s)/); return m ? `[${m[1].trim()}]` : h.trim(); };
export { isGen4 } from "./cachemodel.js";   // 12-23 이름 목록은 cachemodel.js 한 곳에
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const isTail = (m) => m?.role === "user" && typeof m.content === "string" && m.content.startsWith(TAIL_MARK.trim());
const BLOCK_HEAD = "[Dusk · notes for this turn";   // 12-10: 예전엔 LEDGER_SHORT 머리말만 봐서 첫 블럭(LEDGER_HEAD)을 못 알아봐, 실패 뒤 다시 불린 요청에서 첫 블럭이 두 번 들어갔다
const isBlock = (m) => m?.role === "user" && typeof m.content === "string" && m.content.startsWith(BLOCK_HEAD);
const isChat = (m) => (m?.role === "user" || m?.role === "assistant") && typeof m.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore" && !isTail(m) && !isBlock(m);
const keyOf = (m) => `${m.role[0]}:${m.memo || hash(String(m.content ?? ""))}`;
// 신고 #73: memo가 보낼 때와 다음 턴에 달라지는 환경이 있어(모바일) 매 턴 '새로 시작'했다 → 글 내용 키로도 찾는다
const textKey = (m) => `${m.role[0]}#${hash(String(m.content ?? ""))}`;

// 블럭 조각을 첫 줄로 나눈다: §1 위키 · §2 옮긴 프롬프트·로어북 · §3 Dusk 기록 · 기억([Dusk…) · 그 밖. c = 지난 턴 칸까지 다시 넣는 로어북 칸 전체 글자
export function addKinds(text, cells = 0) {
  const o = { s1: 0, s2: 0, s3: 0, mem: 0, etc: 0, c: Math.round(cells / 1000) };
  for (const part of String(text ?? "").split(/\n\n+/)) { if (!part.trim()) continue; const f = part.trimStart(), k = /^\(§1/.test(f) ? "s1" : /^\(§2/.test(f) ? "s2" : /^\(§3/.test(f) ? "s3" : /^\[(Dusk|System · Dusk)/.test(f) ? "mem" : "etc"; o[k] += part.length; }
  return o;
}
export function createLedger({ maxChars = 90000 } = {}) { return { first: null, firstT: null, order: [], blocks: new Map(), maxChars, statics: new Set(), byText: new Map(), cells: new Map() }; }
// 대화 뒤의 큰 고정 지침(프리셋 Feedback·Tags 등): 직전 요청에도 글자까지 같게 있던 것만 대화 앞(대화 감싸개 여는 칸 앞)으로 한 번만 옮긴다.
// 갈라진 뒤에 남는 글을 감싸개·내 말 정도로 줄이려는 것(12-01 실측: 남은 글 3,365토큰 대부분이 고정 지침). 글은 빼지 않는다.
// 12-12 사용자 제안: 프리셋은 대개 하나를 계속 쓴다 → 옮긴 고정 지침의 지문(글 아님)을 봇별로 기억해 새 채팅은 첫 턴부터 옮긴 모양으로 시작한다(data/gemtail이 저장)
export const staticKey = (t) => `${hash(String(t))}.${String(t).length}`;
export const STATIC_MIN = 400, STATIC_RUN = 3, STATIC_FLAP = 2, POST_MIN_TOK = 1500;   // POST_MIN_TOK: 내 말 뒤 칸을 기억할 최소 토큰(Gemini 4가 봐주는 끝 약 2,050에서 내 말 등의 몫을 남김)
const estTok = (t) => { let n = 0; for (const c of String(t)) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };   // 대략(한글 1자 ≈ 1토큰)
const WRAP = /^\s*<(?!!--[^<>\n]*(?:START|BEGIN|END)\s*-->)\/?[^<>\n]{1,40}>|<(?!!--[^<>\n]*(?:START|BEGIN|END)\s*-->)\/?[^<>\n]{1,40}>\s*$/;   // Lua 봇 자료의 <!--…START-->·<!--…END--> 주석은 감싸개로 안 본다(12-13, splitTemp). 감싸개를 여닫는 태그가 붙은 칸은 옮기면 구조가 깨진다(12-01 실측: </Others Info> Note)
// 같은 이름 태그로 열고 닫는 블록(<Rules>…</Rules>) — 통째로 옮겨도 감싸개 구조가 안 깨진다
const selfWrapped = (t) => /^\s*<([A-Za-z][\w:.-]{0,38})(?:\s[^<>\n]{0,80})?>[\s\S]*<\/\1\s*>\s*$/.test(String(t ?? "")) || balanced(String(t ?? ""));
// 12-12 #162: <A>…</A> <B>…</B>처럼 여러 블록이 한 칸에 있거나 태그 이름이 한글·띄어쓰기여도, 칸 안에서 연 태그를 모두 닫으면 스스로 닫힌 칸(앞뒤에 글이 있어도 — 소악마 '--- <x>…</x>')
function balanced(t) {
  const stack = []; let any = false;
  for (const [, close, name, self] of t.matchAll(/<(\/?)([A-Za-z가-힣][^<>\n]{0,80}?)(\/?)>/g)) {
    if (self) continue; any = true; const full = name.trim();
    if (!close) stack.push(full); else { const top = stack.pop(); if (top == null || (top !== full && top.split(/\s/)[0] !== full)) return false; }
  }
  return any && stack.length === 0;
}
// 12-12 #162: 내 말 뒤 지침을 앞으로 옮기고 나면 프리필(assistant)이 끝에 남는 프리셋에서, Gemini 400을 막으려고 끝에 두는 짧은 user 칸
export const END_LINE = "[Dusk] The instructions above all still apply. Write the reply now.";
const tagCell = (m) => m?.role === "user" && typeof m.content === "string" && /^\s*<[^<>]{1,40}>\s*$/.test(m.content);
const clear = (L, first, firstT = null) => { L.turn = null; L.base = null; L.first = first; L.firstT = firstT; L.order = []; L.blocks = new Map(); L.byText = new Map(); L.cells = new Map(); L.post = new Map(); L.full = new Map(); L.grew = null; L.next = false; L.tailLines = null; };
// 12-06 신고 #104-3: 그 턴 내 말 바로 앞에 보냈던 칸(프리셋 로어북 묶음 등 — 리스는 다음 턴엔 새 마지막 말 앞으로 옮긴다)을 보낸 그대로 기억했다가
// 다음 턴부터 그 말 앞에 다시 넣는다 → 새 요청이 직전 요청을 그대로 품어 캐시가 이어진다
const cellsLen = (L, cur) => [...(L.cells ?? new Map()), ...(L.post ?? new Map())].reduce((n, [k, v]) => n + (k === cur ? 0 : v.reduce((a, c) => a + String(c.content ?? "").length, 0)), 0);   // 12-10: 내 말 뒤 칸(post)도 같은 한도
export const CELL_MAX = 200000;
const copyCell = (m) => ({ role: m.role, content: m.content });

// 12-12: 값이 되돌아온 줄(호감도 10 → 8 → 10)은 '앞에 이미 있는 줄'이라 빠져서 모델에게 마지막으로 보이는 값이 8이었다.
// → 같은 자리(이름표, 또는 숫자만 다른 줄)의 다른 값이 더 나중 블럭에 나갔고 그 값이 지금 글에 없으면 다시 보낸다.
// 그대로 있다가 잠깐 빠졌다 돌아온 줄(꺼졌다 켜진 로어)은 그 사이 다른 값이 안 나갔으니 예전처럼 뺀다
function slotsOf(line) {
  const l = line.trim();
  if (l.startsWith('{"of":')) {
    try {
      const row = JSON.parse(l);
      if (typeof row.slot_id === "string") return ["W" + JSON.stringify([row.of, row.slot_id, row.target_refs, row.context_key])];
      if (typeof row.id === "string") return ["W" + JSON.stringify([row.of, row.id])];
      return [];
    } catch { /* 일반 프롬프트 줄은 아래처럼 비교한다. */ }
  }
  const out = [], m = l.replace(/^[\s|*>-]+/, "").match(/^([^:：=|\n]{1,60}?)\s*[:：=|]/);
  if (m?.[1].trim()) out.push("L" + m[1].replace(/[*_`]/g, "").trim().toLowerCase());
  // 숫자는 한 번에 하나만 가린다 — 다 가리면 '항목1: …'·'항목2: …'처럼 번호만 다른 줄이 모두 같은 자리로 보여 전체를 다시 보냈다
  const nums = [...l.matchAll(/\d+(?:[.,]\d+)*/g)]; if (nums.length <= 8) for (const x of nums) out.push("D" + l.slice(0, x.index) + "#" + l.slice(x.index + x[0].length));
  return out;
}
// 12-25: 같은 턴을 다시 보낼 때 숫자만 바뀌었으면 보낸 블럭은 그대로 두고, 바뀐 줄만 이 표시 아래 덧붙인다
export const UPDATED = "[Dusk · updated just now — these lines replace the same lines above]";
const digitless = (t) => String(t).replace(/\d+/g, "#");
const TITLE = /^\s*(\[|#{1,6}\s|\*\*|<)|[:：]\s*$/;
// 숫자만 다른 두 글(줄 수가 같다)에서 바뀐 줄 + 무엇의 값인지 알 제목 줄
function changedLines(was, now) {
  const A = was.split("\n"), B = now.split("\n"), out = [], put = new Set(); let ctx = -1;
  // 부분 수정(partdiff)은 머리말과 바뀐 곳들이 한 덩어리다: 하나라도 바뀌면 통째로 다시 적는다(새 머리말이 앞의 부분 수정을 대신하므로)
  const redo = new Set(); B.forEach((l, i) => { if (!l.startsWith(PART_HEAD)) return; let j = i + 1; while (j < B.length && B[j].startsWith("- ")) j++; for (let k = i; k < j; k++) if (B[k] !== A[k]) { for (let x = i; x < j; x++) redo.add(x); break; } });
  B.forEach((l, i) => { if (l.trim() && (TITLE.test(l) || !B[i - 1]?.trim())) ctx = i; if (l === A[i] && !redo.has(i)) return; if (ctx >= 0 && ctx < i && !put.has(ctx)) { put.add(ctx); out.push(B[ctx]); } put.add(i); out.push(l); });
  return out;
}
function sentLines(blocks, retained) {
  const at = new Map(), slots = new Map();
  const like = new Set();   // 숫자만 다른 줄도 '본 줄'인지(새 항목 가리기)
  const texts = blocks.flatMap((t) => t.split(UPDATED)); let long = null;
  texts.forEach((text, n) => { for (const raw of withoutParts(text).split("\n")) { const l = raw.trim(); if (!l) continue; at.set(l, n); like.add(digitless(l)); for (const k of slotsOf(l)) { if (!slots.has(k)) slots.set(k, new Map()); slots.get(k).set(l, n); } } });
  return { part: (l, now, title = "") => (l.length < PART_MIN ? null : (long ??= lineStates(texts, (x) => UNIT_HEAD.test(x))).of(l, now, title)), has: (l) => at.has(l), like: (l) => like.has(digitless(l)), stale: (l, now) => { if (retained?.has(l)) return false; const n = at.get(l); return slotsOf(l).some((k) => [...(slots.get(k) ?? [])].some(([o, on]) => on > n && !now.has(o))); } };
}

// 12-26 값이 되돌아온 줄(호감도 10 → 8 → 10): 지금 글(now)에서 그 자리의 마지막 값인데, 보낸 글(sent)에서는 더 나중에 다른 값이 나갔고 그 값이 지금 글엔 없는 줄. 지난 턴 값(예전 주사위 등)은 그 자리의 마지막이 아니라 빠진다
export function backLines(sent, now) {
  const build = (l) => { const last = new Map(), all = new Set(); for (const t of l) for (const raw of t.split("\n")) { const x = raw.trim(); if (!x) continue; all.add(x); for (const k of slotsOf(x)) last.set(k, x); } return { last, all }; };
  const S = build(sent), N = build(now), out = new Set(); for (const [k, l] of N.last) { const was = S.last.get(k); if (was != null && was !== l && !N.all.has(was) && S.all.has(l)) out.add(l); }
  return out;
}

// 12-13 프로필을 본문이 읊던 문제: 칸 중간 제목('[Character core — show it, never state it]'·'False beliefs (…):')이 '이미 보낸 줄'로 빠져 둘째 턴부터 새 프로필 줄만 제목 없이 내 말 앞에 붙었다
// → 아래에 새 줄이 남으면 제목도 남긴다. 프로필 칸(비밀·성격·성인)은 지시까지 그대로, 나머지는 이름만(토큰 절약)
const SEC = /^\[[A-Za-z][^"\]]*\]$|^[A-Z][A-Za-z ,'&-]{2,60}(?:\(.*\))?:$/, SEC_FULL = /^\[(Character core|Personal details|Sexual profile)/;
const secShort = (l) => SEC_FULL.test(l) ? l : l.startsWith("[") ? shortHead(l) : l.replace(/\s*\(.*\):$/, ":");
// 12-25 양식이 같은 로어북(이름·성별·직업…): 둘째 인물이 켜지면 첫 인물과 같은 줄이 '이미 보낸 줄'로 빠져, 모델이 둘째 인물의 성별·직업을 몰랐다
// → 옮긴 프롬프트 글(§2·표시 없음)은 덩어리의 제목 줄(첫 줄)이 처음 보는 것이면 새 항목으로 보고 통째로 보낸다. 거의 다 본 줄이면(ENTRY_SEEN 이상) 첫 줄 값만 바뀐 같은 글이다
export const ENTRY_SEEN = 0.85;
const TAG_ONLY = /^<[^<>\n]{1,60}>$/, LAYOUT_LINE = "[Dusk · layout]", UNIT_HEAD = /^\s*(#{1,6}\s|\[[^\]\n]+\]\s*$|\*\*[^*\n]+\*\*\s*:?\s*$)/;
const titleOf = (lines) => lines.map((l) => l.trim()).find((l) => l && !TAG_ONLY.test(l) && !l.startsWith(LAYOUT_LINE)) ?? "";
function isNewEntry(lines, seen, now) {
  const t = titleOf(lines); if (!t || seen.like(t) || seen.part(t, now)) return false; let n = 0, h = 0;
  for (const raw of lines) { const l = raw.trim(); if (!l || l.startsWith(LAYOUT_LINE)) continue; n += l.length; if (seen.has(l) && !seen.stale(l, now)) h += l.length; }
  return h / n < ENTRY_SEEN;
}
// 덩어리: 제목 줄이 있으면 다음 제목 전까지, 없으면 빈 줄까지
function entryUnits(lines) { const out = []; let cur = null, headed = false, gap = false; for (const l of lines) { const hd = UNIT_HEAD.test(l); if (!cur || hd || (gap && !headed && l.trim())) { cur = []; out.push(cur); headed = hd; } cur.push(l); gap = !l.trim(); } return out; }
// 12-27 신고 #366: 줄바꿈 없는 긴 문단은 값 하나만 바뀌어도 '새 줄'이라 매 턴 통째로 나갔다 → 온전히 보낸 문단이 앞에 있으면 달라진 문장만(engine/partdiff.js)
function freshLines(x, seen, now) { const title = UNIT_HEAD.test(x[0] ?? "") ? x[0].trim() : ""; return x.flatMap((l) => { const s = l.trim(), p = seen.part(s, now, title); if (p) return p === "same" ? [] : [p]; return !s || !seen.has(s) || seen.stale(s, now) ? [l] : []; }); }
function freshPrompt(lines, seen, now) {
  const drop = (l) => l.trim().startsWith(LAYOUT_LINE) && seen.has(l.trim()), body = lines.filter((l) => !drop(l));
  if (isNewEntry(body, seen, now)) return body;
  return entryUnits(body).flatMap((x) => (isNewEntry(x, seen, now) ? x : freshLines(x, seen, now)));
}
const AWAY_STEPS = [10, 20, 40, 60, 100, 150, 200, 300, 500, 1000, 2000, 5000];
// 신고 #369: Dusk가 붙인 기억의 공백은 대략만 적어, 숫자 하나 때문에 긴 줄이 다시 붙지 않게 한다.
function roundedAway(text) {
  const body = text.slice(TAIL_MARK.trim().length).replace(/^\n/, "").replace(/^\(§3 · [^\n]*\)\n/, "");
  if (!/^\[(?:Dusk Memory|Story threads|Body & mood state)(?: —|\])/.test(body)) return text;
  const count = (n) => {
    const lower = AWAY_STEPS.findLast((step) => Number(n) >= step);
    return lower === undefined ? n : `${lower}+`;
  };
  return text
    .replace(/(^- [^:\n]+? \(back after )~(\d+)( messages away\):)/gm, (_, a, n, b) => a + count(n) + b)
    .replace(/(^- [^:\n]+? is back after )(\d+)( messages away\. Let them carry)/gm, (_, a, n, b) => a + count(n) + b)
    .replace(/(오래 못 함\()(\d+)(턴\))|\((\d+)(턴 못 봄\))/g, (_, a, n, b, gap, suffix) =>
      a ? a + count(n) + b : "(" + count(gap) + suffix);
}

const tailLines = (tails) => new Set(tails.flatMap(({ content }) => content.split("\n").map((line) => line.trim())));
// 이번 Dusk 글에서 앞 블럭에 이미 있는 줄을 뺀다. 머리줄([…])은 아래 줄이 하나라도 남을 때만
function freshText(tails, seen, now = tailLines(tails)) {
  const parts = [];
  for (const t of tails) {
    const lines = t.content.slice(TAIL_MARK.trim().length).replace(/^\n/, "").split("\n");
    const lab = /^\(§\d · /.test(lines[0] ?? "") ? lines.shift() : null;   // §표시(gemtail LABEL): 앞 블럭에 있으면 뺀다
    const head = /^\s*\[/.test(lines[0] ?? "") ? lines.shift() : null;
    const dusk = /^\s*\[Dusk/.test(head ?? ""), kept = []; let sec = null;   // 프롬프트에서 옮긴 글은 제목을 만지지 않는다
    const prompt = (!lab || lab.startsWith("(§2")) && !/^\s*(\[(Dusk|System · Dusk)|<!-- RISUPOT_)/.test(head ?? lines.find((l) => l.trim()) ?? ""), whole = prompt && head != null && isNewEntry([head, ...lines], seen, now);
    if (prompt) kept.push(...(whole ? lines : freshPrompt(lines, seen, now)));
    else for (const l of lines) {
      const s = l.trim(), title = dusk && SEC.test(s), keep = !s || !seen.has(s) || seen.stale(s, now);
      if (title) { sec = keep ? null : s; if (keep) kept.push(l); continue; }
      if (keep) { if (s && sec) { kept.push(secShort(sec)); sec = null; } kept.push(l); }
    }
    // 12-13: 옮긴 프롬프트 글(§2·표시 없음)의 '[상태] 호감도 9' 같은 첫 줄은 안내 머리줄이 아니라 내용이다. 예전엔 머리줄로 보고 아래 새 줄이 없으면 빼서, 3턴째부터 바뀐 값이 모델에 안 갔다
    const body = head != null && (!lab || lab.startsWith("(§2")) && !/^\s*\[(Dusk|System · Dusk)/.test(head), fresh = body && (!seen.has(head.trim()) || seen.stale(head.trim(), now));
    const h = head != null && !body && seen.has(head.trim()) ? shortHead(head) : head;   // 앞에서 본 안내 머리줄은 이름만
    const l2 = lab != null && !seen.has(lab.trim()) ? lab : null;
    if (fresh || kept.some((l) => l.trim())) parts.push([l2, h, ...kept].filter((x) => x != null).join("\n").trim());
    else if (head && !lines.length && !seen.has(head.trim())) parts.push(head.trim());
  }
  return parts.join("\n\n");
}

// cells=false(12-09 Gemini 3): 지난 턴 로어북 칸은 다시 넣지 않는다. Gemini 3은 앞부분만 같으면 캐시돼서 필요 없고, 큰 로어북이면 매 턴 그만큼 입력이 불어나
// 한도(CELL_MAX)에 닿을 때마다 새로 시작했다(시뮬: 턴당 8천 자 로어북 40턴 비용 +39%). Gemini 4는 직전 요청 전체가 이어져야 해서 그대로
export function appendLedger(messages, L, { cells = true, liftPost = false, fixedFront = true, cellDiff = false, staticRun = STATIC_RUN, capOf = null, extra = 0, due = false, rewind = null, sure = false, rest = null, liftNow = false } = {}) {   // staticRun: 12-15 자동 맞춤을 켜면 1(첫 턴부터 고정 지침을 앞으로 — 나중에 바뀌어도 자동 맞춤이 '대신함'으로 받는다)
  const src = Array.isArray(messages) ? messages : []; if (L) L.back = null;
  const tails = src.filter(isTail).map((tail) => {
    const content = roundedAway(tail.content);
    return content === tail.content ? tail : { ...tail, content };
  }); // 12-14: 이번 턴에 옮길 글이 없어도 지난 턴에 끼워 둔 글이 있으면 그대로 다시 넣는다 — 예전엔 원래 요청을 그대로 보내 그 글이 통째로 빠져, 기억을 끈 채팅에서 그 턴과 다음 턴이 모두 깨졌다
  if (!L || (!tails.length && ![...L.blocks.values()].some(Boolean) && !L.cells?.size && !L.post?.size)) return { messages: src, reset: false };
  const list = src.filter((m) => !isTail(m) && !isBlock(m));
  const lu = list.findLastIndex((m) => m?.role === "user" && isChat(m)); if (lu < 0) return { messages: src, reset: false };
  const end = list.findLastIndex((m, i) => i < lu && isChat(m)); if (end < 0) return { messages: (cells && firstTurn(L, src, list, tails, list[lu])) || src, reset: false };
  const chatMsgs = list.filter((m, i) => i < lu && isChat(m)), chats = chatMsgs.map(keyOf), cur = keyOf(list[lu]), have = new Set(chats), haveT = new Set(chatMsgs.map(textKey));
  L.byText ??= new Map(); L.cells ??= new Map(); L.post ??= new Map(); if (!cells) { L.cells.clear(); L.post.clear(); }
  // 지난 턴 키(memo)를 못 찾으면 그 말의 글 내용 키로 찾는다. 찾으면 이번 memo 키로 옮겨 적는다
  const alias = new Map();   // 옛 키 → 이번 키
  // 12-09: 같은 말을 두 번 보내면("계속" 등) 이미 있는 옛 말의 기록을 새 말로 옮겨 장부가 매 턴 깨졌다 → 이번 요청에 없는 옛 키만, 아직 기록 없는 말로만 옮긴다
  const usedT = new Set();
  for (const m of chatMsgs) { const k = keyOf(m); if (L.byText.has(k)) continue; const t = textKey(m), old = [...L.byText].find(([o, v]) => v === t && !have.has(o) && !alias.has(o) && !usedT.has(o))?.[0]; if (old && old !== k) { alias.set(old, k); usedT.add(old); } }
  const found = (k) => have.has(k) || alias.has(k);
  let reset = false, why = "";
  const past = L.order.filter((k) => k !== cur);
  const firstSame = L.first === chats[0] || (L.firstT && L.firstT === (chatMsgs[0] ? textKey(chatMsgs[0]) : null));
  let lost = past.find((k) => !found(k)), dropped = 0;
  const pruned = Boolean(lost);
  // 12-09: 지난 대화를 지운 경우(끝이든 중간이든) — 첫 대화가 같으면 못 찾는 말의 기록만 버리고 이어 간다(예전엔 통째로 새로 시작해 맨 앞 블럭부터 다시 깔려 그 턴 40%)
  if (lost && firstSame) { const gone = past.filter((k) => !found(k)); dropped = gone.filter((k) => L.blocks.get(k) || L.cells.has(k) || L.post.has(k)).length; for (const k of gone) { L.blocks.delete(k); L.cells.delete(k); L.post.delete(k); L.byText.delete(k); } L.order = L.order.filter((k) => !gone.includes(k)); lost = undefined; }
  if (!firstSame || lost) { reset = L.order.length > 0; why = reset ? (!firstSame ? "첫 대화가 바뀜" : "지난 턴 말을 못 찾음") : ""; clear(L, chats[0], chatMsgs[0] ? textKey(chatMsgs[0]) : null); }
  else if (alias.size) {   // memo만 바뀐 경우: 기록을 새 키로
    L.order = L.order.map((k) => alias.get(k) ?? k);
    L.blocks = new Map([...L.blocks].map(([k, v]) => [alias.get(k) ?? k, v]));
    L.byText = new Map([...L.byText].map(([k, v]) => [alias.get(k) ?? k, v]));
    L.cells = new Map([...L.cells].map(([k, v]) => [alias.get(k) ?? k, v]));
    L.post = new Map([...L.post].map(([k, v]) => [alias.get(k) ?? k, v]));
    if (L.first !== chats[0]) L.first = chats[0];
  }
  L.byText.set(cur, textKey(list[lu]));
  const size = () => [...L.blocks].reduce((n, [k, v]) => n + (k === cur ? 0 : v.length), 0);
  // 로어북 칸은 한도를 따로(CELL_MAX) — 같이 세면 로어북이 큰 프리셋에서 몇 턴마다 새로 시작해 그 턴 캐시가 통째로 깨졌다
  // 신고 #369: 직전 요청에도 그대로 있던 줄은 같은 이름표의 다른 값이 사라져도 바뀐 값으로 보지 않는다.
  // 기록을 없애거나 되감았다면 남은 블럭만으로 다시 계산한다.
  const snapshot = L.tailLines;
  const previous = L.order.findLast((key) => key !== cur);
  let previousLines = null;
  if (snapshot && !reset && !pruned) {
    if (snapshot.key === cur) previousLines = snapshot.before;
    else if ((alias.get(snapshot.key) ?? snapshot.key) === previous) previousLines = snapshot.current;
  }
  const seen = () => sentLines([...L.blocks].filter(([k]) => k !== cur).map(([, v]) => v), previousLines);
  const currentLines = tailLines(tails);
  let text = freshText(tails, seen(), currentLines);
  // 12-12 #164: 첫 블럭(그 채팅의 기억·위키 전체)은 한도에서 뺀다. 큰 채팅은 첫 블럭만 약 6만 자라 두 번째 턴마다 한도를 넘어 새로 시작했고, 2턴에 한 번 대화 캐시가 통째로 깨졌다
  // → 한도는 첫 블럭 뒤로 '늘어난 글'만 센다(첫 블럭이 작은 채팅은 거의 그대로)
  const grown = () => { const past = [...L.blocks].filter(([k, v]) => k !== cur && v).map(([, v]) => v.length); return past.length ? size() - past[0] + text.length : 0; };
  // 12-15 허브 깨짐 기록: 로어북·인물 설명을 옮겨 오는 채팅은 한 턴에 새 글이 3~6만 자라 4턴째에 한도(9만 자)를 넘어 통째로 새로 시작했다(새 기록 11건, 그 턴 0%).
  // 쌓인 글은 캐시 값(약 10%)으로 나가므로, 한도를 이번 요청의 원래 크기만큼(최대 3배) 넓혀 새로 시작을 드물게 한다. 작은 요청은 예전 그대로
  // 12-15 되돌림(허브 통계: 캐싱 0.1.12부터 평균 입력 +30%, 안 캐시된 입력 +45~90%): 쌓인 글은 캐시 값으로 나간다고 봤지만 실제로는 Gemini 4 턴의 약 30%가
  // 서버 쪽에서 캐시를 못 써 쌓인 글까지 제값을 냈다 → 한도를 예전 고정값으로(기억 글 9만 자·로어북 칸 20만 자)
  // 12-23 학습기(engine/cachelearn.js): 한도를 넘었을 때만, 이 채팅에서 서버가 캐시를 얼마나 써 주는지 잰 값으로 더 쌓는 게 싼지 본다
  const capAt = (min, n, more = 0, soft = false) => { if (!capOf || n <= min) return min; const base = list.reduce((s, m) => s + (typeof m?.content === "string" ? m.content.length : 0), 0), turns = Math.max(1, L.order.filter((k) => k !== cur).length - 1 + more); return Math.max(min, Number(capOf({ base, grown: n, turns, min, ...(soft ? { soft } : {}) })) || min); };
  const all = grown() + extra, cap = capAt(L.maxChars, all);   // extra: 자동 맞춤이 쌓은 글 — 따로 재면 한쪽이 비워도 다른 쪽이 옛 글을 계속 붙들었다
  // 12-15 허브 기록 #334: 내 말 뒤에 매 턴 같은 큰 프리필(8,800 크기)을 붙이는 모듈은 Gemini 4가 직전 요청 전체를 요구해 지난 턴마다 다시 넣어야 하고,
  // 그래서 3턴 만에 로어북 칸 한도(20만 자)를 넘어 통째로 새로 시작했다 → 로어북 칸 한도도 요청 크기에 맞춰 최대 3배까지(쌓인 칸은 캐시 값으로 나간다)
  const cellCap = capAt(CELL_MAX, cellsLen(L, cur));
  const overBlocks = all > cap, overCells = cellsLen(L, cur) > cellCap;
  { const cl = cellsLen(L, cur), n = Math.max(1, L.order.filter((k) => k !== cur).length - 1); L.near = n >= 2 && (all + all / n > cap || cl + cl / n > cellCap);
    const G = L.grew?.key === cur ? L.grew : { key: cur, all, cl, add: L.grew ? [all - L.grew.all, ...L.grew.add].slice(0, 1) : [], cadd: L.grew ? [cl - L.grew.cl, ...L.grew.cadd].slice(0, 1) : [] }; L.grew = G; const step = (l) => Math.max(0, l[0] ?? 0), over = (x, min) => x > capAt(min, x, 1);
    L.next = n >= 2 && !overBlocks && !overCells && !due && (over(all + step(G.add), L.maxChars) || over(cl + step(G.cadd), CELL_MAX)); }   // 신고 #350 next: 다음 턴에 정말 넘는가 — 지난 턴에 늘어난 만큼 더하고, 한도도 다음 턴 값으로 본다(지금 한도로 보면 예고의 3분의 1만 맞았다)   // 12-26 다음 턴쯤 한도에 닿는가 — 옛 대화 자르기가 같은 턴에 겹치려고 본다
  // 12-26 되감기(engine/rewind.js): 한도를 넘으면 처음부터 다시 보내지 않고, 덜 쌓였던 앞 턴의 요청으로 돌아가 거기서 이어 붙인다. rewind: 돌아갈 수 있는 앞 요청 [{ key, extra }] (최근 것부터)
  //   그 뒤 턴에 붙인 글은 버리고, 아직 맞는 줄은 이번 블럭에 다시 담긴다(freshText가 남은 블럭에 없는 줄을 모두 싣는다)
  //   어디로 돌아갈지(또는 새로 시작할지)는 한 턴 평균 비용으로 고른다: 이번 턴에 더 내는 값 ÷ 다음 한도까지 갈 턴 수 + 그동안 쌓인 글을 캐시 값으로 읽는 값(engine/rewind.js perTurn)
  const backTo = (price = null) => {
    if (!rewind?.length) return null; const len = (m) => (typeof m?.content === "string" ? m.content.length : 0), base = list.reduce((n, m) => n + len(m), 0), turns = Math.max(1, L.order.filter((k) => k !== cur).length - 1), cl0 = cellsLen(L, cur), room = { cap, cellCap, g: all / turns, gc: cl0 / turns };
    let best = null; for (const c of rewind) { const at = alias.get(c.key) ?? c.key, i = L.order.indexOf(at), keep = i >= 0 ? L.order.slice(0, i + 1).filter((k) => k !== cur) : [], gone = L.order.filter((k) => k !== cur && !keep.includes(k)); if (!keep.length || (!gone.length && !((c.extra ?? 0) < extra))) continue;
      const B = keep.map((k) => L.blocks.get(k)).filter(Boolean), t = freshText(tails, sentLines(B)), n = (B.length ? B.reduce((x, v) => x + v.length, 0) - B[0].length + t.length : 0) + (c.extra ?? 0), cl = cellsLen({ ...L, cells: new Map([...L.cells].filter(([k]) => keep.includes(k))), post: new Map([...L.post].filter(([k]) => keep.includes(k))) }, cur);
      if (Math.max(n / cap, cl / cellCap) > CAP_MOST) continue; const j = list.findIndex((m) => isChat(m) && keyOf(m) === at), fresh = (j < 0 ? base : list.slice(j + 1).reduce((x, m) => x + len(m), 0)) + t.length, one = { ...room, base, n, cl, fresh, all: base + n + cl, p: c.p ?? 0.8 }, cost = (price ?? perTurn)(one);
      if (!(best?.cost <= cost)) best = { key: c.key, gone, text: t, n, cl, cost }; }
    if (price) return best; const read = 0.1 * base;   // 어느 쪽이든 매 턴 읽는 몫까지 더해 견준다
    return best && best.cost + read <= (perTurn({ ...room, n: 0, cl: 0, fresh: base + freshText(tails, sentLines([])).length, all: base, p: 1 }) + read) * REWIND_BIAS ? best : null; };
  // 12-26 오래(60분 넘게) 쉬었지만 캐시가 남았다고 본 턴(rest: { p 남았을 확률, min 쉰 분 }): 그대로 이어 가기와 덜 쌓였던 앞 요청으로 돌아가기 가운데 앞으로 REST_AHEAD턴 동안 싼 쪽(engine/rewind.js ahead). 새로 시작할지는 그 앞에서 정한다(data/gemtail.js coldGo)
  const restPick = () => {
    const len = (m) => (typeof m?.content === "string" ? m.content.length : 0), base = list.reduce((n, m) => n + len(m), 0), turns = Math.max(1, L.order.filter((k) => k !== cur).length - 1), cl = cellsLen(L, cur), b = backTo(ahead); if (!b) return null;
    const prevU = list.slice(0, lu).findLastIndex(isChat), fresh = list.slice(Math.max(0, prevU)).reduce((x, m) => x + len(m), 0) + text.length;
    return b.cost < ahead({ cap, cellCap, g: all / turns, gc: cl / turns, base, n: all, cl, fresh, all: base + all + cl, p: rest.p }) ? b : null; };
  let rewound = null;
  // sure: 이 연결에서 되감은 턴에 캐시가 실제로 걸렸다 → 비워도 깨지지 않으니 한도까지 버티지 않고 가장 싼 때에 되감는다(입력이 준다)
  const full = overBlocks || overCells, early = !full && sure && !!rewind?.length && (all > capAt(L.maxChars, all, 0, true) || cellsLen(L, cur) > capAt(CELL_MAX, cellsLen(L, cur), 0, true));
  const rested = rest && !full && !due && L.order.some((k) => k !== cur) ? restPick() : null;
  if ((full || early || rested) && !due) { const b = rested ?? backTo(); if (b) { rewound = L.back = b.key; for (const k of b.gone) { L.blocks.delete(k); L.cells.delete(k); L.post.delete(k); L.byText.delete(k); L.full?.delete(k); } L.order = L.order.filter((k) => !b.gone.includes(k)); text = b.text; L.grew = { key: cur, all: b.n, cl: b.cl, add: [], cadd: [] }; L.near = L.next = false; why = rested ? `${rest.min}분 쉬고 와서 덜 쌓였던 앞 요청으로 돌아가 이어 붙임` : `쌓인 글이 한도를 넘어 덜 쌓였던 앞 요청으로 돌아가 이어 붙임`; } }
  else if ((L.near || L.next) && !due && backTo()) L.near = L.next = false;   // 되감으면 깨지지 않으니 새로 시작한다고 예고하지 않는다
  // 12-16 #218: 루네가 버그로 봤다. 한도를 넓혀도 비용은 같거나 늘어남(쌓인 글 값 vs 새로 시작 한 턴, 최적 간격 8~13턴·지금 약 7턴)
  if (!rewound && (overBlocks || overCells || due) && L.order.length) { reset = true; why = overBlocks || !overCells ? "쌓인 기억 글이 한도를 넘음(옮긴 로어북 항목 포함) — 일부러 새로 시작, 비용상 정상(몇 턴에 한 번 이 턴만 깨짐)" : "쌓인 로어북 글이 한도를 넘음 — 일부러 새로 시작, 비용상 정상(몇 턴에 한 번 이 턴만 깨짐)"; clear(L, chats[0], textKey(chatMsgs[0])); text = freshText(tails, seen()); L.byText.set(cur, textKey(list[lu])); }
  if (!reset && !rewound && dropped) why = `지난 턴 말 ${dropped}개를 요청에서 못 찾아 그 턴 글을 뺌`;   // 12-13 신고 #174: 예전엔 아무 이유도 안 남았다
  L.lastAdd = addKinds(text, cellsLen(L, cur));   // 12-16 #218: 이번 턴 블럭에 더한 글을 종류별 글자 수로만(진단·허브용, 글 없음)
  let block = text ? ([...L.blocks].some(([k, v]) => k !== cur && v) ? LEDGER_SHORT : LEDGER_HEAD) + text : "";
  if (!L.blocks.has(cur)) L.order.push(cur);
  // 12-15 허브 기록 #340: 같은 턴을 다시 보낼 때(내 말 고침·다시 생성) 이 턴 블럭을 새로 만들며 숫자 하나(시각·횟수 등)만 바뀌어 내 말보다 3만 토큰 앞에서 깨졌다
  // → 이미 보낸 이 턴 블럭과 숫자만 다르면 보낸 그대로 둔다(새로 시작한 턴은 제외)
  // 12-25: 그대로만 두니 날짜·호감도를 직접 고치고 다시 생성해도 옛 값이 갔다(주사위도 늘 같은 눈) → 보낸 글은 그대로, 바뀐 줄만 뒤에 덧붙인다(캐시는 보낸 글 끝까지 이어진다)
  { const sent = L.blocks.get(cur), was = sent && L.base?.key === cur ? sent.slice(0, L.base.len) : sent; L.base = null;
    if (!reset && was && block && was !== block && digitless(was) === digitless(block)) { L.base = { key: cur, len: was.length }; block = `${was}\n\n${UPDATED}\n${changedLines(was, block).join("\n")}`; } }
  L.blocks.set(cur, block);
  L.tailLines = { key: cur, before: reset || rewound ? null : previousLines, current: currentLines };
  // 시험(cellDiff, 기본 꺼짐): 지난 턴에 보낸 칸이 이 요청 안에 남아 있으면 바뀐 줄·빠진 줄만 보낸다. 새로 시작했으면 L.full이 비어 전체가 나간다
  L.diffed = 0; if (!cellDiff) L.full = new Map();   // 껐다 켜면 옛 상태와 비교하지 않게 비운다
  if (cells && cellDiff) {
    L.full ??= new Map(); const now = [], kept = (k) => [...(L.cells.get(k) ?? []), ...(L.post.get(k) ?? [])].map((c) => c.content);
    const bases = [...L.full].filter(([k]) => k !== cur && L.order.includes(k)).reverse().flatMap(([k, v]) => v.filter((x) => kept(k).some((c) => c === x.sent)));
    list.forEach((m, i) => {
      if (!(i > end && i !== lu && m?.role === "user" && typeof m.content === "string") || isChat(m) || tagCell(m) || (WRAP.test(m.content) && !selfWrapped(m.content))) return;
      const base = bases.find((b) => sharedShare(b.text, m.content) >= 0.6);   // 늘 가장 최근 상태와만 비교
      // 지난번과 똑같은 글: 전에 바뀐 적이 있는 글이면 '바뀐 것 없음'만, 한 번도 안 바뀐 글은 통째로(고정 지침 옮기기가 맡는다)
      const d = base && (base.text !== m.content || base.sent !== base.text) ? diffCell(base.text, base.anchor, m.content) : null;
      now.push({ text: m.content, sent: d ?? m.content, anchor: d ? base.anchor : firstLine(m.content) });
      if (d) L.diffed++; if (d) list[i] = { ...m, content: d };
    });
    L.full.delete(cur); L.full.set(cur, now); for (const k of [...L.full.keys()].slice(0, -12)) L.full.delete(k);
  }
  // 칸 → [제자리에 남길 글, 옮길 지침 글]. 감싸개 태그로 시작하는 칸은 태그만 남기고 뒤 글을 옮긴다(12-01: </Current Input> Warning·</Others Info> Note)
  // 12-12 #164(사용자 결정): 대화 뒤의 고정 system 지침(프리셋·로어북)도 user 지침처럼 대화 앞으로 옮긴다. 역할·글자·서로의 순서는 그대로.
  // 합이 봐주는 끝(약 2천 토큰)에 가까울 때만 — 작으면 캐시에 영향이 없어 제자리. 맨 앞 시스템 글(i <= end)·Dusk 글·그림이나 캐시 지점이 달린 칸·한쪽만 열린 태그 칸은 안 옮긴다
  const sysCell = (m, i) => cells && fixedFront && i > end && i !== lu && m?.role === "system" && typeof m.content === "string" && !!m.content.trim() && !isChat(m) && !m.cachePoint && !m.multimodals?.length
    && !/^\s*(\[Dusk|<!-- RISUPOT_)/.test(m.content) && (!WRAP.test(m.content) || selfWrapped(m.content));
  let sysBig = false;   // 아래에서 정한다(고정 지침 기록을 본 뒤)
  const parts = (m, i) => {
    if (typeof m?.content === "string" && m.content.startsWith(DIFF_HEAD)) return null;   // 바뀐 줄 글은 고정 지침이 아니다(같은 게 3턴 이어지면 맨 앞으로 옮겨져 본 글보다 먼저 나갔다)
    if (sysCell(m, i)) return sysBig || movedBefore.has(m.content) ? ["", m.content] : null;
    if (!(i > end && i !== lu && m?.role === "user" && typeof m.content === "string" && !isChat(m))) return null;
    if (selfWrapped(m.content)) return m.content.length >= STATIC_MIN ? ["", m.content] : null;   // 12-09: <Rules>…</Rules>처럼 스스로 닫힌 블록은 옮겨도 구조가 안 깨진다
    const w = m.content.match(/^(\s*<(?!!--[^<>\n]*(?:START|BEGIN|END)\s*-->)\/?[^<>\n]{1,40}>)([\s\S]*)$/);
    if (w) { const body = w[2].replace(/^\s+/, ""); return body.length >= STATIC_MIN / 2 && !/<\/?[^<>\n]{1,40}>\s*$/.test(body) ? [w[1].trim(), body] : null; }
    return m.content.length >= STATIC_MIN && !WRAP.test(m.content) ? ["", m.content] : null;
  };
  // 12-09 리롤: 같은 턴을 다시 보내면 방금 보낸 요청과 비교해 로어북 칸이 '고정 지침'으로 보여 대화 앞으로 옮겨졌다(그 턴·다음 턴 캐시가 깨짐)
  // → 고정 지침·뒤 칸 비교는 늘 '지난 턴' 기준: 턴이 시작될 때 찍어 둔 값을 리롤에도 그대로 쓴다
  if (L.turn?.key !== cur) L.turn = { key: cur, postSig: L.turn?.postSigNow ?? L.postSig ?? null, statics: [...(L.statics ?? [])], after: L.after ?? null, boxes: L.boxes ?? null, runs: [...(L.runs ?? new Map())], moved: [...(L.moved ?? (L.runs ? [] : L.statics ?? []))], demote: L.demote ?? 0 };   // 예전 장부(옮긴 기록 없음): 예전 방식대로 지난 턴 지침은 옮긴 것으로
  const prevStatics = new Set(L.turn.statics), split = new Map(), movedBefore = new Set(L.turn.moved ?? []);
  sysBig = list.reduce((n, m, i) => n + (sysCell(m, i) ? estTok(m.content) : 0), 0) >= POST_MIN_TOK;
  list.forEach((m, i) => { const p = parts(m, i); if (p) split.set(i, p); });
  // 12-10 캐시(시뮬 postVar): 대화 앞으로 옮긴 지침이 바뀌면(가끔 달라지는 프리셋 뒤 지침·켜졌다 꺼지는 로어북) 앞에서 빠지는 턴과 다시 옮기는 턴, 두 번 대화 전체가 깨졌다
  // → 새로 옮기는 건 STATIC_RUN턴 연속 같을 때만, 한 번 옮긴 건 같은 동안 계속. 옮긴 지침이 바뀐 일이 STATIC_FLAP번이면 이 채팅에선 더 옮기지 않는다(깨짐 횟수에 상한)
  const runs0 = new Map(L.turn.runs ?? []), moved0 = new Set(L.turn.moved ?? []), texts = new Set([...split.values()].map((p) => p[1]));
  const runs = new Map([...texts].map((t) => [t, (runs0.get(t) ?? (prevStatics.has(t) ? 1 : 0)) + 1]));
  // 설정(fixedFront)을 꺼서 제자리로 돌아간 글은 '바뀐 것'으로 세지 않는다 — 요청에 글이 그대로 있으면 사라진 게 아님
  const here = new Set(list.map((m) => m?.content)), vanished = [...moved0].filter((t) => !texts.has(t) && !here.has(t));
  const demote = (L.turn.demote ?? 0) + (vanished.length ? 1 : 0);
  // known: 이 봇의 다른 채팅에서 배운 지문. 이 채팅의 첫 턴(리롤 포함)에만 쓴다 — 중간에 옮기면 그 턴 캐시가 깨지므로
  if (L.turn.first == null) L.turn.first = !L.runs && L.order.length <= 2;   // 12-14: 첫 턴도 기록하므로(firstTurn) 둘까지
  const known = fixedFront && L.turn.first && L.known?.size ? L.known : null;
  const moving = new Set([...split].filter(([, p]) => moved0.has(p[1]) || known?.has(staticKey(p[1])) || ((runs.get(p[1]) ?? 0) >= staticRun && demote < STATIC_FLAP)).map(([i]) => i));
  L.gone = vanished.map(staticKey);
  L.statics = texts; L.runs = runs; L.demote = demote; L.moved = new Set([...moving].map((i) => split.get(i)[1]));
  let front = list.findIndex(isChat); while (front > 0 && tagCell(list[front - 1])) front--;
  // 12-09 Gemini 4 캐시: 대화 뒤(감싸개 닫는 칸 뒤)에서 매 턴 바뀌는 user 칸은 이번 턴부터 Dusk 블럭 바로 뒤로 올린다. 예전엔 제자리라
  // 이어붙이기 기억(keepCells)이 감싸개 태그에서 멈춰 못 담았고, 그 칸들이 직전 요청의 갈라진 뒤 부분으로 남아 Gemini 4가 봐주는 끝(약 2천 토큰)을 넘겼다.
  // 감싸개 태그 칸·열기만 한 칸은 제자리, 태그+글 칸은 태그만 제자리에 두고 글을 올린다.
  const liftOf = (m, i, moveSet) => {
    if (!(i > end && i < lu && m?.role === "user" && typeof m.content === "string" && !isChat(m)) || moveSet.has(i) || tagCell(m) || !m.content.trim()) return null;
    if (!prevAfter || prevAfter.has(m.content)) return null;   // 지난 턴과 같은 칸은 제자리(올리면 지난 턴 자리마다 쌓인다). 첫 턴은 비교할 게 없어 그대로
    if (selfWrapped(m.content)) return ["", m.content];
    const w = m.content.match(/^(\s*<(?!!--[^<>\n]*(?:START|BEGIN|END)\s*-->)\/?[^<>\n]{1,40}>)([\s\S]*)$/);
    if (w) { const body = w[2].replace(/^\s+/, ""); return body && !/<\/?[^<>\n]{1,40}>\s*$/.test(body) ? [w[1].trim(), body] : null; }
    return WRAP.test(m.content) ? null : ["", m.content];
  };
  const prevAfter = L.turn.after ? new Set(L.turn.after) : null;
  // 12-10: 마지막 대화와 내 말 사이에 감싸개 태그(</Past conversations>·<Current Input> 등)가 있으면 내 말이 다음 턴에 대화 기록 안으로 옮겨져 직전 요청이 앞부분이 될 수 없다 → 내 말 뒤 칸 기억도 쓸모없음
  const plainTail = list.slice(end + 1, lu).every((m) => m?.role === "user" && typeof m.content === "string" && !tagCell(m) && !(WRAP.test(m.content) && !selfWrapped(m.content)));
  // 12-10 Gemini 4 + 감싸개 프리셋(설정 liftPost, 기본 꺼짐): 내 말 뒤에 매 턴 바뀌는 큰 user 칸은 다시 넣어도 감싸개 때문에 직전 요청이 앞부분이 못 돼 매 턴 캐시 0이었다
  // → 그 칸을 Dusk 블럭 바로 뒤(대화 기록 끝, 내 말 앞)로 올린다. 그러면 keepCells가 기억해 다음 턴 같은 자리에 다시 넣는다. 끄면(liftPost=false) 제자리
  const postIdx = list.map((m, i) => (i > lu && m?.role === "user" && typeof m.content === "string" && m.content.trim() && !isChat(m) && !tagCell(m) && !(WRAP.test(m.content) && !selfWrapped(m.content)) ? i : -1)).filter((i) => i >= 0);
  // 12-12 #162(소악마): '</Current Input> + 지침'처럼 닫는 태그로 시작하는 칸은 태그만 제자리에 두고 뒤 글을 옮긴다(앞쪽 liftOf와 같은 방식)
  const postSplit = new Map();
  if (!plainTail) list.forEach((m, i) => { if (i <= lu || m?.role !== "user" || typeof m.content !== "string" || isChat(m) || tagCell(m) || postIdx.includes(i)) return;
    const w = m.content.match(/^(\s*<\/[^<>\n]{1,40}>)([\s\S]*)$/), body = w?.[2].replace(/^\s+/, ""); if (body && !/<\/?[^<>\n]{1,40}>\s*$/.test(body)) { postSplit.set(i, [w[1].trim(), body]); postIdx.push(i); } });
  postIdx.sort((a, b) => a - b);
  const postSigNow = postIdx.map((i) => postSplit.get(i)?.[1] ?? list[i].content).join("\u0000");
  L.turn.postSigNow = postSigNow; L.postSig = postSigNow;
  // 12-26 liftNow: 새로 시작한 턴의 내 말을 고쳐 다시 보냈다. 되감을 앞 요청이 없는데 내 말 뒤에 큰 지침이 남아 있으면, 고칠 때마다 직전 요청이 못 이어져 0%였다(모의 6번: 10번 연속)
  //   → 이 턴만 그 지침을 내 말 앞에 둔다. 옮기고도 뒤에 봐주는 끝(약 2,050토큰)보다 많이 남으면 소용없으니 그대로 둔다
  const restPost = list.reduce((n, m, i) => (i > lu && !postIdx.includes(i) && typeof m?.content === "string" ? n + estTok(m.content) : n), 0), liftEdit = liftNow && liftPost && restPost <= 1500;
  const stuckCase = cells && postIdx.length > 0 && estTok(postSigNow) >= POST_MIN_TOK && (liftEdit || (!plainTail && (L.turn.postSig ?? null) !== postSigNow));
  // 12-10 사용자 결정: 옮기기는 설정(기본 꺼짐). 꺼져 있으면 '캐시가 안 맞는 이유'만 알린다(postStuck = 그 칸 토큰 어림)
  const postStuck = stuckCase && !liftPost ? Math.round(estTok(postSigNow)) : 0;
  let liftPostSet = new Set(stuckCase && liftPost ? postIdx.filter((i) => !moving.has(i)) : []);
  // 12-12 #162: 내 말 뒤에 대화가 아닌 assistant 칸(프리필)이 있는 프리셋 — 뒤 지침이 앞으로 가면 요청이 프리필로 끝난다
  const prefillAt = list.findLastIndex((m, i) => i > lu && m?.role === "assistant" && !isChat(m));
  L.after = list.filter((m, i) => i > end && i < lu && m?.role === "user" && typeof m.content === "string" && !isChat(m)).map((m) => m.content);
  const build = (moveSet) => {
    const lifts = new Map(); list.forEach((m, i) => { const p = liftOf(m, i, moveSet); if (p) lifts.set(i, p); });
    const movedTexts = new Set([...moveSet].map((j) => split.get(j)[1]));   // 이번 턴 대화 앞으로 실제로 옮긴 글
    const out = [];
    list.forEach((m, i) => {
      if (i === front) for (const j of moveSet) out.push({ role: list[j].role, content: split.get(j)[1] });
      if (moveSet.has(i)) { const keep = split.get(i)[0]; if (keep) out.push({ ...m, content: keep }); return; }
      if (lifts.has(i)) { const keep = lifts.get(i)[0]; if (keep) out.push({ ...m, content: keep }); return; }
      if (liftPostSet.has(i)) { const keep = postSplit.get(i)?.[0]; if (keep) out.push({ ...m, content: keep }); return; }
      // 지난 턴 칸을 다시 넣을 때, 그 뒤 고정 지침으로 대화 앞에 옮겨진 글은 빼서 두 번 들어가지 않게
      if (i < lu && isChat(m) && m.role === "user") { const b = L.blocks.get(keyOf(m)); if (b) out.push({ role: "user", content: b }); for (const c of L.cells.get(keyOf(m)) ?? []) if (!movedTexts.has(c.content)) out.push(copyCell(c)); }
      out.push(m);
      if (i < lu && isChat(m) && m.role === "user") { const pc = L.post.get(keyOf(m)) ?? []; const preMoved = pc.some((c) => c.pre && movedTexts.has(c.content));   // 프리필 묶음은 통째로(일부만 빼면 assistant가 겹쳐 다시 어긋남), 그 지침이 대화 앞으로 옮겨진 고정 지침이면 통째로 뺀다
        for (const c of pc) if (c.pre ? !preMoved : !movedTexts.has(c.content)) out.push(copyCell(c)); }   // 12-10: 그 턴 내 말 뒤에 보냈던 칸
      if (i === end) { if (block) out.push({ role: "user", content: block }); for (const [, p] of lifts) out.push({ role: "user", content: p[1] }); for (const j of liftPostSet) out.push({ role: "user", content: postSplit.get(j)?.[1] ?? list[j].content }); }
    });
    return out;
  };
  const lastRole = (arr) => arr.filter((m) => m?.role !== "system").at(-1)?.role;
  let out = build(moving);
  // 12-12 #162: 예전엔 ① 고정 지침이면 옮긴 지침 전체를 끝에 한 번 더 붙여(매 턴 약 5천 토큰 두 번) ② 바뀌는 지침이면 '앞으로 옮기기'를 켜도 취소해, 둘 다 Gemini 4 캐시가 매 턴 0이었다
  // → 프리필 뒤가 비면 짧은 한 줄만 끝에 둔다. 지침 글은 앞쪽에 그대로 있다
  if (prefillAt >= 0 && lastRole(out) === "assistant" && lastRole(src) === "user" && (moving.size || liftPostSet.size)) out = [...out, { role: "user", content: END_LINE }];
  if (liftPostSet.size && lastRole(out) === "assistant" && lastRole(src) !== "assistant") { liftPostSet = new Set(); out = build(moving); }   // 올린 뒤 끝이 assistant면(Gemini 400) 올리지 않는다
  // 신고 #64: Gemini는 마지막 칸이 assistant면 400(invalid_message_role)을 낸다. 원래 요청은 user로 끝났는데
  // 지침을 앞으로 옮겨서 끝이 assistant가 되면, 옮기기를 하지 않은 모양으로 다시 만든다.
  // 12-10 이어쓰기(끝에서 두 번째가 assistant): 예전엔 옮기기를 통째로 취소해 그 턴 대화 앞에서 고정 지침이 빠졌다가 다음 턴 다시 들어가며 두 번 깨졌다
  // (출력량 다짐이 맨 끝에 붙던 버그가 가려 왔음) → 앞으로 옮긴 건 그대로 두고, 마지막 assistant 뒤에 있던 지침은 끝에도 한 번 더 둬서 user로 끝나게 한다(그 턴만 두 번 들어감)
  if (moving.size && lastRole(out) === "assistant" && lastRole(src) !== "assistant") {
    const la = list.findLastIndex((m) => m?.role === "assistant"), tailCopy = [...moving].filter((j) => j > la && list[j].role === "user").sort((a, b) => a - b).map((j) => ({ role: "user", content: split.get(j)[1] }));
    if (tailCopy.length) { const fixed = [...out, ...tailCopy]; if (cells) { keepCells(L, cur, fixed, list[end], list[lu], block); keepPost(L, cur, fixed, list[lu], plainTail); } return { messages: fixed, reset, why, postStuck }; }
    L.statics = prevStatics; L.moved = new Set();
    const safe = wikiUp(build(new Set()), list[lu]);
    if (cells) { keepCells(L, cur, safe, list[end], list[lu], block); keepPost(L, cur, safe, list[lu], plainTail); }
    return { messages: safe, reset, why, postStuck, add: L.lastAdd };
  }
  let wide = false, boxStuck = 0;
  out = wikiUp(out, list[lu]);
  if (cells) { keepCells(L, cur, out, list[end], list[lu], block); keepPost(L, cur, out, list[lu], plainTail); // 고정 지침이 대화 앞으로 옮겨지기 전(첫 STATIC_RUN턴, 이번 턴까지 모인 칸이 아직 후보일 때)은 어차피 깨지므로 쌓지 않는다
    const waiting = [...split].some(([i, p]) => !moving.has(i) && demote < STATIC_FLAP && L.order.length <= staticRun && (runs.get(p[1]) ?? 0) === L.order.length - (L.order.length > 1 ? 1 : 0));
    if (!waiting) wide = keepWide(L, cur, out, list[end], list[lu], block);
    if (!waiting && !wide && plainTail) { const b = boxUp(L, cur, out, list[end], list[lu], block);
      if (b && liftPost) { out = b.messages; L.boxed = new Set(b.boxes); if (L.turn?.boxes) L.boxOn = true; keepCells(L, cur, out, list[end], list[lu], block); keepPost(L, cur, out, list[lu], plainTail); L.boxed = null; } else if (b) boxStuck = b.left; } }
  return { messages: out, reset, why, add: L.lastAdd, postStuck: wide ? 0 : postStuck || boxStuck, ...(wide ? { wide } : {}), left: leftCells(L, cur, out, list[end], list[lu], block) };
}
// 신고 #314: 내 말 뒤 위키(인물 위키·디렉터 노트, 매 턴 바뀌는 큰 user 칸)가 프리셋의 뒤 지침(system·프리필) 다음에 있으면,
// 다음 턴엔 keepPost가 그 위키만 내 말 바로 뒤에 다시 넣어 '내 말 → 뒤 지침' 자리부터 갈라졌다(뒤 지침 + 위키 3~4천 토큰이 봐주는 끝 약 2,050을 넘어 매 턴 캐시 2%).
// → 이번 요청에서도 그 위키를 내 말 바로 뒤로 올려, 다음 턴 다시 넣는 자리와 같게 한다. 글·역할은 그대로, 끝이 assistant가 되면 하지 않는다
const WIKI_CELL = /^\s*<!-- RISUPOT_(WIKI_REFERENCE|DIRECTOR_NOTE)_START -->/;
export function wikiUp(out, luMsg) {
  const u = out.indexOf(luMsg); if (u < 0) return out;
  const isW = (m) => m?.role === "user" && typeof m.content === "string" && WIKI_CELL.test(m.content) && !isChat(m);
  const after = out.slice(u + 1), first = after.findIndex(isW); if (first <= 0) return out;   // 위키가 없거나 이미 내 말 바로 뒤
  const wiki = after.filter(isW), rest = after.filter((m) => !isW(m)); if (!rest.length) return out;
  const next = [...out.slice(0, u + 1), ...wiki, ...rest];
  return next.filter((m) => m?.role !== "system").at(-1)?.role === "assistant" ? out : next;
}
// 진단(글 없이 모양만): 다음 턴에 자리가 밀려 새로 처리될 칸들 — 역할 · 대략 토큰 · 태그 모양(tag=태그만, wrap=한쪽 태그, box=스스로 닫힘) · 내 말 앞(<)/뒤(>)
function leftCells(L, cur, out, endMsg, luMsg, block) {
  const e = out.indexOf(endMsg), u = out.indexOf(luMsg), kept = (L.cells?.get(cur) ?? []).length + (block ? 1 : 0), post = (L.post?.get(cur) ?? []).length > 0;
  if (e < 0 || u < 0) return [];
  return out.map((m, i) => [m, i]).slice(e + 1 + kept).filter(([m, i]) => i !== u && !(post && i > u) && typeof m?.content === "string" && m.content.trim())
    .map(([m, i]) => `${i < u ? "<" : ">"}${String(m.role)[0]}${Math.round(estTok(m.content))}${tagCell(m) ? "tag" : selfWrapped(m.content) ? "box" : WRAP.test(m.content) ? "wrap" : ""}`);
}

// 12-14 채팅 첫 턴(앞 대화가 없음): 예전엔 아무것도 기억하지 않아, 첫 턴에 보낸 Dusk 글·뒤 지침이 둘째 턴에 그 자리에서 빠지고 캐시가 깨졌다
// → 첫 턴도 다른 턴과 같은 블럭 모양으로 내 말 바로 앞에 보내고 기억한다(모양이 같아야 실패 뒤 다시 불린 요청도 알아본다). 고정 지침 옮기기·칸 올리기는 둘째 턴부터.
// 내 말이 감싸개 태그 안이면 다음 턴에 자리가 달라지므로 하지 않는다. 이미 여러 턴이 쌓인 장부는 건드리지 않는다. 안 하면 null(→ 받은 그대로)
function firstTurn(L, src, list, tails, u) {
  if (L.order.length > 1) return null;
  const at = src.indexOf(u), from = src.findIndex((m) => isTail(m) || isBlock(m)); if (from >= 0 && !src.slice(from, at).every((m) => isTail(m) || isBlock(m))) return null;
  // 내 말 바로 앞의 다른 Dusk 칸(출력량 다짐 등)은 다른 턴처럼 블럭 뒤에 두고 cells로 기억한다. 그 앞의 프리셋 칸은 다음 턴에도 앞에 남는지 알 수 없어 그대로 둔다
  const i = list.indexOf(u); let d = i; while (d > 0 && list[d - 1]?.role === "user" && typeof list[d - 1].content === "string" && /^\[Dusk/.test(list[d - 1].content)) d--;
  const prev = list[d - 1]; if (prev?.role === "user" && typeof prev.content === "string" && (tagCell(prev) || (WRAP.test(prev.content) && !selfWrapped(prev.content)))) return null;
  const k = keyOf(u), text = freshText(tails, sentLines([])), block = text ? LEDGER_HEAD + text : "";
  L.byText ??= new Map(); L.cells ??= new Map(); L.post ??= new Map();
  clear(L, k, textKey(u)); L.order = [k]; L.byText.set(k, textKey(u)); L.blocks.set(k, block); L.tailLines = { key: k, before: null, current: tailLines(tails) }; L.boxes = list.slice(i + 1).filter((m) => typeof m?.content === "string" && selfWrapped(m.content)).map((m) => m.content);   // 둘째 턴이 '바뀐 상자'인지 안다(신고 #329)
  if (d < i) L.cells.set(k, list.slice(d, i).map(copyCell));
  const out = [...list.slice(0, d), ...(block ? [{ role: "user", content: block }] : []), ...list.slice(d)];
  keepPost(L, k, out, u, true);
  // 뒤 칸 가운데 기억 못 하는 것(system 지침 등)이 크면 어차피 둘째 턴이 못 이어진다 → 쌓지 않는다(입력만 는다)
  { const kept = new Set((L.post.get(k) ?? []).map((c) => c.content)), lost = list.slice(i + 1).reduce((n, m) => n + (typeof m?.content === "string" && !kept.has(m.content) ? estTok(m.content) : 0), 0); if (lost >= POST_MIN_TOK) { L.post.delete(k); L.postSig = null; } }   // postSig를 비워 둘째 턴이 예전처럼 '처음 본 턴'으로 기억하게
  return out;
}

// 이번 턴: 마지막 대화 칸(+ Dusk 블럭) 뒤 ~ 내 말 앞 사이에 실제로 보낸 칸들을 기억
function keepCells(L, cur, out, endMsg, luMsg, block) {
  const e = out.indexOf(endMsg), u = out.indexOf(luMsg); if (e < 0 || u <= e) { L.cells.delete(cur); return; }
  let a = e + 1; if (block && out[a]?.content === block) a++;
  // Dusk 블럭 바로 뒤로 이어진 일반 user 칸만(감싸개 태그·system 칸을 만나면 멈춤 — 대화 감싸개 구조를 옛 자리에 끼우지 않게)
  const cells = [];
  for (const m of out.slice(a, u)) { if ((m?.role !== "user" && !(m?.role === "assistant" && L.boxed?.has(m.content))) || typeof m.content !== "string" || (WRAP.test(m.content) && !selfWrapped(m.content)) || tagCell(m) || isChat(m)) break; cells.push(copyCell(m)); }
  if (cells.length) L.cells.set(cur, cells); else L.cells.delete(cur);
}
// 12-10 Gemini 4(시뮬 bigPostVar): 내 말 뒤에 매 턴 바뀌는 큰 user 칸(깊이 0 상태 로어북 등)이 있으면 직전 요청의 갈라진 뒤가 봐주는 끝(약 2천 토큰)을 넘어 매 턴 캐시 0이었다
// → 그 턴 내 말 뒤에 보낸 일반 user 칸을 기억했다가 다음 턴부터 그 말 바로 뒤에 보낸 그대로 다시 넣는다(마지막 말 앞 칸 keepCells와 같은 방식·같은 한도). 감싸개 태그 칸은 빼고
// 12-12 신고 #156·#158·#162: 프리셋이 '내 말 → 짧은 assistant 프리필 → 큰 지침 user 칸'으로 끝나면, 다음 턴엔 그 프리필 자리에 실제 답이 와서
// 직전 요청의 프리필·뒤 지침(약 6천 토큰)이 매 턴 앞부분에서 빠졌다(Gemini 4 캐시 0, 캐시 맞춤·올리기 설정과 관계없이). 뒤 user 칸만 기억하면 프리필이 빠져 여전히 어긋남
// → 내 말 뒤에 assistant 칸이 있고 그 뒤에 user 칸이 이어지면, 내 말 뒤에 보낸 칸을 역할·글자 그대로(프리필 포함) 기억해 다음 턴부터 그 말 바로 뒤에 다시 넣는다.
// system 칸이 섞이면(연결에 따라 맨 앞으로 모임) 하지 않는다. 다시 넣을 땐 묶음 통째로 넣거나 뺀다
function prefillSeq(out, u) {
  const after = out.slice(u + 1).filter((m) => typeof m?.content === "string" ? m.content.trim() : true);
  if (!after.length || after.some((m) => (m?.role !== "user" && m?.role !== "assistant") || typeof m.content !== "string" || isChat(m) || isTail(m) || isBlock(m))) return null;
  const a = after.findIndex((m) => m.role === "assistant");
  if (a < 0 || !after.slice(a + 1).some((m) => m.role === "user") || after.at(-1).role !== "user") return null;
  return after.map((m) => ({ ...copyCell(m), pre: true }));
}
const postCells = (out, u) => out.slice(u + 1).filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim() && !isChat(m) && !isTail(m) && !isBlock(m)).map((m) => ({ ...copyCell(m), pre: true }));
// 배우기: 이 채팅은 내 말 뒤 칸을 크기와 관계없이 다시 넣는다. 마지막 턴 후보가 있으면 바로 올린다
export function learnPostAll(L) { if (!L || L.postAll) return false; L.postAll = true; const c = L.postCand; if (c && !L.post.has(c[0])) L.post.set(c[0], c[1]); L.postCand = null; return true; }
function keepPost(L, cur, out, luMsg, plain = true) {
  const u = out.indexOf(luMsg); if (u < 0 || !plain) { L.post.delete(cur); return; }
  // 12-16 후보: 배우기 전에도 마지막 턴의 내 말 뒤 칸을 하나만 기억해 둔다(요청엔 안 넣음) → 배우는 순간 올려, 배운 직후 턴이 또 깨지지 않게
  if (!L.postAll) { const all = postCells(out, u); L.postCand = all.length ? [cur, all] : null; }
  const pre = prefillSeq(out, u);
  // 매 턴 같은 칸이면 기억하지 않는다(시뮬 30턴: 같은 지침을 매 턴 대화 기록에 쌓으면 캐시가 걸려도 비용 +6%) — 바뀌는 칸만(비용 -68%, 캐시 1→28턴)
  if (pre) { const sig = pre.filter((c) => c.role === "user").map((c) => c.content).join("\u0000"), prev = L.turn?.postSig ?? null;   // 비교 값은 아래 예전 방식(user 칸만)과 같은 모양
    if (L.turn) L.turn.postSigNow = sig; L.postSig = sig;
    if (L.postAll || (estTok(sig) >= POST_MIN_TOK && prev !== sig)) L.post.set(cur, pre); else L.post.delete(cur); return; }
  // 12-16 배운 채팅(postAll): 끝에 붙는 assistant 프리필('No harms detected…'·<prewriting>)도 다음 턴엔 실제 답으로 바뀌어 깨졌다 → 내 말 뒤 칸을 역할 그대로 통째로 기억
  if (L.postAll) { const all = postCells(out, u);
    if (all.some((m) => m.role === "assistant")) { const sig = all.map((c) => c.content).join("\u0000"); if (L.turn) L.turn.postSigNow = sig; L.postSig = sig; L.post.set(cur, all); return; } }
  const cells = out.slice(u + 1).filter((m) => m?.role === "user" && typeof m.content === "string" && m.content.trim() && !isChat(m) && !isTail(m) && !isBlock(m) && !tagCell(m) && !(WRAP.test(m.content) && !selfWrapped(m.content))).map(copyCell);
  // 작거나(봐주는 끝 안) 매 턴 같은(고정 지침 → 대화 앞으로 옮김) 칸은 필요 없다 — 기억하면 같은 글이 대화 기록에 매 턴 쌓인다
  const sig = cells.map((c) => c.content).join("\u0000"), prev = L.turn?.postSig ?? null;
  if (L.turn) L.turn.postSigNow = sig; L.postSig = sig;   // 장부를 새로 시작하거나(turn 비움) 새로고침해도 지난 턴 값으로 비교
  const need = cells.length && (L.postAll || (estTok(sig) >= POST_MIN_TOK && prev !== sig));   // postAll: 이 채팅은 작은 꼬리에도 깨졌음(배운 값)   // 처음 본 턴도(다음 턴에 바로 필요)
  if (need) L.post.set(cur, cells); else L.post.delete(cur);
}
// 신고 #193(12-14): 내 말 앞뒤에 대화가 아닌 assistant 칸(확인 상자·프리필)이 있는 프리셋은 위 keepCells·keepPost가 그 칸에서 멈춘다. 평소엔 남는 글이 봐주는 끝(약 2천 토큰) 안이라 괜찮지만,
// 삽화 모듈처럼 마지막 내 말 끝에 긴 지침을 붙이는 것과 겹치면 넘어서 Gemini 4 캐시가 매 턴 0이었다 → 넘칠 때만 그 턴의 칸을 역할·글자 그대로 모두 기억한다(늘 하면 입력이 두 배쯤 는다).
// system·한쪽만 열린 태그·그림 칸이 섞이면 다시 넣어도 이어지지 않으므로 하지 않는다. 했으면 true
export const WIDE_TOK = 1950;   // estTok은 실제보다 조금 크게 잡으므로 2,050 바로 아래. 더 낮추면 이미 이어지던 채팅까지 쌓아 입력만 는다(모의 2.1만 → 4.3만)
function keepWide(L, cur, out, endMsg, luMsg, block) {
  const e = out.indexOf(endMsg), u = out.indexOf(luMsg); if (e < 0 || u <= e) return false;
  let a = e + 1; if (block && out[a]?.content === block) a++;
  const some = (m) => typeof m?.content !== "string" || !!m.content.trim(), mid = out.slice(a, u).filter(some), post = out.slice(u + 1).filter(some), all = [...mid, ...post];
  if (!all.some((m) => m?.role === "assistant") || post.at(-1)?.role === "assistant") return false;
  if (all.some((m) => (m?.role !== "user" && m?.role !== "assistant") || typeof m.content !== "string" || m.multimodals?.length || isChat(m) || isTail(m) || isBlock(m) || tagCell(m) || (WRAP.test(m.content) && !selfWrapped(m.content)))) return false;
  const sum = (l) => l.reduce((n, m) => n + estTok(m.content), 0), kept = L.cells.get(cur)?.length ?? 0, postKept = L.post.has(cur), postTok = postKept ? 0 : sum(post);
  const left = kept < mid.length ? sum(mid.slice(kept)) + (typeof luMsg.content === "string" ? estTok(luMsg.content) : 0) + sum(post) : postTok;
  if (left < WIDE_TOK) return false;
  if (mid.length) L.cells.set(cur, mid.map(copyCell));
  if (!postKept && postTok >= WIDE_TOK) L.post.set(cur, post.map((m) => ({ ...copyCell(m), pre: true })));
  return true;
}
// 신고 #329(12-24): 내 말 뒤에 매 턴 바뀌는 큰 상자(<상태>…</상태> 등, 3~4천 토큰)가 있고 그 앞뒤에 system 칸·한쪽만 열린 태그가 섞인 프리셋.
// 뒤 칸을 통째로 다시 넣을 수 없어(keepWide가 물러남) 상자가 봐주는 끝(약 2천 토큰)을 넘는 순간부터 매 턴 0%였다
// → 상자만 내 말 바로 앞(대화 끝)으로 올리고 역할·글자 그대로 기억한다. '내 말 뒤 바뀌는 글 앞으로'(liftPost)와 같은 설정을 따른다.
// 올려도 봐주는 끝 안으로 안 들어오거나, 처음부터 매 턴 같은 상자이거나, 끝이 assistant가 되면 하지 않는다. 한 번이라도 바뀐 상자면(boxOn) 안 바뀐 턴에도 올린다(안 그러면 그다음 턴이 깨진다). 반환 { messages, boxes, left } 또는 null
function boxUp(L, cur, out, endMsg, luMsg, block) {
  const e = out.indexOf(endMsg), u = out.indexOf(luMsg); if (e < 0 || u <= e) return null;
  let a = e + 1; if (block && out[a]?.content === block) a++; const kept = L.cells.get(cur)?.length ?? 0;
  const tok = (l) => l.reduce((n, m) => n + (typeof m?.content === "string" ? estTok(m.content) : 0), 0), some = (m) => typeof m?.content !== "string" || !!m.content.trim();
  if (out.slice(a + kept, u).some(some)) return null;   // 내 말 앞에서 이미 갈라지면 뒤를 옮겨도 소용없다
  const after = out.slice(u + 1), again = L.post.get(cur) ?? [];
  const isBox = (m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && !m.multimodals?.length && !m.cachePoint && !isChat(m) && !isTail(m) && !isBlock(m) && selfWrapped(m.content);
  const boxes = after.filter(isBox).map((m) => m.content), was = L.turn?.boxes ? new Set(L.turn.boxes) : null; L.boxes = boxes;
  let k = 0; while (k < again.length && after[k]?.role === again[k].role && after[k].content === again[k].content) k++;
  const left = tok(after.slice(k)); if (left < WIDE_TOK) return null;   // 다음 턴에 다시 넣는 칸(again)과 이어지는 데까지는 남는 글이 아니다
  const pick = new Set(); let rest = tok(after);
  for (const m of after.filter((m) => isBox(m) && (L.boxOn || !was?.has(m.content))).sort((x, y) => y.content.length - x.content.length)) { if (rest < WIDE_TOK) break; pick.add(m); rest -= estTok(m.content); }
  if (!pick.size || rest >= WIDE_TOK) return null;
  const stay = after.filter((m) => !pick.has(m)), last = (l) => l.filter((m) => m?.role !== "system").at(-1)?.role; if (last([luMsg, ...stay]) === "assistant" && last(after) !== "assistant") return null;
  const up = after.filter((m) => pick.has(m));
  return { messages: [...out.slice(0, u), ...up, luMsg, ...stay], boxes: up.map((m) => m.content), left: Math.round(left) };
}
// 새로고침 대비(12-01): 채팅별로 저장했다 되살린다. 모양이 이상하면 null(→ 새로 시작)
export const ledgerToJSON = (L) => ({ v: 1, first: L.first, firstT: L.firstT ?? null, order: [...L.order], blocks: [...L.blocks], maxChars: L.maxChars, base: L.base ?? null, statics: [...(L.statics ?? [])], byText: [...(L.byText ?? [])], cells: [...(L.cells ?? new Map())], after: L.after ?? null, boxes: L.boxes ?? null, boxOn: !!L.boxOn, turn: L.turn ?? null, runs: [...(L.runs ?? new Map())], moved: [...(L.moved ?? [])], demote: L.demote ?? 0, post: [...(L.post ?? new Map())], postSig: L.postSig ?? null, postAll: !!L.postAll, postCand: L.postCand ?? null });
const strs = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === "string") : null);
export function ledgerFromJSON(j) {
  if (!j || j.v !== 1 || !Array.isArray(j.order) || !Array.isArray(j.blocks)) return null;
  const ok = (a) => Array.isArray(a) && a.length === 2 && typeof a[0] === "string" && typeof a[1] === "string";
  if (!j.blocks.every(ok) || !j.order.every((k) => typeof k === "string")) return null;
  return { base: typeof j.base?.key === "string" && Number.isInteger(j.base.len) && j.base.len > 0 ? { key: j.base.key, len: j.base.len } : null, first: typeof j.first === "string" ? j.first : null, firstT: typeof j.firstT === "string" ? j.firstT : null, byText: new Map((Array.isArray(j.byText) ? j.byText : []).filter(ok)), order: j.order, blocks: new Map(j.blocks), maxChars: Number(j.maxChars) > 0 ? Number(j.maxChars) : 90000, statics: new Set((j.statics ?? []).filter((s) => typeof s === "string")), cells: new Map((Array.isArray(j.cells) ? j.cells : []).filter((x) => Array.isArray(x) && typeof x[0] === "string" && Array.isArray(x[1]) && x[1].every((c) => c && typeof c.content === "string" && typeof c.role === "string"))) , after: Array.isArray(j.after) ? j.after.filter((x) => typeof x === "string") : null, boxes: strs(j.boxes), boxOn: j.boxOn === true, turn: j.turn && typeof j.turn.key === "string" && Array.isArray(j.turn.statics) ? { key: j.turn.key, statics: j.turn.statics.filter((x) => typeof x === "string"), after: Array.isArray(j.turn.after) ? j.turn.after.filter((x) => typeof x === "string") : null, boxes: strs(j.turn.boxes), runs: (Array.isArray(j.turn.runs) ? j.turn.runs : []).filter((x) => Array.isArray(x) && typeof x[0] === "string" && Number.isFinite(x[1])), moved: Array.isArray(j.turn.moved) ? j.turn.moved.filter((x) => typeof x === "string") : j.turn.statics.filter((x) => typeof x === "string"), demote: Number(j.turn.demote) || 0, first: j.turn.first === true } : null,
    postSig: typeof j.postSig === "string" ? j.postSig : null, postAll: j.postAll === true, postCand: Array.isArray(j.postCand) && typeof j.postCand[0] === "string" && Array.isArray(j.postCand[1]) && j.postCand[1].every((c) => c && typeof c.content === "string" && typeof c.role === "string") ? j.postCand : null,
    post: new Map((Array.isArray(j.post) ? j.post : []).filter((x) => Array.isArray(x) && typeof x[0] === "string" && Array.isArray(x[1]) && x[1].every((c) => c && typeof c.content === "string" && typeof c.role === "string"))),
    ...(Array.isArray(j.runs) ? { runs: new Map(j.runs.filter((x) => Array.isArray(x) && typeof x[0] === "string" && Number.isFinite(x[1]))), moved: new Set((Array.isArray(j.moved) ? j.moved : []).filter((x) => typeof x === "string")), demote: Number(j.demote) || 0 } : {}) };
}

// 12-16 허브 깨짐 글(제공자 쪽으로 분류된 63건 중 23건): Gemini는 이어진 user 칸을 하나로 합친다 → 지난 턴 '내 말' 칸 끝에 붙어 있던 프리셋 꼬리(95~215자)가
// 다음 턴엔 새 내 말 뒤로 가서, 직전 요청의 마지막 칸이 끝만 줄고 바로 새 응답(model)이 이어졌다. 끝 2,050토큰은 봐준다고 보고 작은 꼬리는 다시 안 넣었는데 실제로는 깨졌다.
// textDetail 결과로 그 모양인지 본다(was·now 첫 칸 이름이 같고, 줄었고, 줄어든 만큼이 작고, now에선 바로 model·assistant 칸이 이어짐)
export const TAIL_CUT_MAX = 3000;
export function tailCut(t) {
  const hd = /^⟦([^⟧]*?) · (\d+)자⟧/, a = String(t?.was ?? "").match(hd), b = String(t?.now ?? "").match(hd);
  if (!a || !b || a[1] !== b[1]) return 0;
  const d = Number(a[2]) - Number(b[2]); if (d <= 0 || d > TAIL_CUT_MAX) return 0;
  return /^\s*⟦[^⟧]*(model|assistant)/.test(String(t.now).slice(b[0].length)) ? d : 0;   // 갈라진 자리 뒤 글이 없고 바로 응답 칸
}

// 12-16 더 넓게: 깨진 자리가 직전 요청의 '마지막 칸'이고 이번 요청 같은 칸이 그 글로 시작하지 않으면(꼬리가 빠짐·끝 프리필이 실제 답으로 바뀜) 줄어든/바뀐 글자 수. a·b는 parseRequest 결과
export function lastSegBreak(a, b) {
  const A = a?.segs, B = b?.segs; if (!A?.length || !B?.length) return 0;
  let k = 0; while (k < A.length && k < B.length && A[k].k === B[k].k && A[k].t === B[k].t) k++;
  if (k !== A.length - 1 || k >= B.length || B[k].t.startsWith(A[k].t)) return 0;
  return A[k].t.length;
}
