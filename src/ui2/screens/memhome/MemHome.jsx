/** @jsxRuntime automatic */
// 장기 기억 홈 새 UI(12-20 애드온 리뉴얼 1번). 콘셉트 셋 중 사용자가 ① 무대(등장인물이 주인공)를 골랐다:
//   첫 화면 = 제목 + 바로가기(위키·이야기·도구·설정) + 상태 카드 + 인물 카드 줄 + 이야기 조각·노리는 것. 겉모양(skin)만 셋 중 고르는 중.
//   숫자·뒤에서·전체 기록·도구 목록·설정은 한 단계 안(밀려 들어오는 화면). 설정은 무대와 같은 결의 SetPage.
// 데이터·동작은 장기기억 애드온(mhome.js)이 만든 model 그대로 → 저장 값·동작은 옛 화면과 같다. 폰·PC 함께.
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
  // 무대(12-20 사용자 1번) 겉모양 고르기: 미리보기 위 단추가 globalThis.__duskMemVariant(soft·poster·ink)와 __duskMemPage를 바꾸고 'dusk:memvariant'를 쏜다. 정해지면 하나만 남긴다
  const [skin, setSkin] = useState(() => globalThis.__duskMemVariant ?? "soft");
  useEffect(() => { const f = () => { setSkin(globalThis.__duskMemVariant ?? "soft"); const pg = globalThis.__duskMemPage; setPage(pg ? { id: pg, title: { settings: "설정", tools: "도구", story: "이야기와 기록" }[pg] ?? "" } : null); }; addEventListener("dusk:memvariant", f); return () => removeEventListener("dusk:memvariant", f); }, []);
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
    }[page.id];
    if (page.id === "settings") return <div ref={box} key="settings" className="animate-[dk-push_260ms_var(--ease-out)]"><SetPage M={M} settings={settings} back={back} /></div>;
    return <div ref={box} key={page.id} className="animate-[dk-push_260ms_var(--ease-out)]">{shell(page.title, body, back)}</div>;
  }

  // ── 첫 화면: 콘셉트 셋(12-20 사용자 '기존과 완전 다르면서 효율적이고 이쁘게') — 미리보기 위 단추로 바꿔 본다. 정해지면 하나만 남긴다
  return <div ref={box} data-skin={skin}><Stage {...{ M, on, flip, prog, go, skin }} /></div>;
}

// ── 콘셉트 공통 ──
const hueOf = (M, name) => M.people.find((p) => p.name === name)?.hue ?? ([...String(name)].reduce((x, c) => (x * 31 + c.codePointAt(0)) % 360, 7));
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

// ① 무대(12-20 사용자 결정): 등장인물이 주인공. 구조는 그대로, 겉모양만 셋(skin) 중 고른다
//   soft  파스텔 — 인물 색이 위에서 은은히 번지는 카드
//   poster 포스터 — 인물 색으로 꽉 찬 카드, 큰 첫 글자 무늬, 흰 글씨
//   ink   잉크 — 하얀 카드·가는 선, 색은 호감 고리와 숫자에만
const initial = (name) => [...String(name)][0] ?? "?";
const pct = (n) => `${Math.max(0, Math.min(100, n ?? 0))}%`;
const cardBase = "dk-press group relative flex w-40 shrink-0 snap-start flex-col overflow-hidden text-left transition-transform duration-200 hover:-translate-y-1 @3xl:w-auto";
function CastCard({ p, skin }) {
  const h = p.hue, sum = p.sum || "아직 정리된 이야기가 없어요", label = p.label || "관계 기록 중";
  if (skin === "poster") return (
    <button type="button" onClick={p.open} className={cn(cardBase, "min-h-56 rounded-[26px] text-white shadow-card")}
      style={{ background: `radial-gradient(110% 70% at 100% 0%, hsl(${(h + 30) % 360} 85% 70% / .5), transparent 60%), linear-gradient(165deg, hsl(${h} 66% 56%), color-mix(in srgb, hsl(${h} 60% 38%) 62%, var(--d-accent)))` }}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-2 -bottom-10 text-[132px] leading-none font-black opacity-[.14]">{initial(p.name)}</span>
      <span className="flex items-start justify-between gap-2 p-3.5">
        <span className="min-w-0 truncate rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">{label}</span>
        <b className="shrink-0 text-right text-2xl leading-none font-black tabular-nums">{p.aff}<small className="block text-[10px] font-semibold opacity-80">호감</small></b></span>
      <span className="relative mt-auto flex flex-col gap-1.5 p-3.5">
        <b className="truncate text-xl font-extrabold tracking-[-0.02em]">{p.name}</b>
        <span className="h-1 overflow-hidden rounded-full bg-white/25"><i className="block h-full rounded-full bg-white" style={{ width: pct(p.aff) }} /></span>
        <span className="line-clamp-2 min-h-8 text-xs leading-snug opacity-90">{sum}</span>
      </span>
    </button>);
  if (skin === "ink") return (
    <button type="button" onClick={p.open} className={cn(cardBase, "gap-3 rounded-2xl border border-line bg-[var(--d-surface)] p-4 hover:border-[color-mix(in_srgb,var(--d-accent)_45%,var(--d-line))]")}>
      <span className="flex items-center gap-3"><Ring aff={p.aff} size={50}><Face name={p.name} hue={h} cls="size-full text-base" /></Ring>
        <span className="min-w-0"><b className="block truncate text-base font-bold">{p.name}</b><span className="block truncate text-[11px] text-faint">{label}</span></span></span>
      <span className="line-clamp-2 min-h-9 border-l-2 border-accent/60 pl-2.5 text-xs leading-snug text-sub">{sum}</span>
      <span className="mt-auto flex items-baseline justify-between border-t border-line pt-2 text-[11px] text-faint"><span>호감</span><b className="text-base font-extrabold text-accent tabular-nums">{p.aff}</b></span>
    </button>);
  return (
    <button type="button" onClick={p.open} className={cn(cardBase, "rounded-3xl border border-line")}
      style={{ background: `linear-gradient(180deg, hsl(${h} 70% 62% / .30), transparent 62%), var(--d-surface)` }}>
      <span className="flex justify-between p-3"><Face name={p.name} hue={h} cls="size-12 text-lg shadow-card" />
        <span className="flex flex-col items-end"><b className="text-lg leading-none font-extrabold tabular-nums">{p.aff}</b><small className="text-[10px] text-faint">호감</small></span></span>
      <span className="mt-auto flex flex-col gap-1 p-3 pt-6">
        <b className="truncate text-base font-bold">{p.name}</b>
        <span className="truncate text-[11px] text-faint">{label}</span>
        <span className="mt-1 h-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--d-text)_10%,transparent)]"><i className="block h-full rounded-full bg-accent" style={{ width: pct(p.aff) }} /></span>
        <span className="mt-1 line-clamp-2 min-h-8 text-xs leading-snug text-sub">{sum}</span>
      </span>
    </button>);
}
// 이야기 조각 한 줄
function Piece({ M, r, skin }) {
  if (skin === "poster") return (
    <div className="flex items-center gap-3 overflow-hidden rounded-2xl bg-[var(--d-surface)] py-2.5 pr-3.5 shadow-card">
      <i aria-hidden="true" className="w-1.5 self-stretch rounded-r-full" style={{ background: `hsl(${hueOf(M, r.who)} 62% 52%)` }} />
      <span className="min-w-0 flex-1 truncate text-sm"><b>{r.who}</b> <span className="text-sub">{r.act}</span></span>
      <small className="shrink-0 text-[11px] font-bold tabular-nums text-faint">{r.at}</small>
    </div>);
  if (skin === "ink") return (
    <div className="flex items-baseline gap-3 px-1 py-2.5">
      <small className="w-8 shrink-0 font-mono text-[11px] font-bold text-accent tabular-nums">{r.at}</small>
      <span className="min-w-0 flex-1 truncate text-sm"><b>{r.who}</b> <span className="text-sub">{r.act}</span></span>
    </div>);
  return (
    <div className="dk-glass flex items-center gap-3 rounded-2xl border border-line px-3.5 py-2.5">
      <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[11px] font-bold tabular-nums text-accent">{r.at}</span>
      <span className="min-w-0 flex-1 truncate text-sm"><b>{r.who}</b> <span className="text-sub">{r.act}</span></span>
    </div>);
}
const SecHead = ({ title, n, more, onMore }) => (
  <div className="flex items-baseline justify-between px-1"><h3 className="text-[15px] font-bold">{title}{n != null ? <span className="ml-1 text-sm font-medium text-faint">{n}</span> : null}</h3>
    {onMore ? <button type="button" onClick={onMore} className="text-xs font-medium text-accent">{more} ›</button> : null}</div>);
function Stage({ M, on, flip, prog, go, skin }) {
  const cast = M.people.slice(0, 8), ink = skin === "ink";
  const list = (items, render) => ink ? <div className="divide-y divide-line rounded-2xl border border-line bg-[var(--d-surface)] px-3">{items.map(render)}</div> : <div className="flex flex-col gap-2">{items.map(render)}</div>;
  return <Wrap>
    <Head M={M} go={go} />
    <NowPill {...{ M, on, flip, prog }} />
    <div className="grid gap-5 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <section className="flex flex-col gap-2" data-enter="">
        <SecHead title="등장인물" n={M.people.length} more="관계도" onMore={M.openRelmap} />
        {cast.length ? (
          <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:none] @3xl:grid @3xl:grid-cols-3 @3xl:overflow-visible @5xl:grid-cols-2 @6xl:grid-cols-3">
            {cast.map((p) => <CastCard key={p.name} p={p} skin={skin} />)}
          </div>) : <p className="rounded-3xl border border-dashed border-line px-4 py-8 text-center text-sm text-faint">대화가 쌓이면 등장인물이 여기에 서요</p>}
      </section>
      <div className="grid content-start gap-5 @3xl:@max-5xl:grid-cols-2">
        <section className="flex flex-col gap-2" data-enter="">
          <SecHead title="이야기 조각" more="모두" onMore={() => go("story", "이야기와 기록")} />
          {M.recent.length ? list(M.recent.slice(0, 4), (r, i) => <Piece key={r.id ?? i} M={M} r={r} skin={skin} />) : <p className="px-1 text-sm text-faint">아직 쌓인 기록이 없어요</p>}
        </section>
        {M.goals?.length ? <section className="flex flex-col gap-2" data-enter="">
          <SecHead title="노리는 것" more="모두" onMore={M.openGoals} />
          {list(M.goals.slice(0, 3), (g, i) => <div key={i} className={cn("truncate text-sm", ink ? "px-1 py-2.5" : "dk-glass rounded-2xl border border-line px-3.5 py-2.5")}><b>{g.who}</b> <span className="text-sub">{g.text}</span></div>)}
        </section> : null}
      </div>
    </div>
  </Wrap>;
}

// 설정 화면(12-20 사용자 '설정도 좀 바꾸고'): 무대와 같은 결. 위에 자주 바꾸는 것 = 켜고 끄는 타일, 장기 기억에만 있는 창 = 칩, 아래에 자세한 설정(새 설정 화면 그대로)
function QuickTile({ q }) {
  const [v, setV] = useState(q.on);
  const set = (x) => { setV(x); Promise.resolve(q.set(x)).catch(() => setV(!x)); };
  return (
    <label className={cn("dk-press flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors",
      v ? "border-[color-mix(in_srgb,var(--d-accent)_40%,var(--d-line))] bg-[color-mix(in_srgb,var(--d-accent)_9%,var(--d-surface))]" : "border-line bg-[var(--d-surface)]")}>
      <span className="min-w-0 flex-1 text-sm leading-snug font-semibold">{q.title}</span>
      <Switch checked={v} onCheckedChange={set} aria-label={q.title} />
    </label>);
}
function SetPage({ M, settings, back }) {
  return (
    <div className="@container mx-auto flex w-full max-w-[1360px] flex-col gap-6 px-1 pt-2 pb-10 md:px-8 md:pt-6">
      <nav className="-mx-1 flex items-center" data-enter="">
        <button type="button" onClick={back} className="dk-press flex items-center gap-0.5 rounded-lg px-1 py-1 text-[15px] text-accent"><ChevronLeft className="size-5" />장기 기억</button>
      </nav>
      <header className="flex flex-col gap-1" data-enter=""><p className="text-xs font-semibold tracking-wide text-accent">{M.bot ? `${M.bot} · ` : ""}장기 기억</p>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-[-0.035em]">설정</h1><p className="text-sm text-sub">바꾸면 바로 저장돼요.</p></header>
      {M.quick?.length || M.onlyHere?.length ? <div className="grid gap-5 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {M.quick?.length ? <section className="flex flex-col gap-2" data-enter=""><h3 className="px-1 text-[15px] font-bold">자주 바꾸는 것</h3>
          <div className="grid gap-2 @xl:grid-cols-2 @4xl:grid-cols-1 @6xl:grid-cols-2">{M.quick.map((q) => <QuickTile key={q.title} q={q} />)}</div></section> : null}
        {M.onlyHere?.length ? <section className="flex flex-col gap-2" data-enter=""><h3 className="px-1 text-[15px] font-bold">장기 기억에만 있는 창</h3>
          <div className="flex flex-wrap gap-2">{M.onlyHere.map((r) => (
            <button key={r.name} type="button" onClick={r.open} className="dk-press flex items-center gap-2 rounded-full border border-line bg-[var(--d-surface)] py-2 pr-4 pl-2 text-sm font-semibold hover:border-[color-mix(in_srgb,var(--d-accent)_45%,var(--d-line))]">
              <span className="grid size-7 place-items-center rounded-full bg-accent/12 text-accent [&_svg]:size-3.5">{ICON[r.icon] ?? <Sparkles />}</span>{r.name}<ChevronRight className="size-4 text-faint" /></button>))}</div></section> : null}
      </div> : null}
      <section className="flex flex-col gap-2" data-enter=""><h3 className="px-1 text-[15px] font-bold">자세한 설정</h3>
        <div className="rounded-3xl border border-line bg-[var(--d-surface)] px-2 md:px-4">{settings}</div></section>
    </div>);
}
