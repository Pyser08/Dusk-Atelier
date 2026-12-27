/** @jsxRuntime automatic */
// 새 홈을 옛 틀(app.js)에 붙이는 다리. 팝업은 옛 창을 그대로 연다.
import { cacheData } from "../../../ui/screens/memory/cachedata.js";
import { settingsActions } from '../../settings/actions.js';
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { Home } from "./Home.jsx";
import { MoonHome } from "../../moon/Home.jsx";
import { quickPanel } from "../../moon/Quick.jsx";
import { isMoon } from "../../../ui/moon/look.js";
import { homeData, setMemoryEverywhere, openWiki, openMem, openAnalyze, hhmm, CACHE_HINT } from "../../../ui/homedata.js";
import { openBugReport } from "../../../ui/screens/bugreport.js";
import { openTour } from "../../../ui/tour.js";
import { CHANGELOG, openChangelog } from "../../../ui/whatsnew.js";
import { TABS, tabHidden, tabMissing } from "../../../ui/tabs.js";
import { quickValues, quickRowDefs, outLenText, setDice } from "../../../ui/quickdata.js";
import { openFab, openOutLen } from "../../../ui/quickset.js";
import { openDiceDetail, LEVEL_LABEL } from "../../../ui/dicedetail.js";
import { loadDiceLevel } from "../../../data/fairplay.js";
import { STATE, ADDON_CHIP, ADDON_SHORT, CUSTOM_NOTE, importAddonFile, confirmRemoveOfficial, confirmRemoveCustom, exportCustomAddon, addonOpenTarget, coreCard, checkAll } from "../../../ui/screens/addonsui.js";
import { openAddonMaker } from "../../../ui/screens/addonmaker.js";
import { rowState, groupByCategory } from "../../../engine/addons.js";
import { cacheConsentCard } from "../../../ui/screens/cacheconsent.js";
import { discoverCard } from "../../../ui/discovercard.js";
import { simpleNotice } from "../../../ui/screens/home.js";
import { keepUnseen, defaultLayout } from "../../../ui/homegrid.js";

let gridSaveT = 0;

const missing = (ctx, t) => !!ctx.addons && tabMissing(t, ctx.prefs.ui);
export function homeAct(ctx) {
  return {
    data: () => homeData(ctx), setAll: (s, v) => setMemoryEverywhere(ctx, s, v), openWiki: (d, n) => openWiki(ctx, d, n), openMem: (j) => openMem(ctx, j), openAnalyze: () => openAnalyze(ctx),
    hhmm, hint: CACHE_HINT, bug: () => openBugReport(ctx), tour: () => openTour(ctx), changelog: () => openChangelog(ctx, CHANGELOG.slice(0, 4), "변경 기록"),
    manageLive: TABS.some((t) => t.section === "manage" && !t.mobileOnly && (!tabHidden(t, ctx.prefs.ui) || missing(ctx, t))),
    // 묶음 카드(12-22): 안 받은 기능이 남아 있으면 '받기'까지 보이는 메뉴 판을, 다 있으면 예전 묶음 화면을 연다
    openSection: (sec) => (ctx.openMenu && TABS.some((t) => t.section === sec && missing(ctx, t)) ? ctx.openMenu(sec) : ctx.go(`${sec}-home`)),
    getMemory: missing(ctx, TABS.find((t) => t.id === "memory")) ? () => ctx.go("memory") : null,
    provider: !!(ctx.provider && ctx.prefs.ui?.experimental),
    // 12-20 사용자 신고(PC 꺼내는 판에 캐시·PDF 없음): 배포된 장기기억 애드온(main)엔 아직 새 홈용 'data home.cache'가 없다(이 브랜치에서 더함).
    //   그 애드온이 없으면 코어가 같은 cacheData로 직접 만든다(장기기억 서비스 'svc memory'만 있으면 됨). 애드온 쪽이 있으면 그쪽이 먼저
    cache: (ctx.ext?.list?.("data", "home.cache") ?? []).map((f) => { try { return f(ctx); } catch { return null; } }).find(Boolean)
      ?? (() => { try { return cacheData(ctx, ctx.ext?.get?.("svc", "memory") ?? ctx.memory); } catch { return null; } })() ?? null,
    addons: ctx.addons ? { coreCard, checkAll, STATE, CHIP: ADDON_CHIP, SHORT: ADDON_SHORT, CUSTOM_NOTE, rowState, groupByCategory, importFile: importAddonFile, confirmRemoveOfficial, confirmRemoveCustom, exportCustom: exportCustomAddon, openTarget: addonOpenTarget, openMaker: openAddonMaker } : null,
    // 안내 카드: 옛 카드를 만들어 글·버튼을 읽는다(한 번에 하나만, 옛 홈과 같은 순서). onChange면 다시 고른다
    notices: async (redraw) => {
      const showSimple = !ctx.prefs.advanced && ctx.prefs.ui?.tourDone && !ctx.prefs.ui?.simpleNoticeDone;
      const top = showSimple ? simpleNotice(ctx, redraw) : await cacheConsentCard(ctx, redraw).catch(() => null);
      const disc = await discoverCard(ctx, { onChange: redraw }).catch(() => null);
      return { top, disc };
    },
    // 위젯 격자(5차): 옛 홈과 같은 저장 칸. done = 새 홈에서 꾸며 저장한 칸 수(그 전에는 옛 홈 배치를 옮겨 읽기만)
    grid: {
      saved: () => ctx.prefs.ui?.homeGrid ?? {}, done: () => ctx.prefs.ui?.home2Grid ?? {},
      // 꾸며서 놓으면: 지금 못 보이는 위젯(옛 홈 위젯 등)의 자리는 남기고 이 칸 수 배치만 바꾼다. 처음 저장하면 home2Grid[칸 수] = true
      save: (cols, list, avail) => {
        const ui = ctx.prefs.ui ?? {};
        const homeGrid = { ...(ui.homeGrid ?? {}), [cols]: keepUnseen(list, ui.homeGrid?.[cols] ?? defaultLayout(cols), avail) };
        const home2Grid = { ...(ui.home2Grid ?? {}), [cols]: true };
        if (ctx.prefs.ui) Object.assign(ctx.prefs.ui, { homeGrid, home2Grid });
        clearTimeout(gridSaveT);
        gridSaveT = setTimeout(() => ctx.prefs.saveUi?.({ homeGrid, home2Grid })?.catch?.((e) => ctx.toast?.(`배치를 저장하지 못했어요: ${e?.message ?? e}`, { error: true })), 300);
      },
    },
    quick: {
      defs: quickRowDefs(ctx), values: () => quickValues(ctx), diceLevel: () => loadDiceLevel(ctx.api).catch(() => "normal"),
      addonRows: () => (ctx.ext?.list?.("data", "home.quick") ?? []).flatMap((f) => { try { return f(ctx) ?? []; } catch { return []; } }),
      outLenText, levelLabel: LEVEL_LABEL, setDice: (v, fairNow) => setDice(ctx, v, fairNow),
      openOutLen: (o) => openOutLen(ctx, o), openFab: (o) => openFab(ctx, o),
      openDice: (st, setOn) => openDiceDetail(ctx, st, { setOn, fail: () => {} }),
    },
    settings: settingsActions(ctx),   // 12-20 5단계: 꺼내는 판 '즐겨찾기'(📌 꽂은 설정)
  };
}
// 빠른 판을 어느 화면에서나(달 디자인 머리 버튼). open=false면 닫는다
export const openQuickPanel = (ctx, open = true, tab) => quickPanel(ctx, () => homeAct(ctx), open, tab);
export function renderHome2(ctx) {
  const host = document.createElement("div");
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow:hidden;position:relative;border-radius:14px";   // 12-20: 스크롤은 새 홈 안에서(꺼내는 판·손잡이가 플러그인 창 안에 머물게)
  ctx.main.replaceChildren(host);
  const act = homeAct(ctx);
  mountKit(host, isMoon(ctx.prefs?.ui?.theme) ? <MoonHome ctx={ctx} act={act} /> : <Home ctx={ctx} act={act} />, { ...kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode), fill: true });   // 꾸미기의 라이트·다크와 포인트 색
  // 12-20: 머리의 기능 찾기 칸은 뺐다(사용자: 메뉴의 찾기와 같은 일). 찾기는 아이콘 줄·아래 탭의 찾기 판(crail.js)
}
