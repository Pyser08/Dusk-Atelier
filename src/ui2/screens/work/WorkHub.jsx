/** @jsxRuntime automatic */
// 홈 › 작업실 › 개요(2.5.7, 사용자 12-22 "작업실 생긴건 왜저래 분위기 맞게"): 기억·관리 개요와 같은 카드 결.
//   예전 화면(workhome.js drawWork)의 값은 빠짐없이: 기능 칸·지금 꾸밈·프로바이더 상태(이번 달 비용)·고정·최근 연 것.
import { useState } from "react";
import { Sparkles, UserRoundPen, Palette, VenetianMask, Network, Wrench, Settings, Code, Pin, History, ScrollText, Gauge, Layers, Check, Plus, LayoutGrid, ChevronRight } from "lucide-react";
import { Badge, Button, cn } from "../../../../ui-kit/index.js";

const ICON = { aibot: Sparkles, personabuilder: UserRoundPen, look: Palette, stealth: VenetianMask, provider: Network, tools: Wrench, settings2: Settings, dev: Code };
const DESC = { aibot: "말로 설명하면 새 봇을 만들어 줘요.", personabuilder: "대화에서 쓸 ‘나’를 AI와 함께 써요.", look: "Dusk의 색·밝기·글꼴을 바꿔요.", stealth: "리스를 다른 AI 앱처럼 보이게 해요.",
  provider: "어떤 AI 모델로 답을 받을지 정해요.", tools: "바꾼 것을 되돌리고, 백업하고, 용량을 재요.", settings2: "모든 기능을 한곳에서 켜고 꺼요.", dev: "점검과 릴리즈용 화면이에요." };
const ACT = { history: History, presets: Layers, lorelog: ScrollText, sizemeter: Gauge };
const COLS = { 1: "", 2: "", 3: "@4xl:grid-cols-3", 4: "@4xl:grid-cols-4", 5: "@4xl:grid-cols-5", 6: "@4xl:grid-cols-3" };
const RISE = "animate-[dk-rise_420ms_var(--ease-out)_both]";

function Tile({ t, k, main, st, go }) {
  const I = ICON[t.id] ?? LayoutGrid, lim = st?.lim > 0 ? Math.min(100, Math.round(st.month / st.lim * 100)) : null;
  return (
    <button type="button" data-tab={t.id} aria-label={`${t.label} 열기`} onClick={() => go(t.id)} style={{ animationDelay: `${60 + k * 50}ms` }}
      className={cn("rb-hubrow dk-press dk-lift dk-spot group relative isolate flex items-center gap-3 overflow-hidden rounded-[22px] border p-3.5 text-left shadow-card @4xl:flex-col @4xl:items-stretch @4xl:gap-2.5 @4xl:p-4", RISE,
        main ? "border-accent/35 bg-[color-mix(in_srgb,var(--d-accent)_7%,var(--d-surface))]" : "border-line bg-[var(--d-surface)] hover:border-faint/50")}>
      <span aria-hidden="true" className={cn("pointer-events-none absolute -right-5 -bottom-6 -z-10 transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110 @4xl:-top-5 @4xl:bottom-auto [&_svg]:size-24 [&_svg]:stroke-[1.2]", main ? "text-accent/10" : "text-line")}><I /></span>
      <span className={cn("dk-ico grid size-11 shrink-0 place-items-center rounded-xl ring-1 ring-inset transition-colors [&_svg]:size-5", main ? "bg-[var(--d-surface)] text-accent ring-accent/25" : "bg-raised text-sub ring-line group-hover:text-accent")}><I /></span>
      <span className="min-w-0 flex-1">
        <b className="block text-[16px] leading-snug font-extrabold tracking-[-0.02em] break-keep">{t.label}</b>
        <span className="mt-0.5 block text-[13px] leading-snug break-keep text-sub">{DESC[t.id] ?? t.desc ?? ""}</span>
        {st?.line ? <span className="mt-1.5 flex flex-wrap items-center gap-1.5"><span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-raised px-2 py-0.5 text-[11px] font-semibold text-sub">{st.dot ? <i aria-hidden="true" className="size-2.5 shrink-0 rounded-full ring-1 ring-inset ring-line" style={{ background: st.dot }} /> : null}{st.line}</span>
          {st.warn ? <Badge tone="accent">{st.warn}</Badge> : null}</span> : null}
        {lim === null ? null : <span className="rb-wmeter mt-1.5 block h-1.5 overflow-hidden rounded-full bg-raised" title={`$${st.month.toFixed(2)} / $${st.lim}`}><i className="block h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${lim}%` }} /></span>}
      </span>
      <span className={cn("inline-flex shrink-0 items-center justify-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-bold transition-colors @4xl:mt-auto @4xl:w-full",
        main ? "bg-accent text-[var(--d-accent-ink)]" : "bg-raised text-[var(--d-text)] ring-1 ring-inset ring-line group-hover:bg-accent group-hover:text-[var(--d-accent-ink)] group-hover:ring-transparent")}>열기<ChevronRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" /></span>
    </button>);
}
const Panel = ({ label, sub, right, delay, className, children }) => (
  <section aria-label={label} className={cn("rounded-[24px] border border-line bg-[var(--d-surface)] p-5 shadow-card", RISE, className)} style={{ animationDelay: `${delay}ms` }}>
    <div className="flex min-h-9 items-center justify-between gap-2"><div className="min-w-0"><h2 className="text-sm font-bold">{label}</h2>{sub ? <p className="text-xs text-faint">{sub}</p> : null}</div>{right}</div>
    {children}
  </section>);

// d: { tabs:[{id,label,desc}](보일 순서대로), st:{look:{line,dot},provider:{line,month,lim,warn}}, pins:[id], recent:[{id,ago}], acts:[{id,label,sub,run}], go(id), togglePin(id) }
export function WorkHub({ d }) {
  const [edit, setEdit] = useState(false);
  const by = Object.fromEntries(d.tabs.map((t) => [t.id, t])), pins = d.pins.filter((id) => by[id]), recent = d.recent.filter((r) => by[r.id]);
  const chip = "dk-press inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold ring-1 ring-inset transition-colors [&_svg]:size-4";
  return (
    <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-6 overflow-x-clip px-3 pt-2 pb-10 md:p-8 motion-reduce:**:animate-none!">
      <header className="relative isolate flex items-end justify-between gap-3 px-1" data-enter=""><span className="dk-aura" aria-hidden="true" />
        <div><h1 className="text-xl font-extrabold tracking-[-0.03em]">작업실</h1><p className="mt-1 text-sm text-sub">새로 만들고, 꾸미고, 고치는 곳이에요.</p></div></header>

      <section aria-label="작업실 기능" className={cn("grid gap-2.5 @2xl:grid-cols-2", COLS[d.tabs.length] ?? "@4xl:grid-cols-4")}>
        {d.tabs.map((t, k) => <Tile key={t.id} t={t} k={k} main={t.id === "aibot"} st={d.st?.[t.id]} go={d.go} />)}</section>

      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <Panel label="자주 하는 일" sub="누르면 바로 열려요" delay={320}>
          <div className="mt-3 grid gap-2 @md:grid-cols-2">{d.acts.map((a, i) => { const I = ACT[a.id] ?? ChevronRight; return (
            <button key={a.id} type="button" data-act={a.id} onClick={a.run} style={{ animationDelay: `${380 + i * 50}ms` }} className="dk-press dk-lift group flex items-center gap-3 rounded-2xl bg-raised/50 px-3 py-2.5 text-left ring-1 ring-inset ring-line hover:ring-faint/40 animate-[dk-rise_360ms_var(--ease-out)_both]">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--d-surface)] text-sub ring-1 ring-inset ring-line transition-[color,scale,rotate] duration-300 [transition-timing-function:var(--ease-pop)] group-hover:scale-110 group-hover:-rotate-6 group-hover:text-accent [&_svg]:size-4"><I /></span>
              <span className="min-w-0"><b className="block text-[13.5px]">{a.label}</b><span className="block text-[12px] text-faint">{a.sub}</span></span></button>); })}</div>
        </Panel>
        <div className="flex flex-col gap-4">
          <Panel label="고정" sub={edit ? "누르면 고정하거나 풀어요" : pins.length ? null : "자주 여는 기능을 골라 두면 여기서 바로 열려요"} delay={380} className="rb-wpinbox"
            right={<Button size="sm" variant={edit ? "tinted" : "ghost"} aria-pressed={edit} onClick={() => setEdit(!edit)}>{edit ? "완료" : pins.length ? "편집" : "고르기"}</Button>}>
            {edit ? <div className="mt-3 flex flex-wrap gap-2">{d.tabs.map((t, i) => { const on = pins.includes(t.id); return (
              <button key={t.id} type="button" aria-pressed={on} aria-label={on ? `${t.label} 고정 풀기` : `${t.label} 고정`} onClick={() => d.togglePin(t.id)} style={{ animationDelay: `${i * 30}ms` }}
                className={cn(chip, "rb-wpin animate-[dk-rise_260ms_var(--ease-out)_both]", on ? "bg-accent-soft text-accent ring-accent/25" : "bg-raised/50 text-sub ring-line hover:text-[var(--d-text)]")}>{on ? <Check /> : <Plus />}{t.label}</button>); })}</div>
              : pins.length ? <div className="mt-3 flex flex-wrap gap-2">{pins.map((id) => (
                <button key={id} type="button" data-pin={id} onClick={() => d.go(id)} className={cn(chip, "group bg-raised/50 ring-line hover:text-accent animate-[dk-rise_260ms_var(--ease-out)_both]")}><Pin className="text-faint transition-transform duration-300 [transition-timing-function:var(--ease-pop)] group-hover:-rotate-12 group-hover:text-accent" />{by[id].label}</button>))}</div> : null}
          </Panel>
          {recent.length ? <Panel label="최근 연 것" delay={440} className="rb-wrecent">
            <div className="-mx-2 mt-1 flex flex-col">{recent.map((r) => { const I = ICON[r.id] ?? LayoutGrid; return (
              <button key={r.id} type="button" data-recent={r.id} onClick={() => d.go(r.id)} className="dk-press group flex min-h-11 items-center gap-3 rounded-2xl px-2 text-left transition-colors hover:bg-raised">
                <I className="size-4 shrink-0 text-faint transition-colors group-hover:text-accent" /><b className="min-w-0 flex-1 truncate text-[13.5px]">{by[r.id].label}</b><small className="shrink-0 text-xs text-faint">{r.ago}</small><ChevronRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" /></button>); })}</div>
          </Panel> : null}
        </div>
      </div>
    </div>);
}
