/** @jsxRuntime automatic */
import { Minus, Plus } from "lucide-react";
import { cn } from "../cn.js";
const box = "w-full rounded-md border border-line bg-raised px-3 text-sm placeholder:text-faint hover:border-faint focus:border-accent outline-none transition-colors";
export const TextField = ({ className, ...p }) => <input className={cn(box, "h-10", className)} {...p} />;
export const TextArea = ({ className, rows = 4, ...p }) => <textarea rows={rows} className={cn(box, "py-2 resize-y min-h-20", className)} {...p} />;

// 숫자 칸: 직접 입력 + −/+ 버튼, 범위 밖이면 고쳐 넣는다
export function NumberField({ value, onChange, min = -Infinity, max = Infinity, step = 1, unit, className, ...p }) {
  const set = (v) => onChange?.(Math.min(max, Math.max(min, Number.isFinite(v) ? v : min)));
  const btn = "grid size-10 place-items-center text-sub hover:text-text hover:bg-surface disabled:opacity-40";
  return (
    <div className={cn("inline-flex h-10 items-stretch overflow-hidden rounded-md border border-line bg-raised focus-within:border-accent", className)}>
      <button type="button" className={btn} aria-label="줄이기" disabled={value <= min} onClick={() => set(value - step)}><Minus className="size-4" /></button>
      <input inputMode="decimal" className="w-16 bg-transparent text-center text-sm tabular-nums outline-none" value={value}
        onChange={(e) => onChange?.(e.target.value === "" ? "" : Number(e.target.value))} onBlur={() => set(Number(value))} {...p} />
      {unit ? <span className="self-center pr-1 text-xs text-faint">{unit}</span> : null}
      <button type="button" className={btn} aria-label="늘리기" disabled={value >= max} onClick={() => set(value + step)}><Plus className="size-4" /></button>
    </div>
  );
}
