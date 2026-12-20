/** @jsxRuntime automatic */
// 장기 기억 홈 새 UI(12-20 애드온 리뉴얼 1번). 콘셉트 셋 중 사용자가 ① 무대(등장인물이 주인공)를 골랐다:
//   첫 화면 = 제목 + 바로가기(위키·이야기·도구·설정) + 상태 카드 + 인물 카드 줄 + 이야기 조각·노리는 것. 겉모양은 메인 홈과 같은 결.
//   숫자·뒤에서·전체 기록·도구 목록·설정은 한 단계 안(밀려 들어오는 화면). 설정은 SetPage('자주 바꾸는 것' 없음).
// 데이터·동작은 장기기억 애드온(mhome.js)이 만든 model 그대로 → 저장 값·동작은 옛 화면과 같다. 폰·PC 함께.
import { useEffect, useRef, useState } from "react";
import { BookOpen, Brain, ChevronLeft, ChevronRight, CircleAlert, CircleHelp, Clock, Database, Send, Users, GitBranch, Globe, Image, List, MessageSquare, Network, Pencil, Search, Settings2, Sparkles, TriangleAlert, UserRound, Wrench } from "lucide-react";
import { Badge, BorderGlow, Button, Card, NumberTicker, Switch, cn, useStagger } from "../../../../ui-kit/index.js";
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
  // 미리보기 위 단추가 globalThis.__duskMemPage를 바꾸고 'dusk:memvariant'를 쏘면 그 안쪽 화면을 연다(미리보기 전용)
  useEffect(() => { const f = () => { const pg = globalThis.__duskMemPage; setPage(pg ? { id: pg, title: { settings: "설정", tools: "도구", story: "이야기와 기록" }[pg] ?? "" } : null); }; addEventListener("dusk:memvariant", f); return () => removeEventListener("dusk:memvariant", f); }, []);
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

  // 가벼운 모습(12-20 폰 최적화, 메인 홈과 같은 규칙): 좁은 화면·손가락 화면이면 data-lite(번지는 그림자 줄이고 빛무리 멈춤),
  // 스크롤하는 동안엔 data-scrolling(빛·맥박 잠깐 멈춤). 스크롤 상자는 바깥(애드온 창)이라 내 그림자 뿌리에서 잡는다(scroll은 거품이 안 올라와 capture)
  const [lite, setLite] = useState(false);
  useEffect(() => { const el = box.current; if (!el) return; const touch = typeof matchMedia === "function" && matchMedia("(hover: none)").matches;
    const read = () => setLite(touch || (el.clientWidth > 0 && el.clientWidth < 640)); read(); const ro = new ResizeObserver(read); ro.observe(el); return () => ro.disconnect(); }, [page?.id]);
  useEffect(() => { const root = box.current?.getRootNode?.(); if (!root?.addEventListener) return; let t = 0;
    const f = () => { const el = box.current; if (!el) return; if (!t) el.setAttribute("data-scrolling", ""); clearTimeout(t); t = setTimeout(() => { t = 0; box.current?.removeAttribute("data-scrolling"); }, 160); };
    root.addEventListener("scroll", f, { capture: true, passive: true }); return () => { clearTimeout(t); root.removeEventListener("scroll", f, { capture: true }); }; }, [page?.id]);
  const liteAttr = lite ? { "data-lite": "" } : {};
  if (M.empty) return <div ref={box}>{shell("장기 기억", <><p className="px-1 text-sm text-sub">열린 채팅이 없어요. 채팅을 열면 그 채팅의 기억을 보여 줘요.</p>
    {M.otherChats ? <Group><Item lead={<Ico i="message" />} title="다른 채팅 보기" onClick={M.otherChats} /></Group> : null}{settings}</>)}</div>;

  // ── 한 단계 안 화면들 ──
  if (page) {
    const back = () => setPage(null);
    const body = {
      people: <Group>{M.people.length ? M.people.map((p) => <Person key={p.name} p={p} />) : <p className="px-4 py-3 text-sm text-faint">인물이 쌓이면 여기에 보여요.</p>}</Group>,
    }[page.id];
    const NEW = { settings: <SetPage M={M} settings={settings} back={back} />, story: <StoryPage M={M} back={back} />, tools: <ToolsPage M={M} back={back} /> }[page.id];
    if (NEW) return <div ref={box} key={page.id} {...liteAttr} className="animate-[dk-push_260ms_var(--ease-out)]">{NEW}</div>;
    return <div ref={box} key={page.id} className="animate-[dk-push_260ms_var(--ease-out)]">{shell(page.title, body, back)}</div>;
  }

  // ── 첫 화면: 무대
  return <div ref={box} {...liteAttr}><Stage {...{ M, on, flip, prog, go }} /></div>;
}

// ── 첫 화면: ① 무대(12-20 사용자 결정) — 메인 홈과 같은 결(12-20 사용자 '메인화면 홈과 통일감있게')
//   메인 홈 말씨 그대로: 작은 윗글 + 굵은 제목 + 둥근 보조 단추, Card(dk-glass·dk-depth·rounded-xl), 아이콘 칸(rounded-md bg-raised ring),
//   32px 숫자 + 흐린 무늬(오른쪽 아래), 사용 중이면 테두리 빛·맥박 점, 목록은 점 + 가는 줄. 색은 포인트 색 하나 + 인물 얼굴색
//   움직임·빛(12-20 '과하지 않게 풍부히'): 차례로 들어오기(data-enter), 숫자 굴러 오르기, 호감 막대 채워지기(dk-grow), 제목 뒤 빛무리(dk-aura),
//   카드 위 마우스 빛자리(dk-spot)·떠오르기(dk-lift), 아이콘·얼굴 칸이 물들고 기울기(dk-ico·dk-face), 분석 단추 빛줄(dk-sheen), 맨 위 기록 맥박 점
const hueOf = (M, name) => M.people.find((p) => p.name === name)?.hue ?? ([...String(name)].reduce((x, c) => (x * 31 + c.codePointAt(0)) % 360, 7));
const initial = (name) => [...String(name)][0] ?? "?";
const pct = (n) => `${Math.max(0, Math.min(100, n ?? 0))}%`;
const TONE = { on: "ok", prep: "accent", off: "neutral", err: "bad" };
const Face = ({ name, hue, cls = "size-11 text-base" }) => <span aria-hidden="true" className={cn("dk-face grid shrink-0 place-items-center rounded-md font-bold text-white ring-1 ring-inset ring-white/20", cls)}
  style={{ background: `linear-gradient(140deg, hsl(${hue} 66% 62%), hsl(${(hue + 30) % 360} 58% 46%))`, boxShadow: `0 6px 14px -8px hsl(${hue} 70% 45% / .7)` }}>{initial(name)}</span>;
const Head = ({ children, right }) => <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-base font-bold">{children}</h2>{right}</div>;
const More = ({ onClick, children = "모두 보기" }) => onClick ? <button type="button" onClick={onClick} className="group flex min-h-8 shrink-0 items-center gap-0.5 text-xs font-medium text-sub hover:text-accent">{children}<ChevronRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" /></button> : null;
const IcoTile = ({ children, accent }) => <span className={cn("dk-ico grid size-9 shrink-0 place-items-center rounded-md ring-1 ring-inset ring-line @xl:size-11 [&_svg]:size-[18px] @xl:[&_svg]:size-5", accent ? "bg-accent-soft text-accent" : "bg-raised text-sub")}>{children}</span>;

// 등장인물 카드: 메인 홈 숫자 칸과 같은 짜임(얼굴 칸 · 큰 숫자 · 이름 · 한 줄 · 흐린 첫 글자 무늬)
function CastCard({ p, i }) {
  return (
    <button type="button" onClick={p.open} data-enter=""
      className="dk-press dk-lift dk-spot dk-glass group relative flex w-44 shrink-0 snap-start flex-col gap-3 overflow-hidden rounded-xl border border-line p-4 text-left shadow-card hover:border-faint/40 @3xl:w-auto">
      <span className="flex items-start justify-between gap-2"><Face name={p.name} hue={p.hue} />
        <span className="text-right"><NumberTicker value={p.aff ?? 0} className="block text-[32px] leading-none font-bold tracking-[-0.04em]" /><small className="text-[11px] text-faint">호감</small></span></span>
      <span className="relative flex flex-col">
        <b className="truncate text-[15px] font-bold">{p.name}</b>
        <span className="truncate text-xs text-faint">{p.label || "관계 기록 중"}</span>
      </span>
      <span className="relative h-1 overflow-hidden rounded-full bg-raised"><i className="dk-grow block h-full rounded-full bg-accent" style={{ width: pct(p.aff), "--dl": `${200 + i * 90}ms` }} /></span>
      <span className="relative line-clamp-2 min-h-8 text-xs leading-snug text-sub">{p.sum || "아직 정리된 이야기가 없어요"}</span>
      <span aria-hidden="true" className="pointer-events-none absolute -right-2 -bottom-7 text-[96px] leading-none font-black text-line transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110">{initial(p.name)}</span>
    </button>);
}
// 점 + 가는 줄 목록(메인 홈 '최근 기록'과 같은 모양). live면 맨 위 점이 맥박
const Dots = ({ items, live }) => (
  <ul className="flex flex-col">{items.map((x, i) => (
    <li key={i} data-enter="" className="flex items-baseline gap-2 border-t border-line py-2 first:border-t-0 first:pt-0">
      {live && i === 0 ? <i className="dk-ping size-1.5 shrink-0 translate-y-[-2px]" aria-hidden="true" /> : <i className="size-1.5 shrink-0 translate-y-[-2px] rounded-full bg-accent" aria-hidden="true" />}
      <span className="min-w-0 flex-1 text-sm"><b>{x.who}</b> <span className="text-sub">{x.text}</span></span>
      {x.at ? <small className="shrink-0 text-xs tabular-nums text-faint">{x.at}</small> : null}
      {x.side}
    </li>))}</ul>);

// 제목 묶음(첫 화면·안쪽 화면 공통): 작은 윗글 + 굵은 제목 + 뒤에 옅은 빛무리
const Hero = ({ kicker, title, sub, right }) => (
  <header className="relative isolate flex flex-col gap-3 @3xl:flex-row @3xl:items-end @3xl:justify-between" data-enter="">
    <span className="dk-aura" aria-hidden="true" />
    <div className="min-w-0"><p className="text-sm text-sub">{kicker}</p>
      <h1 className="truncate text-xl font-extrabold tracking-[-0.03em]">{title}{sub ? <span className="text-sub"> · {sub}</span> : null}</h1></div>
    {right}
  </header>);
// overflow-x-clip: 제목 뒤 빛무리가 좁은 폰 화면 밖으로 넘쳐 옆으로 밀리지 않게(잘라 내기만, 스크롤 상자는 안 만든다)
const Frame = ({ children }) => <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-6 overflow-x-clip px-1 pt-2 pb-8 md:p-8">{children}</div>;

function Stage({ M, on, flip, prog, go }) {
  const s = M.status, t = M.todo, cast = M.people.slice(0, 8);
  const jumps = [["book", "위키", M.wiki.open, "rb-mem-go-wiki"], ["list", "이야기", () => go("story", "이야기와 기록")], ["tool", "도구", () => go("tools", "도구")], ["set", "설정", () => go("settings", "설정")]];
  return (
    <Frame>
      <Hero kicker="장기 기억" title={M.bot} sub={M.chat} right={
        <nav aria-label="장기 기억 바로가기" className="grid grid-cols-4 gap-2 @3xl:flex">{jumps.map(([ic, label, fn, id]) => (
          <Button key={label} id={id} variant="secondary" size="sm" className="group min-w-0 justify-center whitespace-nowrap @max-3xl:h-10 @max-3xl:px-2 [&_svg]:transition-transform [&_svg]:duration-300 hover:[&_svg]:-rotate-6" onClick={fn}>{ICON[ic]}{label}</Button>))}</nav>} />

      <Card className="dk-spot flex flex-col gap-3 p-4" data-enter="">
        {s.kind === "on" ? <BorderGlow width={1.5} /> : null}
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-raised text-accent ring-1 ring-inset ring-line"><Brain className="size-6" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 whitespace-nowrap"><b className="text-sm">이 채팅</b>{s.kind === "on" ? <i className="dk-ping" aria-hidden="true" /> : null}<Badge tone={TONE[s.kind]}>{STATE[s.kind]}</Badge></div>
            <p className="truncate text-sm text-sub">{s.text.replace(/^(사용 중|준비 중|준비|꺼짐|멈춤|문제)\s*·?\s*/, "")}</p>
          </div>
          <label className="flex shrink-0 items-center gap-2 text-sm"><span className="@max-xl:sr-only">이 채팅에서</span><Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" /></label>
        </div>
        {prog ? <p className="text-xs text-accent" aria-live="polite"><span className="dk-twinkle-text">{prog}</span></p>
          : t.act && t.kind !== "ok" ? <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3"><span className="min-w-0 flex-1 basis-48 text-sm text-sub">{t.text}</span>
              <Button size="sm" variant="primary" id="rb-mem-analyze" className="dk-sheen @max-xl:h-10" onClick={t.act.run}><Sparkles />{t.act.label}</Button></div> : null}
      </Card>

      <div className="grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <section aria-label="등장인물">
          <Head right={<More onClick={M.openRelmap}>관계도</More>}>등장인물 <span className="text-sm font-medium text-faint">{M.people.length}</span></Head>
          {cast.length ? (
            <div className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-1 pb-2 [scrollbar-width:none] @3xl:grid @3xl:grid-cols-3 @3xl:overflow-visible @5xl:grid-cols-2 @6xl:grid-cols-3">
              {cast.map((p, i) => <CastCard key={p.name} p={p} i={i} />)}
            </div>) : <Card className="px-4 py-8 text-center text-sm text-faint">대화가 쌓이면 등장인물이 여기에 서요</Card>}
        </section>
        <div className="grid content-start gap-4 @3xl:@max-5xl:grid-cols-2">
          <Card className="dk-spot p-4" aria-label="이야기 조각" data-enter="">
            <Head right={<More onClick={() => go("story", "이야기와 기록")} />}>이야기 조각</Head>
            {M.recent.length ? <Dots live items={M.recent.slice(0, 5).map((r) => ({ who: r.who, text: r.act, at: r.at }))} /> : <p className="text-sm text-faint">아직 쌓인 기록이 없어요</p>}
          </Card>
          {M.goals?.length ? <Card className="dk-spot p-4" aria-label="노리는 것" data-enter="">
            <Head right={<More onClick={M.openGoals} />}>노리는 것</Head>
            <Dots items={M.goals.slice(0, 3).map((g) => ({ who: g.who, text: g.text }))} />
          </Card> : null}
        </div>
      </div>
    </Frame>);
}

// ── 안쪽 화면 공통: 뒤로 + 제목 묶음. 타일은 메인 홈 바로가기 타일과 같은 모양
const Back = ({ back }) => (
  <nav className="-mx-1 -mb-2 flex items-center" data-enter="">
    <button type="button" onClick={back} className="dk-press group flex min-h-9 items-center gap-0.5 rounded-lg px-1 py-1 text-sm text-sub hover:text-accent"><ChevronLeft className="size-4 transition-transform duration-150 group-hover:-translate-x-0.5" />장기 기억</button>
  </nav>);
function Tile({ icon, title, sub, onClick, id, off, badge, accent }) {
  return (
    <button type="button" id={id} onClick={onClick} data-enter=""
      className={cn("dk-press dk-lift dk-spot dk-glass group flex min-h-14 items-center gap-3 rounded-lg border border-line p-3 text-left shadow-card hover:border-faint/40 @xl:p-4", off && "opacity-55")}>
      <IcoTile accent={accent}>{ICON[icon] ?? <Sparkles />}</IcoTile>
      <span className="min-w-0 flex-1"><b className="block truncate text-[15px] font-bold">{title}</b>{sub ? <span className="block truncate text-xs text-sub">{sub}</span> : null}</span>
      {badge ? <span className="min-w-5 rounded-full bg-bad px-1.5 text-center text-[11px] leading-5 font-bold text-white tabular-nums">{badge}</span> : null}
      <ChevronRight className="size-4 shrink-0 text-faint transition-transform duration-150 group-hover:translate-x-0.5" />
    </button>);
}
const Tiles = ({ children }) => <div className="grid gap-2 @xl:grid-cols-2 @xl:gap-3 @5xl:grid-cols-3">{children}</div>;

// 설정 화면(12-20 사용자: '자주 바꾸는 것'은 없애고, 메인 홈과 같은 결). 위 = 장기 기억에만 있는 창, 아래 = 자세한 설정
function SetPage({ M, settings, back }) {
  return (
    <Frame>
      <Back back={back} />
      <Hero kicker={`장기 기억${M.bot ? ` · ${M.bot}` : ""}`} title="설정" />
      {M.onlyHere?.length ? <section aria-label="장기 기억에만 있는 창"><Head>장기 기억에만 있는 창</Head>
        <Tiles>{M.onlyHere.map((r) => <Tile key={r.name} icon={r.icon} title={r.name} onClick={r.open} />)}</Tiles></section> : null}
      <section aria-label="자세한 설정"><Head>자세한 설정</Head>
        <Card className="px-2 md:px-4" data-enter="">{settings}</Card></section>
    </Frame>);
}

// 도구 화면(12-20 사용자 '도구 부분도 설정처럼 이쁘게'): 둘러보기(세계·상황·시간선·관계도·나에 대한 기억) + 도구, 둘 다 타일
function ToolsPage({ M, back }) {
  return (
    <Frame>
      <Back back={back} />
      <Hero kicker={`장기 기억${M.bot ? ` · ${M.bot}` : ""}`} title="도구" />
      {M.entrances?.length ? <section aria-label="둘러보기"><Head>둘러보기</Head>
        <Tiles>{M.entrances.map((t) => <Tile key={t.id} id={t.id} icon={t.icon} title={t.name} sub={t.sub} onClick={t.open} off={t.off} accent />)}</Tiles></section> : null}
      {M.tools?.length ? <section aria-label="도구"><Head>도구</Head>
        <Tiles>{M.tools.map((t) => <Tile key={t.id ?? t.name} id={t.id} icon={t.icon} title={t.name} sub={t.sub} onClick={t.open} badge={t.badge} />)}</Tiles></section> : null}
    </Frame>);
}

// 이야기와 기록 화면: 숫자 칸(메인 홈 숫자 칸과 같은 짜임) + 노리는 것 · 뒤에서 · 최근 기록 카드
const NUM_ICON = { people: <Users />, rec: <Database />, used: <Send />, todo: <CircleAlert /> };
function StoryPage({ M, back }) {
  return (
    <Frame>
      <Back back={back} />
      <Hero kicker={`장기 기억${M.bot ? ` · ${M.bot}` : ""}`} title="이야기와 기록" />
      {M.nums?.length ? <section aria-label="숫자" data-enter="" className="dk-spot dk-depth overflow-hidden rounded-xl border border-line bg-line">
        <div className="grid grid-cols-2 gap-px @xl:grid-cols-4 [&>*]:bg-surface">{M.nums.map((n) => {
          const hot = n.key === "todo" && n.n > 0;
          return (
            <div key={n.key} data-num={n.key} className="group relative flex flex-col gap-2 overflow-hidden p-4">
              <IcoTile accent={hot}>{NUM_ICON[n.key] ?? <Sparkles />}</IcoTile>
              <span className="flex items-baseline gap-1.5"><NumberTicker value={+n.n || 0} className={cn("text-[28px] leading-none font-bold tracking-[-0.04em] @xl:text-[32px]", hot && "text-accent")} />{hot ? <i className="dk-ping" aria-hidden="true" /> : null}</span>
              <b className="text-sm font-semibold">{n.label}</b>
              <span aria-hidden="true" className="pointer-events-none absolute -right-3 -bottom-4 text-line transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110 [&_svg]:size-20">{NUM_ICON[n.key]}</span>
            </div>);
        })}</div>
      </section> : null}
      <div className={cn("grid gap-4", (M.goals?.length || M.behind?.length) && "@4xl:grid-cols-2")}>
        <Card className="dk-spot p-4 @4xl:row-span-2" aria-label="최근 기록" data-enter="">
          <Head right={<More onClick={M.openRecords}>전체 기록</More>}>최근 기록</Head>
          {M.recent.length ? <Dots live items={M.recent.map((r) => ({ who: r.who, text: r.act, at: `${r.at}${r.grade ? ` · ${r.grade}` : ""}`,
            side: r.edit ? <button type="button" data-rec-edit={r.id} onClick={r.edit} className="shrink-0 text-xs font-medium text-accent">수정</button> : null }))} />
            : <p className="text-sm text-faint">아직 쌓인 기록이 없어요</p>}
        </Card>
        {M.goals?.length ? <Card className="dk-spot p-4" aria-label="인물들이 노리는 것" data-enter="">
          <Head right={<More onClick={M.openGoals} />}>인물들이 노리는 것</Head>
          <Dots items={M.goals.map((g) => ({ who: g.who, text: g.text }))} /></Card> : null}
        {M.behind?.length ? <Card className="dk-spot p-4" aria-label="그동안 뒤에서는" data-enter="">
          <Head right={<More onClick={M.openBehind} />}>{M.behindTitle ?? "그동안 뒤에서는"}</Head>
          <ul className="flex flex-col">{M.behind.map((b, i) => <li key={i} data-enter="" className="border-t border-line py-2 text-sm text-sub first:border-t-0 first:pt-0">{b}</li>)}</ul></Card> : null}
      </div>
    </Frame>);
}
