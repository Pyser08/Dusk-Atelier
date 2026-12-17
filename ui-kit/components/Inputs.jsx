/** @jsxRuntime automatic */
import { Minus, Plus } from "lucide-react";
import { cn } from "../cn.js";
// shadcn/ui Input 바탕: 포커스 고리, aria-invalid(틀림) 빨간 테두리.
const box = "w-full min-w-0 rounded-md border border-line bg-raised px-3 text-sm outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint hover:border-faint focus-visible:border-accent focus-visible:ring-[3px] focus-visible:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-bad aria-invalid:ring-bad/20 max-sm:text-base";
export const TextField = ({ className, ...p }) => <input data-slot="input" className={cn(box, "h-10", className)} {...p} />;
export const TextArea = ({ className, rows = 4, ...p }) => <textarea data-slot="textarea" rows={rows} className={cn(box, "min-h-20 resize-y py-2", className)} {...p} />;
// 틀린 칸 밑에 한 줄: 무엇이 문제고 어떻게 고치는지
export const FieldError = ({ id, children }) => children ? <p id={id} role="alert" className="mt-1 text-xs text-bad">{children}</p> : null;

// 숫자 칸: 직접 입력 + −/+ 버튼, 범위 밖이면 고쳐 넣는다
export function NumberField({ value, onChange, min = -Infinity, max = Infinity, step = 1, unit, className, ...p }) {
  const set = (v) => onChange?.(Math.min(max, Math.max(min, Number.isFinite(v) ? v : min)));
  const btn = "dk-press grid size-10 place-items-center text-sub hover:bg-surface hover:text-text disabled:opacity-40";
  return (
    <div data-slot="number-field" className={cn("inline-flex h-10 items-stretch overflow-hidden rounded-md border border-line bg-raised transition-[border-color,box-shadow] duration-150 focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/25", className)}>
      <button type="button" className={btn} aria-label="줄이기" disabled={value <= min} onClick={() => set(value - step)}><Minus className="size-4" /></button>
      <input inputMode="decimal" className="w-14 bg-transparent text-center text-sm tabular-nums outline-none max-sm:text-base" value={value}
        onChange={(e) => onChange?.(e.target.value === "" ? "" : Number(e.target.value))} onBlur={() => set(Number(value))} {...p} />
      {unit ? <span className="self-center pr-1 text-xs text-faint">{unit}</span> : null}
      <button type="button" className={btn} aria-label="늘리기" disabled={value >= max} onClick={() => set(value + step)}><Plus className="size-4" /></button>
    </div>
  );
}
