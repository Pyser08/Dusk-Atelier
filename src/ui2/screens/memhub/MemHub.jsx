/** @jsxRuntime automatic */
// 홈 › 기억 › 개요(12-21 시안): 원래 sectionhome.js drawMemory의 글·값을 빠짐없이 메인 홈 결로.
//   2안(12-21): 원래(상태 줄 → 2×2 칸 → 기록 목록)와 배치부터 다르게.
//   왼쪽 '이 채팅' 한 장(이름·숫자 두 개·최근 기록 줄기·지난 대화 분석) | 오른쪽 '기억 기능'(장기 기억 큰 칸 + 나머지 넷을 한 묶음 목록). 폰은 위아래로.
import { Brain, ChevronRight, Network, Split, SlidersHorizontal, Sparkles, LayoutGrid, History, ArrowUpRight, Power, MessageCircle, BookOpen, Check } from "lucide-react";
import { Badge, Button, Card, NumberTicker, Skeleton, cn } from "../../../../ui-kit/index.js";

const ICON = { memory: Brain, relmap: Network, branches: Split, cocoa: SlidersHorizontal, cards: Sparkles };
// 칸마다 무엇을 하는 곳인지 한 줄(원래 MDESC 그대로) + 개수 칩이 무엇을 센 것인지
const DESC = { memory: "응답마다 인물별 기억을 쌓고 필요할 때 꺼내요.", relmap: "인물 사이 거리·관계를 한눈에 봐요.", branches: "분기한 채팅을 나무로 보고 호감을 비교해요.", cocoa: "AI에게 줄 추가 지침(스킬)을 켜고, 코코아전트 스킬을 그대로 가져와요.", cards: "기억을 카드로 만들어 새 봇으로 이어 가요." };

// 처음 보는 사람용: 칸마다 '이럴 때 열어요' 한 줄(원래 도움말·둘러보기 글에서 뽑음)
const WHEN = { memory: "봇이 예전 일을 잊을 때, 인물·세계 정보를 보거나 고칠 때", relmap: "등장인물이 많아 누가 누구와 가까운지 헷갈릴 때", branches: "채팅을 분기해 여러 갈래로 진행했을 때 · AI를 부르지 않아요", cocoa: "AI 응답의 방향을 지침으로 잡고 싶을 때 · 별도 AI 호출 없음", cards: "마음에 드는 인물·이야기를 새 봇으로 이어 가고 싶을 때 · 장기 기억이 필요해요" };

// 처음이라면: 세 걸음. 이 채팅에서 이미 된 걸음은 체크로 보여 준다
function Steps({ m, go }) {
  const done = [!!(m?.cur && m.on), !!(m?.cur && m.total > 0), false];
  const S = [[Power, "장기 기억 켜기", "장기 기억 화면 맨 위에서 이 채팅의 기억을 켜요."], [MessageCircle, "평소처럼 대화", "응답할 때마다 기억이 저절로 쌓여요."], [BookOpen, "위키에서 확인", "쌓인 기억을 인물·세계별로 보고 고쳐요."]];
  return (
    <section aria-label="처음이라면" className="rounded-[24px] border border-line bg-[var(--d-surface)] p-4 shadow-card animate-[dk-rise_420ms_var(--ease-out)_both] @xl:p-5" style={{ animationDelay: "40ms" }}>
      <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-bold">처음이라면 이렇게 시작해요</h2>
        <Button size="sm" variant="ghost" onClick={() => go("memory")}>장기 기억 열기<ChevronRight /></Button></div>
      <ol className="grid gap-2 @2xl:grid-cols-3">{S.map(([I, t, x], i) => (
        <li key={t} className={cn("flex list-none items-start gap-3 rounded-2xl px-3 py-2.5 ring-1 ring-inset", done[i] ? "bg-raised/40 ring-line" : "bg-accent-soft/60 ring-accent/20")}>
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-bold", done[i] ? "bg-[var(--d-surface)] text-ok ring-1 ring-inset ring-line" : "bg-accent text-[var(--d-accent-ink)]")}>{done[i] ? <Check className="size-4" /> : i + 1}</span>
          <span className="min-w-0"><b className="flex items-center gap-1.5 text-[14px]"><I className="size-3.5 text-faint" />{t}{done[i] ? <small className="text-[11px] font-semibold text-ok">이 채팅은 됐어요</small> : null}</b>
            <span className="block text-[12.5px] leading-snug text-sub">{x}</span></span>
        </li>))}</ol>
    </section>);
}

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
        <div><h1 className="text-xl font-extrabold tracking-[-0.03em]">기억</h1>
          <p className="mt-1 text-sm text-sub">봇이 지난 대화를 잊지 않게 돕는 기능을 모아 둔 곳이에요.</p></div>
        <p className="shrink-0 text-xs text-faint">기능 {d.tabs.length}가지</p>
      </header>

      <Steps m={m} go={d.go} />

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
          {m?.cur ? <p className="mt-0.5 text-xs text-faint">{on ? "응답할 때마다 새 기억이 쌓이고 있어요." : "꺼져 있어서 새 기억이 쌓이지 않아요. 장기 기억 화면에서 켤 수 있어요."}</p> : null}

          {m?.cur ? <div className="mt-5 grid grid-cols-2 divide-x divide-line rounded-2xl bg-raised/60 py-3 ring-1 ring-inset ring-line">
            {[["쌓인 기억", m.total, "건", "봇이 기억해 둔 일"], ["기억하는 인물", m.people ?? 0, "명", "기억이 있는 등장인물"]].map(([k, n, u, x]) => (
              <div key={k} className="flex flex-col items-center gap-0.5">
                <span className="text-[28px] font-extrabold leading-none tracking-[-0.04em]"><NumberTicker value={Number(n) || 0} /><small className="ml-0.5 text-sm font-semibold text-sub">{u}</small></span>
                <span className="text-xs font-semibold text-sub">{k}</span><span className="text-[11px] text-faint">{x}</span></div>))}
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

          {m?.cur ? <div className="mt-5"><Button variant="secondary" onClick={d.analyze} className="w-full"><History />지난 대화 분석</Button>
              <p className="mt-1.5 text-center text-[11.5px] text-faint">기억을 켜기 전 대화도 한꺼번에 읽어 기억으로 만들어요 · AI 호출이 들어요</p></div>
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
              <span><span className="flex flex-wrap items-center gap-2"><b className="text-lg font-extrabold tracking-[-0.02em]">{hero.label}</b><span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-[var(--d-accent-ink)]">여기서 시작</span>{n !== undefined ? <span className="rounded-full bg-[var(--d-surface)] px-2 py-0.5 text-[11px] font-semibold text-accent tabular-nums">{String(n)}</span> : null}</span>
                <span className="mt-1 block text-[13px] leading-relaxed text-sub">{DESC[hero.id] ?? hero.desc ?? ""}</span>
                {WHEN[hero.id] ? <span className="mt-2 block text-[12px] text-faint"><b className="font-semibold text-sub">이럴 때</b> · {WHEN[hero.id]}</span> : null}</span>
            </button>; })() : null}

          <Card className="overflow-hidden rounded-[24px] p-1.5 animate-[dk-rise_420ms_var(--ease-out)_both]" style={{ animationDelay: "160ms" }}>
            <p className="px-3.5 pt-2.5 pb-1 text-xs font-semibold text-faint">필요할 때 여는 기능 · 눌러서 열어요</p>
            {rest.map((t, k) => { const I = ICON[t.id] ?? LayoutGrid, n = d.counts?.[t.id];
              return <button key={t.id} type="button" data-tab={t.id} aria-label={t.label} onClick={() => d.go(t.id)}
                className="rb-hubrow dk-press group relative flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors hover:bg-raised/70 animate-[dk-rise_360ms_var(--ease-out)_both]" style={{ animationDelay: `${220 + k * 50}ms` }}>
                {k ? <i aria-hidden="true" className="absolute -top-px right-3.5 left-[64px] h-px bg-line" /> : null}
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-raised text-sub ring-1 ring-inset ring-line transition-colors group-hover:text-accent [&_svg]:size-[18px]"><I /></span>
                <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><b className="text-[15px] font-bold">{t.label}</b>{n !== undefined ? <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] font-semibold text-sub tabular-nums">{String(n)}</span> : null}</span>
                  <span className="block text-[13px] leading-snug text-sub">{DESC[t.id] ?? t.desc ?? ""}</span>
                  {WHEN[t.id] ? <span className="mt-0.5 block text-[12px] leading-snug text-faint"><b className="font-semibold text-sub">이럴 때</b> · {WHEN[t.id]}</span> : null}</span>
                <ChevronRight className="size-4 shrink-0 text-faint transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>; })}
          </Card>
        </section>
      </div>
    </Frame>);
}
