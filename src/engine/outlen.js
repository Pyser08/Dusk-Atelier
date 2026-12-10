// 12-07 출력량(사용자 요청): 요청 맨 앞에 '본문 글자 수 몇 자 이상 몇 자 이하'(추론 제외) 지침 한 줄. 순수 로직.
// 값이 같으면 글이 늘 같아서 맨 앞에 둬도 캐시를 깨지 않는다.
// 12-10 강화(사용자: 잘 안 지켜짐): 맨 앞 한 줄은 긴 대화 뒤에서 묻힌다 → 마지막 내 말 바로 앞(Dusk 글 자리, 어차피 매 턴 바뀌는 곳)에
// 짧은 다짐 + 직전 응답의 실제 글자 수 피드백을 넣는다. 맨 앞 줄은 그대로 둬서 캐시 앞부분은 안 바뀐다.
export const OUTLEN_MARK = "[Output length]";
export const OUTLEN_TAIL = "[Dusk · output length]";
const clampN = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, 100000) : 0; };
// {min, max} → 0은 '제한 없음'. 둘 다 0이면 null. min > max면 서로 바꾼다
export function normalizeOutLen(v) {
  let min = clampN(v?.min), max = clampN(v?.max);
  if (min && max && min > max) [min, max] = [max, min];
  return min || max ? { min, max } : null;
}
const n = (x) => x.toLocaleString("en-US");
const rangeOf = (r) => (r.min && r.max ? `between ${n(r.min)} and ${n(r.max)} characters` : r.min ? `at least ${n(r.min)} characters` : `at most ${n(r.max)} characters`);
// 문단 수 어림(한 문단 300자 안팎): 모델은 글자 수를 세지 못해 문단 수로 바꿔 주면 훨씬 잘 맞춘다
const PARA = 300;
function paraHint(r) {
  const lo = r.min ? Math.max(1, Math.round(r.min / PARA)) : 0, hi = r.max ? Math.max(1, Math.round(r.max / PARA)) : 0;
  if (lo && hi) return lo === hi ? `about ${lo} paragraph${lo > 1 ? "s" : ""}` : `about ${lo}–${hi} paragraphs`;
  return lo ? `at least ${lo} paragraph${lo > 1 ? "s" : ""}` : `no more than ${hi} paragraph${hi > 1 ? "s" : ""}`;
}
export function outLenText(v) {
  const r = normalizeOutLen(v); if (!r) return "";
  return `${OUTLEN_MARK} Write the visible reply body ${rangeOf(r)} long, counting spaces (${paraHint(r)} of roughly ${PARA} characters each). Reasoning or thinking is not counted. This length rule outranks any other length guidance in the prompt. Reach the length with story content, not padding, and never stop mid-sentence to fit the count.`;
}
// 응답 본문 글자 수(어림): 추론·코드·스타일 블록과 HTML 태그를 뺀다
const BLOCKS = /<(think|thinking|thoughts|reasoning|style|script)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
export function bodyLen(text) {
  return String(text ?? "").replace(BLOCKS, "").replace(/```[\s\S]*?```/g, "").replace(/<[^<>]{0,400}>/g, "").replace(/\{\{[^{}]{0,200}\}\}/g, "").replace(/\n{2,}/g, "\n").trim().length;
}
const textOf = (m) => (typeof m?.content === "string" ? m.content : Array.isArray(m?.content) ? m.content.map((p) => (typeof p === "string" ? p : p?.text ?? "")).join("") : "");
// 마지막 내 말 바로 앞에 넣을 다짐 글. 직전 응답이 범위를 10% 넘게 벗어났으면 실제 글자 수를 알려 준다
export function outLenTail(v, prevLen = 0) {
  const r = normalizeOutLen(v); if (!r) return "";
  let fb = "";
  if (prevLen > 0) {
    if (r.min && prevLen < r.min * 0.9) fb = ` Your previous reply was only about ${n(prevLen)} characters, which is too short — write noticeably more this time (${paraHint(r)}).`;
    else if (r.max && prevLen > r.max * 1.1) fb = ` Your previous reply was about ${n(prevLen)} characters, which is too long — write noticeably less this time (${paraHint(r)}).`;
  }
  return `${OUTLEN_TAIL} Reminder: this reply's visible body must be ${rangeOf(r)} (${paraHint(r)}), reasoning excluded.${fb}`;
}
// 12-10 캐시 깨짐(2.4.10 신고: 프리픽스 13% 고정): 끝 다짐을 system 칸으로 넣었더니, system 글을 모두 맨 앞 systemInstruction으로 모으는 Gemini 연결에서
// 매 턴 바뀌는 피드백(직전 글자 수)이 시스템 프롬프트 끝에 붙어 대화 전체가 매 턴 캐시를 잃었다 → 끝 다짐은 user 칸으로 넣는다(제자리에 남음).
const isOurs = (m) => (m?.role === "system" && textOf(m).startsWith(OUTLEN_MARK)) || ((m?.role === "system" || m?.role === "user") && textOf(m).startsWith(OUTLEN_TAIL));
// 캐시 맞춤이 옮겨 둔 Dusk 글([System · Dusk]…, [Dusk …])은 '내 말'로 치지 않는다
const isRealUser = (m) => m?.role === "user" && !/^\s*\[(?:System · Dusk|Dusk)\b/.test(textOf(m));
// 맨 앞(0번)에 system 한 칸 + 마지막 내 말 바로 앞에 다짐 한 칸(user). 예전에 넣은 우리 칸은 빼고 다시 넣는다
// prefillOk: 메인 모델이 프리필(끝의 assistant 칸)을 받는가(리스 prefillsupported와 같은 기준: Claude). 못 받는 모델(Gemini 등)이면 끝 프리필 뒤에 다짐을 둬 user로 끝나게 한다
export function insertOutLen(messages, v, { prefillOk = true } = {}) {
  const list = (Array.isArray(messages) ? messages : []).filter((m) => !isOurs(m));
  const t = outLenText(v); if (!t) return list;
  // 12-10: 끝에 프리필(assistant)이 있으면 예전엔 거기서 멈춰 다짐을 프리필 뒤(맨 끝)에 붙였다 → 프리필이 마지막이 아니게 되고 Gemini 4 캐시 맞춤도 막혔다. 진짜 내 말을 먼저 찾는다
  let lastUser = -1, lastAi = -1;
  const chatUser = (m) => isRealUser(m) && typeof m.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore";   // 대화 표식(memo)이 있는 내 말 먼저(내 말 뒤 프리셋 지침도 user 칸이라)
  for (let i = list.length - 1; i >= 0; i--) if (chatUser(list[i])) { lastUser = i; break; }
  if (lastUser < 0) for (let i = list.length - 1; i >= 0; i--) if (isRealUser(list[i])) { lastUser = i; break; }
  for (let i = (lastUser < 0 ? list.length : lastUser) - 1; i >= 0; i--) if (list[i]?.role === "assistant") { lastAi = i; break; }
  const tail = { role: "user", content: outLenTail(v, lastAi >= 0 ? bodyLen(textOf(list[lastAi])) : 0) };
  const out = [{ role: "system", content: t }, ...list];
  if (lastUser < 0) return [...out, tail];
  // 12-10 신고 #141: 2.4.14에서 다짐을 내 말 앞으로 옮기자, 프리필 토글을 켠 프리셋 + Gemini는 요청이 assistant로 끝나 400(예전엔 다짐이 끝에 붙어 우연히 통과)
  const trailingAi = list.slice(lastUser + 1).some((m) => m?.role === "assistant") && list.filter((m) => m?.role !== "system").at(-1)?.role === "assistant";
  if (trailingAi && !prefillOk) return [...out, tail];
  out.splice(lastUser + 1, 0, tail);
  return out;
}
