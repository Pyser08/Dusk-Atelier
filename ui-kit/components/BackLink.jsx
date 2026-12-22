/** @jsxRuntime automatic */
import { ChevronLeft } from "lucide-react";
import { cn } from "../cn.js";

// 뒤로 가기(2.5.7): 화면마다 '←'·'‹'·글씨색이 제각각이던 것을 하나로. 늘 왼쪽 위에 '‹ 돌아갈 화면 이름', 강조색, 누르는 높이 44px.
export function BackLink({ label = "뒤로", onClick, className, ...p }) {
  return (
    <button type="button" data-slot="back" onClick={onClick} aria-label={`${label}(으)로 돌아가기`} {...p}
      className={cn("dk-press group -ml-1 flex min-h-11 w-fit items-center gap-0.5 rounded-lg pr-3 pl-1 text-[15px] font-medium text-accent outline-none focus-visible:ring-[3px] focus-visible:ring-accent/40", className)}>
      <ChevronLeft className="size-5 shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5" aria-hidden="true" />{label}
    </button>);
}
