// RisuBard 모델 프리셋(Gemini)용 캐시 맞춤 (순수, 11-30): 호스트가 모든 system 글을 맨 앞 systemInstruction으로 모아, 매 턴 바뀌는 기억이 대화보다 앞에 와 캐시가 깨진다.
// → 요청 사본에서 대화가 시작된 뒤의 Dusk 글([Dusk …])만 같은 자리의 user 글로 보낸다(글·순서는 그대로).
// 프리셋·봇·모듈·로어북의 system(출력 형식 지시 등)은 건드리지 않는다 — 지시가 약해져 상태창 태그 등이 깨질 수 있다.
import { MARKER } from "./memoryinject.js";
export const TAIL_MARK = "[System · Dusk]\n";
const isTail = (m) => m?.role === "user" && typeof m.content === "string" && m.content.startsWith(TAIL_MARK.trim());
// 인물 위키·정리 노트(pot replaceWikiMarker)는 맨 앞 system 묶음 바로 뒤에 들어가고 매 턴 바뀐다 → 마지막 유저 말 바로 앞으로 옮긴다.
// 유저 말 앞이라 모델이 마지막에 읽는 것은 여전히 유저의 입력이다(뒤에 두면 입력을 건너뛰는 문제가 있었다). 글은 그대로.
const WIKI_RE = /^\s*<!-- RISUPOT_(WIKI_REFERENCE|DIRECTOR_NOTE)_START -->/;
const MOVE = "[Dusk · module images]";   // 모듈 호환 안내: 장면 따라 바뀌는데 대화 앞에 들어간다
const isWiki = (m) => m?.role === "system" && typeof m.content === "string" && (WIKI_RE.test(m.content) || m.content.startsWith(MOVE));
const lastUserAt = (l) => { for (let i = l.length - 1; i >= 0; i--) if (l[i]?.role === "user" && !isTail(l[i])) return i; return -1; };
export function moveWiki(messages) {
  const list = Array.isArray(messages) ? messages : [], wiki = list.filter(isWiki); if (!wiki.length) return list;
  const rest = list.filter((m) => !isWiki(m)), at = lastUserAt(rest); if (at < 0) return list;
  return [...rest.slice(0, at), ...wiki.map((m) => ({ ...m, role: "user", content: TAIL_MARK + m.content })), ...rest.slice(at)];
}
// Gemini로 가는 요청 사본에 하는 일 전부
// 위키 훅이 글만 지우고 남긴 빈 system 칸(한 칸만 밀려도 그 뒤 캐시가 모두 깨진다)
const hollow = (m) => m?.role === "system" && typeof m.content === "string" && !m.content.trim() && !m.multimodals?.length;
const dropHollow = (list) => (Array.isArray(list) && list.some(hollow) ? list.filter((m) => !hollow(m)) : list);
export const fitGemini = (messages) => tailToUser(moveWiki(dropHollow(messages)));
export function tailToUser(messages) {
  const list = Array.isArray(messages) ? messages : []; let i = 0; while (i < list.length && list[i]?.role === "system") i++;
  const hit = (m, k) => k >= i && m?.role === "system" && typeof m.content === "string" && m.content.startsWith("[Dusk");
  if (!list.some(hit)) return list;
  return list.map((m, k) => (k >= i && m?.role === "system" && typeof m.content === "string" && m.content.startsWith("[Dusk") ? { ...m, role: "user", content: TAIL_MARK + m.content } : m));
}
// 호스트가 실패 뒤 같은 요청을 다시 훅에 넣을 때: 바꿔 둔 글을 system으로 되돌리고, 다른 훅이 새로 넣은 같은 블록(첫 줄이 같은 [Dusk …])이 있으면 옛것을 뺀다.
export function untail(messages) {
  const list = Array.isArray(messages) ? messages : []; if (!list.some(isTail)) return list;
  const head = (t) => { const l = String(t).split("\n", 1)[0]; return l.startsWith("[Dusk") ? l : ""; };
  const fresh = new Set(list.filter((m) => m?.role === "system" && typeof m.content === "string").map((m, i) => (i === 0 ? "" : head(m.content))).filter(Boolean));
  return list.flatMap((m) => { if (!isTail(m)) return [m]; const content = m.content.slice(TAIL_MARK.trim().length).replace(/^\n/, ""); if (!content.trim() || WIKI_RE.test(content)) return [];   // 위키는 위키 훅이 다시 넣는다(앞에서 글을 지워 빈 껍데기만 남은 것 포함)
    return fresh.has(head(content)) ? [] : [{ ...m, role: "system", content }]; });
}
// 요청 기록(getFetchLogs)에서 since 뒤의 '기억이 들어간 요청' 중 가장 새것을 본다. 없으면 null.
// 반환 {gemini, cached, input}: 주소로 판정하고, 응답에 있으면 실제 캐시 토큰을 함께 준다. 글은 밖으로 내보내지 않는다.
const GEM_CALL = /\/models\/gemini[^/:?]*:(streamGenerateContent|generateContent)(\?|$)/i;   // 개인 프록시도 알아보게 경로로 판정. gemma는 캐시 이득을 확인하지 못해 뺌
const lastNum = (s, k) => { const all = [...String(s ?? "").matchAll(new RegExp(`"${k}"\\s*:\\s*(\\d+)`, "g"))]; return all.length ? Number(all.at(-1)[1]) : null; };
// 응답에 적힌 실제 토큰: Gemini · Anthropic(읽기·쓰기가 따로) · OpenAI 호환
function usageIn(res) {
  const g = lastNum(res, "promptTokenCount"); if (g != null) return { input: g, cached: lastNum(res, "cachedContentTokenCount") ?? 0 };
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
function modelIn(body) { try { return String(JSON.parse(body)?.model ?? ""); } catch { return ""; } }
export function readLogs(logs, since = 0, until = Infinity, needle = "", first = !!needle) {
  let best = null, seen = 0;
  for (const l of Array.isArray(logs) ? logs : []) if (l && Number(l.timestamp) >= since && Number(l.timestamp) < until && String(l.body ?? "").includes(needle || MARKER) && !/\/cachedContents$/.test(String(l.url ?? "")) && ++seen && (!first || usageIn(l.response).input != null || Number(l.status) >= 400) && (!best || (first ? l.timestamp < best.timestamp || usageIn(best.response).input == null : l.timestamp > best.timestamp))) best = l;
  if (!best) return null;
  const bodyModel = modelIn(best.body);
  return { model: bodyModel || (String(best.url ?? "").match(/\/models\/([^/:?]+)/)?.[1] ?? ""), gemini: GEM_CALL.test(String(best.url ?? "")) || /(^|\/)gemini/i.test(bodyModel), ...usageIn(best.response), body: best.body, info: { host: String(best.url ?? "").match(/^https?:\/\/([^/:?]+)/)?.[1] ?? "", provider: String(best.response ?? "").match(/"provider"\s*:\s*"([^"\\]{1,60})"/)?.[1] ?? "", ...bodyOpts(best.body), seen, at: Number(best.timestamp), status: best.status ?? null, model: String(best.url ?? "").match(/\/models\/([^/:?]+)/)?.[1] ?? bodyModel, think: lastNum(best.response, "thoughtsTokenCount"), out: lastNum(best.response, "candidatesTokenCount"), tier: String(best.response ?? "").match(/"(?:trafficType|serviceTier)"\s*:\s*"([^"]+)"/)?.[1] ?? "", hasCacheField: /"cachedContentTokenCount"|"cached_tokens"|"cache_read_input_tokens"/.test(String(best.response ?? "")) } };
}
