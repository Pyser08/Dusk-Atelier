// 요약된 옛 대화 빼고 보내기(2.0.1): 장기 기억에 이미 분석된(coveredAt 이하) 옛 대화를 모델 요청 사본에서 뺀다.
// 최근 keepTurns턴(사용자 말 기준)은 언제나 남긴다. 요청 글과 채팅 글을 앞부분으로 맞춰 보고, 못 맞춘 글은 건드리지 않는다(안전).
import { extractMessageText, isUserMessage } from "./chattext.js";
import { estimateTokens } from "./tokens.js";

// 신고 #377: 한 요청을 준비하는 동안 같은 말의 토큰을 네댓 번 다시 셌다 → 말마다 센 값을 그 글과 함께 적어 둔다(글이 바뀌면 다시 센다. 말 객체가 사라지면 같이 사라진다)
const COUNTED = new WeakMap();
export const tokensOf = (m, text) => { if (!m || typeof m !== "object") return estimateTokens(text); const hit = COUNTED.get(m); if (hit && hit.t === text) return hit.n; const n = estimateTokens(text); COUNTED.set(m, { t: text, n }); return n; };

// 신고 #107: 처리 단계(editprocess) 정규식이 요청 글을 바꾸면(쉼표 빼기·둥근따옴표 바꾸기 등) 채팅 글과 글자 그대로는 안 맞아 옛 대화를 하나도 못 뺐다.
// 맞춰 볼 때는 공백·쉼표를 모두 빼고 따옴표 모양을 하나로 접은 글로 비교한다(뺄 자리는 원래 글에서 찾음).
const LOOSE_SKIP = /[\s,，、]/;
const QUOTE = { "“": '"', "”": '"', "„": '"', "‘": "'", "’": "'" };
// 12-28 신고 #368: 긴 채팅에서 쓰지 않을 옛 말까지 매 턴 다듬어 새 글을 만들었다 → 길이·포함 여부·첫 몇 글자만 볼 때는 글을 만들지 않고 훑는다(결과는 norm과 같음)
const isSkip = (c) => c === 32 || c === 44 || (c >= 9 && c <= 13) || (c >= 160 && !(c >= 0x3100 && c < 0xfeff) && (c === 160 || c === 0x1680 || (c >= 0x2000 && c <= 0x200a) || c === 0x2028 || c === 0x2029 || c === 0x202f || c === 0x205f || c === 0x3000 || c === 0x3001 || c === 0xfeff || c === 0xff0c)),   // LOOSE_SKIP와 같은 글자
  flat = (c) => (c === 0x201c || c === 0x201d || c === 0x201e ? 34 : c === 0x2018 || c === 0x2019 ? 39 : c);
const looseLen = (s) => { let n = 0; for (let i = 0; i < s.length; i++) if (!isSkip(s.charCodeAt(i))) n++; return n; };
const looseAny = (s) => { for (let i = 0; i < s.length; i++) if (!isSkip(s.charCodeAt(i))) return true; return false; };
const looseHead = (s, n) => { let o = ""; for (let i = 0; i < s.length && o.length < n; i++) { const c = s.charCodeAt(i); if (!isSkip(c)) o += String.fromCharCode(flat(c)); } return o; };
// norm(s).includes(t) — t는 이미 다듬은 글
const looseHas = (s, t) => { if (!t) return true; if (s.length < t.length) return false; const first = t.charCodeAt(0);
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (isSkip(c) || flat(c) !== first) continue; let k = 1, j = i + 1; for (; k < t.length && j < s.length; j++) { const d = s.charCodeAt(j); if (isSkip(d)) continue; if (flat(d) !== t.charCodeAt(k)) break; k++; } if (k === t.length) return true; if (j >= s.length) return false; } return false; };
// 신고 #377: 옛 말마다 글자를 하나씩 맞춰 보기 전에, t에 드문 글자 몇 개가 s에 아예 없으면 바로 '없음'(답은 looseHas와 같다. 따옴표는 모양이 여럿이라 뺀다)
const looseFinder = (t) => { const n = new Map(); for (let i = 0; i < t.length; i++) { const c = t[i]; if (c !== '"' && c !== "'") n.set(c, (n.get(c) ?? 0) + 1); } const rare = [...n].sort((a, b) => a[1] - b[1]).slice(0, 12).map(([c]) => c); return (s) => { for (const c of rare) if (!s.includes(c)) return false; return looseHas(s, t); }; };
// 긴 글에 어떤 20자가 들어 있을 수 있는지 한 번에 적어 둔 표. '없음'은 확실하고 '있음'은 다시 확인해야 한다
const GRAM = 20, BITS = 1 << 20, gramHash = (s, at = 0) => { let h = 0; for (let i = at; i < at + GRAM; i++) h = (Math.imul(h, 16777619) + s.charCodeAt(i)) | 0; return h; }, slot = (h) => ((h ^ (h >>> 15)) >>> 0) % BITS;
let TOP = 1; for (let i = 1; i < GRAM; i++) TOP = Math.imul(TOP, 16777619);
const gramBits = new Uint8Array(BITS >> 3);   // 칸마다 새로 만들지 않고 비워서 다시 쓴다
function gramsOf(n) { const b = gramBits.fill(0); if (n.length < GRAM) return b; let h = gramHash(n); for (let i = 0; ; i++) { const k = slot(h); b[k >> 3] |= 1 << (k & 7); if (i + GRAM >= n.length) return b; h = (Math.imul(h - Math.imul(n.charCodeAt(i), TOP), 16777619) + n.charCodeAt(i + GRAM)) | 0; } }
const norm = (t) => String(t ?? "").replace(/[\s,，、]+/g, "").replace(/[“”„‘’]/g, (c) => QUOTE[c]);
const keyOf = (t) => { const n = norm(t); return n.length >= 12 ? n : null; };   // 11-22: 앞 48자 → 글 전체(머리말 같은 카드)

// 묶음 빼기(step): 경계를 step턴마다만 옮긴다 — 그 사이 요청 앞부분이 같아 프롬프트 캐시가 맞는다.
// 최근 keepTurns~keepTurns+step-1턴이 남고, 분석(coveredAt)이 경계에 못 미치면 이전 묶음 경계로 물러난다.
// 빼는 마지막 메시지 번호(채팅 message 배열 기준). 뺄 것이 없으면 -1.
// 최근 keepTurns턴은 남기고, step>1이면 경계를 step턴마다만 옮기며, 분석(coveredAt)을 넘지 않는다.
export function trimUntil(chatMsgs, { keepTurns = 20, step = 1, coveredAt = -1 } = {}) {
  if (!Array.isArray(chatMsgs) || !(coveredAt >= 0)) return -1;
  const users = []; chatMsgs.forEach((m, i) => { if (isUserMessage(m)) users.push(i); });
  if (users.length <= keepTurns) return -1;
  const st = Math.max(1, Math.floor(step) || 1);
  if (st === 1) return Math.min(users[users.length - keepTurns] - 1, coveredAt);
  let b = Math.floor((users.length - keepTurns) / st) * st;
  while (b > 0 && users[b] - 1 > coveredAt) b -= st;
  return b > 0 ? users[b] - 1 : -1;
}
// 12-02 줄거리 블록(하이파처럼): 뺀 구간(until까지)의 장면 요약을 시간순 한 줄씩. 같은 until이면 늘 같은 글(호출자가 until별로 얼려 둔다)
export const STORY_MARK = "[Dusk Story So Far]";
export function storyBlock(scenes, until, { maxChars = 20000 } = {}) {
  if (!(until >= 0)) return "";
  const list = (Array.isArray(scenes) ? scenes : []).filter((s) => s && !s.orphan && Number.isInteger(s.at) && s.at <= until && String(s.sum ?? "").trim()).sort((a, b) => a.at - b.at);
  if (!list.length) return "";
  const line = (s) => { const tag = [s.iso || s.when, s.place].map((x) => String(x ?? "").trim()).filter(Boolean).join(" · "); return `- ${tag ? `[${tag}] ` : ""}${String(s.sum).replace(/\s+/g, " ").trim()}`; };
  let lines = list.map(line);
  // 너무 길면 오래된 줄부터 하나로 접는다(이 경우만 블록 앞부분이 바뀐다)
  let folded = 0, size = lines.reduce((n, l) => n + l.length + 1, -1); while (size > maxChars && folded < lines.length - 1) size -= lines[folded++].length + 1;   // 신고 #377: 한 줄 접을 때마다 글을 통째로 다시 잇지 않고 길이만 뺀다
  if (folded) lines = lines.slice(folded);
  const head = `${STORY_MARK}\nEarlier events of this chat, in order (the messages themselves were removed to save space):`;
  return [head, folded ? `- (${folded} earlier scenes omitted)` : "", ...lines].filter(Boolean).join("\n");
}
// 12-09 30% 자르기(사용자 결정, 옛 '남길 턴·식었을 때만·묶음' 빼기를 대신함): 대화 기록 토큰이 한도(limit)를 넘으면
// 최근 keep(30%)만 남기고 자르고, 다시 한도를 넘을 때까지 경계(held)를 그대로 둔다 → 경계가 옮겨지는 턴만 캐시가 다시 시작된다.
// 시뮬(Gemini 3, 한도 12만·15만·25만, 170~340턴): 리스처럼 매 턴 조금씩 자를 때보다 비용 12~15%, 30%와 10%는 2~3포인트 차이.
// 장기기억이 정리한 곳(coveredAt)까지만 자른다. 정리가 늦어 조금밖에 못 자르면 한도의 MIN_GAIN만큼 자를 수 있을 때까지 기다린다(매 턴 조금씩 옮기면 매 턴 깨진다).
// 반환 { until, moved, why: "under"|"hold"|"cut"|"wait"|"shrink" }
// 12-15 사용자 결정: 남기는 몫 30% → 20%(자르는 횟수가 줄어 캐시가 덜 깨진다, 빠진 부분은 줄거리 블록으로) · 어차피 캐시가 깨지는 턴(early)엔 한도의 70%만 차도 미리 자른다
export const CUT_LIMIT = 120000, CUT_KEEP = 0.2, MIN_GAIN = 0.35, MIN_TURNS = 2, CUT_EARLY = 0.7, CUT_FULL = 0.45;   // CUT_FULL(12-26 신고 #347): 보낼 글 전체가 리스 최대 컨텍스트를 넘은 턴엔 대화가 한도의 45%만 돼도 자른다(early에 숫자로 넘김)
export function cutUntil(chatMsgs, { held = -1, limit = CUT_LIMIT, keep = CUT_KEEP, coveredAt = -1, textOf = extractMessageText, tok = null, early = false } = {}) {
  const msgs = Array.isArray(chatMsgs) ? chatMsgs : [];
  if (!Number.isInteger(held) || held < -1) held = -1;
  if (!msgs.length) return { until: -1, moved: false, why: "under" };   // 신고 #211: 빈 대화에서 끝없이 다시 부르던 문제
  if (held >= msgs.length - 1) { const r = cutUntil(msgs, { held: -1, limit, keep, coveredAt, textOf, tok, early }); return { ...r, moved: true, why: r.moved ? "cut" : "shrink" }; }   // 대화를 지워 경계가 끝을 넘음 → 처음부터 다시 잼
  const memo = [], T = (i) => (memo[i] ??= tok ? tok(textOf(msgs[i])) : tokensOf(msgs[i], textOf(msgs[i]))), after = (u) => { let s = 0; for (let i = u + 1; i < msgs.length; i++) s += T(i); return s; };   // 12-28 신고 #368: 이미 뺀 옛 말까지 매 턴 토큰을 세지 않고 남은 말만
  if (after(held) <= limit * (early === true ? CUT_EARLY : early || 1)) return { until: held, moved: false, why: held >= 0 ? "hold" : "under" };
  const users = []; msgs.forEach((m, i) => { if (isUserMessage(m)) users.push(i); });
  // 남길 몫(limit×keep) 안에 드는 가장 이른 내 말 앞에서 자른다. 최근 MIN_TURNS턴은 늘 남긴다
  let want = -1, s = 0;
  for (let i = msgs.length - 1; i >= 0; i--) { s += T(i); if (s > limit * keep) break; if (isUserMessage(msgs[i])) want = i - 1; }
  const last = users.length > MIN_TURNS ? users[users.length - MIN_TURNS] - 1 : -1; if (want < 0 || want > last) want = last;
  let until = want; if (until > coveredAt) { const ok = users.filter((u) => u - 1 <= coveredAt); until = ok.length ? ok.at(-1) - 1 : -1; }
  if (until <= held) return { until: held, moved: false, why: "wait" };
  if (until < want && after(held) - after(until) < limit * MIN_GAIN) return { until: held, moved: false, why: "wait" };   // 정리가 늦어 조금만 자를 수 있으면 기다림
  return { until, moved: true, why: "cut" };
}
// 채팅 글이 요청에 들어 있는지 볼 조각: 앞·가운데·끝 80자. 12-10 요청 정규식이 응답 맨 앞 상태창 등을 지우면 앞 80자만으로는 '없음'으로 보였다
const slicesOf = (x) => (x.length <= 80 ? [x] : [x.slice(0, 80), x.slice(Math.floor(x.length / 2) - 40, Math.floor(x.length / 2) + 40), x.slice(-80)]);
const inHay = (hay, sl) => sl.some((s) => hay.includes(s));
// 리스가 최대 컨텍스트로 이미 자른 자리: 요청에 남아 있는 가장 이른 채팅 글 번호(from부터 봄). 리스는 앞에서부터 자르므로 이분 탐색. 못 찾으면 from
// 12-10 신고 #138(한도 3,184토큰): 응답 글이 요청에서 모양이 바뀌면(요청 정규식 등) '있음/없음'이 섞여 이분 탐색이 엉뚱한 자리를 골랐고,
// 리스는 자르지도 않았는데 그만큼을 이 채팅의 한도로 배워 몇 턴마다 다시 잘랐다(그때마다 캐시가 처음부터) → 고른 자리를 표본으로 확인한다:
// 그 뒤는 거의 다 요청에 있고(85% 이상) 그 앞은 거의 없을 때(10% 이하)만 '리스가 잘랐다'로 본다. 아니면 from
export function firstInRequest(reqMsgs, chatMsgs, from = 0, { textOf = extractMessageText } = {}) {
  if (!Array.isArray(reqMsgs) || !Array.isArray(chatMsgs)) return from;
  // 12-14 요청 글이 원문과 많이 다르면(요청 정규식·번역 등) 글로는 잘린 자리를 못 찾아 리스가 매 턴 앞을 자르는 채로 두었다 → 말 번호(memo = chatId)가 있으면 그걸로 먼저 본다.
  // 빠진 말이 하나뿐이면 잘린 게 아니라 빈 칸이 된 말일 수 있어 자른 것으로 치지 않는다. 번호가 드문드문하면(한 칸으로 합쳐짐 등) 예전처럼 글로 본다
  { const ids = new Set(reqMsgs.map((m) => m?.memo).filter(Boolean)), live = []; for (let i = Math.max(0, from); i < chatMsgs.length; i++) { const m = chatMsgs[i]; if (m?.chatId && !m.disabled && looseAny(textOf(m))) live.push(i); }
    const k = live.findIndex((i) => ids.has(chatMsgs[i].chatId)), hit = k < 0 ? 0 : live.filter((i) => ids.has(chatMsgs[i].chatId)).length;
    if (hit >= 3 && hit >= (live.length - k) * 0.85) return k >= 2 ? live[k] : from;
    // 12-26 (허브 4484·4519·4879·4881): 오래된 '내 말'을 지우는 프롬프트에서는 절반이 비어 여기서 못 알아채고 매 턴 깨졌다 → AI 응답끼리만 다시 본다
    const bots = live.filter((i) => !isUserMessage(chatMsgs[i])), kb = bots.findIndex((i) => ids.has(chatMsgs[i].chatId)), hb = kb < 0 ? 0 : bots.filter((i) => ids.has(chatMsgs[i].chatId)).length;
    if (hb >= 3 && hb >= (bots.length - kb) * 0.85) return kb >= 2 ? bots[kb] : from; }
  const hay = norm(reqMsgs.map((m) => contentText(m)).join("\n"));
  const raw = []; for (let i = Math.max(0, from); i < chatMsgs.length; i++) { const x = norm(textOf(chatMsgs[i])); if (x.length >= 30) raw.push([i, slicesOf(x)]); }
  // 다른 글에도 똑같이 있는 조각(반복 문구·같은 꼬리말)은 어느 글인지 못 가리므로 뺀다
  const cnt = new Map(); for (const [, sl] of raw) for (const s of new Set(sl)) cnt.set(s, (cnt.get(s) ?? 0) + 1);
  const probe = raw.map(([i, sl]) => [i, sl.filter((s) => cnt.get(s) === 1)]).filter(([, sl]) => sl.length);
  if (!probe.length) return from;
  const has = new Map(), at = (k) => { if (!has.has(k)) has.set(k, inHay(hay, probe[k][1])); return has.get(k); };
  if (at(0)) return from;
  let lo = 0, hi = probe.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (at(mid)) hi = mid; else lo = mid + 1; }
  if (lo >= probe.length) return from;
  const sample = (a, b, n) => { const out = []; if (b <= a) return out; const st = Math.max(1, (b - a) / n); for (let x = a; x < b && out.length < n; x += st) out.push(Math.floor(x)); return [...new Set(out)]; };
  const after = sample(lo, probe.length, 24), before = sample(0, lo, 16);
  const okAfter = after.filter(at).length / after.length, okBefore = before.length ? before.filter(at).length / before.length : 0;
  if (!(okAfter >= 0.85 && okBefore <= 0.1)) return from;
  // 12-25 정규식이 옛 답변만 바꾸면 긴 답변은 '앞쪽만 없음'으로 보여 리스가 자른 것과 똑같아 보였다(내 말은 짧아 안 봤다) → 잘렸다는 자리보다 앞의 짧은 말이 요청에 그대로 있으면 자른 게 아니다
  const short = new Map(); for (let i = Math.max(0, from); i < probe[lo][0]; i++) { const x = norm(textOf(chatMsgs[i])); if (x.length >= 6 && x.length < 30) short.set(x, (short.get(x) ?? 0) + 1); }
  const only = [...short].filter(([, n]) => n === 1).slice(-40).map(([x]) => x); if (only.length >= 2 && only.filter((x) => hay.includes(x)).length > only.length * 0.3) return from;
  return probe[lo][0];
}
// 12-23 (신고 #295 안전장치가 만든 '매 턴 깨짐' 고침): 리스가 앞을 잘랐는지를 어림(최대 컨텍스트·글 비교)이 아니라 사실로 본다 —
// 직전 요청에 있던 맨 앞 말이, 채팅에는 그대로 있는데 이번 요청에서 빠졌는가(말 번호로). 인사말이 매 턴 바뀌는 봇은 번호가 그대로라 걸리지 않는다.
// 잘렸으면 이번 요청에 남은 첫 말의 자리, 아니면 -1. 말 번호가 없는 요청은 -1(예전 판정에 맡긴다)
export const memoIds = (reqMsgs) => new Set((Array.isArray(reqMsgs) ? reqMsgs : []).map((m) => m?.memo).filter((x) => typeof x === "string" && x && x !== "dusk-lore"));
export const CUT_GOAL = 20;   // 옛 대화를 한 번 자르고 이만큼은 가야 95%를 넘는다
// 12-23 허브 5d91: 리스 최대 컨텍스트가 작으면(4만 중 고정 글이 3.7만) 자를 자리가 금방 차서 몇 턴마다 깨진다 — 코드로는 못 살리니, 얼마로 올리면 되는지 알려 준다
// risuMax 리스 최대 컨텍스트 · lim 지금 한도 · set 사용자가 정한 Dusk 한도 · per 한 턴에 늘어나는 토큰 · over 대화가 아닌 몫(응답·고정 글·기억)
export function needContext({ risuMax, lim, set, per, over }) {
  if (!(risuMax > 0 && risuMax < 1e6) || !(per > 0) || !(lim > 0) || !(lim < set)) return null;   // 모르거나, 리스가 아니라 Dusk 한도가 정하는 채팅
  const room = 1 - CUT_KEEP, turns = (lim * room) / per; if (turns >= CUT_GOAL * 0.75) return null;
  const need = Math.ceil((Math.min(set, (CUT_GOAL * per) / room) / 0.9 + Math.max(0, over || 0)) / 5000) * 5000;
  return need > risuMax * 1.05 ? { need, turns: Math.max(1, Math.round(turns)), max: risuMax } : null;
}
// 신고 #375: 여기서 정한 한도(대화만)와 리스 최대 컨텍스트(전체)의 단위가 달라, 얼마로 맞춰야 하는지 알 수 없었다 → 마지막으로 보낸 요청의 실제 크기로 한 줄로 말한다
// x: 그 요청의 { set 정한 한도, lim 실제로 쓴 한도, rMax 리스 최대 컨텍스트, resp 답변 몫, fixed 프롬프트, mem 기억 } · set: 그 뒤 한도를 바꿨으면 지금 값
export function roomSay(x, set = x?.set) {
  if (!x || !(set > 0) || !(x.rMax > 0)) return null;
  const n = (v) => Math.round(v).toLocaleString("en-US"), near = (v) => n(v >= 1e4 ? Math.round(v / 1e3) * 1e3 : Math.round(v / 100) * 100), rest = Math.max(0, x.resp || 0) + Math.max(0, x.fixed || 0) + Math.max(0, x.mem || 0);
  if (x.rMax >= 1e6) return { ok: 1, t: "이 한도 그대로 잘라요." };
  const room = Math.floor((x.rMax - rest) * 0.9), need = Math.ceil((set / 0.9 + rest) / 5000) * 5000, learned = x.lim > 0 && x.lim < Math.min(x.set, room) * 0.95 ? x.lim : 0;
  const up = `${n(need)}쯤으로 올려 주세요(모델이 그만큼 받을 때만).`;
  if (room < 2000) return { ok: 0, t: `지난 요청은 프롬프트와 기억만으로 리스 최대 컨텍스트(${n(x.rMax)})가 거의 찼어요. 리스 최대 컨텍스트를 ${up}` };
  if (learned && learned < set) return { ok: 0, t: `지난 요청은 리스가 대화를 먼저 줄여 보내서, 약 ${near(learned)}토큰에서 잘라요.` };
  if (room < set) return { ok: 0, t: `지난 요청 크기라면 약 ${near(room)}토큰에서 잘라요. 리스 최대 컨텍스트가 ${n(x.rMax)}이라 그만큼만 남아요. 이 한도를 다 쓰려면 ${up}` };
  return { ok: 1, t: "지난 요청 크기라면 이 한도까지 다 쓸 수 있어요." };
}
export function slidFront(chatMsgs, from, prevIds, nowIds, { textOf = extractMessageText } = {}) {
  if (!Array.isArray(chatMsgs) || !prevIds?.size || !nowIds?.size) return -1;
  let lost = 0, at = -1, live = 0, hit = 0, bots = 0, botHit = 0;
  for (let i = Math.max(0, from); i < chatMsgs.length; i++) { const m = chatMsgs[i]; if (!m?.chatId || m.disabled || !looseAny(textOf(m))) continue;
    const now = nowIds.has(m.chatId); if (at < 0) { if (!now) { if (prevIds.has(m.chatId)) lost++; continue; } at = i; }
    live++; if (now) hit++; if (!isUserMessage(m)) { bots++; if (now) botHit++; } }
  return lost > 0 && at >= 0 && ((hit >= 2 && hit >= live * 0.85) || (botHit >= 2 && botHit >= bots * 0.85)) ? at : -1;   // 뒤쪽: 오래된 내 말을 지우는 프롬프트(12-26)
}
// 12-14 기억이 꺼진 채팅(캐싱만 쓰는 사람, 사용자 결정): 리스가 최대 컨텍스트로 매 턴 앞을 조금씩 잘라 Gemini 4 캐시가 매 턴 깨졌다 → 리스가 이미 자르고 있을 때만 한꺼번에 잘라 둔다.
// 요약이 없어 자른 만큼 모델이 못 보므로 30%가 아니라 절반을 남긴다(모의: 12→83%, 21→91%). 하이파처럼 몇 턴에 한 번 묶어 빼는 것과 헷갈리지 않게, 잘린 자리가 최근 3턴 중 2번 이상 옮겨졌을 때부터.
// first: 리스가 보낸 첫 말 번호, base: 원래 보낼 첫 말 번호, held: 지난번 경계(-1 없음), seen: 지난 턴들의 기록. 반환 { until, moved, seen }
export const SOLO_KEEP = 0.5, SOLO_MIN = 2000, SOLO_LOW = 0.2, SOLO_MSGS = 10;
export function soloCut(chatMsgs, { first = 0, base = 0, held = -1, seen = null, atStart = false, textOf = extractMessageText, tok = estimateTokens } = {}) {
  const msgs = Array.isArray(chatMsgs) ? chatMsgs : [], turn = msgs.filter(isUserMessage).length;
  if (!Number.isInteger(held) || held < base || held >= msgs.length - 1) held = -1;
  let S = seen && seen.turn <= turn ? seen : null;   // 지난 대화를 지웠으면 다시 본다
  if (!S) S = { turn, first, moves: [] }; else if (S.turn < turn) S = { turn, first, moves: [...S.moves, first > S.first].slice(-3) };   // 리롤(같은 턴)은 세지 않는다
  const out = (until, moved = false) => ({ until, moved, seen: S });
  if (first <= base) return out(atStart ? -1 : held);   // 리스가 더는 안 자름(대화를 지움·컨텍스트를 늘림) → 전부 보낸다. 자리를 못 찾은 것뿐이면 그대로
  const sent = chatTokens(msgs, first, { textOf, tok }); if (sent < SOLO_MIN) return out(held);
  if (held >= first - 1 && chatTokens(msgs, held + 1, { textOf, tok }) >= sent * SOLO_LOW) return out(held);
  if (held < 0 && S.moves.filter(Boolean).length < 2) return out(-1);
  const r = cutUntil(msgs, { held: first - 1, limit: sent - 1, keep: SOLO_KEEP, coveredAt: msgs.length, textOf, tok });
  if (!r.moved) return out(-1);
  // 12-14: 이미 짧게 보내는 채팅(말 10개쯤)까지 절반으로 줄이지 않는다 — 적어도 SOLO_MSGS개는 남기고, 그러면 줄어드는 게 1/3도 안 되면 손대지 않는다
  let until = Math.min(r.until, msgs.length - SOLO_MSGS - 1); while (until >= first && !isUserMessage(msgs[until + 1])) until--;
  return until >= first && until + 1 - first >= (msgs.length - first) / 3 ? out(until, until !== held) : out(-1);
}
// 채팅 글 토큰 합(from부터)
export function chatTokens(chatMsgs, from = 0, { textOf = extractMessageText, tok = null } = {}) { let s = 0; (Array.isArray(chatMsgs) ? chatMsgs : []).forEach((m, i) => { if (i >= from) s += tok ? tok(textOf(m)) : tokensOf(m, textOf(m)); }); return s; }
// until 뒤에 남는 내 말 수(trimCovered의 keepTurns로 넘긴다 — 작은 묶음으로 올렸으면 남길 턴보다 적다)
export function turnsAfter(chatMsgs, until) { let n = 0; (Array.isArray(chatMsgs) ? chatMsgs : []).forEach((m, i) => { if (i > until && isUserMessage(m)) n++; }); return n; }
// 신고 #95: 줄거리 블록 자리. 예전엔 '맨 앞 system 글들 바로 뒤'였는데, 지침을 user 칸으로 보내는 프리셋에선 지침(수만 토큰) 앞에 들어가
// 블록이 바뀌거나 빠질 때마다 그 뒤 전부가 캐시를 잃었다 → 뺀 자리, 즉 남긴 첫 대화가 들어 있는 칸 바로 앞에 둔다.
// 그 칸을 못 찾으면 마지막 user 칸 앞(캐시 앞부분을 건드리지 않는 쪽). → 넣을 위치(index)
const squash = norm;
const contentText = (m) => typeof m?.content === "string" ? m.content : Array.isArray(m?.content) ? m.content.map((p) => typeof p === "string" ? p : p?.text ?? "").join("") : "";
export function storyIndex(send, chatMsgs, until, { textOf = extractMessageText } = {}) {
  const list = Array.isArray(send) ? send : [];
  const chat = Array.isArray(chatMsgs) ? chatMsgs : [];
  const memoAt = new Map(); list.forEach((m, j) => { if (m?.memo && !memoAt.has(m.memo)) memoAt.set(m.memo, j); });
  for (let i = Math.max(0, until + 1); i < chat.length; i++) {
    if (chat[i]?.disabled) continue;
    if (chat[i]?.chatId && memoAt.has(chat[i].chatId)) return memoAt.get(chat[i].chatId);   // 12-14: 글이 바뀌어도 말 번호로 찾는다
    const t = squash(textOf(chat[i])); if (t.length < 8) continue;
    // 12-10: 앞 60자만 보면 요청 정규식이 응답 앞 상태창을 지운 프리셋에서 못 찾아 줄거리(최대 2만 자)가 매 턴 마지막 말 앞으로 옮겨 다녔다 → 가운데·끝 조각도 본다
    const keys = t.length <= 60 ? [t] : [t.slice(0, 60), t.slice(Math.floor(t.length / 2) - 30, Math.floor(t.length / 2) + 30), t.slice(-60)];
    for (let j = 0; j < list.length; j++) { const c = squash(contentText(list[j])); if (keys.some((k) => c.includes(k))) return j; }
    break;   // 첫 남긴 대화만 본다(뒤 것으로 찾으면 줄거리가 대화 중간에 끼어든다)
  }
  for (let j = list.length - 1; j >= 0; j--) if (String(list[j]?.role) === "user") return j;
  return list.length;
}

// 2.2.11 리스 처리 단계(process 스크립트 훅)용: 메시지 번호(chat_index)가 from보다 작으면 빈 글이 되어 요청에서 빠진다.
// 첫 메시지(chat_index -1)는 남긴다. 요청 글 모양(정규식·이름표·템플릿)과 상관없이 빠진다.
export function gateProcess(text, from) {
  if (!(from > 0)) return text;
  return `{{#if {{greater_equal::{{chat_index}}::${from}}}}}\n${text}\n{{/if}}{{#if {{less::{{chat_index}}::0}}}}\n${text}\n{{/if}}`;
}

// 글 c 안에서 (공백·쉼표를 빼고 따옴표를 접은) 옛 글 t가 한 줄(들)을 통째로 차지하면(앞에 "이름:" 허용) 그 줄들을 지운다. 없으면 c 그대로.
const PRE = /^[ \t]*(?:[^\n:：]{1,40}[:：][ \t]*)?$/;

// 신고 #50 B1: 접은 글·위치표를 글마다 한 번만 만든다(예전엔 옛 대화마다 다시 접어 글자 수 × 옛 대화 수)
function fold(c) {
  let n = ""; const pos = [];
  for (let i = 0; i < c.length; i++) { const ch = c[i]; if (LOOSE_SKIP.test(ch)) continue; n += QUOTE[ch] ?? ch; pos.push(i); }
  return { c, n, pos };
}
// 지울 줄을 표시만 한다(cut: 지운 글자 표). 이미 지운 곳과 겹치는 자리는 건너뛴다. 지웠으면 true
function cutEmbedded(f, t, cut) {
  if (!t) return false;
  const { c, n, pos } = f;
  for (let k = n.indexOf(t); k >= 0; k = n.indexOf(t, k + 1)) {
    const s = pos[k], e = pos[k + t.length - 1] + 1;
    if (cut[s] || cut[e - 1]) continue;
    const ls = c.lastIndexOf("\n", s - 1) + 1; let le = c.indexOf("\n", e); if (le < 0) le = c.length;
    let hit = false; for (let i = ls; i < le; i++) if (cut[i]) { hit = true; break; }
    if (hit) continue;
    if (PRE.test(c.slice(ls, s)) && /^[ \t]*$/.test(c.slice(e, le))) { cut.fill(1, ls, le); return true; }
  }
  return false;
}
const keepOf = (c, cut) => { let o = "", st = -1; for (let i = 0; i <= c.length; i++) { if (i < c.length && !cut[i]) { if (st < 0) st = i; } else if (st >= 0) { o += c.slice(st, i); st = -1; } } return o; };

// 신고 #50 B1: budgetMs — 본문 글 속 옛 대화 찾기가 이 시간을 넘기면 거기까지 뺀 것만 보낸다(timedOut, checked = 확인한 옛 대화 수).
// limit — 확인 개수를 시간 대신 고정. 시간 제한에 걸린 뒤 같은 경계 동안 매 턴 같은 결과가 나와 프롬프트 캐시가 이어진다.
export function trimCovered(reqMsgs, chatMsgs, { keepTurns = 20, step = 1, coveredAt = -1, textOf = extractMessageText, budgetMs = 1500, now = () => Date.now(), limit = null, until: fixedUntil = null } = {}) {
  const same = { messages: reqMsgs, dropped: 0 };
  if (!Array.isArray(reqMsgs) || !Array.isArray(chatMsgs)) return same;
  const until = Number.isInteger(fixedUntil) ? fixedUntil : trimUntil(chatMsgs, { keepTurns, step, coveredAt });
  if (until < 0) return same;
  const users = []; chatMsgs.forEach((m, i) => { if (isUserMessage(m)) users.push(i); });
  const cut = users[users.length - keepTurns];          // 이 위치부터는 남긴다
  // 11-22 버그리포트2: 앞 48자 키는 머리말이 같은 카드에서 전부 겹쳐 아무것도 못 뺐다 → 글 전체로 맞추고,
  // 처리 단계 정규식 등으로 글이 바뀌었으면 줄 단위로 겹치는 정도(60% 이상)로 어느 채팅 글인지 찾는다.
  // 12-28 신고 #368: 요청의 말은 대부분 말 번호로 찾으므로, 글로 찾을 일이 생겼을 때만 채팅 전체의 표를 만든다
  let tables = null;
  const linesOf = (t) => String(t ?? "").split(/\n/).map(norm).filter((l) => l.length >= 10);
  const recentFull = new Set(); for (let i = cut; i < chatMsgs.length; i++) { const f = norm(textOf(chatMsgs[i])); if (f) recentFull.add(f); }
  // 신고 #377: 표를 만들 때 옛 말 1만 개의 글을 모두 새로 다듬지 않고, 훑으면서 줄마다 숫자만 적는다. 숫자가 같은 말만 실제 글로 다시 확인하므로 답은 같다
  const tablesOf = () => { if (tables) return tables; const full = new Map(), lines = new Map(), put = (M, h, i) => { const l = M.get(h); if (!l) M.set(h, [i]); else if (l[l.length - 1] !== i) l.push(i); };
    chatMsgs.forEach((cm, i) => {
      const raw = textOf(cm); let f = 0, fn = 0, l = 0, ln = 0;
      for (let k = 0; k <= raw.length; k++) { const c = k < raw.length ? raw.charCodeAt(k) : 10; if (c === 10) { if (ln >= 10) put(lines, l, i); l = ln = 0; continue; } if (isSkip(c)) continue; const d = flat(c); l = (Math.imul(l, 16777619) + d) | 0; ln++; f = (Math.imul(f, 16777619) + d) | 0; fn++; }
      if (fn) put(full, f, i);
    });
    const num = (t) => { let h = 0; for (let k = 0; k < t.length; k++) h = (Math.imul(h, 16777619) + t.charCodeAt(k)) | 0; return h; }, memo = new Map(), sets = new Map(), setOf = (j) => { let s = sets.get(j); if (!s) sets.set(j, s = new Set(linesOf(textOf(chatMsgs[j])))); return s; };
    return (tables = { full: (f) => (full.get(num(f)) ?? []).filter((j) => norm(textOf(chatMsgs[j])) === f), line: (l) => { let r = memo.get(l); if (!r) memo.set(l, r = (lines.get(num(l)) ?? []).filter((j) => setOf(j).has(l))); return r; } }); };
  const used = new Set();
  // 옛(뺄 수 있는) 채팅 글 번호, 못 찾거나 최근 글이면 -1
  const matchOld = (text) => {
    const f = norm(text); if (!f) return -1; const { full, line } = tablesOf(), twins = full(f);
    if (twins.length) { if (recentFull.has(f)) return -1; return twins.find((j) => j <= until && !used.has(j)) ?? -1; }
    const ls = linesOf(text); if (!ls.length) return -1;
    const hit = new Map(); for (const l of ls) for (const j of line(l)) hit.set(j, (hit.get(j) ?? 0) + 1);
    let best = -1, bn = 0; for (const [j, n] of hit) if (n > bn || (n === bn && j > best)) { best = j; bn = n; }
    if (best < 0 || bn / ls.length < 0.6 || best > until || used.has(best)) return -1;
    return best;
  };
  // 12-14 말 번호(memo)로 찾기. 같은 번호가 둘이면 안 쓴다. 최근 말이면 "keep", 옛 말이면 번호, 모르면 null(→ 글로 찾기)
  const idAt = new Map(); chatMsgs.forEach((cm, i) => { if (cm?.chatId) idAt.set(cm.chatId, idAt.has(cm.chatId) ? -1 : i); });
  let next = null; const byMemo = (m, c) => {
    const i = m.memo ? idAt.get(m.memo) ?? -1 : -1; if (i < 0) return null; if (i > until) return "keep"; if (used.has(i)) return null;
    // 다른 말과 한 칸으로 합쳐졌을 수 있으면(원문보다 훨씬 길거나 바로 뒤 남길 말이 들어 있음) 통째로 빼지 않는다
    const o = textOf(chatMsgs[i]); if (c !== o && looseLen(c) > looseLen(o) * 1.5 + 40) return null;
    next ??= [1, 2, 3].map((n) => until + n).filter((k) => k < chatMsgs.length).map((k) => norm(textOf(chatMsgs[k]))).filter((t) => t.length >= 4).map(looseFinder);
    return next.some((has) => has(c)) ? "keep" : i;
  };
  const LABEL = /^[ \t]*[^\n:：]{1,40}[:：][ \t]*/;
  let dropped = 0;
  // 2.2.29: 요청 끝쪽(최신 입력과 바로 앞 대화)은 무슨 일이 있어도 남긴다
  const tailFrom = (() => { let n = 0, at = reqMsgs.length; for (let i = reqMsgs.length - 1; i >= 0; i--) { const r = reqMsgs[i]?.role; if (r === "user" || r === "assistant" || r === "char") { n++; at = i; if (n >= 4) return i; } } return at; })();   // 11-22: 대화 메시지가 4개보다 적으면(대화를 본문 글로 넣는 프리셋) 있는 것만 지킨다(예전엔 0 → 전부 지켜 아무것도 안 빠짐)
  const orig = [];   // 12-10: 걸러 낸 뒤 칸 → 원래 요청 칸 번호(아래 본문 글 빼기에서 끝쪽 지킴을 같은 번호로 본다 — 예전엔 걸러 낸 번호로 봐서 지켜야 할 칸을 비웠다)
  const out = reqMsgs.filter((m, idx) => {
    const keep = (() => {
    if (idx >= tailFrom || !m) return true;
    const c = typeof m.content === "string" ? m.content : textOf(m);
    let j = -1; const id = byMemo(m, c); if (id === "keep") return true;
    if (id != null) j = id;
    else if (m.role === "user" || m.role === "assistant" || m.role === "char") {
      j = matchOld(c); if (j < 0 && LABEL.test(c)) j = matchOld(c.replace(LABEL, ""));
    } else if (m.role === "system" && LABEL.test(c) && !/\n[ \t]*(?:user|assistant|char|model|system)[ \t]*[:：]/i.test(c)) {
      // 11-22: 'system으로 보내기' 프리셋 — 턴 하나짜리 system 메시지("이름: 글")는 통째로 뺀다
      j = matchOld(c.replace(LABEL, ""));
    }
    if (j < 0) return true;
    used.add(j); dropped++; return false;
    })();
    if (keep) orig.push(idx);
    return keep;
  });
  // 11-22: 대화를 본문 글로 넣는 프리셋(역할 system, "user: …"·"assistant: …")은 글 안에서 옛 대화 덩어리를 찾아 뺀다
  //   옛 말은 첫 20자만 먼저 보고, 그 20자가 칸 안에 있을 때만 글 전체로 확인한다
  const recentHeads = new Set([...recentFull].map((t) => t.slice(0, GRAM)));
  const olds = []; if (out.some((m, idx) => orig[idx] < tailFrom && typeof m?.content === "string" && m.content.length >= 200)) for (let i = 0; i <= until; i++) { if (used.has(i)) continue; const raw = textOf(chatMsgs[i]), head = looseHead(raw, GRAM); if (head.length < GRAM || (recentHeads.has(head) && recentFull.has(norm(raw)))) continue; olds.push({ raw, k: slot(gramHash(head)), t: null }); }
  let embedded = 0, timedOut = false, k = 0; const t0 = now(), fixed = Number.isInteger(limit) && limit >= 0;
  const out2 = olds.length ? out.map((m, idx) => {
    if (timedOut || orig[idx] >= tailFrom || !m || typeof m.content !== "string" || m.content.length < 200) return m;
    const f = fold(m.content), cut = new Uint8Array(m.content.length), grams = gramsOf(f.n); let n = 0;
    for (const o of olds) {   // 2.2.42: 정규식(글 전체) 대신 공백을 접은 글에서 indexOf — 긴 글에서 스택 넘침·느림 방지
      if (fixed ? k >= limit : ((k & 63) === 63 && now() - t0 > budgetMs)) { timedOut = true; break; }
      k++;
      if (!(grams[o.k >> 3] & (1 << (o.k & 7)))) continue; const t = (o.t ??= norm(o.raw));
      if (!f.n.includes(t)) continue;
      if (cutEmbedded(f, t, cut)) n++;
    }
    if (!n) return m;
    embedded += n; return { ...m, content: keepOf(f.c, cut).replace(/\n{3,}/g, "\n\n") };
  }) : out;
  dropped += embedded;
  return dropped ? { messages: out2, dropped, timedOut, checked: k } : timedOut ? { ...same, timedOut, checked: k } : same;
}

// 11-22: 빼기 전·뒤 요청 글의 토큰 차이(대략). 기록에 '약 N토큰 줄였어요'로 알린다
export function trimSaved(before, after, textOf = extractMessageText) {
  // 앞뒤에 똑같이 있는 칸은 서로 지워지므로 세지 않는다(12-28)
  const A = before ?? [], B = after ?? [], n = new Map(), sum = (ms) => ms.reduce((s, m) => s + estimateTokens(typeof m?.content === "string" ? m.content : textOf(m)), 0);
  for (const m of A) n.set(m, (n.get(m) ?? 0) + 1); const extra = []; for (const m of B) { const k = n.get(m) ?? 0; if (k > 0) n.set(m, k - 1); else extra.push(m); }
  const gone = []; for (const [m, k] of n) for (let i = 0; i < k; i++) gone.push(m); return Math.max(0, sum(gone) - sum(extra));
}
