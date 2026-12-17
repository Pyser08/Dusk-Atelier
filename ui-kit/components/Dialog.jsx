/** @jsxRuntime automatic */
import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "../cn.js";
import { usePortal } from "../portal.js";
// 팝업 창: 포커스 가두기·Esc 닫기·바깥 누르면 닫기. 폰에서는 아래에서 올라오는 시트.
export function Dialog({ open, onOpenChange, title, desc, children, footer, trigger, className }) {
  const container = usePortal();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <D.Trigger asChild>{trigger}</D.Trigger> : null}
      <D.Portal container={container}>
        <D.Overlay className="dk-fade fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]" />
        <D.Content className={cn("dk-sheet fixed z-50 flex max-h-[85vh] flex-col bg-surface shadow-pop outline-none",
          "inset-x-0 bottom-0 rounded-t-xl border-t border-line sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[min(480px,92vw)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border", className)}>
          <div className="flex items-start gap-3 px-5 pt-5 pb-3">
            <div className="min-w-0 flex-1">
              <D.Title className="text-lg font-semibold">{title}</D.Title>
              {desc ? <D.Description className="mt-0.5 text-sm text-sub">{desc}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
            </div>
            <D.Close className="grid size-8 place-items-center rounded-md text-sub hover:bg-raised hover:text-text" aria-label="닫기"><X className="size-4" /></D.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
          {footer ? <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div> : null}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
export const DialogClose = D.Close;
