// 채팅 메시지 텍스트 공통 처리 (장기기억용).
const txt = (v) => typeof v === "string" ? v : Array.isArray(v) ? v.map((p) => typeof p === "string" ? p : txt(p?.text ?? p?.data ?? p?.content ?? "")).join("\n") : v && typeof v === "object" ? txt(v.text ?? v.data ?? v.content ?? v.mes ?? v.message ?? "") : String(v ?? "");

// 12-21 가볍게: 다섯 칸을 모두 글로 바꾼 뒤 고르던 것을 앞에서부터 보다가 첫 글에서 멈춘다(긴 채팅에서 메시지마다 불림 · 결과 같음)
const NONBLANK = /\S/;
export const extractMessageText = (m) => { if (!m) return ""; for (const x of [m.data, m.content, m.text, m.mes, m.message]) { if (x == null) continue; const v = txt(x); if (NONBLANK.test(v)) return v; } return ""; };
export const isUserMessage = (m) => m?.role === "user" || m?.isUser === true || m?.is_user === true || m?.type === "user" || m?.role === "human";

// 확정된 AI 응답의 위치: 마지막 사용자 메시지 바로 앞의 (비어 있지 않은) AI 응답. 없으면 -1.
// 사용자가 다음 말을 보냈다는 건 직전 응답을 받아들였다는 뜻이라, 그 응답은 더 리롤되지 않는다.
export function confirmedAiIndex(messages) {
  const list = messages ?? []; let u = -1;
  for (let i = list.length - 1; i >= 0; i--) if (isUserMessage(list[i])) { u = i; break; }
  for (let i = u - 1; i >= 0; i--) if (!isUserMessage(list[i]) && extractMessageText(list[i]).trim()) return i;
  return -1;
}

// 예전 데이터 호환용 해시: 기존 버전은 정규화한 본문 앞 200자만 사용했다.
export function hashText(text, len = 200) {
  // 12-21 가볍게: 앞 len자만 쓰는데 긴 글 전체를 정리하고 있었다 → 넉넉한 앞부분만 정리해 보고, 모자라면 전체로(결과 같음)
  const raw = String(text ?? ""), cut = Math.max(len * 8, 1024);
  let s = null;
  if (raw.length > cut) { const p = raw.slice(0, cut).replace(/\s+/g, " ").trimStart(); if (p.length > len) s = p.slice(0, len); }
  if (s === null) s = raw.replace(/\s+/g, " ").trim().slice(0, len);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

// 본문 전체를 훑는 64비트(두 개의 32비트 해시 결합) 해시.
// 암호학적 용도가 아니라 대화 메시지를 구별하기 위한 값이다.
// 2.2.22 성능: 같은 글이면 다시 계산하지 않는다(큰 채팅은 위키를 열 때마다 전체 해시에 1초 넘게 걸렸다). 최대 2만 개까지 기억
const FTH = new Map(), FTH_MAX = 5000;   // 점검 보고(#83) 2-5: 본문을 키로 2만 개(긴 채팅이면 수십 MB)는 폰에 무겁다 → 5천 개
export function fullTextHash(text) {
  const raw = String(text ?? "");
  const hit = FTH.get(raw); if (hit !== undefined) return hit;
  const out = fullTextHash0(raw);
  if (raw.length >= 64) { if (FTH.size >= FTH_MAX) FTH.delete(FTH.keys().next().value); FTH.set(raw, out); }
  return out;
}
const isSpace = (c) => c === 32 || (c >= 9 && c <= 13) || (c >= 160 && (c === 160 || c === 0x1680 || (c >= 0x2000 && c <= 0x200a) || c === 0x2028 || c === 0x2029 || c === 0x202f || c === 0x205f || c === 0x3000 || c === 0xfeff));   // 정규식 \s와 같은 글자
function fullTextHash0(text) {
  // 12-28 신고 #368: 이어진 공백을 한 칸으로 접은 글을 새로 만들지 않고 훑으면서 바로 접는다(긴 채팅에서 말마다 불림 · 결과 같음)
  const s = String(text ?? "");
  let a = 0x811c9dc5, b = 0x9e3779b9, gap = false, begun = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (isSpace(c)) { gap = begun; continue; }
    begun = true; if (gap) { gap = false; a = Math.imul(a ^ 32, 0x01000193) >>> 0; b = Math.imul(b ^ 32, 0x01000193) >>> 0; }
    a ^= c; a = Math.imul(a, 0x01000193) >>> 0;
    b ^= c; b = Math.imul(b, 0x01000193) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

// 실제 메시지 ID가 있으면 본문 전체 해시와 함께 식별한다.
// chatId가 없는 오래된/가져온 메시지는 본문 전체 해시만 사용한다.
export const messageIdOf = (m) => typeof m?.chatId === "string" && m.chatId && !m.chatId.startsWith("inherited:") ? m.chatId : null;
export const messageIdentity = (m) => {
  const mid = messageIdOf(m);
  return `${mid ? `mid:${mid}:` : "body:"}${fullTextHash(extractMessageText(m))}`;
};
export const legacyMessageHash = (m) => hashText(extractMessageText(m));
export const snippet = (text, n = 80) => { const s = String(text ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

// safety.js의 isGenerating과 같은 판정(그 파일은 TS 모듈을 끌어와 테스트에서 못 쓴다).
// 채팅 하나가 생성 중인지 (캐릭터 전체를 가져오지 않고 채팅 하나만으로 판정할 때 쓴다)
export const isChatStreaming = (c) => c?.isStreaming === true || c?.message?.at?.(-1)?.isStreaming === true || c?.message?.at?.(-1)?.streaming === true;
export const isChatGenerating = (ch) => (ch?.chats ?? []).some(isChatStreaming);
