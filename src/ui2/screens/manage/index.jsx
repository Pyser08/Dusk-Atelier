/** @jsxRuntime automatic */
// 관리 시안(12-21) 미리보기용 다리: 지금은 tests/e2e/app.entry.js(미리보기)에서만 부른다. 승인 뒤 실제 값·동작에 잇는다.
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { ManageDraft } from "./ManageDraft.jsx";

export function mountManageDraft(ctx, host, view, go) {
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain";
  mountKit(host, <ManageDraft view={view} go={go} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode));
}
