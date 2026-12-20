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
  // 시안 고르기(미리보기 위 A·B·C 단추가 globalThis.__duskMemVariant를 바꾸고 'dusk:memvariant'를 쏜다). 정해지면 하나만 남긴다
  const [variant, setVariant] = useState(() => globalThis.__duskMemVariant ?? "a");
  useEffect(() => { const on = () => setVariant(globalThis.__duskMemVariant ?? "a"); addEventListener("dusk:memvariant", on); return () => removeEventListener("dusk:memvariant", on); }, []);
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

  // ── 첫 화면: 결이 다른 안 셋(12-20 사용자 '못생겼다' → 골라 보기). 구조는 같다: 상태 + 네 입구(위키·관계도·이야기와 기록·도구) + 설정
  const s = M.status, people = M.people.length, recs = M.nums.find((n) => n.key === "rec")?.n ?? 0, todo = M.todo;
  const summary = s.kind === "off" ? "이 채팅에서는 꺼져 있어요" : s.kind === "err" ? "연속으로 실패해 멈췄어요" : `인물 ${people}명 · 기록 ${recs}개`;
  const doors = [
    { k: "wiki", icon: "book", title: "인물 위키", sub: people ? `${people}명의 문서` : "아직 비어 있어요", open: M.wiki.open, id: "rb-mem-go-wiki", hue: 268 },
    M.openRelmap ? { k: "rel", icon: "network", title: "관계도", sub: "거리와 관계", open: M.openRelmap, hue: 330 } : null,
    { k: "story", icon: "list", title: "이야기와 기록", sub: `기록 ${recs}개`, open: () => go("story", "이야기와 기록"), hue: 212 },
    { k: "tools", icon: "tool", title: "도구", sub: "고치기·갈래·카드", open: () => go("tools", "도구"), hue: 28, badge: M.tools.find((t) => t.badge)?.badge },
  ].filter(Boolean);
  const action = prog ? <p className="rounded-xl bg-accent/12 px-3 py-2 text-xs text-accent" aria-live="polite">{prog}</p>
    : todo.act && todo.kind !== "ok" ? <Button size="sm" id="rb-mem-analyze" className="w-full" onClick={todo.act.run}><Sparkles />{todo.act.label}</Button> : null;
  const v = variant;
  const body = v === "b" ? <VariantB {...{ M, s, on, flip, summary, doors, action, people, recs, go }} /> : v === "c" ? <VariantC {...{ M, s, on, flip, summary, doors, action, people, go }} /> : <VariantA {...{ M, s, on, flip, summary, doors, action, people, go }} />;
  return <div ref={box} data-variant={v}>{v === "c" ? body : shell("장기 기억", body)}</div>;
}

const tint = (h, a = 16) => `color-mix(in srgb, hsl(${h} 70% 58%) ${a}%, transparent)`;
function Stack({ list, max = 5 }) {
  return (
    <span className="flex items-center">
      {list.slice(0, max).map((p, i) => (
        <span key={p.name} className="-ml-2 first:ml-0 rounded-full ring-2 ring-[var(--color-solid)]" style={{ zIndex: max - i }}><Avatar name={p.name} hue={p.hue} /></span>))}
      {list.length > max ? <span className="-ml-2 grid size-8 place-items-center rounded-full bg-raised text-xs font-semibold text-sub ring-2 ring-[var(--color-solid)]">+{list.length - max}</span> : null}
    </span>);
}
const StateChip = ({ s }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-raised/80 px-2.5 py-1 text-xs font-medium">
    <span className={cn("size-1.5 rounded-full", DOT[s.kind])} aria-hidden="true" />{STATE[s.kind]}
  </span>);

// A: 히어로 카드 + 큰 타일 2칸
function VariantA({ M, s, on, flip, summary, doors, action, people, go }) {
  return <>
    <div className="relative overflow-hidden rounded-[28px] border border-line p-5 shadow-card" data-enter=""
      style={{ background: `radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, var(--color-accent) 26%, transparent), transparent 60%), radial-gradient(80% 70% at 0% 100%, color-mix(in srgb, var(--color-accent) 10%, transparent), transparent 70%), var(--color-surface)` }}>
      <BorderGlow width={1.5} />
      <div className="flex items-center justify-between gap-3"><StateChip s={s} /><Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" /></div>
      <p className="mt-5 text-xs font-medium tracking-wide text-accent">지금 채팅</p>
      <h2 className="mt-0.5 truncate text-2xl font-extrabold tracking-[-0.03em]">{M.bot}</h2>
      <p className="truncate text-sm text-sub">{M.chat}</p>
      <div className="mt-4 flex items-center gap-3">{people ? <Stack list={M.people} /> : null}<span className="text-sm text-sub">{summary}</span></div>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
    <div className="grid grid-cols-2 gap-3">
      {doors.map((d) => (
        <button key={d.k} type="button" id={d.id} onClick={d.open} data-enter=""
          className="dk-press dk-glass group relative flex min-h-28 flex-col justify-between gap-3 rounded-[22px] border border-line p-4 text-left transition-transform duration-200 hover:-translate-y-0.5">
          <span className="grid size-10 place-items-center rounded-2xl bg-accent/14 text-accent [&_svg]:size-5">{ICON[d.icon]}</span>
          <span><b className="block text-[15px] font-bold">{d.title}</b><span className="block text-xs text-faint">{d.sub}</span></span>
          {d.badge ? <span className="absolute top-3 right-3 min-w-5 rounded-full bg-bad px-1.5 text-center text-[11px] font-bold leading-5 text-white">{d.badge}</span> : null}
        </button>))}
    </div>
    <Group><Item lead={<Ico i="set" />} title="설정" sub="기록·기억 넣기·이야기 장치" onClick={() => go("settings", "설정")} /></Group>
  </>;
}

// B: 위젯 쌓기(아이폰 위젯 결) — 상태 위젯 · 인물 위젯 · 작은 위젯
function VariantB({ M, s, on, flip, summary, doors, action, people, recs, go }) {
  const W = ({ children, className, onClick, id, wide }) => onClick
    ? <button type="button" id={id} onClick={onClick} data-enter="" className={cn("dk-press dk-glass relative flex flex-col rounded-[24px] border border-line p-4 text-left transition-transform duration-200 hover:-translate-y-0.5", wide && "col-span-2", className)}>{children}</button>
    : <div data-enter="" className={cn("dk-glass relative flex flex-col rounded-[24px] border border-line p-4", wide && "col-span-2", className)}>{children}</div>;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <W wide className="overflow-hidden md:row-span-2">
        <BorderGlow width={1.5} />
        <div className="flex items-center justify-between"><StateChip s={s} /><Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" /></div>
        <h2 className="mt-auto truncate pt-6 text-xl font-extrabold tracking-[-0.03em]">{M.bot}</h2>
        <p className="truncate text-sm text-sub">{M.chat} · {summary}</p>
        {action ? <div className="mt-3">{action}</div> : null}
      </W>
      <W wide onClick={() => go("people", "인물")}>
        <span className="text-xs font-medium text-faint">인물</span>
        <span className="mt-3 flex gap-3 overflow-hidden">
          {people ? M.people.slice(0, 5).map((p) => (
            <span key={p.name} className="flex w-12 flex-col items-center gap-1">
              <span className="grid size-12 place-items-center rounded-full p-[3px]" style={{ background: `conic-gradient(var(--color-accent) ${p.aff * 3.6}deg, var(--color-raised) 0)` }}>
                <span className="grid size-full place-items-center rounded-full bg-[var(--color-solid)] p-[2px]"><Avatar name={p.name} hue={p.hue} /></span></span>
              <span className="w-full truncate text-center text-[11px] text-sub">{p.name}</span>
            </span>)) : <span className="text-sm text-faint">아직 인물이 없어요</span>}
        </span>
      </W>
      {doors.map((d) => (
        <W key={d.k} id={d.id} onClick={d.open}>
          <span className="grid size-9 place-items-center rounded-xl bg-accent/14 text-accent [&_svg]:size-[18px]">{ICON[d.icon]}</span>
          <b className="mt-4 text-sm font-bold">{d.title}</b>
          <span className="text-xs text-faint">{d.k === "story" ? <><b className="text-lg font-extrabold text-text tabular-nums">{recs}</b> 기록</> : d.sub}</span>
          {d.badge ? <span className="absolute top-3 right-3 min-w-5 rounded-full bg-bad px-1.5 text-center text-[11px] font-bold leading-5 text-white">{d.badge}</span> : null}
        </W>))}
      <W wide onClick={() => go("settings", "설정")} className="flex-row items-center gap-3 md:col-span-4">
        <Ico i="set" /><span className="flex-1"><b className="block text-sm">설정</b><span className="text-xs text-faint">기록·기억 넣기·이야기 장치</span></span><ChevronRight className="size-4 text-faint" />
      </W>
    </div>);
}

// C: 은은한 색 머리 + 떠 있는 상태 카드 + 색 아이콘 목록(iOS 결, 줄마다 다른 고운 색)
function VariantC({ M, s, on, flip, summary, doors, action, people, go }) {
  const Colored = ({ hue, icon }) => <span className="grid size-[30px] shrink-0 place-items-center rounded-[9px] text-white shadow-sm [&_svg]:size-4" style={{ background: `linear-gradient(160deg, hsl(${hue} 72% 64%), hsl(${hue} 64% 50%))` }}>{ICON[icon]}</span>;
  return (
    <div className="relative">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-56" style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--color-accent) 22%, transparent), transparent)" }} />
      <div className="relative mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-8 pb-10 md:pt-12">
        <div data-enter=""><p className="text-sm font-medium text-accent">장기 기억</p><h1 className="truncate text-[30px] font-extrabold tracking-[-0.035em]">{M.bot}</h1><p className="text-sm text-sub">{M.chat}</p></div>
        <div className="relative overflow-hidden rounded-[22px] border border-line bg-[var(--color-solid)] shadow-pop" data-enter="">
          <BorderGlow width={1.5} />
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className={cn("size-2.5 shrink-0 rounded-full", DOT[s.kind])} aria-hidden="true" />
            <span className="min-w-0 flex-1"><b className="block text-[15px]">{STATE[s.kind]}</b><span className="block truncate text-xs text-sub">{summary}</span></span>
            <Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" />
          </div>
          {action ? <div className="border-t border-line px-4 py-3">{action}</div> : null}
        </div>
        {people ? (
          <section className="flex flex-col gap-2" data-enter="">
            <div className="flex items-baseline justify-between px-1"><h3 className="text-[15px] font-bold">인물</h3><button type="button" onClick={() => go("people", "인물")} className="text-sm text-accent">모두 보기</button></div>
            <div className="-mx-4 flex gap-4 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
              {M.people.slice(0, 10).map((p) => (
                <button key={p.name} type="button" onClick={p.open} className="dk-press flex w-14 shrink-0 flex-col items-center gap-1.5">
                  <span className="scale-[1.4] py-2"><Avatar name={p.name} hue={p.hue} /></span>
                  <span className="w-full truncate text-center text-xs">{p.name}</span>
                </button>))}
            </div>
          </section>) : null}
        <Group>{doors.map((d) => <Item key={d.k} id={d.id} lead={<Colored hue={d.hue} icon={d.icon} />} title={d.title} value={d.k === "story" ? d.sub.replace("기록 ", "") : null} onClick={d.open} badge={d.badge} />)}</Group>
        <Group><Item lead={<Colored hue={220} icon="set" />} title="설정" onClick={() => go("settings", "설정")} /></Group>
      </div>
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
