/** @jsxRuntime automatic */
// 옛 장기 기억 창은 장기기억 애드온이 내주는 것(ext svc "memoryui")을 빌려 연다. 코어 파일에 기억 화면을 묶지 않는다(묶으면 380KB 커짐).
// 새 설정 화면을 옛 틀(app.js)에 붙이는 다리. 칸이 여는 창·목록은 settings/actions.js(홈 즐겨찾기 판과 같음).
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { SettingsScreen } from "./SettingsScreen.jsx";
import { settingsActions } from "../../settings/actions.js";

export function renderSettings2(ctx) {
  const host = document.createElement("div");
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain;border-radius:14px";
  ctx.main.replaceChildren(host);
  let stop;
  const go = () => { stop?.(); stop = mountKit(host, <SettingsScreen ctx={ctx} actions={actions} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode)); };
  const actions = settingsActions(ctx, () => go());
  go();
}
