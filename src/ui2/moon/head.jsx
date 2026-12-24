/** @jsxRuntime automatic */
// 화면 안 제목·뒤로를 밤하늘 머리로 올리는 다리(12-23). MoonHead.Provider가 있으면 '달', 없으면 이전 화면 그대로.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef } from "react";
export const MoonHead = createContext(null);
// 화면 하나에 하나. 조각(제목, 뒤로, 버튼)을 놓인 차례대로 겹쳐 머리를 칠한다. 안쪽 조각이 나가면 바깥 조각이 다시 보인다
export function useMoonHead(ctx, on) {
  return useMemo(() => {
    if (!on || !ctx?.hero) return null;
    const parts = []; let t = 0;
    const paint = () => { if (t) return; t = 1; queueMicrotask(() => { t = 0; if (parts.length) ctx.hero(Object.assign({}, ctx.heroBase?.(), ...parts.map((x) => x.p))); }); };
    return { put(slot, p) { slot.p = p; if (!parts.includes(slot)) parts.push(slot); paint(); }, drop(slot) { const i = parts.indexOf(slot); if (i >= 0) { parts.splice(i, 1); paint(); } } };
  }, [on]);   // eslint-disable-line
}
export function useHeadPart(p, deps) {
  const H = useContext(MoonHead), slot = useRef({});
  useLayoutEffect(() => { if (p) H?.put(slot.current, p); }, [H, ...deps]);   // eslint-disable-line
  useEffect(() => { const s = slot.current; return () => H?.drop(s); }, [H]);
  return !!H;
}
// '이 화면 설명'에 모을 글
export const MoonHelpSet = createContext(null);
