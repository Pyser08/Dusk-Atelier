/** @jsxRuntime automatic */
// 홈 › 기억 › 개요(12-21 시안): 원래 sectionhome.js drawMemory의 글·값을 빠짐없이 메인 홈 결로.
//   2안(12-21): 원래(상태 줄 → 2×2 칸 → 기록 목록)와 배치부터 다르게.
//   왼쪽 '이 채팅' 한 장(이름·숫자 두 개·최근 기록 줄기·지난 대화 분석) | 오른쪽 '기억 기능'(장기 기억 큰 칸 + 나머지 넷을 한 묶음 목록). 폰은 위아래로.
import { Brain, ChevronRight, Network, Split, SlidersHorizontal, Sparkles, LayoutGrid, History, ArrowUpRight } from "lucide-react";
import { Badge, Button, Card, NumberTicker, Skeleton, cn } from "../../../../ui-kit/index.js";

const ICON = { memory: Brain, relmap: Network, branches: Split, cocoa: SlidersHorizontal, cards: Sparkles };
// 칸마다 무엇을 하는 곳인지 한 줄(원래 MDESC 그대로) + 개수 칩이 무엇을 센 것인지
const DESC = { memory: "응답마다 인물별 기억을 쌓고 필요할 때 꺼내요.", relmap: "인물 사이 거리·관계를 한눈에 봐요.", branches: "분기한 채팅을 나무로 보고 호감을 비교해요.", cocoa: "정리 노트·기록하기에 붙는 스킬.", cards: "기억을 카드로 만들어 새 봇으로 이어 가요." };

const Frame = ({ children }) => <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-6 overflow-x-clip px-1 pt-2 pb-8 md:p-8">{children}</div>;

// d: { m: 원래 counts._mem(없으면 읽는 중) · tabs: [{id,label}] · counts: {memory:"저장 n건", relmap:"인물 n명"} · go(id) · analyze() · otherChats() · hhmm(ms) }
export function MemHub({ d }) {
  const m = d.m, on = !!(m?.cur && m.on);
  const line = !m ? "기억 상태를 읽는 중이에요." : !m.cur ? "채팅을 열면 기억 상태가 보여요." : `장기 기억 ${m.on ? "사용 중" : "꺼짐"} · 기억 ${m.total}건`;
  const [bot, chat] = (m?.name ?? "").split(" · ");
  const hero = d.tabs.find((t) => t.id === "memory") ?? d.tabs[0];
  const rest = d.tabs.filter((t) => t !== hero);
  return (
    <Frame>
      <header className="relative isolate flex items-end justify-between gap-3 px-1" data-enter="">
        <span className="dk-aura" aria-hidden="true" />
        <h1 className="text-xl font-extrabold tracking-[-0.03em]">기억</h1>
        <p className="text-xs text-faint">기능 {d.tabs.length}가지</p>
      </header>

      <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* 왼쪽: 이 채팅 한 장. 상태 · 숫자 · 최근 기록 줄기 · 지난 대화 분석을 한 이야기로 */}
        <Card aria-label="이 채팅" className="dk-spot relative isolate flex flex-col overflow-hidden rounded-[24px] p-5 animate-[dk-rise_420ms_var(--ease-out)_both] @xl:p-6">
          <span aria-hidden="true" className="pointer-events-none absolute -top-16 -right-16 -z-10 size-56 rounded-full bg-accent/10 blur-3xl" />
          <p className="flex items-center gap-2 text-xs font-semibold text-faint">{on ? <i className="dk-ping" aria-hidden="true" /> : <span className="size-2 rounded-full bg-faint/50" aria-hidden="true" />}지금 채팅</p>
          {m?.cur ? <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <b className="text-[22px] font-extrabold tracking-[-0.03em]">{bot || "지금 채팅"}</b>{chat ? <span className="text-sm text-sub">{chat}</span> : null}
              <Badge tone={on ? "ok" : "neutral"} className="self-center">{on ? "사용 중" : "꺼짐"}</Badge></div>
            : m ? <b className="mt-1 text-lg font-bold">장기 기억</b> : <Skeleton className="mt-2 h-6 w-48" />}
          <p className="mt-1 text-sm text-sub">{line}</p>

          {m?.cur ? <div className="mt-5 grid grid-cols-2 divide-x divide-line rounded-2xl bg-raised/60 py-3 ring-1 ring-inset ring-line">
            {[["쌓인 기억", m.total, "건"], ["기억하는 인물", m.people ?? 0, "명"]].map(([k, n, u]) => (
              <div key={k} className="flex flex-col items-center gap-0.5">
                <span className="text-[28px] font-extrabold leading-none tracking-[-0.04em]"><NumberTicker value={Number(n) || 0} /><small className="ml-0.5 text-sm font-semibold text-sub">{u}</small></span>
                <span className="text-xs text-faint">{k}</span></div>))}
          </div> : null}

          <div className="mt-5 flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold">최근 기록</h2><p className="text-xs text-faint">이 채팅에서 가장 최근에 쌓인 기억</p></div>
            {m?.recent?.length ? <Button size="sm" variant="ghost" onClick={() => d.go("memory")}>전체 보기<ChevronRight /></Button> : null}</div>
          {m?.recent?.length ? <ol className="relative mt-2 flex flex-col before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-line">{m.recent.map((r, i) => (
            <li key={i} className="relative flex list-none items-baseline gap-3 py-2 pl-6 animate-[dk-rise_360ms_var(--ease-out)_both]" style={{ animationDelay: `${160 + i * 60}ms` }}>
              <i aria-hidden="true" className={cn("absolute top-[13px] left-0 size-[11px] rounded-full ring-[3px] ring-[var(--d-surface)]", i === 0 ? "bg-accent" : "bg-faint/40")} />
              <span className="min-w-0 flex-1 text-sm leading-relaxed"><b>{r.who}</b> <span className="text-sub">{r.act ?? ""}</span></span>
              {r.ms && d.hhmm ? <small className="shrink-0 text-xs tabular-nums text-faint">{d.hhmm(r.ms)}</small> : null}
            </li>))}</ol>
            : <p className="mt-2 rounded-2xl bg-raised/50 px-4 py-5 text-center text-sm text-sub ring-1 ring-inset ring-line">{!m ? "불러오는 중이에요." : m.cur ? "아직 쌓인 기록이 없어요. 기억을 켜고 대화하면 여기에 모여요." : "채팅을 열면 그 채팅의 최근 기록이 보여요."}</p>}

          {m?.cur ? <Button variant="secondary" onClick={d.analyze} className="mt-5 w-full"><History />지난 대화 분석</Button>
            : m ? <Button variant="secondary" onClick={d.otherChats} className="mt-5 w-full">다른 채팅 보기</Button> : null}
        </Card>

        {/* 오른쪽: 기억 기능. 장기 기억은 큰 칸, 나머지 넷은 한 묶음 목록 */}
        <section aria-label="기억 기능" className="flex flex-col gap-3">
          {hero ? (() => { const I = ICON[hero.id] ?? Brain, n = d.counts?.[hero.id];
            return <button type="button" data-tab={hero.id} aria-label={hero.label} onClick={() => d.go(hero.id)}
              className="rb-hubrow dk-press dk-lift dk-spot group relative isolate flex flex-col gap-4 overflow-hidden rounded-[24px] border border-accent/20 bg-[color-mix(in_srgb,var(--d-accent)_6%,var(--d-surface))] p-5 text-left shadow-card animate-[dk-rise_420ms_var(--ease-out)_both] @xl:p-6" style={{ animationDelay: "80ms" }}>
              <span aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-8 -z-10 text-accent/10 transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-105 [&_svg]:size-36 [&_svg]:stroke-[1.1]"><I /></span>
              <span className="flex items-center justify-between"><span className="dk-ico grid size-12 place-items-center rounded-lg bg-[var(--d-surface)] text-accent shadow-card [&_svg]:size-6"><I /></span>
                <ArrowUpRight className="size-5 text-accent transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></span>
              <span><span className="flex flex-wrap items-center gap-2"><b className="text-lg font-extrabold tracking-[-0.02em]">{hero.label}</b>{n !== undefined ? <span className="rounded-full bg-[var(--d-surface)] px-2 py-0.5 text-[11px] font-semibold text-accent tabular-nums">{String(n)}</span> : null}</span>
                <span className="mt-1 block text-[13px] leading-relaxed text-sub">{DESC[hero.id] ?? hero.desc ?? ""}</span></span>
            </button>; })() : null}

          <Card className="overflow-hidden rounded-[24px] p-1.5 animate-[dk-rise_420ms_var(--ease-out)_both]" style={{ animationDelay: "160ms" }}>
            <p className="px-3.5 pt-2.5 pb-1 text-xs font-semibold text-faint">다른 기억 기능 · 눌러서 열어요</p>
            {rest.map((t, k) => { const I = ICON[t.id] ?? LayoutGrid, n = d.counts?.[t.id];
              return <button key={t.id} type="button" data-tab={t.id} aria-label={t.label} onClick={() => d.go(t.id)}
                className="rb-hubrow dk-press group relative flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors hover:bg-raised/70 animate-[dk-rise_360ms_var(--ease-out)_both]" style={{ animationDelay: `${220 + k * 50}ms` }}>
                {k ? <i aria-hidden="true" className="absolute -top-px right-3.5 left-[64px] h-px bg-line" /> : null}
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-raised text-sub ring-1 ring-inset ring-line transition-colors group-hover:text-accent [&_svg]:size-[18px]"><I /></span>
                <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><b className="text-[15px] font-bold">{t.label}</b>{n !== undefined ? <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] font-semibold text-sub tabular-nums">{String(n)}</span> : null}</span>
                  <span className="block text-[13px] leading-snug text-sub">{DESC[t.id] ?? t.desc ?? ""}</span></span>
                <ChevronRight className="size-4 shrink-0 text-faint transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>; })}
          </Card>
        </section>
      </div>
    </Frame>);
}
