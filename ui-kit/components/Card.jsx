/** @jsxRuntime automatic */
import { ChevronRight } from "lucide-react";
import { cn } from "../cn.js";

export const Card = ({ className, ...p }) => <section data-slot="card" className={cn("dk-glass relative rounded-lg border border-line shadow-card", className)} {...p} />;
export const CardHeader = ({ title, desc, action, icon }) => (
  <header className="flex items-start gap-3 px-4 pt-4 pb-2">
    {icon ? <span className="grid size-10 shrink-0 place-items-center rounded-md bg-gradient-to-br from-glow-1/25 via-glow-2/20 to-glow-3/25 text-text ring-1 ring-inset ring-white/10 [&_svg]:size-[18px]">{icon}</span> : null}
    <div className="min-w-0 flex-1">
      <h3 className="text-base font-bold tracking-[-0.01em]">{title}</h3>
      {desc ? <p className="text-sm text-sub">{desc}</p> : null}
    </div>
    {action}
  </header>
);
export const CardBody = ({ className, ...p }) => <div className={cn("px-4 pb-4", className)} {...p} />;

// 목록 줄: 아이콘 · 제목 · 한 줄 설명 · 오른쪽(스위치·값·화살표)
export function ListRow({ icon, title, desc, trailing, onClick, className }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag data-slot="list-row" type={onClick ? "button" : undefined} onClick={onClick}
      className={cn("flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left outline-none", onClick && "dk-press hover:bg-raised focus-visible:bg-raised active:scale-[.99]", className)}>
      {icon ? <span className="grid size-9 shrink-0 place-items-center rounded-md bg-raised text-sub ring-1 ring-inset ring-line [&_svg]:size-4">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        {desc ? <span className="block truncate text-xs text-sub">{desc}</span> : null}
      </span>
      {trailing}
      {onClick && !trailing ? <ChevronRight className="size-4 text-faint" /> : null}
    </Tag>
  );
}
export const List = ({ className, ...p }) => <div className={cn("divide-y divide-line", className)} {...p} />;

export const Badge = ({ tone = "neutral", className, ...p }) => (
  <span className={cn("inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium",
    { neutral: "bg-raised text-sub", accent: "bg-accent-soft text-accent", ok: "bg-ok/15 text-ok", warn: "bg-warn/15 text-warn", bad: "bg-bad/15 text-bad" }[tone], className)} {...p} />
);

export const EmptyState = ({ icon, title, desc, action }) => (
  <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
    {icon ? <span className="relative mb-2 grid size-14 place-items-center rounded-full bg-raised text-sub ring-1 ring-line [&_svg]:size-6"><span className="absolute inset-0 -z-10 rounded-full dk-dusk opacity-30 blur-xl" />{icon}</span> : null}
    <p className="text-base font-semibold">{title}</p>
    {desc ? <p className="max-w-xs text-sm text-sub">{desc}</p> : null}
    {action ? <div className="mt-2">{action}</div> : null}
  </div>
);
