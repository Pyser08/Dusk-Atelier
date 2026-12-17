/** @jsxRuntime automatic */
import { Select as S } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../cn.js";
import { usePortal } from "../portal.js";
// options: [{ value, label, hint? }]
export function Select({ value, onValueChange, options, placeholder = "고르세요", className, ...p }) {
  const container = usePortal();
  return (
    <S.Root value={value} onValueChange={onValueChange} {...p}>
      <S.Trigger className={cn("inline-flex h-10 min-w-0 items-center justify-between gap-2 rounded-md border border-line bg-raised px-3 text-sm hover:border-faint data-[placeholder]:text-faint", className)}>
        <span className="truncate"><S.Value placeholder={placeholder} /></span>
        <S.Icon><ChevronDown className="size-4 text-sub" /></S.Icon>
      </S.Trigger>
      <S.Portal container={container}>
        <S.Content position="popper" sideOffset={6} collisionPadding={8}
          className="dk-pop z-50 max-h-[min(320px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-line bg-surface p-1 shadow-pop">
          <S.Viewport>
            {options.map((o) => (
              <S.Item key={o.value} value={o.value} className="relative flex cursor-pointer select-none flex-col rounded-sm py-2 pl-8 pr-3 text-sm outline-none data-[highlighted]:bg-accent-soft data-[highlighted]:text-text">
                <S.ItemIndicator className="absolute left-2 top-2.5"><Check className="size-4 text-accent" /></S.ItemIndicator>
                <S.ItemText>{o.label}</S.ItemText>
                {o.hint ? <span className="text-xs text-faint">{o.hint}</span> : null}
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
