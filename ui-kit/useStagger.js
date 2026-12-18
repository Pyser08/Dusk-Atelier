// 화면이 새로 열리거나(처음) 내용이 바뀌면(deps) 안의 덩어리가 차례로 통 튀어나온다. 덩어리 = [data-enter] 요소.
// 다시 그리기만 한 것(값 하나 바뀜)에는 돌지 않는다 — deps가 바뀔 때만.
import { useLayoutEffect } from "react";
import { stagger } from "./motion.js";
export function useStagger(ref, deps = [], opts = {}) {
  useLayoutEffect(() => { const el = ref.current; if (el) stagger(el.querySelectorAll("[data-enter]"), opts); }, deps);   // eslint-disable-line
}
