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
  const pick = (on) => async () => { try { if (withMore) await ctx.hub.setMore(on); if (withWhy) await ctx.hub.setWhy(on); if (withShape) await ctx.hub.setShape(on); ctx.toast(on ? "고마워요! 새 항목도 함께 보내요." : "지금처럼 보내던 것만 보내요."); onDone(); } catch (e) { ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); } };
  return h("div", { class: "rb-simple-note", id: "rb-cache-more", role: "note" }, icon("info", 20), h("div", { class: "t" },
    h("b", null, "캐시 통계에 항목을 더 보내 주시겠어요?"),
    h("span", null, `캐시가 왜 깨졌는지 가리는 데 쓰여요. ${[withWhy && WHY_TEXT, withMore && MORE_TEXT].filter(Boolean).join(". 그리고 ")}. 모두 정해진 이름과 숫자로만 더해요.${withShape ? " 캐시가 깨진 모양(‘앞쪽·내 말·짧아짐’ 같은 정해진 이름)과 캐싱 애드온 버전도 더하고, 하루 한 번 대신 6시간마다 보내요." : ""} 이 기기에 이미 모인 기록부터 보내요. 대화, 봇·모듈·로어북의 이름과 내용, 프롬프트 글, API 키는 보내지 않아요.`),
    h("div", { class: "acts" }, btn("보낼게요", { size: "sm", onClick: pick(true) }), btn("지금처럼 보낼게요", { size: "sm", onClick: pick(false) }),
      btn("보낼 내용 보기", { size: "sm", kind: "ghost", onClick: () => showCachePreview(ctx).catch((e) => ctx.toast(String(e?.message ?? e), { error: true })) }))));
}
// 12-14 깨진 순간의 정보: 통계와 달리 이름과 글이 들어가므로 따로 묻고, 글만 뺄 수 있게 한다
export const BREAK_TEXT = "캐시가 깨졌을 때만, 하루 10번까지 보내요. ① 요청의 칸 모양(역할·크기·지난 턴과 같은지)과 캐시 숫자, 모델 이름, 버전 ② 켜 둔 모듈과 플러그인 이름, 캐시를 깬 로어북·정규식 항목 이름 ③ 깨진 자리 앞뒤 글(한 번에 최대 약 4천 자). ③에는 대화, 프롬프트, 로어북, 기억 내용이 그대로 들어갈 수 있어요. API 키처럼 보이는 글은 가리지만 이름이나 개인적인 내용은 가리지 못해요. Dusk 개발자만 캐시 버그를 고치는 데 보고, 이때 AI 도구로 분석할 수 있어요. 글은 30일, 나머지는 90일 뒤 지워요. 끄면 보낸 것도 지워 달라고 서버에 요청해요.";
export function showBreakPreview(ctx) {
  return ctx.hub.previewBreaks().then((l) => modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", "aria-label": "보낼 깨짐 정보", style: "max-width:560px;display:flex;flex-direction:column;gap:10px" },
    h("h3", null, "보낼 깨짐 정보"),
    h("p", { class: "rb-p" }, l.length ? "실제로 이 모양 그대로 보내요. shape는 칸 모양, names는 이름, text는 깨진 자리의 글이에요. ‘글은 빼고’를 고르면 text는 보내지 않아요." : "Dusk를 켠 뒤로 캐시가 깨진 적이 없어 보여 드릴 예가 없어요. 깨지면 여기에서 볼 수 있어요."),
    l.length ? h("pre", { class: "rb-muted", style: "max-height:300px;overflow:auto;white-space:pre-wrap;word-break:break-all;font-size:11px;margin:0;padding:10px 12px;border-radius:8px;background:rgba(127,127,127,.12)" }, JSON.stringify(l, null, 2)) : null,
    h("div", { class: "rb-dialog-actions" }, btn("닫기", { kind: "primary", onClick: () => done(null) })))));
}
function breakCard(ctx, onDone) {
  const pick = (v) => async () => { try { await ctx.hub.setBreaks(v); ctx.toast(v === "off" ? "보내지 않을게요. 설정에서 바꿀 수 있어요." : "고마워요! 캐시가 깨지면 정보를 보내요."); onDone(); } catch (e) { ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); } };
  return h("div", { class: "rb-simple-note", id: "rb-cache-break", role: "note" }, icon("info", 20), h("div", { class: "t" },
    h("b", null, "캐시가 깨진 순간의 정보도 보내 주시겠어요?"),
    h("span", null, `숫자만으로는 못 찾는 원인을 찾는 데 쓰여요. ${BREAK_TEXT}`),
    h("div", { class: "acts" }, btn("글까지 보낼게요", { size: "sm", onClick: pick("all") }), btn("글은 빼고 보낼게요", { size: "sm", onClick: pick("notext") }), btn("보내지 않을게요", { size: "sm", onClick: pick("off") }),
      btn("보낼 내용 보기", { size: "sm", kind: "ghost", onClick: () => showBreakPreview(ctx).catch((e) => ctx.toast(String(e?.message ?? e), { error: true })) }))));
}
// 물어볼 때만 카드를 돌려준다(장기기억 애드온이 켜져 있고 아직 답하지 않은 사람)
export async function cacheConsentCard(ctx, onDone) {
  const hub = ctx.hub; if (!hub?.cacheReady?.() || !ctx.prefs.ui?.tourDone || !(await hub.configured())) return null;
  const ans = await hub.cacheAnswer(); if (ans === "on") { const more = (await hub.moreAnswer?.()) === "", why = !!hub.whyReady?.() && (await hub.whyAnswer()) === ""; return more || why ? moreCard(ctx, onDone, (await hub.shapeAnswer()) === "", more, why) : hub.breakReady?.() && (await hub.breakAnswer()) === "" ? breakCard(ctx, onDone) : null; }
  if (ans !== "" || !(await hub.configured())) return null;
  const pick = (on) => async () => { try { await hub.setCacheStats(on); ctx.toast(on ? "고마워요! 캐시 통계를 보내요." : "보내지 않을게요. 설정에서 바꿀 수 있어요."); onDone(); } catch (e) { ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); } };
  return h("div", { class: "rb-simple-note", id: "rb-cache-consent", role: "note" }, icon("info", 20), h("div", { class: "t" },
    h("b", null, "캐시 통계를 보내 주시겠어요?"),
    h("span", null, `캐시가 깨지는 버그를 찾는 데 큰 도움이 돼요. ${CACHE_STATS_TEXT}`),
    h("div", { class: "acts" }, btn("보낼게요", { size: "sm", onClick: pick(true) }), btn("보내지 않을게요", { size: "sm", onClick: pick(false) }),
      btn("보낼 내용 보기", { size: "sm", kind: "ghost", onClick: () => showCachePreview(ctx).catch((e) => ctx.toast(String(e?.message ?? e), { error: true })) }))));
}
