/** @jsxRuntime automatic */
// 장기 기억 홈 새 UI(12-20 애드온 리뉴얼 1번, 시안). 데이터·동작은 장기기억 애드온(mhome.js)이 만들어 넘기고(model), 여기선 그리기만.
// 저장·분석·창 열기는 모두 model의 함수(옛 화면과 같은 함수) → 저장 값·동작은 그대로. 폰(창 너비 640 미만)·PC를 함께.
// 구성: 머리(지금 채팅 + 사용 스위치) → 상태 카드(상태 점·숫자 4·기록 막대·할 일 줄) → 칸(한눈에 · 위키 · 설정)
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookOpen, Brain, ChevronRight, CircleHelp, Clock, GitBranch, Globe, Image, List, MessageSquare, Network, Pencil, Search, Sparkles, TriangleAlert, UserRound } from "lucide-react";
import { Badge, BorderGlow, Button, Card, EmptyState, NumberTicker, Switch, Tabs, TabPanel, cn, useStagger } from "../../../../ui-kit/index.js";
import { SettingsScreen } from "../settings/SettingsScreen.jsx";

const ICON = { list: <List />, edit: <Pencil />, split: <GitBranch />, image: <Image />, message: <MessageSquare />, sparkle: <Sparkles />, search: <Search />, alert: <TriangleAlert />,
  help: <CircleHelp />, globe: <Globe />, clock: <Clock />, network: <Network />, character: <UserRound />, book: <BookOpen />, brain: <Brain /> };
const DOT = { on: "bg-ok", prep: "bg-accent", off: "bg-faint", err: "bg-bad" };
const STATE = { on: "사용 중", prep: "준비", off: "꺼짐", err: "멈춤" };
const TODO_TONE = { off: "text-sub", err: "text-bad", warn: "text-warn", info: "text-accent", ok: "text-ok" };

function Avatar({ name, hue, size = "size-10" }) {
  return <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-full font-bold text-white", size)}
    style={{ background: `linear-gradient(140deg, hsl(${hue} 62% 62%), hsl(${(hue + 28) % 360} 58% 46%))` }}>{[...String(name)][0] ?? "?"}</span>;
}
function PersonCard({ p }) {
  return (
    <button type="button" onClick={p.open} title={p.sum || p.name} data-enter=""
      className="dk-press dk-glass group flex min-w-0 items-center gap-3 rounded-xl border border-line p-3 text-left hover:border-faint/40">
      <Avatar name={p.name} hue={p.hue} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1.5"><b className="truncate text-sm font-semibold">{p.name}</b><small className="truncate text-xs text-faint">{p.label}</small></span>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-raised" role="img" aria-label={`호감 ${p.aff}`}>
          <i className="block h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, p.aff))}%` }} />
        </span>
      </span>
      <span className="w-7 shrink-0 text-right text-xs font-semibold tabular-nums text-sub">{p.aff}</span>
    </button>);
}
function Tile({ t }) {
  return (
    <button type="button" id={t.id} onClick={t.open} data-enter="" title={t.sub}
      className={cn("dk-press group relative flex flex-col items-center gap-2 rounded-xl px-2 pt-3 pb-2.5 text-center hover:bg-raised/70", t.off && "opacity-55")}>
      <span className="grid size-11 place-items-center rounded-[14px] bg-accent/12 text-accent transition-transform duration-200 group-hover:-translate-y-0.5 [&_svg]:size-5">{ICON[t.icon] ?? <Sparkles />}</span>
      <span className="line-clamp-2 text-xs font-semibold leading-tight [word-break:keep-all]">{t.name}</span>
      {t.badge ? <span className="absolute top-1.5 right-2 min-w-5 rounded-full bg-bad px-1.5 text-[10.5px] font-bold leading-5 text-white tabular-nums">{t.badge}</span> : null}
    </button>);
}
function Row({ r }) {
  return (
    <button type="button" id={r.id} onClick={r.open} data-enter="" className={cn("dk-press flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-raised/60", r.off && "opacity-60")}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/12 text-accent [&_svg]:size-4.5">{ICON[r.icon] ?? <Sparkles />}</span>
      <span className="min-w-0 flex-1"><b className="block text-sm font-semibold">{r.name}</b><span className="block truncate text-xs text-sub">{r.sub}</span></span>
      <ChevronRight className="size-4 shrink-0 text-faint" />
    </button>);
}
const Head = ({ children, right }) => <div className="flex items-center justify-between gap-2 px-1"><h3 className="flex items-center gap-2 text-xs font-semibold text-sub"><span aria-hidden="true" className="h-3 w-[3px] rounded-full bg-accent opacity-80" />{children}</h3>{right}</div>;
const List_ = ({ children }) => <div className="dk-glass divide-y divide-line overflow-hidden rounded-xl border border-line">{children}</div>;

export function MemHome({ ctx, model: M0, settingsActions }) {
  const M = M0;
  const root = useRef(null), [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setNarrow(el.clientWidth > 0 && el.clientWidth < 640);
    read(); const ro = new ResizeObserver(read); ro.observe(el); return () => ro.disconnect();
  }, []);
  const [tab, setTab] = useState(M.tab ?? "glance");
  const pick = (t) => { setTab(t); M.onTab?.(t); };
  const box = useRef(null);
  useStagger(box, [tab], { step: 24, max: 14, duration: 280 });
  const [on, setOn] = useState(M.on);
  // 지난 대화 분석 진행: 애드온이 옛 진행 표시(progressEl)를 갱신하면 글만 읽어 온다
  const [prog, setProg] = useState("");
  useEffect(() => {
    const el = M.progressEl; if (!el) return;
    const read = () => setProg(el.textContent.replace(/\s+/g, " ").trim());
    read(); const mo = new MutationObserver(read); mo.observe(el, { subtree: true, childList: true, characterData: true, attributes: true }); return () => mo.disconnect();
  }, [M.progressEl]);
  const flip = (v) => { setOn(v); Promise.resolve(M.setOn(v)).catch(() => setOn(!v)); };

  if (M.empty) return (
    <div ref={root} className="@container mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-8">
      <header><p className="text-sm text-sub">장기 기억</p><h1 className="text-xl font-extrabold tracking-[-0.03em]">열린 채팅이 없어요</h1></header>
      <EmptyState icon={<Brain />} title="채팅을 열면 그 채팅의 기억을 보여 줘요" desc="설정은 채팅 없이도 바꿀 수 있어요." action={M.otherChats ? <Button size="sm" variant="secondary" onClick={M.otherChats}>다른 채팅 보기</Button> : null} />
      <SettingsScreen ctx={ctx} actions={settingsActions} groups={["memory", "devices", "cache"]} embedded />
    </div>);

  const s = M.status;
  return (
    <div ref={root} className="@container mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-8">
      {/* 머리: 지금 채팅 + 이 채팅에서 사용 */}
      <header className="flex flex-wrap items-end justify-between gap-3" data-enter="">
        <div className="min-w-0">
          <p className="text-sm text-sub">장기 기억 · 지금 채팅</p>
          <h1 className="truncate text-xl font-extrabold tracking-[-0.03em]">{M.bot}<span className="font-semibold text-sub"> · {M.chat}</span></h1>
        </div>
        <label className="flex items-center gap-2.5 rounded-full border border-line bg-raised py-1.5 pr-1.5 pl-3.5 text-sm font-medium">이 채팅에서 사용<Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" /></label>
      </header>

      {/* 상태 카드 */}
      <Card className="relative overflow-hidden" data-enter="">
        <BorderGlow width={1.5} />
        <div className="flex flex-col gap-4 p-4 md:p-5">
          <div className="flex items-start gap-3">
            <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", DOT[s.kind], s.kind === "on" && "shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-ok)_22%,transparent)]")} aria-hidden="true" />
            <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><b className="text-sm">{STATE[s.kind]}</b>{M.backendNote ? <Badge tone="neutral">{M.backendNote}</Badge> : null}</div>
              <p className="text-sm text-sub">{s.text}</p></div>
          </div>
          <div className={cn("grid gap-2", narrow ? "grid-cols-2" : "grid-cols-4")}>
            {M.nums.map((n) => (
              <div key={n.key} data-num={n.key} className="rounded-xl bg-raised/70 px-3 py-2.5">
                <small className="block text-xs text-faint">{n.label}</small>
                <b className={cn("block text-xl font-extrabold tabular-nums tracking-[-0.02em]", n.key === "todo" && n.n > 0 && "text-accent")}><NumberTicker value={n.n} /></b>
              </div>))}
          </div>
          {M.usage?.length ? (
            <div className="flex h-2 overflow-hidden rounded-full bg-raised" role="img" aria-label={M.usage.map((u) => `${u.label} ${u.n}`).join(", ")} title={M.usage.map((u) => `${u.label} ${u.n}`).join(" · ")}>
              {M.usage.map((u, i) => <i key={u.key} className="h-full" style={{ flex: u.n, background: `color-mix(in srgb, var(--color-accent) ${100 - i * 16}%, var(--color-raised))` }} />)}
            </div>) : null}
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
            <span className={cn("min-w-0 flex-1 text-sm", TODO_TONE[M.todo.kind])}>{M.todo.text}</span>
            {M.todo.act ? <Button size="sm" variant={M.todo.act.primary === false ? "secondary" : "primary"} id="rb-mem-analyze" onClick={M.todo.act.run}><Sparkles />{M.todo.act.label}</Button> : null}
          </div>
          {prog ? <p className="rounded-lg bg-accent/10 px-3 py-2 text-xs text-accent" aria-live="polite">{prog}</p> : null}
          {M.notice ? <p className="rounded-lg bg-warn/10 px-3 py-2 text-xs text-warn">{M.notice}</p> : null}
        </div>
      </Card>

      {/* 칸 */}
      <Tabs value={tab} onValueChange={pick} items={[{ value: "glance", label: "한눈에" }, { value: "wiki", label: "위키" }, { value: "set", label: "설정" }]}>
        <div ref={box}>
          <TabPanel value="glance">
            <div className={cn("grid gap-5", !narrow && "grid-cols-[minmax(0,1fr)_minmax(0,320px)]")}>
              <div className="flex min-w-0 flex-col gap-3">
                <Head right={M.openRelmap ? <button type="button" className="text-xs font-medium text-accent hover:underline" onClick={M.openRelmap}>관계도 →</button> : null}>인물</Head>
                {M.people.length ? <div className={cn("grid gap-2", narrow ? "grid-cols-1" : "grid-cols-2")}>{M.people.slice(0, narrow ? 4 : 6).map((p) => <PersonCard key={p.name} p={p} />)}</div>
                  : <p className="px-1 text-sm text-faint">인물이 쌓이면 여기에 보여요.</p>}
                {M.goals?.length ? <><Head right={M.openGoals ? <button type="button" className="text-xs font-medium text-accent hover:underline" onClick={M.openGoals}>모두 보기 →</button> : null}>인물들이 노리는 것</Head>
                  <List_>{M.goals.map((g, i) => <div key={i} className="flex gap-2 px-4 py-2.5 text-sm" data-enter=""><b className="shrink-0">{g.who}</b><span className="min-w-0 text-sub">{g.text}</span></div>)}</List_></> : null}
                {M.behind?.length ? <><Head right={M.openBehind ? <button type="button" className="text-xs font-medium text-accent hover:underline" onClick={M.openBehind}>모두 보기 →</button> : null}>{M.behindTitle ?? "그동안 뒤에서는"}</Head>
                  <List_>{M.behind.map((b, i) => <p key={i} className="px-4 py-2.5 text-sm text-sub" data-enter="">{b}</p>)}</List_></> : null}
                <Head right={M.openRecords ? <button type="button" className="text-xs font-medium text-accent hover:underline" onClick={M.openRecords}>전체 →</button> : null}>최근 기록</Head>
                {M.recent.length ? <List_>{M.recent.map((r, i) => (
                  <div key={r.id ?? i} className="flex items-start gap-3 px-4 py-2.5" data-enter="">
                    <div className="min-w-0 flex-1 text-sm"><b>{r.who}</b> <span className="text-sub">{r.act}</span><small className="block text-xs text-faint">{r.at}</small></div>
                    {r.grade ? <Badge tone="accent">{r.grade}</Badge> : null}
                    {r.edit ? <button type="button" data-rec-edit={r.id} onClick={r.edit} className="shrink-0 text-xs text-faint hover:text-accent">수정</button> : null}
                  </div>))}</List_> : <p className="px-1 text-sm text-faint">아직 쌓인 기록이 없어요.</p>}
              </div>
              <div className="flex min-w-0 flex-col gap-3">
                <Head>도구</Head>
                <div className="dk-glass grid grid-cols-4 gap-1 rounded-xl border border-line p-2 @lg:grid-cols-4">{M.tools.map((t) => <Tile key={t.id ?? t.name} t={t} />)}</div>
                {M.quick?.length ? <><Head>빠른 설정</Head>
                  <List_>{M.quick.map((q) => <QuickRow key={q.title} q={q} />)}</List_></> : null}
              </div>
            </div>
          </TabPanel>
          <TabPanel value="wiki">
            <div className="flex flex-col gap-4">
              <button type="button" id="rb-mem-go-wiki" onClick={M.wiki.open} data-enter=""
                className="dk-press group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-line bg-accent/10 p-4 text-left hover:bg-accent/15">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-ink shadow-card [&_svg]:size-6"><BookOpen /></span>
                <span className="min-w-0 flex-1"><b className="block text-base font-bold">인물 위키 열기</b><span className="block text-sm text-sub">{M.wiki.sub}</span></span>
                <ChevronRight className="size-5 text-accent transition-transform group-hover:translate-x-0.5" />
              </button>
              <div className="dk-glass grid grid-cols-3 gap-1 rounded-xl border border-line p-2 @md:grid-cols-5">{M.entrances.map((t) => <Tile key={t.id ?? t.name} t={t} />)}</div>
              <Head>인물 {M.people.length}명</Head>
              {M.people.length ? <div className={cn("grid gap-2", narrow ? "grid-cols-1" : "grid-cols-2 @3xl:grid-cols-3")}>{M.people.map((p) => <PersonCard key={p.name} p={p} />)}</div>
                : <p className="px-1 text-sm text-faint">인물이 쌓이면 여기에 보여요.</p>}
            </div>
          </TabPanel>
          <TabPanel value="set">
            <div className="flex flex-col gap-4">
              <SettingsScreen ctx={ctx} actions={settingsActions} groups={["memory", "devices", "cache"]} embedded />
              {M.onlyHere?.length ? <><Head>장기 기억 화면에만 있는 것</Head><List_>{M.onlyHere.map((r) => <Row key={r.name} r={r} />)}</List_></> : null}
            </div>
          </TabPanel>
        </div>
      </Tabs>
    </div>);
}
function QuickRow({ q }) {
  const [v, setV] = useState(q.on);
  return (
    <div className="flex items-center gap-3 px-4 py-2.5" data-enter="">
      <span className="min-w-0 flex-1 text-sm">{q.title}</span>
      <Switch checked={v} onCheckedChange={(x) => { setV(x); Promise.resolve(q.set(x)).catch(() => setV(!x)); }} aria-label={q.title} />
    </div>);
}
