/** @jsxRuntime automatic */
import { cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "../cn.js";
import { useEffect, useRef } from "react";
import { hold, isHeld, morphEnd, morphStart, morphWhile } from "../busymorph.js";

// shadcn/ui new-york-v4 Button을 바탕으로 우리 토큰에 맞춤. 누름 반응은 CSS(dk-press).
// 폰에서는 누를 자리가 최소 40px(sm도) — 겉모양보다 누르는 면이 작지 않게.
const button = cva(
  "dk-press inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold whitespace-nowrap select-none outline-none disabled:pointer-events-none disabled:opacity-45 focus-visible:ring-[3px] focus-visible:ring-accent/40 aria-invalid:border-bad [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary: "dk-sheen bg-accent text-accent-ink font-semibold hover:brightness-110 hover:shadow-[0_6px_20px_-6px_var(--d-accent)]",
        tinted: "bg-accent-soft text-accent font-semibold hover:brightness-105",   // 2.5.7: 꽉 찬 버튼(primary)은 한 화면에 하나. 그다음으로 권하는 일은 연한 색
        secondary: "border border-line bg-raised text-text hover:border-faint/40 hover:bg-solid",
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

// 12-20 사용자: 일을 돌리는 단추는 누르면 원으로 바뀌어 돌다가 끝나면 돌아온다(busymorph.js). onClick이 약속을 돌려주거나 busy면.
export function Button({ variant, size, busy, asChild, className, children, onClick, ref, ...p }) {
  const Comp = asChild ? Slot.Root : "button";
  const me = useRef(null);
  const setRef = (el) => { me.current = el; if (typeof ref === "function") ref(el); else if (ref) ref.current = el; };
  useEffect(() => { if (asChild || !me.current) return; if (busy) morphStart(me.current); else morphEnd(me.current, true); }, [busy, asChild]);
  const click = onClick && ((e) => { const el = e.currentTarget; if (!asChild && isHeld(el)) return; const r = onClick(e); if (!asChild) { hold(el, r); morphWhile(el, r); } return r; });
  return (
    <Comp ref={setRef} data-slot="button" type={asChild ? undefined : "button"} className={cn(button({ variant, size }), className)}
      disabled={asChild ? undefined : p.disabled} aria-busy={busy || undefined} onClick={click} {...p}>
      {children}
    </Comp>
  );
}
