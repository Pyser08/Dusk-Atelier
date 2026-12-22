/** @jsxRuntime automatic */
import { cn } from "../cn.js";
// Magic UI shine-border를 옮김(MIT). 테두리를 따라 빛이 돈다.
// 드물게만: 처음 보는 새 기능, 캐시 적중처럼 '축하' 순간. 늘 보이는 카드엔 쓰지 않는다(Impeccable·Emil 기준).
// 부모에 relative + 둥글기 필요. 움직임 줄이기면 멈춤.
export function Shine({ width = 1, duration = 8, colors = ["var(--d-accent)", "#c08bff", "#6fd6a6"], className }) {
  return (
    <div aria-hidden="true" className={cn("dk-shine pointer-events-none absolute inset-0 size-full rounded-[inherit]", className)}
      style={{ backgroundImage: `radial-gradient(transparent, transparent, ${colors.join(",")}, transparent, transparent)`, backgroundSize: "300% 300%",
        padding: width, mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)", WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
        WebkitMaskComposite: "xor", maskComposite: "exclude", animation: `dk-shine ${duration}s linear infinite` }} />
  );
}
