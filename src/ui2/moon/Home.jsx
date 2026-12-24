/** @jsxRuntime automatic */
// '달' 홈(12-23). 데이터·동작·위젯 자리·꺼내는 판은 이전 홈(home2/Home.jsx)과 같은 것을 쓰고, 모양과 순서만 견본대로.
//   머리(밤하늘)에 지금 열린 채팅, 종이 맨 위에 방금 떠올린 기억과 '채팅하러 가기', 그 아래 위젯 격자.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Brain, Bug, Check, CircleHelp, History, Layers, LayoutGrid, Network, Upload, Wrench } from "lucide-react";
import { Button, CoverFlow, EmptyState, NumberTicker, PullTab, Skeleton, Switch, cn, useStagger } from "../../../ui-kit/index.js";
import { DomCard } from "../screens/home2/DomCard.jsx";
import { WidgetGrid } from "../screens/home2/WidgetGrid.jsx";
import { Go, Moon, Night, Row, Sec } from "./kit.jsx";
import { faceUrl } from "./face.js";

function Num({ id, label, value, onClick }) {
  return (
    <button type="button" id={id} onClick={onClick} className="dk-press group flex min-w-0 flex-col border-t border-line pt-3 pb-4 text-left">
      <NumberTicker value={value} className="text-[42px] leading-[1.1] font-light tracking-[-0.05em] tabular-nums" />
      <span className="flex items-center gap-1 text-sm text-sub">{label}<Go /></span>
    </button>);
}
function FirstSteps({ get }) {
  const L = [get ? "위의 ‘받고 켜기’를 눌러요" : "이 창을 닫고 평소처럼 채팅해요", get ? "평소처럼 채팅해요" : "AI가 답하면 알아서 기억해요", "여기로 돌아오면 기억한 내용이 보여요"];
  return <Sec title="이렇게 쓰면 돼요" className="h-full overflow-y-auto"><ol className="flex flex-col">{L.map((t, i) => <li key={i} className="flex list-none min-h-14 items-center gap-4 border-t border-line text-base first:border-t-0"><Moon v={i / 2} size={26} /><span>{t}</span></li>)}</ol></Sec>;
}
function Shortcuts({ items, flat, onFlat, lite, hint }) {
  return (
    <div className="flex h-full flex-col">
      <header className="flex min-h-11 items-center justify-between gap-3"><h2 className="text-[21px] font-semibold tracking-[-0.03em]">바로가기</h2>
        <Button size="sm" variant={hint ? "secondary" : "ghost"} id="rb-home-flat" className={hint ? "dk-nudge" : ""} title={flat ? "입체 카드로 바꿔요" : "움직임 없는 가벼운 카드로 바꿔요. 폰이 느릴 때 좋아요"} onClick={() => onFlat(!flat)}>{flat ? <><Layers />3D로 보기</> : <><LayoutGrid />{hint ? "느리면 2D로 보기" : "2D로 보기"}</>}</Button></header>
      {flat ? <div role="group" aria-label="바로가기" className="@container flex flex-1 flex-col pt-2"><div className="grid flex-1 auto-rows-fr grid-cols-2 gap-2.5 @xl:grid-cols-3">
        {items.map((it, i) => <Night as="button" key={it.id} id={it.id} onClick={it.onClick} className={cn("dk-press flex min-h-24 items-end gap-3 p-4", i === items.length - 1 && items.length % 2 && "col-span-2 @xl:col-span-1")}>
          <span className="absolute top-3.5 right-3.5"><Moon v={it.moon} size={34} /></span><span className="min-w-0"><b className="block text-base font-semibold">{it.title}</b><span className="line-clamp-2 text-sm text-[var(--nsub)]">{it.desc}</span></span></Night>)}
      </div></div>
        : <div className="grid flex-1 place-items-center"><CoverFlow className="w-full" items={items.map((it) => ({ ...it, art: <Moon v={it.moon} size={92} className="absolute -top-1 -right-3" /> }))} start={1} lite={lite} /></div>}
    </div>);
}

export function MoonHome({ ctx, act }) {
  const [flat, setFlat] = useState(() => ctx.prefs?.ui?.homeFlat);
  const setFlatSave = (v) => { setFlat(v); ctx.prefs?.saveUi?.({ homeFlat: v })?.catch?.((e) => ctx.toast?.(`카드 모양을 저장하지 못했어요: ${e?.message ?? e}`, { error: true })); };
  const [d, setD] = useState(null), [allOn, setAllOn] = useState(null), [cards, setCards] = useState({}), [editing, setEditing] = useState(false);
  const load = () => act.data().then((x) => { setD(x); setAllOn(x.globalOn); });
  const loadCards = () => act.notices(() => loadCards()).then(setCards).catch(() => setCards({}));
  useEffect(() => { load(); loadCards(); }, []);   // eslint-disable-line
  const cur = d?.s.cur, [face, setFace] = useState(null);
  useEffect(() => { let on = true; if (cur) faceUrl(ctx, cur.chaId, cur.ci).then((u) => { if (on) setFace(u); }); return () => { on = false; }; }, [cur?.chaId]);   // eslint-disable-line
  useEffect(() => {
    if (!d) { ctx.hero?.({ eyebrow: "지금 열린 채팅", title: "", big: true }); return; }
    ctx.hero?.(cur ? { eyebrow: "지금 열린 채팅", title: cur.botName || "이름 없는 봇", sub: cur.chatName, face, big: true, phase: 1 } : { title: "Dusk Atelier", sub: "채팅을 열면 그 채팅의 기억이 여기에 보여요.", big: true, phase: 0.75 });
  }, [d, face]);   // eslint-disable-line
  const box = useRef(null), frame = useRef(null), scrollT = useRef(0), [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => { const el = frame.current; if (!el) return; const read = () => setNarrow(el.clientWidth > 0 && el.clientWidth < 640); read(); const ro = new ResizeObserver(read); ro.observe(el); return () => ro.disconnect(); }, []);
  const lite = narrow || (typeof matchMedia === "function" && matchMedia("(hover: none)").matches);
  const onScroll = (e) => { const el = frame.current; if (!el) return; ctx.headScroll?.(el); if (!lite) return; if (!scrollT.current) el.setAttribute("data-scrolling", ""); clearTimeout(scrollT.current); scrollT.current = setTimeout(() => { scrollT.current = 0; el.removeAttribute("data-scrolling"); }, 160); };
  const openPanel = (tab) => ctx.openQuick?.(true, tab);
  useEffect(() => { const f = (open, tab) => ctx.openQuick?.(open, tab); ctx.homePanel = f; return () => { if (ctx.homePanel === f) ctx.homePanel = null; }; }, [ctx]);
  useStagger(box, []);
  const kind = d?.status.kind, said = d?.recent[0], on = kind === "on" || kind === "prep";

  return (
    <div ref={frame} data-lite={lite ? "" : undefined} onScroll={onScroll} className="absolute inset-0 overflow-y-auto overscroll-contain [contain:strict]">
    <div ref={box} className="@container mx-auto w-full max-w-6xl px-[22px] pt-6 pb-8 md:px-10 md:pt-8">
      {/* 지금: 방금 떠올린 기억 + 채팅하러 가기 + 장기 기억 */}
      <section aria-label="장기 기억 상태" id="rb-home-status" data-enter="" className="grid gap-x-14 gap-y-5 @3xl:grid-cols-[1fr_minmax(280px,360px)] @3xl:items-end">
        <div className="min-w-0">
          <p className="text-sm text-sub">{act.getMemory ? "장기 기억" : said ? "최근에 기억한 일" : "장기 기억"}</p>
          {!d ? <Skeleton className="mt-2 h-8 w-4/5" /> : <p className="mt-1 text-[24px] leading-[1.35] font-medium tracking-[-0.035em] [word-break:keep-all] @3xl:text-[27px]">
            {act.getMemory ? "켜면 AI가 지난 일과 인물 관계를 기억해요." : said ? <><b className="font-semibold">{said.who}</b> {said.act}</> : d.status.text}</p>}
          {d && said && !act.getMemory ? <p className="mt-2 text-sm text-sub">{d.status.text}</p> : null}
        </div>
        <div className="flex flex-col gap-2">
          {act.getMemory ? <Button variant="primary" size="lg" id="rb-home-getmem" className="w-full" onClick={act.getMemory}>받고 켜기</Button> : d && on ? <Button variant="primary" size="lg" id="rb-home-chat" className="w-full" onClick={() => ctx.close()}>채팅하러 가기<ArrowRight /></Button> : null}
          {!act.getMemory && allOn !== null && allOn !== undefined ? <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4">
            <span className="min-w-0"><b className="block text-base font-medium">모든 채팅에서 기억하기</b>{!allOn || ctx.prefs?.advanced ? <span className="block text-sm text-sub">{allOn ? act.hint.on : act.hint.off}</span> : null}</span>
            <Switch checked={allOn} aria-label="장기 기억 (모든 채팅)" onCheckedChange={async (v) => { setAllOn(v); const ok = await act.setAll(d.s, v); if (!ok) setAllOn(!v); load(); }} /></label> : null}
        </div>
      </section>

      {cards.top ? <div className="mt-6"><DomCard key={cards.top.id + (cards.top.textContent.length)} el={cards.top} /></div> : null}
      {editing ? <p role="status" className="mt-5 rounded-[22px] bg-accent-soft px-5 py-4 text-sm animate-[dk-pop-in_260ms_var(--ease-pop)]">위젯 위 손잡이를 끌어 자리를 옮겨요. 마우스로는 위젯 아무 데나 끌어도 돼요. 놓으면 바로 저장돼요.</p> : null}

      <div className="mt-7"><WidgetGrid grid={act.grid} editing={editing} widgets={[
        { id: "sc", name: "바로가기", node: <Shortcuts flat={!!flat} onFlat={setFlatSave} lite={lite} hint={lite && flat === undefined} items={[
          { id: "rb-home-import", icon: <Upload />, moon: 0, title: "가져오기", desc: "봇·모듈·파일 가져오기", onClick: () => ctx.legacy.open() },
          { id: "rb-home-memory", icon: <Brain />, moon: 0.75, title: "기억", desc: "장기 기억·기억 카드·코코아", onClick: () => act.openSection("memory") },
          ...(act.manageLive ? [{ id: "rb-home-manage", icon: <Layers />, moon: 0.5, title: "관리", desc: "캐릭터·모듈·플러그인", onClick: () => act.openSection("manage") }] : []),
          { id: "rb-home-work", icon: <Wrench />, moon: 0.25, title: "작업실", desc: "AI로 만들기·꾸미기·도구", onClick: () => act.openSection("work") },
          { id: "rb-home-bug", icon: <Bug />, moon: 1, title: "버그 신고 · 기능 건의", desc: "보낼 내용은 먼저 보여 드려요", onClick: () => act.bug() },
        ]} /> },
        ...(d?.nums ? [{ id: "nums", name: "이 채팅 숫자", node: !(d.nums.n1 || d.nums.n2 || d.nums.n3 || d.nums.n4) ? <FirstSteps get={!!act.getMemory} /> : (
          <Sec title="이 채팅에서" className="@container h-full"><div className="grid grid-cols-2 gap-x-5 @xl:grid-cols-4">
            <Num id="rb-home-n1" label="저장된 기억" value={d.nums.n1} onClick={() => act.openMem("story")} />
            <Num id="rb-home-n2" label="방금 알려 준 기억" value={d.nums.n2} onClick={() => act.openMem("story")} />
            <Num id="rb-home-n3" label="기억하는 사람" value={d.nums.n3} onClick={() => act.openMem("people")} />
            <Num id="rb-home-n4" label="안 풀린 이야기" value={d.nums.n4} onClick={() => act.openMem("open")} />
          </div></Sec>) }] : []),
        ...(cards.disc ? [{ id: "disc", name: "추천", node: <DomCard key={cards.disc.dataset.discover} el={cards.disc} /> }] : []),
        { id: "rec", name: "최근 기록", node: (
          <Sec title="최근 기록" className="h-full" more={d?.recent.length ? "모두 보기" : null} moreId="rb-home-recall" onMore={() => act.openMem("story")}>
            {!d ? <Skeleton className="h-4 w-4/5" /> : d.recent.length ? <ul className="flex flex-col">{d.recent.map((r, i) => (
              <li key={i} className="list-none border-t border-line first:border-t-0"><button type="button" onClick={() => act.openWiki(d, r.who)} className="dk-press flex min-h-13 w-full items-center gap-3 py-2.5 text-left"><span className="min-w-0 flex-1 text-base"><b className="font-semibold">{r.who}</b> {r.act}</span><small className="shrink-0 text-sm tabular-nums text-sub">{act.hhmm(r.ms)}</small><Go /></button></li>))}</ul>
              : <EmptyState title="아직 기록이 없어요" desc="채팅을 이어 가면 여기에 쌓여요." />}
          </Sec>) },
        { id: "cont", name: "이어서 하기", node: (
          <Sec title="이어서 하기" className="h-full"><div className="flex flex-wrap gap-2.5 pt-1">
            {(d?.whoRecent ?? []).map((n) => <Button key={n} onClick={() => act.openWiki(d, n)}>{n} 인물 위키</Button>)}
            {d?.canAnalyze ? <Button id="rb-home-analyze" onClick={() => act.openAnalyze()}>지난 대화 분석</Button> : null}
            <Button id="rb-home-import2" onClick={() => ctx.legacy.open()}>봇·모듈 가져오기</Button>
            {act.provider ? <Button id="rb-home-prov" onClick={() => ctx.go("provider")}><Network />AI 연결·캐시 설정</Button> : null}
          </div></Sec>) },
      ]} /></div>

      <footer className={cn("mt-8 flex flex-wrap gap-2", narrow && "pb-28")} data-enter="">
        <Button variant={editing ? "primary" : "secondary"} id="rb-home-edit" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>{editing ? <><Check />다 했어요</> : <><LayoutGrid />홈 꾸미기</>}</Button>
        <Button variant="ghost" id="rb-home-tour" onClick={() => act.tour()}><CircleHelp />처음 둘러보기</Button>
        <Button variant="ghost" onClick={() => act.changelog()}><History />v{ctx.version} 새로 바뀐 점</Button>
      </footer>

      {editing || narrow ? null : <PullTab id="rb-home-pull" side="right" label="빠른 설정" short="" onOpen={() => openPanel()} />}
    </div>
    </div>);
}
