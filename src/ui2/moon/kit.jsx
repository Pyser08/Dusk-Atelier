/** @jsxRuntime automatic */
// '달' 화면들이 같이 쓰는 조각(12-23): 묶음 제목, 누르면 열리는 줄, 달 그림, 밤하늘 카드
import { ChevronRight } from "lucide-react";
import { cn } from "../../../ui-kit/index.js";
import { moonOf } from "../../ui/moon/phase.js";
import { useEffect } from "react";

export const Moon = ({ v = 0.75, size = 56, className, style }) => <span aria-hidden="true" className={cn("dk-moon", className)} style={{ width: size, height: size, ...style }}><img src={moonOf(v)} alt="" draggable="false" /></span>;
// 창이 열리는 것은 옅은 꺾쇠로 알려 준다
export const Go = ({ className }) => <ChevronRight aria-hidden="true" className={cn("dk-go size-4 shrink-0 text-faint", className)} />;
export function Sec({ title, count, more, onMore, moreId, right, children, className, ...p }) {
  return (
    <section className={cn("flex flex-col", className)} aria-label={title} {...p}>
      {title ? <header className="mb-1.5 flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-[21px] font-semibold tracking-[-0.03em]">{title}{count != null ? <span className="ml-2 text-[17px] font-normal text-sub tabular-nums">{count}</span> : null}</h2>
        {right ?? (more ? <button type="button" id={moreId} onClick={onMore} className="dk-press -mr-2 flex min-h-11 items-center gap-0.5 rounded-full px-2 text-sm font-medium text-accent">{more}<ChevronRight className="size-4" /></button> : null)}
      </header> : null}
      {children}
    </section>);
}
export function Row({ icon, title, sub, right, onClick, id, badge, children, className, ...p }) {
  const T = onClick ? "button" : "div";
  return (
    <T type={onClick ? "button" : undefined} id={id} onClick={onClick} className={cn("dk-mrow group flex min-h-16 w-full items-center gap-4 border-t border-line py-3 text-left first:border-t-0", className)} {...p}>
      {icon ? <span className="grid size-6 shrink-0 place-items-center text-accent transition-transform duration-300 [transition-timing-function:var(--pop)] group-active:scale-90 [&_svg]:size-[22px]">{icon}</span> : null}
      <span className="min-w-0 flex-1"><b className="block text-base font-medium">{title}</b>{sub ? <span className="block text-sm text-sub">{sub}</span> : null}{children}</span>
      {badge ? <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-sm font-medium text-accent">{badge}</span> : null}
      {right}
      {onClick ? <Go /> : null}
    </T>);
}
export function Night({ as: T = "div", className, moon, moonSize = 96, children, ...p }) {
  return <T type={T === "button" ? "button" : undefined} className={cn("dk-night relative isolate overflow-hidden rounded-[26px] text-left text-white", className)} {...p}>{moon != null ? <Moon v={moon} size={moonSize} className="absolute -z-10" style={{ right: 14, top: 14 }} /> : null}{children}</T>;
}
// 머리(밤하늘) 내용을 화면이 정한다
export function useHero(ctx, o, deps) { useEffect(() => { if (o) ctx.hero?.(o); }, deps); }   // eslint-disable-line
