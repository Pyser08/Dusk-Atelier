/** @jsxRuntime automatic */
// 새 홈(UI 리뉴얼). 정보·동작은 src/ui/homedata.js(옛 홈과 같이 씀), 팝업은 옛 창을 그대로 연다(actions).
// 옮긴 차례는 HandOff/ui-elements/home.md. 지금: 1차(머리·바로가기·숫자·최근 기록·이어서 하기·발).
import { useEffect, useRef, useState } from "react";
import { Brain, Bug, ChevronRight, CircleAlert, CircleHelp, Database, History, Layers, Network, Send, Upload, Users, Wrench } from "lucide-react";
import { QuickSettings } from "./QuickSettings.jsx";
import { CacheBox } from "./CacheBox.jsx";
import { DomCard } from "./DomCard.jsx";
import { AddonBox } from "./AddonBox.jsx";
import { Badge, Button, Card, EmptyState, NumberTicker, Skeleton, Switch, cn, useStagger, CoverFlow, BorderBeam } from "../../../../ui-kit/index.js";

const TONE = { on: "ok", prep: "accent", off: "neutral", err: "bad" };
const TONE_LABEL = { on: "사용 중", prep: "준비", off: "꺼짐", err: "멈춤" };

function Tile({ icon, title, desc, onClick, id, wide }) {
  return (
    <button type="button" id={id} onClick={onClick}
      data-enter="" className={cn("dk-press dk-lift dk-spot dk-glass group flex items-center gap-3 rounded-lg border border-line p-4 text-left shadow-card hover:border-faint/40", wide && "sm:col-span-2")}>
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-raised text-sub ring-1 ring-inset ring-line group-hover:text-accent transition-colors [&_svg]:size-5">{icon}</span>
      <span className="min-w-0 flex-1"><b className="block text-[15px] font-bold">{title}</b><span className="block text-xs text-sub">{desc}</span></span>
      <ChevronRight className="size-4 shrink-0 text-faint transition-transform duration-150 group-hover:translate-x-0.5" />
    </button>
  );
}
// 숫자 한 칸: 아이콘·큰 숫자·이름·한 줄 풀이. '확인할 것'이 있으면 그 칸만 포인트 색.
function Num({ label, value, icon, note, hot }) {
  return (
    <div className="group relative flex flex-col gap-2 overflow-hidden p-4">
      <span className={cn("grid size-8 place-items-center rounded-md ring-1 ring-inset ring-line [&_svg]:size-4", hot ? "bg-accent-soft text-accent" : "bg-raised text-sub")}>{icon}</span>
      <div className="flex items-baseline gap-1.5">
        <NumberTicker value={value} className={cn("text-[32px] leading-none font-bold tracking-[-0.04em] tabular-nums", hot && "text-accent")} />
        {hot ? <i className="dk-ping" aria-hidden="true" /> : null}
      </div>
      <div className="flex flex-col"><b className="text-sm font-semibold">{label}</b><span className="text-xs text-faint">{note}</span></div>
      <span aria-hidden="true" className="pointer-events-none absolute -right-3 -bottom-4 text-line transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110 [&_svg]:size-20">{icon}</span>
    </div>
  );
}
const Head = ({ children, right }) => <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-base font-bold">{children}</h2>{right}</div>;

export function Home({ ctx, act }) {
  const [d, setD] = useState(null), [allOn, setAllOn] = useState(null);
  const load = () => act.data().then((x) => { setD(x); setAllOn(x.globalOn); });
  useEffect(() => { load(); }, []);
  const [cards, setCards] = useState({});   // 안내 카드(옛 카드 요소)
  const loadCards = () => act.notices(() => loadCards()).then(setCards).catch(() => setCards({}));
  useEffect(() => { loadCards(); }, []);   // eslint-disable-line
  const box = useRef(null);
  useStagger(box, []);                       // 처음 열 때 차례로
  useStagger(box, [!!d], { step: 30, max: 12, kf: [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }] });   // 정보가 채워질 때 숫자·목록

  return (
    <div ref={box} className="@container mx-auto w-full max-w-6xl p-4 md:p-8">
      <div className="grid items-start gap-6 @4xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-6">
      {/* 머리: 지금 열린 채팅 + 장기 기억 상태 */}
      <header className="flex flex-col gap-4" data-enter="">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-sub">지금 열린 채팅</p>
            {d ? <h1 className="truncate text-xl font-extrabold tracking-[-0.03em]">{d.title}</h1> : <Skeleton className="mt-1 h-8 w-60" />}
          </div>
          <Button variant="secondary" size="sm" id="rb-home-edit" disabled title="2·5차에서 옮겨요">홈 꾸미기</Button>
        </div>
        <Card role="button" tabIndex={0} aria-label="장기 기억 상태" onClick={(e) => { if (!e.target.closest("button,[role=switch]")) ctx.go("memory"); }}
          onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button,[role=switch]")) { e.preventDefault(); ctx.go("memory"); } }}
          className="dk-spot flex cursor-pointer flex-wrap items-center gap-3 p-4 hover:border-faint/40">
          {d?.status.kind === "on" ? <BorderBeam size={90} duration={6} width={1.5} /> : null}
          <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-raised text-accent ring-1 ring-inset ring-line"><Brain className="size-6" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2"><b className="text-sm">장기 기억</b>{d?.status.kind === "on" ? <i className="dk-ping" aria-hidden="true" /> : null}{d ? <Badge tone={TONE[d.status.kind]}>{TONE_LABEL[d.status.kind]}</Badge> : null}</div>
            {d ? <p className="text-sm text-sub">{d.status.text}</p> : <Skeleton className="mt-1 h-4 w-72" />}
          </div>
          {allOn !== null && allOn !== undefined ? (
            <div className="flex flex-col items-end gap-1 max-sm:w-full max-sm:items-start">
              <label className="flex items-center gap-2 text-sm">모든 채팅<Switch checked={allOn} aria-label="장기 기억 (모든 채팅)"
                onCheckedChange={async (v) => { setAllOn(v); const ok = await act.setAll(d.s, v); if (!ok) setAllOn(!v); load(); }} /></label>
              <small className="max-w-72 text-xs text-faint sm:text-right">{allOn ? act.hint.on : act.hint.off}</small>
            </div>
          ) : null}
        </Card>
      </header>

      {cards.top ? <DomCard key={cards.top.id + (cards.top.textContent.length)} el={cards.top} /> : null}

      {/* 바로가기 */}
      <CoverFlow data-enter="" items={[
        { id: "rb-home-import", icon: <Upload />, title: "가져오기", desc: "봇·모듈·파일 가져오기", onClick: () => ctx.legacy.open() },
        { id: "rb-home-memory", icon: <Brain />, title: "기억", desc: "장기 기억·기억 카드·코코아", onClick: () => ctx.go("memory-home") },
        ...(act.manageLive ? [{ id: "rb-home-manage", icon: <Layers />, title: "관리", desc: "캐릭터·모듈·플러그인", onClick: () => ctx.go("manage-home") }] : []),
        { id: "rb-home-work", icon: <Wrench />, title: "작업실", desc: "프로바이더·AI 봇 제작·도구", onClick: () => ctx.go("work-home") },
        { id: "rb-home-bug", icon: <Bug />, title: "버그 신고 · 기능 건의", desc: "문제나 바라는 기능을 바로 알려 주세요 · 보낼 내용은 먼저 보여 드려요", onClick: () => act.bug() },
      ]} start={1} />

      {cards.disc ? <DomCard key={cards.disc.dataset.discover} el={cards.disc} /> : null}

      {/* 숫자(열린 채팅이 있을 때만) */}
      {d?.nums ? (
        <section aria-label="이 채팅 숫자" data-enter="" className="dk-spot dk-depth grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-4 [&>*]:border-line max-md:[&>*:nth-child(-n+2)]:border-b [&>*:not(:first-child)]:md:border-l max-md:[&>*:nth-child(even)]:border-l">
          <Num label="저장된 기억" value={d.nums.n1} icon={<Database />} note="이 채팅에 쌓인 기억" /><Num label="이번에 넣음" value={d.nums.n2} icon={<Send />} note="마지막 요청에 넣은 기억" /><Num label="인물" value={d.nums.n3} icon={<Users />} note="기억하고 있는 사람" /><Num label="확인할 것" value={d.nums.n4} icon={<CircleAlert />} note={d.nums.n4 ? "살펴볼 게 있어요" : "모두 확인했어요"} hot={d.nums.n4 > 0} />
        </section>
      ) : null}

      <div className="grid gap-3 md:grid-cols-5">
        {/* 최근 기록 */}
        <Card className="dk-lift dk-spot p-4 md:col-span-3" aria-label="최근 기록" data-enter="">
          <Head right={d?.recent.length ? <Button size="sm" variant="ghost" id="rb-home-recall" onClick={() => act.openWiki(d, "")}>전체 보기</Button> : null}>최근 기록</Head>
          {!d ? <div className="flex flex-col gap-2"><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-3/5" /></div>
            : d.recent.length ? (
              <ul className="flex flex-col">{d.recent.map((r, i) => (
                <li key={i} className="flex items-baseline gap-2 border-t border-line py-2 first:border-t-0 first:pt-0">
                  <i className="size-1.5 shrink-0 translate-y-[-2px] rounded-full bg-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1 text-sm"><b>{r.who}</b> <span className="text-sub">{r.act}</span></span>
                  <small className="shrink-0 text-xs tabular-nums text-faint">{act.hhmm(r.ms)}</small>
                </li>))}
              </ul>
            ) : <EmptyState title="아직 기록이 없어요" desc="채팅을 이어 가면 여기에 쌓여요." />}
        </Card>
        {/* 이어서 하기 */}
        <Card className="dk-lift dk-spot p-4 md:col-span-2" aria-label="이어서 하기" data-enter="">
          <Head>이어서 하기</Head>
          <div className="flex flex-wrap gap-2">
            {(d?.whoRecent ?? []).map((n) => <Button key={n} size="sm" onClick={() => act.openWiki(d, n)}>{n} 인물 위키</Button>)}
            {d?.canAnalyze ? <Button size="sm" id="rb-home-analyze" onClick={() => act.openMemHome()}>지난 대화 분석</Button> : null}
            <Button size="sm" id="rb-home-import2" onClick={() => ctx.legacy.open()}>봇·모듈 가져오기</Button>
            {act.provider ? <Button size="sm" variant="ghost" id="rb-home-prov" onClick={() => ctx.go("provider")}><Network />AI 연결·캐시 설정</Button> : null}
          </div>
        </Card>
      </div>

      </div>
      <aside aria-label="빠른 설정 칸" className="@4xl:sticky @4xl:top-4 @4xl:max-h-[calc(100vh-2rem)] @4xl:overflow-y-auto @4xl:pb-2 [scrollbar-width:thin]" data-enter=""><div className="flex flex-col gap-8"><QuickSettings ctx={ctx} q={act.quick} />{act.cache ? <CacheBox api={act.cache} /> : null}</div></aside>
      </div>

      {act.addons ? <div className="mt-10"><AddonBox ctx={ctx} x={act.addons} /></div> : null}

      {/* 발 */}
      <footer className="mt-6 flex flex-wrap justify-center gap-2" data-enter="">
        <Button size="sm" variant="ghost" id="rb-home-tour" onClick={() => act.tour()}><CircleHelp />처음 둘러보기</Button>
        <Button size="sm" variant="ghost" onClick={() => act.changelog()}><History />v{ctx.version} · 새로 바뀐 점</Button>
      </footer>
    </div>
  );
}
