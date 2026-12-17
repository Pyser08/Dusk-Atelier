/** @jsxRuntime automatic */
import { Switch as S } from "radix-ui";
import { cn } from "../cn.js";
export function Switch({ className, ...p }) {
  return (
    <S.Root className={cn("group relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full bg-line transition-colors duration-200 data-[state=checked]:bg-accent disabled:opacity-45", className)} {...p}>
      <S.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow-card transition-transform duration-300 ease-spring data-[state=checked]:translate-x-[18px] group-active:scale-x-110" />
    </S.Root>
  );
}
