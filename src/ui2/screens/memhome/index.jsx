/** @jsxRuntime automatic */
// 장기 기억 홈 새 UI를 애드온 화면 자리에 붙이는 다리(ctx.ui2.memoryHome). 애드온이 model(데이터·동작)을 만들어 넘긴다.
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { MemHome } from "./MemHome.jsx";
import { settingsActions } from "../../settings/actions.js";

export function mountMemoryHome(ctx, host, model) {
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain";
  return mountKit(host, <MemHome ctx={ctx} model={model} settingsActions={settingsActions(ctx)} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode));
}
