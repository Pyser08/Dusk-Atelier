// 장기기억 애드온(인간다움 2단계): 묘사 지침(심리학·해부학 조각) 설정 — 켜기/끄기 스위치 + 조각 보기·끄기·직접 추가.
// 저장은 idx.settings.inject.guides(켜기)와 idx.settings.guides.{off:[id], custom:[{id, area, topic, keys, line}]}. 조각 목록은 누를 때만 읽는다.
import { h, replace } from "../../dom.js";
import { btn, modal, note, switchEl, setSwitch } from "../../kit.js";
import { editForm } from "./editrows.js";
import { autoFitDefault, liftPostDefault } from "../../../engine/cachedefaults.js";
import { keepAliveCfg, keepAliveLine } from "../../../engine/keepalive.js";

const AREA = { psych: "심리", body: "몸" };
const CF = [{ k: "area", label: "분야", type: "select", def: "psych", opts: Object.entries(AREA) }, { k: "topic", label: "주제(같은 주제는 한 번에 하나만)", len: 20 },
  { k: "keys", label: "글에 이 말이 나오면(| 로 나눔, 예: 울|눈물)", len: 120 }, { k: "line", label: "지침(행동으로, 2~3줄)", type: "area", len: 300 }];
const okKeys = (s) => { try { new RegExp(s); return !!s.trim(); } catch { return false; } };

export function guidesRow(ctx, idx, save) {
  const on = idx.settings?.inject?.guides !== false, g = idx.settings?.guides ?? {};
  const n = (g.off ?? []).length, c = (g.custom ?? []).length;
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "묘사 지침 (심리학·해부학)"),
    h("small", null, `지금 장면·인물 상태에 맞는 지침만 한 번에 2개까지 넣어 감정·몸 묘사를 현실적으로 해요. AI 호출은 늘지 않아요.${n ? ` 끈 조각 ${n}개.` : ""}${c ? ` 직접 쓴 조각 ${c}개.` : ""}`),
    h("span", null, btn("조각 보기·고치기", { size: "sm", id: "rb-guides-open", onClick: () => openGuides(ctx, idx, save).catch((e) => ctx.toast?.(e?.message ?? String(e), { error: true })) }))),
  switchEl(on, { label: "묘사 지침", onChange: (v, el) => { setSwitch(el, v); save((st) => { st.inject ??= {}; st.inject.guides = v; }); } }));
}

// 0.4.0 마음 충돌: 섞인 감정·겉과 속을 행동 한 줄로(기본 켬)
export function heartRow(idx, save) {
  const on = idx.settings?.inject?.heart !== false;
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "섞인 마음 (겉과 속)"),
    h("small", null, "반가움과 서운함처럼 반대 마음이 함께 클 때, 성격·장면에 맞춰 겉으로 드러나는 행동을 한 줄 넣어요. 충돌이 있을 때만, 인물 2명까지. 성인 장면 포함, ‘나 위키 문서’를 켜면 내 쪽 마음도. AI 호출은 늘지 않아요.")),
  switchEl(on, { label: "섞인 마음", onChange: (v, el) => { setSwitch(el, v); save((st) => { st.inject ??= {}; st.inject.heart = v; }); } }));
}

// 0.4.0 버릇 교정: 최근 응답에서 실제로 반복된 버릇만 다음 턴에 짧게 바로잡기(기본 켬)
export function quirkRow(idx, save) {
  const on = idx.settings?.inject?.quirks !== false;
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "버릇 교정"),
    h("small", null, "최근 응답에서 같은 클리셰·내 입력 되풀이·늘 같은 문단 순서가 반복되면, 다음 응답에 고쳐 쓰라는 짧은 지시를 3줄까지 넣어요. 반복된 것만, 한 번 지시하면 몇 턴 쉬어요. AI 호출은 늘지 않아요.")),
  switchEl(on, { label: "버릇 교정", onChange: (v, el) => { setSwitch(el, v); save((st) => { st.inject ??= {}; st.inject.quirks = v; }); } }));
}

// 12-01 기록 언어: 본문이 영어여도 기억·위키는 한국어로(기본 켬)
export function recordKoRow(idx, save) {
  const on = idx.settings?.inject?.recordKo !== false;
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "기록은 한국어로"),
    h("small", null, "영어로 롤플레이해도 보조 모델이 쓰는 기억·인물 위키를 한국어로 써요. 인물 이름과 원문 인용은 그대로 둬요. 끄면 본문 언어를 따라가요. AI 호출은 늘지 않아요.")),
  switchEl(on, { label: "기록은 한국어로", onChange: (v, el) => { setSwitch(el, v); save((st) => { st.inject ??= {}; st.inject.recordKo = v; }); } }));
}

// 연애 범위: 어떤 성별 조합에 이성적 호감·썸·질투를 허용할지(기본 이성애·GL 켬, BL 끔)
export function romanceRow(idx, save) {
  const s = idx.settings?.inject?.romance ?? {}, cur = { hetero: s.hetero !== false, gl: s.gl !== false, bl: s.bl === true };
  const sw = (k, label) => switchEl(cur[k], { label, onChange: (v, el) => { setSwitch(el, v); cur[k] = v; save((st) => { st.inject ??= {}; st.inject.romance = { ...cur }; }); } });
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "연애 범위"),
    h("small", null, "어떤 조합에 이성적 호감·썸·질투를 쌓고 넣을지 정해요. 꺼진 조합은 끌림이 오르지 않고, 모델에도 그 조합은 우정·존중으로만 그리라고 한 줄 알려요. 동물이 나에게 반하는 것도 막아요. 성별을 모르는 인물은 그대로예요. AI 호출은 늘지 않아요."),
    h("span", { style: "display:flex;gap:14px;flex-wrap:wrap;margin-top:8px" }, ...[["hetero", "이성애"], ["gl", "GL (여-여)"], ["bl", "BL (남-남)"]].map(([k, l]) => h("label", { style: "display:inline-flex;align-items:center;gap:6px", "data-romance": k }, sw(k, l), h("span", null, l))))));
}

// 12-12 신고: 캐시 맞춤을 끄면 이어붙이기 등도 같이 쉬는데 화면엔 켜진 것으로 보였다 → 그 줄에 바로 알린다

// 12-15 사용자 결정: 토글 연동 — 자동 맞춤을 켜면 필요한 것(캐시 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로)을 같이 켜고,
// 그중 하나를 끄면 자동 맞춤도 끈다. 화면의 다른 스위치도 바로 따라 바뀐다(같은 상자 안 data-ckey)
const AF_NEEDS = ["fit", "append", "fixedFront", "liftPost"], KEY = { append: "appendCache", fixedFront: "fixedFront", liftPost: "liftPost", autoFit: "autoFit" };
function showSwitch(from, key, v) { (from?.getRootNode?.() ?? document).querySelectorAll?.(`[data-ckey="${key}"]`).forEach((x) => { try { setSwitch(x, v); } catch { /* 없음 */ } }); }
function linkCache(ctx, save, from, key, v) {
  save ??= (fn) => ctx?.memory?.store?.updateIndex?.((i) => { fn(i.settings); })?.catch?.(() => {});
  const turn = (k, on) => { if (k === "fit") ctx?.memory?.cacheView?.setFit?.(on)?.catch?.(() => {}); else save((st) => { st.inject ??= {}; st.inject[KEY[k]] = on; }); showSwitch(from, k, on); };
  if (key === "autoFit" && v) { for (const k of AF_NEEDS) turn(k, true); ctx?.toast?.("자동 맞춤에 필요한 캐시 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로도 켰어요"); }
  if (!v) showSwitch(from, "all", false);   // 12-16 하나라도 끄면 '캐싱 켜기'도 꺼진 것으로
  if (AF_NEEDS.includes(key) && !v) { const was = from?.getRootNode?.()?.querySelector?.('[data-ckey="autoFit"]')?.getAttribute?.("aria-checked") === "true"; turn("autoFit", false); if (was) ctx?.toast?.("자동 맞춤은 이 설정이 있어야 해서 같이 껐어요"); }
}
const tagged = (el, key) => { el?.setAttribute?.("data-ckey", key); return el; };   // switchEl이 돌려준 버튼에
const needFit = (ctx) => h("small", { "data-needfit": "", hidden: ctx?.memory?.cacheView?.fitOn?.() !== false, style: "font-weight:600" }, "⚠ ‘Gemini 캐시 맞춤’이 꺼져 있어 지금은 작동하지 않아요.");

// 12-10 캐시 맞춤 켜고 끄기(사용자 요청): 예전엔 고급 → 도구의 '비교 시험용'에 숨어 있었다. 같은 저장값(dusk-cache-fit)
export function cacheFitRow(ctx) {
  const V = () => ctx?.memory?.cacheView; if (!V()?.setFit) return null;
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "Gemini 캐시 맞춤"),
    h("small", null, "켜면 어떤 모델이든 매 턴 바뀌는 Dusk 글(기억·위키 등)을 캐시가 이어지는 자리로 옮겨요(모델을 따로 확인하지 않아요). 끄면 글 자리를 전혀 바꾸지 않고 재기만 하고, 이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로도 같이 쉬어요(다음 요청부터). Gemini가 아닌 모델에서 응답이 이상하면 꺼 보세요.")),
  tagged(switchEl(V().fitOn?.() !== false, { label: "Gemini 캐시 맞춤", onChange: (v, el) => { setSwitch(el, v); if (!v) linkCache(ctx, null, el, "fit", false); el.getRootNode?.().querySelectorAll?.("[data-needfit]").forEach((x) => { x.hidden = v; }); V()?.setFit?.(v).then(() => ctx.toast?.(v ? "다음 요청부터 캐시에 맞춰 보내요" : "다음 요청부터 글 자리를 바꾸지 않아요")).catch(() => {}); } }), "fit"));
}

// 12-10 신고 #146: 응답 아래 ⚡ 캐시·비용 상자 보이기(기본 켬). 끄면 상자와 캐시 깨짐 알림만 숨기고 기록·캐시 맞춤은 그대로
export function cacheBoxRow(ctx) {
  const V = () => ctx?.memory?.cacheView; if (!V()?.setBox) return null;
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "응답 아래 ⚡ 캐시·비용 상자"),
    h("small", null, "응답마다 아래에 캐시 비율·비용 상자를 붙여요. 끄면 상자와 ‘캐시가 이어지지 않았어요’ 알림이 안 떠요. 캐시 맞춤과 기록은 그대로라 장기 기억 → 전체 기록에서 볼 수 있어요. 이미 그려진 응답은 다시 그릴 때 사라져요.")),
  switchEl(V().boxOn?.() !== false, { label: "응답 아래 캐시·비용 상자", onChange: (v, el) => { setSwitch(el, v); V()?.setBox?.(v).then(() => ctx.toast?.(v ? "응답 아래에 캐시 상자를 보여요" : "캐시 상자를 숨겼어요")).catch(() => {}); } }));
}

// 12-16 캐시 적중 이펙트(개그, 기본 꺼짐): 캐시가 이어진 턴에 적중률만큼 리스 화면 위로 터진다. 캐싱 0.2.0 이상에만 보인다
export function cacheFxRow(ctx) {
  const V = () => ctx?.memory?.cacheView; if (!V()?.setFx) return null;
  const test = h("button", { type: "button", class: "rb-btn sm", onClick: () => { V()?.fxTest?.(97); } }, "미리 보기");
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "캐시 적중 이펙트"),
    h("small", null, "캐시가 이어진 턴마다 적중률만큼 리스 화면 위로 불꽃이 터져요. 60% 미만은 안 터지고, 60~69% 반짝 · 70~80% 폭죽 · 81~90% 금화 비 · 91~99% LEGENDARY · 100% PERFECT로 커져요. 연달아 맞히면 콤보가 쌓이고, 캐시가 깨지면 COMBO BREAKER가 떠요. 보이기만 하고 캐시에는 영향이 없어요."), test),
  switchEl(V().fxOn?.() === true, { label: "캐시 적중 이펙트", onChange: (v, el) => { setSwitch(el, v); V()?.setFx?.(v).then(() => { ctx.toast?.(v ? "캐시가 터지면 화면도 터져요" : "캐시 이펙트를 껐어요"); if (v) V()?.fxTest?.(97); }).catch(() => {}); } }));
}

// 12-01 Gemini 4 이어붙이기(기본 켬)
export function appendRow(idx, save, ctx) {
  const on = idx.settings?.inject?.appendCache !== false;
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "Gemini 4 캐시 이어붙이기"),
    h("small", null, "Gemini 4는 지난 요청 전체가 이어질 때만 캐시돼요. 켜면 기억·위키 같은 Dusk 글을 그 턴 자리에 남겨 다음 요청이 앞 요청에 덧붙기만 하게 해요. Dusk 글은 새로 생기거나 바뀐 줄만 더하지만, 매 턴 바뀌는 프리셋·로어북 글은 통째로 남아 요청이 빨리 커질 수 있어요. 매 턴 똑같은 큰 프리셋 지침은 대화 앞으로 한 번만 옮겨요. 프롬프트 정규식이 지난 내 말이나 AI 응답을 매 턴 빼거나 바꾸면 캐시가 이어지게 전에 보낸 글을 쓰다가 20개가 모이면 한꺼번에 적용하고 ⚡ 상자에 알려요(채팅 원본은 그대로). 켜 두면 모델 이름과 관계없이 적용돼요(Gemini 3 PDF가 붙는 요청만 빼요). 프롬프트 순서가 바뀌어 답이 조금 달라질 수 있어요."), needFit(ctx)),
  tagged(switchEl(on, { label: "Gemini 4 캐시 이어붙이기", onChange: (v, el) => { setSwitch(el, v); save((st) => { st.inject ??= {}; st.inject.appendCache = v; }); linkCache(ctx, save, el, "append", v); } }), "append"));
}

// 12-12 홈 캐시·PDF 상자에만 둔다(사용자). 고정 system 지침을 대화 앞으로 + 봇별 기억(기본 켬). 이어붙이기가 켜져 있을 때만 쓰인다
export function fixedFrontRow(idx, save, ctx) {
  const on = idx.settings?.inject?.fixedFront !== false;
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "학습식 유동 지침"),
    h("small", null, "매 턴 똑같은 큰 시스템 지침을 배워서 대화 앞으로 옮겨 Gemini 4 캐시를 이어요. 봇마다 기억해 새 채팅에도 바로 써요. 이어붙이기가 켜져 있을 때만 쓰이고, 답이 조금 달라질 수 있어요."), needFit(ctx)),
  tagged(switchEl(on, { label: "학습식 유동 지침", onChange: (v, el) => { setSwitch(el, v); save((st) => { st.inject ??= {}; st.inject.fixedFront = v; }); linkCache(ctx, save, el, "fixedFront", v); } }), "fixedFront"));
}

// 12-10 Gemini 4 + 감싸개 프리셋: 내 말 뒤 매 턴 바뀌는 큰 글을 내 말 앞으로(기본 꺼짐)
export function liftPostRow(idx, save, ctx) {
  const on = liftPostDefault(idx.settings?.inject);
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "Gemini 4: 내 말 뒤 바뀌는 글 앞으로"),
    h("small", null, "대화를 태그로 감싸는 프리셋에서 내 말 뒤에 매 턴 바뀌는 큰 글(상태 로어북 등)이 있으면 Gemini 4 캐시가 매 턴 걸리지 않아요. 켜면 그 글을 내 말 바로 앞으로 옮겨 캐시가 이어지게 해요. 프리셋이 내 말 뒤에 둔 지시가 앞으로 가서 응답 형식이 흐트러질 수 있어요. 이 경우가 생기면 ⚡ 캐시 상자에 알려 드려요."), needFit(ctx)),
  tagged(switchEl(on, { label: "Gemini 4: 내 말 뒤 바뀌는 글 앞으로", onChange: (v, el) => { setSwitch(el, v); save((st) => { st.inject ??= {}; st.inject.liftPost = v; }); linkCache(ctx, save, el, "liftPost", v); } }), "liftPost"));
}

// 12-15 자동 맞춤(사용자 결정: 외부 모델 없이·옛 글과 새 글 함께 허용·기본 켬)
export function autoFitRow(idx, save, ctx) {
  const on = autoFitDefault(idx.settings?.inject);
  return h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "자동 맞춤"),
    h("small", null, "프리셋·모듈·로어북 글이 바뀌어도 앞부분은 지난번 그대로 두고, 바뀐 글만 내 말 바로 앞에 모아 보내요(‘앞의 것을 대신함’·‘이제 적용 안 됨’ 표시). 다른 캐시 맞춤이 못 잡는 깨짐까지 줄여요. 모델은 예전 글과 새 글을 함께 보게 돼요. 바뀐 글이 많이 쌓이거나, 지난 대화를 고치거나, 캐시가 식으면 한 번 새로 시작해요. 외부 모델은 쓰지 않아요.")),
  tagged(switchEl(on, { label: "자동 맞춤", onChange: (v, el) => { setSwitch(el, v); save((st) => { st.inject ??= {}; st.inject.autoFit = v; }); linkCache(ctx, save, el, "autoFit", v); } }), "autoFit"));
}

// 12-18 캐시 유지(사용자 요청, 기본 꺼짐): 정한 분마다 직전 요청을 출력 짧게 다시 보내 Gemini 캐시가 식지 않게 한다. 핑마다 입력 요금이 든다
export function keepAliveRow(idx, save, ctx) {
  const cfg = keepAliveCfg(idx.settings?.inject?.keepAlive);
  const ka = () => ctx?.memory?.injector?.gemTail?.keepAlive;
  const stat = h("small", { "data-ka-status": "" }, keepAliveLine(ka()?.status?.() ?? cfg));
  const put = (patch) => { Object.assign(cfg, patch); save((st) => { st.inject ??= {}; st.inject.keepAlive = { on: cfg.on, every: cfg.every, idle: cfg.idle }; }); setTimeout(() => { stat.textContent = keepAliveLine(ka()?.status?.() ?? cfg); }, 300); };
  const num = (label, k, min, max) => h("label", { class: "rb-mem-field" }, h("span", null, label), h("input", { class: "rb-input", type: "number", min, max, step: 1, value: String(cfg[k]), "aria-label": label, "data-ka": k,
    onChange: (e) => { const v = Math.round(Number(e.target.value)); const c = keepAliveCfg({ ...cfg, [k]: Number.isFinite(v) ? v : cfg[k] }); e.target.value = String(c[k]); put({ [k]: c[k] }); } }));
  const fields = h("div", { style: "display:flex;gap:10px;flex-wrap:wrap", hidden: !cfg.on }, num("몇 분마다", "every", 1, 55), num("쉬면 멈출 때(분)", "idle", 5, 240));
  return h("div", { class: "rb-srow", id: "rb-mem-keepalive", style: "flex-direction:column;align-items:stretch;gap:8px" },
    h("div", { style: "display:flex;align-items:center;gap:10px" }, h("span", { class: "t", style: "flex:1" }, h("span", null, "캐시 유지 (Gemini)"),
      h("small", null, "Gemini 캐시는 몇 분만 쉬어도 식어요. 켜면 메시지가 없는 동안 정한 분마다 직전 요청을 출력 10토큰 정도로 다시 보내 캐시를 데워 둬요. 핑마다 캐시된 입력 요금(정가의 약 5%)과 마지막 2천여 토큰 정가가 들고, 요청 횟수 한도에도 들어가요. 정한 시간만큼 쉬거나 다른 채팅으로 옮기면 멈추고, 첫 핑에서 캐시가 안 맞으면 바로 멈춰요. 생성 중지 버튼으로도 멈춰요.")),
      switchEl(cfg.on, { label: "캐시 유지", onChange: (v, el) => { setSwitch(el, v); fields.hidden = !v; put({ on: v }); } })),
    fields, stat);
}

// 12-18 사용자 요청: 옛 대화를 잘라 내는 한도(대화 기록 한도, inject.trimLimit)를 캐시 상자에서도 고르게. 장기 기억 옵션 맨 아래 칸과 같은 값
export function trimLimitRow(idx, save) {
  const inj = idx.settings?.inject ?? {}, v0 = Math.max(8000, Number(inj.trimLimit) || 120000);
  const inp = h("input", { class: "rb-input", type: "number", min: 8000, max: 2000000, step: 1000, value: String(v0), "aria-label": "대화 기록 한도(토큰)", "data-trimlimit": "", style: "width:120px",
    onChange: (e) => { const n = Math.min(2000000, Math.max(8000, Math.round(Number(e.target.value) || 120000))); e.target.value = String(n); save((st) => { st.inject ??= {}; st.inject.trimLimit = n; }); } });
  return h("div", { class: "rb-srow", id: "rb-cache-trimlimit" }, h("span", { class: "t" }, h("span", null, "옛 대화 자르는 한도"),
    h("small", null, "대화 기록이 이 토큰을 넘으면 장기 기억이 정리한 옛 대화를 잘라 최근 20%만 보내요(기본 12만). 낮추면 요청이 작아지는 대신 자르는 턴이 잦아지고, 높이면 드물게 자르는 대신 요청이 커져요. 리스 최대 컨텍스트가 이보다 작으면 리스에 맞춰 더 일찍 잘라요.")), inp);
}

// 12-16 사용자 결정: 캐싱 토글 하나로 — 최대 효율은 '다 켬'이니 '캐싱 켜기' 하나만 누르면 캐시 맞춤·자동 맞춤·이어붙이기·학습식 유동 지침·
//   내 말 뒤 바뀌는 글 앞으로·옛 대화 자르기를 모두 켠다. 끄면 글 자리 바꾸기(맞춤 계열)만 끄고 옛 대화 자르기는 그대로 둔다(토큰 절약 기능이라).
//   하나씩 정하는 스위치는 '하나씩 정하기'에 접어 둔다(시험·문제 확인용).
export const cacheAllOn = (inj, fitOn) => fitOn !== false && autoFitDefault(inj) && liftPostDefault(inj) && inj?.trimOld !== false;
export function cacheAllRow(idx, save, ctx, { details = [] } = {}) {
  const V = () => ctx?.memory?.cacheView;
  const on = cacheAllOn(idx.settings?.inject, V()?.fitOn?.());
  const more = details.filter(Boolean);
  const sw = switchEl(on, { label: "캐싱 켜기", onChange: (v, el) => {
    setSwitch(el, v);
    save((st) => { st.inject ??= {}; for (const k of ["autoFit", "appendCache", "fixedFront", "liftPost"]) st.inject[k] = v; if (v) st.inject.trimOld = true; });
    V()?.setFit?.(v)?.catch?.(() => {});
    for (const k of ["fit", "autoFit", "append", "fixedFront", "liftPost"]) showSwitch(el, k, v);
    el.getRootNode?.().querySelectorAll?.("[data-needfit]").forEach((x) => { x.hidden = v; });
    ctx?.toast?.(v ? "캐싱을 모두 켰어요. 다음 요청부터 적용돼요." : "캐시 맞춤을 껐어요(옛 대화 자르기는 그대로예요).");
  } });
  sw.setAttribute?.("data-ckey", "all");
  const row = h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, "캐싱 켜기"),
    h("small", null, "켜면 캐시가 가장 잘 이어지는 설정을 한 번에 모두 켜요: 캐시 맞춤·자동 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로·옛 대화 자르기. 모델이 예전 글과 새 글을 함께 보게 되어 응답이 조금 달라질 수 있어요. 끄면 글 자리를 바꾸지 않고 재기만 해요.")), sw);
  if (!more.length) return row;
  return h("div", { style: "display:contents" }, row, h("details", { class: "rb-cache-more" }, h("summary", { class: "rb-muted", style: "font-size:12.5px;padding:4px 2px;cursor:pointer" }, "하나씩 정하기 (문제 확인용)"), ...more));
}


async function openGuides(ctx, idx, save) {
  const { GUIDES } = await import("../../../data/guidelib.js");
  const g = idx.settings?.guides ?? {}, off = new Set(g.off ?? []);
  let custom = (g.custom ?? []).map((x) => ({ ...x })), q = "";
  const list = h("div", { class: "rb-gd-list" });
  const paint = () => {
    const hit = (x) => !q || [x.line, x.topic, x.src].some((s) => String(s ?? "").includes(q));
    const row = (x, mine) => h("label", { class: ["rb-gd-row", off.has(x.id) && "off"] },
      h("input", { type: "checkbox", checked: !off.has(x.id) || null, "aria-label": `${x.topic} 켜기`, onChange: (e) => { e.target.checked ? off.delete(x.id) : off.add(x.id); paint(); } }),
      h("span", null, h("small", { class: "rb-muted" }, `${AREA[x.area] ?? x.area} · ${x.topic}${x.src ? ` · ${x.src}` : ""}`), h("span", null, x.line)),
      mine ? h("span", { class: "rb-er-acts" },
        h("button", { type: "button", class: "rb-bzb", title: "고치기", "aria-label": "조각 고치기", onClick: (e) => { e.preventDefault(); edit(x); } }, "✎"),
        h("button", { type: "button", class: "rb-bzb", title: "지우기", "aria-label": "조각 지우기", onClick: (e) => { e.preventDefault(); custom = custom.filter((y) => y.id !== x.id); off.delete(x.id); paint(); } }, "✕")) : null);
    const mine = custom.filter(hit), lib = GUIDES.filter(hit);
    replace(list, h("b", null, `직접 쓴 조각 ${custom.length}`), ...(mine.length ? mine.map((x) => row(x, true)) : [h("p", { class: "rb-muted" }, "아직 없어요.")]),
      h("b", null, `기본 조각 ${GUIDES.length - [...off].filter((id) => GUIDES.some((x) => x.id === id)).length}/${GUIDES.length} 켜짐`), ...lib.slice(0, 200).map((x) => row(x, false)));
  };
  const edit = async (x) => {
    const v = await editForm(ctx.win, x ? "조각 고치기" : "조각 추가", CF, x ?? {}); if (!v) return;
    if (!okKeys(v.keys)) { ctx.toast?.("‘글에 이 말이 나오면’ 칸을 다시 확인해 주세요(괄호 짝 등).", { error: true }); return; }
    if (x) Object.assign(x, v); else custom.push({ id: `u-${Date.now().toString(36)}`, ...v });
    paint();
  };
  paint();
  const ok = await modal(ctx.win, (done) => h("div", { class: "rb-dialog", id: "rb-guides", role: "dialog", "aria-modal": "true", "aria-label": "묘사 지침", style: "width:min(640px,96vw);max-height:88vh;display:flex;flex-direction:column;gap:8px" },
    h("h3", null, "묘사 지침 조각"), note("info", "체크를 끄면 그 조각은 넣지 않아요. 직접 쓴 조각은 기본 조각보다 먼저 골라요."),
    h("div", { class: "rb-mem-edrow", style: "gap:6px" }, h("input", { class: "rb-input", placeholder: "찾기(예: 술, 애도)", "aria-label": "조각 찾기", style: "flex:1", onInput: (e) => { q = e.target.value.trim(); paint(); } }), btn("+ 조각", { size: "sm", onClick: () => edit(null) })),
    h("div", { style: "overflow:auto;flex:1" }, list),
    h("div", { class: "rb-dialog-actions" }, btn("취소", { onClick: () => done(false) }), btn("저장", { kind: "primary", id: "rb-guides-save", onClick: () => done(true) }))));
  if (ok) await save((st) => { st.guides = { ...(st.guides ?? {}), off: [...off], custom }; });
}

export const GUIDES_CSS = `.rb-gd-list{display:flex;flex-direction:column;gap:6px}.rb-gd-list>b{margin-top:6px;font-size:12.5px}
.rb-gd-row{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border-radius:12px;background:var(--rb-surf2);font-size:12.5px;cursor:pointer}.rb-gd-row>span:nth-child(2){display:flex;flex-direction:column;gap:2px;flex:1}
.rb-gd-row.off{opacity:.55}`;
