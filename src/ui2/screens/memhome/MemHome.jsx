/** @jsxRuntime automatic */
// 장기 기억 홈 새 UI(12-20 애드온 리뉴얼 1번). 시안 2(사용자: '너무 복잡, iOS처럼 필요한 것만'):
//   첫 화면 = 큰 제목 + 상태 카드 한 장(한 줄 요약·사용 스위치·할 일 있을 때만 단추 하나) + 줄 목록 세 묶음(인물 · 보기 · 설정·도구).
//   숫자 칸·기록 막대·노리는 것·뒤에서·최근 기록·도구 격자·빠른 설정은 한 단계 안(줄을 누르면 밀려 들어오는 화면)으로 옮겼다.
// 데이터·동작은 장기기억 애드온(mhome.js)이 만든 model 그대로 → 저장 값·동작은 옛 화면과 같다. 폰·PC 함께(PC는 가운데 좁은 기둥).
import { useEffect, useMemo, useRef, useState } from "react";
import { layoutNodes } from "../../../engine/relmap.js";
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
  // 콘셉트 고르기(미리보기 위 단추가 globalThis.__duskMemVariant를 바꾸고 'dusk:memvariant'를 쏜다). 정해지면 하나만 남긴다
  const [concept, setConcept] = useState(() => globalThis.__duskMemVariant ?? "stage");
  useEffect(() => { const f = () => setConcept(globalThis.__duskMemVariant ?? "stage"); addEventListener("dusk:memvariant", f); return () => removeEventListener("dusk:memvariant", f); }, []);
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

  // ── 첫 화면: 콘셉트 셋(12-20 사용자 '기존과 완전 다르면서 효율적이고 이쁘게') — 미리보기 위 단추로 바꿔 본다. 정해지면 하나만 남긴다
  const P = { M, on, flip, prog, go, wide };
  return <div ref={box} data-concept={concept}>{concept === "stars" ? <Stars {...P} /> : concept === "flow" ? <Flow {...P} /> : <Stage {...P} />}</div>;
}

// ── 콘셉트 공통 ──
const hueOf = (M, name) => M.people.find((p) => p.name === name)?.hue ?? ([...String(name)].reduce((x, c) => (x * 31 + c.codePointAt(0)) % 360, 7));
const affOf = (M, name) => M.people.find((p) => p.name === name)?.aff;
function Ring({ aff, size = 44, children }) {
  return <span className="grid shrink-0 place-items-center rounded-full p-[3px]" style={{ width: size, height: size, background: `conic-gradient(var(--d-accent) ${Math.max(0, Math.min(100, aff ?? 0)) * 3.6}deg, color-mix(in srgb, var(--d-text) 10%, transparent) 0)` }}>
    <span className="grid size-full place-items-center rounded-full bg-[var(--d-solid)] p-[2px]">{children}</span></span>;
}
const Face = ({ name, hue, cls = "size-full text-sm" }) => <span aria-hidden="true" className={cn("grid place-items-center rounded-full font-bold text-white", cls)}
  style={{ background: `linear-gradient(140deg, hsl(${hue} 66% 64%), hsl(${(hue + 30) % 360} 60% 46%))` }}>{[...String(name)][0] ?? "?"}</span>;
// 바로가기: 제목 옆(PC) · 제목 아래 한 줄(폰). 탭 한 번으로 위키·이야기·도구·설정. 떠 있는 막대는 글을 가려서 뺐다
function Jump({ M, go }) {
  const items = [["book", "위키", M.wiki.open, "rb-mem-go-wiki"], ["list", "이야기", () => go("story", "이야기와 기록")], ["tool", "도구", () => go("tools", "도구")], ["set", "설정", () => go("settings", "설정")]];
  return (
    <nav aria-label="장기 기억 바로가기" className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-[var(--d-surface)] p-1 @3xl:flex @3xl:rounded-full" data-enter="">
      {items.map(([ic, label, fn, id]) => (
        <button key={label} type="button" id={id} onClick={fn} className="dk-press flex flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl px-2 py-1.5 text-[11px] font-semibold text-sub hover:bg-raised hover:text-text @3xl:flex-row @3xl:gap-1.5 @3xl:rounded-full @3xl:px-3 @3xl:py-2 @3xl:text-[13px]">
          <span className="text-accent [&_svg]:size-4">{ICON[ic]}</span>{label}
        </button>))}
    </nav>);
}
const Head = ({ M, go }) => <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-end @3xl:justify-between"><Title M={M} /><Jump M={M} go={go} /></div>;
function NowPill({ M, on, flip, prog, big }) {
  const s = M.status, t = M.todo;
  return (
    <div className={cn("relative overflow-hidden rounded-2xl border border-line", big ? "p-4" : "px-3.5 py-2.5")} style={{ background: "radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--d-accent) 14%, transparent), transparent 60%), var(--d-surface)" }}>
      <BorderGlow width={1.5} />
      <div className="flex items-center gap-3">
        <span className={cn("size-2 shrink-0 rounded-full", DOT[s.kind])} aria-hidden="true" />
        <span className="min-w-0 flex-1"><b className="block truncate text-sm">{STATE[s.kind]} <span className="font-normal text-sub">· {s.text.replace(/^(사용 중|준비 중|준비|꺼짐|멈춤|문제)\s*/, "")}</span></b></span>
        <Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" />
      </div>
      {prog ? <p className="mt-2 text-xs text-accent" aria-live="polite">{prog}</p>
        : t.act && t.kind !== "ok" ? <div className="mt-2.5 flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1 basis-40 text-xs text-sub">{t.text}</span>
            <Button size="sm" variant="primary" id="rb-mem-analyze" onClick={t.act.run}><Sparkles />{t.act.label}</Button></div> : null}
    </div>);
}
const Title = ({ M, kicker = "장기 기억" }) => (
  <header className="min-w-0" data-enter=""><p className="text-xs font-semibold tracking-wide text-accent">{kicker}</p>
    <h1 className="truncate text-[26px] leading-tight font-extrabold tracking-[-0.035em]">{M.bot}</h1><p className="truncate text-sm text-sub">{M.chat}</p></header>);
const Wrap = ({ children }) => <div className="@container mx-auto flex w-full max-w-[1360px] flex-col gap-5 px-1 pt-2 md:px-8 md:pt-8">{children}</div>;

// ① 무대: 등장인물이 주인공. 세로로 긴 인물 카드(색·호감 고리·지금 일) 줄 + 이야기 조각 + 떠 있는 바로가기
function Stage({ M, on, flip, prog, go }) {
  const cast = M.people.slice(0, 8);
  return <Wrap>
    <Head M={M} go={go} />
    <NowPill {...{ M, on, flip, prog }} />
    <div className="grid gap-5 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
    <section className="flex flex-col gap-2" data-enter="">
      <div className="flex items-baseline justify-between px-1"><h3 className="text-[15px] font-bold">등장인물 <span className="text-sm font-medium text-faint">{M.people.length}</span></h3>
        {M.openRelmap ? <button type="button" onClick={M.openRelmap} className="text-xs font-medium text-accent">관계도 ›</button> : null}</div>
      {cast.length ? (
        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:none] @3xl:grid @3xl:grid-cols-3 @3xl:overflow-visible @5xl:grid-cols-2 @6xl:grid-cols-3">
          {cast.map((p) => (
            <button key={p.name} type="button" onClick={p.open} className="dk-press group relative flex w-40 shrink-0 snap-start flex-col overflow-hidden rounded-3xl border border-line text-left transition-transform duration-200 hover:-translate-y-1 @4xl:w-auto"
              style={{ background: `linear-gradient(180deg, hsl(${p.hue} 70% 62% / .30), transparent 62%), var(--d-surface)` }}>
              <span className="flex justify-between p-3"><Face name={p.name} hue={p.hue} cls="size-12 text-lg shadow-card" />
                <span className="flex flex-col items-end"><b className="text-lg leading-none font-extrabold tabular-nums">{p.aff}</b><small className="text-[10px] text-faint">호감</small></span></span>
              <span className="mt-auto flex flex-col gap-1 p-3 pt-6">
                <b className="truncate text-base font-bold">{p.name}</b>
                <span className="truncate text-[11px] text-faint">{p.label || "관계 기록 중"}</span>
                <span className="mt-1 h-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--d-text)_10%,transparent)]"><i className="block h-full rounded-full bg-accent" style={{ width: `${p.aff}%` }} /></span>
                <span className="mt-1 line-clamp-2 min-h-8 text-xs leading-snug text-sub">{p.sum || "아직 정리된 이야기가 없어요"}</span>
              </span>
            </button>))}
        </div>) : <p className="rounded-3xl border border-dashed border-line px-4 py-8 text-center text-sm text-faint">대화가 쌓이면 등장인물이 여기에 서요</p>}
    </section>
    <div className="grid content-start gap-5 @3xl:@max-5xl:grid-cols-2">
      <section className="flex flex-col gap-2" data-enter="">
        <div className="flex items-baseline justify-between px-1"><h3 className="text-[15px] font-bold">이야기 조각</h3><button type="button" onClick={() => go("story", "이야기와 기록")} className="text-xs font-medium text-accent">모두 ›</button></div>
        <div className="flex flex-col gap-2">{M.recent.slice(0, 4).map((r, i) => (
          <div key={r.id ?? i} className="dk-glass flex items-center gap-3 rounded-2xl border border-line px-3.5 py-2.5">
            <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[11px] font-bold tabular-nums text-accent">{r.at}</span>
            <span className="min-w-0 flex-1 truncate text-sm"><b>{r.who}</b> <span className="text-sub">{r.act}</span></span>
          </div>))}{M.recent.length ? null : <p className="px-1 text-sm text-faint">아직 쌓인 기록이 없어요</p>}</div>
      </section>
      {M.goals?.length ? <section className="flex flex-col gap-2" data-enter="">
        <div className="flex items-baseline justify-between px-1"><h3 className="text-[15px] font-bold">노리는 것</h3><button type="button" onClick={M.openGoals} className="text-xs font-medium text-accent">모두 ›</button></div>
        <div className="flex flex-col gap-2">{M.goals.slice(0, 4).map((g, i) => <div key={i} className="dk-glass truncate rounded-2xl border border-line px-3.5 py-2.5 text-sm"><b>{g.who}</b> <span className="text-sub">{g.text}</span></div>)}</div>
      </section> : null}
    </div>
    </div>
  </Wrap>;
}

// ② 별자리: 관계 자체가 홈. 나를 가운데 두고 인물이 호감만큼 가까이 뜬다. 별을 누르면 아래 카드에 그 인물
function Stars({ M, on, flip, prog, go }) {
  const { nodes, edges } = useMemo(() => { const ns = (M.relmap?.nodes ?? []).map((n) => ({ ...n })); try { layoutNodes(ns); } catch { /* 자리 없이 */ } return { nodes: ns, edges: M.relmap?.edges ?? [] }; }, [M.relmap]);
  const by = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const [sel, setSel] = useState(() => nodes.slice().sort((a, b) => (b.imp ?? 0) - (a.imp ?? 0))[0]?.id ?? null);
  const S = sel ? by[sel] : null, R = 330;
  const pos = (n) => [Number.isFinite(n.tx) ? n.tx : 0, Number.isFinite(n.tz) ? n.tz : 0];
  const person = S ? M.people.find((p) => p.name === S.name) : null;
  return <Wrap>
    <Head M={M} go={go} />
    <NowPill {...{ M, on, flip, prog }} />
    <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <div className="relative overflow-hidden rounded-[28px] border border-line" data-enter=""
        style={{ background: "radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--d-accent) 16%, transparent), transparent 62%), radial-gradient(circle at 80% 10%, color-mix(in srgb, var(--d-accent) 8%, transparent), transparent 40%), var(--d-surface)" }}>
        <svg viewBox={`${-R - 30} ${-R - 30} ${2 * R + 60} ${2 * R + 60}`} className="mx-auto block aspect-square max-h-[460px] w-full select-none" role="group" aria-label="관계 별자리">
          {[100, 200, 300].map((r, i) => <circle key={r} r={r} fill="none" stroke="var(--d-line)" strokeDasharray={i === 2 ? "2 7" : undefined} />)}
          {nodes.map((n) => { const [x, y] = pos(n); return <line key={`u${n.id}`} x1="0" y1="0" x2={x} y2={y} stroke={n.id === sel ? "var(--d-accent)" : "var(--d-line)"} strokeWidth={n.id === sel ? 2 : 1} />; })}
          {edges.filter((e) => by[e.a] && by[e.b]).map((e) => { const [x1, y1] = pos(by[e.a]), [x2, y2] = pos(by[e.b]); return <line key={e.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke={e.w <= -0.15 ? "#5aa9ff" : "var(--d-accent)"} strokeOpacity={sel && e.a !== sel && e.b !== sel ? 0.12 : 0.45} strokeWidth={1 + (e.s ?? 0.3) * 2} />; })}
          <g><circle r="26" fill="var(--d-accent)" opacity=".18" /><circle r="14" fill="var(--d-accent)" /><text y="44" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--d-text)">나</text></g>
          {nodes.map((n) => { const [x, y] = pos(n), h = hueOf(M, n.name), r = 13 + ((n.imp ?? 50) / 100) * 12, on2 = n.id === sel; return (
            <g key={n.id} transform={`translate(${x} ${y})`} onClick={() => setSel(n.id)} style={{ cursor: "pointer" }} role="button" aria-label={`${n.name} 호감 ${n.aff ?? ""}`}>
              {on2 ? <circle r={r + 10} fill={`hsl(${h} 70% 60%)`} opacity=".22" /> : null}
              <circle r={r} fill={`hsl(${h} 66% 58%)`} stroke="var(--d-solid)" strokeWidth="3" />
              <text y={r + 22} textAnchor="middle" fontSize="19" fontWeight={on2 ? 800 : 600} fill="var(--d-text)">{n.name}</text>
            </g>); })}
        </svg>
        {!nodes.length ? <p className="absolute inset-x-0 bottom-6 text-center text-sm text-faint">대화가 쌓이면 별이 떠요</p> : null}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        {S ? <div className="dk-glass flex flex-col gap-3 rounded-3xl border border-line p-4" data-enter="">
          <div className="flex items-center gap-3"><Ring aff={S.aff} size={52}><Face name={S.name} hue={hueOf(M, S.name)} cls="size-full text-base" /></Ring>
            <span className="min-w-0 flex-1"><b className="block truncate text-lg font-bold">{S.name}</b><span className="block truncate text-xs text-faint">{(S.uLabel || person?.label || "").split(" · ")[0] || "관계 기록 중"} · 호감 {S.aff ?? person?.aff ?? "-"}</span></span></div>
          <p className="text-sm leading-relaxed text-sub">{S.sum || person?.sum || "아직 정리된 이야기가 없어요"}</p>
          <div className="flex gap-2"><Button size="sm" variant="primary" onClick={() => M.personOpen(S.name)}><BookOpen />위키 보기</Button>{M.openRelmap ? <Button size="sm" variant="secondary" onClick={M.openRelmap}><Network />관계도</Button> : null}</div>
        </div> : null}
        <section className="flex flex-col gap-2" data-enter="">
          <div className="flex items-baseline justify-between px-1"><h3 className="text-[15px] font-bold">방금 있었던 일</h3><button type="button" onClick={() => go("story", "이야기와 기록")} className="text-xs font-medium text-accent">모두 ›</button></div>
          <div className="dk-glass divide-y divide-line overflow-hidden rounded-2xl border border-line">{M.recent.slice(0, 3).map((r, i) => (
            <div key={r.id ?? i} className="flex items-baseline gap-2 px-4 py-2.5 text-sm"><b className="shrink-0">{r.who}</b><span className="min-w-0 flex-1 truncate text-sub">{r.act}</span><small className="text-[11px] text-faint">{r.at}</small></div>))}</div>
        </section>
      </div>
    </div>
  </Wrap>;
}

// ③ 흐름: 이야기가 시간 순서로 흐른다. 응답 번호마다 마디, 그 마디에 있었던 일. 위에 등장인물 얼굴 줄
function Flow({ M, on, flip, prog, go }) {
  const groups = [];
  for (const r of M.recent.slice(0, 10)) { const g = groups.at(-1); if (g && g.turn === r.turn) g.list.push(r); else groups.push({ turn: r.turn, at: r.at, list: [r] }); }
  return <Wrap>
    <div className="grid gap-6 @4xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4 @4xl:sticky @4xl:top-4 @4xl:self-start">
        <Title M={M} />
        <Jump M={M} go={go} />
        <NowPill {...{ M, on, flip, prog }} big />
        <section className="flex flex-col gap-2" data-enter="">
          <h3 className="px-1 text-xs font-semibold text-faint">등장인물</h3>
          <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none] @4xl:flex-wrap">
            {M.people.slice(0, 12).map((p) => (
              <button key={p.name} type="button" onClick={p.open} className="dk-press flex w-14 shrink-0 flex-col items-center gap-1">
                <Ring aff={p.aff} size={52}><Face name={p.name} hue={p.hue} cls="size-full text-base" /></Ring>
                <span className="w-full truncate text-center text-[11px]">{p.name}</span>
              </button>))}
            {M.people.length ? null : <p className="text-sm text-faint">대화가 쌓이면 여기에 모여요</p>}
          </div>
        </section>
      </div>
      <section className="flex min-w-0 flex-col gap-2" data-enter="">
        <div className="flex items-baseline justify-between px-1"><h3 className="text-[15px] font-bold">이야기 흐름</h3><button type="button" onClick={() => go("story", "이야기와 기록")} className="text-xs font-medium text-accent">전체 ›</button></div>
        <ol className="relative ml-3 list-none border-l-2 border-[color-mix(in_srgb,var(--d-accent)_30%,transparent)] pl-5">
          {groups.map((g, gi) => (
            <li key={gi} className="relative pb-5 last:pb-1">
              <span className={cn("absolute top-1 -left-[29px] grid size-4 place-items-center rounded-full ring-4 ring-[var(--d-bg)]", gi ? "bg-[color-mix(in_srgb,var(--d-accent)_45%,var(--d-surface))]" : "bg-accent")} aria-hidden="true" />
              <p className="mb-1.5 text-xs font-bold text-accent">{gi ? g.at : `지금 · ${g.at}`}</p>
              <div className="flex flex-col gap-1.5">{g.list.map((r, i) => (
                <div key={r.id ?? i} className="dk-glass flex items-center gap-2.5 rounded-2xl border border-line px-3 py-2">
                  <Face name={r.who} hue={hueOf(M, r.who)} cls="size-7 text-xs" />
                  <span className="min-w-0 flex-1 text-sm"><b>{r.who}</b> <span className="text-sub">{r.act}</span></span>
                  {affOf(M, r.who) != null ? <small className="shrink-0 text-[11px] tabular-nums text-faint">호감 {affOf(M, r.who)}</small> : null}
                </div>))}</div>
            </li>))}
          {groups.length ? null : <li className="text-sm text-faint">아직 흐른 이야기가 없어요</li>}
        </ol>
        {M.goals?.length ? <div className="mt-2 rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--d-accent)_40%,transparent)] px-4 py-3 text-sm"><b className="text-accent">다음에 올 일</b> <span className="text-sub">{M.goals.slice(0, 2).map((g) => `${g.who} — ${g.text}`).join(" · ")}</span></div> : null}
      </section>
    </div>
  </Wrap>;
}

function QuickRow({ q }) {
  const [v, setV] = useState(q.on);
  return (
    <div className="flex min-h-12 items-center gap-3 px-4">
      <span className="min-w-0 flex-1 text-[15px]">{q.title}</span>
      <Switch checked={v} onCheckedChange={(x) => { setV(x); Promise.resolve(q.set(x)).catch(() => setV(!x)); }} aria-label={q.title} />
    </div>);
}
