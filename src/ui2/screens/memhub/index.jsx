/** @jsxRuntime automatic */
// 홈 › 기억 › 개요를 새 UI로 붙이는 다리(12-21 시안). 값·동작은 sectionhome.js와 같다(개수 읽기·바로가기·지난 대화 분석).
import { useEffect, useState } from "react";
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { MemHub } from "./MemHub.jsx";

function Bridge({ host, d0 }) {
  const [d, setD] = useState(d0);
  useEffect(() => {
    host.__duskHubSet = setD;
    if (host.__duskHubNext) { setD(host.__duskHubNext); delete host.__duskHubNext; }
    return () => { if (host.__duskHubSet === setD) delete host.__duskHubSet; };
  }, [host]);
  return <MemHub d={d} />;
}
// 처음엔 d.m 없이(읽는 중) 띄우고, 개수를 읽으면 update(d)로 채운다
export function mountMemHub(ctx, host, d) {
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain";
  mountKit(host, <Bridge host={host} d0={d} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode));
  // 마운트 효과보다 개수 읽기가 먼저 끝나면 값을 맡겨 두었다가 효과에서 채운다
  return { update: (next) => { if (host.__duskHubSet) host.__duskHubSet(next); else host.__duskHubNext = next; } };
}
