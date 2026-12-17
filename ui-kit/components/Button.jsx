/** @jsxRuntime automatic */
import { cva } from "class-variance-authority";
import { motion } from "motion/react";
import { cn } from "../cn.js";
import { press } from "../motion.js";
import { Spinner } from "./Busy.jsx";

const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-medium select-none whitespace-nowrap transition-colors disabled:opacity-45 disabled:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-ink hover:brightness-110 shadow-card",
        secondary: "bg-raised text-text border border-line hover:bg-surface",
        ghost: "text-sub hover:text-text hover:bg-raised",
        danger: "bg-bad/12 text-bad border border-bad/30 hover:bg-bad/20",
      },
      size: { sm: "h-8 px-3 text-sm", md: "h-10 px-4 text-sm", lg: "h-12 px-5 text-base", icon: "size-9 p-0" },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export function Button({ variant, size, busy, className, children, ...p }) {
  return (
    <motion.button type="button" {...press} className={cn(button({ variant, size }), className)} disabled={busy || p.disabled} aria-busy={busy || undefined} {...p}>
      {busy ? <Spinner size={14} /> : null}
      {children}
    </motion.button>
  );
}
