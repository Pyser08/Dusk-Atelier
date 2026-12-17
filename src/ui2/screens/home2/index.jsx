/** @jsxRuntime automatic */
// 새 홈을 옛 틀(app.js)에 붙이는 다리. 팝업은 옛 창을 그대로 연다.
import { mountKit } from "../../../../ui-kit/index.js";
import { Home } from "./Home.jsx";
import { homeData, setMemoryEverywhere, openWiki, openMemHome, hhmm, CACHE_HINT } from "../../../ui/homedata.js";
import { openBugReport } from "../../../ui/screens/bugreport.js";
import { openTour } from "../../../ui/tour.js";
import { CHANGELOG, openChangelog } from "../../../ui/whatsnew.js";
import { TABS, tabHidden } from "../../../ui/tabs.js";

export function renderHome2(ctx) {
  const host = document.createElement("div");
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain;border-radius:14px";
  ctx.main.replaceChildren(host);
  const act = {
    data: () => homeData(ctx), setAll: (s, v) => setMemoryEverywhere(ctx, s, v), openWiki: (d, n) => openWiki(ctx, d, n), openMemHome: () => openMemHome(ctx),
    hhmm, hint: CACHE_HINT, bug: () => openBugReport(ctx), tour: () => openTour(ctx), changelog: () => openChangelog(ctx, CHANGELOG.slice(0, 4), "변경 기록"),
    manageLive: TABS.some((t) => t.section === "manage" && !t.mobileOnly && !tabHidden(t, ctx.prefs.ui)),
    provider: !!(ctx.provider && ctx.prefs.ui?.experimental),
  };
  mountKit(host, <Home ctx={ctx} act={act} />, { theme: "dark" });
}
