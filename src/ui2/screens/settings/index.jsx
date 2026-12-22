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

// 12-20 애드온 화면 안에 새 설정 모양을 그대로(사용자 '애드온 설정도 메인 설정처럼 깔끔하게'). ctx.ui2.settingsPanel로 애드온에 넘긴다.
//   groups: 묶음들(예: 장기 기억 ["memory","devices","cache"]), only(d): 칸 고르기(예: 이 애드온이 내놓은 칸만). 돌려주는 함수로 내린다.
export function mountSettingsPanel(ctx, host, { groups, only } = {}) {
  let stop;
  const go = () => { stop?.(); stop = mountKit(host, <SettingsScreen ctx={ctx} actions={actions} groups={groups} only={only} embedded />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode)); };
  const actions = settingsActions(ctx, () => go());
  go();
  return () => stop?.();
}
