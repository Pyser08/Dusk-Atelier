// 2.2.4 기록·회상 전에 응답 글 정리(순수): 생각 글(<think> 등)은 통째로 빼고, HTML 태그는 벗기되 안의 글자는 남긴다.
//   카드·플러그인이 넣은 태그와 모델의 생각 글이 기록 모델 입력을 차지하던 것(Archive Center 2가 잰 값: 태그가 글의 약 17%).
//   상태창처럼 HTML 안에 든 정보(호감·소지품)는 글자로 남는다. '<마법의 검>', '<3', 'a < b'처럼 HTML이 아닌 꺾쇠는 건드리지 않는다.
const REASONING = /<(think|thinking|thoughts?|reasoning|reflection|scratchpad)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DROP = /<(style|script|svg|template|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const TAGS = "a|abbr|article|aside|audio|b|big|blockquote|body|br|button|caption|center|cite|code|col|colgroup|dd|del|details|dfn|div|dl|dt|em|figcaption|figure|font|footer|h[1-6]|header|hr|html|i|iframe|img|input|ins|kbd|label|li|main|mark|meter|nav|ol|option|p|picture|pre|progress|q|rp|rt|ruby|s|samp|section|select|small|source|span|strike|strong|sub|summary|sup|table|tbody|td|textarea|tfoot|th|thead|time|tr|tt|u|ul|var|video|wbr";
const TAG = new RegExp(`<\\/?(?:${TAGS})\\b(?:\\s[^<>]*)?\\/?>`, "gi");
const BLOCK = /^<\/?(?:br|p|div|li|tr|h[1-6]|blockquote|section|article|header|footer|details|summary|table|ul|ol|dl|dt|dd|hr|pre|figure|figcaption|main|nav|aside)\b/i;
const ENT = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", "#39": "'" };
// 2.5.7 기록이 끝난 응답에 삽화 표식({{inlay::…}}·![](…))만 덧붙은 경우: 이것을 뺀 글이 예전과 같으면 같은 응답으로 본다(다시 기록하지 않게)
export const plainOf = (text) => { const s = String(text ?? ""); return /\{\{|!\[/.test(s) ? s.replace(/\{\{(?:inlay|inlayed|inlayeddata|image|img|asset|emotion|video|audio|raw|path)(?:::[^{}]*)?\}\}/gi, "").replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : s; };
export function cleanForMemory(text) {
  let s = String(text ?? "");
  if (!/[<&]/.test(s)) return s;
  s = s.replace(REASONING, "").replace(DROP, "");
  s = s.replace(TAG, (m) => (BLOCK.test(m) ? "\n" : ""));
  s = s.replace(/&(nbsp|amp|lt|gt|quot|apos|#39);/g, (_, k) => ENT[k]).replace(/&#(\d{1,6});/g, (m, n) => { const c = Number(n); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; });
  return s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
// 12-12 프로바이더 플러그인(유미·컵케이크)이 답에 덧붙인 글: 이야기가 아니므로 AI에게 읽히는 사본에서만 뺀다. 저장된 채팅·요청·원문 대조값(cleanForMemory)은 그대로다.
//   유미: 두 번째부터의 생각·웹 검색 결과 상자, 도구 호출, 서명 표식. 컵케이크: 답 끝 출처 목록·차단/끊김 안내, 출력 소진 안내. 끊겨서 안 닫힌 <Thoughts>는 글 끝까지 생각이다.
//   이 흔적이 없는 글은 한 글자도 바꾸지 않는다(회상 조각 해시가 그대로여야 벡터를 다시 만들지 않는다).
const TRACE_HINT = /data-pm-|<!--\s*(?:pm:|cpm-)|<tool_call>|### Sources|\[⚠️ |<Thoughts>/;
export function stripProviderTraces(text) {
  const raw = String(text ?? ""); if (!TRACE_HINT.test(raw)) return raw;
  const s = raw
    .replace(/<details\b[^>]*\bdata-pm-(?:thinking|web-search)="[^"]*"[^>]*>[\s\S]*?<\/details>/g, "\n")
    .replace(/<tool_call>[\s\S]*?<\/tool_call>/g, "\n")
    .replace(/<!--\s*pm:(?:think|tool):v\d+:[a-z]:[A-Za-z0-9_-]+\s*-->/g, "")
    .replace(/<!--cpm-output-exhausted:v\d+-->[\s\S]*?<!--\/cpm-output-exhausted:v\d+-->/g, "")
    .replace(/\n\n### Sources\n(?:- \[[^\n]*\]\(<[^\n]*>\)(?:\n|$))+\s*$/, "")
    .replace(/\n\n\[⚠️ (?:Gemini Safety Block|Content Filter|Claude Refusal|응답이 중간에 끊겼어요): [^\n]*\s*$/, "")
    .replace(/^\s*<Thoughts>(?![\s\S]*<\/Thoughts>)[\s\S]*$/, "");
  return s === raw ? raw : s.replace(/\n{3,}/g, "\n\n").trim();
}
// 12-12 태그·꾸밈은 두고 생각 글과 프로바이더가 덧붙인 글만 뺀다. 응답 원문에서 날짜·이름·발췌를 바로 찾는 곳용(생각 속에 적다 만 상태줄이 지금 날짜로 잡히던 문제)
export function dropThinking(text) {
  const raw = stripProviderTraces(text);
  return /<(?:think|thought|reason|reflection|scratchpad)/i.test(raw) ? raw.replace(REASONING, "").trimStart() : raw;
}
// 11-30 원문 회상 전용 정리: 이야기가 아닌 글(모델이 붙인 HTML 주석, 고르지 않은 선택지, 팁)을 조각에서 뺀다.
//   고르지 않은 선택지가 들어가면 안 일어난 일을 겪은 일로 읽는다. cleanForMemory는 기억의 원문 대조값(memanchor)에 쓰여 바꾸면 쌓인 기억이 끊기므로 따로 둔다.
//   닫힌 짝만 지운다. 유저 글은 주석만 뺀다(직접 쓴 태그일 수 있다).
const COMMENT = /<!--[\s\S]*?-->/g;
const OFFSTORY = /<(aos|choices?|options?|suggestions?|tips?)\s*>[\s\S]*?<\/\1\s*>/gi;
export function cleanForRecall(text, { user = false } = {}) {
  const s = String(text ?? "").replace(COMMENT, "\n");
  return cleanForMemory(user ? s : s.replace(OFFSTORY, "\n"));
}
// 긴 응답 나누기: max자를 넘으면 문단(빈 줄) → 줄 → 문장 경계에서 나눈다. 반환: 조각 배열(짧으면 [text])
export function splitParts(text, max = 6000) {
  const s = String(text ?? "");
  if (s.length <= max) return [s];
  const out = []; let rest = s;
  while (rest.length > max) {
    const win = rest.slice(0, max);
    let cut = Math.max(win.lastIndexOf("\n\n"), -1);
    if (cut < max * 0.5) cut = win.lastIndexOf("\n");
    if (cut < max * 0.5) cut = Math.max(win.lastIndexOf(". "), win.lastIndexOf("다. "), win.lastIndexOf("? "), win.lastIndexOf("! "));
    if (cut < max * 0.5) cut = max; else cut += 1;
    out.push(rest.slice(0, cut).trim()); rest = rest.slice(cut);
  }
  if (rest.trim()) out.push(rest.trim());
  return out.filter(Boolean);
}
// 나눠 읽은 조각별 분석 결과를 하나로: 배열은 이어 붙이고, 객체는 안쪽까지 합치고, 값은 앞 조각 것을 쓴다(비었으면 뒤 것).
// 장면은 요약을 이어 붙이고(400자, 문장 끝에서 자름 — #230), 바뀜 여부는 하나라도 바뀌면 바뀜.
export function mergeParts(results) {
  const list = (results ?? []).filter((r) => r && typeof r === "object");
  if (list.length <= 1) return list[0] ?? null;
  const merge = (a, b) => {
    if (Array.isArray(a) || Array.isArray(b)) return [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])];
    if (a && typeof a === "object" && b && typeof b === "object") { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = k in o ? merge(o[k], v) : v; return o; }
    return a === undefined || a === null || a === "" ? b : a;
  };
  let out = list[0];
  for (const r of list.slice(1)) {
    const sa = out.scene, sb = r.scene;
    out = merge(out, r);
    if (sa && sb) out.scene = { ...sa, sum: cutSentence([sa.sum, sb.sum].filter(Boolean).join(" "), SUM_MERGED), facts: [...(sa.facts ?? []), ...(sb.facts ?? [])].slice(0, 6), who: [...new Set([...(sa.who ?? []), ...(sb.who ?? [])])], changed: !!(sa.changed || sb.changed), place: sa.place || sb.place, when: sa.when || sb.when };
  }
  return out;
}
// 12-16 신고 #230: 긴 응답을 조각으로 나눠 기록한 뒤 장면 요약을 합칠 때 400자에서 문장 중간에 잘렸다 → 넘치면 문장 끝에서 자른다
export const SUM_MERGED = 400;   // 표시용이라 길게 두지 않는다(사용자 결정) — 문장 끝에서만 자른다
export function cutSentence(t, n) {
  const s = String(t ?? ""); if (s.length <= n) return s;
  const head = s.slice(0, n); let end = -1;
  for (const m of head.matchAll(/[.!?。…](?=\s|$)|[다요죠음함됨](?=[.\s]|$)/g)) end = m.index + m[0].length;
  if (end >= n * 0.5) return head.slice(0, end).trim();
  const sp = head.lastIndexOf(" "); return (sp >= n * 0.5 ? head.slice(0, sp) : head).trim() + "…";
}
// 12-16 신고 #226: 루네 답에 모델 생각(<Thoughts>…)이 그대로 나왔다(루네는 <think>만 뺐다). 닫힌 생각 상자는 빼고, 닫히지 않은 여는 태그만 있으면 태그만 뗀다(답까지 지우지 않게)
export function dropReasoningKeep(text) {
  return String(text ?? "").replace(REASONING, "").replace(/^\s*<(?:think|thinking|thoughts?|reasoning)\b[^>]*>/i, "").trim();
}
