/** @jsxRuntime automatic */
// 장기 기억 홈 새 UI(12-20 애드온 리뉴얼 1번). 콘셉트 셋 중 사용자가 ① 무대(등장인물이 주인공)를 골랐다:
//   첫 화면 = 제목 + 바로가기(위키·이야기·도구·설정) + 상태 카드 + 인물 카드 줄 + 이야기 조각·노리는 것. 겉모양은 메인 홈과 같은 결.
//   숫자·뒤에서·전체 기록·도구 목록·설정은 한 단계 안(밀려 들어오는 화면). 설정은 SetPage('자주 바꾸는 것' 없음).
// 데이터·동작은 장기기억 애드온(mhome.js)이 만든 model 그대로 → 저장 값·동작은 옛 화면과 같다. 폰·PC 함께.
import { Fragment, createContext, useContext, useEffect, useRef, useState } from "react";
import { Heart, Puzzle, Sprout, HeartHandshake, Drama, Glasses, Split, Sparkle, CloudRain, Flag, MessageCircleMore, Ear, Quote, Camera, Waves, CloudSun, Activity, BedDouble, Tags, Fingerprint, Bandage, Repeat, ShieldAlert, Lock, Moon, Shuffle, Eye, Calendar, Zap, Ban, ArrowRight, Coffee } from "lucide-react";
import { X, BookOpen, Brain, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleHelp, Clock, Compass, Database, Ellipsis, Flame, Link2, MessageCircle, Plus, Send, SquarePen, Star, Target, Users, GitBranch, Globe, Image, List, MessageSquare, Network, Pencil, Search, Settings2, Sparkles, IdCard, SlidersHorizontal, Gauge, Thermometer, Shirt, Dna, Pin, History, Notebook, ArrowUpRight, FileText, MessageSquareText, Trash2, UserPen, Layers, TrendingUp, Info, TriangleAlert, UserRound, Wrench } from "lucide-react";
import { Play, Pause, StepForward, MapPin, Package, Cake, Sunrise, Sunset, CalendarHeart, Wind, Shield, Sun, Check, BookUser } from "lucide-react";
import { BackLink, Badge, BorderGlow, Button, Card, NumberTicker, Progress, Switch, cn, useStagger } from "../../../../ui-kit/index.js";
import { pressRow } from "../../../../ui-kit/busymorph.js";
import { SettingsScreen } from "../settings/SettingsScreen.jsx";
import { MoonHead, MoonHelpSet, useHeadPart, useMoonHead } from "../../moon/head.jsx";
import { MemStage } from "../../moon/MemStage.jsx";
import { MoonHelp, MoonPerson, MoonPick, MoonStats, MoonTabs } from "../../moon/Wiki.jsx";
import { isMoon } from "../../../ui/moon/look.js";
import { BODY_PARTS } from "../../../engine/humanitems.js";
import { HEAD, DETAIL, NAVEL, LAB_L, LAB_R, EARS, silPath, labelRows } from "../../../engine/bodyshape.js";   // 12-20 원래 위키의 성감대 인체 모형을 그대로
// 2.5.7: 옆으로 미는 탭 줄. 뒤에 더 있으면 끝을 흐리게 하고 화살표를 띄운다(폰에서 '뒤에서·안 풀린 이야기'가 있는 줄 몰랐다)
function ScrollNav5({ label, children }) {
  const ref = useRef(null), [more, setMore] = useState([false, false]);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const see = () => { const l = el.scrollLeft > 6, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 6; setMore((m) => (m[0] === l && m[1] === r ? m : [l, r])); };
    const on = el.querySelector("[aria-current=page]"); if (on && on.offsetLeft + on.offsetWidth > el.clientWidth) el.scrollLeft = on.offsetLeft - 40;
    see(); el.addEventListener("scroll", see, { passive: true });
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(see) : null; ro?.observe(el);
    return () => { el.removeEventListener("scroll", see); ro?.disconnect(); };
  }, [children]);
  const go = (d) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.7, behavior: "smooth" });
  const arrow = (d, show) => <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => go(d)} className={cn("dk-press absolute inset-y-0 z-[1] grid w-11 place-items-center text-accent transition-opacity duration-200 [&_svg]:size-4", d > 0 ? "right-0 justify-items-end bg-gradient-to-l" : "left-0 justify-items-start bg-gradient-to-r", "from-[var(--d-bg,var(--d-surface))] from-45% to-transparent", show ? "opacity-100" : "pointer-events-none opacity-0")}>{d > 0 ? <ChevronRight /> : <ChevronLeft />}</button>;
  return <div className="relative -mx-1 -mt-2 animate-[dk-rise_400ms_var(--ease-out)_both]" style={{ animationDelay: "40ms" }}>
    <nav ref={ref} aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line px-1 [scrollbar-width:none]">{children}</nav>{arrow(-1, more[0])}{arrow(1, more[1])}</div>;
}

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
    <button type="button" id={id} onClick={(e) => pressRow(e, onClick)} className={cn("dk-press flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-raised/60", off && "opacity-55")}>
      {lead}
      <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{title}</span>{sub ? <span className="block truncate text-xs text-faint">{sub}</span> : null}</span>
      {badge ? <span className="min-w-5 rounded-full bg-bad px-1.5 text-center text-[11px] font-bold leading-5 text-white tabular-nums">{badge}</span> : null}
      {value != null ? <span className="shrink-0 text-sm text-faint tabular-nums">{value}</span> : null}
      <ChevronRight className="size-4 shrink-0 text-faint" />
    </button>);
}
const Person = ({ p }) => <Item lead={<Avatar name={p.name} hue={p.hue} />} title={p.name} sub={p.label} value={`호감 ${p.aff}`} onClick={p.open} />;

const START = { settings: "설정", story: "이야기와 기록", tools: "도구" };   // 바로 열 수 있는 안쪽 화면(찾기·설정에서 돌아오기)
export function MemHome(p) {
  const H = useMoonHead(p.ctx, isMoon(p.ctx.prefs?.ui?.theme));
  return <MoonHead.Provider value={H}><MemHomeIn {...p} moon={!!H} /></MoonHead.Provider>;
}
function MemHomeIn({ ctx, model: M, settingsActions, moon }) {
  const [page, setPage] = useState(START[M.startPage] ? { id: M.startPage, title: START[M.startPage] } : null);   // null = 첫 화면, 아니면 { id, title }. 설정에서 들어간 화면에서 돌아오면 설정부터(12-21)
  // 미리보기 위 단추가 globalThis.__duskMemPage를 바꾸고 'dusk:memvariant'를 쏘면 그 안쪽 화면을 연다(미리보기 전용)
  useEffect(() => { const f = () => { const pg = globalThis.__duskMemPage; setPage(pg ? { id: pg, title: { settings: "설정", tools: "도구", story: "이야기와 기록", wiki: "인물 위키", wiki5: "인물 위키" }[pg] ?? "" } : null); }; addEventListener("dusk:memvariant", f); return () => removeEventListener("dusk:memvariant", f); }, []);
  const box = useRef(null);
  useStagger(box, [page?.id], { step: 22, max: 10, duration: 260 });
  const [on, setOn] = useState(M.on);
  const flip = (v) => { setOn(v); Promise.resolve(M.setOn(v)).catch(() => setOn(!v)); };
  // 분석 진행: 글자만 베끼지 않고 값과 동작을 받아 여기서 그린다(신고 #320-2)
  const [prog, setProg] = useState(() => M.progress?.read() ?? null);
  useEffect(() => { const P = M.progress; if (!P) return; const read = () => setProg(P.read()); read(); return P.watch(read); }, [M.progress]);
  const go = (id, title) => setPage({ id, title });
  useEffect(() => { M.onPage?.(page?.id ?? null); }, [page?.id]);   // ? 버튼이 지금 안쪽 화면(설정·도구·이야기)에 맞는 안내를 고르게(2.5.0)
  useEffect(() => { if (page !== undefined) box.current?.scrollIntoView?.({ block: "start" }); }, [page?.id]);   // 들어가고 나올 때 맨 위부터
  const settings = <SettingsScreen ctx={ctx} actions={settingsActions} groups={["memory", "devices", "cache"]} embedded />;

  const shell = (title, body, back) => (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-3 pb-10 md:pt-8">
      {back ? (
        <nav className="-mx-1 flex items-center" data-enter="">
          <BackLink label="장기 기억" onClick={back} />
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
    const NEW = { settings: <SetPage M={M} settings={settings} back={back} />, story: <StoryPage M={M} back={back} />, tools: <ToolsPage M={M} back={back} prog={prog} />, wiki: <WikiPage M={M} back={back} />, wiki5: <WikiPage5 M={M} back={back} /> }[page.id];
    if (NEW) return <div ref={box} key={page.id} {...liteAttr} className="animate-[dk-push_260ms_var(--ease-out)]">{NEW}</div>;
    return <div ref={box} key={page.id} className="animate-[dk-push_260ms_var(--ease-out)]">{shell(page.title, body, back)}</div>;
  }

  // ── 첫 화면: 무대
  return <div ref={box} {...liteAttr}>{moon ? <MemStage {...{ M, on, flip, prog, go, RunBox, hueOf: (n) => hueOf(M, n) }} /> : <Stage {...{ M, on, flip, prog, go }} />}</div>;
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
const Hero = (p) => {
  const moon = useHeadPart({ title: p.title, sub: [p.kicker?.replace(/^장기 기억( · )?/, ""), p.sub].filter(Boolean).join(", ") }, [p.title, p.sub, p.kicker]);
  return moon ? (p.right ? <div className="flex flex-wrap gap-2">{p.right}</div> : null) : <Hero0 {...p} />;
};
const Hero0 = ({ kicker, title, sub, right }) => (
  <header className="relative isolate flex flex-col gap-3 @3xl:flex-row @3xl:items-end @3xl:justify-between" data-enter="">
    <span className="dk-aura" aria-hidden="true" />
    <div className="min-w-0"><p className="text-sm text-sub">{kicker}</p>
      <h1 className="truncate text-xl font-extrabold tracking-[-0.03em]">{title}{sub ? <span className="text-sub"> · {sub}</span> : null}</h1></div>
    {right}
  </header>);
// overflow-x-clip: 제목 뒤 빛무리가 좁은 폰 화면 밖으로 넘쳐 옆으로 밀리지 않게(잘라 내기만, 스크롤 상자는 안 만든다)
const Frame = ({ children }) => <div className="dk-mframe @container mx-auto flex w-full max-w-6xl flex-col gap-6 overflow-x-clip px-1 pt-2 pb-8 md:p-8">{children}</div>;

// 지난 대화 분석 진행 칸(첫 화면·도구 화면 같이 씀): 막대 + 일시정지·계속·한 단계·취소
function RunBox({ p, className }) {
  const pct = p.t ? Math.round((p.n / p.t) * 100) : 0, say = p.stopping ? "취소하는 중이에요…" : p.paused ? "잠깐 멈췄어요" : p.t ? "지난 대화를 분석하고 있어요" : "분석을 준비하고 있어요";
  return (
    <div className={cn("flex flex-col gap-2.5", className)} id="rb-mem-run" role="group" aria-label="지난 대화 분석 진행">
      <div className="flex items-baseline justify-between gap-2 text-sm"><b className={cn("min-w-0 truncate", !p.paused && !p.stopping && "dk-twinkle-text text-accent")} aria-live="polite">{say}</b>
        {p.t ? <span className="shrink-0 text-xs tabular-nums text-sub">{p.n}/{p.t}{p.f ? ` · 실패 ${p.f}` : ""}</span> : null}</div>
      <Progress value={p.t ? pct : p.paused ? 0 : null} />
      {p.reason ? <p className="text-xs text-sub">{p.reason}</p> : null}
      {p.stopping ? null : <div className="flex flex-wrap gap-2">
        {p.paused ? <Button size="sm" variant="primary" onClick={() => { p.resume(); }}><Play />계속</Button> : <Button size="sm" variant="secondary" onClick={() => { p.pause(); }}><Pause />일시정지</Button>}
        {p.paused ? <Button size="sm" variant="secondary" title="묶음 하나만 분석하고 다시 멈춰요" onClick={() => { p.step(); }}><StepForward />한 단계</Button> : null}
        <Button size="sm" variant="ghost" onClick={() => { p.cancel(); }}><X />취소</Button></div>}
    </div>);
}
function Stage({ M, on, flip, prog, go }) {
  const s = M.status, t = M.todo, cast = M.people;   // 12-23: 여덟 명에서 자르지 않는다. 폰은 옆으로 밀고, PC는 아래로 이어진다
  const jumps = [["book", "위키", M.wiki.open, "rb-mem-go-wiki"], ["list", "이야기", () => go("story", "이야기와 기록")], ["tool", "도구", () => go("tools", "도구")], ["set", "설정", () => go("settings", "설정")]];
  return (
    <Frame>
      <Hero kicker="장기 기억" title={M.bot} sub={M.chat} right={
        <nav aria-label="장기 기억 바로가기" className="grid grid-cols-4 gap-2 @3xl:flex">{jumps.map(([ic, label, fn, id]) => (
          <Button key={label} id={id} variant="secondary" size="sm" className="group min-w-0 justify-center whitespace-nowrap @max-3xl:h-10 @max-3xl:px-2 [&_svg]:transition-transform [&_svg]:duration-300 hover:[&_svg]:-rotate-6" onClick={fn}>{ICON[ic]}{label}</Button>))}</nav>} />

      <Card className="dk-spot flex flex-col gap-3 p-4" data-enter="" data-tour="mem-chat">
        {s.kind === "on" ? <BorderGlow width={1.5} /> : null}
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-raised text-accent ring-1 ring-inset ring-line"><Brain className="size-6" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 whitespace-nowrap"><b className="text-sm">이 채팅</b>{s.kind === "on" ? <i className="dk-ping" aria-hidden="true" /> : null}<Badge tone={TONE[s.kind]}>{STATE[s.kind]}</Badge></div>
            <p className="truncate text-sm text-sub">{s.text.replace(/^(사용 중|준비 중|준비|꺼짐|멈춤|문제)\s*·?\s*/, "")}</p>
          </div>
          <label className="flex shrink-0 items-center gap-2 text-sm"><span className="@max-xl:sr-only">이 채팅에서</span><Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" /></label>
        </div>
        {prog ? <RunBox p={prog} className="border-t border-line pt-3" />
          : t.act && t.kind !== "ok" ? <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3"><span className="min-w-0 flex-1 basis-48 text-sm text-sub">{t.text}</span>
              <Button size="sm" variant="primary" id="rb-mem-analyze" className="dk-sheen @max-xl:h-10" onClick={t.act.run}><Sparkles />{t.act.label}</Button></div> : null}
        {!prog && M.analyze && !M.analyze.inAct ? <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3"><span className="min-w-0 flex-1 basis-48 text-sm text-sub">{t.kind === "ok" ? t.text : "지난 응답을 읽어 기억으로 만들어요."}</span>
          <Button size="sm" variant="secondary" id="rb-mem-analyze-all" className="@max-xl:h-10" onClick={M.analyze.run}><Sparkles />지난 대화 분석</Button></div> : null}
      </Card>

      <div className="grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <section aria-label="등장인물">
          <Head right={<span className="flex items-center gap-3">{(M.castN ?? M.people.length) > cast.length ? <More onClick={M.wiki.open} /> : null}<More onClick={M.openRelmap}>관계도</More></span>}>등장인물 <span className="text-sm font-medium text-faint">{M.castN ?? M.people.length}</span></Head>
          {cast.length ? (
            <div className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-1 pb-2 [scrollbar-width:none] @3xl:grid @3xl:max-h-[560px] @3xl:grid-cols-3 @3xl:overflow-y-auto @5xl:grid-cols-2 @6xl:grid-cols-3">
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
const Back = ({ back }) => {
  const moon = useHeadPart({ back: { label: "장기 기억", run: () => back() } }, [back]);
  return moon ? null : <Back0 back={back} />;
};
const Back0 = ({ back }) => (
  <nav className="-mx-1 -mb-2 flex items-center" data-enter="">
    <BackLink label="장기 기억" onClick={back} />
  </nav>);
function Tile({ icon, title, sub, onClick, id, off, badge, accent }) {
  return (
    <button type="button" id={id} onClick={(e) => pressRow(e, onClick)} data-enter=""
      className={cn("dk-press dk-lift dk-spot dk-glass group flex min-h-14 items-center gap-3 rounded-lg border border-line p-3 text-left shadow-card hover:border-faint/40 @max-xl:rounded-none @max-xl:border-x-0 @max-xl:border-b-0 @max-xl:shadow-none @max-xl:first:border-t-0 @xl:p-4", off && "opacity-80")}>
      <IcoTile accent={accent && !off}>{ICON[icon] ?? <Sparkles />}</IcoTile>
      <span className="min-w-0 flex-1"><b className="block truncate text-[15px] font-bold">{title}</b>{sub ? <span className="line-clamp-2 text-xs leading-snug text-sub">{sub}</span> : null}</span>
      {badge ? <span className="min-w-5 rounded-full bg-bad px-1.5 text-center text-[11px] leading-5 font-bold text-white tabular-nums">{badge}</span> : null}
      <ChevronRight className="size-4 shrink-0 text-faint transition-transform duration-150 group-hover:translate-x-0.5" />
    </button>);
}
const Tiles = ({ children }) => <div className="grid @max-xl:overflow-hidden @max-xl:rounded-xl @max-xl:border @max-xl:border-line @max-xl:bg-surface @max-xl:shadow-card @xl:grid-cols-2 @xl:gap-3 @5xl:grid-cols-3">{children}</div>;

// 설정 화면(12-20 사용자: '자주 바꾸는 것'은 없애고, 메인 홈과 같은 결). 12-21 사용자: 위 = 장기설정(인물 위키 · NSFW 설정을 하나로, 눈에 띄게 + 장기 기억에만 있는 창),
//   아래 = 고급 설정(인물 위키·NSFW 고급 + 기록·기억 넣기 세부 + 자세한 설정)
function Feature({ f }) {
  return (
    <button type="button" id="rb-mem-go-pot" onClick={f.open} data-enter=""
      style={{ background: "color-mix(in srgb, var(--d-accent) 7%, var(--d-surface))" }}
      className="dk-press dk-lift dk-spot group relative flex w-full items-center gap-4 overflow-hidden rounded-xl border border-accent/35 p-4 text-left text-text shadow-card hover:border-accent/60 @xl:p-5">
      <BorderGlow width={1.5} />
      <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-accent text-white shadow-[0_6px_16px_-6px_var(--color-accent)] transition-transform duration-300 [transition-timing-function:var(--ease-pop)] group-hover:-rotate-6 group-hover:scale-105 [&_svg]:size-6"><BookUser /></span>
      <span className="min-w-0 flex-1"><b className="block text-[17px] font-bold tracking-[-0.02em]">{f.name}</b><span className="block text-sm text-sub">{f.sub}</span></span>
      <ChevronRight className="size-5 shrink-0 text-accent transition-transform duration-150 group-hover:translate-x-1" />
    </button>);
}
function SetPage({ M, settings, back }) {
  return (
    <Frame>
      <Back back={back} />
      <Hero kicker={`장기 기억${M.bot ? ` · ${M.bot}` : ""}`} title="설정" />
      <section aria-label="장기설정" className="flex flex-col gap-3"><Head>장기설정</Head>
        {M.feature ? <Feature f={M.feature} /> : null}
        {M.onlyHere?.length ? <Tiles>{M.onlyHere.map((r) => <Tile key={r.name} icon={r.icon} title={r.name} sub={r.sub} onClick={r.open} />)}</Tiles> : null}</section>
      <section aria-label="고급 설정" className="flex flex-col gap-3"><Head>고급 설정</Head>
        {M.advHere?.length ? <Tiles>{M.advHere.map((r) => <Tile key={r.name} id={r.id} icon={r.icon} title={r.name} sub={r.sub} onClick={r.open} />)}</Tiles> : null}
        <Card className="px-2 md:px-4" data-enter="">{settings}</Card></section>
    </Frame>);
}

// 도구 화면(12-20 사용자 '도구 부분도 설정처럼 이쁘게'): 둘러보기(세계·상황·시간선·관계도·나에 대한 기억) + 도구, 둘 다 타일
function ToolsPage({ M, back, prog }) {
  return (
    <Frame>
      <Back back={back} />
      <Hero kicker={`장기 기억${M.bot ? ` · ${M.bot}` : ""}`} title="도구" />
      {prog ? <Card className="p-4" data-enter=""><RunBox p={prog} /></Card> : null}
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
              <span className="flex items-baseline gap-1.5">{n.n == null ? <span className="text-[28px] leading-none font-bold text-faint @xl:text-[32px]" title="세는 중이에요">–</span> : <NumberTicker value={+n.n || 0} className={cn("text-[28px] leading-none font-bold tracking-[-0.04em] @xl:text-[32px]", hot && "text-accent")} />}{hot ? <i className="dk-ping" aria-hidden="true" /> : null}</span>
              <b className="text-sm font-semibold">{n.label}</b>
              <span aria-hidden="true" className="pointer-events-none absolute -right-3 -bottom-4 text-line transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110 [&_svg]:size-20">{NUM_ICON[n.key]}</span>
            </div>);
        })}</div>
      </section> : null}
      <div className={cn("grid gap-4", (M.goals?.length || M.behind?.length) && "@4xl:grid-cols-2")}>
        <Card className="dk-spot p-4 @4xl:row-span-2" aria-label="최근 기록" data-enter="">
          <Head right={<More onClick={M.openRecords}>상황 기록</More>}>최근 기록</Head>
          {M.recent.length ? <p className="-mt-1 mb-2 text-xs text-faint"># 숫자는 몇 번째 답변인지, 뒤 글자는 중요한 정도예요(D가 가장 가볍고 S·EX가 가장 중요). 중요할수록 AI에게 더 자주 알려 줘요.</p> : null}
          {M.recent.length ? <Dots live items={M.recent.map((r) => ({ who: r.who, text: r.act, at: `${r.at}${r.grade ? ` · ${r.grade}` : ""}`,
            side: r.edit ? <button type="button" data-rec-edit={r.id} onClick={r.edit} className="dk-press -my-2 -mr-1 min-h-9 shrink-0 rounded-full px-2.5 text-xs font-semibold text-accent hover:bg-accent-soft">수정</button> : null }))} />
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

// ── 인물 위키 시안 2(12-20 사용자: '만들어 놓은 그래프는? 다 필요한 정보인데 다 넣으면 보기 불편… 깔끔함은 유지하면서 그래프·이쁜 UI').
//   규칙: 카드 하나 = 묶음 하나. 카드 겉면은 그 묶음 전체를 보여 주는 그래프 하나(방사형·고리·양쪽 막대·연표·별점·몸 지도),
//   '펼치기'를 누르면 그 자리에서 열려 칸 전부와 고치기가 나온다(지금 위키의 칸이 하나도 빠지지 않게 — 아래 FOLDS가 대조표).
//   이름·색·호감·한 줄·기록은 진짜 값, 칸 안 값은 예시(SAMPLE). OK가 나면 wikiview·personv2의 실제 값과 고치기 동작으로 잇는다.
const SAMPLE = {
  kind: "숨기는 순정파", kindText: "티는 안 나는데, 한번 마음 주면 안 떠나는 타입. 할 말은 바로 해요.",
  traits: ["성실함", "조심스러움", "다정함"],
  axes: [["관계 주도성", "약간 이끎", 62, "a"], ["표현 직접성", "직설", 78, "a"], ["감정 표현", "티 안 남", 22, "a"], ["장난기", "진지함", 30, "a"], ["다정함", "잘 챙김", 74, "b"],
    ["경계심", "보통", 52, "b"], ["충동성", "약간 확 저지름", 66, "b"], ["관계 지속성", "끝까지 붙듦", 86, "a"], ["자신감", "약간 '날 싫어하나'", 38, "b"], ["눈치", "아직 몰라요", null, "b"]],
  gauges: [["호감도", 62, 300, "인식"], ["첫인상", 40, 100, "보통"], ["의심도", 12, 100, "낮음"]], unset: ["음란도"],
  facts: [["이름", "시로코"], ["종족", "인간"], ["상태이상", "없음"], ["옷차림", "교복 · 머리띠"]],
  outfit: [["머리", "머리띠"], ["겉옷", "교복 재킷"], ["상의", "블라우스"], ["하의", "체크 치마"], ["신발", "로퍼"], ["액세서리", "없음"]],
  feel: [["인간적 호감", 6, null], ["이성적 호감", 7, 6]],
  human: [["착각", 1], ["모순", 2], ["처음들", 3], ["몸의 신호", 1], ["하지 못한 말", 2]],
  ladder: ["처음 봄", "알아감", "친함", "아주 가까움", "연인"], step: 1, call: "선생님", tone: "존댓말",
  tl: [["#2", "첫 인사"], ["#5", "순찰을 같이 감"], ["#7", "걱정해 줌"]],
  relSubs: [["호감 사다리", "알아감"], ["나 앞에서의 성격", "조금 더 솔직"], ["‘나한테만’", "1개"], ["상황과의 모순", "없음"], ["둘만의 추억", "2개"], ["마음 흐름", "올라가는 중"], ["갈등", "없음"], ["기대 차이", "1개"], ["사람 앞 태도", "남 앞에선 조용"], ["오해", "없음"]],
  goals: [["선생님에게 인정받기", 60], ["호시노를 챙기기", 35]], turn: "이번 판: 조심스럽게 다가감", links: 1,
  moments: [["교실에서 선생님을 기다림", 3], ["첫 인사", 2], ["순찰", 2]], diary: 2, docs: 3, empty: 8,
  body: [["몸 상태", "보통"], ["체온", "평온"]], adult: [["성인 프로필", "기록 3칸"], ["잠자리에서", "아직 없음"], ["성적 욕망 · 이상성향", "기록 1개"], ["선호·금기 태그", "4개"], ["몸 흔적", "없음"], ["궁합", "아직 몰라요"]],
  zones: ["귀", "목", "허리"], areas: [["인물", "people"], ["세계", 0], ["상황", 1], ["시간선", 0], ["뒤에서", 0], ["안 풀린 이야기", 0]],
};
const PTABS = [["basic", "기본", <Compass key="i" />], ["heart", "마음", <MessageCircle key="i" />], ["rel", "관계", <Link2 key="i" />], ["goal", "목표", <Target key="i" />], ["mem", "기억", <BookOpen key="i" />], ["adult", "성인", <Flame key="i" />]];

// 펼치는 카드: 겉면(그래프 하나) + 펼치면 칸 전부
function Fold({ title, hint, face, children, wide, count }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className={cn("dk-spot flex flex-col p-4", (wide || open) && "@3xl:col-span-2")} data-enter="">
      <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-base font-bold">{title}{hint ? <small className="ml-1.5 text-xs font-medium text-faint">{hint}</small> : null}</h3>
        {children ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="dk-press group flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium text-sub hover:bg-raised hover:text-accent">
          {open ? "접기" : `펼치기${count ? ` · ${count}` : ""}`}<ChevronDown className={cn("size-3.5 transition-transform duration-300 [transition-timing-function:var(--ease-pop)]", open && "rotate-180")} /></button> : null}</div>
      {face}
      {open ? <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 animate-[dk-rise_320ms_var(--ease-out)]">{children}</div> : null}
    </Card>);
}
const Row = ({ k, v, edit = true }) => (
  <div className="group flex min-h-9 items-center gap-3 text-sm"><span className="w-28 shrink-0 text-faint">{k}</span><span className="min-w-0 flex-1 truncate">{v}</span>
    {edit ? <button type="button" aria-label={`${k} 고치기`} className="dk-press grid size-8 place-items-center rounded-full text-faint opacity-60 hover:bg-raised hover:text-accent group-hover:opacity-100"><Pencil className="size-3.5" /></button> : null}</div>);

// 방사형(성향): 가운데 = 낮은 쪽, 바깥 = 높은 쪽, 점선 = 보통. 처음 보일 때 가운데서 퍼진다
function Radar({ axes, size = 280 }) {
  const c = size / 2, R = size / 2 - 62, n = axes.length, ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const pt = (i, v) => [c + Math.cos(ang(i)) * R * v, c + Math.sin(ang(i)) * R * v];
  const poly = axes.map(([, , v], i) => pt(i, (v ?? 50) / 100).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto block w-full max-w-[340px] overflow-visible select-none" role="img" aria-label="성향 방사형 그래프">
      {[0.25, 0.5, 0.75, 1].map((r) => <polygon key={r} points={axes.map((_, i) => pt(i, r).join(",")).join(" ")} fill="none" stroke="var(--d-line)" strokeDasharray={r === 0.5 ? "3 4" : undefined} />)}
      {axes.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--d-line)" />; })}
      <g className="animate-[dk-radar_800ms_var(--ease-pop)_both]" style={{ transformOrigin: `${c}px ${c}px`, transformBox: "view-box" }}>
        <polygon points={poly} fill="color-mix(in srgb, var(--d-accent) 22%, transparent)" stroke="var(--d-accent)" strokeWidth="2" strokeLinejoin="round" />
        {axes.map(([, , v], i) => { const [x, y] = pt(i, (v ?? 50) / 100), strong = v != null && Math.abs(v - 50) >= 20; return <circle key={i} cx={x} cy={y} r={strong ? 4.5 : 3} fill={v == null ? "var(--d-surface)" : strong ? "var(--d-accent)" : "var(--d-text)"} stroke={v == null ? "var(--d-faint)" : "var(--d-surface)"} strokeWidth="1.5" strokeDasharray={v == null ? "2 2" : undefined} />; })}
      </g>
      {axes.map(([name, , v], i) => { const [x, y] = pt(i, 1.16), strong = v != null && Math.abs(v - 50) >= 20;
        return <text key={name} x={x} y={y} textAnchor={Math.abs(x - c) < 8 ? "middle" : x > c ? "start" : "end"} dominantBaseline="middle" fontSize="10.5" fontWeight={strong ? 700 : 500} fill={v == null ? "var(--d-faint)" : strong ? "var(--d-accent)" : "var(--d-sub)"}>{name}</text>; })}
    </svg>);
}
// 고리 게이지(수치·친밀도)
const Dial = ({ v, max = 100, label, sub, size = 76, hue }) => (
  <div className="flex flex-col items-center gap-1.5">
    <span className="relative grid place-items-center rounded-full" style={{ width: size, height: size, background: `conic-gradient(${hue != null ? `hsl(${hue} 70% 58%)` : "var(--d-accent)"} ${(Math.max(0, Math.min(1, v / max)) * 360).toFixed(1)}deg, color-mix(in srgb, var(--d-text) 9%, transparent) 0)` }}>
      <span className="absolute inset-[6px] rounded-full bg-[var(--d-surface)]" />
      <span className="relative flex flex-col items-center leading-none"><NumberTicker value={v} className="text-lg font-bold tracking-[-0.03em]" />{max !== 100 ? <small className="mt-0.5 text-[11px] text-faint">/{max}</small> : null}</span>
    </span>
    <b className="text-xs">{label}</b>{sub ? <small className="-mt-1 text-[11px] text-faint">{sub}</small> : null}
  </div>);
// 양쪽 막대(관계): 왼쪽 = 상대가 나에게, 오른쪽 = 내가 상대에게
const TwoBar = ({ label, a, b, max = 10 }) => (
  <div className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto_minmax(0,1fr)_1.25rem] items-center gap-2 text-xs">
    <b className="text-right tabular-nums text-accent">{a ?? "–"}</b>
    <span className="flex h-1.5 justify-end overflow-hidden rounded-full bg-raised">{a != null ? <i className="dk-grow block h-full rounded-full bg-accent" style={{ width: `${(a / max) * 100}%`, transformOrigin: "right center" }} /> : null}</span>
    <span className="rounded-full bg-accent-soft px-2 py-0.5 font-semibold whitespace-nowrap text-accent">{label}</span>
    <span className="h-1.5 overflow-hidden rounded-full bg-raised">{b != null ? <i className="dk-grow block h-full rounded-full bg-[color-mix(in_srgb,var(--d-text)_58%,var(--d-surface))]" style={{ width: `${(b / max) * 100}%` }} /> : null}</span>
    <b className="tabular-nums text-sub">{b ?? "–"}</b>
  </div>);
const Chips = ({ items, accent }) => <div className="flex flex-wrap gap-1.5">{items.map((t, i) => <span key={i} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", accent ? "bg-accent-soft text-accent" : "bg-raised")}>{t}</span>)}</div>;
const Stars = ({ n }) => <span className="flex gap-0.5 text-accent" aria-label={`${n}등급`}>{[1, 2, 3].map((k) => <Star key={k} className={cn("size-3.5", k <= n ? "fill-current" : "opacity-25")} />)}</span>;

function WikiPage({ M, back }) {
  const [sel, setSel] = useState(M.people[0]?.name ?? "");
  const [tab, setTab] = useState("basic");
  const p = M.people.find((x) => x.name === sel) ?? M.people[0];
  if (!p) return <Frame><Back back={back} /><Hero kicker="장기 기억" title="인물 위키" /><Card className="px-4 py-10 text-center text-sm text-faint">대화가 쌓이면 인물 문서가 생겨요</Card></Frame>;
  const mine = M.recent.filter((r) => r.who === p.name), others = M.people.filter((x) => x.name !== p.name), S = SAMPLE;
  const strong = S.axes.filter(([, , v]) => v != null).sort((a, b) => Math.abs(b[2] - 50) - Math.abs(a[2] - 50));
  return (
    <Frame>
      <Back back={back} />
      <Hero kicker={`장기 기억${M.bot ? ` · ${M.bot}` : ""}`} title="인물 위키" right={
        <nav aria-label="위키 갈래" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">{S.areas.map(([label, n]) => {
          const on = n === "people";
          return <button key={label} type="button" className={cn("dk-press flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors", on ? "border-transparent bg-accent text-accent-ink shadow-card" : "border-line bg-[var(--d-surface)] text-sub hover:text-text")}>
            {label}<span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", on ? "bg-white/25" : "bg-raised text-faint")}>{on ? M.people.length : n}</span></button>;
        })}</nav>} />

      <div className="grid gap-5 @4xl:grid-cols-[240px_minmax(0,1fr)]">
        <aside aria-label="인물" className="@4xl:sticky @4xl:top-4 @4xl:self-start">
          <Card className="hidden flex-col gap-1 p-2 @4xl:flex" data-enter="">
            <label className="mb-1 flex items-center gap-2 rounded-full bg-raised px-3 py-2 text-sm text-faint"><Search className="size-4" /><input className="min-w-0 flex-1 bg-transparent text-text outline-none placeholder:text-faint" placeholder="인물 찾기" /></label>
            {M.people.map((x) => <PersonRow key={x.name} x={x} on={x.name === p.name} pick={() => setSel(x.name)} />)}
            <button type="button" className="dk-press mt-1 flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-sm text-sub hover:border-accent/50 hover:text-accent"><Plus className="size-4" />인물 추가</button>
            <p className="mt-1 flex items-center gap-1.5 rounded-lg bg-raised/70 px-2.5 py-2 text-[11px] text-sub"><i className="size-1.5 rounded-full bg-accent" />자동 정리 멈춤 · 빈칸 {S.empty > 2 ? 2 : S.empty}명</p>
          </Card>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] @4xl:hidden">{M.people.map((x) => (
            <button key={x.name} type="button" onClick={() => setSel(x.name)} className={cn("dk-press flex shrink-0 items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 text-sm font-semibold transition-colors", x.name === p.name ? "border-[color-mix(in_srgb,var(--d-accent)_45%,var(--d-line))] bg-accent-soft text-text" : "border-line bg-[var(--d-surface)] text-sub")}>
              <Face name={x.name} hue={x.hue} cls="size-8 rounded-full text-xs" />{x.name}</button>))}
            <button type="button" aria-label="인물 추가" className="dk-press grid size-10 shrink-0 place-items-center rounded-full border border-dashed border-line text-sub"><Plus className="size-4" /></button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <Card key={p.name} className="dk-spot relative isolate overflow-hidden p-4 animate-[dk-rise_360ms_var(--ease-out)] @xl:p-5" data-enter="">
            <span aria-hidden="true" className="pointer-events-none absolute -top-24 -left-16 -z-10 size-72 rounded-full" style={{ background: `radial-gradient(closest-side, hsl(${p.hue} 75% 60% / .22), transparent)` }} />
            <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-start">
              <div className="flex min-w-0 flex-1 gap-4">
                <Face name={p.name} hue={p.hue} cls="size-20 rounded-2xl text-3xl @xl:size-24" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <p className="text-xs text-faint">인간 · 학생</p>
                  <h2 className="truncate text-2xl font-extrabold tracking-[-0.03em]">{p.name} <small className="text-sm font-medium text-faint">“{S.call}”</small></h2>
                  <p className="line-clamp-2 text-sm text-sub">{p.sum || "아직 정리된 이야기가 없어요"}</p>
                  <Chips items={[p.label || "관계 기록 중", `기억 ${mine.length}`, `일기 ${S.diary}`]} />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3 rounded-xl bg-raised/60 px-3 py-2.5 ring-1 ring-inset ring-line @2xl:w-56 @2xl:flex-col @2xl:items-stretch @2xl:gap-2 @2xl:p-3">
                <span className="flex shrink-0 items-baseline justify-between text-xs text-faint @2xl:order-1"><span>호감 · 나</span><span className="hidden @2xl:inline">인식</span></span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--d-surface)] @2xl:order-3 @2xl:flex-none"><i className="dk-grow block h-full rounded-full" style={{ width: pct(p.aff), background: `linear-gradient(90deg, hsl(${p.hue} 70% 60%), var(--d-accent))` }} /></span>
                <NumberTicker value={p.aff ?? 0} className="text-2xl leading-none font-bold tracking-[-0.04em] @2xl:order-2 @2xl:text-[32px]" />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
              <Button size="sm" variant="primary" className="dk-sheen"><Pencil />고치기</Button>
              <Button size="sm" variant="secondary"><SquarePen />편집 모드</Button>
              <Button size="sm" variant="secondary" aria-label="중요 인물로"><Star /><span className="@max-xl:hidden">중요 인물</span></Button>
              <Button size="sm" variant="ghost" aria-label="더 보기" className="ml-auto"><Ellipsis /><span className="@max-xl:hidden">더 보기</span></Button>
            </div>
          </Card>

          <div role="tablist" aria-label="인물 문서" className="sticky top-0 z-10 -mx-1 flex gap-1 overflow-x-auto rounded-full border border-line bg-[color-mix(in_srgb,var(--d-surface)_94%,transparent)] p-1 px-1 shadow-card [scrollbar-width:none]" data-enter="">
            {PTABS.map(([id, label, ic]) => (
              <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)}
                className={cn("dk-press flex min-h-9 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors [&_svg]:size-4", tab === id ? "bg-accent-soft text-accent" : "text-sub hover:text-text")}>{ic}{label}</button>))}
          </div>

          <div key={`${p.name}-${tab}`} className="grid items-start gap-4 animate-[dk-rise_320ms_var(--ease-out)] @3xl:grid-cols-2">
            {tab === "basic" ? <>
              <Fold title="성격" hint="AI가 정리 · 고치면 우선" face={<>
                <div className="rounded-lg border-l-2 border-accent bg-accent-soft/50 px-3 py-2"><b className="text-sm text-accent">{S.kind}</b><p className="text-xs text-sub">{S.kindText}</p></div>
                <p className="mt-3 text-sm leading-relaxed">{p.sum || "아직 정리된 이야기가 없어요"}</p><div className="mt-3"><Chips items={S.traits} /></div></>}>
                <Row k="기본 성격" v={p.sum} /><Row k="성격 유형" v={S.kind} /><Row k="고정 · 갱신" v="자동 갱신 중 · 고정 없음" />
              </Fold>
              <Fold title="성향" hint={`뚜렷한 축 ${strong.filter(([, , v]) => Math.abs(v - 50) >= 20).length}`} count={`${S.axes.length}축`} face={<Radar axes={S.axes} />}>
                <ul className="list-none flex flex-col gap-2.5">{S.axes.map(([name, word, v], i) => (
                  <li key={name} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
                    <span className="min-w-0"><span className="block truncate">{name}</span><span className="block truncate text-[11px] text-faint">{word}</span></span>
                    <span className="relative h-1.5 rounded-full bg-raised">{v != null ? <><i className="dk-grow absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${v}%`, "--dl": `${80 + i * 40}ms`, opacity: 0.35 + (Math.abs(v - 50) / 50) * 0.65 }} />
                      <i className="absolute top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-[var(--d-surface)] bg-accent shadow-card" style={{ left: `calc(${v}% - 6px)` }} /></> : <i className="absolute inset-0 rounded-full border border-dashed border-line" />}</span>
                    <b className="text-right tabular-nums">{v ?? "–"}</b></li>))}</ul>
                <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary">나 앞 겹쳐 보기</Button><Button size="sm" variant="secondary"><Sparkles />빈 칸 지금 채우기</Button></div>
              </Fold>
              <Fold title="수치" hint="누르면 고치기·고정" count={`${S.gauges.length + S.unset.length}개`} face={
                <div className="flex justify-around gap-2">{S.gauges.map(([name, v, max, st]) => <Dial key={name} v={v} max={max} label={name} sub={st} />)}</div>}>
                {S.gauges.map(([name, v, max, st]) => <Row key={name} k={name} v={`${v} / ${max} · ${st}`} />)}
                <div className="flex flex-wrap gap-1.5">{S.unset.map((u) => <button key={u} type="button" className="dk-press rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-sub hover:border-accent/50 hover:text-accent">+ {u}</button>)}
                  <button type="button" className="dk-press rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-sub">+ 게이지</button><button type="button" className="dk-press rounded-full px-2.5 py-1 text-xs text-sub underline-offset-2 hover:underline">게이지 관리</button></div>
              </Fold>
              <Fold title="신상 · 몸" hint="기록된 것만" count="종족·옷차림·상태" face={
                <dl className="grid grid-cols-2 gap-2">{S.facts.map(([k, v]) => <div key={k} className="rounded-lg bg-raised/60 px-3 py-2 ring-1 ring-inset ring-line"><dt className="text-[11px] text-faint">{k}</dt><dd className="truncate text-sm font-semibold">{v}</dd></div>)}</dl>}>
                <b className="text-sm">옷차림·액세서리</b><div className="grid grid-cols-2 gap-x-4 @xl:grid-cols-3">{S.outfit.map(([k, v]) => <Row key={k} k={k} v={v} />)}</div>
                <Row k="종족" v="인간 · 일반수명 70~90년" /><Row k="상태이상" v="없음 · + 추가" />
              </Fold>
            </> : tab === "heart" ? <>
              <Fold title="감정" hint="나에게" face={<div className="flex flex-col gap-3">{S.feel.map(([l, a, b]) => <TwoBar key={l} label={l} a={a} b={b} />)}<p className="flex justify-between text-[11px] text-faint"><span>← {p.name} 쪽 마음</span><span>내 쪽 마음 →</span></p></div>}>
                {S.feel.map(([l, a, b]) => <Row key={l} k={l} v={`${p.name} ${a} · 나 ${b ?? "–"}`} />)}</Fold>
              <Fold title="사람다움" count={`${S.human.reduce((s, [, n]) => s + n, 0)}개`} face={
                <div className="flex flex-wrap gap-2">{S.human.map(([k, n]) => <span key={k} className="flex items-center gap-1.5 rounded-full bg-raised px-3 py-1.5 text-sm">{k}<b className="grid size-5 place-items-center rounded-full bg-accent text-[11px] text-accent-ink">{n}</b></span>)}</div>}>
                {S.human.map(([k, n]) => <Row key={k} k={k} v={`${n}개 · 눌러서 보기`} />)}</Fold>
            </> : tab === "rel" ? <RelTab p={p} S={S} />
            : tab === "goal" ? <>
              <Fold wide title="노리는 것" count={`${S.goals.length}개`} face={
                <ul className="list-none flex flex-col gap-3">{S.goals.map(([g, v], i) => <li key={g} className="flex flex-col gap-1.5"><span className="flex justify-between text-sm"><b>{g}</b><small className="tabular-nums text-faint">{v}%</small></span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-raised"><i className="dk-grow block h-full rounded-full bg-accent" style={{ width: `${v}%`, "--dl": `${150 + i * 120}ms` }} /></span></li>)}</ul>}>
                <Row k="이번 판의 결" v={S.turn} /><Row k="주사위 · 모순" v="이번 판 주사위 보통" /><Row k="연결된 항목" v={`인물·장소·물건·목표·소문 ${S.links}개`} /></Fold>
            </> : tab === "mem" ? <>
              <Fold title="기억에 남은 순간" hint="별이 많을수록 자주 떠올림" count={`${S.moments.length}개`} face={
                <ul className="list-none flex flex-col">{S.moments.map(([t, n]) => <li key={t} className="flex items-center gap-2 border-t border-line py-2 text-sm first:border-t-0 first:pt-0"><Stars n={n} /><span className="min-w-0 flex-1 truncate">{t}</span></li>)}</ul>}>
                {S.moments.map(([t, n]) => <Row key={t} k={`${"★".repeat(n)}`} v={t} />)}</Fold>
              <Fold title="이야기 기록" count={`기록 ${mine.length} · 일기 ${S.diary} · 문서 ${S.docs}`} face={
                mine.length ? <Dots live items={mine.slice(0, 4).map((r) => ({ who: "", text: r.act, at: r.at }))} /> : <p className="text-sm text-faint">아직 쌓인 기억이 없어요</p>}>
                <Row k="기록 묶음" v={`${mine.length}개 · 비어 있는 항목 ${S.empty}`} /><Row k="일기" v={`${S.diary}편`} /><Row k="문서 관리" v={`이름 · 문서 ${S.docs}개`} /></Fold>
            </> : <AdultTab />}
          </div>
        </div>
      </div>
    </Frame>);
}
function PersonRow({ x, on, pick }) {
  return (
    <button type="button" onClick={pick} aria-current={on ? "true" : undefined}
      className={cn("dk-press group relative flex min-h-12 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors", on ? "bg-accent-soft" : "hover:bg-raised")}>
      {on ? <i aria-hidden="true" className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-accent" /> : null}
      <Face name={x.name} hue={x.hue} cls="size-9 text-sm" />
      <span className="min-w-0 flex-1"><b className="block truncate text-sm">{x.name}</b><span className="block truncate text-[11px] text-faint">{x.label || "관계 기록 중"}</span></span>
      <b className={cn("text-sm tabular-nums", on ? "text-accent" : "text-sub")}>{x.aff}</b>
    </button>);
}

// ── 위키 시안 3(12-20 사용자: '성감대나 인물별 관계가 애매… 원래처럼 보기 좋아야, 깔끔하면서 정보를 많이 편하게'):
//   그림이 곧 정보인 묶음(관계 한 쌍·마음 온도·호감 사다리·나 앞 성격·모순·몸 지도)은 접지 않고 원래 크기 그대로 크게.
//   글 위주 목록만 처음 몇 줄 + '더 보기'. 칸이 많은 탭(관계·성인)은 탭 바로 아래 목차 칩 줄(누르면 그 칸으로 감) — 원래 오른쪽 목차와 같은 역할.
const R3 = {
  rels: [{ name: "나", hue: 220, label: "선생님과 학생", h: 6, i: 3, s: 7, back: [null, 3, 6] }, { name: "호시노", hue: 48, label: "같은 반 · 걱정함", h: 5, i: 2, s: 1, back: [4, 2, 0] }],
  ladderMode: ["짝사랑", "짝사랑(상대가 더)", "엇갈림", "서로"], mode: 2,
  ladder: ["의식", "눈길", "궁금함", "호감", "설렘", "끌림", "좋아함", "빠져듦", "사랑", "깊은 사랑"], a: 7, b: 6,
  before: [["경계심", 52, 28, "너한테만 3번"], ["감정 표현", 22, 36, "너한테만 3번"], ["장난기", 30, 36, "우리끼리 농담 1"], ["다정함", 74, 80, "너한테만 3번"]],
  belief: ["그냥 성실한 학생", "6 · 끌림"],
  contra: [["겉", "무덤덤 · 할 말만 함", "속", "선생님 옆자리를 늘 비워 둠"], ["신념", "임무가 먼저", "욕망", "순찰을 핑계로 둘이 있고 싶음"]],
  stage: ["숨김", "새어 나옴", "남이 눈치챔", "들킴·맞닥뜨림", "받아들임 / 무너짐"], st: 1,
  only: [["순찰 중 손을 먼저 잡음", "…길 미끄러워.", "#6", 3], ["오늘 있었던 일을 길게 말함", "그리고 또… 아, 미안.", "#5", 2], ["커피에 시럽 두 번을 미리 넣어 둠", "", "#3", 1]],
  firsts: [["처음 이름으로 부름", "#2"], ["손잡기 (먼저)", "#6"]],
  unsaid: ["같이 있어서 좋았어"], noted: ["커피에 시럽 두 번", "비 오는 날 두통"], joke: ["자전거 뒷자리 요금 = 컵라면"], tells: [["귀 끝이 빨개짐", 4], ["시선을 창밖으로", 2]],
  zones: { 귀: 3, 목: 2, "허리·옆구리": 1, 입술: 2 },
};
const REL_TOC = [["pair", "한 쌍"], ["temp", "마음 온도"], ["ladder", "호감 사다리"], ["before", "나 앞에서"], ["belief", "착각"], ["contra", "모순"], ["only", "나한테만"], ["firsts", "처음들"], ["unsaid", "하지 못한 말"], ["tells", "몸의 신호"], ["tl", "연표"], ["call", "호칭·말투"], ["bond", "추억"]];
const ADULT_TOC = [["now", "지금 상태"], ["zones", "성감대"], ["desire", "욕망·성향"], ["tags", "선호·금기"], ["prof", "성인 프로필"], ["bed", "잠자리에서"], ["mark", "몸 흔적"], ["match", "궁합"]];

function Toc({ items }) {
  const [on, setOn] = useState(items[0][0]);
  return (
    <nav aria-label="이 탭의 칸" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] @3xl:col-span-2">{items.map(([id, label]) => (
      <button key={id} type="button" onClick={(e) => { setOn(id); e.currentTarget.getRootNode().getElementById?.(`wk-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
        className={cn("dk-press shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors", on === id ? "border-transparent bg-text text-[var(--d-bg)]" : "border-line bg-[var(--d-surface)] text-sub hover:text-text")}>{label}</button>))}
    </nav>);
}
// 큰 그림 카드(접지 않음)
const Big = ({ id, title, hint, right, wide, children }) => (
  <Card id={`wk-${id}`} className={cn("dk-spot scroll-mt-28 p-4 @xl:p-5", wide && "@3xl:col-span-2")} data-enter="">
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1 basis-56"><h3 className="text-base font-bold">{title}</h3>{hint ? <p className="text-xs text-faint">{hint}</p> : null}</div>{right}</div>
    {children}
  </Card>);
// 글 목록 카드: 처음 n줄 + 더 보기
function ListCard({ id, title, hint, items, n = 3, render }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, n);
  return (
    <Big id={id} title={title} hint={hint} right={items.length > n ? <button type="button" onClick={() => setAll(!all)} className="dk-press shrink-0 rounded-full px-2 py-1 text-xs font-medium text-sub hover:bg-raised hover:text-accent">{all ? "접기" : `더 보기 · ${items.length - n}`}</button> : null}>
      {items.length ? <ul className="list-none flex flex-col">{shown.map((x, i) => <li key={i} className="group flex items-start gap-3 border-t border-line py-2.5 first:border-t-0 first:pt-0 animate-[dk-rise_280ms_var(--ease-out)]">{render(x, i)}
        <button type="button" aria-label="지우기" className="dk-press ml-auto grid size-7 shrink-0 place-items-center rounded-full text-faint opacity-50 hover:bg-raised hover:text-bad group-hover:opacity-100"><X className="size-3.5" /></button></li>)}</ul>
        : <p className="text-sm text-faint">아직 없어요</p>}
    </Big>);
}
const Seg = ({ items, on }) => <div className="inline-flex max-w-full overflow-x-auto [scrollbar-width:none] rounded-full bg-raised p-0.5 text-xs font-semibold">{items.map((x, i) => <span key={x} className={cn("rounded-full px-2.5 py-1 whitespace-nowrap", i === on ? "bg-[var(--d-surface)] text-text shadow-card" : "text-faint")}>{x}</span>)}</div>;
const Box = ({ k, v, accent }) => <div className={cn("min-w-0 flex-1 rounded-lg px-3 py-2.5 ring-1 ring-inset", accent ? "bg-accent-soft/60 ring-[color-mix(in_srgb,var(--d-accent)_30%,transparent)]" : "bg-raised/60 ring-line")}><small className="block text-[11px] text-faint">{k}</small><b className="text-sm font-semibold">{v}</b></div>;

function RelTab({ p, S }) {
  const [who, setWho] = useState(R3.rels[0].name);
  const r = R3.rels.find((x) => x.name === who) ?? R3.rels[0];
  return <>
    {/* 인물별 관계: 한 줄에 한 사람(얼굴·관계·마음 셋). 누르면 아래가 그 사람과의 관계로 바뀜 */}
    <Card className="p-2 @3xl:col-span-2" data-enter="">
      <p className="px-2 pt-1 pb-2 text-xs text-faint">{p.name}의 모든 관계 · 누르면 아래가 그 사람과의 관계로 바뀌어요</p>
      <ul className="list-none grid gap-1 @xl:grid-cols-2">{R3.rels.map((x) => (
        <li key={x.name}><button type="button" onClick={() => setWho(x.name)} aria-pressed={x.name === who}
          className={cn("dk-press group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors", x.name === who ? "bg-accent-soft" : "hover:bg-raised")}>
          <Face name={x.name} hue={x.hue} cls="size-10 rounded-full text-sm" />
          <span className="min-w-0 flex-1"><b className="block text-sm">{x.name}</b><span className="block truncate text-[11px] text-faint">{x.label}</span></span>
          <span className="flex shrink-0 items-end gap-2">{[["인간", x.h], ["친밀", x.i], ["이성", x.s]].map(([k, v]) => (
            <span key={k} className="flex flex-col items-center gap-0.5"><span className="relative h-7 w-1.5 overflow-hidden rounded-full bg-raised"><i className="absolute inset-x-0 bottom-0 block rounded-full bg-accent" style={{ height: `${v * 10}%`, animation: "dk-rise 420ms var(--ease-out) 200ms both" }} /></span><small className="text-[11px] text-faint">{k}</small></span>))}</span>
        </button></li>))}</ul>
    </Card>
    <Toc items={REL_TOC} />
    <Big id="pair" wide title={`${p.name} ↔ ${r.name}`} hint={S.ladder[S.step]} key={`pair-${r.name}`}>
      <div className="flex flex-col gap-5 animate-[dk-rise_320ms_var(--ease-out)]">
        <div className="flex items-center justify-center gap-3 @xl:gap-8">
          <span className="flex w-20 flex-col items-center gap-1"><Face name={p.name} hue={p.hue} cls="size-14 rounded-full text-lg" /><b className="text-xs">{p.name}</b></span>
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[var(--d-accent)] @xl:max-w-24" />
          <Dial v={r.i} max={10} label="친밀도" sub="알아가는 중" size={96} />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[var(--d-accent)] @xl:max-w-24" />
          <span className="flex w-20 flex-col items-center gap-1"><Face name={r.name} hue={r.hue} cls="size-14 rounded-full text-lg" /><b className="text-xs">{r.name}</b></span>
        </div>
        <div className="flex flex-col gap-2.5"><TwoBar label="인간적 호감" a={r.h} b={r.back[0]} /><TwoBar label="이성적 호감" a={r.s} b={r.back[2]} /></div>
        <p className="-mt-2 flex justify-between text-[11px] text-faint"><span>← {p.name} 쪽 마음</span><span>{r.name} 쪽 마음 →</span></p>
      </div>
    </Big>
    <Big id="temp" wide title="마음 온도" hint="양쪽이 느끼는 감정 · 아직 없음 · 신뢰 · 적대감 · 의존 · 존경 · 두려움" right={<Button size="sm" variant="secondary"><Pencil />고치기</Button>}>
      <div className="grid gap-4 @xl:grid-cols-2">{[[`${p.name} → ${r.name}`, [r.h, r.i, r.s]], [`${r.name} → ${p.name}`, r.back]].map(([t, vs]) => (
        <div key={t} className="rounded-xl bg-raised/50 p-3 ring-1 ring-inset ring-line"><b className="mb-3 block text-xs text-sub">{t}</b>
          <div className="flex justify-around">{[["인간적 호감", 0], ["친밀도", 1], ["이성적 호감", 2]].map(([l, k]) => vs[k] == null
            ? <div key={l} className="flex flex-col items-center gap-1.5"><span className="grid size-[68px] place-items-center rounded-full border-2 border-dashed border-line text-faint">–</span><b className="text-xs">{l}</b></div>
            : <Dial key={l} v={vs[k]} max={10} label={l} size={68} hue={k === 1 ? 230 : 345} />)}</div></div>))}</div>
    </Big>
    <Big id="ladder" wide title="호감 사다리" hint="0~10 · 양쪽 값을 같이 봐요 · 단계를 건너뛰지 않아요" right={<Seg items={R3.ladderMode} on={R3.mode} />}>
      <div className="relative pt-7 pb-7">
        <div className="grid grid-cols-10 gap-1">{R3.ladder.map((s, i) => (
          <div key={s} className="flex flex-col items-center gap-1.5">
            <span className={cn("h-2.5 w-full rounded-full", i < R3.a ? "bg-[color-mix(in_srgb,var(--d-accent)_75%,transparent)]" : "bg-raised", i === R3.a - 1 && "ring-2 ring-accent ring-offset-2 ring-offset-[var(--d-surface)]")} style={i < R3.a ? { animation: `dk-rise 300ms var(--ease-out) ${i * 50}ms both` } : undefined} />
            <small className={cn("hidden text-center text-[11px] leading-tight @xl:block", i === R3.a - 1 ? "font-bold text-text" : "text-faint")}>{i + 1} {s}</small></div>))}</div>
        <span className="absolute top-0 text-xs font-semibold" style={{ left: `calc(${((R3.a - 0.5) / 10) * 100}% - 4rem)` }}>{p.name} → 나 <b className="text-accent">{R3.a} {R3.ladder[R3.a - 1]}</b></span>
        <span className="absolute bottom-0 text-xs text-sub" style={{ left: `calc(${((R3.b - 0.5) / 10) * 100}% - 3.5rem)` }}>나 → {p.name} <b>{R3.b} {R3.ladder[R3.b - 1]}</b></span>
      </div>
      <p className="mt-1 text-sm text-sub">온도차 1칸 · {p.name} 쪽이 더 앞서요</p>
    </Big>
    <Big id="before" title="나 앞에서의 성격" hint="기본 수치 + 이 관계 보정 · 인물 자체 성격은 그대로">
      <ul className="list-none flex flex-col gap-3">{R3.before.map(([k, a, b, why], i) => (
        <li key={k} className="grid grid-cols-[4.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
          <span className="text-sub">{k}</span>
          <span className="relative h-1.5 rounded-full bg-raised">
            <i className="absolute inset-y-0 rounded-full" style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(b - a)}%`, background: "linear-gradient(90deg, color-mix(in srgb, var(--d-accent) 25%, transparent), var(--d-accent))", transform: b < a ? "scaleX(-1)" : undefined }} />
            <i className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-faint" style={{ left: `calc(${a}% - 5px)` }} />
            <i className="absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full border-2 border-[var(--d-surface)] bg-accent shadow-card" style={{ left: `calc(${b}% - 7px)`, animation: `dk-rise 420ms var(--ease-pop) ${200 + i * 80}ms both` }} /></span>
          <span className="text-right text-xs leading-tight"><span className="text-faint">{a} → </span><b>{b}</b><small className="block text-[11px] text-faint">{why}</small></span>
        </li>))}</ul>
    </Big>
    <Big id="belief" title="착각" hint={`${p.name}이(가) 믿는 것과 실제`}><div className="flex items-stretch gap-2"><Box k={`${p.name}가 믿는 것 · 나는 나름`} v={R3.belief[0]} /><span className="grid place-items-center text-faint">↔</span><Box k={`실제 · 나 → ${p.name}`} v={R3.belief[1]} accent /></div></Big>
    <Big id="contra" wide title="모순" hint="겉과 속, 신념과 욕망이 부딪히는 곳">
      <div className="grid gap-3 @xl:grid-cols-2">{R3.contra.map(([a, av, b, bv]) => <div key={a} className="flex items-stretch gap-2"><Box k={a} v={av} /><span className="grid place-items-center text-faint">↔</span><Box k={b} v={bv} accent /></div>)}</div>
      <div className="mt-4 grid grid-cols-5 gap-1">{R3.stage.map((s, i) => (
        <div key={s} className="flex flex-col gap-1.5"><span className={cn("h-1.5 rounded-full", i <= R3.st ? "bg-accent" : "bg-raised")} style={i <= R3.st ? { opacity: 0.55 + i * 0.45 } : undefined} />
          <small className={cn("text-center text-[11px] leading-tight", i === R3.st ? "font-bold text-text" : "text-faint")}>{s}</small></div>))}</div>
      <p className="mt-3 text-sm text-sub">장면 방향 · <b className="text-text">살짝 새어 나와도 돼요 · 아직 들키면 안 돼요</b></p>
    </Big>
    <ListCard id="only" title="‘나한테만’" hint="자기 성향과 반대로 한 일 · 3번째 · 본인도 의식하기 시작" items={R3.only} render={([t, q, at, n]) => <>
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold", n === 3 ? "bg-accent text-accent-ink" : "bg-raised text-sub")}>{n}</span>
      <span className="min-w-0 flex-1 text-sm"><b>{t}</b>{q ? <span className="text-sub"> “{q}”</span> : null}</span><small className="shrink-0 text-[11px] text-faint">{at}</small></>} />
    <ListCard id="firsts" title="처음들" hint="인물이 기억해요 · 단계를 건너뛰지 않게" items={R3.firsts} render={([t, at]) => <><i className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" /><span className="min-w-0 flex-1 text-sm">{t}</span><small className="text-[11px] text-faint">{at}</small></>} />
    <Big id="unsaid" title="하지 못한 말 · 기억해 둔 것">
      {R3.unsaid.map((u) => <p key={u} className="rounded-lg border-l-2 border-accent bg-accent-soft/40 px-3 py-2 text-sm">“{u}” <small className="text-faint">삼킨 말</small></p>)}
      <div className="mt-3 flex flex-col gap-2 text-xs">{[["기억해 둔 것", R3.noted], ["우리끼리 농담", R3.joke]].map(([k, xs]) => <div key={k} className="flex flex-wrap items-center gap-1.5"><span className="rounded-full bg-text px-2 py-0.5 font-semibold text-[var(--d-bg)]">{k}</span>{xs.map((x) => <span key={x} className="rounded-full bg-raised px-2.5 py-1">{x}</span>)}</div>)}</div>
    </Big>
    <Big id="tells" title="몸의 신호" hint="새어 나옴 단계에서 장면에 써요"><div className="flex flex-wrap gap-2">{R3.tells.map(([t, n]) => <span key={t} className="flex items-center gap-2 rounded-full bg-raised px-3 py-1.5 text-sm">{t}<small className="text-[11px] text-faint">관찰 {n}번</small></span>)}</div></Big>
    <Big id="tl" title="관계 연표" hint="중요한 전환점만" right={<Button size="sm" variant="secondary"><Plus />전환점</Button>}>
      <div className="relative px-2 pt-2 pb-1"><span className="absolute top-[13px] right-2 left-2 h-px bg-line" />
        <ol className="relative flex list-none justify-between">{S.tl.map(([at, t], i) => <li key={at} className="flex w-20 flex-col items-center gap-1.5 text-center"><i className={cn("size-3 rounded-full ring-4 ring-[var(--d-surface)]", i === S.tl.length - 1 ? "bg-accent" : "bg-[color-mix(in_srgb,var(--d-accent)_45%,var(--d-surface))]")} /><small className="text-[11px] font-bold text-accent">{at}</small><span className="text-[11px] leading-tight text-sub">{t}</span></li>)}</ol></div></Big>
    <Big id="call" title="호칭 · 말투" hint="부르는 말 · 말투"><div className="flex gap-2"><Box k={`${p.name} → 나`} v={`“${S.call}” · ${S.tone}`} accent /><Box k={`나 → ${p.name}`} v="“시로코” · 반말" /></div></Big>
    <Big id="bond" wide title="둘만의 추억 · 마음 흐름 · 그 밖에" hint="갈등·기대 차이·사람 앞 태도·오해·애인·수치도 여기서">
      <div className="grid gap-2 @xl:grid-cols-3">{[["둘만의 추억", "2개 · 우산, 비"], ["마음 흐름", "올라가는 중 ↗"], ["갈등", "없음"], ["기대 차이", "1개"], ["사람 앞 태도", "남 앞에선 조용"], ["오해", "없음"]].map(([k, v]) => <Box key={k} k={k} v={v} />)}</div>
    </Big>
  </>;
}

// 몸 지도(시안용으로 다시 그림): 윤곽 + 부위 점 + 이름 줄. 점 색 = 단계(약간·민감·약점·불감)
const ZONE_PT = [["귀", 184, 42, "r"], ["입술", 160, 58, "r"], ["목", 160, 78, "r"], ["쇄골", 176, 92, "r"], ["겨드랑이", 128, 104, "l"], ["가슴", 146, 124, "l"], ["유두", 176, 126, "r"], ["허리·옆구리", 126, 174, "l"], ["배·배꼽", 160, 172, "r"], ["손·손가락", 100, 244, "l"], ["자궁", 160, 204, "r"], ["사타구니", 144, 240, "l"], ["클리토리스", 160, 244, "r"], ["질", 160, 252, "r"], ["허벅지 안쪽", 150, 290, "l"], ["발", 146, 404, "l"]];
const LV = { 1: ["약간", "#f6a5c0"], 2: ["민감", "#ec5b8f"], 3: ["약점", "var(--d-accent)"], 0: ["불감", "#8a8f99"] };
function BodyMap({ zones }) {
  const left = ZONE_PT.filter((z) => z[3] === "l"), right = ZONE_PT.filter((z) => z[3] === "r");
  const ly = (arr, i) => 36 + i * ((390 - 36) / Math.max(1, arr.length - 1));
  const fig = "color-mix(in srgb, var(--d-accent) 9%, var(--d-surface))", edge = "color-mix(in srgb, var(--d-accent) 35%, transparent)";
  return (
    <svg viewBox="0 0 320 420" className="mx-auto block w-full max-w-[380px] select-none" role="img" aria-label="성감대 몸 지도">
      <g fill={fig} stroke={edge} strokeWidth="1.2" strokeLinejoin="round">
        <path d="M128 92 Q112 130 108 180 Q104 222 98 248" fill="none" stroke={fig} strokeWidth="16" strokeLinecap="round" />
        <path d="M192 92 Q208 130 212 180 Q216 222 222 248" fill="none" stroke={fig} strokeWidth="16" strokeLinecap="round" />
        <path d="M144 252 Q138 330 146 404" fill="none" stroke={fig} strokeWidth="28" strokeLinecap="round" />
        <path d="M176 252 Q182 330 174 404" fill="none" stroke={fig} strokeWidth="28" strokeLinecap="round" />
        <path d="M130 86 Q160 76 190 86 Q200 124 192 160 Q186 188 198 222 Q202 244 188 258 L132 258 Q118 244 122 222 Q134 188 128 160 Q120 124 130 86 Z" />
        <rect x="152" y="62" width="16" height="22" rx="6" /><ellipse cx="160" cy="40" rx="22" ry="27" />
      </g>
      {[[left, 8, "start"], [right, 312, "end"]].map(([arr, tx, anchor]) => arr.map((z, i) => { const [name, x, y] = z, lv = zones[name], y2 = ly(arr, i), c = lv != null ? LV[lv][1] : "var(--d-faint)";
        return <g key={name}>
          <path d={`M${anchor === "start" ? tx + 62 : tx - 62} ${y2} L${x} ${y}`} fill="none" stroke={lv != null ? c : "var(--d-line)"} strokeDasharray="2 3" strokeWidth="1" />
          <text x={tx} y={y2} dominantBaseline="middle" textAnchor={anchor} fontSize="10.5" fontWeight={lv != null ? 700 : 500} fill={lv != null ? "var(--d-text)" : "var(--d-faint)"}>{name}</text>
          <circle cx={x} cy={y} r={lv != null ? 4.5 : 2.5} fill={c} className={lv === 3 ? "dk-twinkle" : undefined} />
        </g>; }))}
    </svg>);
}
function AdultTab() {
  const set = Object.entries(R3.zones);
  return <>
    <Toc items={ADULT_TOC} />
    <Big id="now" wide title="지금 상태" hint="몸 상태 · 월경·임신">
      <div className="grid gap-2 @xl:grid-cols-4"><Box k="몸 상태" v="보통" /><Box k="체온" v="평온" /><Box k="흥분" v="낮음" /><Box k="월경·임신" v="기록 꺼짐" /></div>
    </Big>
    <Big id="zones" wide title="성감대" hint="모형의 점을 누르면 1→2→3(약점)→없음 · 대화에서 드러나면 기록기가 채워요" right={<Button size="sm" variant="secondary"><Sparkles />무작위로 채우기</Button>}>
      <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
        <div className="rounded-2xl bg-raised/40 p-3 ring-1 ring-inset ring-line">
          <div className="mb-2 flex justify-center gap-2"><Seg items={["앞", "뒤"]} on={0} /><Seg items={["여", "남", "자동"]} on={2} /></div>
          <BodyMap zones={R3.zones} />
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">{[1, 2, 3, 0].map((k) => <span key={k} className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: LV[k][1] }} />{LV[k][0]}</span>)}<span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[#9b87f5]" />개발도</span></div>
          <ul className="list-none flex flex-col">{set.sort((a, b) => b[1] - a[1]).map(([z, lv]) => (
            <li key={z} className="flex items-center gap-3 border-t border-line py-2 text-sm first:border-t-0"><i className="size-2.5 rounded-full" style={{ background: LV[lv][1] }} /><b className="flex-1">{z}</b>
              <span className="flex gap-0.5">{[1, 2, 3].map((k) => <i key={k} className={cn("h-1.5 w-4 rounded-full", k <= lv ? "bg-accent" : "bg-raised")} />)}</span><small className="w-8 text-right text-xs text-sub">{LV[lv][0]}</small></li>))}</ul>
        </div>
      </div>
    </Big>
    <Big id="desire" wide title="성적 욕망 · 이상성향" right={<div className="flex gap-2"><Button size="sm" variant="secondary">다시 뽑기</Button><Button size="sm" variant="primary"><Plus />직접 추가</Button></div>}>
      <div className="grid gap-3 @xl:grid-cols-2">{[["성적 욕망", "#ec5b8f"], ["이상성향", "#9b87f5"]].map(([k, c]) => <div key={k} className="rounded-xl bg-raised/50 px-3.5 py-3 ring-1 ring-inset ring-line" style={{ boxShadow: `inset 3px 0 0 ${c}` }}><b className="text-sm">{k} <small className="font-normal text-faint">0개</small></b><p className="text-xs text-faint">아직 없어요</p></div>)}</div>
    </Big>
    <Big id="tags" title="선호·금기 태그" hint="선호는 장면에, 금기는 ‘절대 넘지 않는 선’으로"><div className="flex flex-col gap-2"><div className="flex flex-wrap gap-1.5"><span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent">+ 선호 추가</span></div><div className="flex flex-wrap gap-1.5"><span className="rounded-full bg-raised px-2.5 py-1 text-xs text-sub">+ 금기 추가</span></div></div></Big>
    <Big id="prof" title="성인 프로필" hint="기본 성격과 함께 만들어져요" right={<Button size="sm" variant="secondary">지금 만들기</Button>}><p className="text-sm text-faint">아직 없어요 · 직접 만들기 · 가져오기</p></Big>
    <Big id="bed" wide title="잠자리에서 · 몸 흔적 · 궁합" hint="대화에서 드러나면 기록기가 더해요">
      <div className="flex flex-wrap gap-1.5">{["처음 경험", "판타지", "신음·말투", "끝난 뒤", "좋다는 신호", "싫다는 신호", "피임 태도"].map((t) => <span key={t} className="rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-sub">+ {t}</span>)}</div>
      <div className="mt-3 grid gap-2 @xl:grid-cols-2"><Box k="몸 흔적" v="없음" /><Box k="궁합" v="아직 몰라요" /></div>
    </Big>
  </>;
}

// ── 인물 위키 시안 5(12-20 사용자: '바꾸기 전이랑 다를 게 없지 않아?' · 앞선 시안: '정보가 너무 축소된 느낌').
//   '기본' 탭만 시범. 원래 기본 탭의 칸·글·값을 하나도 빼거나 접지 않고 첫 화면에 다 두되, 배치와 그림은 새로 짠다.
//   묶음마다 색 하나(아이콘 칸·옅은 빛) · 제목 17px + 설명 한 줄 · 성향 = 큰 방사형 + 양끝 막대(축 이름·양끝 낱말·기운 낱말·값 전부) ·
//   수치 = 고리 칸 · 옷차림 = 부위 칸 · 종족 = 기준 수명 + 종족 칩 전부. 값은 예시(S5), OK가 나면 personv2·wikiview의 실제 값·동작으로 잇는다.
const AX5 = [
  ["관계 주도성", "따라감", "이끎", 62, 0], ["표현 직접성", "돌려 말함", "직설", 78, 0], ["감정 표현", "티 안 남", "다 보임", 22, 0], ["장난기", "진지함", "놀리기 좋아함", 30, 0], ["다정함", "무심함", "잘 챙김", 74, 0],
  ["경계심", "쉽게 믿음", "벽이 높음", 52, 1], ["충동성", "신중", "확 저지름", 66, 1], ["관계 지속성", "쉽게 놓음", "끝까지 붙듦", 86, 1], ["자신감", "‘날 싫어하나’", "‘날 좋아하네’", 38, 1], ["눈치", "끝까지 모름", "금방 알아챔", null, 1]];
const ME5 = [70, 80, 40, 44, 82, 40, 60, 88, 50, null];   // '나 앞에서' 겹쳐 보기 예시 값
const pole5 = ([, lo, hi, v]) => v == null ? "아직 몰라요" : v >= 70 ? hi : v <= 30 ? lo : v >= 60 ? `약간 ${hi}` : v <= 40 ? `약간 ${lo}` : "보통";
const GC5 = ["var(--d-accent)", "color-mix(in srgb, var(--d-text) 58%, var(--d-surface))"];   // 묶음 색: 관계·표현 / 마음·태도
const SLOTS5 = ["머리", "얼굴", "겉옷", "상의", "속옷(위)", "하의", "속옷(아래)", "다리", "신발"];
const TOC5 = [["id", "신상", 212, IdCard], ["core", "기본 성격", 268, UserRound], ["axes", "성향", null, SlidersHorizontal], ["nums", "수치", 32, Gauge], ["cond", "상태이상", 350, Thermometer], ["outfit", "옷차림·액세서리", 176, Shirt], ["race", "종족", 142, Dna]];
const TOCS5 = { base: TOC5 };
// 12-20 메인 홈과 같은 결: 묶음마다 다른 색을 쓰지 않고 회색 바탕 + 포인트 색 하나(hue 인자는 자리만 남김)
const tint5 = (h, a = 0.15) => `color-mix(in srgb, var(--d-text) ${Math.round(a * 40)}%, transparent)`;
const ink5 = () => "var(--d-accent)";
const SLATE5 = "color-mix(in srgb, var(--d-text) 58%, var(--d-surface))";

const Ed5 = createContext(false);   // 편집 켜짐: 칸마다 고치기·추가 단추가 보인다(보기 상태엔 정보만)
const EdOnly = ({ children }) => { const e = useContext(Ed5); return e ? children : null; };
const Pill5 = ({ keep, ...r }) => { const e = useContext(Ed5); return keep || e ? <Pill5b {...r} /> : null; };
const Pill5b = ({ children, primary, danger, cls, ...r }) => (
  <button type="button" {...r} className={cn("dk-press inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors [&_svg]:size-3.5",
    primary ? "bg-accent text-accent-ink shadow-card" : danger ? "bg-bad/10 text-bad" : "bg-raised text-sub hover:text-accent", cls)}>{children}</button>);
const Note5 = ({ children }) => <p className="flex items-start gap-1.5 text-xs leading-relaxed text-faint"><Info className="mt-0.5 size-3.5 shrink-0" />{children}</p>;

// 묶음 카드: 색 아이콘 칸 + 제목·설명 + 오른쪽 단추. 차례로 떠오른다
function Sec5({ id, i = 0, right, bare, title: t0, icon: I0, children }) {
  const hit = t0 ? null : Object.values(TOCS5).flat().find((t) => t[0] === id), title = t0 ?? hit[1], Ic = I0 ?? hit[3], kids = [].concat(children);
  return (
    <Card id={`wk5-${id}`} className="@container dk-spot relative isolate scroll-mt-20 overflow-hidden rounded-[24px] p-4 animate-[dk-rise_480ms_var(--ease-out)_both] @xl:p-5" style={{ animationDelay: `${80 + i * 70}ms` }}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-5 -bottom-7 -z-10 text-[color-mix(in_srgb,var(--d-text)_3.5%,transparent)] @max-md:hidden [&_svg]:size-32 [&_svg]:stroke-[1.1]"><Ic /></span>
      {bare ? null : <header className="mb-4 flex flex-wrap items-start gap-x-3 gap-y-2">
        <span className="dk-ico grid size-11 shrink-0 place-items-center rounded-[14px] bg-raised text-sub ring-1 ring-inset ring-line [&_svg]:size-5"><Ic /></span>
        <div className={cn("min-w-0 flex-1 basis-32", right && "@max-md:basis-[calc(100%-56px)]")}><h3 className="text-[17px] leading-tight font-bold tracking-[-0.02em]">{title}</h3>{kids[0]}</div>
        {right ? <div className="flex flex-wrap gap-1.5 @max-md:pl-[56px]">{right}</div> : null}
      </header>}
      {kids.slice(1)}
    </Card>);
}
const Sub5 = ({ children }) => <p className="mt-1 text-xs leading-relaxed text-faint">{children}</p>;

// 큰 방사형: 축마다 이름 + 기운 낱말·값. 가운데서 퍼지고, 점은 차례로 톡, '나 앞' 겹쳐 보기는 점선 도형
function Radar5({ me }) {
  const S = 400, c = S / 2, R = 100, n = AX5.length, ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const pt = (i, v) => [c + Math.cos(ang(i)) * R * v, c + Math.sin(ang(i)) * R * v];
  const poly = (vals) => vals.map((v, i) => pt(i, (v ?? 50) / 100).join(",")).join(" ");
  return (
    <svg viewBox={`-44 52 ${S + 88} ${S - 92}`} className="mx-auto block w-full max-w-[500px] overflow-visible select-none" role="img" aria-label="성향 방사형 그래프">
      <defs><radialGradient id="wk5-rg"><stop offset="0" stopColor="var(--d-accent)" stopOpacity=".05" /><stop offset="1" stopColor="var(--d-accent)" stopOpacity=".14" /></radialGradient></defs>
      <polygon points={AX5.map((_, i) => pt(i, 1).join(",")).join(" ")} fill="url(#wk5-rg)" />
      {[0.25, 0.5, 0.75, 1].map((r) => <polygon key={r} points={AX5.map((_, i) => pt(i, r).join(",")).join(" ")} fill="none" stroke="var(--d-line)" strokeWidth={r === 1 ? 1.2 : 1} strokeDasharray={r === 0.5 ? "4 4" : undefined} />)}
      {AX5.map((a, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--d-line)" />; })}
      {me ? <polygon points={poly(ME5)} fill="color-mix(in srgb, var(--d-text) 7%, transparent)" stroke="var(--d-text)" strokeWidth="1.6" strokeDasharray="5 4" strokeLinejoin="round" className="animate-[dk-radar_600ms_var(--ease-pop)_both]" style={{ transformOrigin: `${c}px ${c}px`, transformBox: "view-box" }} /> : null}
      <g className="animate-[dk-radar_850ms_var(--ease-pop)_both]" style={{ transformOrigin: `${c}px ${c}px`, transformBox: "view-box", animationDelay: "200ms" }}>
        <polygon points={poly(AX5.map((a) => a[3]))} fill="color-mix(in srgb, var(--d-accent) 24%, transparent)" stroke="var(--d-accent)" strokeWidth="2.2" strokeLinejoin="round" />
      </g>
      {AX5.map((a, i) => { const v = a[3], [x, y] = pt(i, (v ?? 50) / 100), strong = v != null && Math.abs(v - 50) >= 20;
        return <circle key={i} cx={x} cy={y} r={strong ? 5.5 : 4} fill={v == null ? "var(--d-surface)" : GC5[a[4]]} stroke={v == null ? "var(--d-faint)" : "var(--d-surface)"} strokeWidth="2" strokeDasharray={v == null ? "2 2" : undefined}
          className="animate-[dk-fade-in_400ms_var(--ease-out)_both]" style={{ animationDelay: `${600 + i * 45}ms` }} />; })}
      {AX5.map((a, i) => { const v = a[3], [x, y] = pt(i, 1.17), strong = v != null && Math.abs(v - 50) >= 20, anchor = Math.abs(x - c) < 10 ? "middle" : x > c ? "start" : "end";
        const dy = Math.abs(x - c) < 10 ? (y < c ? -14 : 8) : -5;
        return (
          <g key={a[0]} className="animate-[dk-fade-in_500ms_var(--ease-out)_both]" style={{ animationDelay: `${300 + i * 40}ms` }}>
            <text x={x} y={y + dy} textAnchor={anchor} fontSize="15" fontWeight="700" fill={v == null ? "var(--d-faint)" : "var(--d-text)"}>{a[0]}</text>
            <text x={x} y={y + dy + 17} textAnchor={anchor} fontSize="13" fontWeight={strong ? 700 : 500} fill={v == null ? "var(--d-faint)" : strong ? GC5[a[4]] : "var(--d-sub)"}>{pole5(a)}{v != null ? ` · ${v}` : ""}</text>
          </g>); })}
    </svg>);
}
// 양끝 막대: 축 이름 · 기운 낱말 · 값 / 양끝 낱말 · 가운데(보통)에서 기운 쪽으로 자란다
function Axis5({ a, i, open, toggle }) {
  const [name, lo, hi, v, g] = a, strong = v != null && Math.abs(v - 50) >= 20, col = GC5[g];
  return (
    <li className="animate-[dk-rise_420ms_var(--ease-out)_both]" style={{ animationDelay: `${250 + i * 45}ms` }}>
      <button type="button" aria-expanded={open} onClick={toggle} className="dk-press group flex w-full flex-col gap-1.5 rounded-xl px-2.5 py-2 text-left hover:bg-raised/70">
        <span className="flex items-center gap-2 text-sm">
          <i className="size-2 shrink-0 rounded-full" style={{ background: col }} />
          <b className="min-w-0 flex-1 truncate font-semibold">{name}</b>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap", v == null ? "border border-dashed border-line text-faint" : strong ? "text-white" : "bg-raised text-sub")} style={strong ? { background: col } : undefined}>{pole5(a)}</span>
          <b className="w-7 text-right tabular-nums">{v ?? "–"}</b>
        </span>
        <span className="relative block h-2 rounded-full bg-raised">
          <i className="absolute inset-y-[-3px] left-1/2 w-px border-l border-dashed border-faint/60" />
          {v != null ? <>
            <i className="dk-grow absolute inset-y-0 rounded-full" style={{ left: `${Math.min(50, v)}%`, width: `${Math.abs(v - 50)}%`, background: col, transformOrigin: v >= 50 ? "left center" : "right center", "--dl": `${350 + i * 45}ms` }} />
            <i className="absolute top-1/2 size-3.5 rounded-full border-[2.5px] border-[var(--d-surface)] shadow-card animate-[dk-fade-in_300ms_var(--ease-out)_both]" style={{ left: `calc(${v}% - 7px)`, marginTop: "-7px", background: col, animationDelay: `${800 + i * 45}ms` }} />
          </> : <i className="absolute inset-0 rounded-full border border-dashed border-line" />}
        </span>
        <span className="flex justify-between text-[11px]"><span className={cn(v != null && v < 50 ? "font-semibold text-sub" : "text-faint")}>{lo}</span><span className={cn(v != null && v > 50 ? "font-semibold text-sub" : "text-faint")}>{hi}</span></span>
      </button>
      {open ? <p className="mx-2.5 mb-1 rounded-lg bg-raised/70 px-3 py-2 text-xs leading-relaxed text-sub animate-[dk-rise_240ms_var(--ease-out)]">{name}: ‘{lo}’ ↔ ‘{hi}’. {v == null ? "아직 관찰한 장면이 없어요." : `지금은 ‘${pole5(a)}’ 쪽이에요.`}</p> : null}
    </li>);
}
// 고리 칸(수치)
function Ring5({ v, max, min = 0, size = 84, hue }) {
  const r = (size - 10) / 2, C = 2 * Math.PI * r, f = v == null ? 0 : Math.max(0, Math.min(1, (v - min) / Math.max(1, max - min))), gid = `wk5-ring-${hue ?? "a"}`;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90"><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--d-line)" strokeWidth={size > 70 ? 7 : 6} strokeDasharray={v == null ? "3 4" : undefined} />
        {v != null ? <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${gid})`} strokeWidth={size > 70 ? 7 : 6} strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - f)} className="animate-[dk-draw_1100ms_var(--ease-out)_both]" style={{ "--len": C, animationDelay: "350ms" }} /> : null}
        <defs><linearGradient id={gid}><stop offset="0" stopColor="color-mix(in srgb, var(--d-accent) 55%, var(--d-surface))" /><stop offset="1" stopColor="var(--d-accent)" /></linearGradient></defs></svg>
      <span className="relative flex flex-col items-center leading-none">{v == null ? <b className="text-lg text-faint">—</b> : <NumberTicker value={v} className={cn("font-extrabold tracking-[-0.04em]", size > 70 ? "text-xl" : size < 60 ? "text-[13px]" : "text-lg")} />}{size < 60 ? null : <small className="mt-0.5 text-[11px] text-faint">/{max}</small>}</span>
    </span>);
}
function WikiPage5({ M, back }) {
  const [sel, setSel] = useState(M.people[0]?.name ?? "");
  const [tab, setTab] = useState("base");
  const [view, setView] = useState("both");
  const [me, setMe] = useState(false);
  const [openAx, setOpenAx] = useState(-1);
  const [fold, setFold] = useState(false);
  const [act, setAct] = useState("id");
  const [edit, setEdit] = useState(false);
  const [more, setMore] = useState(false);
  const [area, setArea] = useState("people");   // 위키 구역(1층 밑줄 탭)
  const [toc, setToc] = useState(false);
  const rootRef = useRef(null);
  const p = M.people.find((x) => x.name === sel) ?? M.people[0];
  useEffect(() => {   // 오른쪽 목차: 지금 보이는 묶음에 불
    const root = rootRef.current; if (!root || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver((es) => { const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (vis) setAct(vis.target.id.slice(4)); }, { rootMargin: "-10% 0px -60% 0px" });
    root.querySelectorAll("[id^='wk5-']").forEach((el) => io.observe(el)); return () => io.disconnect();
  }, [tab, p?.name]);
  useEffect(() => { setAct(TOCS5[tab][0][0]); }, [tab]);
  if (!p) return <Frame><Back back={back} /><Hero kicker="장기 기억" title="인물 위키" /><Card className="px-4 py-10 text-center text-sm text-faint">대화가 쌓이면 인물 문서가 생겨요</Card></Frame>;
  const jump = (id) => { setToc(false); rootRef.current?.querySelector(`#wk5-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const strong = AX5.filter((a) => a[3] != null && Math.abs(a[3] - 50) >= 20).sort((a, b) => Math.abs(b[3] - 50) - Math.abs(a[3] - 50));
  const mid = AX5.filter((a) => !strong.includes(a));
  const mine = M.recent.filter((r) => r.who === p.name).length;
  const MORE = [[Pencil, "기록 고치기"], [UserPen, "이름·별칭 고치기"], [History, "회귀"], [ArrowUpRight, "다른 봇으로"], [FileText, "요약 정리"], [MessageSquareText, "직접 지시하기"], [Trash2, "인물 삭제", true]];
  const C5 = areaCounts5(SAMPLE5);
  const AREAS = [["people", "인물", M.people.length, Users], ["world", "세계", C5.world, Globe], ["scene", "상황", C5.scene, Compass], ["timeline", "시간선", C5.timeline, Clock], ["behind", "뒤에서", C5.behind, Eye], ["open", "안 풀린 이야기", C5.open, CircleHelp]];
  const TABS = [["base", "기본", Compass], ["mind", "마음", MessageCircle], ["rel", "관계", Link2], ["goal", "목표", Target], ["mem", "기억", BookOpen], ["nsfw", "성인", Flame]];
  const tabBtns = TABS.map(([id, label, Ic]) => (
    <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => { setTab(id); setToc(false); }}
      className={cn("dk-press flex min-h-10 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-xl px-1 text-sm font-semibold whitespace-nowrap transition-colors [&_svg]:size-4 @max-2xl:[&_svg]:hidden @2xl:px-3", tab === id ? "bg-[var(--d-surface)] text-accent shadow-card" : "text-faint hover:text-sub")}><Ic />{label}</button>));
  const tocList = <nav aria-label="이 탭 목차" className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--d-surface)] p-1.5 shadow-card ring-1 ring-inset ring-line animate-[dk-rise_220ms_var(--ease-out)]">{TOCS5[tab].map(([id, label, hue, Ic]) => (
    <button key={id} type="button" onClick={() => jump(id)} className={cn("dk-press flex min-h-10 items-center gap-2 rounded-xl px-2.5 text-left text-[13px] leading-tight [&_svg]:size-4", act === id ? "bg-raised font-semibold text-text" : "text-sub")}><span className={cn("shrink-0", act === id ? "text-accent" : "text-faint")}><Ic /></span>{label}</button>))}</nav>;
  const editBar = edit ? <div className="flex items-center gap-3 rounded-2xl bg-accent px-4 py-2 text-sm text-accent-ink shadow-card animate-[dk-rise_260ms_var(--ease-out)]"><SquarePen className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">편집 중<span className="@max-xl:hidden"> · 칸마다 고치기·추가 단추가 보여요</span></span><button type="button" onClick={() => setEdit(false)} className="dk-press shrink-0 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">끝내기</button></div> : null;
  return (
    <Frame>
      <Back back={back} />
      <Hero kicker={`장기 기억${M.bot ? ` · ${M.bot} 기록 보기` : ""}${M.chat ? ` · ${M.chat}` : ""}`} title={area === "people" ? "인물 위키" : "위키"} />

      {/* 1층 · 위키 구역: 밑줄 탭(위키 전체를 바꾼다) */}
      <ScrollNav5 label="위키 구역">{AREAS.map(([key, label, n, Ic]) => { const on = area === key; return (
        <button key={label} type="button" onClick={() => { setArea(key); setEdit(false); }} aria-current={on ? "page" : undefined} className={cn("dk-area dk-press relative flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-sm font-semibold transition-colors [&_svg]:size-4", on ? "text-text" : "text-faint hover:text-sub")}>
          <Ic />{label}<span className={cn("text-[11px] tabular-nums", on ? "text-accent" : "")}>{n}</span>
          {on ? <i className="absolute inset-x-2 -bottom-px h-[3px] rounded-t-full bg-accent" /> : null}</button>); })}</ScrollNav5>

      {area !== "people" ? <Ed5.Provider value={edit}><AreaBody5 area={area} M={M} D={SAMPLE5} edit={edit} setEdit={setEdit} sample /></Ed5.Provider> : false ? <Card className="flex flex-col items-center gap-2 px-4 py-12 text-center animate-[dk-rise_320ms_var(--ease-out)]"><Sparkles className="size-6 text-accent" /><b>이 구역은 다음 차례에 새로 그려요</b><p className="text-sm text-faint">지금은 인물·세계·상황 구역만 시안이에요</p></Card> : <>
      {/* 2층 · 인물 고르기: 얼굴 동그라미 줄(옅은 판 위) */}
      <section aria-label="인물 고르기" className="flex flex-col gap-3 rounded-[24px] bg-raised/45 p-3 ring-1 ring-inset ring-line animate-[dk-rise_400ms_var(--ease-out)_both] @xl:p-4" style={{ animationDelay: "80ms" }}>
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-sm">인물 <span className="font-medium text-faint tabular-nums">{M.people.length}</span></b>
          <button type="button" className="dk-press ml-auto flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-sub hover:text-text"><i className="size-1.5 rounded-full bg-warn" />자동 정리 멈춤 · 빈칸 2명<b className="text-accent">자세히</b></button>
        </div>
        <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          {M.people.map((x) => { const on = x.name === p.name;
            return <button key={x.name} type="button" onClick={() => setSel(x.name)} aria-current={on ? "true" : undefined} className="dk-press group flex w-16 shrink-0 flex-col items-center gap-1.5">
              <span className={cn("rounded-full p-[3px] transition-[box-shadow] duration-300", on ? "shadow-[0_0_0_2.5px_var(--d-accent)]" : "shadow-[0_0_0_1px_var(--d-line)]")}><Face name={x.name} hue={x.hue} cls="size-12 rounded-full text-lg" /></span>
              <span className={cn("max-w-full truncate text-xs", on ? "font-bold text-text" : "text-sub")}>{x.name}</span></button>; })}
          <button type="button" className="dk-press flex w-16 shrink-0 flex-col items-center gap-1.5 text-sub hover:text-accent"><span className="grid size-[54px] place-items-center rounded-full border-2 border-dashed border-line"><Plus className="size-5" /></span><span className="text-xs">추가</span></button>
          <button type="button" className="dk-press flex w-16 shrink-0 flex-col items-center gap-1.5 text-sub hover:text-accent"><span className="grid size-[54px] place-items-center rounded-full bg-[var(--d-surface)] ring-1 ring-inset ring-line"><Search className="size-5" /></span><span className="text-xs">찾기</span></button>
        </div>
      </section>

      {/* 프로필 표지: 퍼스널 컬러 띠 + 얼굴 + 이름·한 줄·태그 + 호감 고리 + 단추 10개 전부 */}
      <Card key={p.name} className="relative isolate overflow-hidden rounded-[24px] p-0 animate-[dk-rise_460ms_var(--ease-out)_both]" style={{ animationDelay: "100ms" }}>
        <div className="dk-glint h-24 @xl:h-28" style={{ background: `linear-gradient(115deg, color-mix(in srgb, hsl(${p.hue} 70% 68%) 42%, var(--d-surface)), color-mix(in srgb, var(--d-accent) 14%, var(--d-surface)) 70%, var(--d-surface))` }}>
          <span aria-hidden="true" className="absolute inset-0 opacity-40" style={{ background: "radial-gradient(60% 120% at 85% 0%, rgba(255,255,255,.55), transparent 60%)" }} />
        </div>
        <div className="relative flex flex-col gap-4 px-4 pb-4 @xl:px-6 @xl:pb-5">
          <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-end">
            <div className="flex min-w-0 flex-1 items-end gap-4">
              <Face name={p.name} hue={p.hue} cls="-mt-10 size-20 rounded-[22px] text-3xl ring-4 !ring-[var(--d-surface)] shadow-card @xl:-mt-12 @xl:size-24" />
              <div className="min-w-0 flex-1 pt-3"><h2 className="truncate text-[26px] leading-tight font-extrabold tracking-[-0.04em]">{p.name}</h2>
                <div className="mt-1 flex flex-wrap gap-1.5"><span className="flex items-center gap-1 rounded-full bg-raised px-2.5 py-1 text-xs font-medium"><Users className="size-3.5 text-faint" />관계 {M.people.length}명</span><span className="flex items-center gap-1 rounded-full bg-raised px-2.5 py-1 text-xs font-medium"><BookOpen className="size-3.5 text-faint" />기억 {mine || 4}</span></div></div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-raised/60 p-2.5 pr-4 ring-1 ring-inset ring-line @3xl:mt-3 @3xl:w-64">
              <Ring5 v={p.aff ?? 62} max={300} size={72} />
              <div className="min-w-0 flex-1"><p className="text-xs text-faint">호감도 상태 · 나</p><b className="block text-lg leading-tight">인식</b><span className="mt-1 inline-flex items-center gap-1 rounded-full bg-ok/12 px-2 py-0.5 text-[11px] font-semibold text-ok"><TrendingUp className="size-3" />최근 +22</span></div>
            </div>
          </div>
          <p className="text-[15px] leading-relaxed text-sub">{p.sum || "차분하고 성실한 학생. 선생님을 믿고 따른다."}</p>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-line px-3 py-2.5">
            <span className="relative grid size-9 shrink-0 place-items-center"><i className="absolute inset-0 rounded-full opacity-40 blur-[6px]" style={{ background: `hsl(${p.hue} 75% 60%)` }} /><i className="relative size-7 rounded-full ring-2 ring-[var(--d-surface)]" style={{ background: `hsl(${p.hue} 72% 60%)` }} /></span>
            <span className="min-w-0 flex-1 basis-40"><b className="text-sm">퍼스널 컬러 <span className="font-medium text-faint">· 임시 색</span></b><small className="block text-xs text-faint">인물이 처음 기록될 때 AI가 정해요</small></span>
            <Pill5>바꾸기</Pill5>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <Button size="sm" variant={edit ? "secondary" : "primary"} aria-pressed={edit} onClick={() => setEdit(!edit)} className={cn(!edit && "dk-sheen")}>{edit ? <X /> : <SquarePen />}{edit ? "편집 끝내기" : "편집"}</Button>
            <Button size="sm" variant="secondary"><Star />중요 인물로</Button>
            <Button size="sm" variant="secondary"><Users />인물 합치기</Button>
            <Button size="sm" variant="ghost" aria-expanded={more} onClick={() => setMore(!more)} className="ml-auto"><Ellipsis /><span className="@max-md:sr-only">더 보기</span><ChevronDown className={cn("transition-transform duration-300", more && "rotate-180")} /></Button>
          </div>
          {more ? <div className="-mt-1 grid grid-cols-2 gap-1.5 rounded-2xl bg-raised/50 p-1.5 ring-1 ring-inset ring-line animate-[dk-rise_260ms_var(--ease-out)] @xl:grid-cols-4">{MORE.map(([Ic, label, danger]) => (
            <button key={label} type="button" className={cn("dk-press flex min-h-10 items-center gap-2 rounded-xl px-3 text-left text-sm [&_svg]:size-4 hover:bg-[var(--d-surface)]", danger ? "text-bad" : "text-sub hover:text-text")}><Ic />{label}</button>))}</div> : null}
        </div>
      </Card>

      {/* 3층 · 이 인물 문서 탭: 옅은 판 위 흰 손잡이. 폰에선 구역·인물 줄은 스크롤과 함께 올라가고 이 줄만 위에 얇게 붙어 따라온다 */}
      <div className="sticky top-0 z-20 -mx-1 -my-2 flex flex-col gap-2 bg-[var(--d-bg)] px-1 py-2">
        <div className="flex items-center gap-1.5">
          <div role="tablist" aria-label="인물 문서" className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto rounded-2xl bg-raised p-1 [scrollbar-width:none] animate-[dk-rise_400ms_var(--ease-out)_both]" style={{ animationDelay: "160ms" }}>{tabBtns}</div>
          <button type="button" aria-expanded={toc} aria-label="이 탭 목차" onClick={() => setToc(!toc)} className={cn("dk-press grid size-11 shrink-0 place-items-center rounded-2xl transition-colors @5xl:hidden [&_svg]:size-5", toc ? "bg-accent text-accent-ink" : "bg-raised text-sub")}><List /></button>
        </div>
        {toc ? tocList : null}
        {editBar}
      </div>

      <Ed5.Provider value={edit}>
      <div ref={rootRef} key={`${p.name}-${tab}`} className="grid items-start gap-5 @5xl:grid-cols-[minmax(0,1fr)_200px]">
        <div className="flex min-w-0 flex-col gap-4">
          {tab === "mind" ? <MindTab5 p={p} go={() => setTab("rel")} /> : tab === "rel" ? <RelTab5 p={p} /> : tab === "goal" ? <GoalTab5 /> : tab === "mem" ? <MemTab5 /> : tab === "nsfw" ? <AdultTab5 p={p} /> : <>
          <div className="grid gap-4 @3xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <Sec5 id="id" i={0} right={<Pill5><Plus />칸 추가</Pill5>}><Sub5>기록된 것만 보여요</Sub5>
              <dl className="grid grid-cols-2 gap-2">
                <div className="group relative rounded-2xl bg-raised/60 px-3.5 py-3 ring-1 ring-inset ring-line"><dt className="text-[11px] text-faint">이름</dt><dd className="text-lg font-bold tracking-[-0.02em]">{p.name}</dd>
                  <EdOnly><button type="button" aria-label="이름 고치기" className="dk-press absolute top-2 right-2 grid size-8 place-items-center rounded-full text-faint hover:bg-[var(--d-surface)] hover:text-accent"><Pencil className="size-3.5" /></button></EdOnly></div>
                <div className="grid place-items-center rounded-2xl border border-dashed border-line px-3 py-3 text-center text-[11px] text-faint">기록되면 여기에 칸이 늘어요</div>
              </dl>
            </Sec5>
            <Sec5 id="core" i={1} right={<><Pill5><Pencil />고치기</Pill5><Pill5 primary cls="dk-sheen"><Sparkles />AI 작성</Pill5></>}><Sub5>AI가 대화를 보고 정리했어요 · 고치면 그 값이 우선이에요</Sub5>
              <blockquote className="relative rounded-2xl px-4 py-3.5 text-[15px] leading-relaxed" style={{ background: tint5(268, 0.09) }}><span aria-hidden="true" className="absolute -top-1 left-2 text-4xl leading-none font-black" style={{ color: tint5(268, 0.45) }}>“</span><span className="relative">{p.sum || "차분하고 성실한 학생. 선생님을 믿고 따른다."}</span></blockquote>
              <div className="mt-3 flex flex-wrap gap-1.5">{["성실함", "조심스러움", "다정함"].map((t, k) => <span key={t} className="rounded-full px-3 py-1 text-xs font-semibold animate-[dk-pop-in_360ms_var(--ease-pop)_both]" style={{ background: tint5(268, 0.13), color: ink5(268), animationDelay: `${450 + k * 70}ms` }}>{t}</span>)}</div>
              <button type="button" aria-expanded={fold} onClick={() => setFold(!fold)} className="dk-press mt-3 flex min-h-8 items-center gap-1 text-xs font-medium text-sub hover:text-accent"><ChevronRight className={cn("size-3.5 transition-transform duration-300", fold && "rotate-90")} />고정 · 갱신 정보</button>
              {fold ? <p className="mt-1 rounded-lg bg-raised/70 px-3 py-2 text-xs text-sub animate-[dk-rise_240ms_var(--ease-out)]">고정한 값 없음 · 대화가 이어지면 자동으로 갱신돼요</p> : null}
            </Sec5>
          </div>

          <Sec5 id="axes" i={2} right={
            <div className="inline-flex rounded-full bg-raised p-0.5 text-xs font-semibold">{[["both", "함께 보기"], ["radar", "그래프"], ["bar", "막대로 보기"]].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setView(k)} aria-pressed={view === k} className={cn("dk-press min-h-7 rounded-full px-2.5 whitespace-nowrap transition-colors", view === k ? "bg-[var(--d-surface)] text-text shadow-card" : "text-faint")}>{l}</button>))}</div>}>
            <Sub5>끝으로 갈수록 뚜렷해요 · 축이나 칩을 누르면 설명 · 값은 ‘고치기’에서</Sub5>
            {/* 성격 유형 띠 */}
            <div className="dk-glint relative flex flex-wrap items-start gap-3 rounded-2xl p-4 ring-1 ring-inset ring-[color-mix(in_srgb,var(--d-accent)_25%,transparent)]" style={{ background: "linear-gradient(120deg, color-mix(in srgb, var(--d-accent) 13%, var(--d-surface)), var(--d-surface) 75%)" }}>
              <div className="min-w-0 flex-1 basis-56"><p className="text-[11px] font-semibold tracking-wide text-accent">성격 유형</p><b className="block text-xl tracking-[-0.03em]">숨기는 순정파</b><p className="mt-1 text-sm leading-relaxed text-sub">티는 안 나는데, 한번 마음 주면 안 떠나는 타입. 할 말은 바로 해요.</p></div>
              <EdOnly><div className="flex gap-1"><button type="button" aria-label="성격 유형 고치기" className="dk-press grid size-9 place-items-center rounded-full bg-[var(--d-surface)] text-sub shadow-card hover:text-accent"><Pencil className="size-4" /></button><button type="button" aria-label="성격 유형 고정" className="dk-press grid size-9 place-items-center rounded-full bg-[var(--d-surface)] text-sub shadow-card hover:text-accent"><Pin className="size-4" /></button></div></EdOnly>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-faint"><Pin className="size-3" />직접 고정 · 추정 = 관찰 전 임시값</p>

            <div className="mt-4 grid items-start gap-5">
              {view !== "bar" ? <div className="flex flex-col items-center gap-3">
                <Radar5 me={me} />
                <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">{["관계·표현", "마음·태도"].map((g, k) => <span key={g} className="flex items-center gap-1.5 text-sub"><i className="size-2 rounded-full" style={{ background: GC5[k] }} />{g}</span>)}{me ? <span className="flex items-center gap-1.5 text-sub"><i className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: "var(--d-text)" }} />나 앞</span> : null}</div>
                <p className="text-center text-[11px] text-faint">가운데 = 낮은 쪽 · 바깥 = 높은 쪽 · 점선 = 보통 · 이름을 누르면 설명</p>
                <button type="button" aria-pressed={me} onClick={() => setMe(!me)} className={cn("dk-press flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors", me ? "border-transparent bg-raised text-text" : "border-line text-sub hover:text-text")}>
                  <span className="text-xs text-faint">이 사람 앞에서</span><b className="font-semibold">나 앞 겹쳐 보기</b><span className={cn("relative h-5 w-9 rounded-full transition-colors", me ? "bg-accent" : "bg-raised")}><i className={cn("absolute top-0.5 size-4 rounded-full bg-white shadow-card transition-[left] duration-300 [transition-timing-function:var(--ease-pop)]", me ? "left-[18px]" : "left-0.5")} /></span></button>
              </div> : null}
              {view !== "radar" ? <ul className="list-none grid gap-0.5 @2xl:grid-cols-2 @2xl:gap-x-5">{AX5.map((a, i) => <Axis5 key={a[0]} a={a} i={i} open={openAx === i} toggle={() => setOpenAx(openAx === i ? -1 : i)} />)}</ul> : null}
            </div>

            <div className="mt-4 grid gap-3 @xl:grid-cols-2">
              {[["뚜렷한 축", strong, true], ["보통 근처", mid, false]].map(([label, list, on]) => (
                <div key={label} className="rounded-2xl bg-raised/50 p-3 ring-1 ring-inset ring-line"><p className="mb-2 flex items-center justify-between text-xs font-semibold text-sub">{label}<span className="tabular-nums text-faint">{list.length}</span></p>
                  <div className="flex flex-wrap gap-1.5">{list.map((a, k) => (
                    <button key={a[0]} type="button" onClick={() => setOpenAx(AX5.indexOf(a))} className={cn("dk-press flex items-center gap-1 rounded-full px-2.5 py-1 text-xs animate-[dk-pop-in_340ms_var(--ease-pop)_both]", on ? "font-semibold text-white" : a[3] == null ? "border border-dashed border-line text-faint" : "bg-[var(--d-surface)] text-sub ring-1 ring-inset ring-line")} style={{ ...(on ? { background: GC5[a[4]] } : {}), animationDelay: `${500 + k * 50}ms` }}>{a[0]}<span className={on ? "opacity-85" : "text-faint"}>· {pole5(a)}</span></button>))}</div></div>))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--d-accent)_40%,var(--d-line))] px-4 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><Sparkles className="size-4" /></span>
              <span className="min-w-0 flex-1 basis-52"><b className="text-sm">성향 1칸이 아직 비어 있어요</b><small className="block text-xs text-faint">대화가 이어지면 채워지고, 지금 채울 수도 있어요</small></span>
              <Pill5 primary cls="dk-sheen">지금 채우기</Pill5>
            </div>
          </Sec5>

          <div className="grid gap-4 @3xl:grid-cols-2">
            <Sec5 id="nums" i={3} right={<><Pill5><Plus />게이지</Pill5><Pill5>게이지 관리</Pill5></>}><Sub5>줄을 누르면 고치기 · 고정 · 지우기 · 🔒는 직접 정한 값</Sub5>
              <button type="button" className="dk-press flex w-full items-center gap-4 rounded-2xl bg-raised/50 p-3 text-left ring-1 ring-inset ring-line hover:bg-raised">
                <Ring5 v={p.aff ?? 62} max={300} />
                <span className="min-w-0 flex-1"><b className="block text-base">호감도</b><span className="text-xs text-faint">나 · 지금 단계</span><b className="mt-0.5 block text-sm" style={{ color: ink5(32) }}>인식</b></span>
                <span className="flex items-center gap-1 rounded-full bg-ok/12 px-2 py-1 text-xs font-semibold text-ok"><TrendingUp className="size-3.5" />최근 +22</span>
              </button>
              <p className="mt-3 mb-1.5 text-[11px] font-semibold text-faint">미지정</p>
              <div className="grid grid-cols-3 gap-2">{["첫인상", "음란도", "의심도"].map((g, k) => <Unset5 key={g} label={g} k={k} />)}</div>
              <div className="mt-3"><Note5>줄을 누르면 고치기·고정·삭제</Note5></div>
            </Sec5>
            <Sec5 id="cond" i={4} right={<Pill5><Plus />상태이상 추가</Pill5>}><Sub5>취함·부상·감기·최음제·수면 부족처럼 인물에게 생긴 상태예요. 기록기가 응답에서 찾아 넣고, 정한 날이 지나거나 나으면 사라져요. 남아 있는 동안 행동에 반영돼요.</Sub5>
              <div className="flex flex-col items-center gap-2 rounded-2xl px-4 py-7 text-center" style={{ background: tint5(350, 0.07) }}>
                <span className="relative grid size-12 place-items-center rounded-full" style={{ background: "var(--d-surface)", color: "var(--d-sub)" }}><Sparkles className="relative size-5" /></span>
                <b className="text-sm">지금은 아무 상태이상도 없어요.</b>
                <div className="flex flex-wrap justify-center gap-1.5">{["취함", "부상", "감기", "최음제", "수면 부족"].map((t) => <span key={t} className="rounded-full bg-[var(--d-surface)] px-2.5 py-0.5 text-[11px] text-faint ring-1 ring-inset ring-line">{t}</span>)}</div>
              </div>
            </Sec5>
          </div>

          <Sec5 id="outfit" i={5} right={<Pill5 keep>삽화용 상세<ChevronRight /></Pill5>}><Sub5>기록기가 응답에서 부위별로 적어요. 간단히는 사람들이 볼 모습, 상세는 삽화를 그릴 때 쓸 설명이에요.</Sub5>
            <ol className="list-none grid grid-cols-2 gap-2 @xl:grid-cols-3">{SLOTS5.map((s, k) => (
              <li key={s} className="group flex min-h-14 items-center gap-2.5 rounded-2xl bg-raised/50 py-2 pr-1.5 pl-3 ring-1 ring-inset ring-line animate-[dk-rise_380ms_var(--ease-out)_both]" style={{ animationDelay: `${450 + k * 35}ms` }}>
                <span className="grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums" style={{ background: tint5(176, 0.16), color: ink5(176) }}>{k + 1}</span>
                <span className="min-w-0 flex-1"><small className="block text-[11px] text-faint">{s}</small><b className="text-sm font-medium text-faint">—</b></span>
                <EdOnly><button type="button" aria-label={`${s} 고치기`} className="dk-press grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-[var(--d-surface)] hover:text-accent"><Pencil className="size-3.5" /></button></EdOnly></li>))}</ol>
            <div className="mt-3 grid gap-2 @xl:grid-cols-2">
              <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-3.5 py-2.5"><span className="min-w-0 flex-1"><small className="block text-[11px] text-faint">액세서리</small><b className="text-sm font-medium">없음</b></span><Pill5><Plus />추가</Pill5></div>
              <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-3.5 py-2.5"><span className="min-w-0 flex-1"><small className="block text-[11px] text-faint">프리셋</small><b className="text-sm font-medium">없음</b></span><Layers className="size-4 text-faint" /></div>
            </div>
          </Sec5>

          <Sec5 id="race" i={6}><Sub5>성격·말투는 바꾸지 않고 몸·체질·생활만 장면에 넣어요. 날씨·발정기·임신·성감대 계산에 이어져요.</Sub5>
            <div className="dk-glint flex flex-wrap items-center gap-4 rounded-2xl p-4" style={{ background: `linear-gradient(120deg, ${tint5(142, 0.16)}, ${tint5(176, 0.08)})` }}>
              <span className="min-w-0 flex-1 basis-48"><small className="text-xs text-faint">기록 없음 · 인간으로 봐요</small><b className="block text-2xl tracking-[-0.03em]">인간</b></span>
              <span className="rounded-2xl bg-[var(--d-surface)] px-4 py-2.5 shadow-card"><small className="block text-[11px] text-faint">일반수명</small><b className="text-lg tabular-nums">70~90년</b><small className="block text-[11px] text-faint">모든 값의 기준이에요.</small></span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">{["날씨", "발정기", "임신", "성감대"].map((t) => <span key={t} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: tint5(142, 0.12), color: ink5(142) }}><ArrowUpRight className="size-3" />{t} 계산</span>)}</div>
            <RacePick5 races={M.races} />
          </Sec5>
          </>}
        </div>

        {/* PC: 오른쪽 목차(지금 보이는 묶음에 불) */}
        <nav aria-label="탭 목차" className={cn("sticky hidden max-h-[calc(100vh-6rem)] overflow-y-auto [scrollbar-width:none] flex-col gap-0.5 rounded-2xl border border-line bg-[var(--d-surface)] p-2 shadow-card animate-[dk-rise_420ms_var(--ease-out)_both] @5xl:flex", edit ? "top-32" : "top-20")} style={{ animationDelay: "240ms" }}>
          <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold text-faint">이 탭에서</p>
          {TOCS5[tab].map(([id, label, hue, Ic]) => (
            <button key={id} type="button" onClick={() => jump(id)} aria-current={act === id ? "true" : undefined} className={cn("dk-press relative flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-left text-[13px] transition-colors [&_svg]:size-4", act === id ? "bg-raised font-semibold text-text" : "text-sub hover:text-text")}>
              <i className={cn("absolute top-2 bottom-2 left-0 w-[3px] rounded-full transition-opacity duration-300", act === id ? "opacity-100" : "opacity-0")} style={{ background: ink5(hue) }} />
              <span className={act === id ? "text-accent" : "text-faint"}><Ic /></span>{label}</button>))}
        </nav>
      </div>
      </Ed5.Provider>
      </>}
      <BotFold5 sample />
    </Frame>);
}

// ── 시안 5 나머지 탭(12-20 사용자: '느낌 괜찮네… 이대로 다른 탭도 만들어 봐'). 원래 탭의 칸·글·값을 첫 화면에 전부, 생김새는 기본 탭과 같은 결.
//   관계 탭은 묶음이 많아 '둘의 마음 · 숨은 속마음 · 둘의 기록' 세 갈래 제목으로만 나눈다(접거나 숨기지 않음). 값은 예시.
Object.assign(TOCS5, {
  mind: [["feel", "감정", 340, Heart], ["human", "사람다움", 268, Puzzle]],
  rel: [["pair", "감정 · 친밀도", null, Users], ["ladder", "호감 사다리", null, TrendingUp], ["persona", "나 앞에서의 성격", null, Drama], ["contra", "모순", null, Split], ["onlyme", "‘나한테만’", null, Sparkle],
    ["gap", "착각 · 상황과의 모순", null, Glasses], ["trace", "처음들 · 하지 못한 말 · 몸의 신호", null, Flag], ["records", "기록 한눈에", null, Link2]],
  goal: [["aims", "이 인물이 노리는 것", 12, Target], ["turn", "이번 판의 결", 142, Sprout]],
  mem: [["moments", "기억에 남은 순간", 42, Star], ["diary", "일기", 28, Notebook]],
  nsfw: [["now", "지금 상태", 200, CloudSun], ["bstate", "몸 상태", 350, Activity], ["cycle", "월경·임신", 320, Moon], ["aprof", "성인 프로필", 12, Flame], ["bed", "잠자리에서", 330, BedDouble], ["desire", "성적 욕망 · 이상성향", 0, Zap],
    ["tags", "선호·금기 태그", 270, Tags], ["zones", "성감대", 340, Fingerprint], ["marks", "몸 흔적", 25, Bandage], ["compat", "궁합", 300, HeartHandshake]],
});
// 비어 있을 때: 옅은 색 바탕 + 아이콘 + 원래 안내 글 + 원래 단추
const Empty5 = ({ hue, icon, text, children }) => (
  <div className="flex flex-col items-center gap-2.5 rounded-2xl bg-raised/50 px-4 py-6 text-center ring-1 ring-inset ring-line">
    <span className="grid size-11 place-items-center rounded-[14px] bg-[var(--d-surface)] text-faint shadow-card ring-1 ring-inset ring-line [&_svg]:size-5">{icon}</span>
    <p className="max-w-md text-sm leading-relaxed text-sub">{text}</p>{children ? <div className="flex flex-wrap justify-center gap-1.5">{children}</div> : null}
  </div>);
// 빈 칸 목록: 보기 상태엔 이름표만(무엇이 채워질지), 편집을 켜면 눌러서 채우는 + 칸
function Slots5({ items, hue }) {
  const e = useContext(Ed5);
  return <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4">{items.map(([label, Ic], k) => { const In = e ? "button" : "div";
    return <In key={label} {...(e ? { type: "button" } : {})} className={cn("flex min-h-12 items-center gap-2.5 rounded-2xl px-3 py-2 text-left text-sm animate-[dk-rise_360ms_var(--ease-out)_both]", e ? "dk-press border border-dashed border-line text-sub hover:border-accent/50 hover:text-accent" : "bg-raised/40 text-faint")} style={{ animationDelay: `${300 + k * 35}ms` }}>
      <span className="grid size-8 shrink-0 place-items-center rounded-[10px] [&_svg]:size-4" style={{ background: "var(--d-surface)", color: e ? "var(--d-accent)" : "var(--d-faint)" }}><Ic /></span><span className="min-w-0 flex-1 leading-tight">{label}</span>{e ? <Plus className="size-4 shrink-0 opacity-50" /> : null}</In>; })}</div>;
}
function Unset5({ label, k }) {
  const e = useContext(Ed5);
  return e ? <button type="button" className="dk-press flex flex-col items-center gap-1 rounded-2xl border border-dashed border-line px-2 py-3 text-sm text-sub animate-[dk-pop-in_340ms_var(--ease-pop)_both] hover:border-accent/50 hover:text-accent" style={{ animationDelay: `${200 + k * 60}ms` }}><Plus className="size-4" />{label}</button>
    : <div className="flex flex-col items-center gap-0.5 rounded-2xl bg-raised/40 px-2 py-3 text-sm text-sub"><b className="font-semibold">{label}</b><small className="text-[11px] text-faint">정하지 않음</small></div>;
}
function TagRow5({ t, h, Ic }) {
  const e = useContext(Ed5);
  return <label className="flex items-center gap-2.5 rounded-2xl bg-raised/50 px-3 py-2 ring-1 ring-inset ring-line focus-within:ring-accent/60"><span className="grid size-7 shrink-0 place-items-center rounded-full [&_svg]:size-3.5" style={{ background: tint5(h, 0.15), color: ink5(h) }}><Ic /></span><b className="w-8 shrink-0 text-sm">{t}</b>
    {e ? <input className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint" placeholder="쉼표로 나눠 적기" /> : <span className="min-w-0 flex-1 text-sm text-faint">아직 없어요</span>}</label>;
}
const Group5 = ({ children, sub, i = 0 }) => (
  <div className="mt-6 flex items-end gap-3 px-1 animate-[dk-rise_400ms_var(--ease-out)_both] first:mt-0" style={{ animationDelay: `${80 + i * 70}ms` }}>
    <div className="min-w-0"><h3 className="text-lg font-extrabold tracking-[-0.03em]">{children}</h3>{sub ? <p className="text-xs text-faint">{sub}</p> : null}</div><i className="mb-2 h-px flex-1 bg-line" /></div>);
const Mini5 = ({ k, v, sub, hue }) => (
  <div className="rounded-2xl bg-raised/50 px-3.5 py-3 ring-1 ring-inset ring-line"><small className="block text-[11px] text-faint">{k}</small><b className="block text-[15px] leading-snug" style={hue != null ? { color: ink5(hue) } : undefined}>{v}</b>{sub ? <small className="mt-0.5 block text-[11px] text-faint">{sub}</small> : null}</div>);

// ── 마음
function MindTab5({ go }) {
  return <div className="grid gap-4 @3xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
    <Sec5 id="feel" i={0} right={<Pill5 keep onClick={go}>관계 탭에서 보기<ChevronRight /></Pill5>}><Sub5>대상 · 나 <button type="button" onClick={go} className="ml-1 font-semibold text-accent">관계 탭 ›</button></Sub5>
      <div className="grid grid-cols-2 gap-3">{[["인간적 호감", 6, 25], ["이성적 호감", 7, 340]].map(([k, v, h]) => (
        <div key={k} className="flex flex-col items-center gap-2 rounded-2xl bg-raised/50 py-4 ring-1 ring-inset ring-line"><Ring5 v={v} max={10} size={76} hue={h} /><b className="text-sm">{k}</b></div>))}</div>
    </Sec5>
    <Sec5 id="human" i={1} right={<Pill5><Pencil />직접 고치기</Pill5>}><Sub5>아직 없어요. 대화에서 말버릇·습관·꿈·비밀 같은 게 드러나면 기록기가 채워요.</Sub5>
      <Slots5 hue={268} items={[["말버릇", MessageCircle], ["습관·버릇", Repeat], ["민감한 주제·트라우마", ShieldAlert], ["꿈·목표", Sparkles], ["비밀", Lock], ["사랑 표현 방식", Heart], ["화났을 때", Flame], ["슬플 때", CloudRain]]} />
    </Sec5>
  </div>;
}
// ── 목표
function GoalTab5() {
  return <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
    <Sec5 id="aims" i={0} right={<Pill5>세계 › 목표에서 고치기</Pill5>}>{null}
      <div className="flex flex-col items-center gap-3 rounded-2xl px-4 py-7 text-center" style={{ background: tint5(12, 0.06) }}>
        <svg viewBox="0 0 120 120" className="size-24" aria-hidden="true">{[54, 40, 26, 12].map((r, k) => <circle key={r} cx="60" cy="60" r={r} fill={k === 3 ? ink5(12) : "none"} stroke={ink5(12)} strokeOpacity={0.25 + k * 0.2} strokeWidth="2" strokeDasharray={k === 0 ? "4 5" : undefined} className="animate-[dk-radar_700ms_var(--ease-pop)_both]" style={{ transformOrigin: "60px 60px", transformBox: "view-box", animationDelay: `${200 + (3 - k) * 90}ms` }} />)}</svg>
        <p className="max-w-sm text-sm leading-relaxed text-sub">아직 드러난 목표가 없어요. 이야기에서 인물이 이루려는 일이 나오면 기록돼요.</p>
      </div>
    </Sec5>
    <Sec5 id="turn" i={1}>{null}
      <Empty5 hue={142} icon={<Sprout />} text="이 채팅에는 없어요."><Pill5 primary cls="dk-sheen"><Plus />이 채팅에 넣기</Pill5></Empty5>
    </Sec5>
  </div>;
}
// ── 기억: 등급 메달 + 세로 줄
const GRADE5 = [["A", "호시노를 걱정했다", 42], ["B", "선생님과 함께 순찰을 나가기로 했다", 200], ["C", "교실에서 선생님을 기다렸다", 160], ["D", "첫 인사를 나눴다", 0]];
function MemTab5() {
  return <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
    <Sec5 id="moments" i={0}><Sub5>등급이 높을수록 자주 떠올려요</Sub5>
      <ol className="list-none relative flex flex-col gap-2 before:absolute before:top-5 before:bottom-5 before:left-[22px] before:w-px before:bg-line">{GRADE5.map(([g, t, h], k) => (
        <li key={g} className="relative flex items-center gap-3 animate-[dk-rise_400ms_var(--ease-out)_both]" style={{ animationDelay: `${300 + k * 70}ms` }}>
          <span className={cn("relative grid shrink-0 place-items-center rounded-full font-black text-white shadow-card", k === 0 ? "size-11 text-lg" : "size-11 text-sm opacity-90")} style={{ background: k === 3 ? "var(--d-faint)" : `color-mix(in srgb, var(--d-accent) ${100 - k * 28}%, var(--d-surface))`, scale: `${1 - k * 0.08}` }}>{g}</span>
          <span className={cn("min-w-0 flex-1 rounded-2xl px-3.5 py-2.5 ring-1 ring-inset ring-line", k === 0 ? "bg-accent-soft/60" : "bg-raised/40")}><b className={cn("block leading-snug", k === 0 ? "text-[15px]" : "text-sm font-medium")}>{t}</b>
            <span className="mt-1.5 flex gap-0.5" aria-hidden="true">{[0, 1, 2, 3].map((d) => <i key={d} className="h-1 w-5 rounded-full" style={{ background: d < 4 - k ? ink5(42) : "var(--d-line)" }} />)}</span></span>
        </li>))}</ol>
    </Sec5>
    <Sec5 id="diary" i={1}>{null}
      <Empty5 hue={28} icon={<Notebook />} text="아직 쓴 일기가 없어요. 인물 머리의 ‘더 보기 › 일기’로 써요." />
    </Sec5>
  </div>;
}

// ── 관계
const LADDER5 = ["의식", "눈길", "궁금함", "호감", "설렘", "끌림", "좋아함", "빠져듦", "사랑", "깊은 사랑"];
const STAGE5 = ["숨김", "새어 나옴", "남이 눈치챔", "들킴·맞닥뜨림", "받아들임 / 무너짐"];
function RelTab5({ p }) {
  const nm = p.name, a = 7, b = 6;
  const emoA = ["아직 없음", "신뢰", "적대감", "의존", "존경", "두려움"], emoB = ["아직 없음", "신뢰", "인간적 호감", "적대감", "의존", "존경", "두려움"];
  return <>
    <Group5 i={0} sub="서로 얼마나 가깝고, 무엇을 느끼는지">둘의 마음</Group5>
    {/* 12-20 '포화' 의견: ↔ 카드와 감정 카드 둘(고리 6개)이 같은 값을 세 번 그리던 것을 한 카드로. 값은 전부 그대로 */}
    <Sec5 id="pair" i={0} right={<><Pill5><Pencil />{nm} 마음 고치기</Pill5><Pill5><Pencil />내 마음 고치기</Pill5></>}>{null}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex flex-col items-center gap-1.5"><Face name={nm} hue={p.hue} cls="size-14 rounded-2xl text-xl" /><b className="text-sm">{nm}</b></div>
        <div className="flex flex-col items-center gap-1"><Ring5 v={3} max={10} size={86} /><b className="text-xs">친밀도</b><small className="rounded-full bg-raised px-2 py-0.5 text-[11px] text-sub">알아가는 중</small></div>
        <div className="flex flex-col items-center gap-1.5"><span className="grid size-14 place-items-center rounded-2xl bg-raised text-xl font-bold text-sub ring-1 ring-inset ring-line">나</span><b className="text-sm">나</b></div>
      </div>
      <div className="mt-5 flex flex-col gap-3">{[["인간적 호감", 6, null], ["친밀도", 3, 3], ["이성적 호감", 7, 6]].map(([l, x, y]) => <TwoBar key={l} label={l} a={x} b={y} />)}
        <p className="flex justify-between text-[11px] text-faint"><span>← {nm}가 느끼는 마음</span><span>내가 느끼는 마음 →</span></p></div>
      <div className="mt-4 grid gap-3 border-t border-line pt-4 @xl:grid-cols-2">{[[`${nm} → 나`, emoA], [`나 → ${nm}`, emoB]].map(([t, list]) => (
        <div key={t}><p className="mb-1.5 text-[11px] font-semibold text-faint">{t} · 감정</p>
          <div className="flex flex-wrap gap-1.5">{list.map((e, k) => <span key={e} className={cn("rounded-full px-2.5 py-1 text-xs", k === 0 ? "bg-accent-soft font-semibold text-accent" : "bg-raised text-faint")}>{e}</span>)}</div></div>))}</div>
    </Sec5>
    <Sec5 id="ladder" i={1}><Sub5>0~10 · 양쪽 값을 같이 봐요 · 단계를 건너뛰지 않아요</Sub5>
      <div className="-mx-1 flex overflow-x-auto px-1 pb-1 [scrollbar-width:none]"><div className="inline-flex rounded-full bg-raised p-0.5 text-xs font-semibold">{["짝사랑", "짝사랑(상대가 더)", "엇갈림", "서로"].map((m, k) => <span key={m} className={cn("rounded-full px-2.5 py-1.5 whitespace-nowrap", k === 1 ? "bg-[var(--d-surface)] text-text shadow-card" : "text-faint")}>{m}</span>)}</div></div>
      <div className="mt-4 grid grid-cols-10 items-end gap-1 @xl:gap-1.5">{LADDER5.map((l, k) => { const n = k + 1, ha = n <= a, hb = n <= b;
        return <div key={l} className="flex flex-col items-center gap-1">
          <span className="relative flex w-full flex-col justify-end overflow-hidden rounded-t-lg rounded-b-md bg-raised" style={{ height: `${26 + n * 9}px` }}>
            {ha ? <i className="absolute bottom-0 left-0 top-0 w-1/2 origin-bottom animate-[dk-grow-y_700ms_var(--ease-out)_both]" style={{ background: "var(--d-accent)", animationDelay: `${300 + k * 50}ms` }} /> : null}
            {hb ? <i className="absolute right-0 bottom-0 top-0 w-1/2 origin-bottom animate-[dk-grow-y_700ms_var(--ease-out)_both]" style={{ background: SLATE5, animationDelay: `${360 + k * 50}ms` }} /> : null}
            {n === a || n === b ? <b className="relative mx-auto mb-1 grid size-5 place-items-center rounded-full bg-[var(--d-surface)] text-[11px] shadow-card">{n}</b> : <small className="relative mx-auto mb-1 text-[11px] text-faint">{n}</small>}
          </span>
          <small className={cn("text-center text-[11px] leading-tight break-keep @xl:text-[11px]", n === a || n === b ? "font-bold text-text" : "text-faint")}>{l}</small></div>; })}</div>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm"><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-accent" /><b>{nm} → 나</b><b className="text-accent">{a} 좋아함</b></span><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: SLATE5 }} /><b>나 → {nm}</b><b className="text-sub">{b} 끌림</b></span><span className="text-xs text-faint">온도차 1칸 · {nm} 쪽이 더 앞서요</span></p>
      <div className="mt-2"><Pill5 keep>이번 응답에 넣는 지침<ChevronDown /></Pill5></div>
    </Sec5>
    <Sec5 id="persona" i={2}><Sub5>기본 수치 + 이 관계 보정 · 인물 자체 성격은 그대로예요</Sub5>
      <ul className="list-none grid gap-3 @xl:grid-cols-2">{[["경계심", 52, 28, "너한테만 3번"], ["감정 표현", 22, 36, "너한테만 3번"], ["장난기", 30, 36, "우리끼리 농담 1"], ["다정함", 74, 80, "너한테만 3번"]].map(([k, x, y, why], i) => (
        <li key={k} className="rounded-2xl bg-raised/40 px-3.5 py-3 ring-1 ring-inset ring-line animate-[dk-rise_400ms_var(--ease-out)_both]" style={{ animationDelay: `${300 + i * 60}ms` }}>
          <span className="flex items-center gap-2 text-sm"><b className="flex-1">{k}</b><span className="tabular-nums text-faint">{x}</span><ArrowRight className="size-3.5 text-faint" /><b className="tabular-nums" style={{ color: ink5(268) }}>{y}</b></span>
          <span className="relative mt-2.5 block h-2 rounded-full bg-[var(--d-surface)] ring-1 ring-inset ring-line">
            <i className="dk-grow absolute inset-y-0 rounded-full" style={{ left: `${Math.min(x, y)}%`, width: `${Math.abs(y - x)}%`, background: tint5(268, 0.45), transformOrigin: y > x ? "left center" : "right center", "--dl": `${450 + i * 60}ms` }} />
            <i className="absolute top-1/2 -mt-[5px] size-2.5 rounded-full bg-faint" style={{ left: `calc(${x}% - 5px)` }} />
            <i className="absolute top-1/2 -mt-[7px] size-3.5 rounded-full border-2 border-[var(--d-surface)] shadow-card animate-[dk-fade-in_300ms_both]" style={{ left: `calc(${y}% - 7px)`, background: ink5(268), animationDelay: `${900 + i * 60}ms` }} /></span>
          <small className="mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: tint5(268, 0.1), color: ink5(268) }}>{why}</small></li>))}</ul>
    </Sec5>


    <Group5 i={3} sub="겉으로 안 드러나는 마음과 그 흔적">숨은 속마음</Group5>
    <Sec5 id="contra" i={3}><Sub5>겉과 속이 어긋나는 곳 · 나에 대해 지금 새어 나옴</Sub5>
      <div className="grid gap-3 @2xl:grid-cols-2">{[["겉 ↔ 속", "겉", "무덤덤 · 할 말만 함", "속", "선생님 옆자리를 늘 비워 둠", "드러나는 계기 · 선생님이 다른 학생을 칭찬할 때"], ["신념 ↔ 욕망", "신념", "임무가 먼저", "욕망", "순찰을 핑계로 둘이 있고 싶음"]].map(([t, l1, v1, l2, v2, foot], k) => (
        <div key={t} className="rounded-2xl p-3 ring-1 ring-inset ring-line animate-[dk-rise_400ms_var(--ease-out)_both]" style={{ background: tint5(290, 0.05), animationDelay: `${350 + k * 80}ms` }}>
          <p className="mb-2 text-xs font-bold" style={{ color: ink5(290) }}>{t}</p>
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2"><Mini5 k={l1} v={v1} /><span className="grid place-items-center text-faint">↔</span><Mini5 k={l2} v={v2} hue={290} /></div>
          {foot ? <small className="mt-2 block text-xs text-faint">{foot}</small> : null}</div>))}</div>
      <ol className="list-none mt-4 grid grid-cols-5 gap-1">{STAGE5.map((st, k) => (
        <li key={st} className="flex flex-col items-center gap-1.5 text-center"><span className="relative flex w-full items-center"><i className={cn("h-0.5 flex-1", k === 0 ? "opacity-0" : k <= 1 ? "" : "bg-line")} style={k <= 1 && k > 0 ? { background: ink5(290) } : undefined} />
          <b className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[11px]", k === 1 ? "text-white shadow-card ring-4 ring-accent/20" : k < 1 ? "text-white" : "bg-raised text-faint")} style={k <= 1 ? { background: ink5(290) } : undefined}>{k + 1}</b>
          <i className={cn("h-0.5 flex-1", k === 4 ? "opacity-0" : k < 1 ? "" : "bg-line")} style={k < 1 ? { background: ink5(290) } : undefined} /></span>
          <small className={cn("text-[11px] leading-tight break-keep @xl:text-[11px]", k === 1 ? "font-bold text-text" : "text-faint")}>{st}</small></li>))}</ol>
      <p className="mt-3 rounded-2xl bg-raised/60 px-3.5 py-2.5 text-sm"><b>장면 방향</b> <span className="text-sub">· 살짝 새어 나와도 돼요 · 아직 들키면 안 돼요</span></p>
      <div className="mt-3 flex flex-wrap gap-1.5"><Pill5 danger><Trash2 />겉 ↔ 속 지우기</Pill5><Pill5 danger><Trash2 />신념 ↔ 욕망 지우기</Pill5></div>
    </Sec5>
    <div className="grid items-start gap-4 @3xl:grid-cols-2">
      <Sec5 id="onlyme" i={4}><Sub5>자기 성향과 반대로 한 일 · 3번째 · 본인도 의식하기 시작</Sub5>
        <ol className="list-none relative flex flex-col gap-3 before:absolute before:top-3 before:bottom-3 before:left-[13px] before:w-0.5 before:rounded-full before:bg-line">{[[3, "순찰 중 손을 먼저 잡음", "…길 미끄러워.", "먼저 손 안 내밂", 6], [2, "오늘 있었던 일을 길게 말함", "그리고 또… 아, 미안.", "말수 적음", 5], [1, "커피에 시럽 두 번을 미리 넣어 둠", null, "남의 물건 안 챙김", 3]].map(([n, t, q, usual, at], k) => (
          <li key={n} className="relative flex gap-3 animate-[dk-rise_400ms_var(--ease-out)_both]" style={{ animationDelay: `${300 + k * 80}ms` }}>
            <b className="relative z-10 grid size-7 shrink-0 place-items-center rounded-full text-xs text-white shadow-card" style={{ background: "linear-gradient(140deg, color-mix(in srgb, var(--d-accent) 70%, white), var(--d-accent))" }}>{n}</b>
            <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><b className="flex-1 text-sm leading-snug">{t}</b><small className="text-[11px] text-faint tabular-nums">#{at}</small></span>
              {q ? <span className="mt-1 block rounded-xl bg-raised/60 px-2.5 py-1.5 text-xs text-sub italic">“{q}”</span> : null}
              <small className="mt-1 block text-[11px] text-faint">평소: {usual}</small></span></li>))}</ol>
      </Sec5>
      <Sec5 id="gap" i={5} bare>{null}
        <Part5 icon={<Glasses />} title="착각" sub={`${nm}가 믿는 것과 실제`}>
        <div className="relative grid gap-2">
          <Mini5 k={`${nm}가 믿는 것 · 나는 나를`} v="그냥 성실한 학생" />
          <span className="absolute top-1/2 left-1/2 z-10 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[var(--d-surface)] text-sm font-black shadow-card" style={{ color: ink5(200) }}>≠</span>
          <Mini5 k={`실제 · 나 → ${nm}`} v="6 · 끌림" hue={200} />
        </div>
        </Part5>
        <div className="my-4 h-px bg-line" />
        <Part5 icon={<CloudRain />} title="상황과의 모순" sub="장면 조건과 마음이 부딪히는 곳">
        <p className="flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-sm" style={{ background: tint5(220, 0.1) }}><Eye className="mt-0.5 size-4 shrink-0" style={{ color: ink5(220) }} />지금 장면에 호시노 — 가까워지고 싶어도 참아야 해요</p>
        <div className="flex items-center gap-3 rounded-2xl bg-raised/40 p-3 ring-1 ring-inset ring-line">
          <Ring5 v={13} max={100} size={64} hue={220} />
          <span className="min-w-0 flex-1"><b className="text-sm">‘하필 그때’ <small className="font-medium text-faint">· 이번 장면</small></b><small className="block text-xs leading-relaxed text-faint">무르익었을 때 누가 들어오거나 전화가 오는 일 · 다시 요청해도 같은 결과</small><small className="mt-1 block text-[11px] text-sub">자동 · 단계와 긴장으로 정해요</small></span>
        </div>
        </Part5>
      </Sec5>
    </div>
    <Sec5 id="trace" i={6} bare>{null}
      <div className="grid gap-5 @2xl:grid-cols-3 @2xl:gap-0 @2xl:divide-x @2xl:divide-line [&>*]:@2xl:px-4 [&>*:first-child]:@2xl:pl-0 [&>*:last-child]:@2xl:pr-0">
        <Part5 icon={<Flag />} title="처음들" sub="인물이 기억해요 · 단계를 건너뛰지 않게 막아요">
        <ul className="list-none flex flex-col gap-2">{[["처음 이름으로 부름", 2, "선생님… 아니, 저기."], ["손잡기 (먼저)", 6, null]].map(([t, at, q], k) => (
          <li key={t} className="flex items-start gap-3 rounded-2xl px-3.5 py-3 animate-[dk-rise_400ms_var(--ease-out)_both]" style={{ background: tint5(142, 0.08), animationDelay: `${300 + k * 80}ms` }}>
            <Flag className="mt-0.5 size-4 shrink-0" style={{ color: ink5(142) }} /><span className="min-w-0 flex-1"><b className="text-sm">{t}</b>{q ? <span className="block text-xs text-sub">“{q}”</span> : null}</span><small className="rounded-full bg-[var(--d-surface)] px-2 py-0.5 text-[11px] text-faint tabular-nums">#{at}</small></li>))}</ul>
        </Part5>
        <Part5 icon={<MessageCircleMore />} title="하지 못한 말 · 기억해 둔 것">
          <div>
        <div className="relative rounded-2xl border border-dashed px-4 py-3" style={{ borderColor: tint5(180, 0.6), background: tint5(180, 0.06) }}><small className="text-[11px] font-semibold" style={{ color: ink5(180) }}>삼킨 말 · #6</small><p className="text-[15px] font-semibold">“같이 있어서 좋았어”</p></div>
        <p className="mt-3 mb-1.5 text-[11px] font-semibold text-faint">기억해 둔 것</p>
        <div className="flex flex-wrap gap-1.5">{["커피에 시럽 두 번", "비 오는 날 두통"].map((t) => <span key={t} className="flex items-center gap-1.5 rounded-full bg-raised px-3 py-1.5 text-xs"><Coffee className="size-3.5 text-faint" />{t}</span>)}</div>
        <p className="mt-3 mb-1.5 text-[11px] font-semibold text-faint">우리끼리 농담</p>
        <span className="inline-flex rounded-full px-3 py-1.5 text-xs font-semibold" style={{ background: tint5(40, 0.14), color: ink5(40) }}>자전거 뒷자리 요금 = 컵라면</span>
          </div>
        </Part5>
        <Part5 icon={<Ear />} title="몸의 신호" sub="새어 나옴 단계에서 장면에 써요">
        <ul className="list-none flex flex-col gap-3">{[["귀 끝이 빨개짐", 4], ["시선을 창밖으로", 2]].map(([t, n], k) => (
          <li key={t}><span className="flex items-baseline justify-between text-sm"><b className="font-medium">{t}</b><small className="text-xs text-faint">관찰 {n}번</small></span>
            <span className="mt-1.5 grid grid-cols-5 gap-1">{[0, 1, 2, 3, 4].map((d) => <i key={d} className={cn("h-2 rounded-full", d < n ? "animate-[dk-pop-in_300ms_var(--ease-pop)_both]" : "bg-raised")} style={d < n ? { background: ink5(12), animationDelay: `${400 + k * 120 + d * 60}ms` } : undefined} />)}</span></li>))}</ul>
        </Part5>
      </div>
    </Sec5>

    <Group5 i={7} sub="이야기에 드러나면 채워지는 것들">둘의 기록</Group5>
    <Sec5 id="records" i={7}><Sub5>줄을 누르면 고치기 · 고정 · 지우기 · 🔒는 직접 정한 값</Sub5>
      <ul className="list-none grid gap-x-6 @2xl:grid-cols-2">
        <Rec5 icon={<Link2 />} title="관계" text="아직 드러난 관계가 없어요. 가족·동료·주종처럼 이야기에 나오면 채워져요." meta="함께한 장면 1번" act={<Pill5><Pencil />고치기</Pill5>} />
        <Rec5 icon={<Heart />} title="애인" text="애인으로 볼 만한 명확한 근거가 아직 없어요. 대화에서 연인·배우자 관계가 분명히 드러나면 자동으로 표시돼요." act={<Pill5><Heart />애인으로 표시</Pill5>} />
        <Rec5 icon={<History />} title="관계 연표" text="중요한 전환점만 모았어요 · 아직 전환점이 없어요." act={<Pill5><Plus />전환점</Pill5>} />
        <Rec5 icon={<Quote />} title="호칭 · 말투" text={<>{nm}가 나를 · 아직 기록이 없어요.<br />내가 {nm}를 · 아직 기록이 없어요.</>} act={<><Pill5><Pencil />{nm}가 나를</Pill5><Pill5><Pencil />내가 {nm}를</Pill5></>} />
        <Rec5 icon={<Gauge />} title="수치" text={<span className="flex items-center gap-2.5"><Ring5 v={p.aff ?? 62} max={300} size={48} /><span><b className="text-text">호감도 상태 · 나</b> <b className="tabular-nums text-text">{p.aff ?? 62}/300</b> <b className="text-accent">인식</b><br />이 상대가 대상인 수치만 보여요.</span></span>} />
        <Rec5 icon={<Camera />} title="둘만의 추억" text="아직 없어요. 둘에게 의미 있는 순간이 생기면 쌓여요." act={<Pill5><Plus />추가</Pill5>} />
        <Rec5 icon={<Waves />} title="마음 흐름" text="아직 계산 전이에요. 응답이 쌓이면 관계 온도·보고 싶음·질투·기념일이 자동으로 나와요." meta={<span className="flex flex-wrap gap-1">{["관계 온도", "보고 싶음", "질투", "기념일"].map((t) => <span key={t} className="rounded-full border border-dashed border-line px-2 py-0.5">{t} · 계산 전</span>)}</span>} />
      </ul>
    </Sec5>
  </>;
}
const Part5 = ({ icon, title, sub, children }) => (
  <div className="flex min-w-0 flex-col gap-3">
    <div className="flex items-start gap-2.5"><span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-raised text-sub ring-1 ring-inset ring-line [&_svg]:size-4">{icon}</span>
      <div className="min-w-0 flex-1"><b className="text-[15px] leading-tight">{title}</b>{sub ? <p className="mt-0.5 text-xs text-faint">{sub}</p> : null}</div></div>
    {children}
  </div>);
const Rec5 = ({ icon, title, text, meta, act }) => (
  <li className="flex gap-3 border-b border-line py-3.5 last:border-b-0 @2xl:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
    <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-raised text-sub ring-1 ring-inset ring-line [&_svg]:size-4">{icon}</span>
    <div className="flex min-w-0 flex-1 flex-col gap-1"><b className="text-[15px] leading-tight">{title}</b><div className="text-xs leading-relaxed text-faint">{text}</div>
      {meta ? <div className="text-[11px] text-sub">{meta}</div> : null}{act ? <EdOnly><div className="mt-1 flex flex-wrap gap-1.5">{act}</div></EdOnly> : null}</div>
  </li>);

// ── 성인
function AdultTab5() {
  return <>
    <div className="grid gap-4 @3xl:grid-cols-2">
      <Sec5 id="now" i={0}>{null}<Empty5 hue={200} icon={<CloudSun />} text="아직 장면 계획이 없어요. 성인 항목이 켜져 있으면 대화에서 이 인물이 누군가를 원할 때 생겨요." /></Sec5>
      <Sec5 id="bstate" i={1} right={<Pill5><Pencil />직접 고치기</Pill5>}><Sub5>성욕 게이지는 아직 계산 전이에요. 이 인물이 나오는 응답이 기록되면 매 턴 자동으로 계산돼요(모델 호출 없음).</Sub5>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-raised/50 px-3.5 py-3 ring-1 ring-inset ring-line"><small className="flex items-center gap-1 text-[11px] text-faint">달아오르는 속도<Info className="size-3" /></small><b className="text-2xl tracking-[-0.03em] tabular-nums" style={{ color: ink5(350) }}>×1.0</b></div>
          <div className="rounded-2xl bg-raised/50 px-3.5 py-3 ring-1 ring-inset ring-line"><small className="flex items-center gap-1 text-[11px] text-faint">관련 상황에 더 빨리<Info className="size-3" /></small><span className="mt-1.5 flex flex-wrap gap-1">{["성적 욕망", "이상성향"].map((t) => <span key={t} className="rounded-full bg-[var(--d-surface)] px-2 py-0.5 text-[11px] text-sub ring-1 ring-inset ring-line">{t}</span>)}</span></div>
        </div>
        <div className="mt-3 flex items-center gap-2 text-[11px] text-faint"><span className="shrink-0">성욕 게이지</span><i className="h-2 flex-1 rounded-full border border-dashed border-line" /><span className="shrink-0">계산 전</span></div>
      </Sec5>
    </div>
    <div className="grid gap-4 @3xl:grid-cols-2">
      <Sec5 id="cycle" i={2}>{null}<Empty5 hue={320} icon={<Moon />} text="‘월경·임신 기록’이 꺼져 있어 월경 주기를 따라가지 않고 임신도 굴리지 않아요."><Pill5 primary>월경·임신 기록 켜기</Pill5></Empty5></Sec5>
      <Sec5 id="aprof" i={3}>{null}<Empty5 hue={12} icon={<Flame />} text="아직 없어요. 기본 성격을 만들 때 함께 만들어져요(장기 기억 설정의 ‘욕구 기록’이 켜져 있어야 해요). 이미 성격이 있는 인물은 다음 턴에 채워지거나 ‘지금 만들기’로 바로 만들 수 있어요.">
        <Pill5 primary cls="dk-sheen"><Sparkles />지금 만들기</Pill5><Pill5><Pencil />직접 만들기</Pill5><Pill5>가져오기</Pill5></Empty5></Sec5>
    </div>
    <Sec5 id="bed" i={4} right={<Pill5><Pencil />직접 고치기</Pill5>}><Sub5>아직 없어요. 성인 프로필을 만들 때 함께 채워지고, 대화에서 드러나면 기록기가 더해요.</Sub5>
      <Slots5 hue={330} items={[["처음 경험", Sparkle], ["판타지", Moon], ["신음·말투", MessageCircle], ["끝난 뒤", BedDouble], ["좋다는 신호", Heart], ["싫다는 신호", Ban], ["피임 태도", ShieldAlert]]} />
    </Sec5>
    <div className="grid gap-4 @3xl:grid-cols-2">
      <Sec5 id="desire" i={5} right={<><Pill5><Shuffle />다시 뽑기</Pill5><Pill5><Plus />직접 추가</Pill5></>}>{null}
        <div className="grid grid-cols-2 gap-2">{["성적 욕망", "이상성향"].map((t) => <div key={t} className="rounded-2xl border border-dashed border-line px-3.5 py-3"><span className="flex items-baseline justify-between"><b className="text-sm">{t}</b><small className="text-xs text-faint tabular-nums">0개</small></span><small className="mt-1 block text-xs text-faint">아직 없어요.</small></div>)}</div>
      </Sec5>
      <Sec5 id="tags" i={6} right={<Pill5 primary>태그 저장</Pill5>}><Sub5>직접 적은 글만 써요. 선호는 성적인 장면에, 금기는 언제나 ‘절대 넘지 않는 선’으로 들어가요.</Sub5>
        <div className="grid gap-2">{[["선호", 142, Heart], ["금기", 0, Ban]].map(([t, h, Ic]) => (
          <TagRow5 key={t} t={t} h={h} Ic={Ic} />))}</div>
      </Sec5>
    </div>
    <Sec5 id="zones" i={7} right={<Pill5><Shuffle />무작위로 채우기</Pill5>}>{null}<Zones5 />
    </Sec5>
    <div className="grid gap-4 @3xl:grid-cols-2">
      <Sec5 id="marks" i={8} right={<Pill5><Plus />흔적 추가</Pill5>}><Sub5>키스마크·멍·긁힌 자국처럼 몸에 남은 흔적이에요. 기록기가 응답에서 찾아 넣고, 이야기 날짜(없으면 턴)로 며칠 뒤 사라져요. 남아 있는 동안 장면에 넣어 줘요.</Sub5>
        <Empty5 hue={25} icon={<Bandage />} text="지금 남은 흔적이 없어요." /></Sec5>
      <Sec5 id="compat" i={9}>{null}<Empty5 hue={300} icon={<HeartHandshake />} text="이 인물의 성인 프로필이 아직 없어요." /></Sec5>
    </div>
  </>;
}

// ── 성감대: 원래 위키의 인체 모형(engine/bodyshape.js — 옛 위키와 같은 도형·부위 좌표)에 새 겉모양만. 앞·뒤, 여·남·자동은 보기 바꾸기라 늘 보인다
function Zones5() {
  const [side, setSide] = useState("f"), [sx, setSx] = useState("auto");
  const sex = sx === "m" ? "m" : "f";
  const seg = (list, cur, set) => <div className="inline-flex rounded-full bg-raised p-0.5 text-xs font-semibold">{list.map(([k, l]) => <button key={k} type="button" aria-pressed={cur === k} onClick={() => set(k)} className={cn("dk-press rounded-full px-3 py-1.5 transition-colors", cur === k ? "bg-[var(--d-surface)] text-text shadow-card" : "text-faint")}>{l}</button>)}</div>;
  return <>
    <div className="flex flex-wrap gap-2">{seg([["f", "앞"], ["b", "뒤"]], side, setSide)}{seg([["f", "여"], ["m", "남"], ["auto", "자동"]], sx, setSx)}</div>
    <div className="mt-3 grid items-center gap-4 @xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <BodyModel5 key={`${side}-${sex}`} side={side} sex={sex} />
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-sub">{[1, 2, 3, 0].map((l) => <span key={l} className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: ZLV5[l] }} />{["불감", "약간", "민감", "약점"][l]}</span>)}<span className="flex items-center gap-1 text-faint"><Info className="size-3" />개발도<Info className="size-3" /></span></div>
        <p className="rounded-2xl bg-raised/50 px-3.5 py-2.5 text-xs leading-relaxed text-sub">아직 없어요. ‘무작위로 채우기’를 누르거나 모형의 점을 누르면 1→2→3(약점)→없음으로 바뀌어요. 대화에서 드러나면 기록기가 채워요.</p>
      </div>
    </div>
  </>;
}
const ZLV5 = ["#8a8f99", "#f7a8c0", "#ec4f86", "#c2185b"];
function BodyModel5({ side, sex }) {
  const parts = BODY_PARTS.filter((q) => q.side === side && (!q.sex || q.sex === sex) && !q.race);
  const labY = labelRows(parts, () => 10.8), d = silPath(sex), lines = side === "b" ? DETAIL.b : sex === "m" ? DETAIL.fm : DETAIL.ff;
  const edge = "color-mix(in srgb, #ec4f86 30%, var(--d-line))";
  return (
    <svg viewBox="-44 -14 188 216" className="mx-auto block w-full max-w-[420px] overflow-visible select-none" role="img" aria-label={`${side === "f" ? "앞" : "뒤"}모습 성감대`}>
      <defs><linearGradient id="wk5-sil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="color-mix(in srgb, #f6d5dd 45%, var(--d-surface))" /><stop offset="1" stopColor="color-mix(in srgb, #ec4f86 10%, var(--d-surface))" /></linearGradient>
        <radialGradient id="wk5-glow" cx="0.5" cy="0.42" r="0.6"><stop offset="0" stopColor="#ec4f86" stopOpacity=".16" /><stop offset="1" stopColor="#ec4f86" stopOpacity="0" /></radialGradient></defs>
      <ellipse cx="50" cy="96" rx="58" ry="104" fill="url(#wk5-glow)" />
      <ellipse cx="50" cy="196" rx="15" ry="2.2" fill="var(--d-line)" opacity=".6" />
      <g className="animate-[dk-fade-in_600ms_var(--ease-out)_both]">
        <path d={d} fill="url(#wk5-sil)" stroke={edge} strokeWidth=".8" />
        {lines.map((l, k) => <path key={k} d={l} fill="none" stroke={edge} strokeWidth=".5" strokeLinecap="round" opacity=".8" />)}
        {EARS.map((e, k) => <ellipse key={k} {...e} fill="url(#wk5-sil)" stroke={edge} strokeWidth=".8" />)}
        <ellipse {...HEAD} fill="url(#wk5-sil)" stroke={edge} strokeWidth=".8" />
        {side === "f" ? <circle {...NAVEL} fill={edge} /> : null}
        {side === "f" && sex === "f" ? [42.4, 57.6].map((cx) => <ellipse key={cx} cx={cx} cy={55.4} rx={7} ry={6.6} fill="color-mix(in srgb, #ec4f86 8%, transparent)" stroke="color-mix(in srgb, #ec4f86 16%, transparent)" strokeWidth=".5" />) : null}
      </g>
      {parts.map((q, k) => { const right = q.x >= 50, ly = labY.get(q.id) ?? q.y;
        return <g key={q.id} className="animate-[dk-fade-in_400ms_var(--ease-out)_both]" style={{ animationDelay: `${250 + k * 35}ms` }}>
          <path d={`M${q.x + (right ? 2.4 : -2.4)} ${q.y}L${right ? LAB_R - 6 : LAB_L + 6} ${ly}H${right ? LAB_R - 1.5 : LAB_L + 1.5}`} fill="none" stroke="color-mix(in srgb, #ec4f86 40%, transparent)" strokeWidth=".4" strokeDasharray="1 1" />
          <circle cx={q.x} cy={q.y} r="1.5" fill={ZLV5[0]} opacity=".55" />
          <text x={right ? LAB_R : LAB_L} y={ly + 2} textAnchor={right ? "start" : "end"} fontSize="6.5" fontWeight="600" fill="var(--d-sub)">{q.label}</text>
        </g>; })}
    </svg>);
}

// ── 위키 구역(12-21): 세계·상황·시간선·뒤에서·열린 항목. 원래 worldtab.js·scenes.js·ledger.js·plusui.js의 글·값·동작을 빠짐없이,
//   메인 홈 결(상태 카드·숫자 판·흰 카드)로. 데이터는 '모델 모양' 하나로 받는다:
//   진짜 화면 = 장기기억 애드온(memory/wikimodel.js)이 기록에서 만들어 넘김(동작 함수 포함) · 미리보기 = 아래 SAMPLE5(동작 없음).
//   동작 함수가 없으면(BardWiki 등 고칠 수 없는 저장소) 그 단추는 그리지 않는다. 고치기·지우기·추가는 편집을 켰을 때만.

const At5 = ({ n }) => n == null ? null : <span className="shrink-0 rounded-full bg-raised px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-faint tabular-nums">{n + 1}번째 응답</span>;
const Who5 = ({ M, name, size = "size-7 text-xs", go }) => { const f = <Face name={name} hue={name === "나" ? 220 : hueOf(M, name)} cls={cn("rounded-full", size)} />; return go ? <button type="button" onClick={go} aria-label={`${name} 인물 위키`} className="dk-press rounded-full">{f}</button> : f; };
const Row5 = ({ i = 0, children, cls, doc }) => <li data-doc={doc} className={cn("dk-r5 list-none rounded-2xl bg-raised/45 p-3 ring-1 ring-inset ring-line animate-[dk-rise_380ms_var(--ease-out)_both] @xl:p-3.5", cls)} style={{ animationDelay: `${160 + Math.min(i, 10) * 60}ms` }}>{children}</li>;
// 줄마다 편집 단추(편집 켜짐 + 동작이 있을 때만)
const Acts5 = ({ items }) => { const xs = items.filter((x) => x && x[2]); return xs.length ? <EdOnly><div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-line pt-2.5">{xs.map(([l, Ic, run, danger]) => <Pill5b key={l} danger={danger} onClick={run}><Ic />{l}</Pill5b>)}</div></EdOnly> : null; };
const Add5 = ({ run, children }) => run ? <Pill5 onClick={run}><Plus />{children}</Pill5> : null;
const Undo5 = ({ run }) => run ? <Pill5 onClick={run}><Repeat />되돌리기</Pill5> : null;
const run5 = (fn, ...a) => fn ? () => fn(...a) : null;

// 표지(메인 홈 '장기 기억' 상태 카드 결) · 숫자 판(메인 홈 '이 채팅 숫자' 결)
function AreaCover5(p) {
  const { title, badges = [], text, edit, setEdit, bard, sample, children } = p, setHelp = useContext(MoonHelpSet);
  const moon = useHeadPart({ title, sub: badges.filter(Boolean).join(", "), actions: setEdit && !bard ? [{ id: "rb-wk-area-edit", label: edit ? "편집 끝내기" : "편집", icon: "edit", ghost: !edit, run: () => setEdit(!edit) }] : [] }, [title, badges.join(), edit, !!setEdit]);
  useEffect(() => { if (!sample) setHelp?.({ title, help: text }); }, [title, text, setHelp]);   // eslint-disable-line
  return moon && !sample ? <>{bard ? <Note5>BardWiki 모드에서는 위키에 없는 항목이라 비어 있을 수 있고, 고칠 수도 없어요.</Note5> : null}{children}</> : <AreaCover50 {...p} />;
}
function AreaCover50({ icon: I, title, badges = [], text, edit, setEdit, children, sample, bard, i = 0 }) {
  return <Card className="dk-spot relative isolate overflow-hidden rounded-[24px] p-4 animate-[dk-rise_460ms_var(--ease-out)_both] @xl:p-5" style={{ animationDelay: `${80 + i * 40}ms` }}>
    <span aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-10 -z-10 text-[color-mix(in_srgb,var(--d-text)_3.5%,transparent)] @max-md:hidden [&_svg]:size-40 [&_svg]:stroke-[1.1]"><I /></span>
    <div className="flex flex-wrap items-start gap-3">
      <span className="dk-ico grid size-12 shrink-0 place-items-center rounded-lg bg-raised text-accent ring-1 ring-inset ring-line"><I className="size-6" /></span>
      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-[20px] leading-tight font-bold tracking-[-0.03em]">{title}</h2>{badges.filter(Boolean).map((b) => <Badge key={b} tone="neutral">{b}</Badge>)}{sample ? <Badge tone="neutral">예시 자료</Badge> : null}</div>
        <p className="mt-1 text-sm leading-relaxed text-sub">{text}</p>
      </div>
      {setEdit && !bard ? <Button size="sm" variant={edit ? "secondary" : "primary"} aria-pressed={edit} onClick={() => setEdit(!edit)} className={cn("@max-md:w-full", !edit && "dk-sheen")}>{edit ? <X /> : <SquarePen />}{edit ? "편집 끝내기" : "편집"}</Button> : null}
    </div>
    {bard ? <div className="mt-3"><Note5>BardWiki 모드에서는 위키에 없는 항목이라 비어 있을 수 있고, 고칠 수도 없어요.</Note5></div> : null}
    {children}
  </Card>;
}
const Stats5 = (p) => (useContext(MoonHead) ? <MoonStats {...p} /> : <Stats50 {...p} />);
const Stats50 = ({ items, i = 1, label }) => (
  <section aria-label={label} className="@container dk-spot dk-depth overflow-hidden rounded-[24px] border border-line bg-line animate-[dk-rise_460ms_var(--ease-out)_both]" style={{ animationDelay: `${80 + i * 40}ms` }}>
    <div className={cn("grid grid-cols-2 gap-px [&>*]:bg-surface", items.length === 3 ? "@xl:grid-cols-3" : items.length === 5 ? "@xl:grid-cols-5" : "@xl:grid-cols-4")}>{items.map(([l, n, I, note, hot, on]) => { const T = on ? "button" : "div";
      return <T key={l} {...(on ? { type: "button", onClick: on } : {})} className={cn("group relative flex flex-col items-start gap-2 overflow-hidden p-4 text-left", on && "dk-press", items.length % 2 && "last:col-span-2 @xl:last:col-span-1")}>
        <span className={cn("grid size-8 place-items-center rounded-md ring-1 ring-inset ring-line [&_svg]:size-4", hot ? "bg-accent-soft text-accent" : "bg-raised text-sub")}><I /></span>
        <NumberTicker value={n} className={cn("text-[32px] leading-none font-bold tracking-[-0.04em] tabular-nums", hot && "text-accent")} />
        <span className="flex flex-col"><b className="text-sm font-semibold">{l}</b><span className="text-xs text-faint">{note}</span></span>
        <span aria-hidden="true" className="pointer-events-none absolute -right-3 -bottom-4 text-line transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110 [&_svg]:size-20"><I /></span>
      </T>; })}</div>
  </section>);
const EditBar5 = ({ edit, setEdit }) => edit ? <div className="sticky top-0 z-20 flex items-center gap-3 rounded-2xl bg-accent px-4 py-2 text-sm text-accent-ink shadow-card animate-[dk-rise_260ms_var(--ease-out)]"><SquarePen className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">편집 중<span className="@max-xl:hidden"> · 칸마다 고치기·추가·지우기 단추가 보여요</span></span><button type="button" onClick={() => setEdit(false)} className="dk-press shrink-0 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">끝내기</button></div> : null;

// ── 세계
const WSEC5 = [["doc", "문서", FileText, "이야기에 나온 장소·물건·세력을 사전처럼 모아 둔 곳"], ["goal", "목표", Target, "인물마다 이루려는 일과, 얼마나 다가갔는지"], ["rumor", "소문", MessageCircle, "누가 누구에게 무슨 말을 전했는지 · 들은 사람만 그 일을 알아요"],
  ["cal", "캘린더", Calendar, "생일·기념일·약속 같은 날짜와, 이 세계의 날씨·기후"], ["ripple", "여파", Waves, "큰 사건 뒤에 장소나 사람들의 일상에 남은 변화"], ["routine", "일과", Clock, "인물마다 아침·낮·저녁·밤에 늘 하는 일"]];
const WKIND5 = [["place", "장소", MapPin, "이야기에 나온 곳"], ["item", "물건", Package, "누가 가진 물건인지도 적어요"], ["faction", "세력", Shield, "무리·조직과 거기 속한 사람"]];
const STG5 = ["한창", "이어짐", "회복 중", "거의 돌아옴", "새 일상"];
const DAY5 = [["morning", "아침", Sunrise], ["afternoon", "낮", Sun], ["evening", "저녁", Sunset], ["night", "밤", Moon]];
export const worldCount5 = (w) => WKIND5.reduce((n, [k]) => n + (w.docs[k]?.length ?? 0), 0) + w.goals.reduce((n, g) => n + g.list.length, 0) + w.rumors.list.length;

function WorldArea5({ M, d, edit, setEdit, sample, sec0 }) {
  const [sec, setSec0] = useState(sec0 && WSEC5.some((x) => x[0] === sec0) ? sec0 : "doc");
  const setSec = (v) => { setSec0(v); d.setSec?.(v); };
  const cur = WSEC5.find((x) => x[0] === sec);
  const nums = [["장소", d.docs.place.length, MapPin, "doc", "이야기에 나온 곳"], ["물건", d.docs.item.length, Package, "doc", "누가 가진 물건"], ["세력", d.docs.faction.length, Shield, "doc", "무리·조직"], ["목표", d.goals.reduce((s, g) => s + g.list.length, 0), Target, "goal", "인물이 이루려는 일"], ["소문", d.rumors.list.length, MessageCircle, "rumor", "오간 말"]];
  return (<>
    <AreaCover5 icon={Globe} title="세계" badges={[d.on ? "기록 중" : "기록 꺼짐"]} sample={sample} edit={edit} setEdit={d.canEdit ? setEdit : null} text="응답에 나온 장소·물건·세력, 인물이 이루려는 목표, 누가 누구에게 무엇을 들었는지 모아요. 지금 장면에 나온 것만 요청에 넣어요.">
      {d.on ? null : <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3.5">
        <span className="dk-ping shrink-0" style={{ background: "var(--d-warn)" }} />
        <p className="min-w-0 flex-1 basis-52 text-[13px] leading-relaxed text-sub">장소·물건·세력·목표·소문 기록이 꺼져 있어요. <b className="font-semibold text-text">장기 기억 › 설정 › 이야기 장치 › 세계 › ‘세계 탭’</b>을 켜면 응답마다 모아요. 캘린더·여파·일과는 꺼져 있어도 보여요.</p>
        {d.openSettings ? <Pill5b onClick={d.openSettings}><Settings2 />설정 열기</Pill5b> : null}
      </div>}
    </AreaCover5>
    <Stats5 label="지금까지 모은 것" items={nums.map(([l, n, I, to, note]) => [l, n, I, note, false, () => setSec(to)])} />
    <div className="sticky top-0 z-20 -mx-1 -my-2 flex flex-col gap-2 bg-[var(--d-bg)] px-1 py-2">
      <div role="tablist" aria-label="세계 기록" className="flex gap-0.5 overflow-x-auto rounded-2xl bg-raised p-1 [scrollbar-width:none] animate-[dk-rise_400ms_var(--ease-out)_both]" style={{ animationDelay: "140ms" }}>{WSEC5.map(([id, label, Ic]) => (
        <button key={id} role="tab" type="button" aria-selected={sec === id} onClick={() => setSec(id)} className={cn("dk-press flex min-h-12 flex-1 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-semibold whitespace-nowrap transition-colors [&_svg]:size-4 @2xl:min-h-10 @2xl:flex-row @2xl:gap-1.5 @2xl:px-3 @2xl:text-sm", sec === id ? "bg-[var(--d-surface)] text-accent shadow-card" : "text-faint hover:text-sub")}><Ic />{label}</button>))}</div>
      <EditBar5 edit={edit} setEdit={setEdit} />
    </div>
    <div key={sec} className="flex min-w-0 flex-col gap-4">
      <p className="-mt-1 flex items-center gap-2 px-1.5 text-[13px] leading-snug text-sub animate-[dk-fade-in_260ms_var(--ease-out)]"><span className="grid size-6 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent [&_svg]:size-3.5">{(() => { const I = cur[2]; return <I />; })()}</span><span className="min-w-0"><b className="font-bold text-text">{cur[1]}</b> · {cur[3]}</span></p>
      {sec === "doc" ? <WDocs5 M={M} d={d} /> : sec === "goal" ? <WGoals5 M={M} d={d} /> : sec === "rumor" ? <WRumors5 M={M} d={d} /> : sec === "cal" ? <WCal5 d={d} /> : sec === "ripple" ? <WRipple5 d={d} /> : <WRoutine5 M={M} d={d} />}
    </div>
  </>);
}

// 문서: 장소·물건·세력 세 묶음. 줄마다 이름·설명·주인/구성원·처음 나온 차례·나온 횟수, '엮인 것'
function WDocs5({ M, d }) {
  const [open, setOpen] = useState(d.focus ?? null);
  const all = WKIND5.reduce((s, [k]) => s + d.docs[k].length, 0);
  const ref = useRef(null);
  useEffect(() => { if (!d.focus) return; const t = setTimeout(() => ref.current?.querySelector?.(`[data-doc="${d.focus}"]`)?.scrollIntoView?.({ block: "center", behavior: "smooth" }), 160); return () => clearTimeout(t); }, [d.focus]);
  if (!all) return <Empty5 icon={<FileText />} text="아직 기록된 장소·물건·세력이 없어요.">{d.addDoc ? WKIND5.map(([k, l]) => <Add5 key={k} run={() => d.addDoc(k)}>{l} 추가</Add5>) : null}</Empty5>;
  return <div ref={ref} className="grid items-start gap-4 @3xl:grid-cols-2 @5xl:grid-cols-3">{WKIND5.map(([k, label, Ic, about], ci) => (
    <Sec5 key={k} id={`w-${k}`} i={ci} title={label} icon={Ic} right={<Add5 run={d.addDoc ? () => d.addDoc(k) : null}>{label} 추가</Add5>}><Sub5>{about} · {d.docs[k].length}개</Sub5>
      {d.docs[k].length ? <ul className="flex flex-col gap-2">{d.docs[k].map((x, j) => { const key = `${k}:${x.key}`, on = open === key, L = x.links ?? { items: [], lines: [] }, ln = L.items.length + L.lines.length;
        return <Row5 key={x.key} i={ci * 2 + j} cls={d.focus === key ? "ring-2 ring-accent/50" : ""} doc={key}>
          <div className="flex items-start gap-2"><b className="min-w-0 flex-1 text-[15px] leading-snug">{x.name}</b>
            <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : key)} className={cn("dk-press -mt-0.5 flex min-h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors", on ? "bg-accent text-accent-ink" : "bg-[var(--d-surface)] text-sub ring-1 ring-inset ring-line hover:text-accent")}><Link2 className="size-3.5" />엮인 것 {L.items.length}</button></div>
          {x.desc ? <p className="mt-0.5 text-sm leading-relaxed text-sub">{x.desc}</p> : null}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
            {x.owner ? <span className="flex items-center gap-1 rounded-full bg-[var(--d-surface)] py-0.5 pr-2 pl-0.5 ring-1 ring-inset ring-line"><Who5 M={M} name={x.owner} size="size-5 text-[11px]" />주인 {x.owner}</span> : null}
            {x.members?.length ? <span className="flex items-center gap-1 rounded-full bg-[var(--d-surface)] py-0.5 pr-2 pl-0.5 ring-1 ring-inset ring-line"><span className="flex -space-x-1.5">{x.members.slice(0, 5).map((m) => <Who5 key={m} M={M} name={m} size="size-5 text-[11px] ring-2 !ring-[var(--d-surface)]" />)}</span>구성원 {x.members.join(", ")}</span> : null}
            <span className="whitespace-nowrap">{x.first != null ? `${x.first + 1}번째 응답에 처음 나옴 · ` : ""}지금까지 {x.n ?? 1}번</span>
          </div>
          {on ? <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl bg-[var(--d-surface)] p-2 ring-1 ring-inset ring-line animate-[dk-rise_220ms_var(--ease-out)]"><small className="w-full px-1 text-[11px] text-faint">이 항목과 함께 엮인 것{ln ? ` · ${L.items.length}개` : ""}</small>
            {ln ? <>{L.items.map((l, q) => { const T = l.go ? "button" : "span"; return <T key={`${l.kind}${l.name}`} {...(l.go ? { type: "button", onClick: l.go } : {})} title={l.why} className={cn("flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent animate-[dk-pop-in_300ms_var(--ease-pop)_both]", l.go && "dk-press hover:brightness-95")} style={{ animationDelay: `${Math.min(q, 10) * 40}ms` }}><small className="font-medium opacity-70">{l.label}</small>{l.name}</T>; })}
              {L.lines.length ? <ul className="flex w-full flex-col gap-0.5 px-1 pt-1">{L.lines.map((t) => <li key={t} className="list-none text-xs text-sub">{t}</li>)}</ul> : null}</>
              : <span className="px-1 text-xs text-faint">아직 엮인 항목이 없어요.</span>}</div> : null}
          <Acts5 items={[["이름 고치기", Pencil, x.rename], ["설명 고치기", Pencil, x.redesc], ["지우기", Trash2, x.del, true]]} />
        </Row5>; })}</ul>
        : <p className="rounded-2xl bg-raised/40 px-3 py-4 text-center text-sm text-faint">아직 기록된 {label}이 없어요.</p>}
    </Sec5>))}</div>;
}

// 목표: 인물마다 한 장. 진행 중/이룸/접음 + 진척 막대
const GST5 = { active: ["진행 중", "bg-accent-soft text-accent"], done: ["이룸", "bg-ok/12 text-ok"], dropped: ["접음", "bg-raised text-faint"] };
function WGoals5({ M, d }) {
  if (!d.goals.length) return <Empty5 icon={<Target />} text="아직 기록된 목표가 없어요. 인물이 이루려는 일이 응답에 드러나면 기록기가 채워요." />;
  return <div className="grid items-start gap-4 @3xl:grid-cols-2">{d.goals.map((g, ci) => (
    <Card key={g.name} className="@container dk-spot relative isolate overflow-hidden rounded-[24px] p-4 animate-[dk-rise_480ms_var(--ease-out)_both] @xl:p-5" style={{ animationDelay: `${80 + ci * 70}ms` }}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-5 -bottom-7 -z-10 text-[color-mix(in_srgb,var(--d-text)_3.5%,transparent)] @max-md:hidden [&_svg]:size-32 [&_svg]:stroke-[1.1]"><Target /></span>
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <Who5 M={M} name={g.name} size="size-11 text-base" />
        <div className="min-w-0 flex-1"><h3 className="text-[17px] leading-tight font-bold tracking-[-0.02em]">{g.name}</h3><p className="text-xs text-faint">목표 {g.list.length}개 · 이룸 {g.list.filter((x) => x.status === "done").length}</p></div>
        {g.open ? <Pill5 keep onClick={g.open}><UserRound />인물 위키</Pill5> : null}<Add5 run={g.add}>목표</Add5><Undo5 run={g.undo} />
      </header>
      <ul className="flex flex-col gap-2">{g.list.map((x, j) => { const st = GST5[x.status] ?? GST5.active;
        return <Row5 key={`${x.goal}${j}`} i={ci * 2 + j}>
          <div className="flex items-start gap-2"><span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold", st[1])}>{st[0]}</span><b className={cn("min-w-0 flex-1 text-[15px] leading-snug", x.status === "dropped" && "text-faint line-through")}>{x.goal}</b></div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-faint"><span>진척</span><b className="text-sm tabular-nums text-sub">{x.prog ?? 0}%</b></div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--d-surface)] ring-1 ring-inset ring-line"><i className="dk-grow block h-full rounded-full" style={{ width: pct(x.prog ?? 0), "--dl": `${300 + j * 90}ms`, background: x.status === "done" ? "var(--d-ok)" : "linear-gradient(90deg, color-mix(in srgb, var(--d-accent) 55%, var(--d-surface)), var(--d-accent))" }} /></div>
          <Acts5 items={[["고치기", Pencil, x.edit], ["지우기", Trash2, x.del, true]]} />
        </Row5>; })}</ul>
    </Card>))}</div>;
}

// 소문: 누가 → 누구에게, 무슨 말을, 몇 번째 응답에서
function WRumors5({ M, d }) {
  const r = d.rumors;
  return <Sec5 id="w-rumor" title="소문" icon={MessageCircle} right={<><Add5 run={r.add}>소문</Add5><Undo5 run={r.undo} /></>}><Sub5>들은 사람만 그 사실을 알아요. 장면에 그 사람이 나오면 ‘누가 무엇을 들었는지’를 요청에 넣어, 모르는 인물이 아는 척하지 않게 해요.</Sub5>
    <div className="-mt-1 mb-3 flex flex-wrap items-center gap-1.5 text-[11px] text-faint"><span className="rounded-full bg-raised px-2 py-0.5">보는 법</span>전한 사람<ArrowRight className="size-3.5 text-accent" />들은 사람 · 말풍선은 전한 말</div>
    {r.list.length ? <ul className="grid gap-2 @3xl:grid-cols-2">{r.list.map((x, j) => (
      <Row5 key={j} i={j}>
        <div className="flex flex-wrap items-center gap-2">
          <Who5 M={M} name={x.from} go={x.goFrom} /><span className="flex flex-col leading-tight"><small className="text-[11px] text-faint">전함</small><b className="text-sm">{x.from}</b></span><ArrowRight className="size-4 text-accent" /><Who5 M={M} name={x.to} go={x.goTo} /><span className="flex flex-col leading-tight"><small className="text-[11px] text-faint">들음</small><b className="text-sm">{x.to}</b></span>
          <span className="ml-auto flex items-center gap-1"><At5 n={x.at} />{x.when ? <span className="text-[11px] text-faint">{x.when}</span> : null}</span>
        </div>
        <p className="relative mt-2.5 rounded-2xl rounded-tl-md bg-[var(--d-surface)] px-3.5 py-2.5 text-[15px] leading-relaxed shadow-card ring-1 ring-inset ring-line">“{x.info}”</p>
        <Acts5 items={[["고치기", Pencil, x.edit], ["지우기", Trash2, x.del, true]]} />
      </Row5>))}</ul> : <Empty5 icon={<MessageCircle />} text="아직 오간 말이 없어요. 누군가 다른 사람에게 정보를 전하면 기록기가 채워요." />}
  </Sec5>;
}

// 캘린더: 생일·연인·약속·특별한 날 + 날씨·기후
const Date5 = ({ md, i = 0 }) => { const [m, d] = String(md ?? "").split("/");
  return <span className="flex w-12 shrink-0 flex-col items-center overflow-hidden rounded-xl bg-[var(--d-surface)] shadow-card ring-1 ring-inset ring-line animate-[dk-pop-in_340ms_var(--ease-pop)_both]" style={{ animationDelay: `${200 + i * 60}ms` }}><small className="w-full border-b border-line bg-raised py-0.5 text-center text-[11px] font-bold text-accent">{d ? `${m}월` : "날짜"}</small><b className="py-1 text-lg leading-none font-extrabold tabular-nums">{d ?? "?"}</b></span>; };
function CalBox5({ id, i, title, icon, add, empty, box, about, heart }) {
  return <Sec5 id={id} i={i} title={title} icon={icon} right={<><Add5 run={box.add}>{add}</Add5><Undo5 run={box.undo} /></>}><Sub5>{about} · {box.list.length ? `${box.list.length}개` : "비어 있어요"}</Sub5>
    {box.list.length ? <ul className="flex flex-col gap-2">{box.list.map((x, j) => (
      <li key={j} className="flex list-none flex-wrap items-center gap-3 rounded-2xl bg-raised/45 p-2.5 ring-1 ring-inset ring-line animate-[dk-rise_380ms_var(--ease-out)_both]" style={{ animationDelay: `${160 + j * 60}ms` }}>
        {heart ? <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--d-surface)] text-accent shadow-card ring-1 ring-inset ring-line"><Heart className="size-5" /></span> : <Date5 md={x.md} i={j} />}
        <div className="min-w-0 flex-1"><b className="block text-[15px] leading-snug">{x.name}</b>{x.note ? <small className="text-xs text-faint">{x.note}</small> : null}</div>
        {x.edit || x.del ? <EdOnly><span className="flex gap-1">{x.edit ? <button type="button" aria-label="고치기" onClick={x.edit} className="dk-press grid size-8 place-items-center rounded-full text-faint hover:bg-[var(--d-surface)] hover:text-accent"><Pencil className="size-3.5" /></button> : null}{x.del ? <button type="button" aria-label="지우기" onClick={x.del} className="dk-press grid size-8 place-items-center rounded-full text-bad hover:bg-bad/10"><Trash2 className="size-3.5" /></button> : null}</span></EdOnly> : null}</li>))}</ul>
      : <p className="rounded-2xl border border-dashed border-line px-3 py-4 text-center text-sm text-faint">{empty}</p>}
  </Sec5>;
}
function WCal5({ d }) {
  const c = d.climate, cal = d.cal;
  return <>
    <Note5>장면 상태창의 ‘다가오는 날’과 요청에 들어가는 날이에요. 기록기가 채우고, 여기서 고치거나 직접 적을 수 있어요.</Note5>
    <div className="grid items-start gap-4 @3xl:grid-cols-2">
      <CalBox5 id="w-bday" i={0} title="생일" icon={Cake} about="인물마다 아는 생일" add="생일" empty="아직 아는 생일이 없어요." box={cal.bday} />
      <CalBox5 id="w-love" i={1} title="연인" icon={Heart} about="두 사람이 사귄 날부터 기념일을 세요" add="연인" empty="기념일을 셀 연인이 없어요." box={cal.couple} heart />
      <CalBox5 id="w-prom" i={2} title="약속" icon={CalendarHeart} about="인물들이 잡아 둔 날" add="약속" empty="잡힌 약속이 없어요." box={cal.plans} />
      <CalBox5 id="w-spec" i={3} title="특별한 날" icon={Sparkles} about="해마다 돌아오는 날" add="특별한 날" empty="적어 둔 특별한 날이 없어요." box={cal.days} />
    </div>
    <Sec5 id="w-sky" i={4} title="날씨·기후" icon={CloudSun}><Sub5>이 세계가 어떤 땅인지와 요즘 날씨</Sub5>
      <div className="grid gap-2 @xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="relative flex items-start gap-3 rounded-2xl bg-raised/50 p-3.5 ring-1 ring-inset ring-line">
          <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--d-surface)] text-sub ring-1 ring-inset ring-line [&_svg]:size-5"><Globe /></span>
          <div className="min-w-0 flex-1"><small className="text-[11px] text-faint">기후</small>
            {c ? <><b className="block text-[15px] leading-snug">{[c.zone, c.hemi, c.region].filter(Boolean).join(" · ")}</b>{c.mdays ? <div className="mt-1.5 flex flex-wrap gap-1.5">{[`1년 ${c.months ?? 12}달`, `한 달 ${c.mdays}일`].map((t) => <span key={t} className="rounded-full bg-[var(--d-surface)] px-2.5 py-0.5 text-xs font-medium text-sub ring-1 ring-inset ring-line tabular-nums">{t}</span>)}</div> : null}</> : <b className="block text-[15px] text-faint">아직 몰라요</b>}</div>
          {d.editClimate ? <EdOnly><button type="button" aria-label="기후 고치기" onClick={d.editClimate} className="dk-press grid size-8 place-items-center rounded-full text-faint hover:bg-[var(--d-surface)] hover:text-accent"><Pencil className="size-3.5" /></button></EdOnly> : null}
        </div>
        <div className="relative flex items-start gap-3 rounded-2xl bg-raised/50 p-3.5 ring-1 ring-inset ring-line">
          <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--d-surface)] text-sub ring-1 ring-inset ring-line [&_svg]:size-5"><Wind /></span>
          <div className="min-w-0 flex-1"><small className="text-[11px] text-faint">날씨</small><b className={cn("block text-[15px] leading-snug", !d.weather && "text-faint")}>{d.weather || "기록 없음"}</b></div>
          {d.editWeather ? <EdOnly><button type="button" aria-label="날씨 고치기" onClick={d.editWeather} className="dk-press grid size-8 place-items-center rounded-full text-faint hover:bg-[var(--d-surface)] hover:text-accent"><Pencil className="size-3.5" /></button></EdOnly> : null}
        </div>
      </div>
    </Sec5>
  </>;
}

// 여파: 큰 사건이 남긴 변화. 다섯 단계 중 어디쯤인지 막대로
function WRipple5({ d }) {
  return <Sec5 id="w-ripple" title="여파" icon={Waves}><Sub5>큰 사건이 장소나 사람들의 일상을 바꾼 흔적이에요. 사건 직후(한창)부터 새 일상이 될 때까지 다섯 단계로 옅어져요.</Sub5>
    {d.ripple.length ? <ul className="flex flex-col gap-2">{d.ripple.map((r, j) => (
      <Row5 key={j} i={j}>
        <div className="flex items-start gap-2"><b className="min-w-0 flex-1 text-[15px] leading-snug">{r.where} <span className="font-normal text-faint">—</span> <span className="font-medium">{r.what}</span></b><At5 n={r.at} /></div>
        <div className="mt-3 flex items-baseline justify-between gap-2 text-[11px] text-faint"><span>지금 단계 <b className="text-sm text-accent">{STG5[r.stage]}</b></span><span>{r.stage + 1} / 5 · 오른쪽 끝이면 새 일상</span></div>
        <ol aria-label={`단계: ${STG5[r.stage]}`} className="mt-1.5 grid grid-cols-5 gap-1">{STG5.map((s, k) => (
          <li key={s} className="flex list-none flex-col items-center gap-1"><i className={cn("h-1.5 w-full rounded-full", k <= r.stage ? "bg-accent" : "bg-[var(--d-surface)] ring-1 ring-inset ring-line", k === r.stage && "dk-glint")} /><small className={cn("text-center text-[11px] leading-tight @xl:text-[11px]", k === r.stage ? "font-bold text-accent" : "text-faint")}>{s}</small></li>))}</ol>
        <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs text-sub">{r.who ? <span className="rounded-full bg-[var(--d-surface)] px-2.5 py-0.5 ring-1 ring-inset ring-line">누구에게 · {r.who}</span> : null}<span className="rounded-full bg-[var(--d-surface)] px-2.5 py-0.5 ring-1 ring-inset ring-line">남을 기간 · {r.days ? `약 ${r.days}일` : "오래 남음"}</span></div>
        <Acts5 items={[["지우기", Trash2, r.del, true]]} />
      </Row5>))}</ul> : <Empty5 icon={<Waves />} text="아직 남은 여파가 없어요. 큰 사건이 장소나 사람들의 일상을 바꾸면 기록돼요." />}
  </Sec5>;
}

// 일과: 인물마다 아침·낮·저녁·밤 네 칸
function WRoutine5({ M, d }) {
  if (!d.routine.length) return <Empty5 icon={<Clock />} text="아직 기록된 일과가 없어요. 인물의 습관이나 하는 일이 응답에 드러나면 기록돼요." />;
  return <div className="grid items-start gap-4 @3xl:grid-cols-2">{d.routine.map((p, ci) => (
    <Card key={p.name} className="@container dk-spot relative isolate overflow-hidden rounded-[24px] p-4 animate-[dk-rise_480ms_var(--ease-out)_both] @xl:p-5" style={{ animationDelay: `${80 + ci * 70}ms` }}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-5 -bottom-7 -z-10 text-[color-mix(in_srgb,var(--d-text)_3.5%,transparent)] @max-md:hidden [&_svg]:size-32 [&_svg]:stroke-[1.1]"><Clock /></span>
      <header className="mb-3.5 flex items-center gap-3"><Who5 M={M} name={p.name} size="size-11 text-base" /><div className="min-w-0 flex-1"><h3 className="text-[17px] leading-tight font-bold tracking-[-0.02em]">{p.name}의 하루</h3><p className="text-xs text-faint">늘 하는 일 {p.list.length}개 · 때마다 나눠 보여요</p></div></header>
      <ol className="grid grid-cols-2 gap-2 @md:grid-cols-4">{DAY5.map(([k, label, Ic], j) => { const hit = p.list.filter((x) => x.part === k);
        return <li key={k} className={cn("flex min-h-24 list-none flex-col gap-1.5 rounded-2xl p-3 ring-1 ring-inset animate-[dk-rise_380ms_var(--ease-out)_both]", hit.length ? "bg-raised/55 ring-line" : "border border-dashed border-line ring-transparent")} style={{ animationDelay: `${180 + j * 55}ms` }}>
          <span className={cn("flex items-center gap-1.5 text-xs font-semibold [&_svg]:size-4", hit.length ? "text-accent" : "text-faint")}><Ic />{label}</span>
          {hit.length ? hit.map((x) => <div key={x.what} className="flex flex-col gap-1"><b className="text-sm leading-snug">{x.what}</b><div className="flex items-center gap-1"><At5 n={x.at} />{x.del ? <EdOnly><button type="button" aria-label="지우기" onClick={x.del} className="dk-press ml-auto grid size-7 place-items-center rounded-full text-bad hover:bg-bad/10"><Trash2 className="size-3.5" /></button></EdOnly> : null}</div></div>)
            : <small className="text-xs text-faint">기록 없음</small>}
        </li>; })}</ol>
    </Card>))}</div>;
}

// ── 상황: 지금 장면 큰 카드 + 지난 장면 세로 줄
const Grade5 = ({ g }) => <span title={g ? `등급 ${g}` : "등급 없음"} className={cn("inline-grid h-5 min-w-5 place-items-center rounded-md px-1 text-[11px] font-extrabold", ["A", "S", "EX"].includes(g) ? "bg-accent-soft text-accent" : "bg-raised text-sub ring-1 ring-inset ring-line")}>{g || "–"}</span>;
function SceneMore5({ s }) {
  const [open, setOpen] = useState(false);
  const items = [[MessageCircle, "여기서 새 채팅", s.newChat], [UserRound, "여기까지로 새 봇 만들기", s.newBot]].filter((x) => x[2]);
  if (!items.length) return null;
  return <div className="relative">
    <button type="button" aria-expanded={open} aria-label="이 장면에서 더 하기" onClick={() => setOpen(!open)} className="dk-press grid size-8 place-items-center rounded-full text-faint hover:bg-raised hover:text-text"><Ellipsis className="size-4" /></button>
    {open ? <div className="absolute top-9 right-0 z-10 flex w-56 flex-col gap-0.5 rounded-2xl bg-[var(--d-surface)] p-1.5 shadow-card ring-1 ring-inset ring-line animate-[dk-rise_200ms_var(--ease-out)]">
      {items.map(([I, l, fn]) => <button key={l} type="button" onClick={() => { setOpen(false); fn(); }} className="dk-press flex min-h-10 items-center gap-2 rounded-xl px-3 text-left text-sm text-sub hover:bg-raised hover:text-text [&_svg]:size-4"><I />{l}</button>)}
    </div> : null}
  </div>;
}
const Where5 = ({ s }) => <span className="text-sm text-faint">{[s.place, s.when].filter(Boolean).map((t) => ` · ${t}`).join("")}</span>;
function SceneArea5({ M, d, edit, setEdit, sample }) {
  const [desc, setDesc] = useState(d.desc ?? true);
  const flip = (v) => { setDesc(v); d.setDesc?.(v); };
  const ref = useRef(null);
  useEffect(() => { if (!d.focus) return; const t = setTimeout(() => ref.current?.querySelector?.(`[data-scene="${d.focus}"]`)?.scrollIntoView?.({ block: "center", behavior: "smooth" }), 120); return () => clearTimeout(t); }, [d.focus]);
  if (!d.list.length) return <><AreaCover5 icon={Compass} title="상황" sample={sample} bard={d.bard} text="대화하면 AI 응답마다 장면이 한 장씩 쌓여요." /><Empty5 icon={<Compass />} text="아직 기록된 상황이 없어요. 대화하면 AI 응답마다 쌓여요.">{d.analyze ? <Pill5b primary onClick={d.analyze}>지난 대화 분석하기</Pill5b> : null}</Empty5></>;
  const cur = d.list.at(-1), past = d.list.slice(0, -1), list = desc ? [...past].reverse() : past;
  const recs = d.list.reduce((n, x) => n + x.recs, 0), canEdit = d.list.some((x) => x.editWhen);
  const DateBtn = ({ s }) => s.editWhen ? <EdOnly><Pill5b onClick={s.editWhen}><CalendarHeart />{s.when ? "날짜 고치기" : "날짜 넣기"}</Pill5b></EdOnly> : null;
  const Recs = ({ s, wide }) => <span className="ml-auto flex items-center gap-1.5 text-xs text-faint">{s.recs ? <>{wide ? `기록 ${s.recs}개 · 가장 높은 등급` : <><span className="@max-md:hidden">기록 {s.recs}개 · 등급</span><span className="@md:hidden">기록 {s.recs}</span></>}<Grade5 g={s.top} /></> : null}<SceneMore5 s={s} /></span>;
  return (<div ref={ref} className="contents">
    <AreaCover5 icon={Compass} title="상황" badges={[`장면 ${d.list.length}개 · 기록 ${recs}`]} sample={sample} bard={d.bard} edit={edit} setEdit={canEdit ? setEdit : null} text="대화하면 AI 응답마다 장면이 한 장씩 쌓여요. 어디서 누가 무엇을 했는지와, 그 장면에서 남은 기록이에요." />
    <EditBar5 edit={edit} setEdit={setEdit} />
    <Card data-scene={cur.id} className={cn("dk-spot relative isolate overflow-hidden rounded-[24px] p-0 animate-[dk-rise_480ms_var(--ease-out)_both]", d.focus === cur.id && "ring-2 ring-accent/50")} style={{ animationDelay: "140ms" }}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 @xl:px-5">
        <span className="dk-ping shrink-0" aria-hidden="true" /><b className="text-sm text-accent">현재 상황</b>
        {cur.at != null ? <span className="text-sm font-semibold">{cur.at + 1}번째 응답</span> : null}<Where5 s={cur} />
        {cur.wiki ? <Badge tone="neutral">위키에서 가져옴</Badge> : null}
        <Recs s={cur} wide />
      </div>
      <div className="grid gap-0 @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3 p-4 @xl:p-5">
          <small className="text-xs font-semibold text-faint">무슨 일이 있나</small>
          <p className="text-[22px] leading-snug font-bold tracking-[-0.03em]">{cur.sum}</p>
          {cur.facts.length ? <ul className="flex flex-col gap-1.5">{cur.facts.slice(0, 3).map((f, k) => <li key={f} className="flex list-none items-start gap-2 text-sm leading-relaxed text-sub animate-[dk-rise_360ms_var(--ease-out)_both]" style={{ animationDelay: `${260 + k * 60}ms` }}><i className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />{f}</li>)}</ul> : null}
          <div className="mt-auto flex flex-wrap gap-1.5 pt-1">{cur.newChat ? <Pill5b onClick={cur.newChat}><MessageCircle />여기서 새 채팅</Pill5b> : null}{cur.newBot ? <Pill5b onClick={cur.newBot}><UserRound />여기까지로 새 봇 만들기</Pill5b> : null}<DateBtn s={cur} /></div>
        </div>
        <div className="flex flex-col gap-3 border-line bg-raised/35 p-4 @max-3xl:border-t @3xl:border-l @xl:p-5">
          {cur.now?.length ? <><small className="text-xs font-semibold text-faint">지금 각자 상태 <span className="font-normal">· 인물 위키의 ‘지금 상태’</span></small>
            <ul className="flex flex-col gap-2">{cur.now.map(([n, t], k) => (
              <li key={n} className="flex list-none items-start gap-2.5 rounded-2xl bg-[var(--d-surface)] p-2.5 ring-1 ring-inset ring-line animate-[dk-rise_360ms_var(--ease-out)_both]" style={{ animationDelay: `${300 + k * 60}ms` }}><Who5 M={M} name={n} size="size-8 text-sm" /><span className="min-w-0 flex-1"><b className="block text-sm">{n}</b><span className="text-sm text-sub">{t}</span></span></li>))}</ul></> : null}
          {cur.who.length ? <><small className="mt-1 text-xs font-semibold text-faint">나온 사람 <span className="font-normal">· 누르면 그 인물 위키</span></small>
            <div className="flex flex-wrap gap-1.5">{cur.who.map((n) => <button key={n} type="button" onClick={() => d.goPerson?.(n)} className="dk-press flex items-center gap-1.5 rounded-full bg-[var(--d-surface)] py-1 pr-3 pl-1 text-sm ring-1 ring-inset ring-line hover:ring-accent/50"><Who5 M={M} name={n} size="size-6 text-[11px]" />{n}</button>)}</div></> : null}
        </div>
      </div>
    </Card>
    {past.length ? <>
      <div className="mt-2 flex flex-wrap items-end gap-3 px-1">
        <div className="min-w-0"><h3 className="text-lg font-extrabold tracking-[-0.03em]">지난 장면</h3><p className="text-xs text-faint">{past.length}개 · {desc ? "최근 것부터" : "처음 것부터"}</p></div>
        <div role="radiogroup" aria-label="장면 순서" className="ml-auto flex gap-0.5 rounded-xl bg-raised p-1">{[[true, "최근순"], [false, "오래된순"]].map(([v, l]) => <button key={l} type="button" role="radio" aria-checked={desc === v} onClick={() => flip(v)} className={cn("dk-press min-h-8 rounded-lg px-3 text-xs font-semibold transition-colors", desc === v ? "bg-[var(--d-surface)] text-accent shadow-card" : "text-faint hover:text-sub")}>{l}</button>)}</div>
      </div>
      <ol key={String(desc)} className="relative flex flex-col gap-3 pl-6 before:absolute before:top-3 before:bottom-3 before:left-[9px] before:w-px before:bg-line">{list.map((s, k) => (
        <li key={s.id} data-scene={s.id} className="relative list-none animate-[dk-rise_420ms_var(--ease-out)_both]" style={{ animationDelay: `${200 + Math.min(k, 8) * 70}ms` }}>
          <i className="absolute top-5 -left-[21px] size-3 rounded-full bg-[var(--d-surface)] ring-2 ring-line" aria-hidden="true" />
          <Card className={cn("dk-spot rounded-[20px] p-4", d.focus === s.id && "ring-2 ring-accent/50")}>
            <div className="flex flex-wrap items-center gap-2">
              {s.at != null ? <span className="text-sm font-semibold">{s.at + 1}번째 응답</span> : null}<Where5 s={s} />{s.wiki ? <Badge tone="neutral">위키에서 가져옴</Badge> : null}<Recs s={s} />
            </div>
            <div className="mt-2 grid gap-3 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-end">
              <div className="min-w-0"><p className="text-[15px] font-bold leading-snug">{s.sum}</p>
                {s.facts.length ? <ul className="mt-1.5 flex flex-col gap-1">{s.facts.slice(0, 3).map((f) => <li key={f} className="flex list-none items-start gap-2 text-[13px] leading-relaxed text-sub"><i className="mt-[7px] size-1 shrink-0 rounded-full bg-faint" />{f}</li>)}</ul> : null}</div>
              <div className="flex flex-wrap items-center gap-1.5">{s.who.length ? <><span className="flex -space-x-1.5">{s.who.slice(0, 6).map((n) => <Who5 key={n} M={M} name={n} go={d.goPerson ? () => d.goPerson(n) : null} size="size-7 text-xs ring-2 !ring-[var(--d-surface)]" />)}</span><span className="text-xs text-faint">{s.who.join(", ")}</span></> : null}<DateBtn s={s} /></div>
            </div>
          </Card>
        </li>))}</ol>
    </> : null}
  </div>);
}

// ── 시간선
function TimeArea5({ d, edit, setEdit, sample }) {
  const now = d.list.at(-1), canEdit = d.list.some((x) => x.editWhen);
  return <>
    <AreaCover5 icon={Clock} title="시간선" badges={[d.list.length ? `날짜 있는 장면 ${d.list.length}개` : null]} sample={sample} bard={d.bard} edit={edit} setEdit={canEdit ? setEdit : null} text="본문에 적힌(또는 분명히 알 수 있는) 이야기 속 시각만 기록해요. 지금 시각은 다음 응답에 넣는 기억에 함께 들어가요.">
      {now ? <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-raised/55 px-4 py-3 ring-1 ring-inset ring-line">
        <span className="dk-ping shrink-0" aria-hidden="true" /><small className="text-xs font-semibold text-faint">지금 이야기 속 시각</small>
        <b className="text-lg tracking-[-0.02em]">{now.when}</b><span className="text-sm text-faint">{[now.at != null ? `${now.at + 1}번째 응답` : "", now.place].filter(Boolean).join(" · ")}</span>
      </div> : null}
    </AreaCover5>
    <EditBar5 edit={edit} setEdit={setEdit} />
    {d.list.length ? <>
      <div className="mt-2 flex items-end gap-3 px-1"><div><h3 className="text-lg font-extrabold tracking-[-0.03em]">흘러온 시간</h3><p className="text-xs text-faint">처음부터 지금까지 · 날짜가 없는 장면은 빠져요</p></div></div>
      <ol className="relative flex flex-col gap-3">{d.list.map((x, k) => { const last = k === d.list.length - 1; const [a, ...rest] = String(x.when).split(" ");
        return <li key={x.id ?? k} className="grid list-none grid-cols-[76px_20px_minmax(0,1fr)] items-start gap-2 animate-[dk-rise_420ms_var(--ease-out)_both] @xl:grid-cols-[120px_24px_minmax(0,1fr)]" style={{ animationDelay: `${160 + Math.min(k, 8) * 70}ms` }}>
          <div className="pt-3 text-right"><b className={cn("block text-[15px] leading-tight break-keep @xl:text-lg", last && "text-accent")}>{a}</b><small className="text-xs text-faint">{rest.join(" ")}</small></div>
          <div className="relative flex h-full justify-center"><i className={cn("absolute w-px bg-line", k === 0 ? "top-5" : "top-0", last ? "h-5" : "bottom-[-12px]")} /><i className={cn("relative mt-4 size-3 rounded-full ring-2", last ? "bg-accent ring-accent/30" : "bg-[var(--d-surface)] ring-line")} /></div>
          <Card className={cn("dk-spot rounded-[20px] p-4", last && "ring-1 ring-accent/30")}>
            <div className="flex flex-wrap items-center gap-2">{last ? <Badge tone="accent">지금</Badge> : null}<span className="text-xs text-faint">{[x.at != null ? `${x.at + 1}번째 응답` : "", x.place].filter(Boolean).join(" · ")}</span></div>
            <p className="mt-1.5 text-[15px] font-bold leading-snug">{x.sum}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{x.goScene ? <Pill5b onClick={x.goScene}><Compass />상황 보기</Pill5b> : null}{x.editWhen ? <EdOnly><Pill5b onClick={x.editWhen}><CalendarHeart />날짜 고치기</Pill5b></EdOnly> : null}</div>
          </Card>
        </li>; })}</ol>
    </> : <Empty5 icon={<Clock />} text="이야기 속 날짜·시간이 적힌 상황이 아직 없어요." />}
  </>;
}

// ── 뒤에서: 유저가 없는 자리에서 인물들이 한 일·계획·속마음
const BKIND5 = { secret: ["비밀", "유저가 모를 일"], plan: ["계획", "유저가 모를 일"], inner: ["속마음", "드러내지 않은 마음"], daily: ["일상", "혼자 있을 때 하는 일"], rumor: ["소문", "다른 데서 들은 말"] };
function BehindRow5({ M, b, k }) {
  const [peek, setPeek] = useState(false);
  const blur = b.hidden && !peek;
  return <li className="flex list-none flex-col gap-2 rounded-2xl bg-raised/45 p-3.5 ring-1 ring-inset ring-line animate-[dk-rise_380ms_var(--ease-out)_both] @xl:flex-row @xl:items-center @xl:gap-3" style={{ animationDelay: `${180 + Math.min(k, 10) * 60}ms` }}>
    <div className="flex shrink-0 items-center gap-2 @xl:w-44"><Who5 M={M} name={b.name} size="size-8 text-sm" /><span className="flex flex-col leading-tight"><b className="text-sm">{b.name}</b><small className="text-[11px] text-faint">{BKIND5[b.type]?.[0] ?? b.type}</small></span></div>
    <div className="min-w-0 flex-1">
      <p className={cn("text-[15px] leading-relaxed transition-[filter] duration-300", blur && "blur-[5px] select-none")}>{b.what}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
        {b.at != null ? <span>{b.at + 1}번째 응답</span> : null}
        {b.hidden ? <span className="flex items-center gap-1 rounded-full bg-[var(--d-surface)] px-2 py-0.5 ring-1 ring-inset ring-line"><Eye className="size-3" />유저가 모름</span> : null}
        {b.revealed != null ? <span className="rounded-full bg-[var(--d-surface)] px-2 py-0.5 ring-1 ring-inset ring-line">{b.revealed + 1}번째 응답에 드러남</span> : null}
        {b.hint ? <span className="rounded-full bg-accent-soft px-2 py-0.5 font-semibold text-accent">복선으로 쓰는 중</span> : null}
      </div>
    </div>
    <div className="flex flex-wrap gap-1.5">
      {b.hidden ? <Pill5b onClick={() => setPeek(!peek)}><Eye />{peek ? "가리기" : "엿보기"}</Pill5b> : null}
      <EdOnly>{b.toggleHint ? <Pill5b onClick={b.toggleHint} title="요청에 넣어 은근히 복선으로 써요"><Sparkles />{b.hint ? "복선 ✓" : "복선으로"}</Pill5b> : null}{b.hidden && b.reveal ? <Pill5b onClick={b.reveal}>들켰어요</Pill5b> : null}{b.del ? <Pill5b danger onClick={b.del}><Trash2 />지우기</Pill5b> : null}</EdOnly>
    </div>
  </li>;
}
function BehindArea5({ M, d, edit, setEdit, sample }) {
  const [who, setWho] = useState("");
  const names = [...new Set(d.list.map((b) => b.name))];
  const list = who ? d.list.filter((b) => b.name === who) : d.list;
  const hidden = d.list.filter((b) => b.hidden).length, canEdit = d.list.some((b) => b.del);
  return <>
    <AreaCover5 icon={Eye} title="뒤에서" badges={[d.list.length ? `${d.list.length}개` : null]} sample={sample} edit={edit} setEdit={canEdit ? setEdit : null} text="유저가 없는 자리에서 인물들이 한 일·계획·속마음이에요. 기록할 때 같이 써요. 비밀·계획은 유저가 모를 일이라 흐리게 보여요." />
    {d.list.length ? <Stats5 label="뒷이야기 숫자" items={[["유저가 모르는 일", hidden, Eye, "비밀·계획 · 흐리게 보여요", hidden > 0], ["복선으로 쓰는 중", d.list.filter((b) => b.hint).length, Sparkles, "요청에 넣어 은근히 비춰요"], ["드러난 일", d.list.filter((b) => b.revealed != null).length, Flag, "유저가 알게 된 것"]]} /> : null}
    <EditBar5 edit={edit} setEdit={setEdit} />
    {d.list.length ? <Sec5 id="behind" i={2} title="뒷이야기" icon={Eye}><Sub5>최근 것부터 · 흐린 글은 「엿보기」로 잠깐 볼 수 있어요</Sub5>
      {names.length > 1 ? <div role="radiogroup" aria-label="인물" className="mb-3 flex flex-wrap gap-1.5">{[["", "전체"], ...names.map((n) => [n, n])].map(([v, l]) => <button key={l} type="button" role="radio" aria-checked={who === v} onClick={() => setWho(v)} className={cn("dk-press flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors", who === v ? "bg-accent text-accent-ink shadow-card" : "bg-raised text-sub hover:text-text")}>{v ? <Who5 M={M} name={v} size="size-5 text-[11px]" /> : null}{l}<span className="tabular-nums opacity-70">{v ? d.list.filter((b) => b.name === v).length : d.list.length}</span></button>)}</div> : null}
      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px] text-faint"><span className="rounded-full bg-raised px-2 py-0.5">갈래</span>{Object.values(BKIND5).map(([l, x], k) => <span key={l}>{k ? "· " : ""}<b className="font-semibold text-sub">{l}</b> {x}</span>)}</div>
      <ul key={who} className="flex flex-col gap-2">{list.map((b, k) => <BehindRow5 key={b.id ?? k} M={M} b={b} k={k} />)}</ul>
    </Sec5> : <Empty5 icon={<Eye />} text={d.off ? "‘이야기 뒤에서’가 꺼져 있어요. 장기 기억 › 설정 › 이야기 장치 › 목표·전개에서 켜요." : "아직 뒷이야기가 없어요. 이야기가 이어지면 가끔 쌓여요."} />}
  </>;
}

// ── 열린 항목: 아직 풀리지 않은 약속·복선·의문
const OKIND5 = [["promise", "약속", HeartHandshake, "인물이 하기로 한 일"], ["foreshadow", "복선", Sparkles, "나중에 이어질 낌새"], ["question", "의문", CircleHelp, "아직 답이 안 나온 물음"]];
const HOW5 = { kept: ["지킴", "bg-ok/12 text-ok"], broken: ["어김", "bg-bad/10 text-bad"], partial: ["일부만", "bg-raised text-sub"], cancelled: ["취소", "bg-raised text-faint"], resolved: ["해결", "bg-raised text-sub"] };
function OpenArea5({ M, d, edit, setEdit, sample }) {
  const [done, setDone] = useState(!!d.doneOpen);
  const open = d.list.filter((x) => !x.closed), closed = d.list.filter((x) => x.closed);
  const canEdit = !!d.add || d.list.some((x) => x.toggle);
  const Meta = ({ x }) => <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-faint">{x.at != null ? <span>{x.at + 1}번째 응답</span> : null}{x.who?.length ? <>{x.at != null ? <span>·</span> : null}<span className="flex -space-x-1">{x.who.slice(0, 5).map((n) => <Who5 key={n} M={M} name={n} size="size-4 text-[11px] ring-1 !ring-[var(--d-surface)]" />)}</span><span>{x.who.join(", ")}</span></> : null}</div>;
  return <>
    <AreaCover5 icon={CircleHelp} title="안 풀린 이야기" badges={[`열림 ${open.length} · 해결 ${closed.length}`]} sample={sample} bard={d.bard} edit={edit} setEdit={canEdit ? setEdit : null} text="아직 풀리지 않은 약속·복선·의문이에요. 다음 응답에 넣는 기억에 함께 들어가고, 이야기에서 해결되면 자동으로 닫혀요. 꼭 처리할 일은 아니에요. 이미 끝난 일이 남아 있으면 ‘해결’을 눌러 주세요." />
    <EditBar5 edit={edit} setEdit={setEdit} />
    {open.length ? <div className="grid items-start gap-4 @3xl:grid-cols-3">{OKIND5.map(([k, l, I, x0], ci) => { const xs = open.filter((x) => (x.kind in { promise: 1, foreshadow: 1 } ? x.kind : "question") === k).reverse();
      return <Sec5 key={k} id={`o-${k}`} i={ci + 1} title={l} icon={I} right={ci === 0 ? <Add5 run={d.add}>항목 추가</Add5> : null}><Sub5>{x0} · {xs.length}개</Sub5>
        {xs.length ? <ul className="flex flex-col gap-2">{xs.map((x, j) => <Row5 key={x.id ?? j} i={ci * 2 + j}><p className="text-[15px] font-semibold leading-snug">{x.text}</p><Meta x={x} />{x.toggle ? <div className="mt-2.5 flex flex-wrap gap-1.5"><Pill5b onClick={x.toggle}><Check />해결</Pill5b>{edit && x.del ? <Pill5b danger onClick={x.del}><Trash2 />지우기</Pill5b> : null}</div> : null}</Row5>)}</ul>
          : <p className="rounded-2xl border border-dashed border-line px-3 py-4 text-center text-sm text-faint">열린 {l}이 없어요.</p>}
      </Sec5>; })}</div> : <Empty5 icon={<CircleHelp />} text="안 풀린 이야기가 없어요.">{d.add ? <Pill5b onClick={d.add}><Plus />항목 추가</Pill5b> : null}</Empty5>}
    {closed.length ? <Card className="overflow-hidden rounded-[24px] p-0">
      <button type="button" aria-expanded={done} onClick={() => { setDone(!done); d.setDoneOpen?.(!done); }} className="dk-press flex min-h-14 w-full items-center gap-3 px-4 text-left @xl:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-raised text-sub ring-1 ring-inset ring-line [&_svg]:size-4"><Check /></span>
        <b className="min-w-0 flex-1 text-[15px]">해결된 항목 {closed.length}개</b><span className="text-xs text-faint @max-md:hidden">지킴·어김·일부만·취소·해결</span><ChevronDown className={cn("size-4 text-faint transition-transform duration-300", done && "rotate-180")} /></button>
      {done ? <ul className="flex flex-col gap-2 border-t border-line p-4 animate-[dk-rise_240ms_var(--ease-out)] @xl:p-5">{[...closed].reverse().map((x, j) => { const how = HOW5[x.how] ?? HOW5.resolved;
        return <Row5 key={x.id ?? j} i={j}><div className="flex flex-wrap items-start gap-2"><span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold", how[1])}>{how[0]}</span><span className="shrink-0 rounded-full bg-[var(--d-surface)] px-2 py-0.5 text-[11px] text-faint ring-1 ring-inset ring-line">{(OKIND5.find((o) => o[0] === x.kind) ?? OKIND5[2])[1]}</span><p className="min-w-0 flex-1 basis-40 text-[15px] leading-snug">{x.text}</p></div>
          <Meta x={x} />{x.closedAt != null || x.why ? <p className="mt-1 text-xs text-sub">{x.closedAt != null ? `${x.closedAt + 1}번째 응답에 닫힘` : "닫힘"}{x.why ? ` — ${x.why}` : ""}</p> : null}<Acts5 items={[["다시 열기", Repeat, x.toggle], ["지우기", Trash2, x.del, true]]} /></Row5>; })}</ul> : null}
    </Card> : null}
  </>;
}

// 위키 맨 아래 '이 봇의 세부 설정'(원래 화면 공통 접기, 고급 표시일 때). 진짜 화면은 애드온이 만든 원래 칸(DOM)을 그대로 쓴다:
//   새 화면은 Shadow DOM 안이라 옛 칸 CSS가 안 닿으므로, 애드온이 host의 자식으로 slot="dk-botset"을 달아 붙이고 여기서 <slot>으로 비춘다.
function BotFold5({ slot, sample }) {
  const [open, setOpen] = useState(false);
  if (!slot && !sample) return null;
  return <Card className="overflow-hidden rounded-[24px] p-0">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="dk-press flex min-h-14 w-full items-center gap-3 px-4 text-left @xl:px-5">
      <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-raised text-sub ring-1 ring-inset ring-line [&_svg]:size-4"><Settings2 /></span>
      <b className="min-w-0 flex-1 text-[15px]">이 봇의 세부 설정</b><ChevronDown className={cn("size-4 text-faint transition-transform duration-300", open && "rotate-180")} /></button>
    {open ? <div className="flex flex-col gap-3 border-t border-line px-4 py-4 animate-[dk-rise_240ms_var(--ease-out)] @xl:px-5">
      {slot ? <slot name="dk-botset" /> : <>
        <div><small className="text-xs font-semibold text-faint">이 봇에서 기록하지 않을 이름</small><input className="mt-1.5 min-h-10 w-full rounded-xl bg-raised/60 px-3 text-sm outline-none ring-1 ring-inset ring-line placeholder:text-faint focus:ring-accent/60" placeholder="제외할 이름 추가 후 Enter" aria-label="제외 이름" /></div>
        <div><small className="text-xs font-semibold text-faint">초기화</small><div className="mt-1.5 flex flex-wrap gap-1.5"><Pill5b danger>이 채팅 기억 지우기</Pill5b><Pill5b danger>이 봇 기억 지우기</Pill5b><Pill5b danger>전체 기억 지우기</Pill5b></div></div>
        <div><small className="text-xs font-semibold text-faint">상태</small><p className="mt-1 text-sm text-sub">연결: 정상 · 처리 12회 · 마지막 성공 방금</p></div></>}
    </div> : null}
  </Card>;
}

// 구역 하나 그리기(미리보기·진짜 화면 공통). D = { world, scenes, timeline, behind, open }
export const areaCounts5 = (D) => ({ world: worldCount5(D.world), scene: D.scenes.list.length, timeline: D.timeline.list.length, behind: D.behind.list.length, open: D.open.list.filter((x) => !x.closed).length });
function AreaBody5({ area, M, D, edit, setEdit, sample }) {
  const p = { M, edit, setEdit, sample };
  return area === "world" ? <WorldArea5 {...p} d={D.world} sec0={D.world.sec} /> : area === "scene" ? <SceneArea5 {...p} d={D.scenes} /> : area === "timeline" ? <TimeArea5 {...p} d={D.timeline} /> : area === "behind" ? <BehindArea5 {...p} d={D.behind} /> : area === "open" ? <OpenArea5 {...p} d={D.open} /> : null;
}

// 미리보기 예시(모델 모양 그대로, 동작 없음)
const SAMPLE5 = {
  world: { on: false, canEdit: true, docs: {
      place: [{ key: "교실", name: "아비도스 고등학교 교실", desc: "대책위원회가 모이는 낡은 교실", first: 1, n: 9, links: { items: [{ kind: "faction", label: "세력", name: "대책위원회" }, { kind: "person", label: "인물", name: "시로코" }], lines: [] } }, { key: "순찰로", name: "순찰로", desc: "학교 둘레 모래 덮인 길", first: 4, n: 3, links: { items: [], lines: [] } }],
      item: [{ key: "자전거", name: "시로코의 자전거", desc: "매일 타는 로드바이크", owner: "시로코", first: 2, n: 4, links: { items: [{ kind: "place", label: "장소", name: "순찰로" }], lines: [] } }],
      faction: [{ key: "대책위", name: "대책위원회", desc: "학교 빚을 갚으려 모인 학생들", members: ["시로코", "호시노"], first: 0, n: 12, links: { items: [{ kind: "place", label: "장소", name: "아비도스 고등학교 교실" }], lines: ["🎯 시로코: 학교 빚 갚기"] } }] },
    goals: [{ name: "시로코", list: [{ goal: "선생님에게 인정받기", prog: 60, status: "active" }, { goal: "학교 빚 갚기", prog: 25, status: "active" }] }, { name: "호시노", list: [{ goal: "후배들 지키기", prog: 40, status: "active" }, { goal: "낮잠 시간 늘리기", prog: 100, status: "done" }] }],
    rumors: { list: [{ from: "호시노", to: "시로코", info: "선생님이 다음 주에 시내에 간대", at: 5 }, { from: "시로코", to: "나", info: "학교 뒤 오아시스가 말랐다", at: 6 }] },
    cal: { bday: { list: [{ md: "5/16", name: "시로코", note: "생일" }, { md: "1/2", name: "호시노", note: "생일" }] }, couple: { list: [] }, plans: { list: [{ md: "12/24", name: "함께 순찰 돌기" }] }, days: { list: [{ md: "4/1", name: "대책위원회 창설일", note: "처음 모인 날" }] } },
    climate: { zone: "건조", hemi: "북반구", region: "아비도스 사막", months: 12, mdays: 30 }, weather: "모래바람",
    ripple: [{ where: "아비도스 거리", what: "상점 셔터가 반쯤 내려감", stage: 1, who: "모두", days: 7, at: 3 }],
    routine: [{ name: "시로코", list: [{ part: "morning", what: "자전거로 등교", at: 2 }, { part: "night", what: "달리기", at: 4 }] }, { name: "호시노", list: [{ part: "afternoon", what: "교실에서 낮잠", at: 1 }] }] },
  scenes: { list: [
    { id: "s1", at: 0, place: "대책위원회 교실", when: "", sum: "선생님이 처음 학교에 왔다", facts: ["대책위원회가 선생님을 맞았다", "학교 빚 이야기가 나왔다"], who: ["시로코", "호시노", "나"], recs: 4, top: "A" },
    { id: "s2", at: 3, place: "아비도스 거리", when: "4월 2일 저녁", sum: "문 닫은 상점가를 함께 걸었다", facts: ["상점 셔터가 반쯤 내려가 있었다", "시로코가 단골 가게가 문을 닫았다고 말했다"], who: ["시로코", "나"], recs: 2, top: "C", wiki: true },
    { id: "s3", at: 6, place: "아비도스 고등학교 교실", when: "4월 3일 아침", sum: "교실에서 순찰 준비", facts: ["시로코가 자전거 바퀴에 바람을 넣었다", "호시노는 책상에 엎드려 있다", "오늘은 학교 둘레를 돌기로 했다"], who: ["시로코", "나", "호시노"], recs: 3, top: "B", now: [["시로코", "순찰 나갈 생각에 들떠 있음"], ["호시노", "졸려서 눈을 반쯤 감음"]] }] },
  timeline: { list: [{ id: "t1", when: "4월 1일 오후", at: 1, place: "대책위원회 교실", sum: "학교 빚 이야기를 처음 들었다" }, { id: "t2", when: "4월 2일 저녁", at: 3, place: "아비도스 거리", sum: "문 닫은 상점가를 함께 걸었다" }, { id: "t3", when: "4월 3일 아침", at: 6, place: "아비도스 고등학교 교실", sum: "교실에서 순찰 준비" }] },
  behind: { list: [
    { id: 1, type: "plan", name: "시로코", what: "선생님 몰래 은행을 털 계획을 세웠다", hidden: true, at: 6 },
    { id: 2, type: "secret", name: "호시노", what: "밤마다 혼자 학교 빚 장부를 다시 계산한다", hidden: true, at: 5 },
    { id: 3, type: "inner", name: "시로코", what: "선생님이 칭찬해 주길 은근히 바란다", at: 4 },
    { id: 4, type: "daily", name: "호시노", what: "후배들이 없을 때 교실 화분에 물을 준다", at: 3, revealed: 5 },
    { id: 5, type: "rumor", name: "시로코", what: "시내에 새 편의점이 생겼다는 말을 들었다", at: 2, hint: true }] },
  open: { list: [
    { id: 1, kind: "promise", text: "주말에 함께 순찰 돌기로 했다", at: 6, who: ["시로코", "나"] },
    { id: 2, kind: "foreshadow", text: "호시노가 밤에 어딘가 다녀오는 것 같다", at: 5, who: ["호시노"] },
    { id: 3, kind: "question", text: "학교 빚은 누구에게 진 것일까", at: 1, who: [] },
    { id: 4, kind: "promise", text: "자전거 수리 도와주기", at: 2, who: ["시로코", "나"], closed: true, how: "kept", closedAt: 4 },
    { id: 5, kind: "promise", text: "늦지 않고 오기", at: 3, who: ["호시노"], closed: true, how: "broken", closedAt: 5, why: "늦잠을 잤다" }] },
};
// 미리보기용 가짜 동작: 편집을 켜면 단추가 보이게(눌러도 아무 일 없음)
const noop5 = () => {};
const fakeActs5 = (D) => {
  const w = D.world; w.addDoc = noop5; w.editClimate = noop5; w.editWeather = noop5; w.rumors.add = noop5;
  for (const k of ["place", "item", "faction"]) for (const x of w.docs[k]) Object.assign(x, { rename: noop5, redesc: noop5, del: noop5 });
  for (const g of w.goals) { g.add = noop5; g.open = noop5; for (const x of g.list) Object.assign(x, { edit: noop5, del: noop5 }); }
  for (const x of w.rumors.list) Object.assign(x, { edit: noop5, del: noop5 });
  for (const b of Object.values(w.cal)) { b.add = noop5; for (const x of b.list) Object.assign(x, { edit: noop5, del: noop5 }); }
  for (const r of w.ripple) r.del = noop5;
  for (const p of w.routine) for (const x of p.list) x.del = noop5;
  for (const s of D.scenes.list) Object.assign(s, { editWhen: noop5, newChat: noop5, newBot: noop5 });
  for (const t of D.timeline.list) Object.assign(t, { goScene: noop5, editWhen: noop5 });
  for (const b of D.behind.list) Object.assign(b, { toggleHint: noop5, reveal: noop5, del: noop5 });
  D.open.add = noop5; for (const x of D.open.list) Object.assign(x, { toggle: noop5, del: noop5 });
  return D;
};
fakeActs5(SAMPLE5);

// ── 진짜 위키 화면(ctx.ui2.memoryWiki): 애드온이 만든 모델로 그린다. 인물 구역은 아직 원래 위키(애드온 DOM)로 넘긴다.

// ── 12-21 인물 구역(실제 값): 인물 고르기 줄 · 프로필 표지 · 탭 줄은 새 화면, 탭 안 칸은 원래 인물 위키 그대로(slot, 모든 고치기·추가 동작 유지).
//   값·동작은 장기기억 애드온(wikiview.js·personv2.js)이 W.pw(고르기)·W.ph(고른 인물)로 넘긴다.
const PTAB5 = { base: Compass, mind: MessageCircle, rel: Link2, goal: Target, mem: BookOpen, nsfw: Flame };
function PeoplePick5({ P, people = [] }) {
  const [q, setQ] = useState(P.q ?? ""), [find, setFind] = useState(!!P.q), [tools, setTools] = useState(false), [stat, setStat] = useState(false);
  const go = () => P.search(q.trim());
  return (
    <section aria-label="인물 고르기" className="flex flex-col gap-3 rounded-[24px] bg-raised/45 p-3 ring-1 ring-inset ring-line animate-[dk-rise_400ms_var(--ease-out)_both] @xl:p-4" style={{ animationDelay: "60ms" }}>
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-sm">인물 <span className="font-medium text-faint tabular-nums">{P.n}</span></b>
        {P.sorts?.length ? <select aria-label="인물 순서" value={P.sort} onChange={(e) => P.setSort(e.target.value)} className="min-h-8 rounded-full bg-[var(--d-surface)] px-2.5 text-xs text-sub ring-1 ring-inset ring-line">{P.sorts.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select> : null}
        {P.status ? <button type="button" aria-expanded={stat} onClick={() => setStat(!stat)} className="dk-press ml-auto flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-sub hover:text-text">
          <i className={cn("size-1.5 rounded-full", P.status.warn ? "bg-warn" : "bg-accent")} />{P.status.warn ? "자동 정리 멈춤" : "빈칸 있음"}{P.status.fillN ? ` · 빈칸 ${P.status.fillN}명` : ""}<b className="text-accent">{stat ? "접기" : "자세히"}</b></button> : null}
      </div>
      {stat && P.status ? <div className="flex flex-col gap-2 rounded-2xl bg-[var(--d-surface)] p-3 text-sm shadow-card ring-1 ring-inset ring-line animate-[dk-rise_240ms_var(--ease-out)]">
        <p className="flex items-start gap-1.5 leading-relaxed text-sub"><CircleAlert className={cn("mt-0.5 size-4 shrink-0", P.status.warn ? "text-warn" : "text-accent")} />{P.status.text}</p>
        {P.status.acts?.length ? <div className="flex flex-wrap gap-1.5">{P.status.acts.map((a, i) => <Pill5b key={i} primary={a.primary} title={a.title} onClick={a.run}>{a.label}</Pill5b>)}</div> : null}</div> : null}
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pt-1 pb-0.5 [scrollbar-width:none]">
        {P.rows.map((x) => (
          <button key={x.id} type="button" onClick={x.pick} aria-current={x.sel ? "true" : undefined} title={x.doc ? "인물정보 등록됨" : "이야기 기록만"} className="dk-press group relative flex w-16 shrink-0 flex-col items-center gap-1.5">
            <span className={cn("rounded-full p-[3px] transition-[box-shadow] duration-300", x.sel ? "shadow-[0_0_0_2.5px_var(--d-accent)]" : "shadow-[0_0_0_1px_var(--d-line)]")}><Face name={x.name} hue={hueOf({ people }, x.name)} cls="size-12 rounded-full text-lg" /></span>
            {x.me ? <span className="absolute top-0 right-1 rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-ink">나</span> : x.lover ? <span className="absolute top-0 right-1 grid size-5 place-items-center rounded-full bg-[var(--d-surface)] text-accent shadow-card"><Heart className="size-3 fill-current" /></span> : null}
            <span className={cn("max-w-full truncate text-xs", x.sel ? "font-bold text-text" : "text-sub")}>{x.name}</span>
            {x.g ? <i aria-label={x.g === "f" ? "여" : "남"} className={cn("-mt-1 h-0.5 w-4 rounded-full", x.g === "f" ? "bg-[#ec6fa0]" : "bg-[#5b8cff]")} /> : null}</button>))}
        <button type="button" onClick={P.add} className="dk-press flex w-16 shrink-0 flex-col items-center gap-1.5 text-sub hover:text-accent"><span className="grid size-[54px] place-items-center rounded-full border-2 border-dashed border-line"><Plus className="size-5" /></span><span className="text-xs">추가</span></button>
        <button type="button" aria-pressed={find} onClick={() => setFind(!find)} className="dk-press flex w-16 shrink-0 flex-col items-center gap-1.5 text-sub hover:text-accent"><span className={cn("grid size-[54px] place-items-center rounded-full ring-1 ring-inset", find ? "bg-accent-soft text-accent ring-accent/30" : "bg-[var(--d-surface)] ring-line")}><Search className="size-5" /></span><span className="text-xs">찾기</span></button>
        <button type="button" aria-expanded={tools} onClick={() => setTools(!tools)} className="dk-press flex w-16 shrink-0 flex-col items-center gap-1.5 text-sub hover:text-accent"><span className={cn("grid size-[54px] place-items-center rounded-full ring-1 ring-inset", tools ? "bg-accent-soft text-accent ring-accent/30" : "bg-[var(--d-surface)] ring-line")}><Wrench className="size-5" /></span><span className="text-xs">도구</span></button>
      </div>
      {find ? <form onSubmit={(e) => { e.preventDefault(); go(); }} className="flex items-center gap-2 animate-[dk-rise_220ms_var(--ease-out)]">
        <label className="flex min-h-10 flex-1 items-center gap-2 rounded-full bg-[var(--d-surface)] px-3.5 ring-1 ring-inset ring-line"><Search className="size-4 text-faint" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} onBlur={go} placeholder="이름·별칭·태그·본문" aria-label="인물 검색" className="min-w-0 flex-1 bg-transparent text-sm outline-none" /></label>
        {P.q ? <Pill5b onClick={() => { setQ(""); P.search(""); }}><X />지우기</Pill5b> : null}</form> : null}
      {tools ? <div className="grid gap-1.5 rounded-2xl bg-[var(--d-surface)] p-1.5 shadow-card ring-1 ring-inset ring-line animate-[dk-rise_240ms_var(--ease-out)] @xl:grid-cols-2">{P.tools.map((t, i) => (
        <button key={i} type="button" onClick={() => { setTools(false); t.run(); }} className="dk-press flex min-h-10 items-center gap-2 rounded-xl px-3 text-left text-sm text-sub hover:bg-raised hover:text-text"><ChevronRight className="size-4 text-faint" />{t.label}</button>))}</div> : null}
    </section>);
}
function PersonCover5({ H }) {
  const [img, setImg] = useState(null), [more, setMore] = useState(false), [extra, setExtra] = useState([]);
  useEffect(() => { let on = true; setImg(null); H.portrait?.().then((u) => on && u && setImg(u)).catch(() => {}); return () => { on = false; }; }, [H.key, H.srcLabel]);
  useEffect(() => { let on = true; setExtra([]); H.gauges?.().then((g) => on && setExtra(g ?? [])).catch(() => {}); return () => { on = false; }; }, [H.key]);
  const kpi = [...(H.kpi ?? []), ...extra].slice(0, 4), top = kpi[0];
  const imp = H.acts.find((a) => /중요 인물/.test(a.label)), merge = H.acts.find((a) => a.id === "rb-wk-merge"), rest = H.acts.filter((a) => a !== imp && a !== merge);
  const tint = H.color ? H.color.light : `hsl(${H.hue} 70% 68%)`;
  const chips = [...H.lovers.map((n) => [Heart, `애인 · ${n}`, true]), H.call ? [Quote, `“${H.call}”`] : null, H.tone ? [MessageCircle, H.tone] : null, H.gender ? [UserRound, H.gender] : null,
    ...H.attrs.map((a) => [Sparkle, a]), [Users, `관계 ${H.rel}명`], [BookOpen, `기억 ${H.recs}`], H.diary ? [Notebook, `일기 ${H.diary}`] : null, H.gap ? [History, `응답 ${H.gap}개 만에 다시 나옴`] : null].filter(Boolean);
  const Por = H.pickPortrait ? "button" : "span";
  return (
    <Card key={H.key} data-tour="wk-cover" className="relative isolate overflow-hidden rounded-[24px] p-0 animate-[dk-rise_460ms_var(--ease-out)_both]" style={{ animationDelay: "100ms" }}>
      <div className="dk-glint relative h-24 @xl:h-28" style={{ background: `linear-gradient(115deg, color-mix(in srgb, ${tint} 42%, var(--d-surface)), color-mix(in srgb, var(--d-accent) 14%, var(--d-surface)) 70%, var(--d-surface))` }}>
        <span aria-hidden="true" className="absolute inset-0 opacity-40" style={{ background: "radial-gradient(60% 120% at 85% 0%, rgba(255,255,255,.55), transparent 60%)" }} /></div>
      <div className="relative flex flex-col gap-4 px-4 pb-4 @xl:px-6 @xl:pb-5">
        <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-end">
          <div className="flex min-w-0 flex-1 items-end gap-4">
            <Por {...(H.pickPortrait ? { type: "button", onClick: H.pickPortrait, title: "눌러서 봇 이미지 중에서 고르기", "aria-label": `${H.name} 초상 바꾸기` } : {})} className={cn("group/por relative -mt-10 size-20 shrink-0 overflow-hidden rounded-[22px] shadow-card ring-4 ring-[var(--d-surface)] @xl:-mt-12 @xl:size-24", H.pickPortrait && "dk-press")}>
              {img ? <img src={img} alt={`${H.name} 초상`} className="size-full object-cover object-top" /> : <Face name={H.name} hue={H.hue} cls="size-full rounded-none text-3xl" />}
              {H.pickPortrait ? <span className="absolute inset-x-0 bottom-0 bg-black/45 py-0.5 text-center text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover/por:opacity-100">이미지 바꾸기</span> : null}</Por>
            <div className="min-w-0 flex-1 pt-3">
              {H.kicker ? <p className="truncate text-xs text-faint">{H.kicker}</p> : null}
              <h2 className="truncate text-[26px] leading-tight font-extrabold tracking-[-0.04em]">{H.name}{H.aliases.length ? <small className="ml-2 text-sm font-medium tracking-normal text-faint">{H.aliases.join(" · ")}</small> : null}</h2>
              {H.srcLabel ? <p className="text-[11px] text-faint">{H.srcLabel}</p> : null}</div>
          </div>
          {top ? <div className="flex items-center gap-3 rounded-2xl bg-raised/60 p-2.5 pr-4 ring-1 ring-inset ring-line @3xl:mt-3 @3xl:w-64">
            <Ring5 v={top.value} min={top.min} max={top.max} size={72} />
            <div className="min-w-0 flex-1"><p className="truncate text-xs text-faint">{top.label}{top.targets?.length ? ` · ${top.targets.join(", ")}` : ""}</p><b className="block truncate text-lg leading-tight">{top.stage || `${top.value}/${top.max}`}</b></div>
          </div> : null}
        </div>
        <p className="text-[15px] leading-relaxed text-sub">{H.bio}</p>
        <div className="flex flex-wrap gap-1.5">{chips.map(([Ic, t, on], k) => <span key={k} className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium animate-[dk-pop-in_340ms_var(--ease-pop)_both] [&_svg]:size-3.5", on ? "bg-accent-soft text-accent" : "bg-raised")} style={{ animationDelay: `${300 + k * 40}ms` }}><Ic className={on ? "fill-current" : "text-faint"} />{t}</span>)}</div>
        {kpi.length > 1 ? <div className="grid gap-2 @xl:grid-cols-3">{kpi.slice(1).map((x, k) => { const w = Math.max(0, Math.min(100, ((x.value - x.min) / Math.max(1, x.max - x.min)) * 100));
          return <div key={k} className="rounded-2xl bg-raised/50 px-3 py-2.5 ring-1 ring-inset ring-line"><div className="flex items-baseline justify-between gap-2"><small className="truncate text-xs text-faint">{x.label}{x.targets?.length ? ` · ${x.targets.join(", ")}` : ""}</small><b className="text-sm tabular-nums">{x.value}<small className="text-[11px] text-faint">/{x.max}</small></b></div>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--d-line)]"><i className="block h-full rounded-full bg-accent animate-[dk-grow_900ms_var(--ease-out)_both]" style={{ width: `${w}%`, animationDelay: `${400 + k * 80}ms` }} /></span>{x.stage ? <small className="mt-1 block text-[11px] text-sub">{x.stage}</small> : null}</div>; })}</div> : null}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-line px-3 py-2.5">
          <span className="relative grid size-9 shrink-0 place-items-center"><i className="absolute inset-0 rounded-full opacity-40 blur-[6px]" style={{ background: tint }} /><i className="relative size-7 rounded-full ring-2 ring-[var(--d-surface)]" style={{ background: H.color ? `linear-gradient(135deg, ${H.color.light}, ${H.color.dark})` : tint }} /></span>
          <span className="min-w-0 flex-1 basis-40"><b className="text-sm">퍼스널 컬러 <span className="font-medium text-faint">· {H.colorName}</span></b><small className="block text-xs text-faint">{H.colorBy}</small></span>
          {H.pickColor ? <Pill5b onClick={H.pickColor}>바꾸기</Pill5b> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {H.setEdit ? <Button size="sm" data-tour="wk-edit" variant={H.edit ? "secondary" : "primary"} aria-pressed={H.edit} onClick={H.setEdit} className={cn(!H.edit && "dk-sheen")}>{H.edit ? <X /> : <SquarePen />}{H.edit ? "편집 끝내기" : "편집"}</Button> : null}
          {imp ? <Button size="sm" variant={imp.on ? "primary" : "secondary"} title={imp.title} onClick={imp.run}><Star className={imp.on ? "fill-current" : ""} />{imp.on ? "중요 인물" : "중요 인물로"}</Button> : null}
          {merge ? <Button size="sm" variant="secondary" title={merge.title} onClick={merge.run}><Users />인물 합치기</Button> : null}
          {rest.length ? <Button size="sm" variant="ghost" aria-expanded={more} onClick={() => setMore(!more)} className="ml-auto"><Ellipsis /><span>더 보기</span><ChevronDown className={cn("transition-transform duration-300", more && "rotate-180")} /></Button> : null}
        </div>
        {more ? <div className="-mt-1 grid grid-cols-2 gap-1.5 rounded-2xl bg-raised/50 p-1.5 ring-1 ring-inset ring-line animate-[dk-rise_260ms_var(--ease-out)] @xl:grid-cols-4">{rest.map((a, i) => (
          <button key={i} type="button" title={a.title} onClick={a.run} className={cn("dk-press flex min-h-10 items-center gap-2 rounded-xl px-3 text-left text-sm hover:bg-[var(--d-surface)]", a.danger ? "text-bad" : "text-sub hover:text-text")}>{a.label.replace(/^[^\p{L}\p{N}]+\s*/u, "")}</button>))}</div> : null}
      </div>
    </Card>);
}

// ── 12-21 인물 위키 탭 안(실제 값): 시안 5 배치. 칸(구역)은 원래 인물 위키 칸 그대로(slot) → 고치기·추가·지우기 동작이 같다.
//   탭마다 묶음 제목·두 칸 나란히·순서를 시안 5대로, 오른쪽(폰은 단추) '이 탭에서' 목차.
//   L5: 탭별 줄 목록. 줄 = { g: 묶음 제목, sub } | [제목 조각들] (한 줄에 나란히) . 맞는 칸이 없으면 건너뛰고, 어디에도 안 맞은 칸은 끝에 한 칸씩.
const L5 = {
  base: [["신상", "기본 성격"], ["나"], ["성향"], ["수치", "상태이상"], ["옷차림"], ["종족"]],
  mind: [["감정"], ["사람다움"]],
  rel: [{ g: "둘의 마음", sub: "서로 얼마나 가깝고, 무엇을 느끼는지" }, ["↔"], ["나에게 느끼는 감정", "에게 느끼는 감정"], ["호감 사다리"], ["나 앞에서의 성격"],
    { g: "숨은 속마음", sub: "겉으로 안 드러나는 마음과 그 흔적" }, ["모순"], ["나한테만", "착각"], ["상황과의 모순"], ["처음들", "하지 못한 말", "몸의 신호"],
    { g: "둘의 기록", sub: "이야기에 드러나며 채워지는 것들" }, ["관계", "애인"], ["관계 연표", "호칭"], ["수치", "둘만의 추억"], ["마음 흐름"]],
  goal: [],
  mem: [["기억에 남은 순간"], ["비어 있는", "일기"], ["문서"], ["이야기"]],
  nsfw: [{ g: "지금", sub: "몸과 마음의 지금 상태" }, ["지금 상태", "몸 상태"], ["월경"], { g: "취향", sub: "좋아하는 것과 싫어하는 것" }, ["성인 프로필"], ["잠자리에서", "성적 욕망"], ["선호·금기"],
    { g: "몸", sub: "몸에 남은 것과 느끼는 곳" }, ["성감대"], ["몸 흔적", "궁합"], ["장면"]],
};
const T5ICON = { 신상: IdCard, "기본 성격": UserRound, 성향: SlidersHorizontal, 수치: Gauge, 상태이상: Thermometer, 옷차림: Shirt, 종족: Dna, 감정: Heart, 사람다움: Puzzle, 관계: Link2, "호감 사다리": TrendingUp,
  "나 앞에서의 성격": Drama, 모순: Split, 나한테만: Sparkle, 착각: Glasses, "상황과의 모순": CloudRain, 처음들: Flag, "하지 못한 말": MessageCircleMore, "몸의 신호": Ear, 애인: Heart, "관계 연표": TrendingUp, 호칭: Quote,
  "둘만의 추억": Camera, "마음 흐름": Waves, "기억에 남은 순간": Star, 일기: Notebook, 문서: FileText, 이야기: BookOpen, "지금 상태": CloudSun, "몸 상태": Activity, 월경: Moon, "성인 프로필": Flame, 잠자리에서: BedDouble,
  "성적 욕망": Zap, "선호·금기": Tags, 성감대: Fingerprint, "몸 흔적": Bandage, 궁합: HeartHandshake, 장면: Clock, "비어 있는": CircleHelp, "↔": Users };
const icon5 = (t) => { const k = Object.keys(T5ICON).find((x) => t.includes(x)); return k ? T5ICON[k] : Info; };
function layout5(tab, secs) {
  const used = new Set(), rows = [];
  const take = (frag) => { const i = secs.findIndex((s, k) => !used.has(k) && s.title.includes(frag)); if (i < 0) return null; used.add(i); return i; };
  for (const r of L5[tab] ?? []) {
    if (!Array.isArray(r)) { rows.push({ g: r.g, sub: r.sub }); continue; }
    const xs = r.map(take).filter((x) => x != null); if (xs.length) rows.push({ xs });
  }
  secs.forEach((s, k) => { if (!used.has(k)) rows.push({ xs: [k] }); });
  // 내용 없는 묶음 제목은 뺀다
  return rows.filter((r, i) => !r.g || rows.slice(i + 1).find((x) => x.g || x.xs)?.xs);
}
function TabBody5({ H, moon }) {
  const secs = H.secs ?? [], rows = layout5(H.tab, secs);
  const [act, setAct] = useState(0), [toc, setToc] = useState(false);
  const boxRef = useRef(null);
  useEffect(() => {   // 지금 보이는 칸에 목차 불(slot에 붙은 원래 칸을 본다)
    const root = boxRef.current; if (!root || typeof IntersectionObserver !== "function") return;
    const els = [...root.querySelectorAll("slot")].map((sl) => [Number(sl.dataset.i), sl.assignedElements()[0]]).filter(([, e]) => e);
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) { const hit = els.find(([, e]) => e === v.target); if (hit) setAct(hit[0]); } }, { rootMargin: "-15% 0px -60% 0px" });
    els.forEach(([, e]) => io.observe(e)); return () => io.disconnect();
  }, [H.key, H.tab, secs.length]);
  const go = (i) => { setToc(false); setAct(i); H.jump?.(i); };
  const tocItems = secs.map((s, i) => { const Ic = icon5(s.title); return (
    <button key={i} type="button" onClick={() => go(i)} aria-current={act === i ? "true" : undefined} className={cn("dk-press relative flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-left text-[13px] transition-colors [&_svg]:size-4", act === i ? "bg-raised font-semibold text-text" : "text-sub hover:text-text")}>
      <i className={cn("absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-accent transition-opacity duration-300", act === i ? "opacity-100" : "opacity-0")} /><span className={act === i ? "text-accent" : "text-faint"}><Ic /></span><span className="min-w-0 truncate">{s.title || "기록"}</span></button>); });
  let gi = 0;
  return (
    <div className={cn("grid items-start gap-5", secs.length > 2 && !moon && "@5xl:grid-cols-[minmax(0,1fr)_200px]", moon && "dk-wkbody")}>
      <div ref={boxRef} className={cn("flex min-w-0 flex-col", moon ? "gap-11" : "gap-4")}>
        {secs.length > 2 && !moon ? <div className="@5xl:hidden">
          <button type="button" aria-expanded={toc} onClick={() => setToc(!toc)} className="dk-press flex min-h-10 w-full items-center gap-2 rounded-2xl bg-raised px-3.5 text-sm text-sub ring-1 ring-inset ring-line"><List className="size-4" /><span className="min-w-0 flex-1 truncate text-left">이 탭에서 · <b className="text-text">{secs[act]?.title || "기록"}</b></span><ChevronDown className={cn("size-4 transition-transform duration-300", toc && "rotate-180")} /></button>
          {toc ? <nav aria-label="이 탭 목차" className="mt-2 grid grid-cols-2 gap-1 rounded-2xl bg-[var(--d-surface)] p-1.5 shadow-card ring-1 ring-inset ring-line animate-[dk-rise_220ms_var(--ease-out)]">{tocItems}</nav> : null}</div> : null}
        {rows.map((r, k) => r.g ? <Group5 key={`g${k}`} i={gi++} sub={r.sub}>{r.g}</Group5> : (
          <div key={k} className={cn("grid min-w-0 items-start animate-[dk-rise_420ms_var(--ease-out)_both]", moon ? "gap-x-12 gap-y-11" : "gap-4", r.xs.length === 2 && "@3xl:grid-cols-2", r.xs.length >= 3 && "@3xl:grid-cols-3")} style={{ animationDelay: `${Math.min(k, 8) * 60}ms` }}>
            {r.xs.map((i) => <div key={i} className="min-w-0"><slot name={secs[i].slot} data-i={i} /></div>)}</div>))}
      </div>
      {secs.length > 2 && !moon ? <nav aria-label="탭 목차" className="sticky top-24 hidden max-h-[calc(100vh-8rem)] flex-col gap-0.5 overflow-y-auto rounded-2xl border border-line bg-[var(--d-surface)] p-2 shadow-card [scrollbar-width:none] animate-[dk-rise_420ms_var(--ease-out)_both] @5xl:flex" style={{ animationDelay: "240ms" }}>
        <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold text-faint">이 탭에서</p>{tocItems}</nav> : null}
    </div>);
}

function PeopleArea5({ W }) {
  const P = W.pw, H = W.ph, moon = !!useContext(MoonHead);
  if (moon) return (
    <div className="flex min-w-0 flex-col gap-6">
      <MoonPick P={P} people={W.people ?? []} hueOf={(n) => hueOf({ people: W.people ?? [] }, n)} />
      {H ? <><MoonPerson H={H} /><MoonTabs H={H} /></> : null}
      <div key={H ? `${H.key}-${H.tab}` : "x"} className="min-w-0 animate-[dk-rise_360ms_var(--ease-out)_both]">{H?.secs ? <><TabBody5 H={H} moon /><MoonHelp secs={H.secs} /></> : <slot name="dk-people" />}</div>
    </div>);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PeoplePick5 P={P} people={W.people ?? []} />
      {H ? <Ed5.Provider value={!!H.edit}><PersonCover5 H={H} /></Ed5.Provider> : null}
      {H ? <div className="sticky top-0 z-20 -mx-1 -my-2 flex flex-col gap-2 bg-[var(--d-bg)] px-1 py-2">
        <div role="tablist" aria-label="인물 문서" className="flex min-w-0 gap-0.5 overflow-x-auto rounded-2xl bg-raised p-1 [scrollbar-width:none] animate-[dk-rise_400ms_var(--ease-out)_both]" style={{ animationDelay: "160ms" }}>{H.tabs.map((t) => { const Ic = PTAB5[t.id] ?? Compass, on = H.tab === t.id;
          return <button key={t.id} role="tab" type="button" aria-selected={on} title={t.sub} onClick={() => H.setTab(t.id)} className={cn("dk-press flex min-h-10 flex-1 shrink-0 flex-col items-center justify-center rounded-xl px-2 leading-tight transition-colors @2xl:px-3", on ? "bg-[var(--d-surface)] text-accent shadow-card" : "text-faint hover:text-sub")}>
            <span className="flex items-center gap-1.5 text-sm font-semibold [&_svg]:size-4 @max-2xl:[&_svg]:hidden"><Ic />{t.label}</span><small className="text-[11px] font-medium opacity-80 @max-3xl:hidden">{t.sub}</small></button>; })}</div>
        {H.edit ? <div className="flex items-center gap-3 rounded-2xl bg-accent px-4 py-2 text-sm text-accent-ink shadow-card animate-[dk-rise_260ms_var(--ease-out)]"><SquarePen className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">편집 중<span className="@max-xl:hidden"> · 카드마다 ‘기록 고치기’ 단추가 보여요</span></span><button type="button" onClick={H.setEdit} className="dk-press shrink-0 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">끝내기</button></div> : null}
      </div> : null}
      <div key={H ? `${H.key}-${H.tab}` : "x"} className="min-w-0 animate-[dk-rise_360ms_var(--ease-out)_both]">{H?.secs ? <TabBody5 H={H} /> : <slot name="dk-people" />}</div>
    </div>);
}

export function MemWiki({ model, ctx }) {
  const H = useMoonHead(ctx, isMoon(ctx?.prefs?.ui?.theme));
  return <MoonHead.Provider value={H}><MemWikiIn model={model} /></MoonHead.Provider>;
}
function MemWikiIn({ model: W }) {
  const [edit, setEdit0] = useState(!!W.edit), [help, setHelp] = useState(null), moon = !!useContext(MoonHead);
  const setEdit = (v) => { setEdit0(v); W.setEdit?.(v); };
  const M = { people: W.people ?? [] };
  const n = W.counts ?? {};
  const AREAS = [["people", "인물", n.people ?? 0, Users], ["world", "세계", n.world ?? 0, Globe], ["scene", "상황", n.scene ?? 0, Compass], ["timeline", "시간선", n.timeline ?? 0, Clock], ["behind", "뒤에서", n.behind ?? 0, Eye], ["open", "안 풀린 이야기", n.open ?? 0, CircleHelp]];
  return (
    <Frame>
      <Back back={W.back} />
      <Hero kicker={`장기 기억 · ${W.bot}${W.chat ? ` · ${W.chat}` : ""}`} title="위키" right={W.chats?.length > 1 ? <select aria-label="채팅 선택" value={W.chatIndex} onChange={(e) => W.pickChat(+e.target.value)} className="min-h-9 max-w-56 rounded-xl bg-raised px-3 text-sm ring-1 ring-inset ring-line">{W.chats.map((c) => <option key={c.index} value={c.index}>{c.name}</option>)}</select> : null} />
      {W.notices?.map((t) => <Note5 key={t}>{t}</Note5>)}
      <ScrollNav5 label="위키 구역">{AREAS.map(([key, label, c, Ic]) => { const on = W.area === key; return (
        <button key={key} type="button" onClick={() => { setEdit(false); W.setArea(key); }} aria-current={on ? "page" : undefined} className={cn("dk-area dk-press relative flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-sm font-semibold transition-colors [&_svg]:size-4", on ? "text-text" : "text-faint hover:text-sub")}>
          <Ic />{label}<span className={cn("text-[11px] tabular-nums", on ? "text-accent" : "")}>{c}</span>
          {on ? <i className="absolute inset-x-2 -bottom-px h-[3px] rounded-t-full bg-accent" /> : null}</button>); })}</ScrollNav5>
      <MoonHelpSet.Provider value={setHelp}><Ed5.Provider value={edit}>
        <div key={W.area} className="flex min-w-0 flex-col gap-4">{W.area === "people" ? (W.pw ? <PeopleArea5 W={W} /> : <div className="min-w-0 rounded-[24px] bg-[var(--d-surface)] p-3 shadow-card ring-1 ring-inset ring-line @xl:p-4"><slot name="dk-people" /></div>) : <AreaBody5 area={W.area} M={M} D={W} edit={edit} setEdit={setEdit} />}</div>
      </Ed5.Provider></MoonHelpSet.Provider>
      {moon && help && W.area !== "people" ? <MoonHelp secs={[{ slot: "a", ...help }]} /> : null}
      <BotFold5 slot={!!W.botSettings} />
    </Frame>);
}

// 종족 고르기(12-21): 92가지를 한꺼번에 늘어놓지 않고, 원래 종족 표(engine/races.js)의 일곱 묶음으로 나눠 한 묶음씩 + 찾기.
//   묶음 이름·개수는 늘 보이고, 고른 종족은 한 줄 설명(gen)까지. 종족은 하나도 빠지지 않는다.
const RGROUP5 = [["인간형", "인간,하이엘프,다크엘프,우드엘프,엘프,하프엘프,드워프,하플링,노움,거인,하프거인,오우거,오니"], ["수인", "고양이 수인,개 수인,늑대 수인,여우 수인,토끼 수인,너구리 수인,곰 수인,사자 수인,호랑이 수인,표범 수인,소 수인,양 수인,염소 수인,사슴 수인,말 수인,쥐 수인,다람쥐 수인,햄스터 수인,새 수인,판다 수인,수달 수인,박쥐 수인,하이에나 수인,족제비 수인,펭귄 수인"],
  ["비인간 몸", "하피,리자드맨,라미아,나가,인어,세이렌,상어 수인,스킬라,벌 수인,나비 수인,아라크네,개미 수인,사마귀 수인,켄타우로스"], ["용·신비", "용족,봉황,유니콘,천사,타락천사,발키리,신,반신,불의 정령,물의 정령,바람의 정령,땅의 정령,픽시,드라이어드,님프"],
  ["마족·어둠", "서큐버스,인큐버스,악마,흡혈귀,담피르,늑대인간,언데드,오크,고블린,홉고블린,트롤"], ["동양 요괴", "구미호,설녀,갓파,텐구,네코마타,이무기,선인"], ["인공·기타", "안드로이드,사이보그,골렘,호문쿨루스,슬라임,알라우네,유령"]].map(([g, l]) => [g, l.split(",")]);
function RacePick5({ races = [], cur = "인간" }) {
  const [grp, setGrp] = useState(0);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState("인간");
  const total = RGROUP5.reduce((n, [, l]) => n + l.length, 0);
  const hits = q.trim() ? RGROUP5.flatMap(([g, l]) => l.filter((r) => r.includes(q.trim())).map((r) => [r, g])) : RGROUP5[grp][1].map((r) => [r, null]);
  const gen = races.find((r) => r.label === pick)?.gen;   // 종족 표는 장기기억 애드온 것 → 모델(M.races)로 받는다
  const Chip = ([r, g], k) => <button key={r} type="button" aria-pressed={r === pick} onClick={() => setPick(r)} className={cn("dk-press flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] transition-colors animate-[dk-pop-in_300ms_var(--ease-pop)_both]", r === pick ? "bg-accent font-semibold text-accent-ink shadow-card" : "bg-[var(--d-surface)] text-sub ring-1 ring-inset ring-line hover:text-text")} style={{ animationDelay: `${Math.min(k, 14) * 18}ms` }}>{r}{g ? <small className={cn("text-[11px]", r === pick ? "text-accent-ink/80" : "text-faint")}>· {g}</small> : null}</button>;
  return <div className="mt-4 rounded-2xl bg-raised/40 p-3 ring-1 ring-inset ring-line">
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <b className="text-sm">종족 고르기</b><span className="text-xs text-faint tabular-nums">일곱 묶음 · {total}가지</span>
      <label className="ml-auto flex min-h-9 min-w-0 basis-48 items-center gap-2 rounded-xl bg-[var(--d-surface)] px-3 ring-1 ring-inset ring-line focus-within:ring-accent/60 @max-md:basis-full"><Search className="size-4 shrink-0 text-faint" /><input value={q} onChange={(e) => setQ(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint" placeholder="종족 이름으로 찾기" aria-label="종족 찾기" />{q ? <button type="button" aria-label="지우기" onClick={() => setQ("")} className="text-faint hover:text-text"><X className="size-4" /></button> : null}</label>
    </div>
    <div className="grid gap-3 @2xl:grid-cols-[168px_minmax(0,1fr)]">
      <div role="tablist" aria-label="종족 묶음" className={cn("flex gap-1 overflow-x-auto [scrollbar-width:none] @2xl:flex-col", q && "opacity-50")}>{RGROUP5.map(([g, l], k) => (
        <button key={g} role="tab" type="button" aria-selected={!q && grp === k} onClick={() => { setGrp(k); setQ(""); }} className={cn("dk-press flex min-h-9 shrink-0 items-center gap-2 rounded-xl px-3 text-left text-[13px] transition-colors", !q && grp === k ? "bg-[var(--d-surface)] font-semibold text-text shadow-card" : "text-sub hover:text-text")}>
          <span className="min-w-0 flex-1 whitespace-nowrap">{g}</span><span className={cn("text-[11px] tabular-nums", !q && grp === k ? "text-accent" : "text-faint")}>{l.length}</span>{l.includes(pick) ? <i className="size-1.5 shrink-0 rounded-full bg-accent" aria-label="고른 종족이 있는 묶음" /> : null}</button>))}</div>
      <div className="flex min-h-24 flex-col gap-2.5">
        <div key={q ? "q" : grp} className="flex flex-wrap content-start gap-1.5">{hits.length ? hits.map(Chip) : <p className="px-1 py-3 text-sm text-faint">‘{q}’이(가) 들어간 종족이 없어요. 편집을 켜면 이름을 직접 적을 수 있어요.</p>}
          <EdOnly><button type="button" className="dk-press flex items-center gap-1 rounded-full border border-dashed border-line px-3 py-1.5 text-[13px] text-sub hover:text-accent"><Pencil className="size-3" />이름 직접</button></EdOnly></div>
        {gen ? <div key={pick} className="mt-auto flex flex-wrap items-center gap-2 rounded-xl bg-[var(--d-surface)] px-3 py-2.5 text-xs leading-relaxed text-sub ring-1 ring-inset ring-line animate-[dk-rise_240ms_var(--ease-out)]"><span className="min-w-0 flex-1 basis-60"><small className="mr-1.5 text-[11px] text-faint">{pick === cur ? "지금 종족" : "살펴보는 중"}</small><b className="mr-1.5 text-text">{pick}</b>{gen}</span>{pick !== cur ? <Pill5 primary><Check />이 종족으로 정하기</Pill5> : null}</div> : null}
      </div>
    </div>
  </div>;
}

