/** @jsxRuntime automatic */
import { Tabs as T } from "radix-ui";
import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "../cn.js";
import { spring } from "../motion.js";
// items: [{ value, label }] — 고른 칸 뒤 바탕이 미끄러져 따라간다. 화살표 키로 이동.
export function Tabs({ value, onValueChange, items, children, className }) {
  const id = useId();
  return (
    <T.Root value={value} onValueChange={onValueChange} className={className}>
      <T.List className="flex gap-1 overflow-x-auto rounded-lg bg-raised p-1 [scrollbar-width:none]">
        {items.map((it) => (
          <T.Trigger key={it.value} value={it.value} className="relative h-8 shrink-0 grow rounded-md px-3 text-sm text-sub data-[state=active]:text-text">
            {value === it.value ? <motion.span layoutId={id} transition={spring} className="absolute inset-0 rounded-md bg-surface shadow-card" /> : null}
            <span className="relative">{it.label}</span>
          </T.Trigger>
        ))}
      </T.List>
      {children}
    </T.Root>
  );
}
export const TabPanel = ({ className, ...p }) => <T.Content className={cn("pt-4 outline-none", className)} {...p} />;
