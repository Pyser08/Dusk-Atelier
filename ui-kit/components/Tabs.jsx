/** @jsxRuntime automatic */
import { Tabs as T } from "radix-ui";
import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "../cn.js";
import { spring } from "../motion.js";
// shadcn/ui Tabs 바탕. 고른 칸 바탕은 Motion 스프링(자리 옮김은 CSS로 못 해서). 탭은 자주 누르니 짧게.
// items: [{ value, label }] — 고른 칸 뒤 바탕이 미끄러져 따라간다. 화살표 키로 이동.
export function Tabs({ value, onValueChange, items, children, className }) {
  const id = useId();
  return (
    <T.Root value={value} onValueChange={onValueChange} className={className}>
      <T.List className="flex gap-1 overflow-x-auto rounded-full border border-line bg-raised p-1 backdrop-blur-md [scrollbar-width:none]">
        {items.map((it) => (
          <T.Trigger key={it.value} value={it.value} className="relative h-8 shrink-0 grow rounded-full px-4 font-medium text-sm text-sub outline-none transition-colors duration-150 hover:text-text focus-visible:ring-[3px] focus-visible:ring-accent/40 data-[state=active]:text-text max-sm:h-10">
            {value === it.value ? <motion.span layoutId={id} transition={spring} className="absolute inset-0 rounded-full bg-solid shadow-card ring-1 ring-inset ring-line" /> : null}
            <span className="relative">{it.label}</span>
          </T.Trigger>
        ))}
      </T.List>
      {children}
    </T.Root>
  );
}
export const TabPanel = ({ className, ...p }) => <T.Content className={cn("pt-4 outline-none", className)} {...p} />;
