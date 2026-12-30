// 응답 아래 캐시 상자 (순수, 11-30): 모델이 알려 준 실제 토큰(요청 기록)만 보여 준다. 어림하지 않는다.
import { causeLine } from "./breakcause.js";
import { probeLine } from "./reqprobe.js";
import { isGen4, wholePrefix } from "./cachemodel.js";
import { SLACK, keepLine, summaryLine, keepOf, keepSummary, converted, convertCost } from "./cachescore.js";
import { money } from "./costcalc.js";
import { TIER_KO } from "./pricetier.js";
import { SIGN_LIMIT } from "./answered.js";
import { cacheBox, unreadBox, runeBox, aheadHtml, AHEAD_TEXT } from "./cachebox.js";
export { aheadHtml, AHEAD_TEXT };
const n = (v) => Math.round(Number(v) || 0).toLocaleString();
export const cachePct = (r) => (r?.input > 0 ? Math.min(100, Math.round((r.cached / r.input) * 100)) : 0);
export const cacheText = (r) => `캐시 ${cachePct(r)}% (입력 ${n(r.input)} 중 ${n(r.cached)}토큰)`;
// 12-06 Gemini 3 PDF 모드: 쪽 토큰은 모델이 알려 준 DOCUMENT·IMAGE 값, 없으면 쪽 수 × 560(Gemini 3 기본 해상도)
export const PDF_PAGE_TOK = 560;
export const pdfPageTok = (pdf) => (Number.isFinite(pdf?.docTok) ? pdf.docTok : (Number(pdf?.pages) || 0) * PDF_PAGE_TOK);
export const pdfSavedTok = (pdf) => Math.max(0, (Number(pdf?.textTok) || 0) - pdfPageTok(pdf));
export function pdfLine(r) {
  const f = r?.pdf; if (!f) return "";
  const money0 = Number.isFinite(f.saved) && f.saved > 0 ? ` · 약 ${money(f.saved)} 아낌(추정, 새로 읽는 값 기준)` : "";
  return `PDF 모드: 프롬프트·대화 ${n(f.cells)}칸을 ${f.pages}쪽 PDF로 보냈어요 · 쪽 토큰 ${n(pdfPageTok(f))}${Number.isFinite(f.docTok) ? "" : "(어림)"} · 글이었다면 약 ${n(f.textTok)}토큰${money0}. 이번 응답 값은 모델이 알려 준 실제 입력 토큰으로 계산했어요`;
}
// 12-25 유미의 PDF·그림 변환을 켠 턴: '캐시 0%'만 크게 보여 고장으로 읽혔다(신고 #341·#343) → 입력이 얼마나 줄었는지와, 이대로 두는 게 싼지 변환을 끄는 게 싼지를 말한다
export function convertNote(r) {
  const c = convertCost(r); if (!c) return "";
  const why = "프로바이더(유미 등)가 글을 PDF나 그림으로 바꿔 보내는 것 같아요. 파일은 매 턴 새로 만들어져 캐시가 이어지기 어려운 게 정상이에요";
  return `${why}. ${c.side === "file" ? "지금은 이대로 두는 쪽이 더 싸요(어림)" : c.side === "text" ? "이 채팅은 변환을 끄고 글로 보내면 캐시가 이어져 더 싸질 것 같아요(어림). 유미 모델 설정의 ‘텍스트 변환’에서 끌 수 있어요" : "글로 보내고 캐시를 쓰는 것과 값이 비슷해요(어림)"}`;
}
// 낮아도 자연스러운 턴
export const ctxLine = (r) => (r?.ctx?.need > 0 ? `리스 최대 컨텍스트(${n(r.ctx.max)})가 작아 약 ${n(r.ctx.turns)}턴마다 옛 대화를 잘라요. ${n(r.ctx.need)} 이상으로 올리면 캐시가 더 오래 이어져요(모델이 그만큼 받을 수 있을 때만)` : "");
export function cacheNote(r) {
  if (r.pdf) return "PDF 모드는 매 턴 통째로 PDF로 보내요. 캐시 대신 쪽 값으로 아껴서 캐시가 낮은 게 정상이에요";
  if (converted(r)) return convertNote(r);
  if (r.n <= 1) return "첫 요청은 앞 요청이 없어 낮을 수 있어요";
  if (r.n === 2) return "두 번째 요청부터 캐시에 맞춰 보내요. 이번까지는 낮을 수 있어요";
  if (ctxLine(r)) return ctxLine(r);   // 12-23
  if (r.trim) return "옛 대화를 묶어 뺀 턴이라 낮은 게 정상이에요";
  if (r.append?.reviveDrop) return `프롬프트가 빼거나 바꾸려던 지난 글 ${n(r.append.reviveDrop)}개를 이번에 한꺼번에 적용했어요. 이번 턴만 캐시가 낮고 다음부터 다시 이어져요`;
  if (r.append?.rewind > 0) return `직전 요청 대신 ${n(r.append.rewind)}번 앞 요청에서 이어 붙였어요${cachePct(r) > 40 ? "" : ". 서버에 그 캐시가 남아 있지 않아 이번 턴만 낮아요"}`;
  if (r.append?.revive || r.append?.reviveAi) return REVIVED(r.append);   // 신고 #169
  if (r.append?.postStuck) return `내 말 뒤에 매 턴 바뀌는 큰 글(약 ${n(r.append.postStuck)}토큰)이 있어 Gemini 4 캐시가 안 맞아요. 장기 기억 홈 옵션 ‘Gemini 4: 내 말 뒤 바뀌는 글 앞으로’를 켜거나 그 로어북을 내 말 앞으로 옮겨 주세요`;   // 12-10
  if (r.append?.packed && isGen4(r.model, r.gemini) && cachePct(r) < 30) return PACKED;
  if (r.gap > 5 * 60e3) return "앞 턴과 5분 넘게 떨어져 캐시가 사라졌을 수 있어요";
  const p = cachePct(r), q = r.canTok > 0 ? r.cached / r.canTok : null;
  return (q != null && q >= 0.8 && r.cached > 0) || p >= 60 ? "이어질 수 있는 만큼 이어졌어요" : p > 40 ? "일부만 이어졌어요" : "거의 이어지지 않았어요";
}
// 이어져야 할 턴인데 실제로 안 이어졌다(알림 기준): 4,096토큰보다 짧으면 원래 캐시되지 않는다
export const isMiss = (r) => !r.pdf && !converted(r) && r.n > 2 && !r.trim && r.gap > 0 && r.gap <= 5 * 60e3 && r.input >= 5000 && cachePct(r) <= 40;   // 12-17: 40% 이하는 깨짐
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]).replace(/\{/g, "&#123;").replace(/\[/g, "&#91;");
export const minTokens = (model, provider = "") => (/^google$/i.test(provider) && /gemini-3\.(7|8)-flash|gemini-3\.1-pro|gemini-3-flash/i.test(String(model ?? "")) ? 6144 : minBase(model));   // OpenRouter의 Google = Vertex로 봄(자동 캐시 6,144)
const minBase = (model) => (/gemini-2(\.|-)/i.test(String(model ?? "")) ? 2048 : 4096);
// 판정: 같은 앞부분이 얼마나 되는지(글)와 실제 적중(모델)을 견줘 어느 쪽 문제인지 가른다
export const COLD_MS = 5 * 60e3;
export const TTL_MS = 3 * 60e3;   // 2.5.0 이보다 오래 쉰 턴은 자동 캐시가 사라졌을 수 있다(허브 표본)
// 12-26 답을 못 받은 요청이 사이에 끼었으면, 무엇과 견줬는지 함께 말한다
const LOST = (k) => ` (바로 앞 요청 ${n(k)}번은 답을 받지 못해, 마지막으로 답을 받은 요청과 견줬어요)`;
export function verdict(r, x) { const v = verdictOf(r, x); return r?.lostN > 0 ? [v[0], v[1] + LOST(r.lostN)] : v; }
// 유미 경로에서 Dusk가 낸 글은 이어졌는데 놓쳤을 때, 유미가 알려 준 것으로 가릴 수 있는 까닭
function hookWhy(r, x) {
  const now = String(x?.info?.model ?? ""), was = String(x?.prevModel ?? "");
  if (now && was && now !== was) return `모델이 바뀌었어요(${was} → ${now}). 캐시는 모델마다 따로예요`;
  if (x?.prevConf) return "유미가 앞 요청과 다른 모델 설정으로 보냈어요. 설정마다 키나 주소가 다르면 캐시도 따로예요 → 모델 그룹이 차례로 돌아가게 되어 있으면 하나로 고정해 주세요";
  if (x?.signs > SIGN_LIMIT) return `지난 답에 생각 서명이 ${n(x.signs)}개 있어요. 유미의 ‘추론 서명 복원 제한’이 ${SIGN_LIMIT}이면 턴마다 가장 오래된 서명이 빠져 캐시가 깨져요 → 유미 설정에서 0(무제한)으로 바꿔 주세요`;
  if (r.gap >= TTL_MS) return `앞 요청과 ${sec(r.gap)} 떨어졌어요. 자동 캐시는 5분보다 일찍(3분쯤) 사라지기도 해요`;
  return "";
}
function verdictOf(r, x) {
  if (x?.layout?.explicit) return ["explicit", "리스의 명시적 캐시가 쓰였어요. 자동 캐시 시험을 하려면 프리셋의 프롬프트 캐싱을 꺼 주세요"];
  // 12-26 되감기(engine/rewind.js): 직전 요청이 아니라 더 앞 요청에서 이어 붙인 턴 — 직전 요청과 견주면 늘 '달라졌다'로 나온다
  if (r?.append?.rewind > 0) { const k = n(r.append.rewind), hit = cachePct(r) > 40; return hit ? ["older", `직전 요청 대신 ${k}번 앞 요청에서 이어 붙였고, 그 캐시가 걸렸어요(말을 고치거나 지웠을 때, 쌓인 글이 많아졌을 때 이렇게 해요)`] : [x?.diff ? "gen4tail" : "plugin", `직전 요청을 그대로 이을 수 없어 ${k}번 앞 요청에서 이어 붙였는데, 서버에 그 캐시가 남아 있지 않았어요. 다음 턴부터는 다시 이어져요`]; }
  // 신고 #118: 앞부분 비교(diff)가 있어도 식은 턴이면 먼저 '식음' — 옛 대화를 한꺼번에 뺀 턴이라 '너무 일찍 달라짐'으로 나와 버그로 오해했다
  // 신고 #67·#68: 앞 요청과 몇 분 넘게 떨어지면 자동 캐시는 이미 사라진다(Gemini·Claude 기본 약 5분) — 0%가 정상
  if (r?.gap >= COLD_MS && !(r.cached > (r.input ?? 0) * 0.1)) return ["cold", `앞 요청이 ${Math.round(r.gap / 60000)}분 전이에요. 자동 캐시는 보통 몇 분(Gemini·Claude 기본 약 5분)만 남아서 이미 식었을 시간이에요 — 응답 사이가 길면 캐시가 안 맞는 게 정상이에요${coldSame(r, x)}`];
  // 신고 #237: 프로바이더 플러그인(유미 등)으로 보낸 요청은 리스 기록에 글이 없어 늘 '첫 요청'으로 나왔다 → 비교할 수 없는 까닭을 그대로 말한다
  if (!x?.diff && converted(r)) return ["plugin", `Dusk가 내보낸 글은 약 ${n(r.sentTok)}토큰(어림)인데 실제 입력은 ${n(r.input)}토큰이에요 → 프로바이더가 글을 PDF나 그림으로 바꿔 보내는 것 같아요. 그래서 이 턴은 캐시가 깨진 것으로 세지 않아요`];   // 신고 #341·#343
  if (!x?.diff && r?.hook && r.own) return ["plugin", r.own.rest > GEN4_SLACK ? `Dusk가 내보낸 글부터 앞 요청과 달랐어요: 앞에서 ${n(r.own.at + 1)}번째 칸${x?.ownHead ? `(‘${x.ownHead}’)` : ""}부터 달라졌고, 앞 요청에서 그 뒤로 약 ${n(r.own.rest)}토큰이 남아요(끝 약 ${n(GEN4_SLACK)}토큰까지만 봐줘요)` : r.cached >= r.own.same * 0.6 ? `Dusk가 내보낸 글은 앞 요청과 약 ${n(r.own.same)}토큰(어림)까지 이어졌고 캐시도 이어졌어요` : `Dusk가 내보낸 글은 앞 요청과 약 ${n(r.own.same)}토큰(어림)까지 이어졌는데 ${n(r.cached)}토큰만 캐시됐어요 → ${hookWhy(r, x) || "프로바이더나 다른 플러그인이 그 뒤에 글을 바꿨거나, 서버 쪽이에요(키·지역 돌려 쓰기 포함)"}`];
  if (!x?.diff && r?.hook) return ["plugin", "이번이 비교할 첫 요청이에요(앱을 새로 열거나 새로고침한 뒤 첫 턴 포함). 다음 턴부터는 Dusk가 내보낸 글끼리 비교해 어디부터 달라졌는지 알려 줘요"];   // 신고 #321·#323-4
  if (!x?.diff) return ["first", "비교할 앞 요청이 없어 아직 판단할 수 없어요"];
  const pv = x.info?.provider, viaOR = HOIST_HOST.test(x.info?.host ?? "");
  // OpenRouter·GitHub Copilot은 system을 앞으로 모으는 것으로 보이므로 모은 기준으로 판정한다
  const H = viaOR && x.hoist ? x.hoist : null, same = Math.round((H ? H.tokRatio : x.diff.tokRatio) * r.input), where = H ? H.where : x.diff.where, min = minTokens(r.model, x?.info?.provider);
  // 12-18 신고 #261: 턴마다 보낸 주소가 달랐다(Vertex 직결 ↔ 유미 프록시 두 곳). 주소마다 캐시가 따로고 앞부분 모양도 달라 깨진다 — Dusk가 고칠 수 없다
  const host = x.info?.host ?? "", ph = x.prevHost ?? "";
  if (host && ph && host !== ph && r.cached < same * 0.6) return ["route", `이번 요청은 앞 요청과 다른 주소로 갔어요(${ph} → ${host}). 캐시는 주소(서버·키)마다 따로라 이어지지 않아요 → 프로바이더(유미 등)의 여러 경로 돌려 쓰기·자동 전환을 끄고 한 곳으로 고정해 주세요`];
  if (pv && x.prevProvider && pv !== x.prevProvider && r.cached < same * 0.6) return ["provider", `처리한 제공자가 바뀌었어요(${x.prevProvider} → ${pv}). 캐시는 제공자끼리 안 이어져요 → 프리셋에서 제공자를 하나로 고정해 주세요`];
  if (r.cached > same * 1.15 + 1000) return ["older", `앞 요청과는 약 ${n(same)}토큰만 같은데 ${n(r.cached)}토큰이 캐시됐어요 → 더 전에 보낸 비슷한 요청의 캐시를 쓴 것 같아요`];
  const hs = !H && x.hoist ? Math.round(x.hoist.tokRatio * r.input) : null;
  // 신고 #56·#59: 대화 칸 수가 크게 달라지면(13→6, 80→14) 다른 종류 요청과 비교했거나 옛 대화가 잘린 턴이라 맨 앞부터 다르게 나온다
  const [m0, m1] = x.diff.msgs ?? [0, 0];
  if (!r.trim && same < min && Math.max(m0, m1) >= 2 * Math.max(1, Math.min(m0, m1)) && Math.abs(m0 - m1) >= 5) return ["shape", `앞 요청과 대화 칸 수가 크게 달라요(${m0}→${m1}). 리스가 옛 대화를 잘랐거나(최대 컨텍스트·요약) 요약·보조 모델 같은 다른 요청과 비교된 턴이라, 이번 한 번 앞부분이 다르게 나온 거예요. 다음 턴도 그러면 최대 컨텍스트를 늘려 주세요`];
  if (!x.diff.cfgSame) return ["config", "글 말고 요청 설정(온도·생각 등)이 앞 요청과 달라요"];
  // 12-09: Gemini 4는 직전 요청 전체가 이어져야 캐시(끝 약 2,050토큰만 봐줌) — 앞부분 %가 높아도 남은 끝이 크면 안 된다
  const rest = gen4Rest(r, x);
  if (rest != null && rest > GEN4_SLACK && r.cached < same * 0.6 && r.append?.packed) return ["packed", PACKED];   // 12-12 #168
  if (rest != null && rest > GEN4_SLACK && r.cached < same * 0.6) return ["gen4tail", `${isGen4(r.model, r.gemini) || /gemini/i.test(String(r.model ?? "")) ? "이 모델은" : "이 모델은(이름을 몰라 최신 Gemini와 같다고 보면)"} 직전 요청이 통째로 이어져야 캐시가 돼요(끝 약 ${n(GEN4_SLACK)}토큰까지만 봐줘요). 이번엔 직전 요청 중 갈라진 뒤 약 ${n(rest)}토큰이 남았어요${where ? ` → ${where}부터 달라짐` : ""}`];
  if (same < min) return ["text", `같은 앞부분이 약 ${n(same)}토큰이라 최소 ${n(min)}토큰에 못 미쳐요 → 글이 일찍 바뀐 탓(${where})`];
  if (r.cached >= same * 0.6) return ["ok", `이어질 수 있는 약 ${n(same)}토큰 중 ${n(r.cached)}토큰이 캐시됐어요. 정상이에요${where ? `(그 뒤는 ${where}부터 새 글)` : ""}`];
  if (H && x.hoist.kind?.startsWith("모은 system")) return ["hoist", `앞으로 모인 system 글이 바뀌었어요(${where}). ${r.newVol ? `바뀐 글 ${r.newVol}개를 기억해 이번부터 뒤로 보내요. 앞 요청에 들어 있던 자리라 이번 한 번은 낮을 수 있어요` : "이 글은 옮기지 못했어요"}`];
  if (r.gap > 5 * 60e3) return ["time", `약 ${n(same)}토큰이 같은데 덜 캐시됐어요. 앞 요청과 ${Math.round(r.gap / 60e3)}분 떨어져 사라졌을 수 있어요`];
  if (hs != null && hs < min) return ["hoist", `보낸 순서로는 약 ${n(same)}토큰이 같지만, 업체가 system을 앞으로 모은다면 약 ${n(hs)}토큰뿐이에요 → 매 턴 바뀌는 system 글(${x.hoist.where})이 원인일 수 있어요`];
  // 12-12 #164: system을 앞으로 모으는 건 추정이다. 모으지 않고 보낸 순서대로 처리한다면 대화 뒤 system 지침이 남아 Gemini 4 캐시가 0이 된다 → '서버 쪽'으로 단정하지 않는다
  const sentRest = H && isGen4(r.model, r.gemini) && Number.isFinite(x.diff.restRatio) ? Math.round(x.diff.restRatio * r.input) : 0;
  if (sentRest > GEN4_SLACK) return ["gen4sys", `약 ${n(same)}토큰이 앞 요청과 같은데 ${n(r.cached)}토큰만 캐시됐어요. 보낸 순서로 보면 직전 요청 중 갈라진 뒤 약 ${n(sentRest)}토큰이 남아요(끝 약 ${n(GEN4_SLACK)}토큰까지만 봐줘요) → 프리셋·로어북이 대화 뒤에 두는 지침 글이 원인일 수 있어요. 서버 쪽 문제인지는 이 기록만으로 알 수 없어요`];
  // 2.5.0 '서버 쪽' 다시 가리기(허브 깨짐 표본): ① Gemini(4 말고)는 앞부분 절반도 안 같을 땐 캐시를 거의 안 썼다 — 앞쪽에서 글이 바뀐 턴을 서버 탓으로 몰지 않는다
  if (where && /gemini/i.test(String(r.model ?? "")) && !isGen4(r.model, r.gemini) && same < (Number(r.input) || 0) * 0.5) return ["text", `앞 요청과 앞부분 약 ${n(same)}토큰은 같지만 ${where}부터 달라졌어요. Gemini는 앞부분 일부만 같을 땐 캐시를 거의 안 써서, 글이 바뀐 자리가 원인이에요`];
  // ② 앞 요청과 3분 넘게 떨어진 턴: 표본 대부분이 3~5분 간격이었다 — 자동 캐시가 5분보다 일찍 사라진 것으로 본다(추정)
  if (r.gap >= TTL_MS) return ["time", `약 ${n(same)}토큰이 앞 요청과 같은데 ${n(r.cached)}토큰만 캐시됐어요. 앞 요청과 ${sec(r.gap)} 떨어졌어요 — 자동 캐시는 5분보다 일찍(3분쯤) 사라지기도 해요. 쉬는 동안엔 캐시 유지 핑을 3분 간격으로 켜 두면 이어져요`];
  return ["model", `약 ${n(same)}토큰이 앞 요청과 같은데 ${n(r.cached)}토큰만 캐시됐어요 → 보낸 글은 이어졌으니 서버 쪽일 가능성이 커요: API 키를 여러 개 돌려 쓰기(캐시는 키마다 따로), 제공자·지역이 바뀜, 자동 캐시는 보장이 아님`];
}
export const GEN4_SLACK = SLACK;
// 신고 #233: 식은 턴이어도 앞 요청과 같은 앞부분(프리픽스율)은 보여 준다
function coldSame(r, x) {
  const d = x?.diff; if (!d || !Number.isFinite(d.tokRatio) || !(r?.input > 0)) return " (앞 요청과 글을 비교할 기록은 없어요)";
  const viaOR = HOIST_HOST.test(x.info?.host ?? ""), ratio = viaOR && x.hoist ? x.hoist.tokRatio : d.tokRatio;
  return `. 글은 앞 요청과 앞부분 약 ${n(Math.round(ratio * r.input))}토큰(${Math.round(ratio * 100)}%)이 같아요${d.where ? ` — ${d.where}부터 달라요` : ""}`;
}
const REVIVED = (a) => `프롬프트가 지난 대화 글을 빼거나 바꿔서 캐시가 깨져요. 그래서 ${[a.revive ? `내 말 ${n(a.revive)}개` : "", a.reviveAi ? `AI 응답 ${n(a.reviveAi)}개` : ""].filter(Boolean).join(", ")}를 전에 보낸 그대로 되살려 보내고, 20개가 모이면 한꺼번에 프롬프트대로 적용해요(채팅 원본은 그대로예요)${a.reviveNew ? ". 되살리기를 시작한 이번 턴은 캐시가 낮을 수 있어요" : ""}`;
const PACKED = "옛 대화가 메시지 하나로 합쳐져 나가고 있어요. Gemini 4는 직전 요청이 통째로 이어져야 캐시되는데, 이 모양에서는 매 턴 깨져요 → 프리셋이나 다른 플러그인의 ‘대화 합치기’(NoAss 등)를 꺼 주세요";
// 12-12 신고 #161: system 메시지를 대화 중간 것까지 모두 Gemini systemInstruction으로 모으는 것으로 보이는 곳(OpenRouter 실측 정황 12-01, GitHub Copilot
// /chat/completions + Gemini는 cc-switch #9613·LiteLLM #53635 보고와 #161의 '보낸 순서로 2.3k만 같은데 6,351 캐시(매 턴 같은 값)'가 맞음 — 직접 확인은 아님)
export const HOIST_HOST = /(^|\.)openrouter\.ai$|(^|\.)githubcopilot\.com$/i;
// Gemini 4일 때 직전 요청 중 갈라진 뒤 남은 토큰(어림). OpenRouter는 system을 앞으로 모은 기준
export function gen4Rest(r, x) {
  return wholePrefix(r?.model) ? restAfter(r, x) : null;   // 모르는 이름도 센다(판정은 실제로 캐시가 덜 됐을 때만 쓴다)
}
// 직전 요청에서 갈라진 뒤 남은 토큰(모델과 상관없이)
export function restAfter(r, x) {
  if (!x?.diff) return null; const viaOR = HOIST_HOST.test(x.info?.host ?? ""), H = viaOR && x.hoist?.tail ? x.hoist : null;
  const ratio = H ? H.tail.reduce((a, t) => a + (Number(t.tok) || 0), 0) : Number(x.diff.restRatio);
  return Number.isFinite(ratio) ? Math.round(ratio * (Number(r.input) || 0)) : null;
}
const sec = (ms) => (ms >= 60e3 ? `${Math.floor(ms / 60e3)}분 ${Math.round((ms % 60e3) / 1000)}초` : `${Math.round(ms / 1000)}초`);
// hub: 자동 신고에 넣는 글 — 12-23에 새로 생긴 항목(최대 컨텍스트 값·이어진 비율·Dusk가 낸 글의 갈라진 자리)은 따로 동의받지 않았으므로 뺀다
export function diffLines(r, x, { withText = true, hub = false } = {}) {
  if (hub) { r = { ...r, own: undefined, sentTok: undefined, ctx: undefined }; }
  const d = x?.diff, L = x?.layout, i = x?.info;
  const out = [`판정: ${verdict(r, withText || !x ? x : { ...x, ownHead: "" })[1]}`, `캐시 맞춤: ${r.off ? "시험용으로 끔" : r.fb ? `효과가 없어 원래 순서로 보냄(${r.fb}턴 뒤 다시 시도)` : r.moved ? `적용함${r.wk ? " · 안 바뀌는 위키는 원래 자리" : ""}` : "적용 안 함(Gemini로 확인되지 않음)"} · ${r.n}번째 요청${r.gap > 0 ? ` · 앞 요청과 ${sec(r.gap)} 간격` : ""}${r.trim ? " · 옛 대화를 뺀 턴" : ""}${r.append?.on ? ` · 이어붙이기(Gemini 4) 블럭 ${r.append.blocks}개${r.append.reset ? ` · 이번에 새로 시작${r.append.why ? `(${r.append.why})` : ""}` : r.append.why ? ` · ${r.append.why}` : ""}` : ""}${r.append?.roleBack ? ` · system으로 바뀐 지난 대화 ${n(r.append.roleBack)}개를 원래 역할로 보냄` : ""}${r.append?.guard ? ` · 저절로 바뀐 지난 글 ${n(r.append.guard)}개를 전에 보낸 그대로 보냄` : ""}${r.append?.guardDrop ? ` · 모인 지난 글 ${n(r.append.guardDrop)}개를 이번에 한꺼번에 적용` : ""}${r.append?.lift ? ` · ${r.append.lift}` : ""}`, `뒤로 보내는 글: ${r.volN ?? 0}개 기억함${r.newVol ? ` · 이번에 새로 ${r.newVol}개` : ""}`];
  if (/openrouter\.ai$/i.test(i?.host ?? "") && r.gemini !== false && !/^있음\(정상\)/.test(i.sid ?? "")) out.push("설정 안내: OpenRouter는 session_id가 없어도 캐시가 되지만, 넣으면 첫 요청부터 같은 제공자로 보내 효과가 확실해요. 모델 프리셋(또는 커스텀 모델)의 추가 파라미터 칸에 session_id=dusk 한 줄을 넣어 주세요. 여러 채팅에 같은 값을 써도 돼요. 제공자 고정은 선택이에요");   // 12-01 OpenRouter 문서: sticky routing은 자동, provider.order는 오히려 끔
  if (ctxLine(r)) out.push(ctxLine(r));
  if (!hub) { const k = keepLine(r); if (k) out.unshift(k); if (x?.keep) out.push(summaryLine(x.keep)); }   // 12-23 이어진 비율(이 턴·이 채팅)
  { const c = causeLine(withText ? r.cause : r.cause && { ...r.cause, name: "" }); if (c) out.splice(1, 0, c); }
  if (d) {
    out.push(`앞 요청과 같은 앞부분: ${Math.round(d.ratio * 100)}%(약 ${n(d.tokRatio * r.input)}토큰) · 시스템 글 ${d.sysSame ? "같음" : "다름"} · 설정 ${d.cfgSame ? "같음" : "다름"} · 칸 ${d.msgs[0]}→${d.msgs[1]}`);
    if (d.where) out.push(`처음 달라진 곳: ${d.where} ${n(d.len)}자 중 ${n(d.at)}자째`);
    { const rest = gen4Rest(r, x); if (rest != null) out.push(`Gemini 4: 직전 요청 중 갈라진 뒤 약 ${n(rest)}토큰 남음(봐주는 범위 약 ${n(GEN4_SLACK)}토큰${rest > GEN4_SLACK ? " — 넘어서 캐시가 안 맞을 수 있어요" : ""})`); }
    if (d.where && withText) out.push(`이전: ${d.prev}`, `이번: ${d.cur}`);
  }
  const H = x?.hoist;
  if (H) { out.push(`업체가 system을 앞으로 모은다면: 같은 앞부분 약 ${n(H.tokRatio * r.input)}토큰 · system ${H.sysN[0]}→${H.sysN[1]}칸(약 ${n(H.sysRatio * r.input)}토큰)${H.kind ? ` · 처음 달라진 글: 원래 ${H.where} ${n(H.at)}자째` : ""}`); if (H.kind && withText) out.push(`모았을 때 이전: ${H.prev}`, `모았을 때 이번: ${H.cur}`); }
  if (H?.tail?.length) { const t = H.tail, sum = t.reduce((m, y) => m + y.tok, 0) * r.input; out.push(`직전 요청에서 갈라진 뒤 남은 글: ${t.length}칸 약 ${n(sum)}토큰${sum > 0 ? " (Gemini 4는 이게 약 2,050토큰 이하여야 캐시돼요)" : ""}`, ...t.slice(0, 8).map((y) => `  · ${y.from} 약 ${n(y.tok * r.input)}토큰${withText ? ` “${y.head}”` : ""}`)); }
  for (const o of x?.older ?? []) out.push(`${sec(o.ago)} 전 요청과는 ${Math.round(o.ratio * 100)}% 같음(약 ${n(o.tokRatio * r.input)}토큰)`);
  if (L) out.push(`요청 모양: 시스템 글 ${n(L.sysLen)}자(지문 ${L.sysHash}, 앞 4천 자 ${L.sysHead}) · 대화 ${L.chat}칸(첫 칸 ${L.first}) · 설정 ${L.cfg}${L.explicit ? " · 명시적 캐시" : ""}`, `들어간 글: ${L.marks.length ? L.marks.join(" / ") : "표식 있는 글 없음"}`);
  if (i) out.push(`주소 ${i.host || "?"} · 처리한 제공자 ${i.provider || "안 적힘"} · 세션 고정 ${i.sid || "모름"} · 제공자 설정 ${i.order && i.order !== "null" ? i.order : "본문에 없음"}`, `본문 설정 칸: ${i.keys?.length ? i.keys.join(", ") : "모름"}`, `모델 ${i.model || "알 수 없음"} · 응답 ${i.status ?? "?"} · 생각 ${i.think ?? "-"} · 출력 ${i.out ?? "-"}${i.tier ? ` · ${i.tier}` : ""} · 캐시 항목 ${i.hasCacheField ? "있음" : "없음(0으로 봄)"} · 후보 기록 ${i.seen}개`);
  return out.map((l) => String(l).replace(/</g, "‹").replace(/>/g, "›"));   // 12-01: 원문 태그(<AOS> 등)가 봇 화면 정규식·HTML로 바뀌어 패널이 깨지던 문제
}
export function reportText(list, { withText = false, fit = true } = {}) {
  return [summaryLine(keepSummary(list.map(([r]) => r).sort((a, b) => a.at - b.at), 200), "보고한 기록"), `Dusk 캐시 진단 · 캐시 맞춤 ${fit ? "켬" : "끔"} · ${withText ? "글 조각 포함" : "글 없음"}`, ...list.map(([r, x]) => [`── ${new Date(r.at).toLocaleTimeString()} · ${cacheText(r)}`, ...(x ? diffLines(r, x, { withText }) : ["(새로고침 전 기록이라 자세한 내용이 없어요)"])].join("\n"))].filter(Boolean).join("\n\n");
}
// 12-01 비용 줄: 토큰(입력·캐시·출력)과 이번 응답 값·캐시로 아낀 값. 값이 없는 칸은 '-'
export function costLines(r) {
  const p = r?.price, out = [];
  const inParts = [r?.cached ? `캐시 읽기 ${n(r.cached)}` : "", r?.cacheWrite ? `캐시 쓰기 ${n(r.cacheWrite)}` : "", `새로 ${n(Math.max(0, (r?.input ?? 0) - (r?.cached ?? 0) - (r?.cacheWrite ?? 0)))}`].filter(Boolean);
  out.push(`입력 ${n(r?.input)}토큰 (${inParts.join(" · ")})`);
  if (r?.pdf) out.push(pdfLine(r));
  else if (r?.pdfOff) out.push(`PDF 모드: 켜져 있지만 이번엔 글로 보냈어요 — ${r.pdfOff}`);
  out.push(`출력 ${r?.out != null ? `${n(r.out)}토큰` : "-"}${r?.think ? ` (생각 ${n(r.think)}${r.outHasThink ? " 포함" : " 따로"})` : ""}`);
  if (p) {
    out.push(`이번 응답 ${money(p.total)}${p.reported ? (r?.hook ? " (프로바이더가 알려 준 실제 값)" : " (OpenRouter가 알려 준 실제 값)") : p.flex || p.deferred ? ` (가격표의 ${p.flex ? TIER_KO.flex : TIER_KO.deferred} 값 — 표준가의 절반)` : " (가격표로 계산)"}${p.input != null ? ` · 입력 ${money(p.input)} · 출력 ${money(p.output)}` : ""}`);
    out.push(p.saved < 0 ? `캐시 쓰기 값 때문에 오히려 ${money(-p.saved)} 더 들었어요(읽은 캐시가 적고 새로 쓴 캐시가 많음)` : `캐시로 아낀 값 ${p.saved != null ? money(p.saved) : "- (이 모델의 캐시 가격을 몰라요)"}${p.saved > 0 && p.total > 0 ? ` · 캐시가 없었다면 ${money(p.total + p.saved)}` : ""}`);
    if (p.model) out.push(`가격 기준 ${p.model} (OpenRouter 가격표, 달러)`);
  } else out.push("가격: 이 모델의 가격을 찾지 못했어요(토큰만 보여 드려요)");
  return out;
}
// 복사용 글: 요약 + 상세
export const recReport = (r, d = null) => [`Dusk 응답 비용·캐시 · ${new Date(r.at).toLocaleString()} · 모델 ${r.model || "알 수 없음"}`, cacheText(r), ...costLines(r), cacheNote(r), ...(d ? ["── 상세", ...diffLines(r, d)] : [])].join("\n");
const summaryOf = (r) => `⚡ ${cacheText(r)}${r?.pdf ? ` · PDF ${r.pdf.pages}쪽` : ""}${r?.price ? ` · 이번 ${money(r.price.total)}${TIER_KO[r.tier] ? `(${TIER_KO[r.tier]})` : ""}${r.price.saved > 0 ? ` · 아낌 ${money(r.price.saved)}` : ""}` : ""}`;   // 글(접근성 이름·복사용)
// 12-23 상자 모양은 engine/cachebox.js(밤하늘 바탕, 큰 글자, 영수증 줄). 여기는 글과 숫자만 만든다
const inner = (r, d = null, opt = {}) => (r?.unread ? unreadBox(r, H) : cacheBox(r, d, opt, H));
export const UNREAD_WHY = { pmOld: "지금 깔린 유미(Provider Manager)는 Dusk와 숫자를 주고받지 못하는 예전 버전이에요. 유미를 최신 버전으로 업데이트한 뒤, 유미 설정 → 훅 탭에서 ‘Dusk 캐시 상자 사용량’을 켜면 실제 입력·캐시 토큰이 여기 보여요.", pmWait: "유미(Provider Manager)가 아직 Dusk의 연결 요청에 답하지 않았어요. 다음 답에서 자동으로 다시 연결해요. 계속 이러면 앱을 새로고침해 주세요.", pmEmpty: "유미(Provider Manager)와 연결은 됐지만, 이번 답에는 토큰 숫자가 없었어요. AI 서비스가 숫자를 주지 않으면 이렇게 나와요. 유미의 요청 기록에도 숫자가 없는지 봐 주세요.", cpmOff: "컵케이크 프로바이더 매니저로 보낸 요청이에요. CPM 설정 → 글로벌 탭 → ‘플러그인 요청 정보 공유’에서 ‘요청이 끝나면 구독한 플러그인에 정보 보내기’를 켜면 실제 입력·캐시 토큰이 여기 보여요(요청은 바꾸지 않고 숫자만 받아요).", pmOff: "유미(Provider Manager)로 보낸 요청이에요. 유미가 저장하는 사용량 통계도 봤지만 이번 답의 숫자를 가려내지 못했어요(같은 모델로 다른 요청이 함께 나갔거나, 유미의 ‘사용량 통계 수집’이 꺼져 있을 때 그래요). 유미 설정 → 훅 탭에서 ‘Dusk 캐시 상자 사용량’을 켜면 실제 입력·캐시 토큰이 늘 정확히 보여요(요청은 바꾸지 않고 숫자만 받아요).", plugin: "프로바이더 플러그인(유미·컵케이크 등)으로 보낸 이번 요청을 리스 요청 기록에서 찾지 못했어요. 앱이나 프로바이더에 따라 기록이 남지 않기도 해요. 캐시는 프로바이더 쪽 표시로 확인해 주세요.", hidden: "실제로 보낸 글은 확인했지만, 이 앱은 프로바이더 플러그인이 받은 답과 토큰 수를 기록에 남기지 않아요. 토큰과 캐시는 프로바이더 쪽 표시로 확인해 주세요(리스바드에서는 Dusk가 읽을 수 있어요).", late: "유미(Provider Manager)가 이번 답의 숫자를 아직 보내지 않았어요. 답이 길거나 생각이 오래 걸리면 숫자가 답이 끝난 뒤에 와서 늦게 채워지기도 해요. 다음 답에서도 그러면 유미 훅 탭의 ‘Dusk 캐시 상자 사용량’이 켜져 있는지 봐 주세요.", denied: "‘요청 기록 보기’ 권한이 꺼져 있어 캐시·비용을 못 읽어요. 플러그인 권한에서 켜 주세요.", gone: "리스는 요청 기록을 최근 20개만 보여 줘요. 응답 뒤 위키 기록·임베딩 같은 보조 호출이 많이 나가 이 응답 기록이 밀려났거나, 기록에 응답 토큰이 안 남았어요." };
export const holderClass = (id) => `dusk-cache-${String(id).replace(/[^a-z0-9]/gi, "")}`;
// 12-12 신고 #165: 리스 화면 권한이 없으면 버튼에 클릭을 달 수 없는데 버튼은 그대로 보여 '안 눌린다'고 했다 → 버튼 대신 이유를 적는다
export const NO_CLICK = "리스 화면 권한이 없어 ‘복사’와 ‘루네에게 이유 묻기’ 버튼을 쓸 수 없어요. 플러그인 권한에서 Dusk의 메인 화면 접근을 켜고 새로고침해 주세요. 내용은 ‘상세 정보’ 맨 아래 글을 선택해 복사할 수 있어요.";
export const holderHtml = (id, rec = null, diff = null, opt = {}) => `\n\n<div class="${holderClass(id)}" x-dusk="cache">${rec ? inner(rec, diff, opt) + aheadSlot(rec, opt.ahead) : ""}</div>`;
// 신고 #350 예고 자리: 상자를 다시 그리지 않고(펼쳐 둔 상자가 닫히지 않게) 이 칸만 채우고 비운다
export const aheadSlot = (rec, ahead = null) => (rec?.unread || !rec?.id ? "" : `<div class="${holderClass(rec.id)}-ahead">${ahead ? aheadHtml() : ""}</div>`);
export { inner as cacheInner };

const H = { n, esc, cachePct, cacheNote, convertNote, costLines, diffLines, recReport, summaryOf, pdfPageTok, keepPct: (r) => { const k = keepOf(r); return k ? Math.floor(k.pct * 100) : null; }, noClickText: NO_CLICK, hardPre: true };
// 12-07 루네 답 칸(판정별 색). verdict: normal·setting·unknown·bug, sent: 신고 번호
export const runeOutHtml = (o = {}) => runeBox(o, esc);
