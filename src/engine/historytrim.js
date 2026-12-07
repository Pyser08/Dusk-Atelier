// 요약된 옛 대화 빼고 보내기(2.0.1): 장기 기억에 이미 분석된(coveredAt 이하) 옛 대화를 모델 요청 사본에서 뺀다.
// 최근 keepTurns턴(사용자 말 기준)은 언제나 남긴다. 요청 글과 채팅 글을 앞부분으로 맞춰 보고, 못 맞춘 글은 건드리지 않는다(안전).
import { extractMessageText, isUserMessage } from "./chattext.js";
import { estimateTokens } from "./tokens.js";

// 신고 #107: 처리 단계(editprocess) 정규식이 요청 글을 바꾸면(쉼표 빼기·둥근따옴표 바꾸기 등) 채팅 글과 글자 그대로는 안 맞아 옛 대화를 하나도 못 뺐다.
// 맞춰 볼 때는 공백·쉼표를 모두 빼고 따옴표 모양을 하나로 접은 글로 비교한다(뺄 자리는 원래 글에서 찾음).
const LOOSE_SKIP = /[\s,，、]/;
const QUOTE = { "“": '"', "”": '"', "„": '"', "‘": "'", "’": "'" };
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
// 12-02 캐시 지키며 빼기(사용자 결정): 경계(held)는 캐시가 이미 식었을 때만 새 경계(ideal)로 옮긴다 — 그 턴은 어차피 처음부터 다시 계산하므로 손해가 없다.
//   식었다 = 앞 요청과 coldMs 넘게 떨어짐. 쉬지 않고 계속 달려도 남은 내 말이 keep×capMul턴을 넘으면 한 번 옮긴다(상한). 대화를 지우거나 리롤로 ideal이 줄면 따라 줄인다.
// 반환 { until, moved, why: "first"|"cold"|"cap"|"shrink"|"hold"|"same" }
// 12-06 tight: 남길 턴 수에 딱 맞춘 경계(묶음 단위로 끊지 않음). 경계를 옮기는 턴은 어차피 캐시가 다시 시작되니 그때는 tight까지 뺀다(쉬고 온 턴이 더 싸짐).
//   줄이기(shrink)도 tight 기준 — 묶음 단위 ideal은 tight보다 앞이라 그걸로 비교하면 멀쩡한 경계를 되돌렸다
// 12-07 모델별 캐시 수명(식었다고 볼 시간): 업체가 알려 주는 대략값. 모르면 null(호출자가 기본 5분)
// Claude 5분(1시간 캐시는 설정으로) · OpenAI 자동 캐시 5~10분(10) · Gemini 암묵 캐시는 보장 시간이 없고 명시적 캐시 기본 1시간(30) · DeepSeek 디스크 캐시 수 시간(60)
export function cacheLifeMs(model) {
  const m = String(model ?? "").toLowerCase(); if (!m) return null;
  if (/claude|anthropic/.test(m)) return 5 * 60e3;
  if (/gemini|gemma|hydrogen|argon|carbon|neon/.test(m)) return 30 * 60e3;
  if (/deepseek/.test(m)) return 60 * 60e3;
  if (/gpt|openai|o[134]-|chatgpt/.test(m)) return 10 * 60e3;
  return null;
}
// double: 12-07 남길 턴의 2배가 쌓이면(상한 배수 대신) 한 번에 남길 턴만큼으로 줄인다
export function stickyUntil(chatMsgs, { ideal = -1, held = null, gapMs = Infinity, keep = 10, coldMs = 5 * 60e3, capMul = 3, tight = null, double = false } = {}) {
  const best = Number.isInteger(tight) ? Math.max(tight, ideal) : ideal;
  if (held == null || !Number.isInteger(held)) return { until: ideal, moved: ideal >= 0, why: "first" };   // 첫 요청(새로고침 직후 포함)은 묶음 단위 그대로 — 아직 살아 있는 캐시를 깨지 않게
  if (best === held || (ideal === held && !Number.isInteger(tight))) return { until: held, moved: false, why: "same" };
  if (best < held) return { until: best, moved: true, why: "shrink" };
  if (gapMs >= coldMs) return { until: best, moved: true, why: "cold" };
  let after = 0, adv = 0; (Array.isArray(chatMsgs) ? chatMsgs : []).forEach((m, i) => { if (i > held && isUserMessage(m)) { after++; if (i <= best) adv++; } });
  // 12-07 상한으로 옮길 때도 내 말 keep턴 이상 나아갈 때만: 분석(coveredAt)이 밀려 경계가 분석 속도(턴마다 한두 턴)로 따라가면 매 턴 경계가 옮겨져 캐시가 계속 깨졌다
  if (double ? after >= Math.max(1, keep) * 2 : after > Math.max(1, keep) * Math.max(1.5, capMul) && adv >= Math.max(1, keep)) return { until: best, moved: true, why: "cap" };
  return { until: held, moved: false, why: "hold" };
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
  let folded = 0; while (lines.join("\n").length > maxChars && lines.length > 1) { lines.shift(); folded++; }
  const head = `${STORY_MARK}\nEarlier events of this chat, in order (the messages themselves were removed to save space):`;
  return [head, folded ? `- (${folded} earlier scenes omitted)` : "", ...lines].filter(Boolean).join("\n");
}
// 신고 #95 캐시: 리스가 최대 컨텍스트에 맞추려고 옛 대화를 이미 잘라 냈으면(Dusk 경계 until보다 뒤까지), 리스는 매 턴 한 칸씩 더 잘라
// 요청 앞부분이 매번 바뀌고 Dusk는 뺄 게 없어 '찾지 못해'가 떴다 → 리스가 자른 자리보다 뒤의 묶음(step턴) 경계까지 Dusk가 뺀다.
// 그러면 리스 자리가 그 경계를 넘을 때까지(step턴 동안) 첫 대화가 그대로라 캐시가 이어진다. 요약(coveredAt)·남길 턴(keepTurns)은 지킨다.
// → 새 until(안 올리면 그대로)
export function riseUntil(reqMsgs, chatMsgs, until, { keepTurns = 20, step = 1, coveredAt = -1, textOf = extractMessageText } = {}) {
  if (!Array.isArray(reqMsgs) || !Array.isArray(chatMsgs) || !(until >= -1)) return until;
  const hay = norm(reqMsgs.map((m) => contentText(m)).join("\n"));
  const users = []; chatMsgs.forEach((m, i) => { if (isUserMessage(m)) users.push(i); });
  if (users.length <= keepTurns) return until;
  // 요청에 남은 가장 오래된 채팅 글(리스는 앞에서부터 자르므로 있음/없음이 한 번만 바뀐다 → 긴 글만 골라 이분 탐색)
  const probe = []; for (let i = Math.max(0, until + 1); i < chatMsgs.length; i++) { const t = norm(textOf(chatMsgs[i])); if (t.length >= 30) probe.push([i, t.slice(0, 80)]); }
  if (!probe.length || hay.includes(probe[0][1])) return until;   // Dusk 경계 바로 뒤 글이 요청에 있음 = 리스가 더 자르지 않음
  let lo = 0, hi = probe.length;   // 처음으로 요청에 있는 probe 자리
  while (lo < hi) { const mid = (lo + hi) >> 1; if (hay.includes(probe[mid][1])) hi = mid; else lo = mid + 1; }
  const first = lo < probe.length ? probe[lo][0] : chatMsgs.length;
  const st = Math.max(1, Math.floor(step) || 1);
  for (let b = st; b < users.length; b += st) {
    if (users[b] < first) continue;
    if (users[b] - 1 <= coveredAt && users.length - b >= keepTurns) return Math.max(until, users[b] - 1);   // 요약된 글만, 남길 턴은 지킨다
    break;   // 남길 턴을 지키는 경계가 없음 = 리스가 이미 남길 턴 안쪽까지 자르는 중(최대 컨텍스트가 작음)
  }
  // 리스가 남길 턴 안쪽까지 자르면 위 경계를 못 써 매 턴 캐시가 깨졌다 → 작은 묶음(SMALL_STEP턴)으로 맞춘다.
  // 리스가 남긴 것보다 최대 SMALL_STEP턴을 더 빼지만(요약된 것만), 캐시는 SMALL_STEP턴마다 한 번만 깨진다. 최근 MIN_TURNS턴은 늘 남긴다.
  for (let b = SMALL_STEP; b < users.length; b += SMALL_STEP) {
    if (users[b] < first) continue;
    if (users[b] - 1 > coveredAt || users.length - b < MIN_TURNS) return until;
    return Math.max(until, users[b] - 1);
  }
  return until;
}
export const SMALL_STEP = 4, MIN_TURNS = 2;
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
  for (let i = Math.max(0, until + 1); i < chat.length; i++) {
    const t = squash(textOf(chat[i])); if (t.length < 8) continue;
    const key = t.slice(0, 60);
    for (let j = 0; j < list.length; j++) if (squash(contentText(list[j])).includes(key)) return j;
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
  const full = new Map(), lineIdx = new Map();
  const linesOf = (t) => String(t ?? "").split(/\n/).map(norm).filter((l) => l.length >= 10);
  chatMsgs.forEach((cm, i) => {
    const raw = textOf(cm), f = norm(raw);
    if (f) { if (!full.has(f)) full.set(f, []); full.get(f).push(i); }
    for (const l of new Set(linesOf(raw))) { if (!lineIdx.has(l)) lineIdx.set(l, []); lineIdx.get(l).push(i); }
  });
  const recentFull = new Set(); for (let i = cut; i < chatMsgs.length; i++) { const f = norm(textOf(chatMsgs[i])); if (f) recentFull.add(f); }
  const used = new Set();
  // 옛(뺄 수 있는) 채팅 글 번호, 못 찾거나 최근 글이면 -1
  const matchOld = (text) => {
    const f = norm(text); if (!f) return -1;
    if (full.has(f)) { if (recentFull.has(f)) return -1; const i = full.get(f).find((j) => j <= until && !used.has(j)); return i ?? -1; }
    const ls = linesOf(text); if (!ls.length) return -1;
    const hit = new Map(); for (const l of ls) for (const j of lineIdx.get(l) ?? []) hit.set(j, (hit.get(j) ?? 0) + 1);
    let best = -1, bn = 0; for (const [j, n] of hit) if (n > bn || (n === bn && j > best)) { best = j; bn = n; }
    if (best < 0 || bn / ls.length < 0.6 || best > until || used.has(best)) return -1;
    return best;
  };
  const LABEL = /^[ \t]*[^\n:：]{1,40}[:：][ \t]*/;
  const keep = new Set(recentFull);
  let dropped = 0;
  // 2.2.29: 요청 끝쪽(최신 입력과 바로 앞 대화)은 무슨 일이 있어도 남긴다
  const tailFrom = (() => { let n = 0, at = reqMsgs.length; for (let i = reqMsgs.length - 1; i >= 0; i--) { const r = reqMsgs[i]?.role; if (r === "user" || r === "assistant" || r === "char") { n++; at = i; if (n >= 4) return i; } } return at; })();   // 11-22: 대화 메시지가 4개보다 적으면(대화를 본문 글로 넣는 프리셋) 있는 것만 지킨다(예전엔 0 → 전부 지켜 아무것도 안 빠짐)
  const out = reqMsgs.filter((m, idx) => {
    if (idx >= tailFrom || !m) return true;
    const c = typeof m.content === "string" ? m.content : textOf(m);
    let j = -1;
    if (m.role === "user" || m.role === "assistant" || m.role === "char") {
      j = matchOld(c); if (j < 0 && LABEL.test(c)) j = matchOld(c.replace(LABEL, ""));
    } else if (m.role === "system" && LABEL.test(c) && !/\n[ \t]*(?:user|assistant|char|model|system)[ \t]*[:：]/i.test(c)) {
      // 11-22: 'system으로 보내기' 프리셋 — 턴 하나짜리 system 메시지("이름: 글")는 통째로 뺀다
      j = matchOld(c.replace(LABEL, ""));
    }
    if (j < 0) return true;
    used.add(j); dropped++; return false;
  });
  // 11-22: 대화를 본문 글로 넣는 프리셋(역할 system, "user: …"·"assistant: …")은 글 안에서 옛 대화 덩어리를 찾아 뺀다
  const olds = []; for (let i = 0; i <= until; i++) { if (used.has(i)) continue; const t = norm(textOf(chatMsgs[i])); const k = keyOf(t); if (t.length >= 20 && k && !keep.has(k)) olds.push(t); }
  let embedded = 0, timedOut = false, k = 0; const t0 = now(), fixed = Number.isInteger(limit) && limit >= 0;
  const out2 = olds.length ? out.map((m, idx) => {
    if (timedOut || idx >= tailFrom || !m || typeof m.content !== "string" || m.content.length < 200) return m;
    const f = fold(m.content), cut = new Uint8Array(m.content.length); let n = 0;
    for (const t of olds) {   // 2.2.42: 정규식(글 전체) 대신 공백을 접은 글에서 indexOf — 긴 글에서 스택 넘침·느림 방지
      if (fixed ? k >= limit : ((k & 63) === 63 && now() - t0 > budgetMs)) { timedOut = true; break; }
      k++;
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
  const sum = (ms) => (ms ?? []).reduce((n, m) => n + estimateTokens(typeof m?.content === "string" ? m.content : textOf(m)), 0);
  return Math.max(0, sum(before) - sum(after));
}
