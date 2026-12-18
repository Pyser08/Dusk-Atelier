/** @jsxRuntime automatic */
import { Switch as S } from "radix-ui";
import { cn } from "../cn.js";
// shadcn/ui Switch 바탕. 손잡이가 통 튀며 옮겨 가고 늘어났다 붙는다(tokens.css dk-thumb).
// 겉은 24×40이지만 누르는 면은 위아래로 넓혀 폰에서 44px.
export function Switch({ className, ...p }) {
  return (
    <S.Root data-slot="switch" className={cn("peer group relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-transparent bg-line outline-none transition-colors duration-200 ease-out before:absolute before:-inset-y-2.5 before:-inset-x-1 before:content-[''] focus-visible:ring-[3px] focus-visible:ring-accent/40 data-[state=checked]:bg-linear-to-r data-[state=checked]:from-glow-1 data-[state=checked]:via-glow-2 data-[state=checked]:to-glow-3 data-[state=checked]:shadow-glow disabled:cursor-not-allowed disabled:opacity-45", className)} {...p}>
      <S.Thumb data-slot="switch-thumb" className="pointer-events-none block size-5 translate-x-0.5 rounded-full bg-white shadow-card transition-transform duration-300 ease-pop data-[state=checked]:translate-x-[18px]" />
    </S.Root>
  );
}
