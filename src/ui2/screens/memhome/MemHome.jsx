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
      <h1 className="px-1 text-[28px] font-extrabold tracking-[-0.03em]" data-enter="">{title}</h1>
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

  // ── 첫 화면 ──
  const s = M.status, people = M.people.length, recs = M.nums.find((n) => n.key === "rec")?.n ?? 0, todo = M.todo;
  const line = s.kind === "off" ? "이 채팅에서는 꺼져 있어요" : s.kind === "err" ? "연속으로 실패해 멈췄어요" : `인물 ${people}명 · 기록 ${recs}개`;
  return (
    <div ref={box}>{shell("장기 기억", <>
      {/* 상태 카드: 한 줄 요약 + 스위치. 할 일이 있을 때만 단추 하나 */}
      <div className="dk-glass relative overflow-hidden rounded-2xl border border-line" data-enter="">
        <BorderGlow width={1.5} />
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className={cn("size-2.5 shrink-0 rounded-full", DOT[s.kind])} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[15px]">{M.bot} · {M.chat}</b>
            <span className="block truncate text-xs text-sub">{STATE[s.kind]} · {line}</span>
          </span>
          <Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" />
        </div>
        {prog ? <p className="border-t border-line px-4 py-2.5 text-xs text-accent" aria-live="polite">{prog}</p>
          : todo.act && todo.kind !== "ok" ? (
          <div className="flex items-center gap-3 border-t border-line px-4 py-2.5">
            <span className="min-w-0 flex-1 truncate text-xs text-sub">{todo.text}</span>
            <Button size="sm" id="rb-mem-analyze" onClick={todo.act.run}><Sparkles />{todo.act.label}</Button>
          </div>) : null}
        {M.notice ? <p className="border-t border-line px-4 py-2.5 text-xs text-warn">{M.notice}</p> : null}
      </div>

      <Group title="인물">
        {M.people.slice(0, 3).map((p) => <Person key={p.name} p={p} />)}
        {people > 3 || !people ? <Item title={people ? `모두 보기` : "아직 인물이 없어요"} value={people > 3 ? people : null} onClick={() => go("people", "인물")} /> : null}
      </Group>

      <Group>
        <Item id="rb-mem-go-wiki" lead={<Ico i="book" />} title="인물 위키" onClick={M.wiki.open} />
        {M.openRelmap ? <Item lead={<Ico i="network" />} title="관계도" onClick={M.openRelmap} /> : null}
        <Item lead={<Ico i="list" />} title="이야기와 기록" sub="숫자·노리는 것·최근 기록" onClick={() => go("story", "이야기와 기록")} />
      </Group>

      <Group>
        <Item lead={<Ico i="set" />} title="설정" onClick={() => go("settings", "설정")} />
        <Item lead={<Ico i="tool" />} title="도구" sub="기록 고치기·갈래·카드·점검" onClick={() => go("tools", "도구")} badge={M.tools.find((t) => t.badge)?.badge} />
      </Group>
    </>)}</div>);
}
function QuickRow({ q }) {
  const [v, setV] = useState(q.on);
  return (
    <div className="flex min-h-12 items-center gap-3 px-4">
      <span className="min-w-0 flex-1 text-[15px]">{q.title}</span>
      <Switch checked={v} onCheckedChange={(x) => { setV(x); Promise.resolve(q.set(x)).catch(() => setV(!x)); }} aria-label={q.title} />
    </div>);
}
