// 플러그인 꾸미기 (12-20 새 홈에 맞춤): 색은 라이트·다크 두 판 + 포인트 색 하나. 글자 크기는 그대로.
// 누르는 즉시 적용·자동 저장. PC는 왼쪽에 고르는 곳, 오른쪽에 미리보기(고정). 폰은 미리보기가 위.
// 예전 꾸미기(테마 묶음·그라데이션·글래스 테마·모양·글꼴·내 테마)는 화면에서 뺐다. 저장값은 theme.legacy에 그대로 남는다(theme.js simpleTheme).
// 고급(고급 모드): 메뉴 위치 · 줄 간격 · 확대율 · 고대비 · 움직임 줄이기 · 테마 스튜디오(애드온).
import { h, replace } from '../dom.js';
import { advFold, btn, confirmDialog, optionCards, pageHead, segmented, toggleRow } from '../kit.js';
import { DENSITIES, LAYOUTS, POINT_DEFAULT, ZOOM_MIN, ZOOM_MAX, simpleTheme } from '../theme.js';
import { isMoon } from '../moon/look.js';
import { lookCards, pickPatch, previewVars, shownTheme } from '../moon/pick.js';
import { simpleParts, sizeOf, SIZE_CHOICES } from '../lookparts.js';

export { SIZE_CHOICES };
var pic = (...kids) => h("div", { class: "pic" }, ...kids);
var LAYOUT_TEXT = { left: "왼쪽에 메뉴가 늘 보여요. 자주 오갈 때 편해요.", top: "위쪽에 알약 메뉴가 늘 보여요. 화면이 넓게 쓰여요." };
var layoutPic = (id) => id === "left" ? pic(h("i", { style: "width:24%" }), h("i", { style: "flex:1;background:var(--rb-hover)" })) : h("div", { class: "pic", style: "flex-direction:column" }, h("i", { style: "height:24%" }), h("i", { style: "flex:1;background:var(--rb-hover)" }));

export function renderSettings(ctx) {
  const { prefs } = ctx;
  let theme = simpleTheme(prefs.ui.theme);
  let saveTimer = null;
  let prevMode = null; // null = 지금 밝기 그대로
  const saved = h("span", { class: "rb-muted", "aria-live": "polite", style: "font-size:12.5px;min-height:18px" });
  const persist = () => {
    clearTimeout(saveTimer);
    saved.textContent = "저장하는 중…";
    saveTimer = setTimeout(async () => {
      try {
        await prefs.saveUi({ theme });
        saved.textContent = "저장했어요";
      } catch (e) {
        saved.textContent = `저장하지 못했어요: ${e?.message ?? e}`;
      }
    }, 300);
  };
  const update = (patch) => {
    theme = simpleTheme({ ...theme, ...pickPatch(patch) });
    prefs.ui.theme = theme;
    ctx.applyTheme();
    paint();
    persist();
  };
  const parts = simpleParts({ get: () => shownTheme(theme), set: update, risuMode: () => (ctx.state.risuScheme === "light" ? "light" : "dark") });

  // ── 미리보기 (라이트/다크로 바꿔 볼 수 있음) ──
  const bubbles = [h("div", { class: "rb-bub o" }, "오늘 회의 자료는 준비됐어요."), h("div", { class: "rb-bub m" }, "고마워요, 바로 확인할게요.")];
  const sample = h("div", { class: "rb-prev-sample" }, h("span", { class: "rb-prev-btn" }, "버튼"), h("span", { class: "rb-prev-chip" }, "칩"), h("span", { class: "rb-prev-sw", "aria-hidden": "true" }));
  const prevSeg = segmented([["now", "지금"], ["light", "라이트"], ["dark", "다크"]], "now", (v) => { prevMode = v === "now" ? null : v; paintPreview(); }, "미리보기 밝기");
  const prev = h("div", { class: "rb-card bordered rb-look-prev", "aria-label": "미리보기" }, h("span", { class: "cap" }, "미리보기"), ...bubbles, sample, prevSeg);
  const paintPreview = () => {
    const m = prevMode ?? ctx.state.mode;
    const r = previewVars(theme, m);
    for (const [k, v] of Object.entries(r.vars)) prev.style.setProperty(k, v);
    prev.style.colorScheme = r.scheme;
    prev.classList.add("is-scoped");
  };

  // ── 고급 ──
  const layoutCards = optionCards(LAYOUTS.map(([value, label]) => ({ value, label, text: LAYOUT_TEXT[value], pic: layoutPic(value) })), theme.layout, (v) => update({ layout: v }), "메뉴 위치");
  const densitySeg = segmented(DENSITIES, theme.density, (v) => update({ density: v }), "줄 간격");
  const zoomLabel = h("b", { style: "min-width:48px;text-align:right;font-variant-numeric:tabular-nums" }, `${theme.zoom}%`);
  const zoomRange = h("input", { type: "range", min: String(ZOOM_MIN), max: String(ZOOM_MAX), step: "5", value: String(theme.zoom), "aria-label": "확대율 (퍼센트)", style: "flex:1;min-width:120px;accent-color:var(--rb-acc)" });
  zoomRange.addEventListener("input", () => update({ zoom: Number(zoomRange.value), size: sizeOf(Number(zoomRange.value)) }));
  const hcRow = toggleRow("고대비", "글자와 바탕의 대비를 크게, 테두리를 굵게 해요.", theme.contrast === "high", (on) => update({ contrast: on ? "high" : "normal" }));
  const motionRow = toggleRow("움직임 줄이기", "화면 전환과 반짝임을 줄여요.", theme.motion === "reduce", (on) => update({ motion: on ? "reduce" : "normal" }));
  const field = parts.field;

  function paint() {
    parts.paint();
    zoomLabel.textContent = `${theme.zoom}%`;
    if (Number(zoomRange.value) !== theme.zoom) zoomRange.value = String(theme.zoom);
    paintPreview();
  }

  const fromSettings = ctx.state.tab === "settings";
  const card = (id, title, sub, ...kids) => h("section", { class: "rb-card bordered rb-lcard", id }, h("span", { class: "h" }, title), sub ? h("small", { class: "rb-muted" }, sub) : null, ...kids);
  const pick = h(
    "div",
    { class: "rb-mem2-main rb-look-pick" },
    pageHead("플러그인 꾸미기", { sub: "누르면 바로 바뀌고 저장돼요.", back: fromSettings ? { label: "설정으로 돌아가기", onClick: () => ctx.go("settings") } : ctx.prefs.ui?.experimental ? { label: "도구로 돌아가기", onClick: () => ctx.go("tools") } : void 0 }),
    card("rb-look-style", "화면 모양", null, lookCards(() => theme, (v) => { update({ look: v === "classic" ? "classic" : "moon" }); clearTimeout(saveTimer); prefs.saveUi({ theme }).catch(() => {}); ctx.refresh?.(); })),
    card("rb-look-light", "밝기", null, parts.modeSeg, parts.modeNote),
    card("rb-look-color", "포인트 색", "주요 버튼·켜진 스위치·고른 것에만 써요. 바탕과 글자는 무채색이에요.", parts.points),
    card("rb-look-size", "글자 크기", null, parts.sizeSeg),
    h("div", { class: "rb-look-reset" }, h("span", { class: "rb-muted" }, "처음 값으로 되돌리기"), btn("되돌리기", { size: "sm", onClick: async () => { if (await confirmDialog(ctx.win, { title: "꾸미기를 처음 값으로 되돌릴까요?", body: `밝기는 RisuAI를 따라가고, 포인트 색은 ${isMoon(theme) ? "파랑" : "노을 산호"}, 글자 크기는 보통이 돼요.`, ok: "되돌리기" })) update({ mode: "auto", point: POINT_DEFAULT, pointSet: false, zoom: 100, size: "m" }); } })),
    ...(ctx.ext?.render("slot", "look.mine", ctx) ?? []),   // 애드온: 내 채팅 테마 만들기
    saved
  );
  const side = h("div", { class: "rb-look-side" }, prev);
  const adv = advFold(
    ctx,
    "look",
    ...ctx.prefs.advanced ? [
      field("메뉴 위치", h("small", null, "PC에서 어디서 다른 화면으로 옮겨 다닐지 골라요."), layoutCards),
      field("줄 간격", h("small", null, "목록과 버튼의 여유를 정해요."), densitySeg),
      field("확대율", h("small", null, "막대를 움직이면 창 전체가 함께 커지고 작아져요."), h("div", { style: "display:flex;align-items:center;gap:10px" }, h("span", { class: "rb-muted", "aria-hidden": "true" }, "작게"), zoomRange, h("span", { class: "rb-muted", "aria-hidden": "true" }, "크게"), zoomLabel)),
      hcRow,
      motionRow,
      ...(ctx.ext?.render("slot", "look.adv", ctx) ?? []),   // 애드온: 테마 스튜디오
      h("p", { class: "rb-adv-note" }, "모듈 이름 색과 폴더 색은 모듈 목록에서 각 모듈의 ⋯ 메뉴로 바꿔요."),
    ] : [true]
  );
  replace(ctx.main, h("div", { class: "rb-scroll rb-mem2", "data-page": "look" }, h("div", { class: "rb-look-grid" }, pick, side, adv ? h("div", { class: "rb-look-adv" }, adv) : null)));
  paint();
}
