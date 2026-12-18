/** @jsxRuntime automatic */
import { cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "../cn.js";
import { Spinner } from "./Busy.jsx";

// shadcn/ui new-york-v4 Button을 바탕으로 우리 토큰에 맞춤. 누름 반응은 CSS(dk-press).
// 폰에서는 누를 자리가 최소 40px(sm도) — 겉모양보다 누르는 면이 작지 않게.
const button = cva(
  "dk-press inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold whitespace-nowrap select-none outline-none disabled:pointer-events-none disabled:opacity-45 focus-visible:ring-[3px] focus-visible:ring-accent/40 aria-invalid:border-bad [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary: "dk-sheen bg-accent text-accent-ink font-semibold hover:brightness-110 hover:shadow-[0_6px_20px_-6px_var(--d-accent)]",
        secondary: "border border-line bg-raised text-text backdrop-blur-md hover:border-faint/40 hover:bg-solid",
        ghost: "text-sub hover:bg-raised hover:text-text",
        danger: "border border-bad/30 bg-bad/12 text-bad hover:bg-bad/20",
        link: "text-accent underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3.5 has-[>svg]:px-3 max-sm:h-10",
        md: "h-10 px-5 has-[>svg]:px-4",
        lg: "h-12 px-6 text-base",
        icon: "size-9 max-sm:size-10",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export function Button({ variant, size, busy, asChild, className, children, ...p }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp data-slot="button" type={asChild ? undefined : "button"} className={cn(button({ variant, size }), className)}
      disabled={asChild ? undefined : busy || p.disabled} aria-busy={busy || undefined} {...p}>
      {busy && !asChild ? <Spinner size={14} /> : null}
      {children}
    </Comp>
  );
}
