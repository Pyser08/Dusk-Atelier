/** @jsxRuntime automatic */
// 홈 › 관리 › 개요(12-21, 사용자 승인 시안): 원래 sectionhome.js drawManage의 통합 검색·숫자 칸을 그대로 두고
//   처음 보는 사람용으로 칸마다 하는 일·'이럴 때'·열기, 아래에 세 가지 말 뜻과 자주 하는 일을 더했다.
import { useMemo, useState } from "react";
import { Users, Package, Puzzle, CloudDownload, BookMarked, Search, Sparkles, Plus, Upload, ChevronRight, RefreshCw, X, LayoutGrid } from "lucide-react";
import { Badge, Card, NumberTicker, Skeleton, cn } from "../../../../ui-kit/index.js";
import { WHEN } from "../memhub/when.js";

const ICON = { characters: Users, modules: Package, plugins: Puzzle, protlink: CloudDownload, easylore: BookMarked };
const UNIT = { characters: "명", modules: "개", plugins: "개", protlink: "개" };
const DESC = { characters: "대화 상대인 봇 카드를 폴더로 정리하고 에셋·로어북을 다듬어요.", modules: "여러 봇에 함께 붙이는 로어북·정규식 묶음을 켜고 끄고 순서를 정해요.", plugins: "리스에 기능을 더하는 플러그인을 모아 보고 업데이트를 확인해요.", protlink: "Proton Drive 링크를 이어 두고 새 파일을 받아요.", easylore: "봇을 책장에 꽂듯 폴더로 정리하고, 로어북 이름 겹침을 막아요." };
const WORDS = [[Users, "캐릭터", "대화 상대가 되는 봇 카드예요. 로어북·에셋·채팅이 안에 들어 있어요."], [Package, "모듈", "여러 봇에 같이 붙이는 로어북·정규식·트리거 묶음이에요."], [Puzzle, "플러그인", "리스 자체에 기능을 더하는 작은 프로그램이에요."]];
const KIND = { characters: "캐릭터", modules: "모듈", plugins: "플러그인" };

// d: { tabs:[{id,label}], counts:{characters,modules,plugins,protlink}|null(읽는 중), plNew, plugNew, names:{characters:[{n,d}],…}|null, go(id), open(tab,q), acts:[{id,label,sub,main,run}] }
export function ManHub({ d }) {
  const [q, setQ] = useState(() => d.q ?? "");
  const set = (v) => { setQ(v); d.setQ?.(v); };
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase(); if (!s || !d.names) return [];
    const out = []; for (const k of ["characters", "modules", "plugins"]) for (const x of d.names[k] ?? []) if (`${x.n} ${x.d}`.toLowerCase().includes(s)) out.push([k, x]);
    return out;
  }, [q, d.names]);
  const badge = (id) => id === "protlink" && d.plNew ? `새 파일 ${d.plNew}` : id === "plugins" && d.plugNew ? `새 버전 ${d.plugNew}` : null;
  return (
    <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-6 overflow-x-clip px-1 pt-2 pb-10 md:p-8 motion-reduce:**:animate-none!">
      <header className="relative isolate flex items-end justify-between gap-3 px-1" data-enter=""><span className="dk-aura" aria-hidden="true" />
        <div><h1 className="text-xl font-extrabold tracking-[-0.03em]">관리</h1><p className="mt-1 text-sm text-sub">가지고 있는 봇·모듈·플러그인을 한곳에서 정리하는 곳이에요.</p></div>
        <p className="shrink-0 text-xs text-faint">기능 {d.tabs.length}가지</p></header>

      <div className="flex flex-col gap-2">
        <label className="flex min-w-0 items-center gap-2 rounded-full border border-line bg-[var(--d-surface)] px-4 py-2.5 shadow-card transition-shadow focus-within:ring-[3px] focus-within:ring-accent/25 animate-[dk-rise_360ms_var(--ease-out)_both]">
          <Search className="size-4 shrink-0 text-faint" />
          <input id="rb-man-search" type="search" value={q} autoComplete="off" onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing && hits[0]) d.open(hits[0][0], hits[0][1].n); }}
            placeholder="캐릭터·모듈·플러그인 한 번에 찾기" aria-label="관리 통합 검색" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden" />
          {q ? <button type="button" aria-label="지우기" onClick={() => set("")} className="dk-press text-faint hover:text-[var(--d-text)]"><X className="size-4" /></button> : null}
        </label>
        {q.trim() ? <Card id="rb-man-results" role="list" className="rounded-[22px] p-1.5 animate-[dk-rise_220ms_var(--ease-out)_both]">{!d.names ? <p className="px-3 py-3 text-sm text-sub">목록을 읽는 중이에요.</p> : hits.length ? hits.slice(0, 30).map(([k, x], i) => { const KI = ICON[k]; return (
          <button key={k + i} type="button" role="listitem" onClick={() => d.open(k, x.n)} style={{ animationDelay: `${i * 25}ms` }} className={cn("rb-manhit group flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-raised animate-[dk-rise_260ms_var(--ease-out)_both]", `k-${k}`)}>
            <span className="grid size-8 place-items-center rounded-lg bg-raised text-sub transition-colors group-hover:text-accent [&_svg]:size-4"><KI /></span>
            <span className="min-w-0 flex-1"><b className="block truncate text-sm">{x.n || "(이름 없음)"}</b>{x.d ? <small className="block truncate text-xs text-faint">{x.d}</small> : null}</span>
            <Badge>{KIND[k]}</Badge><ChevronRight className="size-4 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" /></button>); }) : <p className="px-3 py-3 text-sm text-sub">찾는 항목이 없어요.</p>}</Card> : null}
      </div>

      <section aria-label="관리 기능" className="flex flex-col gap-3">
        <div className="flex items-end gap-3 px-1"><div><h2 className="text-lg font-extrabold tracking-[-0.03em]">어디로 갈까요?</h2><p className="text-xs text-faint">칸을 누르면 그 기능으로 들어가요</p></div><i className="mb-2 h-px flex-1 bg-line" /></div>
        <div className={cn("grid gap-2.5 @2xl:grid-cols-2", d.tabs.length === 4 ? "@4xl:grid-cols-4" : "@4xl:grid-cols-3")}>{d.tabs.map((t, k) => { const I = ICON[t.id] ?? LayoutGrid, n = d.counts?.[t.id], b = badge(t.id); return (
          <button key={t.id} type="button" data-tab={t.id} aria-label={`${t.label} 열기`} onClick={() => d.go(t.id)}
            className={cn("rb-hubrow rb-mantile dk-press dk-lift dk-spot group relative isolate flex flex-col gap-2.5 overflow-hidden rounded-[22px] border border-line bg-[var(--d-surface)] p-4 text-left shadow-card hover:border-faint/50 animate-[dk-rise_420ms_var(--ease-out)_both]", `k-${t.id}`)} style={{ animationDelay: `${60 + k * 50}ms` }}>
            <span aria-hidden="true" className="pointer-events-none absolute -top-5 -right-5 -z-10 text-line transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110 [&_svg]:size-24 [&_svg]:stroke-[1.2]"><I /></span>
            <span className="flex items-center gap-2.5"><span className="dk-ico grid size-11 place-items-center rounded-xl bg-raised text-sub ring-1 ring-inset ring-line transition-colors group-hover:text-accent [&_svg]:size-5"><I /></span>
              <b className="min-w-0 text-[16px] font-extrabold tracking-[-0.02em]">{t.label}</b></span>
            <span className="flex items-end justify-between gap-2">
              {!d.counts ? <Skeleton className="h-8 w-14" /> : <span className="text-[30px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{n === undefined ? "–" : <NumberTicker value={Number(n) || 0} />}{n === undefined ? null : <small className="ml-0.5 text-sm font-semibold text-sub">{UNIT[t.id] ?? "개"}</small>}</span>}
              {b ? <Badge tone="accent" className="mb-0.5 whitespace-nowrap"><i className="dk-ping !size-1.5" aria-hidden="true" />{b}</Badge> : null}</span>
            <span className="text-[13px] leading-snug text-sub">{DESC[t.id] ?? t.desc ?? ""}</span>
            {WHEN[t.id] ? <span className="text-[12px] leading-snug text-faint"><b className="font-semibold text-sub">이럴 때</b> · {WHEN[t.id]}</span> : null}
            <span className="mt-auto inline-flex w-full items-center justify-center gap-1 rounded-full bg-raised px-3 py-1.5 text-[13px] font-bold ring-1 ring-inset ring-line transition-colors group-hover:bg-accent group-hover:text-[var(--d-accent-ink)] group-hover:ring-transparent">열기<ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
          </button>); })}</div>
      </section>

      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <section aria-label="말 뜻" className="rounded-[24px] border border-line bg-[var(--d-surface)] p-5 shadow-card animate-[dk-rise_420ms_var(--ease-out)_both]" style={{ animationDelay: "260ms" }}>
          <h2 className="text-sm font-bold">처음이라면, 세 가지 말부터</h2><p className="text-xs text-faint">관리에서 다루는 것은 이 셋이에요</p>
          <ul className="mt-3 flex flex-col gap-2">{WORDS.map(([I, k, x], i) => (
            <li key={k} style={{ animationDelay: `${320 + i * 60}ms` }} className="group flex list-none items-start gap-3 rounded-2xl bg-raised/50 px-3 py-2.5 ring-1 ring-inset ring-line transition-[background,box-shadow] duration-200 hover:bg-[var(--d-surface)] hover:shadow-card animate-[dk-rise_360ms_var(--ease-out)_both]">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent transition-transform duration-300 [transition-timing-function:var(--ease-pop)] group-hover:scale-110 group-hover:-rotate-6 [&_svg]:size-4"><I /></span>
              <span className="min-w-0"><b className="text-[14px]">{k}</b><span className="block text-[12.5px] leading-snug text-sub">{x}</span></span></li>))}</ul>
        </section>
        {d.acts?.length ? <section aria-label="자주 하는 일" className="rounded-[24px] border border-line bg-[var(--d-surface)] p-5 shadow-card animate-[dk-rise_420ms_var(--ease-out)_both]" style={{ animationDelay: "320ms" }}>
          <h2 className="text-sm font-bold">자주 하는 일</h2><p className="text-xs text-faint">누르면 바로 시작해요</p>
          <div className="mt-3 grid gap-2 @md:grid-cols-2">{d.acts.map((a, i) => { const I = { aibot: Sparkles, newbot: Plus, import: Upload, plugupd: RefreshCw }[a.id] ?? ChevronRight; return (
            <button key={a.id} type="button" data-act={a.id} onClick={a.run} style={{ animationDelay: `${380 + i * 50}ms` }} className={cn("dk-press dk-lift group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left ring-1 ring-inset animate-[dk-rise_360ms_var(--ease-out)_both]", a.main ? "dk-sheen bg-accent-soft/60 ring-accent/25" : "bg-raised/50 ring-line hover:ring-faint/40")}>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl transition-[color,scale,rotate] duration-300 [transition-timing-function:var(--ease-pop)] group-hover:scale-110 group-hover:-rotate-6 [&_svg]:size-4", a.main ? "bg-accent text-[var(--d-accent-ink)]" : "bg-[var(--d-surface)] text-sub ring-1 ring-inset ring-line group-hover:text-accent")}><I /></span>
              <span className="min-w-0"><b className="block text-[13.5px]">{a.label}</b><span className="block text-[12px] text-faint">{a.sub}</span></span></button>); })}</div>
        </section> : null}
      </div>
    </div>);
}
