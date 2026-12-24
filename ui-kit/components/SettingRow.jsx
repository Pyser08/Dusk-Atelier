/** @jsxRuntime automatic */
import { Pin, RotateCcw } from "lucide-react";
import { cn } from "../cn.js";
import { Help, Tooltip } from "./Tip.jsx";
// 설정 한 칸: 제목 한 줄 + 설명 한 줄, 긴 설명은 (?), 바뀐 칸엔 점, '기본값으로'.
// 폰에서는 칸이 제목 아래로 내려간다(stack) — 스위치처럼 작은 칸은 옆에 둔다.
// pin = { on, toggle }(12-20 5단계): 📌 단추. PC는 줄에 올리거나 꽂혀 있을 때만 보이고(글자·아이콘 줄이기), 손가락 화면은 늘 보인다.
export function SettingRow({ title, desc, help, changed, onReset, control, stack, id, error, pin }) {
  return (
    // 줄 너비(@container)로 판단: 화면이 넓어도 줄이 좁으면(옆 목록이 있을 때) 칸이 제목 아래로 내려간다
    <div className="@container group/row" data-setting={id}><div className={cn("flex gap-3 px-4 py-3", stack ? "flex-col @lg:flex-row @lg:items-center" : "items-center")}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {changed ? <span className="size-1.5 shrink-0 rounded-full bg-accent" title="기본값에서 바뀜" aria-label="바뀜" role="img" /> : null}
          <span className="text-sm font-medium">{title}</span>
          {help ? <Help>{help}</Help> : null}
        </div>
        {desc ? <p className="text-xs text-sub">{desc}</p> : null}
        {error ? <p role="alert" className="mt-0.5 text-xs text-bad">{error}</p> : null}
      </div>
      <div className={cn("flex shrink-0 items-center gap-1", stack && "[&>[data-slot]]:max-@lg:flex-1 max-@lg:[&>button:last-child]:w-full max-@lg:[&>input]:w-full")}>
        {pin ? (
          <Tooltip label={pin.on ? "즐겨찾기에서 빼기" : "즐겨찾기에 꽂기"}><button type="button" onClick={pin.toggle} aria-pressed={pin.on} aria-label={pin.on ? `${title} 즐겨찾기에서 빼기` : `${title} 즐겨찾기에 꽂기`} data-pin={pin.on ? "on" : "off"}
            className={cn("dk-press grid size-8 place-items-center rounded-md outline-none transition-opacity hover:bg-raised focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-accent/40 max-sm:size-10",
              pin.on ? "text-accent" : "text-faint opacity-0 group-hover/row:opacity-100 hover:text-sub [@media(hover:none)]:opacity-100")}>
            <Pin className={cn("size-3.5 transition-transform", pin.on ? "-rotate-45 fill-current" : "")} /></button></Tooltip>
        ) : null}
        {changed && onReset ? (
          <Tooltip label="기본값으로"><button type="button" onClick={onReset} aria-label="기본값으로" className="dk-press grid size-8 place-items-center rounded-md text-faint outline-none hover:bg-raised hover:text-sub focus-visible:ring-[3px] focus-visible:ring-accent/40 max-sm:size-10"><RotateCcw className="size-3.5" /></button></Tooltip>
        ) : null}
        {control}
      </div>
    </div></div>
  );
}
export const SettingGroup = ({ title, children }) => (
  <div data-slot="set-group" className="flex flex-col gap-2">
    {title ? <h4 className="flex items-center gap-2 px-1 text-xs font-semibold text-sub"><span aria-hidden="true" className="h-3 w-[3px] rounded-full bg-accent opacity-80" />{title}</h4> : null}
    <div className="dk-glass dk-depth dk-spot divide-y divide-line overflow-hidden rounded-xl border border-line">{children}</div>
  </div>
);
