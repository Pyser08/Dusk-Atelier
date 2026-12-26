// 12-26 신고 #350: 다음 턴에 캐시가 새로 시작될지 미리 안다(어차피 새로 시작할 때 토글·작가의 노트를 바꾸면 손해가 적다). 순수 함수.
// 어림하지 않는다 — 옛 대화를 실제로 자르는 함수(cutUntil)에 '내 말이 하나 더 온 채팅'을 넣어 그대로 돌려 본다.
import { cutUntil, chatTokens, CUT_FULL, CUT_EARLY } from "./historytrim.js";
import { extractMessageText, isUserMessage } from "./chattext.js";
export const DUE = 0.8;
/** 다음에 올 내 말: 최근 내 말 다섯 개 가운데 길이가 가운데인 것 */
export function likelyNext(msgs) {
  const l = msgs.filter((m) => isUserMessage(m)).slice(-5).sort((a, b) => extractMessageText(a).length - extractMessageText(b).length);
  return { role: "user", data: l.length ? extractMessageText(l[Math.floor(l.length / 2)]) : "" };
}
/** m: 이번 턴에 쓴 자르기 값 { lim, held, lag, fixed, mem, resp, rMax } · pile: 쌓인 기억 글(gemtail.piled) → { why: "trim"|"ledger" } 또는 null */
export function forecastBreak(msgs, m, pile = null) {
  if (!Array.isArray(msgs) || msgs.length < 4 || isUserMessage(msgs.at(-1))) return null;   // 답이 온 뒤에만
  if (m && m.n != null && m.n !== msgs.length - 1) m = null;   // 이번 답을 만든 요청에서 적은 값이 아니다(자르기를 껐거나 말을 지웠음)
  if (!m) return pile?.next ? { why: "ledger" } : null;
  const next = [...msgs, likelyNext(msgs)], p = pile ?? { tok: 0, near: false, k: 1, loose: 1 };
  const whole = (chatTokens(next, m.held + 1) + m.fixed + m.mem + p.tok) * p.k + m.resp, full = !!(m.rMax && m.rMax < 1e6 && (p.tok > 0 || m.hold > 0) && whole > m.rMax * (p.loose ?? 1));
  const e = full ? CUT_FULL : p.near ? CUT_EARLY : 1;
  if (Number.isFinite(m.lim) && cutUntil(next, { held: m.held, limit: full ? m.lim0 ?? m.lim : m.lim, coveredAt: next.length - 1 - m.lag, early: e }).moved) return { why: "trim", cut: e * DUE };   // 예고한 턴엔 이 몫만 차도 자른다
  return p.next ? { why: "ledger" } : null;
}
