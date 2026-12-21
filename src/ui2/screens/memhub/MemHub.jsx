/** @jsxRuntime automatic */
// 홈 › 기억 › 개요(12-21 시안): 원래 sectionhome.js drawMemory의 글·값을 빠짐없이 메인 홈 결로.
//   위: 이 채팅의 장기 기억 상태(홈 '장기 기억' 상태 카드 결) · 가운데: 기억 기능 칸(홈 바로가기 결 + 구석 큰 아이콘) · 아래: 최근 기록(홈 '최근 기록' 결).
import { Brain, ChevronRight, Network, Split, SlidersHorizontal, Sparkles, LayoutGrid, History } from "lucide-react";
import { Badge, Button, Card, NumberTicker, Skeleton, cn } from "../../../../ui-kit/index.js";

const ICON = { memory: Brain, relmap: Network, branches: Split, cocoa: SlidersHorizontal, cards: Sparkles };
// 칸마다 무엇을 하는 곳인지 한 줄(원래 MDESC 그대로) + 개수 칩이 무엇을 센 것인지
const DESC = { memory: "응답마다 인물별 기억을 쌓고 필요할 때 꺼내요.", relmap: "인물 사이 거리·관계를 한눈에 봐요.", branches: "분기한 채팅을 나무로 보고 호감을 비교해요.", cocoa: "정리 노트·기록하기에 붙는 스킬.", cards: "기억을 카드로 만들어 새 봇으로 이어 가요." };

const Frame = ({ children }) => <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-6 overflow-x-clip px-1 pt-2 pb-8 md:p-8">{children}</div>;

// d: { m: 원래 counts._mem(없으면 읽는 중) · tabs: [{id,label}] · counts: {memory:"저장 n건", relmap:"인물 n명"} · go(id) · analyze() · otherChats() · hhmm(ms) }
export function MemHub({ d }) {
  const m = d.m, on = !!(m?.cur && m.on);
  const line = !m ? "기억 상태를 읽는 중이에요." : !m.cur ? "채팅을 열면 기억 상태가 보여요." : `장기 기억 ${m.on ? "사용 중" : "꺼짐"} · 기억 ${m.total}건`;
  return (
    <Frame>
      <header className="relative isolate flex flex-col gap-1" data-enter="">
        <span className="dk-aura" aria-hidden="true" />
        <h1 className="text-xl font-extrabold tracking-[-0.03em]">기억</h1>
      </header>

      {/* 이 채팅 상태: 메인 홈 '장기 기억' 상태 카드와 같은 결 */}
      <Card className="dk-spot relative isolate flex flex-wrap items-center gap-3 overflow-hidden rounded-[24px] p-4 animate-[dk-rise_420ms_var(--ease-out)_both] @xl:p-5" style={{ animationDelay: "60ms" }}>
        <span aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-10 -z-10 text-[color-mix(in_srgb,var(--d-text)_3.5%,transparent)] @max-md:hidden [&_svg]:size-40 [&_svg]:stroke-[1.1]"><Brain /></span>
        <span className="dk-ico grid size-12 shrink-0 place-items-center rounded-lg bg-raised text-accent ring-1 ring-inset ring-line"><Brain className="size-6" /></span>
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-2"><b className="text-[15px]">{m?.cur ? m.name || "지금 채팅" : "장기 기억"}</b>{on ? <i className="dk-ping" aria-hidden="true" /> : null}{m?.cur ? <Badge tone={on ? "ok" : "neutral"}>{on ? "사용 중" : "꺼짐"}</Badge> : null}</div>
          {m ? <p className="text-sm text-sub">{line}</p> : <Skeleton className="mt-1 h-4 w-60" />}
        </div>
        {m?.cur ? <Button size="sm" variant="secondary" onClick={d.analyze} className="@max-md:w-full"><History />지난 대화 분석</Button>
          : m ? <Button size="sm" variant="secondary" onClick={d.otherChats} className="@max-md:w-full">다른 채팅 보기</Button> : null}
      </Card>

      {/* 기억 기능: 메인 홈 바로가기 칸 결 + 구석 큰 아이콘. 개수는 읽을 수 있을 때만 */}
      <section aria-label="기억 기능" className="flex flex-col gap-3">
        <div className="flex items-end gap-3 px-1"><div><h2 className="text-lg font-extrabold tracking-[-0.03em]">기억 기능</h2><p className="text-xs text-faint">눌러서 열어요 · {d.tabs.length}가지</p></div><i className="mb-2 h-px flex-1 bg-line" /></div>
        <div className="grid gap-3 @2xl:grid-cols-2">{d.tabs.map((t, k) => { const I = ICON[t.id] ?? LayoutGrid, n = d.counts?.[t.id];
          return <button key={t.id} type="button" data-tab={t.id} aria-label={t.label} onClick={() => d.go(t.id)}
            className={cn("rb-hubrow dk-press dk-lift dk-spot dk-glass group relative isolate flex items-center gap-3 overflow-hidden rounded-[24px] border border-line p-4 text-left shadow-card animate-[dk-rise_420ms_var(--ease-out)_both] hover:border-faint/40 @xl:p-5", d.tabs.length % 2 && k === d.tabs.length - 1 && "@2xl:col-span-2")} style={{ animationDelay: `${120 + k * 60}ms` }}>
            <span aria-hidden="true" className="pointer-events-none absolute -right-4 -bottom-6 -z-10 text-line transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110 [&_svg]:size-24 [&_svg]:stroke-[1.2]"><I /></span>
            <span className="dk-ico grid size-12 shrink-0 place-items-center rounded-lg bg-raised text-sub ring-1 ring-inset ring-line transition-colors group-hover:text-accent [&_svg]:size-5"><I /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2"><b className="text-[16px] font-bold">{t.label}</b>{n !== undefined ? <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] font-semibold text-sub tabular-nums">{String(n)}</span> : null}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-sub">{DESC[t.id] ?? t.desc ?? ""}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-faint transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>; })}</div>
      </section>

      {/* 최근 기록: 메인 홈 '최근 기록' 결. 늘 자리를 두고, 없으면 원래 안내 한 줄 */}
      <Card className="dk-spot rounded-[24px] p-4 animate-[dk-rise_420ms_var(--ease-out)_both] @xl:p-5" aria-label="최근 기록" style={{ animationDelay: "420ms" }}>
        <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-base font-bold">최근 기록</h2><p className="text-xs text-faint">이 채팅에서 가장 최근에 쌓인 기억 {m?.recent?.length ? `${m.recent.length}개` : ""}</p></div>
          {m?.recent?.length ? <Button size="sm" variant="ghost" onClick={() => d.go("memory")}>전체 보기<ChevronRight /></Button> : null}</div>
        {m?.recent?.length ? <ul className="flex flex-col">{m.recent.map((r, i) => (
          <li key={i} className="flex list-none items-baseline gap-2 border-t border-line py-2.5 first:border-t-0 first:pt-0 animate-[dk-rise_360ms_var(--ease-out)_both]" style={{ animationDelay: `${480 + i * 50}ms` }}>
            <i className="size-1.5 shrink-0 translate-y-[-2px] rounded-full bg-accent" aria-hidden="true" />
            <span className="min-w-0 flex-1 text-sm"><b>{r.who}</b> <span className="text-sub">{r.act ?? ""}</span></span>
            {r.ms && d.hhmm ? <small className="shrink-0 text-xs tabular-nums text-faint">{d.hhmm(r.ms)}</small> : null}
          </li>))}</ul>
          : <p className="rounded-2xl bg-raised/50 px-4 py-5 text-center text-sm text-sub ring-1 ring-inset ring-line">{!m ? "불러오는 중이에요." : m.cur ? "아직 쌓인 기록이 없어요. 기억을 켜고 대화하면 여기에 모여요." : "채팅을 열면 그 채팅의 최근 기록이 보여요."}</p>}
      </Card>
    </Frame>);
}
