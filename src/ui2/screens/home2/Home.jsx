/** @jsxRuntime automatic */
// 새 홈(UI 리뉴얼). 정보·동작은 src/ui/homedata.js(옛 홈과 같이 씀), 팝업은 옛 창을 그대로 연다(actions).
// 옮긴 차례는 HandOff/ui-elements/home.md. 1~4차 끝, 5차(위젯 격자) 진행 중: 머리·안내 카드 아래는 모두 위젯(WidgetGrid), '홈 꾸미기'로 끌어 옮기기(2부). 빠른 설정·애드온·캐시·PDF는 홈 위젯이 아니라 꺼내는 판(Drawer)으로만 연다(12-20).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Brain, Bug, Check, ChevronRight, FileText, LayoutGrid, Package, PanelRight, Pin, SlidersHorizontal, BookOpen, CircleHelp, Database, History, Layers, Network, Send, Upload, Users, Wrench } from "lucide-react";
import { QuickSettings } from "./QuickSettings.jsx";
import { CacheBox } from "./CacheBox.jsx";
import { DomCard } from "./DomCard.jsx";
import { AddonBox } from "./AddonBox.jsx";
import { WidgetGrid } from "./WidgetGrid.jsx";
import { PinnedSettings } from "../../settings/PinnedSettings.jsx";
import { getPins } from "../../settings/useSettings.jsx";
import { Badge, Button, Card, EmptyState, NumberTicker, Skeleton, Switch, cn, useStagger, CoverFlow, BorderGlow, Drawer, PullTab, Tabs, TabPanel } from "../../../../ui-kit/index.js";

const TONE = { on: "ok", prep: "accent", off: "neutral", err: "bad" };
const TONE_LABEL = { on: "사용 중", prep: "켜짐", off: "꺼짐", err: "멈춤" };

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
// 숫자 한 칸: 아이콘·큰 숫자·이름·한 줄 풀이. 누르면 그 숫자가 가리키는 화면으로 간다(어디서 봐야 하는지 모르겠다는 제보 12-22).
//   경고처럼 보이는 색·맥박은 쓰지 않는다: 네 칸 모두 쌓인 양일 뿐 처리할 일이 아니다.
function Num({ id, label, value, icon, note, onClick }) {
  return (
    <button type="button" id={id} onClick={onClick} className="dk-press group relative flex flex-col gap-2 overflow-hidden p-4 text-left">
      <span className="grid size-8 place-items-center rounded-md bg-raised text-sub ring-1 ring-inset ring-line transition-colors group-hover:text-accent [&_svg]:size-4">{icon}</span>
      <NumberTicker value={value} className="text-[32px] leading-none font-bold tracking-[-0.04em] tabular-nums" />
      <div className="flex flex-col"><b className="text-sm font-semibold">{label}</b><span className="text-xs text-faint">{note}</span></div>
      <span aria-hidden="true" className="pointer-events-none absolute -right-3 -bottom-4 text-line transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110 [&_svg]:size-20">{icon}</span>
    </button>
  );
}
// 아직 쌓인 기억이 없을 때: 0만 네 개 보이는 대신 쓰는 법 세 줄(12-22). 기억이 하나라도 쌓이면 숫자로 바뀐다
function FirstSteps({ get }) {
  const L = [get ? "위의 ‘받고 켜기’를 눌러요" : "이 창을 닫고 평소처럼 채팅해요", get ? "평소처럼 채팅해요" : "AI가 답하면 알아서 기억해요", "여기로 돌아오면 기억한 내용이 보여요"];
  return (
    <section aria-label="쓰는 법" className="h-full overflow-y-auto rounded-xl border border-line bg-surface p-4">
      <Head>이렇게 쓰면 돼요</Head>
      <ol className="flex flex-col gap-3">{L.map((t, i) => (
        <li key={i} data-enter="" className="flex items-center gap-3 text-sm"><span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-extrabold text-accent">{i + 1}</span><span className="[word-break:keep-all]">{t}</span></li>))}
      </ol>
    </section>
  );
}
const Head = ({ children, right }) => <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-base font-bold">{children}</h2>{right}</div>;

// 바로가기: 3D 카드(기본)와 2D 카드(12-22 느린 폰용)를 위의 버튼으로 바꾼다. 2D는 기울기·옆으로 밀기·그림자 없이 한 번에 다 보인다.
//   고른 모습은 prefs.ui.homeFlat에 남는다. 카드 id는 둘이 같다(둘러보기·시험이 찾는다).
//   hint: 아직 한 번도 안 바꿔 본 폰이면 ‘느리면 2D로 보기’로 깜빡여 알려 준다(12-22 사용자). 한 번 누르면 다시 안 깜빡인다.
function Shortcuts({ items, flat, onFlat, lite, hint }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex justify-end">
        <Button size="sm" variant={hint ? "secondary" : "ghost"} id="rb-home-flat" className={hint ? "dk-nudge" : ""} title={flat ? "입체 카드로 바꿔요" : "움직임 없는 가벼운 카드로 바꿔요. 폰이 느릴 때 좋아요"} onClick={() => onFlat(!flat)}>{flat ? <><Layers />3D로 보기</> : <><LayoutGrid />{hint ? "느리면 2D로 보기" : "2D로 보기"}</>}</Button>
      </div>
      {flat ? (
        <div role="group" aria-label="바로가기" className="@container flex flex-1 flex-col pt-2"><div className="grid flex-1 auto-rows-fr grid-cols-2 gap-2 @xl:grid-cols-3">
          {items.map((it, i) => (
            <button key={it.id} type="button" id={it.id} onClick={it.onClick} className={cn("flex min-w-0 items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left outline-none hover:border-faint/40 focus-visible:ring-2 focus-visible:ring-accent", i === items.length - 1 && items.length % 2 && "col-span-2")}>
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-raised text-accent ring-1 ring-inset ring-line [&_svg]:size-5">{it.icon}</span>
              <span className="min-w-0 [word-break:keep-all]"><b className="block text-sm font-bold">{it.title}</b><span className="line-clamp-2 text-xs text-sub">{it.desc}</span></span>
            </button>))}
        </div></div>
      ) : <div className="grid flex-1 place-items-center"><CoverFlow className="w-full" items={items} start={1} lite={lite} /></div>}
    </div>
  );
}

export function Home({ ctx, act }) {
  const [flat, setFlat] = useState(() => ctx.prefs?.ui?.homeFlat);   // 바로가기 2D로 보기(undefined = 아직 안 골라 봄)
  const setFlatSave = (v) => { setFlat(v); ctx.prefs?.saveUi?.({ homeFlat: v })?.catch?.((e) => ctx.toast?.(`카드 모양을 저장하지 못했어요: ${e?.message ?? e}`, { error: true })); };
  const [d, setD] = useState(null), [allOn, setAllOn] = useState(null);
  const load = () => act.data().then((x) => { setD(x); setAllOn(x.globalOn); });
  useEffect(() => { load(); }, []);
  const [cards, setCards] = useState({});   // 안내 카드(옛 카드 요소)
  const loadCards = () => act.notices(() => loadCards()).then(setCards).catch(() => setCards({}));
  useEffect(() => { loadCards(); }, []);   // eslint-disable-line
  const box = useRef(null);
  const [editing, setEditing] = useState(false);   // 홈 꾸미기(5차 2부: 끌어 옮기기)
  // 꺼내는 판(12-20): 빠른 설정·애드온·캐시·PDF(홈에는 없고 여기서만). PC는 머리 버튼, 폰은 아래 손잡이
  // 12-20 5단계: 맨 앞 '즐겨찾기'(📌 꽂은 설정). 꽂은 게 있으면 처음 열 때 즐겨찾기부터
  const [panel, setPanel] = useState(() => ({ open: false, tab: getPins(ctx).length ? "pin" : "qs" }));
  const openPanel = (tab) => setPanel((p) => ({ ...p, open: true, tab: tab ?? p.tab }));
  // 폰인지(이 화면 너비가 640px 미만): 화면 크기가 아니라 플러그인 창 안 너비로 본다
  const frame = useRef(null);
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const el = frame.current; if (!el) return;
    const read = () => setNarrow(el.clientWidth > 0 && el.clientWidth < 640);
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // 가벼운 모습(12-20 폰): 좁은 창이거나 손가락 화면이면 번지는 그림자·빛자리를 끄고, 3D·테두리 빛·맥박은 화면 합성만 쓰는 판으로(data-lite, tokens.css)
  const touch = typeof matchMedia === "function" && matchMedia("(hover: none)").matches;
  const lite = narrow || touch;
  // 스크롤하는 동안만 data-scrolling(빛·맥박 멈춤). 다시 그리지 않고 속성만 붙였다 뗀다
  const scrollT = useRef(0);
  // 스크롤 상자는 contain:strict(12-20 폰 스크롤 21fps): 안에서 바뀐 것이 바깥(리스 화면)까지 다시 계산·칠하게 하지 않는다
  const onScroll = () => { const el = frame.current; if (!el) return; if (!scrollT.current) el.setAttribute("data-scrolling", ""); clearTimeout(scrollT.current); scrollT.current = setTimeout(() => { scrollT.current = 0; el.removeAttribute("data-scrolling"); }, 160); };
  // 처음 둘러보기(tour.js)가 오른쪽 사이드바를 직접 열어 보여 줄 때 쓴다: true = 열기, false = 닫기
  useEffect(() => { const f = (open, tab) => setPanel((p) => ({ open, tab: tab ?? p.tab })); ctx.homePanel = f; return () => { if (ctx.homePanel === f) ctx.homePanel = null; }; }, [ctx]);
  const panelOpen = (open) => setPanel((p) => ({ ...p, open }));
  const tabs = [
    ...(act.settings ? [{ value: "pin", label: "즐겨찾기", title: "즐겨찾기", icon: <Pin />, node: <PinnedSettings ctx={ctx} actions={act.settings} /> }] : []),
    { value: "qs", label: "빠른 설정", title: "빠른 설정", icon: <SlidersHorizontal />, node: <QuickSettings ctx={ctx} q={act.quick} bare /> },
    ...(act.addons ? [{ value: "add", label: "애드온", title: "애드온", icon: <Package />, node: <AddonBox ctx={ctx} x={act.addons} /> }] : []),
    ...(act.cache ? [{ value: "cache", label: "캐시·PDF", title: "캐시·PDF", icon: <FileText />, node: <CacheBox api={act.cache} /> }] : []),
  ];
  const panelName = tabs.map((t) => t.label).join(" · ");   // 읽어 주기·도움말용(보이는 글은 짧게: 12-20 사용자 'PC 사이드바 글자가 너무 많다')
  useStagger(box, []);                       // 처음 열 때 차례로
  useStagger(box, [!!d], { step: 30, max: 12, kf: [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }] });   // 정보가 채워질 때 숫자·목록

  return (
    <div ref={frame} data-lite={lite ? "" : undefined} onScroll={lite ? onScroll : undefined} className="absolute inset-0 overflow-y-auto overscroll-contain [contain:strict]">
    <div ref={box} className="@container mx-auto w-full max-w-6xl p-4 md:p-8">
      <div>
      <div className="flex min-w-0 flex-col gap-6">
      {/* 머리: 지금 열린 채팅 + 장기 기억 상태 */}
      <header className="flex flex-col gap-4" data-enter="">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-sub">지금 열린 채팅</p>
            {d ? <h1 className="truncate text-xl font-extrabold tracking-[-0.03em]">{d.title}</h1> : <Skeleton className="mt-1 h-8 w-60" />}
          </div>
          <div className="flex gap-2">
          <Button variant="secondary" size="sm" id="rb-home-panel" aria-haspopup="dialog" aria-label={`${panelName} 판 열기`} title={panelName} className={narrow ? "hidden" : ""} onClick={() => openPanel()}><PanelRight />빠른 판</Button>
          <Button variant={editing ? "primary" : "secondary"} size="sm" id="rb-home-edit" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
            {editing ? <><Check />다 했어요</> : <><LayoutGrid />홈 꾸미기</>}
          </Button>
          </div>
        </div>
        <Card role="button" tabIndex={0} aria-label="장기 기억 상태" id="rb-home-status" onClick={(e) => { if (!e.target.closest("button,[role=switch]")) ctx.go("memory"); }}
          onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button,[role=switch]")) { e.preventDefault(); ctx.go("memory"); } }}
          className="dk-spot flex cursor-pointer flex-wrap items-center gap-3 p-4 hover:border-faint/40">
          {d?.status.kind === "on" ? <BorderGlow width={1.5} /> : null}
          <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-raised text-accent ring-1 ring-inset ring-line"><Brain className="size-6" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2"><b className="text-sm">장기 기억</b>{d?.status.kind === "on" ? <i className="dk-ping" aria-hidden="true" /> : null}{act.getMemory ? <Badge tone="neutral">안 받음</Badge> : d ? <Badge tone={TONE[d.status.kind]}>{TONE_LABEL[d.status.kind]}</Badge> : null}</div>
            {act.getMemory ? <p className="text-sm text-sub">켜면 AI가 지난 일과 인물 관계를 기억해요.</p> : d ? <p className="text-sm text-sub">{d.status.text}</p> : <Skeleton className="mt-1 h-4 w-72" />}
          </div>
          {act.getMemory ? <Button variant="primary" size="sm" id="rb-home-getmem" onClick={act.getMemory}>받고 켜기</Button> : null}
          {!act.getMemory && d && (d.status.kind === "on" || d.status.kind === "prep") ? <Button variant="primary" size="sm" id="rb-home-chat" onClick={() => ctx.close()}>채팅하러 가기</Button> : null}
          {!act.getMemory && allOn !== null && allOn !== undefined ? (
            <div className="flex flex-col items-end gap-1 max-sm:w-full max-sm:items-start">
              <label className="flex items-center gap-2 text-sm">모든 채팅<Switch checked={allOn} aria-label="장기 기억 (모든 채팅)"
                onCheckedChange={async (v) => { setAllOn(v); const ok = await act.setAll(d.s, v); if (!ok) setAllOn(!v); load(); }} /></label>
              {!allOn || ctx.prefs?.advanced ? <small className="max-w-72 text-xs text-faint sm:text-right">{allOn ? act.hint.on : act.hint.off}</small> : null}
            </div>
          ) : null}
        </Card>
      </header>

      {cards.top ? <DomCard key={cards.top.id + (cards.top.textContent.length)} el={cards.top} /> : null}
      </div>
      </div>

      {/* 위젯 격자(5차): 자리·크기는 prefs.ui.homeGrid(옛 홈과 같은 칸) */}
      {editing ? <p role="status" className="mt-4 flex items-center gap-2 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm animate-[dk-pop-in_260ms_var(--ease-pop)]">
        <LayoutGrid className="size-4 shrink-0 text-accent" /><span>위젯 위 손잡이를 끌어 자리를 옮겨요. 마우스로는 위젯 아무 데나 끌어도 돼요. 놓으면 바로 저장돼요.</span></p> : null}
      <div className="mt-6"><WidgetGrid grid={act.grid} editing={editing} widgets={[
        { id: "sc", name: "바로가기", node: <Shortcuts flat={!!flat} onFlat={setFlatSave} lite={lite} hint={lite && flat === undefined} items={[
          { id: "rb-home-import", icon: <Upload />, title: "가져오기", desc: "봇·모듈·파일 가져오기", onClick: () => ctx.legacy.open() },
          { id: "rb-home-memory", icon: <Brain />, title: "기억", desc: "장기 기억·기억 카드·코코아", onClick: () => act.openSection("memory") },
          ...(act.manageLive ? [{ id: "rb-home-manage", icon: <Layers />, title: "관리", desc: "캐릭터·모듈·플러그인", onClick: () => act.openSection("manage") }] : []),
          { id: "rb-home-work", icon: <Wrench />, title: "작업실", desc: "프로바이더·AI 봇 제작·도구", onClick: () => act.openSection("work") },
          { id: "rb-home-bug", icon: <Bug />, title: "버그 신고 · 기능 건의", desc: "문제나 바라는 기능을 바로 알려 주세요 · 보낼 내용은 먼저 보여 드려요", onClick: () => act.bug() },
        ]} /> },
        ...(d?.nums ? [{ id: "nums", name: "이 채팅 숫자", node: !(d.nums.n1 || d.nums.n2 || d.nums.n3 || d.nums.n4) ? <FirstSteps get={!!act.getMemory} /> : (
          <section aria-label="이 채팅 숫자" className="@container dk-spot dk-depth h-full overflow-hidden rounded-xl border border-line bg-line">
            <div className="grid h-full grid-cols-2 gap-px @xl:grid-cols-4 [&>*]:bg-surface">
              <Num id="rb-home-n1" label="저장된 기억" value={d.nums.n1} icon={<Database />} note="이 채팅에 쌓인 기억" onClick={() => act.openMem("story")} />
              <Num id="rb-home-n2" label="AI에게 알려 줌" value={d.nums.n2} icon={<Send />} note="방금 채팅에서 보낸 기억" onClick={() => act.openMem("story")} />
              <Num id="rb-home-n3" label="인물" value={d.nums.n3} icon={<Users />} note="기억하고 있는 사람" onClick={() => act.openMem("people")} />
              <Num id="rb-home-n4" label="안 풀린 이야기" value={d.nums.n4} icon={<BookOpen />} note="약속·복선·의문" onClick={() => act.openMem("open")} />
            </div>
          </section>) }] : []),
        ...(cards.disc ? [{ id: "disc", name: "추천", node: <DomCard key={cards.disc.dataset.discover} el={cards.disc} /> }] : []),
        { id: "rec", name: "최근 기록", node: (
          <Card className="dk-spot h-full p-4" aria-label="최근 기록">
            <Head right={d?.recent.length ? <Button size="sm" variant="ghost" id="rb-home-recall" onClick={() => act.openMem("story")}>전체 보기</Button> : null}>최근 기록</Head>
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
          </Card>) },
        { id: "cont", name: "이어서 하기", node: (
          <Card className="dk-spot h-full p-4" aria-label="이어서 하기">
            <Head>이어서 하기</Head>
            <div className="flex flex-wrap gap-2">
              {(d?.whoRecent ?? []).map((n) => <Button key={n} size="sm" onClick={() => act.openWiki(d, n)}>{n} 인물 위키</Button>)}
              {d?.canAnalyze ? <Button size="sm" id="rb-home-analyze" onClick={() => act.openAnalyze()}>지난 대화 분석</Button> : null}
              <Button size="sm" id="rb-home-import2" onClick={() => ctx.legacy.open()}>봇·모듈 가져오기</Button>
              {act.provider ? <Button size="sm" variant="ghost" id="rb-home-prov" onClick={() => ctx.go("provider")}><Network />AI 연결·캐시 설정</Button> : null}
            </div>
          </Card>) },
      ]} /></div>

      {/* 꺼내는 판: 즐겨찾기 | 빠른 설정 | 애드온 | 캐시·PDF — 탭은 아이콘만, 고른 탭만 이름(글자 줄이기) */}
      {editing || panel.open ? null : <PullTab id="rb-home-pull" side={narrow ? "bottom" : "right"} label={panelName} short={narrow ? "빠른 판" : ""} onOpen={() => openPanel()} />}
      <Drawer side={narrow ? "bottom" : "right"} open={panel.open} onOpenChange={panelOpen} title={tabs.find((t) => t.value === panel.tab)?.title ?? "빠른 설정"}>
        {tabs.length > 1 ? (
          <Tabs value={panel.tab} onValueChange={(tab) => setPanel((p) => ({ ...p, tab }))} className="flex flex-col [&>[role=tablist]]:sticky [&>[role=tablist]]:top-0 [&>[role=tablist]]:z-10 [&>[role=tablist]]:shadow-card"
            items={tabs.map((t) => ({ value: t.value, title: t.label, label: <span className="flex items-center justify-center gap-1.5 [&_svg]:size-4">{t.icon}{panel.tab === t.value ? t.label : <span className="sr-only">{t.label}</span>}</span> }))}>
            {tabs.map((t) => <TabPanel key={t.value} value={t.value}>{t.node}</TabPanel>)}
          </Tabs>
        ) : tabs[0].node}
      </Drawer>

      {/* 발 */}
      <footer className={cn("mt-6 flex flex-wrap justify-center gap-2", narrow && "pb-20")} data-enter="">
        <Button size="sm" variant="ghost" id="rb-home-tour" onClick={() => act.tour()}><CircleHelp />처음 둘러보기</Button>
        <Button size="sm" variant="ghost" onClick={() => act.changelog()}><History />v{ctx.version} · 새로 바뀐 점</Button>
      </footer>
    </div>
    </div>
  );
}
