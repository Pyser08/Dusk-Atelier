// 12-23 캐시가 얼마나 이어졌는지 재기(사용자 목표: 서버 문제가 아니면 95% 이상). 글은 저장하지 않고 숫자·지문만 쓴다.
// '캐시 ÷ 전체 입력'만으로는 잴 수 없다: 이번에 새로 붙은 글과 끝 약 2,050토큰(구글 문서: 늘 다시 계산)은 원래 캐시될 수 없어, 짧은 채팅은 완벽해도 95%가 안 된다
//   → 이어진 비율 = 실제 캐시 ÷ (직전 요청과 이번 요청 중 짧은 쪽 − 2,050). 모델이 알려 준 토큰 숫자만 쓰니 모델 이름·연결 방식과 상관없이 똑같이 잰다
import { estimateTokens } from "./tokens.js";
export const SLACK = 2050, GOAL = 0.95, WARM_MS = 5 * 60e3;
// 12-25 신고 #341·#343: 유미 같은 프로바이더가 글을 PDF·그림으로 바꿔 보내면 실제 입력이 Dusk가 내보낸 글(sentTok, 어림)의 절반도 안 된다(약 3만 → 11,962, 4만 넘게 → 804).
//   그때는 앞 글이 같아도 파일이 새로 만들어져 캐시가 이어지기 어렵다 → Dusk 칸이나 서버 탓으로 적지 않고, 이어진 비율·학습에서도 뺀다
export const converted = (r) => !!(r?.hook && r.sentTok > 0 && r.input > 0 && r.input < r.sentTok * 0.5 && r.sentTok - r.input > 4000);
// 12-25 변환 턴의 값 비교(어림): 지금(파일로 보냄) ↔ 글로 보내고 캐시가 잘 이어질 때. 새로 읽는 값을 1로 치면 캐시로 읽는 값은 0.1(Gemini·Claude 같음),
//   글로 보낼 때 새로 읽는 몫은 끝 약 2,050토큰 + 새 턴 약 1,000토큰으로 본다. side: file 지금이 더 쌈 · text 글이 더 쌈 · same 비슷함(4분의 1 안쪽 차이는 어림 오차로 본다)
export function convertCost(r) {
  if (!converted(r)) return null;
  const file = r.input - Math.min(r.input, r.cached || 0) * 0.9, text = r.sentTok * 0.1 + Math.min(r.sentTok, SLACK + 1000) * 0.9;
  return { file, text, down: Math.round((1 - r.input / r.sentTok) * 100), side: file < text * 0.75 ? "file" : text < file * 0.75 ? "text" : "same" };
}
const MIN_CAN = 3000;   // 이보다 적으면 재지 않는다(최소 캐시 길이 4,096토큰에 못 미침)
// rec.prevIn: 같은 채팅 바로 앞 요청의 입력 토큰. 잴 수 없으면 null
export function keepOf(r) {
  if (!r || r.unread || r.pdf || r.nf || converted(r) || !(r.prevIn > 0) || !(r.input > 0) || !Number.isFinite(r.cached)) return null;
  const can = Math.min(r.prevIn, r.input) - SLACK; if (can < MIN_CAN) return null;
  return { can, got: Math.min(can, r.cached), pct: Math.min(1, r.cached / can) };
}
// 95%에 못 미친 턴이 무엇 때문인지: rest 5분 넘게 쉼 · cut 옛 대화를 한꺼번에 뺌 · route 주소·제공자가 바뀜 · text 보낸 글이 갈라짐 · after Dusk가 내보낸 뒤 바뀌었거나 서버 · server 서버 쪽
const TEXT_VD = new Set(["text", "gen4tail", "gen4sys", "shape", "packed", "hoist", "config"]);
export function lostWhy(r) {
  const k = keepOf(r); if (!k || k.pct >= GOAL) return "";
  if (r.gap > WARM_MS) return "rest"; if (r.trim || r.cut || r.append?.reviveDrop) return "cut"; if (r.vd === "route" || r.vd === "provider") return "route";
  if (TEXT_VD.has(r.vd)) return "text"; if (r.own?.rest > SLACK) return "text"; if (r.vd === "plugin") return r.own ? "after" : "unknown"; return r.vd === "model" || r.vd === "time" ? "server" : "unknown";
}
export const LOST = { rest: "5분 넘게 쉼", cut: "옛 대화를 한꺼번에 뺌", route: "주소·제공자가 바뀜", text: "보낸 글이 달라짐", after: "Dusk 뒤에서 바뀌었거나 서버 쪽", server: "서버 쪽(보낸 글은 이어짐)", unknown: "까닭 모름" };
// 여러 턴 모아 보기: pct 토큰으로 무게를 둔 비율 · hit 95%를 넘긴 턴 · run 절반도 안 이어진 턴이 가장 길게 이어진 길이 · fair 쉼·서버·주소 바뀜을 뺀 비율(우리가 지킬 수 있는 몫)
export function keepSummary(recs, max = 30) {
  const l = (Array.isArray(recs) ? recs : []).filter((r) => keepOf(r)).slice(-max); if (!l.length) return null;
  let can = 0, got = 0, fc = 0, fg = 0, hit = 0, run = 0, cur = 0; const why = {};
  for (const r of l) { const k = keepOf(r), w = lostWhy(r); can += k.can; got += k.got; if (k.pct >= GOAL) hit++; else why[w] = (why[w] ?? 0) + 1;
    if (!["rest", "server", "route"].includes(w)) { fc += k.can; fg += k.got; } cur = k.pct < 0.5 ? cur + 1 : 0; run = Math.max(run, cur); }
  return { n: l.length, pct: got / can, fair: fc ? fg / fc : null, hit, run, now: cur, why };
}
const P = (x) => `${Math.floor(x * 1000) / 10}%`, N = (v) => Math.round(v).toLocaleString();
export function keepLine(r) { const k = keepOf(r); return k ? `이어진 비율 ${P(k.pct)}: 앞 요청에서 이어질 수 있던 약 ${N(k.can)}토큰 중 ${N(k.got)}토큰이 캐시에서 왔어요${k.pct >= GOAL ? "" : ` · 못 이어진 까닭: ${LOST[lostWhy(r)] ?? LOST.unknown}`}` : ""; }
export function summaryLine(s, what = "이 채팅") {
  if (!s) return ""; const why = Object.entries(s.why).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${LOST[k] ?? k} ${n}턴`).join(", ");
  return `${what} 최근 ${s.n}턴: 이어진 비율 ${P(s.pct)} · 95% 넘긴 턴 ${s.hit}/${s.n}${s.fair != null && s.fair > s.pct + 0.001 ? ` · 쉼·서버 쪽을 빼면 ${P(s.fair)}` : ""}${s.run > 1 ? ` · 가장 길게 이어서 깨진 턴 ${s.run}` : ""}${why ? ` · 못 이어진 까닭: ${why}` : ""}`;
}
// Dusk가 마지막으로 내보낸 요청의 지문: 프로바이더 플러그인 경로는 실제 본문을 못 봐서, 우리가 낸 글이 앞 요청과 이어졌는지라도 잰다. 칸마다 512자씩 잘라 해시만 남긴다
const CH = 512, hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; };
export function printOf(messages) {
  return (Array.isArray(messages) ? messages : []).map((m) => { const t = typeof m?.content === "string" ? m.content : JSON.stringify(m?.content ?? ""), h = []; for (let i = 0; i < t.length; i += CH) h.push(hash(t.slice(i, i + CH)));
    const mm = Array.isArray(m?.multimodals) ? m.multimodals.length : 0; return { r: `${m?.role ?? ""}${mm ? `+${mm}` : ""}`, k: estimateTokens(t) + mm * 1000, h }; });
}
// 앞 요청 a와 이번 b → { same 같은 앞부분, rest 앞 요청 중 갈라진 뒤 남은 글, at 처음 달라진 칸, role } (토큰 어림)
export function comparePrints(a, b) {
  if (!a?.length || !b?.length) return null; let i = 0, same = 0; const total = a.reduce((n, x) => n + x.k, 0);
  const eq = (x, y) => x.r === y.r && x.h.length === y.h.length && x.h.every((v, j) => v === y.h[j]);
  while (i < a.length && i < b.length && eq(a[i], b[i])) same += a[i++].k;
  if (i < a.length && i < b.length && a[i].r === b[i].r) { let j = 0; while (j < a[i].h.length && a[i].h[j] === b[i].h[j]) j++; same += Math.round(a[i].k * (j / Math.max(1, a[i].h.length))); }
  return { same, rest: Math.max(0, total - same), at: i, role: b[i]?.r ?? "" };
}
