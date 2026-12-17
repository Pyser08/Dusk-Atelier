/** @jsxRuntime automatic */
import { Popover as P, Tooltip as T } from "radix-ui";
import { CircleHelp } from "lucide-react";
import { usePortal } from "../portal.js";
const pop = "dk-pop z-50 max-w-[min(300px,90vw)] rounded-md border border-line bg-surface px-3 py-2 text-sm text-text shadow-pop";
// 마우스 올리면 뜨는 짧은 이름표
export function Tooltip({ label, children }) {
  const container = usePortal();
  return (
    <T.Provider delayDuration={300} skipDelayDuration={400}><T.Root><T.Trigger asChild>{children}</T.Trigger>
      <T.Portal container={container}><T.Content sideOffset={6} collisionPadding={8} className={pop}>{label}</T.Content></T.Portal>
    </T.Root></T.Provider>
  );
}
// (?) 눌러 펼치는 긴 설명 — 폰에서도 눌러서 열림
export function Help({ children, label = "설명 보기" }) {
  const container = usePortal();
  return (
    <P.Root><P.Trigger data-slot="help" className="relative inline-grid size-6 place-items-center rounded-full text-faint outline-none hover:text-sub focus-visible:ring-[3px] focus-visible:ring-accent/40 before:absolute before:-inset-2.5 before:content-['']" aria-label={label}><CircleHelp className="size-4" /></P.Trigger>
      <P.Portal container={container}><P.Content side="top" sideOffset={6} collisionPadding={8} className={pop}>{children}</P.Content></P.Portal>
    </P.Root>
  );
}
