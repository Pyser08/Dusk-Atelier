/** @jsxRuntime automatic */
import { cn } from "../cn.js";
// 작업 중 표시: 빙글이 · 막대 · 자리 표시(뼈대)
export const Spinner = ({ size = 16, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={cn("animate-spin", className)} role="status" aria-label="작업 중">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
    <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
export const Progress = ({ value, label }) => (
  <div className="flex flex-col gap-1" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
    {label ? <div className="flex justify-between text-xs text-sub"><span>{label}</span><span>{value == null ? "" : `${Math.round(value)}%`}</span></div> : null}
    <div className="h-1.5 rounded-full bg-raised overflow-hidden">
      <div className={cn("h-full rounded-full bg-accent transition-[width] duration-500 ease-out", value == null && "w-1/3 animate-pulse")} style={value == null ? undefined : { width: `${value}%` }} />
    </div>
  </div>
);
export const Skeleton = ({ className }) => <div className={cn("rounded-md bg-raised animate-pulse", className)} />;
