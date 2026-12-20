/** @jsxRuntime automatic */
// 장기 기억 홈 새 UI(12-20 애드온 리뉴얼 1번). 시안 2(사용자: '너무 복잡, iOS처럼 필요한 것만'):
//   첫 화면 = 큰 제목 + 상태 카드 한 장(한 줄 요약·사용 스위치·할 일 있을 때만 단추 하나) + 줄 목록 세 묶음(인물 · 보기 · 설정·도구).
//   숫자 칸·기록 막대·노리는 것·뒤에서·최근 기록·도구 격자·빠른 설정은 한 단계 안(줄을 누르면 밀려 들어오는 화면)으로 옮겼다.
// 데이터·동작은 장기기억 애드온(mhome.js)이 만든 model 그대로 → 저장 값·동작은 옛 화면과 같다. 폰·PC 함께(PC는 가운데 좁은 기둥).
import { useEffect, useRef, useState } from "react";
import { BookOpen, Brain, ChevronLeft, ChevronRight, CircleHelp, Clock, GitBranch, Globe, Image, List, MessageSquare, Network, Pencil, Search, Settings2, Sparkles, TriangleAlert, UserRound, Wrench } from "lucide-react";
import { BorderGlow, Button, Switch, cn, useStagger } from "../../../../ui-kit/index.js";
import { SettingsScreen } from "../settings/SettingsScreen.jsx";

const ICON = { list: <List />, edit: <Pencil />, split: <GitBranch />, image: <Image />, message: <MessageSquare />, sparkle: <Sparkles />, search: <Search />, alert: <TriangleAlert />,
  help: <CircleHelp />, globe: <Globe />, clock: <Clock />, network: <Network />, character: <UserRound />, book: <BookOpen />, brain: <Brain />, set: <Settings2 />, tool: <Wrench /> };
const DOT = { on: "bg-ok", prep: "bg-accent", off: "bg-faint", err: "bg-bad" };
const STATE = { on: "사용 중", prep: "준비됨", off: "꺼짐", err: "멈춤" };

const Avatar = ({ name, hue }) => (
  <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
    style={{ background: `linear-gradient(140deg, hsl(${hue} 62% 62%), hsl(${(hue + 28) % 360} 58% 46%))` }}>{[...String(name)][0] ?? "?"}</span>);
const Ico = ({ i }) => <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-accent/12 text-accent [&_svg]:size-4">{ICON[i] ?? <Sparkles />}</span>;

// iOS 묶음 목록: 제목(작게) + 둥근 상자 + 줄
const Group = ({ title, foot, children }) => (
  <section className="flex flex-col gap-1.5" data-enter="">
    {title ? <h3 className="px-4 text-xs font-medium text-faint">{title}</h3> : null}
    <div className="dk-glass divide-y divide-line overflow-hidden rounded-2xl border border-line">{children}</div>
    {foot ? <p className="px-4 text-xs text-faint">{foot}</p> : null}
  </section>);
function Item({ lead, title, sub, value, onClick, id, off, badge }) {
  return (
    <button type="button" id={id} onClick={onClick} className={cn("dk-press flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-raised/60", off && "opacity-55")}>
      {lead}
      <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{title}</span>{sub ? <span className="block truncate text-xs text-faint">{sub}</span> : null}</span>
      {badge ? <span className="min-w-5 rounded-full bg-bad px-1.5 text-center text-[11px] font-bold leading-5 text-white tabular-nums">{badge}</span> : null}
      {value != null ? <span className="shrink-0 text-sm text-faint tabular-nums">{value}</span> : null}
      <ChevronRight className="size-4 shrink-0 text-faint" />
    </button>);
}
const Person = ({ p }) => <Item lead={<Avatar name={p.name} hue={p.hue} />} title={p.name} sub={p.label} value={`호감 ${p.aff}`} onClick={p.open} />;

export function MemHome({ ctx, model: M, settingsActions }) {
  const [page, setPage] = useState(null);   // null = 첫 화면, 아니면 { id, title }
  // 넓은 화면(창 안 너비 1024px 이상)이면 인물 카드를 6장까지(12-20 사용자: PC 양옆이 휑하다)
  const [wide, setWide] = useState(false);
  useEffect(() => { const el = box.current; if (!el) return; const read = () => setWide(el.clientWidth >= 1024); read(); const ro = new ResizeObserver(read); ro.observe(el); return () => ro.disconnect(); }, [page?.id]);
  const box = useRef(null);
  useStagger(box, [page?.id], { step: 22, max: 10, duration: 260 });
  const [on, setOn] = useState(M.on);
  const flip = (v) => { setOn(v); Promise.resolve(M.setOn(v)).catch(() => setOn(!v)); };
  const [prog, setProg] = useState("");
  useEffect(() => {
    const el = M.progressEl; if (!el) return;
    const read = () => setProg(el.textContent.replace(/\s+/g, " ").trim());
    read(); const mo = new MutationObserver(read); mo.observe(el, { subtree: true, childList: true, characterData: true, attributes: true }); return () => mo.disconnect();
  }, [M.progressEl]);
  const go = (id, title) => setPage({ id, title });
  useEffect(() => { if (page !== undefined) box.current?.scrollIntoView?.({ block: "start" }); }, [page?.id]);   // 들어가고 나올 때 맨 위부터
  const settings = <SettingsScreen ctx={ctx} actions={settingsActions} groups={["memory", "devices", "cache"]} embedded />;

  const shell = (title, body, back) => (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-3 pb-10 md:pt-8">
      {back ? (
        <nav className="-mx-1 flex items-center" data-enter="">
          <button type="button" onClick={back} className="dk-press flex items-center gap-0.5 rounded-lg px-1 py-1 text-[15px] text-accent"><ChevronLeft className="size-5" />장기 기억</button>
        </nav>) : null}
      {title ? <h1 className="px-1 text-[28px] font-extrabold tracking-[-0.03em]" data-enter="">{title}</h1> : null}
      {body}
    </div>);

  if (M.empty) return <div ref={box}>{shell("장기 기억", <><p className="px-1 text-sm text-sub">열린 채팅이 없어요. 채팅을 열면 그 채팅의 기억을 보여 줘요.</p>
    {M.otherChats ? <Group><Item lead={<Ico i="message" />} title="다른 채팅 보기" onClick={M.otherChats} /></Group> : null}{settings}</>)}</div>;

  // ── 한 단계 안 화면들 ──
  if (page) {
    const back = () => setPage(null);
    const body = {
      people: <Group>{M.people.length ? M.people.map((p) => <Person key={p.name} p={p} />) : <p className="px-4 py-3 text-sm text-faint">인물이 쌓이면 여기에 보여요.</p>}</Group>,
      story: <>
        <Group title="숫자">{M.nums.map((n) => <div key={n.key} data-num={n.key} className="flex min-h-12 items-center px-4"><span className="flex-1 text-[15px]">{n.label}</span><b className="tabular-nums">{n.n}</b></div>)}</Group>
        {M.goals?.length ? <Group title="인물들이 노리는 것">{M.goals.map((g, i) => <div key={i} className="px-4 py-2.5 text-sm"><b>{g.who}</b> <span className="text-sub">{g.text}</span></div>)}{M.openGoals ? <Item title="모두 보기" onClick={M.openGoals} /> : null}</Group> : null}
        {M.behind?.length ? <Group title={M.behindTitle ?? "그동안 뒤에서는"}>{M.behind.map((b, i) => <p key={i} className="px-4 py-2.5 text-sm text-sub">{b}</p>)}{M.openBehind ? <Item title="모두 보기" onClick={M.openBehind} /> : null}</Group> : null}
        <Group title="최근 기록">{M.recent.length ? M.recent.map((r, i) => (
          <div key={r.id ?? i} className="flex items-start gap-3 px-4 py-2.5">
            <div className="min-w-0 flex-1 text-sm"><b>{r.who}</b> <span className="text-sub">{r.act}</span><small className="block text-xs text-faint">{r.at}{r.grade ? ` · ${r.grade}` : ""}</small></div>
            {r.edit ? <button type="button" data-rec-edit={r.id} onClick={r.edit} className="shrink-0 text-sm text-accent">수정</button> : null}
          </div>)) : <p className="px-4 py-3 text-sm text-faint">아직 쌓인 기록이 없어요.</p>}
          {M.openRecords ? <Item title="전체 기록 보기" onClick={M.openRecords} /> : null}</Group>
      </>,
      tools: <>
        <Group title="둘러보기">{M.entrances.map((t) => <Item key={t.id} id={t.id} lead={<Ico i={t.icon} />} title={t.name} sub={t.sub} onClick={t.open} off={t.off} />)}</Group>
        <Group title="도구">{M.tools.map((t) => <Item key={t.id ?? t.name} id={t.id} lead={<Ico i={t.icon} />} title={t.name} sub={t.sub} onClick={t.open} badge={t.badge} />)}</Group>
      </>,
      settings: <>{M.quick?.length ? <Group title="자주 바꾸는 것">{M.quick.map((q) => <QuickRow key={q.title} q={q} />)}</Group> : null}
        {settings}
        {M.onlyHere?.length ? <Group title="장기 기억에만 있는 창">{M.onlyHere.map((r) => <Item key={r.name} lead={<Ico i={r.icon} />} title={r.name} onClick={r.open} />)}</Group> : null}</>,
    }[page.id];
    return <div ref={box} key={page.id} className="animate-[dk-push_260ms_var(--ease-out)]">{shell(page.title, body, back)}</div>;
  }

  // ── 첫 화면(시안 4, 12-20 사용자: 1은 복잡, 2·3은 비었다 → 그 사이): 상태 카드(숫자 셋) · 인물 카드(호감·최근 변화 한 줄) ·
  //    최근 기록 세 줄 미리보기 · 바로가기 넷. PC는 두 기둥(왼쪽 인물·기록, 오른쪽 바로가기·노리는 것)
  const s = M.status, people = M.people.length, todo = M.todo;
  const num = (k) => M.nums.find((n) => n.key === k)?.n ?? 0;
  const action = prog ? <p className="rounded-xl bg-accent/12 px-3 py-2 text-xs text-accent" aria-live="polite">{prog}</p>
    : todo.act && todo.kind !== "ok" ? <Button size="sm" variant="primary" id="rb-mem-analyze" onClick={todo.act.run}><Sparkles />{todo.act.label}</Button> : null;
  const quick = [
    { k: "wiki", icon: "book", title: "인물 위키", open: M.wiki.open, id: "rb-mem-go-wiki" },
    { k: "story", icon: "list", title: "이야기", open: () => go("story", "이야기와 기록") },
    { k: "tools", icon: "tool", title: "도구", open: () => go("tools", "도구"), badge: M.tools.find((t) => t.badge)?.badge },
    { k: "set", icon: "set", title: "설정", open: () => go("settings", "설정") },
  ];
  const Stat = ({ label, n, hot }) => (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 border-l border-line pl-3 first:border-l-0 first:pl-0">
      <b className={cn("text-[22px] leading-none font-extrabold tabular-nums tracking-[-0.03em]", hot && "text-accent")}>{n}</b><span className="text-[11px] text-faint">{label}</span>
    </div>);
  const Sec = ({ title, more, onMore, children }) => (
    <section className="flex min-w-0 flex-col gap-2" data-enter="">
      <div className="flex items-baseline justify-between px-1"><h3 className="text-[15px] font-bold tracking-[-0.01em]">{title}</h3>{onMore ? <button type="button" onClick={onMore} className="text-xs font-medium text-accent">{more} ›</button> : null}</div>
      {children}
    </section>);
  const PersonCard = ({ p }) => (
    <button type="button" onClick={p.open} className="dk-press dk-glass flex min-w-0 flex-col gap-2 rounded-2xl border border-line p-3 text-left transition-transform duration-200 hover:-translate-y-0.5">
      <span className="flex items-center gap-2.5">
        <Avatar name={p.name} hue={p.hue} />
        <span className="min-w-0 flex-1"><b className="block truncate text-sm">{p.name}</b><span className="block truncate text-[11px] text-faint">{p.label || "관계 기록 중"}</span></span>
        <span className="text-sm font-bold tabular-nums text-accent">{p.aff}</span>
      </span>
      <span className="block h-1 overflow-hidden rounded-full bg-raised" role="img" aria-label={`호감 ${p.aff}`}><i className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(100, p.aff))}%` }} /></span>
      <span className="line-clamp-2 text-xs leading-relaxed text-sub">{p.sum || "아직 정리된 이야기가 없어요"}</span>
    </button>);
  // 폰: 바로가기 → 인물 → 최근 기록 → 노리는 것. PC(@3xl): 왼쪽 인물, 오른쪽 바로가기·최근 기록·노리는 것
  const tiles = (
    <div className="grid grid-cols-4 gap-2 @3xl:col-start-2 @3xl:row-start-1" data-enter="">
      {quick.map((q) => (
        <button key={q.k} type="button" id={q.id} onClick={q.open} className="dk-press dk-glass relative flex flex-col items-center gap-1.5 rounded-2xl border border-line px-1 py-3 transition-transform duration-200 hover:-translate-y-0.5">
          <span className="grid size-9 place-items-center rounded-xl bg-accent/14 text-accent [&_svg]:size-[18px]">{ICON[q.icon]}</span>
          <span className="text-xs font-semibold">{q.title}</span>
          {q.badge ? <span className="absolute top-1.5 right-1.5 min-w-4 rounded-full bg-bad px-1 text-center text-[10px] font-bold leading-4 text-white">{q.badge}</span> : null}
        </button>))}
    </div>);
  const peopleSec = (
    <div className="@3xl:col-start-1 @3xl:row-span-3 @3xl:row-start-1">
      <Sec title="인물" more={people > (wide ? 6 : 4) ? `${people}명 모두` : "관계도"} onMore={people > (wide ? 6 : 4) ? () => go("people", "인물") : M.openRelmap}>
        {people ? <div className={cn("grid grid-cols-2 gap-2", people >= 3 && "@5xl:grid-cols-3")}>{M.people.slice(0, wide ? 6 : 4).map((p) => <PersonCard key={p.name} p={p} />)}</div>
          : <p className="rounded-2xl border border-dashed border-line px-4 py-5 text-center text-sm text-faint">대화가 쌓이면 인물이 여기에 모여요</p>}
      </Sec>
    </div>);
  const recentSec = (
    <div className="@3xl:col-start-2 @3xl:row-start-2">
      <Sec title="최근 기록" more="모두" onMore={() => go("story", "이야기와 기록")}>
        <div className="dk-glass divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {M.recent.length ? M.recent.slice(0, 3).map((r, i) => (
            <div key={r.id ?? i} className="flex items-baseline gap-2 px-4 py-2.5 text-sm">
              <b className="shrink-0">{r.who}</b><span className="min-w-0 flex-1 truncate text-sub">{r.act}</span><small className="shrink-0 text-[11px] text-faint">{r.at}</small>
            </div>)) : <p className="px-4 py-3 text-sm text-faint">아직 쌓인 기록이 없어요</p>}
        </div>
      </Sec>
    </div>);
  const goalSec = M.goals?.length ? (
    <div className="@3xl:col-start-2 @3xl:row-start-3">
      <Sec title="인물들이 노리는 것" more="모두" onMore={M.openGoals}>
        <div className="dk-glass divide-y divide-line overflow-hidden rounded-2xl border border-line">{M.goals.slice(0, 3).map((g, i) => <p key={i} className="truncate px-4 py-2.5 text-sm"><b>{g.who}</b> <span className="text-sub">{g.text}</span></p>)}</div>
      </Sec>
    </div>) : null;
  return (
    <div ref={box} className="@container mx-auto flex w-full max-w-[1360px] flex-col gap-5 px-1 pt-2 pb-10 md:px-8 md:pt-8">
      <header className="flex items-end justify-between gap-3" data-enter="">
        <div className="min-w-0"><p className="text-xs font-semibold tracking-wide text-accent">장기 기억</p>
          <h1 className="truncate text-[26px] font-extrabold tracking-[-0.035em]">{M.bot}</h1><p className="truncate text-sm text-sub">{M.chat}</p></div>
        <label className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-raised/70 py-1 pr-1 pl-3 text-xs font-medium">사용<Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" /></label>
      </header>
      <div className="relative overflow-hidden rounded-[22px] border border-line p-4 shadow-card" data-enter=""
        style={{ background: "radial-gradient(110% 120% at 100% 0%, color-mix(in srgb, var(--d-accent) 16%, transparent), transparent 55%), var(--d-surface)" }}>
        <BorderGlow width={1.5} />
        <div className="flex items-center gap-2"><span className={cn("size-2 rounded-full", DOT[s.kind])} aria-hidden="true" /><b className="text-sm">{STATE[s.kind]}</b><span className="min-w-0 flex-1 truncate text-xs text-sub">{s.text.replace(/^(사용 중|준비 중|준비|꺼짐|멈춤|문제)\s*/, "")}</span></div>
        <div className="mt-4 flex gap-3"><Stat label="인물" n={num("people")} /><Stat label="저장된 기록" n={num("rec")} /><Stat label="미처리" n={num("todo")} hot={num("todo") > 0} /></div>
        {action ? <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3"><span className="min-w-0 flex-1 basis-40 text-xs leading-relaxed text-sub">{prog ? "" : todo.text}</span>{action}</div> : null}
        {M.notice ? <p className="mt-3 text-xs text-warn">{M.notice}</p> : null}
      </div>
      <div className="grid content-start gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,340px)] @5xl:grid-cols-[minmax(0,1fr)_minmax(0,400px)] @3xl:items-start">{tiles}{peopleSec}{recentSec}{goalSec}</div>
    </div>);
}

function QuickRow({ q }) {
  const [v, setV] = useState(q.on);
  return (
    <div className="flex min-h-12 items-center gap-3 px-4">
      <span className="min-w-0 flex-1 text-[15px]">{q.title}</span>
      <Switch checked={v} onCheckedChange={(x) => { setV(x); Promise.resolve(q.set(x)).catch(() => setV(!x)); }} aria-label={q.title} />
    </div>);
}
