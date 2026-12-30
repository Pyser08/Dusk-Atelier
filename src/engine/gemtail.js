// RisuBard 모델 프리셋(Gemini)용 캐시 맞춤 (순수, 11-30): 호스트가 모든 system 글을 맨 앞 systemInstruction으로 모아, 매 턴 바뀌는 기억이 대화보다 앞에 와 캐시가 깨진다.
// → 요청 사본에서 대화가 시작된 뒤의 Dusk 글([Dusk …])만 같은 자리의 user 글로 보낸다(글·순서는 그대로).
// 프리셋·봇·모듈·로어북의 system(출력 형식 지시 등)은 건드리지 않는다 — 지시가 약해져 상태창 태그 등이 깨질 수 있다.
import { netOf } from "./breakproof.js";
import { MARKER } from "./memoryinject.js";
import { usageExtra } from "./costcalc.js";
import { halfTier } from "./pricetier.js";
import { dropPingLogs } from "./keepalive.js";
import { isGeminiName } from "./cachemodel.js";

// 12-18 신고 #269: 요금 등급 — 응답(trafficType·serviceTier)에 플렉스가 있으면 그것, 없으면 보낸 본문의 service_tier·serviceTier(절반 값 등급 — 플렉스·Deferred — 만 본다)
export function tierOf(response, body) {
  const r = String(response ?? "").match(/"(?:trafficType|serviceTier|service_tier)"\s*:\s*"([^"]+)"/)?.[1] ?? "";
  if (halfTier(r)) return r;
  const b = String(body ?? "").match(/"(?:service_tier|serviceTier)"\s*:\s*"(flex|deferred)"/i)?.[1];
  return b ? b.toLowerCase() : r;
}
export const TAIL_MARK = "[System · Dusk]\n";
const isTail = (m) => m?.role === "user" && typeof m.content === "string" && m.content.startsWith(TAIL_MARK.trim());
// 순서 보강(12-01, 사용자 결정): 캐시 때문에 옮긴 글에 원래 자리(§번호)·성격을 붙이고, 맨 앞에 매 턴 같은 목차를 둔다(캐시에 그대로 걸림).
// §1 원래 시스템 프롬프트 바로 뒤(위키·정리 노트·모듈 안내) · §2 앞쪽에서 옮긴 프롬프트·로어북 system · §3 Dusk 이야기 기록(제자리, 역할만 user)
export const LABEL = {
  ref: "(§1 · reference that belongs right after the system prompt — background only, not the user's words)",
  sys: "(§2 · prompt note moved here from earlier in the prompt — follow it as part of the prompt; not the user's words)",
  note: "(§3 · Dusk story notes — background only, not the user's words)",
};
const LABEL_RE = /^\(§\d · [^\n]*\)(\n|$)/;
export const tagged = (kind, content) => TAIL_MARK + (LABEL[kind] ? LABEL[kind] + "\n" : "") + content;
export const LAYOUT = "[Dusk · layout] Some parts of this prompt were moved next to the latest user message so the prompt can be cached. They start with [System · Dusk] and a section number: §1 belongs right after the system prompt, §2 is a prompt instruction from earlier, §3 is Dusk's story notes. Read them as if they were in that original order. None of them are the user's words or actions, and the preset's own instructions keep priority over Dusk notes.";
const isLayout = (m) => m?.role === "system" && m.content === LAYOUT;   // 예전(12-08 전) 맨 앞 칸 — 되돌릴 때 지우려고 남김
const LAYOUT_TAIL = "\n" + LAYOUT;
// 12-08 캐시 깨짐(4명+): 예전엔 목차를 맨 앞 system 묶음 바로 뒤 칸에 넣었다 → 새 채팅·새로고침 뒤(판정 전 턴엔 없다가 생김)·원래 순서로 돌아갈 때
// 프롬프트 맨 앞이 바뀌어 캐시가 통째로 깨졌다. 이제 옮긴 Dusk 글(마지막 유저 말 바로 앞, 어차피 매 턴 바뀌는 자리)의 첫 칸 끝에 붙인다. 옮긴 글이 없으면 안 넣는다.
export function addLayout(messages) {
  const list = Array.isArray(messages) ? messages : [];
  const base = list.some(isLayout) ? list.filter((m) => !isLayout(m)) : list;
  const i = base.findIndex(isTail); if (i < 0 || base[i].content.endsWith(LAYOUT_TAIL)) return base;
  return base.map((m, k) => (k === i ? { ...m, content: m.content + LAYOUT_TAIL } : m));
}
// 12-18 신고 #257: 보내기 직전 안전장치 — 똑같은 Dusk 블럭(노트·기억 등, 1천 자 이상)이 두 번 들어 있으면 뒤의 것을 뺀다(앞부분은 그대로라 캐시가 안 깨진다).
// 신고에서는 10만 자 노트 블럭이 두 번 들어가 토큰이 두 배가 됐다. 어느 단계에서 복제됐는지는 아직 재현 못 함 → 뺀 수를 진단에 남긴다
// 12-26 신고 #351: '바뀐 글' 칸은 순서가 뜻이다(켬 → 끔 → 다시 켬이면 켬 칸이 앞과 글자까지 같다). 바로 앞의 바뀐 글 칸과 같을 때만 겹친 것으로 본다 — 예전엔 두 번째로 다시 켠 긴 지침이 말없이 빠졌다
const UPDATES = "[Dusk · prompt updates";
export function dropDupDusk(list) {
  if (!Array.isArray(list)) return { messages: list, dropped: 0 };
  const seen = new Set(), out = []; let dropped = 0, lastUp = null;
  for (const m of list) {
    const c = typeof m?.content === "string" ? m.content : null;
    if (c && !m.memo && c.startsWith(UPDATES)) { if (c === lastUp && c.length >= 1000) { dropped++; continue; } lastUp = c; }
    else if (c && c.length >= 1000 && /^\s*\[(?:Dusk|System · Dusk)/.test(c) && !m.memo) { const k = `${m.role}\u0001${c}`; if (seen.has(k)) { dropped++; continue; } seen.add(k); }
    out.push(m);
  }
  return { messages: dropped ? out : list, dropped };
}
// 인물 위키·정리 노트(pot replaceWikiMarker)는 맨 앞 system 묶음 바로 뒤에 들어가고 매 턴 바뀐다 → 마지막 유저 말 바로 앞으로 옮긴다.
// 유저 말 앞이라 모델이 마지막에 읽는 것은 여전히 유저의 입력이다(뒤에 두면 입력을 건너뛰는 문제가 있었다). 글은 그대로.
const WIKI_RE = /^\s*<!-- RISUPOT_(WIKI_REFERENCE|DIRECTOR_NOTE)_START -->/;
const MOVE = "[Dusk · module images]";   // 모듈 호환 안내: 장면 따라 바뀌는데 대화 앞에 들어간다
const isWiki = (m) => m?.role === "system" && typeof m.content === "string" && (WIKI_RE.test(m.content) || m.content.startsWith(MOVE));
const lastUserAt = (l) => { for (let i = l.length - 1; i >= 0; i--) if (l[i]?.role === "user" && !isTail(l[i])) return i; return -1; };
// 12-14: 설정 '인물 위키·디렉터 노트 역할'을 user로 두면 위키가 system이 아니라 못 알아보고 내 말 뒤에 남았다. 내 말이 감싸개 태그 안에 있는 프리셋에선 이어붙이기도 그 칸을 못 기억해 Gemini 4 캐시가 매 턴 0이었다
// → 감싸개가 있고 위키가 마지막 내 말 뒤에 있을 때만 system 위키처럼 옮긴다(감싸개가 없으면 이어붙이기가 제자리에서 기억하고 그쪽이 캐시가 더 잘 걸린다)
const halfTag = (t) => { const s = String(t ?? "").replace(/<!--[\s\S]*?-->/g, ""); return (s.match(/<[A-Za-z가-힣][^<>\n]{0,40}>/g) ?? []).length !== (s.match(/<\/[^<>\n]{1,41}>/g) ?? []).length && /^\s*<[^<>\n]{1,41}>|<[^<>\n]{1,41}>\s*$/.test(s); };
function userWiki(list) {
  const w = list.filter((m) => m?.role === "user" && !m.memo && typeof m.content === "string" && WIKI_RE.test(m.content)); if (!w.length) return new Set();
  const u = list.findLastIndex((m) => m?.role === "user" && m.memo), e = list.findLastIndex((m, i) => i < u && m?.memo && (m.role === "user" || m.role === "assistant")); if (u < 0 || e < 0) return new Set();
  return new Set(list.slice(e + 1, u).some((m) => typeof m?.content === "string" && halfTag(m.content)) ? w.filter((m) => list.indexOf(m) > u) : []);
}
export function moveWiki(messages) {
  const list = Array.isArray(messages) ? messages : [], uw = userWiki(list), hit = (m) => isWiki(m) || uw.has(m), wiki = list.filter(hit); if (!wiki.length) return list;
  const rest = list.filter((m) => !hit(m)), at = lastUserAt(rest); if (at < 0) return list;
  return [...rest.slice(0, at), ...wiki.map((m) => ({ ...m, role: "user", content: tagged("ref", m.content) })), ...rest.slice(at)];
}
// Gemini로 가는 요청 사본에 하는 일 전부
// 위키 훅이 글만 지우고 남긴 빈 system 칸(한 칸만 밀려도 그 뒤 캐시가 모두 깨진다)
const hollow = (m) => m?.role === "system" && typeof m.content === "string" && !m.content.trim() && !m.multimodals?.length;
const dropHollow = (list) => (Array.isArray(list) && list.some(hollow) ? list.filter((m) => !hollow(m)) : list);
// 12-23 사용자 제보(안 보이는 한 글자 차이로 [Dusk Fairness] 자리부터 깨짐): 프리셋·로어북의 조건문이 꺼지고 켜지며 빈 줄만 남기거나 없앤 칸은
// 지난번에 보낸 글자 그대로 보낸다. 빈 줄과 줄 끝 공백만 본다 — 줄 안의 띄어쓰기는 뜻이 있을 수 있어(글자로 그린 지도) 다르면 새 글이다
const BLANK_KEEP = 150, BLANK_MAX = 200000;
const blankKey = (t) => t.split("\n").map((l) => l.trimEnd()).filter(Boolean).join("\n");
const blankHash = (k) => { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ":" + k.length; };
export function steadyBlanks(list, seen) {
  if (!Array.isArray(list) || !seen) return list; let ch = false;
  const out = list.map((m) => {
    if (typeof m?.content !== "string" || m.memo || m.content.length < 4 || m.content.length > BLANK_MAX) return m;
    const k = blankKey(m.content); if (!k) return m;
    const h = blankHash(k), was = seen.get(h), keep = was !== undefined && was !== m.content && blankKey(was) === k ? was : m.content;
    seen.delete(h); seen.set(h, keep); if (seen.size > BLANK_KEEP) seen.delete(seen.keys().next().value);
    if (keep === m.content) return m; ch = true; return { ...m, content: keep };
  });
  return ch ? out : list;
}
export const fitGemini = (messages, { label = true, keepWiki = false } = {}) => { const d = dropHollow(messages), out = tailToUser(keepWiki ? d : moveWiki(d)); return label ? addLayout(out) : out; };
// 위키·모듈 안내 글 전체(같은지 비교용)
export const wikiSig = (messages) => (Array.isArray(messages) ? messages : []).filter(isWiki).map((m) => m.content).join("\u0000");
// 안 바뀌는 위키는 원래 자리(12-01, 사용자 결정): STABLE_RUN턴 연속 같으면 옮기지 않고(순서 그대로·캐시도 걸림), 글이 바뀌면 다시 뒤로.
// 자리를 바꾸는 턴에 한 번씩 캐시가 깨지므로 짧게 두지 않는다. w = { sig, run }
export const STABLE_RUN = 5;
// 12-09 move=false: 제자리로 되돌리는 턴엔 캐시가 통째로 깨진다(몇백 토큰 아끼려고 수만 토큰을 새로) → 이미 캐시가 식은 턴(move=true)에만 되돌리고, 되돌린 뒤엔 계속 제자리
export function wikiStay(messages, w, move = true) {
  const sig = wikiSig(messages); if (!sig) { w.sig = ""; w.run = 0; w.kept = false; return false; }
  w.run = sig === w.sig ? (w.run ?? 0) + 1 : 0; w.sig = sig; if (!w.run) w.kept = false;
  if (w.run >= STABLE_RUN && (w.kept || move)) w.kept = true; return !!w.kept;
}
export function tailToUser(messages) {
  const list = Array.isArray(messages) ? messages : []; let i = 0; while (i < list.length && list[i]?.role === "system") i++;
  const hit = (m, k) => k >= i && m?.role === "system" && typeof m.content === "string" && m.content.startsWith("[Dusk");
  if (!list.some(hit)) return list;
  return list.map((m, k) => (k >= i && m?.role === "system" && typeof m.content === "string" && m.content.startsWith("[Dusk") ? { ...m, role: "user", content: tagged("note", m.content) } : m));
}
// 호스트가 실패 뒤 같은 요청을 다시 훅에 넣을 때: 바꿔 둔 글을 system으로 되돌리고, 다른 훅이 새로 넣은 같은 블록(첫 줄이 같은 [Dusk …])이 있으면 옛것을 뺀다.
export function untail(messages) {
  const list0 = Array.isArray(messages) ? messages : []; if (!list0.some(isTail) && !list0.some(isLayout)) return list0;
  const list = list0.filter((m) => !isLayout(m));
  const head = (t) => { const l = String(t).split("\n", 1)[0]; return l.startsWith("[Dusk") ? l : ""; };
  const fresh = new Set(list.filter((m) => m?.role === "system" && typeof m.content === "string").map((m, i) => (i === 0 ? "" : head(m.content))).filter(Boolean));
  return list.flatMap((m) => { if (!isTail(m)) return [m]; const content = m.content.slice(TAIL_MARK.trim().length).replace(/^\n/, "").replace(LABEL_RE, "").split(LAYOUT_TAIL).join(""); if (!content.trim() || WIKI_RE.test(content)) return [];   // 위키는 위키 훅이 다시 넣는다(앞에서 글을 지워 빈 껍데기만 남은 것 포함)
    return fresh.has(head(content)) ? [] : [{ ...m, role: "system", content }]; });
}
// 요청 기록(getFetchLogs)에서 since 뒤의 '기억이 들어간 요청' 중 가장 새것을 본다. 없으면 null.
// 반환 {gemini, cached, input}: 주소로 판정하고, 응답에 있으면 실제 캐시 토큰을 함께 준다. 글은 밖으로 내보내지 않는다.
// 12-06 OpenRouter(리스 기본 연결): 리스가 첨부를 image_url 데이터 주소로 싣는다. 문서엔 file 칸만 있어 시험 경로 — 실패하면 그 채팅은 글로 되돌린다(data/gemtail)
const OPENROUTER = /^https?:\/\/(?:www\.)?openrouter\.ai\//i;
const GEM_CALL = /\/models\/gemini[^/:?]*:(streamGenerateContent|generateContent)(\?|$)/i;
// 신고 #70·#67: Gemini 4 내부 이름(carbon·argon·neon·hydrogen)으로 부르면(OpenAI 호환 프록시 등) Gemini로 못 알아봐 캐시 맞춤이 꺼졌다 — appendledger.isGen4와 같은 이름
// 12-23 이름 목록은 engine/cachemodel.js 한 곳에. 모르는 이름이어도 요청·응답 모양이 Gemini면 Gemini로 본다. gemma는 캐시 이득을 확인하지 못해 뺌
const lastNum = (s, k) => { const all = [...String(s ?? "").matchAll(new RegExp(`"${k}"\\s*:\\s*(\\d+)`, "g"))]; return all.length ? Number(all.at(-1)[1]) : null; };
// 응답에 적힌 실제 토큰: Gemini · Anthropic(읽기·쓰기가 따로) · OpenAI 호환
export function usageIn(res) {
  const g = lastNum(res, "promptTokenCount"); if (g != null) return { input: g, cached: lastNum(res, "cachedContentTokenCount") ?? 0 };
  const x = lastNum(res, "total_input_tokens"); if (x != null) return { input: x, cached: lastNum(res, "total_cached_tokens") ?? 0 };   // 12-30 구글 Interactions API
  const rd = lastNum(res, "cache_read_input_tokens"), wr = lastNum(res, "cache_creation_input_tokens"), i = lastNum(res, "input_tokens");
  if (i != null && (rd != null || wr != null)) return { input: i + (rd ?? 0) + (wr ?? 0), cached: rd ?? 0 };
  const p = lastNum(res, "prompt_tokens") ?? i; return { input: p, cached: lastNum(res, "cached_tokens") ?? 0 };
}
// needle: 기억이 안 들어간 요청을 찾을 때 쓰는 유저 말 조각(JSON 글 모양). 같은 말이 뒤의 보조 호출(기억 분석 등)에도 들어가므로 가장 먼저 나간 것을 고른다.
export function needleOf(messages) {
  const u = [...(Array.isArray(messages) ? messages : [])].reverse().find((m) => m?.role === "user" && typeof m.content === "string" && m.content.trim());
  const line = u ? u.content.split("\n").map((l) => l.trim()).sort((a, b) => b.length - a.length)[0].slice(0, 80) : "";
  return line.length >= 2 ? JSON.stringify(line).slice(1, -1) : "";
}
// first: 실제 토큰을 읽을 때. 같은 글이 든 뒤의 보조 호출과 섞이지 않게 토큰이 적힌 가장 이른 것을 고른다
// 본문의 설정(글 빼고): 칸 이름, 세션 고정이 맨 위 칸에 있는지, 제공자 설정. extra_body 안에 들어간 것은 OpenRouter가 못 읽으므로 따로 알린다
function bodyOpts(body) {
  try {
    const b = JSON.parse(body), top = Object.keys(b).filter((k) => !["messages", "contents", "systemInstruction"].includes(k)), deep = (o, d = 0) => o && typeof o === "object" && d < 3 && Object.entries(o).some(([k, v]) => k === "session_id" || deep(v, d + 1));
    return { keys: top, sid: "session_id" in b ? `있음(${typeof b.session_id === "string" && b.session_id.length <= 256 && b.session_id ? "정상" : "값이 글자가 아니거나 비었거나 256자를 넘음"})` : "prompt_cache_key" in b ? "prompt_cache_key로 있음" : top.some((k) => deep(b[k])) ? "안쪽 칸에만 있음(효과 없음)" : "본문에 없음(헤더로 넣었다면 여기서는 안 보임)", order: JSON.stringify(b.provider ?? null) };
  } catch { return { keys: [], sid: "모름", order: "null" }; }
}
// OpenAI 호환 주소(OpenRouter·프록시)는 주소에 모델이 없다 → 본문의 model
// 신고 #58·#59: 개인 프록시 주소엔 /models/gemini…가 없을 수 있다 → 본문이 Gemini 모양(contents + generationConfig/systemInstruction)이면 Gemini로 본다(gemma 이름은 뺌)
export function geminiBody(body, model = "") {
  if (/gemma/i.test(model)) return false;
  try { const b = typeof body === "string" ? JSON.parse(body) : body; return !!b && Array.isArray(b.contents) && (typeof b.generationConfig === "object" || typeof b.systemInstruction === "object"); } catch { return false; }
}
// 신고 #60: Dusk 프로바이더가 직접 보낸 요청은 호스트 요청 기록에 없을 수 있어, 프로바이더가 남긴 기록(globalThis, 애드온끼리 공유)을 함께 본다
export function noteDuskSent(url, body, status = null) {
  const g = globalThis, list = (g.__duskSentLog ??= []);
  list.push({ timestamp: Date.now(), url: String(url ?? "").split("?")[0], body: typeof body === "string" ? body : JSON.stringify(body ?? ""), status, response: "" });
  if (list.length > 4) list.splice(0, list.length - 4);
}
// 12-18 캐시 유지 핑 요청은 뺀다(본 요청과 본문이 같아 그 턴 값으로 읽힐 수 있다)
export const withDuskSent = (logs) => (logs == null ? logs : [...dropPingLogs(Array.isArray(logs) ? logs : []), ...(globalThis.__duskSentLog ?? [])]);
function modelIn(body) { try { const b = JSON.parse(body); return String(b?.model ?? b?.modelId ?? b?.model_id ?? ""); } catch { return ""; } }
// 신고 #109: 주소에서 모델 이름 — Gemini·Vertex /models/<이름>, Bedrock(유미 프로바이더 등) /model/<id>/invoke·converse, Azure /deployments/<이름>/
export function urlModel(url) {
  const u = String(url ?? ""), m = u.match(/\/models\/([^/:?]+)/) ?? u.match(/\/model\/([^/?]+)\/(?:invoke|converse)/) ?? u.match(/\/deployments\/([^/?]+)\//);
  if (!m) return ""; try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}
// 12-08 신고 #124: 플러그인 프로바이더(유미 등)는 본문·주소에 모델이 없을 수 있다 → 응답에 적힌 모델(Gemini modelVersion, OpenAI·Anthropic·OpenRouter model)
export function respModel(res) {
  const s = String(res ?? ""), m = s.match(/"modelVersion"\s*:\s*"([^"\\]{2,120})"/) ?? s.match(/"model"\s*:\s*"([^"\\]{2,120})"/);
  return m ? m[1] : "";
}
// 요청 기록 한 줄 → 모델 이름(본문 → 주소 → 응답)
export function logModel(l) {
  if (!l) return "";
  return modelIn(String(l.body ?? "")) || urlModel(l.url) || respModel(l.response);
}
// 12-08 신고 #124: 리스 설정(getDatabase plugins·pluginCustomStorage)에서 플러그인 프로바이더가 고른 모델을 어림(순수). 못 찾거나 여럿이 엇갈리면 ""
const MODEL_LIKE = /^(?:[\w.-]+\/)?(?:claude|gemini|gpt|o\d|chatgpt|deepseek|grok|llama|mistral|qwen|kimi|glm|command|sonar|anthropic\.|us\.anthropic|eu\.anthropic|google\/|openai\/|meta|gemma|nova|minimax)[\w.:@/-]*$/i;
export function pluginModel(db, nameHint = "") {
  const found = [];
  const walk = (v, key, depth, w) => {
    if (depth > 5 || found.length > 200) return;
    if (typeof v === "string") {
      let t = v.trim();
      if (/^[[{]/.test(t)) { try { return walk(JSON.parse(t), key, depth + 1, w); } catch { /* 글 */ } }
      if (t.length <= 120 && MODEL_LIKE.test(t) && !/embed|rerank|tts|whisper|dall-e|imagen|image/i.test(t)) found.push({ m: t, w: w + (/model/i.test(key) ? 2 : 0) + (/^(?:main|chat|default|selected|current)?_?model$/i.test(key) ? 1 : 0) - (/sub|aux|summar|trans|embed|fallback|list|models$/i.test(key) ? 3 : 0) });
      return;
    }
    if (Array.isArray(v)) { for (const x of v) walk(x, key, depth + 1, w - 1); return; }
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k, depth + 1, w);
  };
  const hint = String(nameHint ?? "").replace(/^pluginmodel:::/, "").toLowerCase();
  for (const p of Array.isArray(db?.plugins) ? db.plugins : []) {
    if (!p || p.enabled === false) continue;
    const nm = String(p.name ?? p.displayName ?? "").toLowerCase();
    const isProv = /provider|프로바이더|yumi|유미/.test(nm) || (hint && nm && (hint.includes(nm) || nm.includes(hint)));
    if (!isProv) continue;
    walk(p.realArg ?? p.arguments ?? {}, "", 0, hint && nm && (hint.includes(nm) || nm.includes(hint)) ? 2 : 0);
  }
  if (!found.length) return "";
  found.sort((a, b) => b.w - a.w);
  const top = found.filter((f) => f.w === found[0].w), names = [...new Set(top.map((f) => f.m))];
  return names.length === 1 ? names[0] : "";
}
// 12-06 PDF 쪽 토큰: Gemini usageMetadata.promptTokensDetails의 DOCUMENT(없으면 IMAGE — 구글 문서상 PDF 쪽은 IMAGE로 적힘) 값, 마지막 것(스트리밍 끝 조각)
export function docTokens(res) {
  const s = String(res ?? ""), pick = (mod) => { const all = [...s.matchAll(new RegExp(`\\{[^{}]*"modality"\\s*:\\s*"${mod}"[^{}]*\\}`, "g"))]; if (!all.length) return null; const m = all.at(-1)[0].match(/"tokenCount"\s*:\s*(\d+)/); return m ? Number(m[1]) : null; };
  return pick("DOCUMENT") ?? pick("IMAGE");
}
// needUsage: 토큰이 적힌 기록만(표시용). 판정만 할 땐 false — 순정 RisuAI는 스트리밍 응답을 기록하지 않는다(신고 #54)
// 12-09 리스바드는 플러그인 프로바이더 요청을 plugin://<이름> 기록으로 남긴다(requestBody·inputTokens·cachedTokens) → 일반 기록 모양으로
export function normLog(l) {
  if (!l || !/^plugin:\/\//i.test(String(l.url ?? ""))) return l;
  const body = l.body ?? (typeof l.requestBody === "string" ? l.requestBody : l.requestBody != null ? JSON.stringify(l.requestBody) : "");
  const inp = Number(l.inputTokens ?? l.usage?.inputTokens), cac = Number(l.cachedTokens ?? l.usage?.cachedTokens);
  const response = usageIn(l.response).input != null || !Number.isFinite(inp) ? l.response : JSON.stringify({ usage: { prompt_tokens: inp, cached_tokens: Number.isFinite(cac) ? cac : 0 } });
  return { ...l, body, response, plugin: true };
}
// 12-15 신고 #197(리스 데스크톱 앱): 스트리밍 응답은 늘 기록 0번 칸에 적혀서, 메인 응답(1~2분)을 기다리는 사이 보조 요청이 끼면
// 메인 칸엔 "Streamed Fetch"만 남고 실제 Gemini 응답(usageMetadata)은 그 보조 요청 칸으로 밀린다 → 메인 칸이 Gemini 호출인데 토큰이 없으면,
// 바로 옆(앞뒤 3칸 안) Gemini가 아닌 요청 칸에 Gemini 모양 응답이 하나만 있을 때 그것을 메인 응답으로 본다(둘 이상이면 모름)
const GEM_HOST = /^https?:\/\/[^/]*(googleapis\.com|aiplatform)/i, GEM_RES = /"usageMetadata"[\s\S]*"promptTokenCount"|"promptTokenCount"[\s\S]*"candidates"|"candidates"[\s\S]*"promptTokenCount"/;
function strayUsage(logs, since, until, needle, first) {
  const list = Array.isArray(logs) ? logs : [], inTime = (l) => { const t = Number(l?.timestamp); return !Number.isFinite(t) || (t >= since && t < until); };
  let main = -1;
  list.forEach((l, i) => { if (l && inTime(l) && String(l.body ?? "").includes(needle || MARKER) && !/\/cachedContents$/.test(String(l.url ?? "")) && (GEM_CALL.test(String(l.url ?? "")) || GEM_HOST.test(String(l.url ?? ""))) && usageIn(l.response).input == null && Number(l.status || 200) < 400 && (main < 0 || (first ? Number(l.timestamp) < Number(list[main].timestamp) : Number(l.timestamp) > Number(list[main].timestamp)))) main = i; });
  if (main < 0) return null;
  const near = list.map((l, i) => ({ l, i })).filter(({ l, i }) => i !== main && Math.abs(i - main) <= 3 && l && !GEM_CALL.test(String(l.url ?? "")) && !GEM_HOST.test(String(l.url ?? "")) && GEM_RES.test(String(l.response ?? "")) && usageIn(l.response).input != null);
  if (near.length !== 1) return null;
  return { ...list[main], response: near[0].l.response, strayFrom: near[0].i };
}
// 12-14 MCP 같은 도구를 쓴 턴은 요청이 두 번 이상 나간다(내 말 → 도구 호출 → 도구 결과를 붙여 다시). 뒤 요청은 방금 보낸 글을 거의 다 캐시로 읽으므로 그 값을 쓰면 안 걸린 턴도 걸린 것으로 보인다.
// 맨 끝 칸이 도구 결과면 뒤 요청이다(지난 턴의 도구 기록은 대화 중간에 있어 해당 없음). Gemini functionResponse · OpenAI role tool/function_call_output · Anthropic tool_result
function toolFollow(body) {
  const s = String(body ?? ""); if (!/functionResponse|function_response|"tool"|tool_result|function_call_output/.test(s)) return false;
  try {
    const b = JSON.parse(s), l = [b.contents, b.messages, b.input, b.request?.contents].find(Array.isArray)?.at(-1); if (!l) return false;
    const parts = [l.parts, l.content].find(Array.isArray) ?? [];
    return l.role === "tool" || l.type === "function_call_output" || parts.some((p) => p?.functionResponse || p?.function_response || p?.type === "tool_result");
  } catch { return false; }
}
export function readLogs(logs, since = 0, until = Infinity, needle = "", first = !!needle, needUsage = first) {
  let best = null, seen = 0; logs = Array.isArray(logs) ? logs.map(normLog) : logs;
  // 토큰을 읽을 땐 도구 결과 뒤의 요청을 뺀다. 첫 요청이 기록에 없으면 모르는 것으로 둔다(플러그인 기록은 한 줄뿐일 수 있어 그대로)
  if (needUsage && Array.isArray(logs)) logs = logs.filter((l) => !l || l.plugin || !String(l.body ?? "").includes(needle || MARKER) || !toolFollow(l.body));
  // 신고 #99: 원본 RisuAI 요청 기록엔 시각(timestamp)이 없다 → 예전엔 모두 걸러져 아무것도 못 찾았다. 시각이 없으면 시각 조건은 건너뛰고(기록은 최신순) 처음 맞는 것을 고른다
  const inTime = (l) => { const t = Number(l.timestamp); return !Number.isFinite(t) || (t >= since && t < until); };
  for (const l of Array.isArray(logs) ? logs : []) if (l && inTime(l) && String(l.body ?? "").includes(needle || MARKER) && !/\/cachedContents$/.test(String(l.url ?? "")) && ++seen && (!needUsage || usageIn(l.response).input != null || Number(l.status) >= 400) && (!best || (needUsage && usageIn(l.response).input == null && usageIn(best.response).input != null && String(l.body) === String(best.body) ? false : first ? l.timestamp < best.timestamp || (needUsage && usageIn(best.response).input == null) : l.timestamp > best.timestamp))) best = l;
  if (!best && needUsage) best = strayUsage(logs, since, until, needle, first);
  if (!best) return null;
  const bodyModel = modelIn(best.body);
  const docTok = docTokens(best.response);
  return { at: Number.isFinite(Number(best.timestamp)) ? Number(best.timestamp) : null, marked: String(best.body ?? "").includes(MARKER), model: bodyModel || urlModel(best.url) || respModel(best.response), ...(docTok != null ? { docTok } : {}), router: OPENROUTER.test(String(best.url ?? "")), native: GEM_CALL.test(String(best.url ?? "")) || geminiBody(best.body, (urlModel(best.url) || bodyModel)), gemini: GEM_CALL.test(String(best.url ?? "")) || isGeminiName(bodyModel) || (/"promptTokenCount"/.test(String(best.response ?? "")) && !/gemma/i.test(`${bodyModel} ${best.url ?? ""}`)) || geminiBody(best.body, (urlModel(best.url) || bodyModel)), ...usageExtra(best.response), ...usageIn(best.response), body: best.body, net: netOf(best), info: { host: String(best.url ?? "").match(/^https?:\/\/([^/:?]+)/)?.[1] ?? "", provider: String(best.response ?? "").match(/"provider"\s*:\s*"([^"\\]{1,60})"/)?.[1] ?? "", ...bodyOpts(best.body), seen, at: Number(best.timestamp), status: best.status ?? null, model: (urlModel(best.url) || bodyModel || respModel(best.response)), think: lastNum(best.response, "thoughtsTokenCount") ?? lastNum(best.response, "total_thought_tokens"), out: lastNum(best.response, "candidatesTokenCount") ?? lastNum(best.response, "total_output_tokens"), tier: tierOf(best.response, best.body), hasCacheField: /"cachedContentTokenCount"|"total_cached_tokens"|"cached_tokens"|"cache_read_input_tokens"/.test(String(best.response ?? "")), geminiUsage: /"promptTokenCount"/.test(String(best.response ?? "")) } };
}
// 12-09 신고 #124·#131: 리스는 응답 메시지마다 만든 모델을 generationInfo.model에 적는다(플러그인이 읽을 수 있는 채팅 데이터).
// 플러그인 프로바이더는 모델마다 리스 모델을 따로 등록한다 — 유미 "[PM] gemini-3.8-flash (Vertex AI …)", 컵케이크 "🧁 [그룹] 모델". aiModel 아이디면 "pluginmodel:::이름"·"custom".
export const PROVIDER_PLUGIN_RE = /provider[-_ ]?manager|cupcake|프로바이더/i;
export function msgModelOf(chat) {
  const list = Array.isArray(chat?.message) ? chat.message : [];
  for (let i = list.length - 1; i >= 0; i--) { const m = list[i]; if (m?.role === "user") continue; const raw = String(m?.generationInfo?.model ?? "").trim(); if (raw) return parseGenModel(raw); }
  return null;
}
// "pluginmodel:::[PM] gemini-3.8-flash (Vertex AI · 서울)" → { raw, plugin: true, model: "gemini-3.8-flash" }
export function parseGenModel(raw) {
  let s = String(raw ?? "").trim(), plugin = false;
  if (/^pluginmodel:::/i.test(s)) { plugin = true; s = s.replace(/^pluginmodel:::/i, ""); }
  if (s === "custom") return { raw, plugin: true, model: "" };
  if (/^\s*(\[PM\]|🧁)/u.test(s)) plugin = true;
  if (/^(openrouter|reverse_proxy|openai|anthropic|google|vertex|cohere|mistral|deepseek|ollama|ooba|kobold|novelai|horde)$/i.test(s)) return { raw, plugin, model: "" };   // 연결 이름뿐
  const model = s.replace(/^\s*🧁\s*/u, "").replace(/^\s*\[[^\]]{1,40}\]\s*/, "").replace(/\s*\([^()]*\)\s*$/, "").trim();
  return { raw, plugin, model };
}
