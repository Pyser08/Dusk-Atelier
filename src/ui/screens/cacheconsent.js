// 캐시 통계 동의(12-12 사용자 결정): 홈에서 한 번만 묻고 기본은 보내지 않음. 설정에서 언제든 바꾼다.
import { h } from "../dom.js";
import { icon } from "../icons.js";
import { btn, modal } from "../kit.js";
export const CACHE_STATS_TEXT = "장기 기억·캐싱 애드온 버전, 모델 종류, 연결 방식, 캐시 숫자, 캐시가 깨진 모양(자리·역할·바뀐 방식 같은 정해진 이름만), 캐싱 기능이 켜져 있었는지, 토큰을 못 읽은 이유, 평가에서 빠진 이유, 캐싱이 물러난 이유와 횟수, 캐시를 깬 원인(로어북·정규식·프리셋·리스 자르기·Dusk·제공자 같은 정해진 이름)과 바뀐 방식·연속 여부, 기억 분석이 밀렸는지와 옛 대화 자르기가 켜져 있는지, 이 통계용 무작위 번호만 보내요. 처음 켜면 이 기기에 이미 모인 기록(최근 200턴까지)을 바로 보내고, 그다음부터는 새 기록이 있을 때 6시간마다 보내요. 대화, 봇·모듈·로어북의 이름과 내용, 프롬프트 글, API 키는 이 통계에 넣지 않아요.";
export function showCachePreview(ctx) {
  return ctx.hub.previewCacheStats().then((b) => modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", "aria-label": "보낼 캐시 통계", style: "max-width:560px;display:flex;flex-direction:column;gap:10px" },
    h("h3", null, "보낼 캐시 통계"),
    h("p", { class: "rb-p" }, b.rows.length ? "실제로 이 모양 그대로 보내요. t는 턴 수, i는 입력 토큰, c는 캐시된 토큰이에요. shapes는 캐시가 깨진 모양이고, x는 캐싱 상태(f)·적중률 구간(b)·못 읽은 이유(y)·캐시될 수 있던 토큰(p)·평가에서 빠진 이유(e)·캐싱이 물러난 이유(z)예요. causes는 캐시를 깬 원인이에요(원인.바뀐 방식.연속 여부.자리.기억 분석.옛 대화 자르기)." : "아직 모인 캐시 기록이 없어요. 기록이 없으면 아무것도 보내지 않아요."),
    h("pre", { class: "rb-muted", style: "max-height:300px;overflow:auto;white-space:pre-wrap;word-break:break-all;font-size:11px;margin:0;padding:10px 12px;border-radius:8px;background:rgba(127,127,127,.12)" }, JSON.stringify(b, null, 2)),
    h("div", { class: "rb-dialog-actions" }, btn("닫기", { kind: "primary", onClick: () => done(null) })))));
}
// 12-13 이미 캐시 통계를 켠 사람에게 늘어난 항목만 한 번 묻는다(답하기 전엔 전에 동의한 것만 보낸다). 깨진 모양도 아직 답하지 않았으면 한 번에 묻는다
const MORE_TEXT = "캐싱 기능이 켜져 있었는지, 적중률 구간별 턴 수, 캐시될 수 있었던 토큰 수, 토큰을 못 읽은 이유, 통계 평가에서 빠진 이유(첫 턴·오래 쉼 등), 캐싱이 원래 방식으로 물러난 이유와 횟수";
const WHY_TEXT = "캐시를 깬 원인(봇·채팅·모듈 로어북, 봇·모듈 정규식, 프리셋, 리스 자르기, 대화 고침, Dusk, 다른 플러그인, 요청 설정, 제공자 같은 정해진 이름), 바뀐 방식과 자리, 연속으로 깨졌는지, 기억 분석이 밀렸는지, 옛 대화 자르기가 켜져 있는지";
function moreCard(ctx, onDone, withShape, withMore, withWhy) {
  const pick = (on) => async () => { try { if (withMore) await ctx.hub.setMore(on); if (withWhy) await ctx.hub.setWhy(on); if (withShape) await ctx.hub.setShape(on); ctx.toast(on ? "고마워요! 새 항목도 함께 보내요." : "지금처럼 보내던 것만 보내요."); answered = Date.now(); onDone(); } catch (e) { ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); } };
  return h("div", { class: "rb-simple-note", id: "rb-cache-more", role: "note" }, icon("info", 20), h("div", { class: "t" },
    h("b", null, "캐시 통계에 항목을 더 보내 주시겠어요?"),
    h("span", null, `캐시가 왜 깨졌는지 가리는 데 쓰여요. ${[withWhy && WHY_TEXT, withMore && MORE_TEXT].filter(Boolean).join(". 그리고 ")}. 모두 정해진 이름과 숫자로만 더해요.${withShape ? " 캐시가 깨진 모양(‘앞쪽·내 말·짧아짐’ 같은 정해진 이름)과 캐싱 애드온 버전도 더하고, 하루 한 번 대신 6시간마다 보내요." : ""} 이 기기에 이미 모인 기록부터 보내요. 대화, 봇·모듈·로어북의 이름과 내용, 프롬프트 글, API 키는 보내지 않아요.`),
    h("div", { class: "acts" }, btn("보낼게요", { size: "sm", onClick: pick(true) }), btn("지금처럼 보낼게요", { size: "sm", onClick: pick(false) }),
      btn("보낼 내용 보기", { size: "sm", kind: "ghost", onClick: () => showCachePreview(ctx).catch((e) => ctx.toast(String(e?.message ?? e), { error: true })) }))));
}
// 12-14 깨진 순간의 정보: 통계와 달리 이름과 글이 들어가므로 따로 묻는다
// 12-25 사용자 결정: 까닭을 확정하는 데 필요한 것은 한 카드로 모두 묻고, 깨진 자리의 글은 그다음 카드로 따로 묻는다. 예전에 답한 사람에게는 늘어난 항목만 묻는다
const NEW_ITEMS = [["앞 요청과 같은지", "주소, 제공자, 모델 버전, 요청 설정, 프리셋, 토글, 모듈. ‘같음·다름’만 보내고 주소나 프리셋 내용은 보내지 않아요."], ["숫자와 종류", "다시 보낸 횟수, 사이에 낀 요청 수, 응답 상태, 이어진 양, 최대 컨텍스트, 사용량 칸 이름, 바뀐 방식(숫자만·날짜 등), 정규식이 바꾼 말의 수와 자리"]];
const BASE_ITEMS = [["요청 모양", "칸의 역할과 크기, 캐시 숫자, 모델 이름, 버전"], ["이름", "켜 둔 모듈과 플러그인, 캐시를 깬 로어북·정규식 항목"]];
const TEXT_ITEMS = [["들어가는 글", "깨진 자리 앞뒤로 한 번에 최대 약 4천 자. 대화, 프롬프트, 로어북, 기억 내용이 그대로 들어갈 수 있어요."], ["가리는 것", "API 키처럼 보이는 글은 가려요. 이름이나 개인적인 내용은 가리지 못해요."]];
const WHO = "Dusk 개발자만 버그를 고치는 데 보고, AI 도구로 분석할 수 있어요.", OFF = "끄면 보낸 것도 지워 달라고 서버에 요청해요.";
const flat = (l) => l.map(([a, b]) => `${a}(${b.replace(/\.$/, "").replace(/\. /g, ", ")})`).join(" · ");
export const BREAK_TEXT = `캐시가 깨졌을 때만, 하루 10번까지 보내요. ${flat([...BASE_ITEMS, ...NEW_ITEMS])}. 대화 글은 아래에서 따로 골라요. ${WHO} 90일 뒤 지워요. ${OFF}`;
export const BREAK_TEXT_TEXT = `${TEXT_ITEMS.map((x) => x[1]).join(" ")} 30일 뒤 지워요.`;
export function showBreakPreview(ctx, opt = {}) {
  return ctx.hub.previewBreaks(opt).then((l) => modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", "aria-label": "보낼 깨짐 정보", style: "max-width:560px;display:flex;flex-direction:column;gap:10px" },
    h("h3", null, "보낼 깨짐 정보"),
    h("p", { class: "rb-p" }, l.length ? `실제로 이 모양 그대로 보내요. shape는 칸 모양, names는 이름${l.some((x) => x.proof) ? ", proof는 앞 요청과 견준 결과(same 같음 · diff 다름 · unk 모름)" : ""}${l.some((x) => x.text) ? ", text는 깨진 자리의 글" : ""}이에요.` : "Dusk를 켠 뒤로 캐시가 깨진 적이 없어 보여 드릴 예가 없어요. 깨지면 여기에서 볼 수 있어요."),
    l.length ? h("pre", { class: "rb-muted", style: "max-height:300px;overflow:auto;white-space:pre-wrap;word-break:break-all;font-size:11px;margin:0;padding:10px 12px;border-radius:8px;background:rgba(127,127,127,.12)" }, JSON.stringify(l, null, 2)) : null,
    h("div", { class: "rb-dialog-actions" }, btn("닫기", { kind: "primary", onClick: () => done(null) })))));
}
// 답하면 바로 다음 카드로 바뀌는데, 폰에서는 앞 카드 길이만큼 내려가 있어 새 카드가 화면 위로 숨는다 → 보이는 자리로 데려온다
let answered = 0;
const bring = (c) => { if (!c || Date.now() - answered > 4000) return c; let n = 0; const t = setInterval(() => { if (!c.isConnected && ++n < 40) return; clearInterval(t); if (c.isConnected && c.getBoundingClientRect().top < 72) c.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, 60); return c; };
const listOf = (items) => h("ul", { class: "rb-note-list" }, ...items.map(([a, b]) => h("li", null, h("strong", null, a), " ", b)));
function noteCard(ctx, { id, title, lead, items, foot, yes, no, preview }) {
  return h("div", { class: "rb-simple-note rb-note-in", id, role: "note" }, icon("info", 20), h("div", { class: "t" }, h("b", null, title), h("span", null, lead), listOf(items), h("small", null, foot),
    h("div", { class: "acts" }, btn(yes[0], { size: "sm", onClick: yes[1] }), btn(no[0], { size: "sm", onClick: no[1] }),
      btn("보낼 내용 보기", { size: "sm", kind: "ghost", onClick: () => showBreakPreview(ctx, preview).catch((e) => ctx.toast(String(e?.message ?? e), { error: true })) }))));
}
// ask: hub.breakAsk() — all 처음 묻는 사람 · proof 예전에 답한 사람 · text 글만
function breakCard(ctx, onDone, ask) {
  const hub = ctx.hub, pick = (run, say) => async () => { try { await run(); if (say) ctx.toast(say); answered = Date.now(); onDone(); } catch (e) { ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); } };
  if (ask === "text") return noteCard(ctx, { id: "rb-cache-breaktext", title: "깨진 자리의 글도 보내 주시겠어요?", lead: "글을 직접 봐야 찾는 원인이 있어요. 빼고 보내도 도움이 돼요.", items: TEXT_ITEMS, foot: `${WHO} 30일 뒤 지워요. ${OFF}`, preview: { text: true, proof: true },
    yes: ["글도 보낼게요", pick(() => hub.answerText(true), "고마워요! 캐시가 깨지면 글까지 보내요.")], no: ["글은 빼고 보낼게요", pick(() => hub.answerText(false), "글은 빼고 보내요.")] });
  if (ask === "proof") return noteCard(ctx, { id: "rb-cache-break", title: "원인을 확정할 정보도 함께 보내 주시겠어요?", lead: "지금 정보만으로는 ‘추정’에서 멈추는 원인이 많아요. 아래 항목만 늘어나고, 글을 보낼지는 지금 고른 그대로예요.", items: NEW_ITEMS, foot: `${WHO} 90일 뒤 지워요. ${OFF}`, preview: { proof: true },
    yes: ["함께 보낼게요", pick(() => hub.setProof(true), "고마워요! 새 항목도 함께 보내요.")], no: ["지금처럼 보낼게요", pick(() => hub.setProof(false), "지금처럼 보내던 것만 보내요.")] });
  return noteCard(ctx, { id: "rb-cache-break", title: "캐시가 깨진 순간의 정보도 보내 주시겠어요?", lead: "원인을 확정하는 데 쓰여요. 깨졌을 때만, 하루 10번까지 보내요. 대화 글은 빼고, 바로 다음에 따로 여쭤볼게요.", items: [...BASE_ITEMS, ...NEW_ITEMS], foot: `${WHO} 90일 뒤 지워요. ${OFF}`, preview: { text: false, proof: true },
    yes: ["보낼게요", pick(() => hub.answerBreaks(true))], no: ["보내지 않을게요", pick(() => hub.answerBreaks(false), "보내지 않을게요. 설정에서 바꿀 수 있어요.")] });
}
const breakNext = async (ctx, onDone) => { const ask = (await ctx.hub.breakAsk?.()) ?? ""; return ask ? bring(breakCard(ctx, onDone, ask)) : null; };
// 물어볼 때만 카드를 돌려준다(장기기억 애드온이 켜져 있고 아직 답하지 않은 사람)
export async function cacheConsentCard(ctx, onDone) {
  const hub = ctx.hub; if (!hub?.cacheReady?.() || !ctx.prefs.ui?.tourDone || !(await hub.configured())) return null;
  const ans = await hub.cacheAnswer(); if (ans === "on") { const more = (await hub.moreAnswer?.()) === "", why = !!hub.whyReady?.() && (await hub.whyAnswer()) === ""; return more || why ? moreCard(ctx, onDone, (await hub.shapeAnswer()) === "", more, why) : breakNext(ctx, onDone); }
  if (ans !== "" || !(await hub.configured())) return null;
  const pick = (on) => async () => { try { await hub.setCacheStats(on); ctx.toast(on ? "고마워요! 캐시 통계를 보내요." : "보내지 않을게요. 설정에서 바꿀 수 있어요."); answered = Date.now(); onDone(); } catch (e) { ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); } };
  return h("div", { class: "rb-simple-note", id: "rb-cache-consent", role: "note" }, icon("info", 20), h("div", { class: "t" },
    h("b", null, "캐시 통계를 보내 주시겠어요?"),
    h("span", null, `캐시가 깨지는 버그를 찾는 데 큰 도움이 돼요. ${CACHE_STATS_TEXT}`),
    h("div", { class: "acts" }, btn("보낼게요", { size: "sm", onClick: pick(true) }), btn("보내지 않을게요", { size: "sm", onClick: pick(false) }),
      btn("보낼 내용 보기", { size: "sm", kind: "ghost", onClick: () => showCachePreview(ctx).catch((e) => ctx.toast(String(e?.message ?? e), { error: true })) }))));
}
