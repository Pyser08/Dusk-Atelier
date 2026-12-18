/** @jsxRuntime automatic */
// 새 홈을 옛 틀(app.js)에 붙이는 다리. 팝업은 옛 창을 그대로 연다.
import { mountKit } from "../../../../ui-kit/index.js";
import { Home } from "./Home.jsx";
import { homeData, setMemoryEverywhere, openWiki, openMemHome, hhmm, CACHE_HINT } from "../../../ui/homedata.js";
import { openBugReport } from "../../../ui/screens/bugreport.js";
import { openTour } from "../../../ui/tour.js";
import { CHANGELOG, openChangelog } from "../../../ui/whatsnew.js";
import { TABS, tabHidden } from "../../../ui/tabs.js";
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

export function renderHome2(ctx) {
  const host = document.createElement("div");
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain;border-radius:14px";
  ctx.main.replaceChildren(host);
  const act = {
    data: () => homeData(ctx), setAll: (s, v) => setMemoryEverywhere(ctx, s, v), openWiki: (d, n) => openWiki(ctx, d, n), openMemHome: () => openMemHome(ctx),
    hhmm, hint: CACHE_HINT, bug: () => openBugReport(ctx), tour: () => openTour(ctx), changelog: () => openChangelog(ctx, CHANGELOG.slice(0, 4), "변경 기록"),
    manageLive: TABS.some((t) => t.section === "manage" && !t.mobileOnly && !tabHidden(t, ctx.prefs.ui)),
    provider: !!(ctx.provider && ctx.prefs.ui?.experimental),
    cache: (ctx.ext?.list?.("data", "home.cache") ?? []).map((f) => { try { return f(ctx); } catch { return null; } }).find(Boolean) ?? null,
    addons: ctx.addons ? { STATE, CHIP: ADDON_CHIP, SHORT: ADDON_SHORT, CUSTOM_NOTE, rowState, groupByCategory, importFile: importAddonFile, confirmRemoveOfficial, confirmRemoveCustom, exportCustom: exportCustomAddon, openTarget: addonOpenTarget, openMaker: openAddonMaker } : null,
    // 안내 카드: 옛 카드를 만들어 글·버튼을 읽는다(한 번에 하나만, 옛 홈과 같은 순서). onChange면 다시 고른다
    notices: async (redraw) => {
      const showSimple = !ctx.prefs.advanced && ctx.prefs.ui?.tourDone && !ctx.prefs.ui?.simpleNoticeDone;
      const top = showSimple ? simpleNotice(ctx, redraw) : await cacheConsentCard(ctx, redraw).catch(() => null);
      const disc = await discoverCard(ctx, { onChange: redraw }).catch(() => null);
      return { top, disc };
    },
    quick: {
      defs: quickRowDefs(ctx), values: () => quickValues(ctx), diceLevel: () => loadDiceLevel(ctx.api).catch(() => "normal"),
      addonRows: () => (ctx.ext?.list?.("data", "home.quick") ?? []).flatMap((f) => { try { return f(ctx) ?? []; } catch { return []; } }),
      outLenText, levelLabel: LEVEL_LABEL, setDice: (v, fairNow) => setDice(ctx, v, fairNow),
      openOutLen: (o) => openOutLen(ctx, o), openFab: (o) => openFab(ctx, o),
      openDice: (st, setOn) => openDiceDetail(ctx, st, { setOn, fail: () => {} }),
    },
  };
  mountKit(host, <Home ctx={ctx} act={act} />, { theme: "dark" });
}
