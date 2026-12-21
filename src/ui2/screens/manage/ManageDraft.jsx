/** @jsxRuntime automatic */
// 홈 › 관리 시안(12-21): 관리 개요 · 캐릭터 · 모듈 · 플러그인을 메인 홈 결(회색 + 포인트 한 색, 흰 카드 24px)로.
//   처음 보는 사람이 화면을 열자마자 '무엇을 하는 곳이고 무엇부터 누르면 되는지' 알게 하는 것이 목표.
//   원래 화면(addons/manage, src/ui/screens/characters.js·modules.js·plugins.js)의 정보·단추를 빠짐없이 옮긴다.
//   지금은 미리보기 전용 시안: 값은 예시이고 단추는 눌러도 알림만 띄운다(승인 뒤 실제 값에 잇는다).
import { useEffect, useMemo, useRef, useState } from "react";
import { Users, Package, Puzzle, CloudDownload, Search, Sparkles, Plus, Upload, ChevronRight, ChevronDown, Ellipsis, Folder, ArrowUpDown, LayoutGrid, List, Pencil, Image, Trash2, Download, Code, RotateCcw, GripVertical, RefreshCw, Settings2, Database, ShieldCheck, Copy, Palette, Link2, History, BookOpen, Regex, Zap, Wrench, Check, X, Layers, Lightbulb, FileCode } from "lucide-react";
import { Badge, Button, Card, Drawer, Switch, NumberTicker, toast, cn } from "../../../../ui-kit/index.js";

// ───── 예시 값(시안 전용) ─────
const CHARS = [
  { id: "c1", name: "시로코", creator: "me", folder: "학원물", lore: 24, assets: 6, chats: 3, mods: ["기본 문체", "상태창 HUD"], now: true, hue: 210, when: "12-19 수정",
    log: [["업데이트", "v1.2 받음 · 로어북 3개 바뀜", "12-19"], ["편집", "첫 메시지 고침", "12-18"], ["가져옴", "파일에서", "12-10"]] },
  { id: "c2", name: "호시노", creator: "me", folder: "학원물", lore: 12, assets: 2, chats: 1, mods: ["기본 문체"], hue: 330, when: "12-17 수정", log: [["가져옴", "파일에서", "12-15"]] },
  { id: "c3", name: "이브", creator: "리스 마켓", folder: "판타지", lore: 41, assets: 18, chats: 7, mods: [], hue: 150, upd: true, when: "12-02 수정", log: [["가져옴", "ProtLink+ 링크에서", "12-02"]] },
  { id: "c4", name: "루나", creator: "", folder: "", lore: 0, assets: 0, chats: 0, mods: [], hue: 40, when: "오늘 만듦", log: [] }
];
const FOLDERS = [["학원물", "bg-sky-400"], ["판타지", "bg-emerald-400"]];
const MODS = [
  { id: "m1", name: "기본 문체", desc: "문장 길이·말투를 고르게 맞추는 로어북", on: true, lore: 8, regex: 3, trigger: 0, assets: 0, link: "전역", folder: "문체", log: [["편집", "로어북 1개 추가", "12-20"]] },
  { id: "m2", name: "상태창 HUD", desc: "응답 아래 호감도·시간을 보여 주는 정규식·트리거", on: true, lore: 0, regex: 5, trigger: 2, assets: 4, link: "시로코", folder: "화면", log: [["업데이트", "v0.4 받음", "12-16"]] },
  { id: "m3", name: "날씨·시간", desc: "계절·날씨 설정 모음", on: false, lore: 12, regex: 0, trigger: 1, assets: 0, link: "꺼짐", folder: "문체", log: [] },
  { id: "m4", name: "번역 보조", desc: "영문 응답을 한국어로 다듬는 정규식", on: false, lore: 0, regex: 2, trigger: 0, assets: 0, link: "꺼짐", folder: "", log: [] }
];
const PLUGS = [
  { id: "p1", name: "Dusk Atelier", ver: "2.4.73", cat: "UI", on: true, by: "Pyser08" },
  { id: "p2", name: "번역기 플러스", ver: "1.3.0", latest: "1.4.0", cat: "번역", on: true, by: "dev-k" },
  { id: "p3", name: "자동 요약", ver: "0.9.2", cat: "", on: false, by: "" }
];
const say = (t) => toast?.(`${t} · 시안이라 아직 동작하지 않아요`);
const useNarrow = (ref, w = 900) => {
  const [n, setN] = useState(false);
  useEffect(() => { const el = ref.current; if (!el || typeof ResizeObserver !== "function") return; const ro = new ResizeObserver(([e]) => setN(e.contentRect.width < w)); ro.observe(el); return () => ro.disconnect(); }, [ref, w]);
  return n;
};

// ───── 공통 조각 ─────
const Frame = ({ children, wide }) => <div className={cn("@container mx-auto flex w-full flex-col gap-5 overflow-x-clip px-1 pt-2 pb-10 md:p-8", wide ? "max-w-7xl" : "max-w-6xl")}>{children}</div>;

// 화면 머리: 아이콘 · 제목 · 한 줄 뜻 · 오른쪽 주된 단추 · 접는 '이럴 때 / 처음이라면'(기억 창 머리와 같은 결)
function Head({ id, I, title, sub, when, help = [], right }) {
  const key = `dusk:intro-fold:man-${id}`;
  const [open, setOpen] = useState(() => { try { return globalThis.localStorage?.getItem(key) !== "0"; } catch { return true; } });
  const toggle = () => setOpen((v) => { try { globalThis.localStorage?.setItem(key, v ? "0" : "1"); } catch {} return !v; });
  return (
    <header className="relative isolate flex flex-col gap-3 px-1" data-enter="">
      <span className="dk-aura" aria-hidden="true" />
      <div className="flex flex-wrap items-center gap-3">
        <span className="dk-ico grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--d-surface)] text-accent shadow-card ring-1 ring-inset ring-accent/25 [&_svg]:size-6"><I /></span>
        <div className="min-w-0 flex-1"><h1 className="text-xl font-extrabold tracking-[-0.03em]">{title}</h1><p className="text-[13px] text-sub">{sub}</p></div>
        {help.length ? <button type="button" onClick={toggle} aria-expanded={open} className="dk-press inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--d-surface)] px-3 py-1.5 text-xs font-semibold text-sub shadow-card ring-1 ring-inset ring-line hover:text-accent">
          <Lightbulb className="size-3.5" />{open ? "사용법 접기" : "사용법 보기"}<ChevronDown className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")} /></button> : null}
        {right ? <div className="flex w-full flex-wrap gap-2 @2xl:w-auto">{right}</div> : null}
      </div>
      {open && help.length ? (
        <div className="grid gap-3 rounded-[22px] border border-line bg-[var(--d-surface)] p-4 shadow-card animate-[dk-rise_320ms_var(--ease-out)_both] @2xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @2xl:gap-5">
          <div className="min-w-0"><b className="text-[13px]">이럴 때 열어요</b><p className="mt-0.5 text-[12.5px] leading-snug text-sub">{when}</p></div>
          <div className="min-w-0"><b className="text-[13px]">처음이라면 이렇게 써요</b>
            <ol className="mt-1 flex flex-col gap-1.5">{help.map((t, i) => <li key={i} className="flex list-none items-start gap-2 text-[12.5px] leading-snug text-sub"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">{i + 1}</span><span className="min-w-0">{t}</span></li>)}</ol></div>
        </div>) : null}
    </header>);
}

// 작은 메뉴(⋯): 원래 화면의 더 보기 메뉴 항목을 그대로. 위험한 항목은 맨 아래 빨간 글씨
function Menu({ items, label = "더 보기", className }) {
  const [open, setOpen] = useState(false);
  const me = useRef(null);
  useEffect(() => { if (!open) return; const off = (e) => { if (!me.current?.contains(e.composedPath?.()[0] ?? e.target)) setOpen(false); }; const r = me.current?.getRootNode?.() ?? document; r.addEventListener("pointerdown", off); return () => r.removeEventListener("pointerdown", off); }, [open]);
  return (
    <span ref={me} className={cn("relative", className)}>
      <Button size="icon" variant="ghost" aria-label={label} aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}><Ellipsis /></Button>
      {open ? <div role="menu" className="absolute right-0 z-30 mt-1 flex min-w-52 flex-col rounded-2xl border border-line bg-[var(--d-surface)] p-1.5 shadow-[0_18px_40px_-16px_rgb(0_0_0/0.35)] animate-[dk-rise_200ms_var(--ease-out)_both]">
        {items.map((it, i) => it === "-" ? <i key={i} className="my-1 h-px bg-line" /> : (
          <button key={it[0]} type="button" role="menuitem" onClick={(e) => { e.stopPropagation(); setOpen(false); say(it[0]); }}
            className={cn("flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] hover:bg-raised", it[2] ? "text-bad" : "text-[var(--d-text)]")}>
            {it[1] ? <span className="text-faint [&_svg]:size-4">{it[1]}</span> : null}{it[0]}</button>))}
      </div> : null}
    </span>);
}

function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-[var(--d-surface)] px-4 py-2 shadow-card focus-within:ring-[3px] focus-within:ring-accent/25">
      <Search className="size-4 shrink-0 text-faint" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint" />
      {value ? <button type="button" aria-label="지우기" onClick={() => onChange("")} className="text-faint hover:text-[var(--d-text)]"><X className="size-4" /></button> : null}
    </label>);
}
const Chip = ({ on, children, onClick }) => <button type="button" onClick={onClick} aria-pressed={on} className={cn("dk-press inline-flex h-8 items-center gap-1 rounded-full px-3 text-[13px] font-semibold ring-1 ring-inset transition-colors", on ? "bg-accent text-[var(--d-accent-ink)] ring-transparent" : "bg-[var(--d-surface)] text-sub ring-line hover:text-[var(--d-text)]")}>{children}</button>;
// 큰 '이것/저것' 고르기(모듈/모듈 병합, 플러그인 네 칸): 이름 아래 한 줄 뜻
function Seg({ items, value, onChange }) {
  return (
    <div role="tablist" className="grid gap-1 rounded-[20px] bg-raised/70 p-1 ring-1 ring-inset ring-line" style={{ gridTemplateColumns: `repeat(${items.length},minmax(0,1fr))` }}>
      {items.map(([id, l, x, I]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          className={cn("dk-press flex min-w-0 flex-col items-center gap-0.5 rounded-2xl px-2 py-2 text-center transition-[background,box-shadow]", value === id ? "bg-[var(--d-surface)] shadow-card" : "hover:bg-[var(--d-surface)]/50")}>
          <b className={cn("flex items-center gap-1.5 text-[13.5px]", value === id ? "text-accent" : "text-sub")}>{I ? <I className="size-4" /> : null}{l}</b>
          {x ? <span className="hidden truncate text-[11px] text-faint @xl:block">{x}</span> : null}
        </button>))}
    </div>);
}
// 숫자 칸: 큰 숫자 + 이름 + 무엇을 센 것인지
const Stat = ({ k, n, x, I }) => (
  <div className="flex flex-col gap-0.5 rounded-2xl bg-raised/60 px-3 py-2.5 ring-1 ring-inset ring-line">
    <span className="flex items-center gap-1.5 text-[12px] font-semibold text-sub">{I ? <I className="size-3.5 text-faint" /> : null}{k}</span>
    <b className="text-[22px] font-extrabold leading-none tracking-[-0.03em] tabular-nums"><NumberTicker value={n} /></b>
    <span className="text-[11px] text-faint">{x}</span>
  </div>);
const Group = ({ t, children, tone }) => <div className="flex flex-col gap-1.5"><p className={cn("px-1 text-[11.5px] font-bold", tone === "bad" ? "text-bad" : "text-faint")}>{t}</p><div className="flex flex-wrap gap-2">{children}</div></div>;
const Face = ({ c, size = "lg" }) => (
  <span aria-hidden="true" className={cn("grid shrink-0 place-items-center overflow-hidden font-extrabold text-white", size === "lg" ? "aspect-[5/4] w-full rounded-[16px] text-3xl" : "size-12 rounded-2xl text-lg")}
    style={{ background: `linear-gradient(150deg,hsl(${c.hue} 70% 72%),hsl(${(c.hue + 40) % 360} 60% 52%))` }}>{c.name.slice(0, 1)}</span>);
const Timeline = ({ log }) => log.length ? (
  <ol className="relative flex flex-col before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-line">{log.map(([k, t, d], i) => (
    <li key={i} className="relative flex list-none items-baseline gap-2 py-1.5 pl-5"><i aria-hidden="true" className={cn("absolute top-[11px] left-0 size-[11px] rounded-full ring-[3px] ring-[var(--d-surface)]", i ? "bg-faint/40" : "bg-accent")} />
      <span className="min-w-0 flex-1 text-[13px]"><b>{k}</b> <span className="text-sub">{t}</span></span><small className="shrink-0 text-[11px] tabular-nums text-faint">{d}</small></li>))}</ol>)
  : <p className="rounded-2xl bg-raised/50 px-3 py-3 text-center text-[12.5px] text-sub ring-1 ring-inset ring-line">아직 기록이 없어요. 업데이트하거나 편집하면 쌓여요.</p>;
// 오른쪽 자세히(폰은 아래에서 올라오는 판)
function Side({ narrow, open, onClose, children, empty, title }) {
  if (!narrow) return <aside className="sticky top-3 flex max-h-[calc(100dvh-120px)] flex-col gap-4 overflow-y-auto rounded-[24px] border border-line bg-[var(--d-surface)] p-5 shadow-card animate-[dk-rise_360ms_var(--ease-out)_both]">{children ?? <p className="py-16 text-center text-sm text-sub">{empty}</p>}</aside>;
  return <Drawer side="bottom" open={!!open} onOpenChange={(v) => { if (!v) onClose(); }} title={title ?? "자세히"}><div className="flex flex-col gap-4 pb-24">{children}</div></Drawer>;
}

// ───── 1. 관리 개요 ─────
const HUB = [
  { id: "characters", I: Users, label: "캐릭터", n: CHARS.length, unit: "명", desc: "대화 상대인 봇 카드를 폴더로 정리하고 고쳐요.", when: "봇이 많아져 찾기 힘들 때, 봇을 고치거나 새로 만들 때" },
  { id: "modules", I: Package, label: "모듈", n: MODS.length, unit: "개", desc: "여러 봇에 함께 붙이는 로어북·정규식 묶음을 켜고 꺼요.", when: "문체·상태창 같은 묶음을 여러 봇에 같이 쓰고 싶을 때" },
  { id: "plugins", I: Puzzle, label: "플러그인", n: PLUGS.length, unit: "개", desc: "리스에 기능을 더하는 플러그인을 모아 보고 업데이트해요.", when: "설치한 플러그인에 새 버전이 있는지 볼 때", badge: "새 버전 1" },
  { id: "protlink", I: CloudDownload, label: "ProtLink+", n: 3, unit: "개", desc: "Proton Drive 링크를 이어 두고 새 파일을 받아요.", when: "제작자가 드라이브에 올린 새 버전을 받고 싶을 때", badge: "새 파일 1" }
];
const WORDS = [[Users, "캐릭터", "대화 상대가 되는 봇 카드예요. 로어북·에셋·채팅이 안에 들어 있어요."], [Package, "모듈", "여러 봇에 같이 붙이는 로어북·정규식·트리거 묶음이에요."], [Puzzle, "플러그인", "리스 자체에 기능을 더하는 작은 프로그램이에요."]];
function ManHub({ go }) {
  const [q, setQ] = useState("");
  const hits = useMemo(() => { const s = q.trim().toLowerCase(); if (!s) return []; const all = [...CHARS.map((c) => ["characters", c.name, c.creator ? `제작자 ${c.creator}` : ""]), ...MODS.map((m) => ["modules", m.name, m.desc]), ...PLUGS.map((p) => ["plugins", p.name, `v${p.ver}`])]; return all.filter(([, n, d]) => `${n} ${d}`.toLowerCase().includes(s)); }, [q]);
  const KIND = { characters: ["캐릭터", Users], modules: ["모듈", Package], plugins: ["플러그인", Puzzle] };
  return (
    <Frame>
      <header className="relative isolate flex items-end justify-between gap-3 px-1" data-enter=""><span className="dk-aura" aria-hidden="true" />
        <div><h1 className="text-xl font-extrabold tracking-[-0.03em]">관리</h1><p className="mt-1 text-sm text-sub">가지고 있는 봇·모듈·플러그인을 한곳에서 정리하는 곳이에요.</p></div>
        <p className="shrink-0 text-xs text-faint">기능 {HUB.length}가지</p></header>

      <div className="flex flex-col gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="캐릭터·모듈·플러그인 한 번에 찾기" />
        {q.trim() ? <Card className="rounded-[22px] p-1.5 animate-[dk-rise_220ms_var(--ease-out)_both]">{hits.length ? hits.slice(0, 30).map(([k, n, d]) => { const [kl, KI] = KIND[k]; return (
          <button key={k + n} type="button" onClick={() => go(k)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left hover:bg-raised">
            <span className="grid size-8 place-items-center rounded-lg bg-raised text-sub [&_svg]:size-4"><KI /></span>
            <span className="min-w-0 flex-1"><b className="block truncate text-sm">{n}</b>{d ? <small className="block truncate text-xs text-faint">{d}</small> : null}</span>
            <Badge>{kl}</Badge><ChevronRight className="size-4 text-faint" /></button>); }) : <p className="px-3 py-3 text-sm text-sub">찾는 항목이 없어요.</p>}</Card> : null}
      </div>

      <section aria-label="관리 기능" className="flex flex-col gap-3">
        <div className="flex items-end gap-3 px-1"><div><h2 className="text-lg font-extrabold tracking-[-0.03em]">어디로 갈까요?</h2><p className="text-xs text-faint">칸을 누르면 그 기능으로 들어가요</p></div><i className="mb-2 h-px flex-1 bg-line" /></div>
        <div className="grid gap-2.5 @2xl:grid-cols-2 @4xl:grid-cols-4">{HUB.map((t, k) => (
          <button key={t.id} type="button" data-tab={t.id} aria-label={`${t.label} 열기`} onClick={() => go(t.id)}
            className="rb-hubrow dk-press dk-lift dk-spot group relative isolate flex flex-col gap-2.5 overflow-hidden rounded-[22px] border border-line bg-[var(--d-surface)] p-4 text-left shadow-card hover:border-faint/50 animate-[dk-rise_420ms_var(--ease-out)_both]" style={{ animationDelay: `${60 + k * 50}ms` }}>
            <span aria-hidden="true" className="pointer-events-none absolute -top-5 -right-5 -z-10 text-line transition-transform duration-500 [transition-timing-function:var(--ease-pop)] group-hover:-translate-y-1 group-hover:scale-110 [&_svg]:size-24 [&_svg]:stroke-[1.2]"><t.I /></span>
            <span className="flex items-center gap-2.5"><span className="dk-ico grid size-11 place-items-center rounded-xl bg-raised text-sub ring-1 ring-inset ring-line transition-colors group-hover:text-accent [&_svg]:size-5"><t.I /></span>
              <b className="min-w-0 text-[16px] font-extrabold tracking-[-0.02em]">{t.label}</b></span>
            <span className="flex items-end justify-between gap-2"><span className="text-[30px] font-extrabold leading-none tracking-[-0.04em] tabular-nums"><NumberTicker value={t.n} /><small className="ml-0.5 text-sm font-semibold text-sub">{t.unit}</small></span>
              {t.badge ? <Badge tone="accent" className="mb-0.5 whitespace-nowrap">{t.badge}</Badge> : null}</span>
            <span className="text-[13px] leading-snug text-sub">{t.desc}</span>
            <span className="text-[12px] leading-snug text-faint"><b className="font-semibold text-sub">이럴 때</b> · {t.when}</span>
            <span className="mt-auto inline-flex w-full items-center justify-center gap-1 rounded-full bg-raised px-3 py-1.5 text-[13px] font-bold ring-1 ring-inset ring-line transition-colors group-hover:bg-accent group-hover:text-[var(--d-accent-ink)] group-hover:ring-transparent">열기<ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
          </button>))}</div>
      </section>

      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <section aria-label="말 뜻" className="rounded-[24px] border border-line bg-[var(--d-surface)] p-5 shadow-card animate-[dk-rise_420ms_var(--ease-out)_both]" style={{ animationDelay: "260ms" }}>
          <h2 className="text-sm font-bold">처음이라면, 세 가지 말부터</h2><p className="text-xs text-faint">관리에서 다루는 것은 이 셋이에요</p>
          <ul className="mt-3 flex flex-col gap-2">{WORDS.map(([I, k, x]) => (
            <li key={k} className="flex list-none items-start gap-3 rounded-2xl bg-raised/50 px-3 py-2.5 ring-1 ring-inset ring-line">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent [&_svg]:size-4"><I /></span>
              <span className="min-w-0"><b className="text-[14px]">{k}</b><span className="block text-[12.5px] leading-snug text-sub">{x}</span></span></li>))}</ul>
        </section>
        <section aria-label="바로 하기" className="rounded-[24px] border border-line bg-[var(--d-surface)] p-5 shadow-card animate-[dk-rise_420ms_var(--ease-out)_both]" style={{ animationDelay: "320ms" }}>
          <h2 className="text-sm font-bold">자주 하는 일</h2><p className="text-xs text-faint">누르면 그 화면에서 바로 시작해요</p>
          <div className="mt-3 grid gap-2 @md:grid-cols-2">
            {[[Sparkles, "AI로 봇 만들기", "말로 설명하면 봇을 만들어요", "characters", true], [Plus, "새 봇", "빈 봇에서 직접 시작", "characters"], [Upload, "모듈 파일 가져오기", ".risum 파일을 넣어요", "modules"], [RefreshCw, "플러그인 업데이트 확인", "새 버전을 찾아봐요", "plugins"]].map(([I, t, x, to, main]) => (
              <button key={t} type="button" onClick={() => go(to)} className={cn("dk-press dk-lift flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left ring-1 ring-inset", main ? "bg-accent-soft/60 ring-accent/25" : "bg-raised/50 ring-line hover:ring-faint/40")}>
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-4", main ? "bg-accent text-[var(--d-accent-ink)]" : "bg-[var(--d-surface)] text-sub ring-1 ring-inset ring-line")}><I /></span>
                <span className="min-w-0"><b className="block text-[13.5px]">{t}</b><span className="block text-[12px] text-faint">{x}</span></span></button>))}
          </div>
        </section>
      </div>
    </Frame>);
}

// ───── 2. 캐릭터 ─────
const CHAR_MENU = [["AI로 다듬기", <Sparkles />], ["에셋 관리", <Image />], ["폴더로 옮기기", <Folder />], ["이름 바꾸기", <Pencil />], ["기록 보기", <History />], ["내 수정 내보내기", <Download />], ["다른 봇에서 가져오기·합치기", <Layers />], "-", ["위로", null], ["아래로", null]];
function Chars() {
  const box = useRef(null), narrow = useNarrow(box);
  const [q, setQ] = useState(""), [sel, setSel] = useState(narrow ? null : "c1"), [open, setOpen] = useState(false), [size, setSize] = useState(1), [grid, setGrid] = useState(true);
  const list = CHARS.filter((c) => `${c.name} ${c.creator}`.toLowerCase().includes(q.trim().toLowerCase()));
  const c = CHARS.find((x) => x.id === sel);
  const groups = [...FOLDERS.map(([f, dot]) => [f, dot, list.filter((x) => x.folder === f)]), ["폴더 없음", "bg-faint/40", list.filter((x) => !x.folder)]].filter((g) => g[2].length);
  const pick = (id) => { setSel(id); setOpen(true); };
  const cols = ["grid-cols-3 @lg:grid-cols-4 @2xl:grid-cols-5 @4xl:grid-cols-6", "grid-cols-2 @lg:grid-cols-3 @2xl:grid-cols-4 @4xl:grid-cols-5", "grid-cols-2 @2xl:grid-cols-3"][size];
  const detail = c ? <>
    <div className="flex items-center gap-3"><Face c={c} size="sm" />
      <div className="min-w-0 flex-1"><p className="text-xs text-faint">{c.creator ? `제작자 ${c.creator}` : "제작자 없음"} · {c.when}</p><h2 className="truncate text-lg font-extrabold">{c.name}</h2></div>
      {c.now ? <Badge tone="ok">지금 채팅</Badge> : null}</div>
    {c.upd ? <div className="flex items-center gap-2 rounded-2xl bg-accent-soft/60 px-3 py-2 text-[13px] ring-1 ring-inset ring-accent/25"><CloudDownload className="size-4 text-accent" /><span className="flex-1">새 버전이 올라왔어요</span><Button size="sm" variant="primary" onClick={() => say("업데이트 가져오기")}>받기</Button></div> : null}
    <div className="grid grid-cols-2 gap-2">
      <Stat k="로어북" n={c.lore} x="봇이 아는 설정 항목" I={BookOpen} /><Stat k="에셋" n={c.assets} x="이미지·소리 파일" I={Image} />
      <Stat k="채팅" n={c.chats} x="이 봇과 나눈 대화" I={History} /><Stat k="연결 모듈" n={c.mods.length} x="같이 쓰는 모듈" I={Package} /></div>
    <div><p className="mb-1.5 text-[12.5px] font-bold">연결된 모듈</p>{c.mods.length ? <div className="flex flex-wrap gap-1.5">{c.mods.map((m) => <Badge key={m} className="h-6 px-2.5"><Package className="size-3" />{m}</Badge>)}</div> : <p className="rounded-2xl bg-raised/50 px-3 py-2.5 text-[12.5px] text-sub ring-1 ring-inset ring-line">연결된 모듈이 없어요.</p>}</div>
    <div><div className="mb-1 flex items-center justify-between"><p className="text-[12.5px] font-bold">버전 타임라인</p><Button size="sm" variant="link" onClick={() => say("전체 보기")}>전체 보기</Button></div><Timeline log={c.log} /></div>
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <Group t="고치기"><Button variant="primary" onClick={() => say("편집")}><Pencil />편집</Button><Button onClick={() => say("에셋")}><Image />에셋</Button></Group>
      <Group t="새 버전 받기"><Button onClick={() => say("업데이트 가져오기")}><Upload />업데이트 가져오기</Button><Button onClick={() => say("패치 적용")}><RotateCcw />패치 적용</Button></Group>
      <Group t="제작자용"><Button variant="ghost" onClick={() => say("개발 목록에 넣기")}><Code />개발 목록에 넣기</Button><Button variant="ghost" onClick={() => say("패치 만들기")}><Code />패치 만들기</Button></Group>
      <div className="border-t border-line pt-3"><Button variant="danger" onClick={() => say("삭제")}><Trash2 />이 봇 삭제</Button></div>
    </div></> : null;
  return (
    <Frame wide>
      <i ref={box} className="block h-0 w-full" aria-hidden="true" />
      <Head id="characters" I={Users} title="캐릭터" sub="봇 카드를 폴더로 정리하고, 고치고, 새 버전을 받아요." when="봇이 많아져 찾기 힘들 때, 봇을 고치거나 새로 만들 때, 제작자가 올린 새 버전을 받을 때."
        help={["봇 카드를 누르면 오른쪽에 자세히(로어북·에셋·채팅 수, 연결된 모듈, 버전 기록)와 편집 단추가 나와요.", "폴더를 만들어 봇을 묶고, 카드를 끌어 옮겨요. 이름이나 제작자로 찾을 수 있어요.", "카드의 ⋯ 에서 'AI로 다듬기'·에셋 관리·폴더로 옮기기를 해요."]}
        right={<><Button variant="primary" onClick={() => say("AI로 봇 만들기")}><Sparkles />AI로 봇 만들기</Button><Button onClick={() => say("새 봇")}><Plus />새 봇</Button></>} />
      <div className={cn("grid items-start gap-4", !narrow && "grid-cols-[minmax(0,1fr)_340px]")}>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => say("정렬")}><ArrowUpDown />정렬 · 직접 정한 순서</Button>
            <Button size="sm" onClick={() => say("폴더")}><Folder />폴더</Button>
            <span className="flex items-center gap-1 rounded-full bg-[var(--d-surface)] p-1 ring-1 ring-inset ring-line">
              {[[true, LayoutGrid, "카드로 보기"], [false, List, "목록으로 보기"]].map(([v, I, l]) => <button key={l} type="button" aria-label={l} aria-pressed={grid === v} onClick={() => setGrid(v)} className={cn("grid size-7 place-items-center rounded-full [&_svg]:size-4", grid === v ? "bg-accent text-[var(--d-accent-ink)]" : "text-sub")}><I /></button>)}</span>
            {grid ? <span className="flex items-center gap-1 rounded-full bg-[var(--d-surface)] p-1 ring-1 ring-inset ring-line" aria-label="카드 크기">
              {["작게", "보통", "크게"].map((l, i) => <button key={l} type="button" aria-pressed={size === i} onClick={() => setSize(i)} className={cn("h-7 rounded-full px-2.5 text-[12px] font-semibold", size === i ? "bg-raised text-[var(--d-text)] ring-1 ring-inset ring-line" : "text-faint")}>{l}</button>)}</span> : null}
            <Menu label="캐릭터 더 보기" items={[["가져오기", <Upload />], ["새 폴더…", <Folder />], ["여러 개 선택하기", <Check />], ["보이는 것 모두", null]]} />
            <span className="ml-auto text-xs text-faint">캐릭터 {list.length}명</span>
          </div>
          {groups.length ? groups.map(([f, dot, xs], gi) => (
            <section key={f} className="flex flex-col gap-2.5 animate-[dk-rise_380ms_var(--ease-out)_both]" style={{ animationDelay: `${gi * 60}ms` }}>
              <div className="flex items-center gap-2 px-1"><span className={cn("size-2.5 rounded-full", dot)} /><b className="text-[13.5px]">{f}</b><span className="text-xs text-faint">{xs.length}명</span><i className="h-px flex-1 bg-line" />
                {f !== "폴더 없음" ? <Menu label={`${f} 폴더 메뉴`} items={[["폴더 이름", <Pencil />], ["폴더 색", <Palette />], ["위로", null], ["아래로", null], "-", ["폴더 삭제", <Trash2 />, true]]} /> : null}</div>
              {grid ? <div className={cn("grid gap-3", cols)}>{xs.map((x, i) => (
                <div key={x.id} role="button" tabIndex={0} onClick={() => pick(x.id)} onKeyDown={(e) => e.key === "Enter" && pick(x.id)} aria-pressed={sel === x.id}
                  className={cn("dk-press dk-lift group relative flex cursor-pointer flex-col gap-2 rounded-[22px] border bg-[var(--d-surface)] p-2.5 shadow-card transition-[border,box-shadow]", sel === x.id ? "border-accent ring-[3px] ring-accent/20" : "border-line hover:border-faint/50")} style={{ animationDelay: `${i * 40}ms` }}>
                  <span className="relative"><Face c={x} />
                    <span className="absolute top-2 left-2 flex gap-1">{x.now ? <Badge tone="ok" className="bg-[var(--d-surface)]/90 backdrop-blur">지금 채팅</Badge> : null}{x.upd ? <Badge tone="accent" className="bg-[var(--d-surface)]/90 backdrop-blur">새 버전</Badge> : null}</span>
                    <GripVertical aria-label="끌어서 옮기기" className="absolute top-2 right-2 size-5 rounded-md bg-[var(--d-surface)]/80 p-0.5 text-faint opacity-0 transition-opacity group-hover:opacity-100" /></span>
                  <span className="px-1"><b className="block truncate text-[14.5px]">{x.name}</b><span className="block truncate text-[11.5px] text-faint">{x.creator ? `제작자 ${x.creator}` : "제작자 없음"}</span></span>
                  <span className="truncate px-1 text-[11.5px] text-sub tabular-nums">로어 {x.lore} · 에셋 {x.assets} · 채팅 {x.chats}</span>
                  <span className="mt-auto flex items-center gap-1"><Button size="sm" className="flex-1" onClick={(e) => { e.stopPropagation(); say("편집"); }}><Pencil />편집</Button><Menu label={`${x.name} 메뉴`} items={CHAR_MENU} /></span>
                </div>))}</div>
                : <Card className="divide-y divide-line overflow-visible rounded-[22px] p-0">{xs.map((x) => (
                  <div key={x.id} role="button" tabIndex={0} onClick={() => pick(x.id)} className={cn("flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-raised/50", sel === x.id && "bg-accent-soft/40")}>
                    <GripVertical className="size-4 text-faint" /><Face c={x} size="sm" />
                    <span className="min-w-0 flex-1"><b className="flex items-center gap-1.5 truncate text-[14px]">{x.name}{x.now ? <Badge tone="ok">지금 채팅</Badge> : null}{x.upd ? <Badge tone="accent">새 버전</Badge> : null}</b><span className="block truncate text-[12px] text-faint">{x.creator ? `제작자 ${x.creator} · ` : ""}로어 {x.lore} · 에셋 {x.assets} · 채팅 {x.chats}</span></span>
                    <Button size="sm" onClick={(e) => { e.stopPropagation(); say("편집"); }}><Pencil />편집</Button><Menu label={`${x.name} 메뉴`} items={CHAR_MENU} /></div>))}</Card>}
            </section>)) : <Card className="rounded-[24px] py-10 text-center text-sm text-sub">찾는 캐릭터가 없어요.</Card>}
          <p className="px-1 text-xs text-faint">카드의 ⋯ 에서 'AI로 다듬기'·에셋 관리·폴더로 옮기기 등을 해요. 카드를 끌어 순서와 폴더를 바꿔요.</p>
        </div>
        <Side narrow={narrow} open={open && !!c} onClose={() => setOpen(false)} title="봇 자세히" empty="봇을 고르면 여기에 자세히 보여요.">{detail}</Side>
      </div>
    </Frame>);
}

// ───── 3. 모듈 ─────
const MOD_MENU = [["편집", <Pencil />], ["연결 설정…", <Link2 />], ["에셋 관리", <Image />], ["이름 바꾸기", null], ["이름 색", <Palette />], ["폴더로 옮기기", <Folder />], "-", [".risum으로 내보내기", <Download />], ["JSON 복사", <Copy />], ["내 수정만 내보내기 (.rbupatch)", null], "-", ["개발 목록에 넣기", <Code />], ["패치 만들기 (개발자)", null], ["패치 적용…", null], ["기록 보기", <History />], "-", ["삭제", <Trash2 />, true]];
function Mods() {
  const box = useRef(null), narrow = useNarrow(box);
  const [view, setView] = useState("list"), [q, setQ] = useState(""), [f, setF] = useState("all"), [on, setOn] = useState(() => Object.fromEntries(MODS.map((m) => [m.id, m.on]))), [sel, setSel] = useState(narrow ? null : "m1"), [open, setOpen] = useState(false);
  const n = { all: MODS.length, on: MODS.filter((m) => on[m.id]).length };
  const list = MODS.filter((m) => (f === "all" || (f === "on") === !!on[m.id]) && `${m.name} ${m.desc}`.toLowerCase().includes(q.trim().toLowerCase()));
  const groups = [["문체", list.filter((m) => m.folder === "문체")], ["화면", list.filter((m) => m.folder === "화면")], ["폴더 없음", list.filter((m) => !m.folder)]].filter((g) => g[1].length);
  const m = MODS.find((x) => x.id === sel);
  const parts = (x) => [["로어북", x.lore, BookOpen], ["정규식", x.regex, Regex], ["트리거", x.trigger, Zap], ["에셋", x.assets, Image]].filter((p) => p[1]);
  const pick = (id) => { setSel(id); setOpen(true); };
  const detail = m ? <>
    <div className="flex items-start gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-raised text-accent ring-1 ring-inset ring-line [&_svg]:size-6"><Package /></span>
      <div className="min-w-0 flex-1"><h2 className="text-lg font-extrabold">{m.name}</h2><p className="text-[12.5px] text-sub">{m.desc}</p></div></div>
    <div className="flex items-center gap-3 rounded-2xl bg-raised/60 px-3 py-2.5 ring-1 ring-inset ring-line"><span className="flex-1"><b className="text-[13.5px]">{on[m.id] ? "켜져 있어요" : "꺼져 있어요"}</b><span className="block text-[12px] text-faint">{on[m.id] ? `연결 · ${m.link}` : "꺼진 모듈이에요. 켜면 다시 연결할 수 있어요."}</span></span>
      <Switch checked={!!on[m.id]} onCheckedChange={(v) => setOn((o) => ({ ...o, [m.id]: v }))} aria-label={`${m.name} 켜기`} /></div>
    <div className="grid grid-cols-2 gap-2"><Stat k="로어북" n={m.lore} x="설정 항목" I={BookOpen} /><Stat k="정규식" n={m.regex} x="글을 바꾸는 규칙" I={Regex} /><Stat k="트리거" n={m.trigger} x="조건에 따라 도는 동작" I={Zap} /><Stat k="에셋" n={m.assets} x="이미지·소리" I={Image} /></div>
    <div><div className="mb-1 flex items-center justify-between"><p className="text-[12.5px] font-bold">버전 타임라인</p><Button size="sm" variant="link" onClick={() => say("전체 보기")}>전체 보기</Button></div><Timeline log={m.log} /></div>
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <Group t="고치기"><Button variant="primary" onClick={() => say("편집")}><Pencil />편집</Button><Button onClick={() => say("연결 설정")}><Link2 />어디에 켤지</Button><Button onClick={() => say("에셋 관리")}><Image />에셋 관리</Button></Group>
      <Group t="내보내기"><Button onClick={() => say(".risum으로 내보내기")}><Download />.risum으로</Button><Button onClick={() => say("JSON 복사")}><Copy />JSON 복사</Button></Group>
      <Group t="제작자용"><Button variant="ghost" onClick={() => say("개발 목록에 넣기")}><Code />개발 목록에 넣기</Button><Button variant="ghost" onClick={() => say("패치")}><Code />패치 만들기·적용</Button></Group>
      <div className="border-t border-line pt-3"><Button variant="danger" onClick={() => say("삭제")}><Trash2 />이 모듈 삭제</Button></div>
    </div></> : null;
  return (
    <Frame wide>
      <i ref={box} className="block h-0 w-full" aria-hidden="true" />
      <Head id="modules" I={Package} title="모듈" sub="여러 봇에 함께 붙이는 로어북·정규식·트리거 묶음을 켜고 끄고, 순서를 정해요." when="문체·상태창 같은 묶음을 여러 봇에 같이 쓰고 싶을 때, 받은 .risum 파일을 넣을 때."
        help={["오른쪽 스위치로 모듈을 켜고 꺼요. 어디에 켤지(전체·특정 봇)는 '어디에 켤지'에서 정해요.", "줄 어디를 잡아도 끌어서 순서를 바꿀 수 있어요.", "줄을 누르면 자세한 내용과 편집 단추가 나와요. 모듈 이름이나 로어북 키워드로 찾아요."]}
        right={<><Button variant="primary" onClick={() => say("새 모듈")}><Plus />새 모듈</Button><Button onClick={() => say("파일 가져오기")}><Upload />파일 가져오기</Button></>} />
      <Seg value={view} onChange={setView} items={[["list", "모듈", "켜고 끄고 순서 정하기", Package], ["merge", "모듈 병합", "여러 모듈 이미지를 봇처럼 맞추기", Layers]]} />
      {view === "merge" ? <Card className="flex flex-col items-center gap-2 rounded-[24px] px-6 py-10 text-center animate-[dk-rise_320ms_var(--ease-out)_both]">
        <span className="grid size-14 place-items-center rounded-full bg-accent-soft text-accent [&_svg]:size-6"><Layers /></span><b>모듈 병합은 '모듈 호환' 애드온 화면이에요</b>
        <p className="max-w-md text-[13px] text-sub">여러 모듈을 켜도 모듈 이미지가 봇 이미지처럼 나오게 맞춰요. 이 칸은 그 애드온을 다듬을 때 함께 바꿀게요.</p></Card> : <>
      <div className="flex flex-wrap items-center gap-2">
        <Chip on={f === "all"} onClick={() => setF("all")}>전체 {n.all}</Chip><Chip on={f === "on"} onClick={() => setF("on")}>켜짐 {n.on}</Chip><Chip on={f === "off"} onClick={() => setF("off")}>꺼짐 {n.all - n.on}</Chip>
        <Button size="sm" onClick={() => say("종류")}>종류<ChevronDown /></Button><Button size="sm" onClick={() => say("정렬")}><ArrowUpDown />정렬</Button><Button size="sm" onClick={() => say("폴더")}><Folder />폴더</Button>
        <Menu label="모듈 더 보기" items={[["새 폴더…", <Folder />], ["여러 개 선택하기", <Check />], ["보이는 것 모두", null]]} />
      </div>
      <div className={cn("grid items-start gap-4", !narrow && "grid-cols-[minmax(0,1fr)_340px]")}>
        <div className="flex min-w-0 flex-col gap-4">
          {groups.length ? groups.map(([g, xs], gi) => (
            <section key={g} className="flex flex-col gap-2 animate-[dk-rise_380ms_var(--ease-out)_both]" style={{ animationDelay: `${gi * 60}ms` }}>
              <div className="flex items-center gap-2 px-1"><Folder className="size-4 text-faint" /><b className="text-[13.5px]">{g}</b><span className="text-xs text-faint">{xs.length}개</span><i className="h-px flex-1 bg-line" /></div>
              <Card className="divide-y divide-line overflow-visible rounded-[22px] p-0">{xs.map((x) => (
                <div key={x.id} role="button" tabIndex={0} onClick={() => pick(x.id)} className={cn("group flex cursor-pointer items-center gap-3 px-3 py-3 transition-colors first:rounded-t-[22px] last:rounded-b-[22px] hover:bg-raised/50", sel === x.id && "bg-accent-soft/40", !on[x.id] && "opacity-70")}>
                  <GripVertical aria-label="끌어서 순서 바꾸기" className="size-4 shrink-0 text-faint" />
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset [&_svg]:size-5", on[x.id] ? "bg-accent-soft text-accent ring-accent/20" : "bg-raised text-faint ring-line")}><Package /></span>
                  <span className="min-w-0 flex-1"><b className="block truncate text-[14px]">{x.name}</b><span className="block truncate text-[12px] text-faint">{x.desc}</span>
                    <span className="mt-1 flex flex-wrap gap-1">{parts(x).map(([k, v, I]) => <span key={k} className="inline-flex items-center gap-1 rounded-full bg-raised px-1.5 py-0.5 text-[11px] text-sub tabular-nums"><I className="size-3" />{k} {v}</span>)}
                      {on[x.id] ? <span className="inline-flex items-center gap-1 rounded-full bg-ok/12 px-1.5 py-0.5 text-[11px] text-ok"><Link2 className="size-3" />연결 · {x.link}</span> : null}</span></span>
                  <span className="flex shrink-0 flex-col items-center gap-0.5" onClick={(e) => e.stopPropagation()}><Switch checked={!!on[x.id]} onCheckedChange={(v) => setOn((o) => ({ ...o, [x.id]: v }))} aria-label={`${x.name} 켜기`} /><small className={cn("text-[10.5px] font-semibold", on[x.id] ? "text-accent" : "text-faint")}>{on[x.id] ? "켜짐" : "꺼짐"}</small></span>
                  <Menu label={`${x.name} 메뉴`} items={MOD_MENU} />
                </div>))}</Card>
            </section>)) : <Card className="rounded-[24px] py-10 text-center text-sm text-sub">조건에 맞는 모듈이 없어요.</Card>}
          <p className="px-1 text-xs text-faint">줄을 끌어서 순서를 바꿔요 (Alt+↑↓) · Ctrl/⌘·Shift+클릭으로 여러 개 고르기</p>
        </div>
        <Side narrow={narrow} open={open && !!m} onClose={() => setOpen(false)} title="모듈 자세히" empty="모듈을 고르면 여기에 자세히 보여요.">{detail}</Side>
      </div></>}
    </Frame>);
}

// ───── 4. 플러그인 ─────
const PLUG_MENU = [["기본 정보", <Settings2 />], ["카테고리 지정", <Folder />], ["내보내기", <Download />], ["위로", null], ["아래로", null], "-", ["삭제", <Trash2 />, true]];
function Plugins() {
  const [tab, setTab] = useState("list"), [q, setQ] = useState(""), [on, setOn] = useState(() => Object.fromEntries(PLUGS.map((p) => [p.id, p.on])));
  const list = PLUGS.filter((p) => `${p.name} ${p.cat}`.toLowerCase().includes(q.trim().toLowerCase()));
  const cats = [...new Set(list.map((p) => p.cat || "미분류"))];
  const upd = PLUGS.filter((p) => p.latest);
  return (
    <Frame>
      <Head id="plugins" I={Puzzle} title="플러그인" sub="리스에 기능을 더하는 플러그인을 모아 보고, 새 버전이 있는지 확인해요." when="설치한 플러그인에 새 버전이 있는지 볼 때, 플러그인을 켜고 끄거나 정리할 때, 직접 만들어 볼 때."
        help={["'업데이트 확인'을 누르면 새 버전이 있는 플러그인을 위에 모아 보여 줘요.", "플러그인마다 카테고리를 붙여 묶어 볼 수 있어요.", "'만들기'에서 틀로 내 플러그인을 시작하고, '연동 설정'에서 Dusk와 이어진 플러그인의 설정을 바꿔요."]}
        right={<><Button variant="primary" onClick={() => say("업데이트 확인")}><RefreshCw />업데이트 확인</Button><Button onClick={() => say("파일에서 등록")}><Upload />파일에서 등록</Button>
          <Menu label="플러그인 더 보기" items={[["전체 백업", <Database />], ["백업 복원", <RotateCcw />], ["중복 정리", <Layers />], ["메타데이터 정리", <Wrench />]]} /></>} />
      <Seg value={tab} onChange={setTab} items={[["list", "목록", "설치한 플러그인", List], ["link", "연동 설정", "Dusk와 이어진 설정", Link2], ["make", "만들기", "새 플러그인 틀", FileCode], ["store", "저장소", "플러그인이 저장한 값", Database]]} />
      {tab === "list" ? <>
        {upd.length ? <div className="flex flex-wrap items-center gap-3 rounded-[22px] border border-accent/30 bg-[color-mix(in_srgb,var(--d-accent)_7%,var(--d-surface))] px-4 py-3 shadow-card animate-[dk-rise_320ms_var(--ease-out)_both]">
          <span className="grid size-9 place-items-center rounded-full bg-accent text-[var(--d-accent-ink)] [&_svg]:size-4"><CloudDownload /></span>
          <span className="min-w-0 flex-1"><b className="text-[14px]">새 버전이 있는 플러그인 {upd.length}개</b><span className="block text-[12px] text-sub">{upd.map((p) => `${p.name} v${p.ver} → v${p.latest}`).join(" · ")}</span></span>
          <Button size="sm" variant="primary" onClick={() => say("설치")}>받기</Button></div> : null}
        <p className="px-1 text-xs text-faint">설치된 플러그인 {PLUGS.length}개 · 위 검색창에서 이름·카테고리로 찾아요</p>
        {cats.map((cat, gi) => { const xs = list.filter((p) => (p.cat || "미분류") === cat); return (
          <section key={cat} className="flex flex-col gap-2 animate-[dk-rise_380ms_var(--ease-out)_both]" style={{ animationDelay: `${gi * 60}ms` }}>
            <div className="flex items-center gap-2 px-1"><b className="text-[13.5px]">{cat}</b><span className="text-xs text-faint">{xs.length}개</span><i className="h-px flex-1 bg-line" /></div>
            <Card className="divide-y divide-line overflow-visible rounded-[22px] p-0">{xs.map((p) => (
              <div key={p.id} className={cn("flex flex-wrap items-center gap-3 px-4 py-3", !on[p.id] && "opacity-70")}>
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-[15px] font-extrabold ring-1 ring-inset", on[p.id] ? "bg-accent-soft text-accent ring-accent/20" : "bg-raised text-faint ring-line")}>{p.name.slice(0, 1)}</span>
                <span className="min-w-0 flex-1 basis-40"><b className="flex flex-wrap items-center gap-1.5 text-[14px]">{p.name}<span className="text-[12px] font-normal tabular-nums text-faint">v{p.ver}</span>{p.latest ? <Badge tone="accent">v{p.latest} 있음</Badge> : null}</b>
                  <span className="block text-[12px] text-faint">{p.by ? `만든 사람 ${p.by}` : "만든 사람 정보 없음"}{p.cat ? ` · 카테고리: ${p.cat}` : ""}</span></span>
                <span className="flex w-full items-center justify-end gap-1.5 @xl:w-auto"><Button size="sm" variant="ghost" onClick={() => say("코드 수정")}><Code />코드 수정</Button>
                  <span className="flex flex-col items-center gap-0.5"><Switch checked={!!on[p.id]} onCheckedChange={(v) => setOn((o) => ({ ...o, [p.id]: v }))} aria-label={`${p.name} 켜기`} /><small className={cn("text-[10.5px] font-semibold", on[p.id] ? "text-accent" : "text-faint")}>{on[p.id] ? "켜짐" : "꺼짐"}</small></span>
                  <Menu label={`${p.name} 메뉴`} items={PLUG_MENU} /></span>
              </div>))}</Card>
          </section>); })}
        <p className="px-1 text-xs text-faint">플러그인은 리스가 직접 관리해요. 여기서 바꾼 내용은 리스를 새로고침하면 적용돼요.</p>
      </> : tab === "link" ? <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <Card className="flex flex-col gap-3 rounded-[24px] p-5"><div><h2 className="text-sm font-bold">DA Interop 연동</h2><p className="text-[12.5px] text-sub">DA Interop 스니펫을 넣은 플러그인은 여기에 설정 화면이 자동으로 생겨요.</p></div>
          {[["번역기 플러스", "항목 6 · 프리셋 2", "적용됨"], ["자동 요약", "항목 3", "적용 대기"]].map(([n, x, s]) => (
            <div key={n} className="flex items-center gap-3 rounded-2xl bg-raised/50 px-3 py-2.5 ring-1 ring-inset ring-line"><Puzzle className="size-4 text-faint" /><span className="min-w-0 flex-1"><b className="text-[13.5px]">{n}</b><span className="block text-[12px] text-faint">{x}</span></span>
              <Badge tone={s === "적용됨" ? "ok" : "warn"}>{s}</Badge><Button size="sm" onClick={() => say("연동 설정 열기")}>열기</Button></div>))}</Card>
        <Card className="flex flex-col gap-3 rounded-[24px] p-5"><div><h2 className="flex items-center gap-1.5 text-sm font-bold"><ShieldCheck className="size-4 text-accent" />Dusk 기능 허용</h2><p className="text-[12.5px] text-sub">다른 플러그인이 Dusk의 기억·위키·AI 기능을 쓰도록 허용한 목록이에요. 기억을 바꾸는 요청은 매번 물어요.</p></div>
          {[["번역기 플러스", true], ["unknown-tool", false]].map(([n, ok]) => (
            <div key={n} className="flex items-center gap-3 rounded-2xl bg-raised/50 px-3 py-2.5 ring-1 ring-inset ring-line"><span className="min-w-0 flex-1 text-[13.5px] font-semibold">{n}</span><Badge tone={ok ? "ok" : "bad"}>{ok ? "허용됨" : "막음"}</Badge><Button size="sm" variant="ghost" onClick={() => say(ok ? "막기" : "허용")}>{ok ? "막기" : "허용"}</Button></div>))}</Card>
      </div> : tab === "make" ? <Card className="flex flex-col gap-4 rounded-[24px] p-5">
        <div><h2 className="text-sm font-bold">내 플러그인 만들기</h2><p className="text-[12.5px] text-sub">이름을 적으면 틀이 만들어져요. 세 칸을 차례로 채운 뒤 '검사·설치'를 눌러요.</p></div>
        <ol className="grid gap-2 @2xl:grid-cols-3">{[["① 머리말", "이름·버전·설명이 들어가는 맨 윗부분"], ["② 스니펫", "Dusk와 설정을 주고받는 연동 코드(DA Interop)"], ["③ 본체", "플러그인이 실제로 하는 일"]].map(([t, x]) => (
          <li key={t} className="list-none rounded-2xl bg-raised/50 px-3 py-2.5 ring-1 ring-inset ring-line"><b className="text-[13.5px]">{t}</b><span className="block text-[12px] text-sub">{x}</span></li>))}</ol>
        <div className="grid gap-2 @2xl:grid-cols-2">{[["플러그인 이름", "my-plugin"], ["표시 이름", "Dusk Atelier에 보일 이름"], ["카테고리", "예: 번역, UI"], ["설명", "Dusk Atelier에 보일 한 줄 설명"]].map(([k, ph]) => (
          <label key={k} className="flex flex-col gap-1 text-[12.5px] font-semibold text-sub">{k}<input placeholder={ph} className="h-10 rounded-xl border border-line bg-[var(--d-surface)] px-3 text-sm font-normal text-[var(--d-text)] outline-none focus:ring-[3px] focus:ring-accent/25" /></label>))}</div>
        <div className="flex flex-wrap gap-2"><Button variant="primary" onClick={() => say("검사·설치")}><Check />검사·설치</Button><Button onClick={() => say("내려받기")}><Download />내려받기</Button><Button variant="ghost" onClick={() => say("처음부터 다시")}><RotateCcw />처음부터 다시</Button></div>
      </Card> : <Card className="flex flex-col gap-3 rounded-[24px] p-5">
        <div><h2 className="text-sm font-bold">플러그인 저장소 키 3개</h2><p className="text-[12.5px] text-sub">모든 플러그인이 함께 쓰는 저장소예요. 누르면 값을 읽어요. 다른 플러그인 값을 지우면 그 플러그인 설정이 사라질 수 있어요.</p></div>
        {[["dusk:prefs", "Dusk Atelier"], ["tr-plus:cache", "번역기 플러스"], ["summary:last", "자동 요약"]].map(([k, by]) => (
          <div key={k} className="flex items-center gap-3 rounded-2xl bg-raised/50 px-3 py-2.5 ring-1 ring-inset ring-line"><Database className="size-4 text-faint" /><span className="min-w-0 flex-1"><b className="font-mono text-[13px]">{k}</b><span className="block text-[12px] text-faint">{by}</span></span>
            <Button size="sm" variant="ghost" onClick={() => say("보기")}>보기</Button><Button size="sm" variant="ghost" className="text-bad" onClick={() => say("지우기")}>지우기</Button></div>))}
      </Card>}
    </Frame>);
}

// view: "hub" | "characters" | "modules" | "plugins"
export function ManageDraft({ view, go }) {
  return view === "characters" ? <Chars /> : view === "modules" ? <Mods /> : view === "plugins" ? <Plugins /> : <ManHub go={go} />;
}
