/** @jsxRuntime automatic */
// 새 홈을 옛 틀(app.js)에 붙이는 다리. 팝업은 옛 창을 그대로 연다.
import { cacheData } from "../../../ui/screens/memory/cachedata.js";
import { settingsActions } from '../../settings/actions.js';
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { Home } from "./Home.jsx";
import { homeData, setMemoryEverywhere, openWiki, openMem, openAnalyze, hhmm, CACHE_HINT } from "../../../ui/homedata.js";
import { openBugReport } from "../../../ui/screens/bugreport.js";
import { openTour } from "../../../ui/tour.js";
import { CHANGELOG, openChangelog } from "../../../ui/whatsnew.js";
import { TABS, tabHidden, tabMissing } from "../../../ui/tabs.js";
import { openTab } from "../../../ui/opentab.js";
import { quickValues, quickRowDefs, outLenText, setDice } from "../../../ui/quickdata.js";
import { openFab, openOutLen } from "../../../ui/quickset.js";
import { openDiceDetail, LEVEL_LABEL } from "../../../ui/dicedetail.js";
import { loadDiceLevel } from "../../../data/fairplay.js";
import { STATE, ADDON_CHIP, ADDON_SHORT, CUSTOM_NOTE, importAddonFile, confirmRemoveOfficial, confirmRemoveCustom, exportCustomAddon, addonOpenTarget } from "../../../ui/screens/addonsui.js";
import { openAddonMaker } from "../../../ui/screens/addonmaker.js";
import { rowState, groupByCategory } from "../../../engine/addons.js";
import { cacheConsentCard } from "../../../ui/screens/cacheconsent.js";
import { discoverCard } from "../../../ui/discovercard.js";
import { simpleNotice } from "../../../ui/screens/home.js";
import { keepUnseen, defaultLayout } from "../../../ui/homegrid.js";

let gridSaveT = 0;

const tabOf = (id) => TABS.find((t) => t.id === id), missing = (ctx, id) => tabMissing(tabOf(id), ctx.prefs.ui);
// 홈 '무엇을 해 볼까요?'(12-22): 하고 싶은 일 → 기능. 애드온이 없으면 ctx.go가 받을지 묻고 연다
function goals(ctx) {
  const tab = (id, title, name, t = id, run = () => ctx.go(t)) => (tabHidden(tabOf(t), ctx.prefs.ui) && !(ctx.addons && missing(ctx, t)) ? null : { id, title, name, get: missing(ctx, t), run });
  return [
    tab("memory", "AI가 지난 일을 기억하게 하기", "장기 기억"),
    tab("wiki", "등장인물 정보 보고 고치기", "인물 위키", "memory", () => openTab(ctx, "memory", () => { const m = (ctx.state.mem ??= {}); m.jump = "people"; m.page = "home"; ctx.go("memory"); })),
    tab("relmap", "누가 누구와 친한지 보기", "인물 관계도"),
    { id: "import", title: "받은 봇·모듈 파일 넣기", name: "가져오기", run: () => ctx.legacy.open() },
    tab("characters", "쌓인 봇 정리하기", "캐릭터 관리"),
    tab("aibot", "말로 설명해서 봇 만들기", "AI로 봇 만들기"),
    { id: "cost", title: "AI 비용 아끼기", name: "캐시·비용 설정", run: () => { ctx.state.set2Group = "cache"; ctx.go("settings2"); } },
    { id: "bug", title: "안 되는 것 알리기", name: "버그 신고·건의", run: () => openBugReport(ctx) },
  ].filter(Boolean);
}

export function renderHome2(ctx) {
  const host = document.createElement("div");
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow:hidden;position:relative;border-radius:14px";   // 12-20: 스크롤은 새 홈 안에서(꺼내는 판·손잡이가 플러그인 창 안에 머물게)
  ctx.main.replaceChildren(host);
  const act = {
    data: () => homeData(ctx), setAll: (s, v) => setMemoryEverywhere(ctx, s, v), openWiki: (d, n) => openWiki(ctx, d, n), openMem: (j) => openMem(ctx, j), openAnalyze: () => openAnalyze(ctx),
    hhmm, hint: CACHE_HINT, bug: () => openBugReport(ctx), tour: () => openTour(ctx), changelog: () => openChangelog(ctx, CHANGELOG.slice(0, 4), "변경 기록"),
    goals: goals(ctx), openFind: ctx.openFind,
    getMemory: ctx.addons && missing(ctx, "memory") ? () => ctx.go("memory") : null,
    provider: !!(ctx.provider && ctx.prefs.ui?.experimental),
    // 12-20 사용자 신고(PC 꺼내는 판에 캐시·PDF 없음): 배포된 장기기억 애드온(main)엔 아직 새 홈용 'data home.cache'가 없다(이 브랜치에서 더함).
    //   그 애드온이 없으면 코어가 같은 cacheData로 직접 만든다(장기기억 서비스 'svc memory'만 있으면 됨). 애드온 쪽이 있으면 그쪽이 먼저
    cache: (ctx.ext?.list?.("data", "home.cache") ?? []).map((f) => { try { return f(ctx); } catch { return null; } }).find(Boolean)
      ?? (() => { try { return cacheData(ctx, ctx.ext?.get?.("svc", "memory") ?? ctx.memory); } catch { return null; } })() ?? null,
    addons: ctx.addons ? { STATE, CHIP: ADDON_CHIP, SHORT: ADDON_SHORT, CUSTOM_NOTE, rowState, groupByCategory, importFile: importAddonFile, confirmRemoveOfficial, confirmRemoveCustom, exportCustom: exportCustomAddon, openTarget: addonOpenTarget, openMaker: openAddonMaker } : null,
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
  mountKit(host, <Home ctx={ctx} act={act} />, { ...kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode), fill: true });   // 꾸미기의 라이트·다크와 포인트 색
  // 12-20: 머리의 기능 찾기 칸은 뺐다(사용자: 메뉴의 찾기와 같은 일). 찾기는 아이콘 줄·아래 탭의 찾기 판(crail.js)
}
