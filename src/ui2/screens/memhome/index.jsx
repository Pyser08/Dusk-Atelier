/** @jsxRuntime automatic */
// 장기 기억 홈 새 UI를 애드온 화면 자리에 붙이는 다리(ctx.ui2.memoryHome). 애드온이 model(데이터·동작)을 만들어 넘긴다.
import { useEffect, useState } from "react";
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { MemHome, MemWiki } from "./MemHome.jsx";
import { settingsActions } from "../../settings/actions.js";

export function mountMemoryHome(ctx, host, model) {
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain";
  return mountKit(host, <MemHome ctx={ctx} model={model} settingsActions={settingsActions(ctx)} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode));
}

// 12-21 위키(세계·상황·시간선·뒤에서·열린 항목)를 새 UI로(ctx.ui2.memoryWiki). 애드온이 기록에서 만든 model(값·동작)을 넘긴다.
// 같은 host로 다시 부르면(저장 뒤 다시 그리기) 새로 띄우지 않고 값만 바꾼다 → 보던 칸·편집 상태·스크롤이 그대로 남는다.
function WikiBridge({ ctx, host, model0 }) {
  const [model, setModel] = useState(model0);
  useEffect(() => { host.__duskWikiSet = setModel; return () => { if (host.__duskWikiSet === setModel) delete host.__duskWikiSet; }; }, [host]);
  return <MemWiki ctx={ctx} model={model} />;
}
export function mountMemoryWiki(ctx, host, model) {
  if (host.__duskWikiSet && host.isConnected) { host.__duskWikiSet(model); return () => {}; }
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain";
  return mountKit(host, <WikiBridge ctx={ctx} host={host} model0={model} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode));
}
