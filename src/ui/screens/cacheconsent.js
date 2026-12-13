// 캐시 통계 동의(12-12 사용자 결정): 홈에서 한 번만 묻고 기본은 보내지 않음. 설정에서 언제든 바꾼다.
import { h } from "../dom.js";
import { icon } from "../icons.js";
import { btn, modal } from "../kit.js";
export const CACHE_STATS_TEXT = "장기 기억·캐싱 애드온 버전, 모델 종류, 연결 방식, 캐시 숫자, 캐시가 깨진 모양(자리·역할·바뀐 방식 같은 정해진 이름만), 이 통계용 무작위 번호만 보내요. 처음 켜면 이 기기에 이미 모인 기록(최근 200턴까지)을 바로 보내고, 그다음부터는 새 기록이 있을 때 6시간마다 보내요. 대화, 봇, 프롬프트 글, API 키는 보내지 않아요.";
export function showCachePreview(ctx) {
  return ctx.hub.previewCacheStats().then((b) => modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", "aria-label": "보낼 캐시 통계", style: "max-width:560px;display:flex;flex-direction:column;gap:10px" },
    h("h3", null, "보낼 캐시 통계"),
    h("p", { class: "rb-p" }, b.rows.length ? "실제로 이 모양 그대로 보내요. t는 턴 수, i는 입력 토큰, c는 캐시된 토큰이에요. shapes는 캐시가 깨진 모양이에요." : "아직 모인 캐시 기록이 없어요. 기록이 없으면 아무것도 보내지 않아요."),
    h("pre", { class: "rb-muted", style: "max-height:300px;overflow:auto;white-space:pre-wrap;word-break:break-all;font-size:11px;margin:0;padding:10px 12px;border-radius:8px;background:rgba(127,127,127,.12)" }, JSON.stringify(b, null, 2)),
    h("div", { class: "rb-dialog-actions" }, btn("닫기", { kind: "primary", onClick: () => done(null) })))));
}
// 12-13 이미 캐시 통계를 켠 사람에게 늘어난 항목만 한 번 묻는다(답하기 전엔 숫자만 보낸다)
function shapeCard(ctx, onDone) {
  const pick = (on) => async () => { try { await ctx.hub.setShape(on); ctx.toast(on ? "고마워요! 깨진 모양도 함께 보내요." : "지금처럼 숫자만 보내요."); onDone(); } catch (e) { ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); } };
  return h("div", { class: "rb-simple-note", id: "rb-cache-shape", role: "note" }, icon("info", 20), h("div", { class: "t" },
    h("b", null, "캐시가 깨진 모양도 보내 주시겠어요?"),
    h("span", null, "처음 보는 문제를 신고 없이도 찾을 수 있어요. ‘앞쪽·내 말·짧아짐’ 같은 정해진 이름과 캐싱 애드온 버전만 캐시 통계에 더해요. 이 기기에 이미 모인 모양부터 보내고, 통계도 하루 한 번 대신 6시간마다 보내요. 대화, 봇, 프롬프트 글은 보내지 않아요."),
    h("div", { class: "acts" }, btn("보낼게요", { size: "sm", onClick: pick(true) }), btn("숫자만 보낼게요", { size: "sm", onClick: pick(false) }),
      btn("보낼 내용 보기", { size: "sm", kind: "ghost", onClick: () => showCachePreview(ctx).catch((e) => ctx.toast(String(e?.message ?? e), { error: true })) }))));
}
// 물어볼 때만 카드를 돌려준다(장기기억 애드온이 켜져 있고 아직 답하지 않은 사람)
export async function cacheConsentCard(ctx, onDone) {
  const hub = ctx.hub; if (!hub?.cacheReady?.() || !ctx.prefs.ui?.tourDone || !(await hub.configured())) return null;
  const ans = await hub.cacheAnswer(); if (ans === "on" && (await hub.shapeAnswer?.()) === "") return shapeCard(ctx, onDone);
  if (ans !== "" || !(await hub.configured())) return null;
  const pick = (on) => async () => { try { await hub.setCacheStats(on); ctx.toast(on ? "고마워요! 캐시 통계를 보내요." : "보내지 않을게요. 설정에서 바꿀 수 있어요."); onDone(); } catch (e) { ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); } };
  return h("div", { class: "rb-simple-note", id: "rb-cache-consent", role: "note" }, icon("info", 20), h("div", { class: "t" },
    h("b", null, "캐시 통계를 보내 주시겠어요?"),
    h("span", null, `캐시가 깨지는 버그를 찾는 데 큰 도움이 돼요. ${CACHE_STATS_TEXT}`),
    h("div", { class: "acts" }, btn("보낼게요", { size: "sm", onClick: pick(true) }), btn("보내지 않을게요", { size: "sm", onClick: pick(false) }),
      btn("보낼 내용 보기", { size: "sm", kind: "ghost", onClick: () => showCachePreview(ctx).catch((e) => ctx.toast(String(e?.message ?? e), { error: true })) }))));
}
