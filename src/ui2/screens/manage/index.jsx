/** @jsxRuntime automatic */
// 홈 › 관리 › 개요를 새 UI로 붙이는 다리(12-21). 값·동작은 sectionhome.js와 같다(개수 읽기·통합 검색·바로가기).
import { useEffect, useState } from "react";
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { ManHub } from "./ManHub.jsx";

function Bridge({ host, d0 }) {
  const [d, setD] = useState(d0);
  useEffect(() => {
    host.__duskHubSet = setD;
    if (host.__duskHubNext) { setD(host.__duskHubNext); delete host.__duskHubNext; }
    return () => { if (host.__duskHubSet === setD) delete host.__duskHubSet; };
  }, [host]);
  return <ManHub d={d} />;
}
export function mountManHub(ctx, host, d) {
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain";
  mountKit(host, <Bridge host={host} d0={d} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode));
  return { update: (next) => { if (host.__duskHubSet) host.__duskHubSet(next); else host.__duskHubNext = next; } };
}
