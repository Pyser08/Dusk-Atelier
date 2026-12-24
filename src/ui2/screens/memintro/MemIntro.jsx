/** @jsxRuntime automatic */
// 기억 창(인물 관계도·갈래 보기·코코아·기억 카드) 머리(12-21): 메인 홈 결로 제목 + 이 채팅 + '이럴 때 열어요' + '처음이라면 이렇게 써요'(원래 tabs.js 도움말 그대로).
//   처음 보는 사람이 화면을 열자마자 무엇을 하는 곳이고 어떻게 쓰는지 알게. 사용법은 접어 둘 수 있고 접은 상태는 설정에 기억한다.
import { useState } from "react";
import { CircleHelp, Brain, Network, Split, SlidersHorizontal, Sparkles, LayoutGrid, ChevronDown, Lightbulb, MessagesSquare, UserRound, BookUser, Flame, Users, Package, Puzzle, CloudDownload, WandSparkles, UserPen, Palette, BookMarked, Merge, LayoutDashboard, MessageSquareText, EyeOff, Gauge, Bot, Wrench } from "lucide-react";
import { BackLink, cn } from "../../../../ui-kit/index.js";

const ICON = { memory: Brain, relmap: Network, branches: Split, cocoa: SlidersHorizontal, cards: Sparkles, bots: MessagesSquare, me: UserRound, pot: BookUser, erosync: Flame, characters: Users, modules: Package, plugins: Puzzle, protlink: CloudDownload, aibot: WandSparkles, personabuilder: UserPen, chattheme: Palette, easylore: BookMarked, modcompat: Merge, widgets: LayoutDashboard, innerthought: MessageSquareText, stealth: EyeOff, cache: Gauge, provider: Bot, tools: Wrench };
export const INTRO_ICON = ICON;   // 12-21 다른 애드온 머리도 여기에 아이콘을 더한다

// '달' 화면: 제목은 하늘 머리에 있으니 설명만. 처음엔 접혀 있고 누르면 그 자리에서 펼친다
function MoonIntro({ d, help }) {
  const [open, setOpen] = useState(false);
  if (!help.length && !d.when) return null;
  return (
    <div className="flex flex-col px-1 pb-1">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="dk-press inline-flex min-h-11 items-center gap-1.5 self-start rounded-full text-sm text-sub hover:text-accent"><CircleHelp className="size-4" />이 화면 설명<ChevronDown className={cn("size-4 transition-transform duration-300", open && "rotate-180")} /></button>
      {open ? <div className="mb-2 rounded-[22px] bg-raised/70 p-5 text-sm animate-[dk-rise_320ms_var(--ease-out)_both]">
        {d.when ? <p><b className="font-semibold">이럴 때 열어요</b><span className="block text-sub">{d.when}</span></p> : null}
        {help.length ? <ol className={cn("flex flex-col gap-2", d.when && "mt-4")}>{help.map((t, i) => <li key={i} className="flex list-none gap-3"><span className="w-4 shrink-0 font-medium text-accent tabular-nums">{i + 1}</span><span className="min-w-0 text-sub">{t}</span></li>)}</ol> : null}
      </div> : null}
    </div>);
}

// d: { id, label, sub, when, help: [], back?: { label, run } }
export function MemIntro({ d }) {
  const I = ICON[d.id] ?? LayoutGrid, help = d.help ?? [];
  const [open, setOpen] = useState(() => d.fold?.open() ?? true);
  const toggle = () => { setOpen(!open); d.fold?.save(!open); };
  if (d.moon) return <MoonIntro d={d} help={help} />;
  return (
    <header className="@container relative isolate flex flex-col gap-3 px-1 pt-1 pb-3" data-enter="">
      <span className="dk-aura" aria-hidden="true" />
      {d.back ? <BackLink label={d.back.label ?? "뒤로"} onClick={d.back.run} className="-mb-2" /> : null}
      <div className="flex flex-wrap items-center gap-3">
        <span className="dk-ico grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--d-surface)] text-accent shadow-card ring-1 ring-inset ring-accent/25 [&_svg]:size-6"><I /></span>
        <div className="min-w-0 flex-[1_1_9.5rem]">
          {d.sub ? <p className="line-clamp-2 text-xs text-faint">{d.sub}</p> : null}
          <h1 className="text-xl font-extrabold tracking-[-0.03em] [word-break:keep-all] [overflow-wrap:anywhere]">{d.label}</h1>
        </div>
        {help.length || d.when ? <button type="button" onClick={toggle} aria-expanded={open}
          className="dk-press inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--d-surface)] px-3 py-1.5 text-xs font-semibold text-sub shadow-card ring-1 ring-inset ring-line transition-colors hover:text-accent">
          <Lightbulb className="size-3.5" />{open ? "사용법 접기" : "사용법 보기"}<ChevronDown className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")} /></button> : null}
      </div>
      {!open && d.when ? <p className="-mt-1 line-clamp-2 text-[12.5px] leading-snug text-sub"><b className="font-semibold text-text">이럴 때</b> · {d.when}</p> : null}
      {open && (help.length || d.when) ? (
        <div className="grid gap-3 rounded-[22px] border border-line bg-[var(--d-surface)] p-4 shadow-card animate-[dk-rise_320ms_var(--ease-out)_both] @2xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @2xl:gap-5">
          {d.when ? <div className="min-w-0"><b className="text-[13px]">이럴 때 열어요</b><p className="mt-0.5 text-[12.5px] leading-snug text-sub">{d.when}</p></div> : null}
          {help.length ? <div className="min-w-0"><b className="text-[13px]">처음이라면 이렇게 써요</b>
            <ol className="mt-1 flex flex-col gap-1.5">{help.map((t, i) => (
              <li key={i} className="flex list-none items-start gap-2 text-[12.5px] leading-snug text-sub">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">{i + 1}</span><span className="min-w-0">{t}</span></li>))}</ol></div> : null}
        </div>) : null}
    </header>);
}
