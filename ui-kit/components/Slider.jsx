/** @jsxRuntime automatic */
import { Slider as S } from "radix-ui";
import { cn } from "../cn.js";
// 손잡이 확대는 마우스에서만(hover:) — 폰은 눌렀을 때만. 누르는 면 44px.
export function Slider({ value, onValueChange, min = 0, max = 100, step = 1, className, label }) {
  return (
    <S.Root data-slot="slider" className={cn("relative flex h-11 w-full touch-none select-none items-center", className)} value={[value]} onValueChange={(v) => onValueChange?.(v[0])} min={min} max={max} step={step}>
      <S.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-line"><S.Range className="absolute h-full dk-dusk" /></S.Track>
      <S.Thumb aria-label={label} className="block size-5 rounded-full border-2 border-white bg-glow-2 shadow-glow shadow-card outline-none transition-transform duration-150 ease-out hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-accent/40 active:scale-110" />
    </S.Root>
  );
}
