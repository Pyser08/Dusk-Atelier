/** @jsxRuntime automatic */
import { Slider as S } from "radix-ui";
import { cn } from "../cn.js";
export function Slider({ value, onValueChange, min = 0, max = 100, step = 1, className, label }) {
  return (
    <S.Root className={cn("relative flex h-6 w-full touch-none select-none items-center", className)} value={[value]} onValueChange={(v) => onValueChange?.(v[0])} min={min} max={max} step={step}>
      <S.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-line"><S.Range className="absolute h-full bg-accent" /></S.Track>
      <S.Thumb aria-label={label} className="block size-5 rounded-full border-2 border-accent bg-surface shadow-card transition-transform duration-200 ease-spring hover:scale-110 active:scale-125" />
    </S.Root>
  );
}
