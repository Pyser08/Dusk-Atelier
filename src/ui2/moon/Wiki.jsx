/** @jsxRuntime automatic */
// '달' 인물 위키(12-23 견본): 고른 사람은 밤하늘 머리에(얼굴·한 줄 소개·버튼), 종이에는 사람 고르기와 탭. 값·동작은 이전 머리와 같다.
import { useEffect, useState } from "react";
import { ChevronDown, CircleAlert, CircleHelp, Heart, Plus, Search, Wrench, X } from "lucide-react";
import { cn } from "../../../ui-kit/index.js";
import { useHeadPart } from "./head.jsx";
import { Orb } from "./MemStage.jsx";

const pill = "dk-press inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-raised/70 px-3.5 text-sm font-medium text-accent [&_svg]:size-4";
export function MoonPick({ P, hueOf }) {
  const [q, setQ] = useState(P.q ?? ""), [open, setOpen] = useState(P.q ? "find" : "");
  const tog = (k) => setOpen(open === k ? "" : k), go = () => P.search(q.trim());
  const Tool = ({ k, icon: I, name, run, warn }) => <button type="button" aria-expanded={run ? undefined : open === k} onClick={run ?? (() => tog(k))} className="dk-press relative flex w-[68px] shrink-0 flex-col items-center gap-2 text-sm text-sub"><span className={cn("grid size-[60px] place-items-center rounded-full bg-raised/80", open === k && "bg-accent text-accent-ink")}><I className="size-[22px]" /></span>{name}{warn ? <i className="absolute top-0 right-2 size-3 rounded-full bg-warn ring-2 ring-[var(--paper)]" /> : null}</button>;
  return (
    <section aria-label="인물 고르기" className="flex flex-col gap-3">
      <div className="-mx-[22px] flex gap-2.5 overflow-x-auto overscroll-x-contain px-[22px] py-1.5 [scrollbar-width:none] md:-mx-10 md:px-10">
        {P.rows.map((x) => <button key={x.id} type="button" onClick={x.pick} aria-current={x.sel ? "true" : undefined} title={x.doc ? "인물정보 등록됨" : "이야기 기록만"} className="dk-press relative flex w-[68px] shrink-0 flex-col items-center gap-2">
          <Orb name={x.name} hue={hueOf(x.name)} size={60} v={x.sel ? 100 : undefined} />
          {x.me ? <span className="absolute top-0 right-0 rounded-full bg-accent px-2 text-[13px] leading-5 font-medium text-accent-ink">나</span> : x.lover ? <span className="absolute top-0 right-1 grid size-6 place-items-center rounded-full bg-[var(--paper)] text-accent"><Heart className="size-3.5 fill-current" /></span> : null}
          <span className={cn("max-w-full truncate text-sm", x.sel ? "font-semibold text-text" : "text-sub")}>{x.name}</span></button>)}
        <Tool k="add" icon={Plus} name="추가" run={P.add} /><Tool k="find" icon={Search} name="찾기" /><Tool k="tool" icon={Wrench} name="도구" />{P.status ? <Tool k="stat" icon={CircleAlert} name="빈칸" warn={P.status.warn} /> : null}
      </div>
      {open === "find" ? <form onSubmit={(e) => { e.preventDefault(); go(); }} className="flex flex-wrap items-center gap-2 animate-[dk-rise_220ms_var(--ease-out)]">
        <label className="flex min-h-12 flex-1 basis-56 items-center gap-2.5 rounded-full bg-raised/80 px-4.5"><Search className="size-5 text-faint" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} onBlur={go} placeholder="이름, 별칭, 태그, 본문" aria-label="인물 검색" className="min-w-0 flex-1 bg-transparent text-base outline-none" /></label>
        {P.q ? <button type="button" className={pill} onClick={() => { setQ(""); P.search(""); }}><X />지우기</button> : null}
        {P.sorts?.length ? <select aria-label="인물 순서" value={P.sort} onChange={(e) => P.setSort(e.target.value)} className="min-h-12 rounded-full bg-raised/80 px-4 text-sm">{P.sorts.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select> : null}</form> : null}
      {open === "tool" ? <div className="grid animate-[dk-rise_240ms_var(--ease-out)] @xl:grid-cols-2 @xl:gap-x-10">{P.tools.map((t, i) => <button key={i} type="button" onClick={() => { setOpen(""); t.run(); }} className="dk-press flex min-h-12 items-center gap-2 border-t border-line text-left text-base first:border-t-0">{t.label}</button>)}</div> : null}
      {open === "stat" && P.status ? <div className="flex flex-col gap-3 rounded-[24px] bg-raised/70 p-4.5 animate-[dk-rise_240ms_var(--ease-out)]"><p className="text-base">{P.status.text}</p>{P.status.acts?.length ? <div className="flex flex-wrap gap-2">{P.status.acts.map((a, i) => <button key={i} type="button" title={a.title} onClick={a.run} className={cn(pill, a.primary && "bg-accent text-accent-ink")}>{a.label}</button>)}</div> : null}</div> : null}
    </section>);
}
const clean = (s) => String(s).replace(/^[^\p{L}\p{N}]+\s*/u, "");
export function MoonPerson({ H }) {
  const [img, setImg] = useState(null), [more, setMore] = useState(false), [extra, setExtra] = useState([]);
  useEffect(() => { let on = true; setImg(null); setMore(false); H.portrait?.().then((u) => on && u && setImg(u)).catch(() => {}); return () => { on = false; }; }, [H.key, H.srcLabel]);   // eslint-disable-line
  useEffect(() => { let on = true; setExtra([]); H.gauges?.().then((g) => on && setExtra(g ?? [])).catch(() => {}); return () => { on = false; }; }, [H.key]);   // eslint-disable-line
  const imp = H.acts.find((a) => /중요 인물/.test(a.label)), merge = H.acts.find((a) => a.id === "rb-wk-merge"), rest = H.acts.filter((a) => a !== imp && a !== merge);
  useHeadPart({ title: H.name, sub: H.bio, face: img ?? undefined, mark: img ? null : { ch: [...H.name][0], hue: H.hue }, phase: 1, big: true, actions: [
    H.setEdit ? { id: "rb-wk-edit", label: H.edit ? "편집 끝내기" : "편집", icon: "edit", run: H.setEdit, ghost: !H.edit } : null, merge ? { id: "rb-wk-merge", label: "합치기", icon: "users", run: merge.run, ghost: true } : null,
    imp ? { id: "rb-wk-star", label: "", title: imp.on ? "중요 인물이에요" : "중요 인물로", icon: "star", run: imp.run, ghost: !imp.on } : null, { id: "rb-wk-more", label: "", title: "더 보기", icon: "more", run: () => setMore((v) => !v), ghost: true }].filter(Boolean) }, [H.key, H.name, H.bio, img, H.edit, imp?.on]);
  const kpi = [...(H.kpi ?? []), ...extra].slice(0, 4), tint = H.color ? `linear-gradient(135deg, ${H.color.light}, ${H.color.dark})` : `hsl(${H.hue} 70% 68%)`;
  const chips = [...H.lovers.map((n) => `애인 ${n}`), ...(H.kicker ? H.kicker.split(" · ") : []), ...H.aliases, H.call ? `“${H.call}”` : null, H.tone, H.gender, ...H.attrs, `관계 ${H.rel}명`, `기억 ${H.recs}개`, H.diary ? `일기 ${H.diary}개` : null, H.gap ? `응답 ${H.gap}개 만에 다시 나옴` : null].filter(Boolean);
  return (
    <section aria-label={`${H.name} 한눈에`} data-tour="wk-cover" className="flex flex-col gap-5">
      {more ? <div className="grid grid-cols-2 gap-2 animate-[dk-rise_260ms_var(--ease-out)] @xl:grid-cols-4">{H.pickPortrait ? <button type="button" title={H.srcLabel} onClick={H.pickPortrait} className={cn(pill, "justify-center text-text")}>얼굴 그림 바꾸기</button> : null}
        {rest.map((a, i) => <button key={i} type="button" title={a.title} onClick={a.run} className={cn(pill, "justify-center", a.danger ? "text-bad" : "text-text")}>{clean(a.label)}</button>)}</div> : null}
      <div className="flex flex-wrap gap-2">{chips.map((t, k) => <span key={k} className="inline-flex min-h-8 items-center rounded-full bg-raised/70 px-3 text-sm">{t}</span>)}
        {H.pickColor ? <button type="button" title={H.colorBy} onClick={H.pickColor} className="dk-press inline-flex min-h-8 items-center gap-2 rounded-full bg-raised/70 pr-3 pl-1.5 text-sm"><i className="size-5 rounded-full" style={{ background: tint }} /><span className="border-b border-dotted border-faint">{H.colorName}</span></button> : null}</div>
      {kpi.length ? <div className="flex flex-wrap gap-x-9 gap-y-4">{kpi.map((x, k) => { const w = Math.max(0, Math.min(100, ((x.value - x.min) / Math.max(1, x.max - x.min)) * 100)); return (
        <div key={k} className="min-w-[132px] flex-1 basis-[132px] @xl:max-w-[220px]"><b className="text-[34px] leading-10 font-light tracking-[-0.04em] tabular-nums">{x.value}<small className="ml-0.5 text-sm font-normal text-sub">/{x.max}</small></b>
          <small className="block text-sm text-sub">{[x.label, x.stage].filter(Boolean).join(", ")}</small><span className="mt-2 block h-[5px] rounded-full bg-[var(--low2)]"><i className="block h-full rounded-full bg-[var(--trk)] animate-[dk-grow_900ms_var(--ease-out)_both]" style={{ width: `${w}%` }} /></span></div>); })}</div> : null}
    </section>);
}
export function MoonTabs({ H }) {
  return (
    <div className="sticky top-0 z-20 -mx-[22px] flex flex-col gap-2 bg-[var(--paper)] px-[22px] pt-1 md:-mx-10 md:px-10">
      <div role="tablist" aria-label="인물 문서" className="-mb-2 flex min-w-0 justify-between overflow-x-auto pb-2 [background:linear-gradient(var(--line),var(--line))_0_calc(100%_-_8px)/100%_1px_no-repeat] [scrollbar-width:none] @xl:justify-start @xl:gap-7">{H.tabs.map((t) => { const on = H.tab === t.id; return (
        <button key={t.id} role="tab" type="button" aria-selected={on} title={t.sub} onClick={() => H.setTab(t.id)} className={cn("dk-press relative min-h-12 shrink-0 px-1 text-base transition-colors", on ? "font-semibold text-text" : "text-sub")}>{t.label}{on ? <i className="absolute -bottom-[7px] left-1/2 size-[13px] -translate-x-1/2 rounded-full [background:radial-gradient(circle_at_34%_30%,#fffdf6,#f3e4bd_58%,#dcc48e)] shadow-[0_1px_4px_rgb(0_0_0/.3)] animate-[dk-pop-in_340ms_var(--ease-pop)]" /> : null}</button>); })}</div>
      {H.edit ? <p className="py-1.5 text-sm text-accent">편집 중이에요. 고칠 곳을 눌러요.</p> : <span className="h-1" />}
    </div>);
}
export function MoonStats({ items, label }) {
  return <section aria-label={label} className="grid grid-cols-3 gap-x-4 gap-y-6 @xl:grid-cols-5">{items.map(([l, n, , note, hot, on]) => { const T = on ? "button" : "div"; return (
    <T key={l} title={note} {...(on ? { type: "button", onClick: on } : {})} className={cn("flex flex-col text-left", on && "dk-press")}><b className={cn("text-[38px] leading-[44px] font-light tracking-[-0.05em] tabular-nums", hot && "text-accent")}>{n}</b><span className={cn("w-fit text-sm text-sub", on && "border-b border-dotted border-faint")}>{l}</span></T>); })}</section>;
}
// 칸마다 붙어 있던 설명을 화면 끝 한곳에
export function MoonHelp({ secs }) {
  const [on, set] = useState(false), L = (secs ?? []).filter((s) => s.help);
  return L.length ? <div className="mt-12 flex flex-col items-center"><button type="button" aria-expanded={on} onClick={() => set(!on)} className="dk-press inline-flex min-h-11 items-center gap-2 text-sm text-sub"><CircleHelp className="size-4.5" />이 화면 설명<ChevronDown className={cn("size-4 transition-transform duration-300", on && "rotate-180")} /></button>
    {on ? <dl className="mt-2 grid w-full gap-3 rounded-[24px] bg-raised/60 p-5 animate-[dk-rise_260ms_var(--ease-out)]">{L.map((s) => <div key={s.slot}><dt className="text-base font-medium">{s.title}</dt><dd className="text-sm text-sub">{s.help}</dd></div>)}</dl> : null}</div> : null;
}
