/** @jsxRuntime automatic */
// 새 '설정' 화면. 설정 정의 표(src/ui2/settings/defs.js)만 보고 그린다. 값은 옛 화면과 같은 곳(memory index.settings)에 같은 방식으로 저장:
// 바꾼 기록(noteEdits)·변경 이력(pushHist)까지 똑같이 남긴다. 연달아 바꾸면 0.25초 모아 한 번에 저장(옛 saveQuiet와 같음).
// 12-20 1단계(틀): 7묶음 목차 + 찾기. 폰(이 화면 너비 640px 미만)은 묶음 목록 → 눌러서 들어가기, PC는 왼쪽 목차 + 오른쪽 내용.
//   아직 옮기지 않은 칸은 묶음마다 '아직 옛 자리' 목록으로 보여 주고, 누르면 그 화면으로 간다(찾기에도 나온다).
// 2단계(12-20): 이야기 연출·채팅에 보이는 것·화면·앱 칸(ctxdefs.js, 옛 자리와 같은 저장). 찾기는 적는 대로 칸 바로 아래에 맞는 설정이 뜨고, 누르면 그 줄로 가서 반짝인다.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Brain, ChevronDown, ChevronRight, CornerDownLeft, Cpu, Dices, MessageSquare, Monitor, RotateCcw, Search, Sparkles, Zap } from "lucide-react";
import { Badge, Button, EmptyState, NumberField, Select, SettingGroup, SettingRow, Skeleton, Switch, TextField, cn, toast, useStagger } from "../../../../ui-kit/index.js";
import { DEFS, GROUPS, NEEDS_MEMORY, readDef, writeDef, isChanged } from "../../settings/defs.js";
import { ctxDefs } from "../../settings/ctxdefs.js";
import { noteEdits, DUSK_FOLLOW } from "../../../engine/defaultfollow.js";
import { pushHist } from "../../../engine/settingsutil.js";

const ICONS = { sparkles: <Sparkles />, message: <MessageSquare />, zap: <Zap />, cpu: <Cpu />, brain: <Brain />, dice: <Dices />, monitor: <Monitor /> };
const NONE = "__none";   // Radix Select는 빈 값("")을 못 쓴다 → 화면에서만 바꿔 부름

export function SettingsScreen({ ctx, actions }) {
  const M = ctx.memory, hasMem = !!M?.store;
  const [S, setS] = useState(hasMem ? null : {}), [presets, setPresets] = useState([]), [g, setG] = useState(GROUPS[0].id), [q, setQ] = useState("");
  const [opened, setOpened] = useState(false);   // 폰: 묶음 하나를 열었는지
  const queue = useRef({ list: [], timer: null });
  const load = () => (hasMem ? M.store.getIndex().then((i) => setS(i.settings)) : Promise.resolve());
  // 2단계 칸(ctxdefs): 열 때 한 번에 읽는다. X = { 칸 id: 값 }
  const CX = useMemo(() => ctxDefs(ctx), []);   // eslint-disable-line
  const [X, setX] = useState(null);
  const loadX = () => Promise.all(CX.map((d) => Promise.resolve().then(() => d.load()).catch(() => undefined))).then((vs) => setX(Object.fromEntries(CX.map((d, i) => [d.id, vs[i]]))));
  useEffect(() => { load(); loadX(); actions.serverPresets?.().then(setPresets).catch(() => {}); }, []);
  // 폰인지: 화면 크기가 아니라 이 화면(플러그인 창 안) 너비로
  const root = useRef(null), [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setNarrow(el.clientWidth > 0 && el.clientWidth < 640);
    read(); const ro = new ResizeObserver(read); ro.observe(el); return () => ro.disconnect();
  }, []);

  const save = (d, v) => {
    const next = structuredClone(S); writeDef(d, next, v); setS(next);   // 화면은 바로 바뀌고 저장은 뒤에서
    const b = queue.current; b.list.push((s) => writeDef(d, s, v)); clearTimeout(b.timer);
    b.timer = setTimeout(() => {
      const list = b.list.splice(0);
      M.store.updateIndex((i) => { const before = structuredClone(i.settings); for (const fn of list) fn(i.settings); i.settings.edited = noteEdits(before, i.settings, i.settings.edited, DUSK_FOLLOW); i.settingsHistory = pushHist(i.settingsHistory, "dusk", before, i.settings); })
        .then(() => { if (d.after === "refresh") actions.refresh?.(); })
        .catch((e) => { toast.error(`저장하지 못했어요: ${e?.message ?? e}`); load(); });
    }, 250);
  };
  const saveCx = async (d, v) => {
    const was = X?.[d.id]; setX((o) => ({ ...o, [d.id]: v }));
    try { const msg = await d.save(v); if (msg) toast(msg); if (d.reload) loadX(); }
    catch (e) { setX((o) => ({ ...o, [d.id]: was })); toast.error(`저장하지 못했어요: ${e?.message ?? e}`); }
  };
  const openCx = async (d) => {
    try { await d.open?.(X?.[d.id]); const v = await d.load(); setX((o) => ({ ...o, [d.id]: v })); }
    catch (e) { toast.error(String(e?.message ?? e)); }
  };

  const usable = (gid) => hasMem || !NEEDS_MEMORY.has(gid);
  const isCx = (d) => typeof d.load === "function";
  const ok = (d) => (isCx(d) ? true : S && usable(d.group) && (!d.show || d.show(S)));
  const ALL = useMemo(() => [...DEFS, ...CX], [CX]);
  const key = q.trim().toLowerCase();
  // 실시간 찾기: 이름·설명·작은 제목에 낱말이 든 칸, 아직 옛 자리인 칸, 묶음 이름. 위에서 8개까지
  const hits = useMemo(() => {
    if (!key) return [];
    const has = (...t) => t.some((x) => x?.toLowerCase().includes(key));
    const glabel = (id) => GROUPS.find((x) => x.id === id)?.label ?? "";
    return [
      ...ALL.filter((d) => ok(d) && has(d.title, d.desc, d.help, d.sub)).map((d) => ({ kind: "set", id: d.id, title: d.title, where: [glabel(d.group), d.sub].filter(Boolean).join(" · "), d })),
      ...GROUPS.flatMap((x) => (x.soon ?? []).filter(([t]) => has(t)).map(([t, w, tab]) => ({ kind: "soon", id: `soon:${t}`, title: t, where: `아직 옛 자리 · ${w}`, tab }))),
      ...GROUPS.filter((x) => has(x.label, x.desc)).map((x) => ({ kind: "group", id: `group:${x.id}`, title: x.label, where: "설정 묶음", gid: x.id })),
    ];
  }, [key, ALL, S]);   // eslint-disable-line
  const [act, setAct] = useState(0);
  useEffect(() => setAct(0), [key]);
  const [flash, setFlash] = useState(null);
  const [openSubs, setOpenSubs] = useState({});   // 접힌 작은 묶음 중 펼친 것 { "묶음|작은 묶음": true }
  const foldable = (sub, list) => !!sub && (list.length > 6 || /하나씩/.test(sub) || list.some((d) => d.type === "note") || (list.some((d) => d.type === "model") && list.length > 1));
  const summary = (list) => {
    if (list.some((d) => d.type === "note")) return `${list.length}곳 · 눌러서 까닭 보기`;
    if (list.some((d) => d.type === "model")) { const own = list.filter((d) => X?.[d.id]); return own.length ? `따로 고른 곳 ${own.length} (${own.slice(0, 2).map((d) => d.title).join(", ")}${own.length > 2 ? " …" : ""}) · 나머지 ${list.length - own.length}곳은 기본 따름` : `${list.length}곳 모두 기본 따름`; }
    const ch = S ? list.filter((d) => !isCx(d) && isChanged(d, S)).length : 0;
    return `${list.length}칸${ch ? ` · 바꾼 것 ${ch}` : ""} · 눌러서 펼치기`;
  };
  const changedIn = (gid) => (S && usable(gid) ? DEFS.filter((d) => d.group === gid && isChanged(d, S)).length : 0);
  const movedIn = (gid) => ALL.filter((d) => d.group === gid).length;

  const box = useRef(null);
  useStagger(box, [g, opened, !!S, !!X], { step: 22, max: 16, duration: 300 });   // 묶음을 바꾸면 줄이 차례로
  // 찾은 칸으로 가기: 묶음을 열고 그 줄로 스크롤해 잠깐 반짝인다
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => {
      const el = root.current?.querySelector(`[data-setting="${flash}"]`);
      if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); el.setAttribute("data-flash", ""); setTimeout(() => el.removeAttribute("data-flash"), 1600); }
      setFlash(null);
    }, 80);
    return () => clearTimeout(t);
  }, [flash, g, opened]);
  const pickHit = (h) => {
    if (!h) return;
    if (h.kind === "set" && h.d?.sub !== undefined) setOpenSubs((o) => ({ ...o, [`${h.d.group}|${h.d.sub}`]: true }));   // 접힌 묶음 안 칸이면 펼쳐서 보여 준다
    if (h.kind === "soon") return ctx.go(h.tab);
    const gid = h.kind === "group" ? h.gid : h.d.group;
    setG(gid); setQ(""); setOpened(true);
    if (h.kind === "set") setFlash(h.id);
  };

  // 메뉴의 찾기 판(crail.js)에서 설정 칸을 골라 들어왔으면 그 칸으로 간다(한 번만)
  useEffect(() => {
    const id = ctx.state?.set2Pick; if (!id || !X) return;
    ctx.state.set2Pick = null;
    const d = ALL.find((x) => x.id === id);
    if (d) pickHit({ kind: "set", id, d });
  }, [X]);   // eslint-disable-line

  const control = (d) => {
    if (isCx(d)) {
      const v = X?.[d.id];
      if (!X) return <Skeleton className="h-6 w-11" />;
      if (d.type === "switch") return <Switch checked={!!v} onCheckedChange={(x) => saveCx(d, x)} aria-label={d.title} />;
      const opts = typeof d.options === "function" ? d.options() : d.options;
      if (d.type === "note") return null;   // 따로 못 고르는 곳 안내(까닭은 설명 줄에)
      // 빈 값("")은 Select가 못 받아서 NONE으로 바꿔 넘긴다
      const sel = (val, on) => <Select value={val || NONE} onValueChange={(x) => on(x === NONE ? "" : x)} options={opts.map((o) => ({ ...o, value: o.value || NONE }))} aria-label={d.title} className="w-full @lg:w-60" />;
      if (d.type === "select") return sel(v ?? opts[0].value, (x) => saveCx(d, x));
      // 모델 고르기: '모델 ID 직접 적기'면 아래에 글 칸(값은 "static:<ID>")
      if (d.type === "model") {
        const isStatic = String(v ?? "").startsWith("static");
        return (<div className="flex w-full flex-col gap-2 @lg:w-60">
          {sel(isStatic ? "static" : v, (x) => saveCx(d, x === "static" ? (isStatic ? v : "static:") : x))}
          {isStatic ? <TextField defaultValue={String(v).slice(7)} placeholder="모델 ID (예: gemini-3-flash)" aria-label={`${d.title} 모델 ID`}
            onBlur={(e) => { const id = e.target.value.trim(); if (`static:${id}` !== v) saveCx(d, `static:${id}`); }} /> : null}
        </div>);
      }
      const label = d.value?.(v) ?? "";
      return <Button size="sm" variant="secondary" onClick={() => openCx(d)}>{label || "열기"}<ChevronRight /></Button>;
    }
    if (d.type === "action") return <Button size="sm" onClick={() => actions[d.action]?.()}>{d.label}</Button>;
    const v = readDef(d, S);
    if (d.type === "switch") return <Switch checked={!!v} onCheckedChange={(x) => save(d, x)} aria-label={d.title} />;
    if (d.type === "number") return <NumberField value={v} onChange={(x) => save(d, x)} min={d.min} max={d.max} step={d.step} unit={d.unit} aria-label={d.title} />;
    if (d.type === "text") return <TextField defaultValue={v} onBlur={(e) => e.target.value !== v && save(d, e.target.value)} aria-label={d.title} placeholder="모델 ID" className="w-full @lg:w-60" />;
    const named = { serverPresets: [{ value: "", label: "지금 분석 모델 그대로" }, ...presets], aiModes: actions.aiModes, aiModesOrNone: [{ value: "", label: "안 함" }, ...actions.aiModes] };
    const options = (named[d.options] ?? d.options).map((o) => ({ ...o, value: o.value || NONE }));
    return <Select value={v || NONE} onValueChange={(x) => save(d, x === NONE ? "" : x)} options={options} aria-label={d.title} className="w-full @lg:w-60" />;
  };
  const row = (d) => <div key={d.id} data-enter=""><SettingRow id={d.id} title={d.title} desc={d.desc} help={d.help} stack={d.type === "select" || d.type === "text" || d.type === "model"} control={control(d)}
    changed={!isCx(d) && isChanged(d, S)} onReset={isCx(d) ? undefined : () => save(d, d.def)} error={(!isCx(d) && d.warn && d.warn(readDef(d, S))) || undefined} /></div>;
  // 아직 옛 자리에 있는 칸: 이름 · 지금 자리 · 그 화면 열기
  const soonRow = ([title, where, tab]) => (
    <button key={title} type="button" data-enter="" data-soon={tab} onClick={() => ctx.go(tab)}
      className="dk-press flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-raised/60">
      <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{title}</span><span className="block text-xs text-faint">지금은 {where}</span></span>
      <ArrowUpRight className="size-4 shrink-0 text-faint" />
    </button>);

  const group = GROUPS.find((x) => x.id === g);
  const total = S ? DEFS.filter((d) => ok(d) && isChanged(d, S)).length : 0;
  const pick = (id) => { setG(id); setQ(""); setOpened(true); };

  // 묶음 하나의 내용
  const body = () => {
    if (!usable(g)) return <EmptyState icon={<Brain />} title="장기 기억이 꺼져 있어요" desc="장기 기억 애드온을 켜면 이 묶음을 바꿀 수 있어요." />;
    const mine = ALL.filter((d) => d.group === g && ok(d));
    const order = group.subOrder ?? [];   // 묶음이 정한 작은 묶음 차례(없으면 나온 차례)
    const subs = [...new Set(mine.map((d) => d.sub ?? ""))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    const memDefs = mine.filter((d) => !isCx(d));
    return <>
      {subs.map((sub) => { const list = mine.filter((d) => (d.sub ?? "") === sub), common = list.filter((d) => d.tier !== "more"), more = list.filter((d) => d.tier === "more");
        // 12-20 사용자(정보 과다·UI 포화 주의): 긴 작은 묶음(6칸 넘음)·'부르는 곳'·'따로 못 고르는 곳'은 접어 두고 요약 한 줄만. 누르면 펼침
        const fold = foldable(sub, list);
        if (fold && !openSubs[`${g}|${sub}`]) return (
          <button key={sub || "_"} type="button" data-fold={sub} aria-expanded="false" onClick={() => setOpenSubs((o) => ({ ...o, [`${g}|${sub}`]: true }))}
            className="dk-press flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left hover:bg-raised/60">
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{sub}</span><span className="block text-xs text-faint">{summary(list)}</span></span>
            <ChevronDown className="size-4 shrink-0 text-faint" />
          </button>);
        return (
        <div key={sub || "_"} className="flex flex-col gap-3">
          {fold ? <button type="button" data-fold={sub} aria-expanded="true" onClick={() => setOpenSubs((o) => ({ ...o, [`${g}|${sub}`]: false }))} className="flex items-center gap-1 self-start px-1 text-xs font-semibold text-sub hover:text-text">{sub}<ChevronDown className="size-3.5 rotate-180" /></button> : null}
          {common.length ? <SettingGroup title={fold ? undefined : sub || (more.length ? "자주 쓰는 것" : undefined)}>{common.map(row)}</SettingGroup> : null}
          {more.length ? <SettingGroup title={sub ? `${sub} · 더 보기` : "더 보기"}>{more.map(row)}</SettingGroup> : null}
        </div>); })}
      {group.soon?.length ? <SettingGroup title="아직 옛 자리에 있는 설정 · 차례로 여기로 옮겨요">{group.soon.map(soonRow)}</SettingGroup> : null}
      {memDefs.some((d) => isChanged(d, S)) ? (
        <div className="flex justify-end"><Button variant="ghost" size="sm" onClick={() => memDefs.filter((d) => isChanged(d, S)).forEach((d) => save(d, d.def))}><RotateCcw />이 묶음 모두 기본값으로</Button></div>
      ) : null}
    </>;
  };

  // 찾기 칸 + 바로 아래 실시간 결과(이 화면 안에 겹쳐 뜸, 화면 밖으로 나가지 않음)
  const onKey = (e) => {
    if (!key) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setAct((a) => Math.min(hits.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAct((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter" || e.keyCode === 13) { e.preventDefault(); pickHit(hits[act] ?? hits[0]); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setQ(""); }
  };
  const shown = hits.slice(0, 8);
  const searchBox = (
    <div className="relative w-full">
      <label className="flex h-10 w-full items-center gap-2 rounded-full border border-line bg-raised px-4 text-sm focus-within:border-accent">
        <Search className="size-4 shrink-0 text-faint" /><input id="rb-set2-find" value={q} onChange={(e) => setQ(e.target.value)} onCompositionUpdate={(e) => setQ(e.currentTarget.value)} onKeyDown={onKey} placeholder="설정 찾기 (예: 캐시, 로어북)" aria-label="설정 찾기"
          role="combobox" aria-expanded={!!key} aria-controls="rb-set2-hits" aria-activedescendant={key && shown[act] ? `rb-hit-${act}` : undefined} autoComplete="off" className="w-full bg-transparent outline-none placeholder:text-faint" />
      </label>
      {key ? (
        <div id="rb-set2-hits" role="listbox" aria-label="찾은 설정" className="absolute inset-x-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-pop animate-[dk-pop-in_200ms_var(--ease-pop)]">
          {shown.length ? shown.map((h, i) => (
            <button key={h.id} id={`rb-hit-${i}`} type="button" role="option" aria-selected={i === act} data-hit={h.kind} onMouseEnter={() => setAct(i)} onClick={() => pickHit(h)}
              className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", i === act ? "bg-raised" : "")}>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{h.title}</span><span className="block truncate text-xs text-faint">{h.where}</span></span>
              {h.kind === "soon" ? <ArrowUpRight className="size-4 shrink-0 text-faint" /> : i === act ? <CornerDownLeft className="size-4 shrink-0 text-faint" /> : null}
            </button>)) : <p className="px-3 py-2.5 text-sm text-sub">맞는 설정이 없어요. 다른 말로 찾아보세요.</p>}
          {hits.length > shown.length ? <p className="px-3 pt-1 pb-1.5 text-xs text-faint">{hits.length - shown.length}개 더 있어요. 낱말을 더 적어 좁혀 보세요.</p> : null}
        </div>
      ) : null}
    </div>);
  const navItem = (x, big) => { const on = g === x.id, n = changedIn(x.id), moved = movedIn(x.id); return (
    <button key={x.id} type="button" data-group={x.id} onClick={() => pick(x.id)} aria-current={on && !big ? "page" : undefined}
      className={cn("dk-press flex w-full items-center gap-3 text-left text-sm", big ? "px-4 py-3.5 hover:bg-raised/60" : "min-h-10 rounded-lg px-3 py-2.5",
        !big && (on ? "bg-raised text-text ring-1 ring-line [&_svg]:text-accent" : "text-sub hover:bg-raised/60 hover:text-text"))}>
      <span className={cn("grid shrink-0 place-items-center [&_svg]:size-4", big && "size-9 rounded-lg bg-raised text-sub ring-1 ring-inset ring-line")}>{ICONS[x.icon]}</span>
      <span className="min-w-0 flex-1"><b className="block font-semibold">{x.label}</b><span className="block truncate text-xs text-faint">{x.desc}</span></span>
      {n ? <span className="rounded-full bg-accent-soft px-1.5 text-xs text-accent tabular-nums" title="기본값에서 바뀐 칸">{n}</span> : null}
      {big ? <span className="flex items-center gap-1 text-xs text-faint">{moved ? `${moved}칸` : "준비 중"}<ChevronRight className="size-4" /></span> : null}
    </button>); };
  const title = (
    <div className="flex items-end justify-between gap-2">
      <div className="min-w-0"><h2 className="text-lg font-bold">{group.label}</h2><p className="text-sm text-sub">{group.desc}</p></div>
      {total && !narrow ? <Badge tone="accent">기본값에서 바뀐 칸 {total}</Badge> : null}
    </div>);
  const content = !S ? <div className="flex flex-col gap-2"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div> : body();

  // 폰: 묶음 목록 → 눌러서 들어가기(뒤로 단추). 찾기는 목록 위에서
  if (narrow) return (
    <div ref={root} className="@container mx-auto flex w-full flex-col gap-4 p-4" data-narrow="">
      {opened ? <>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" id="rb-set2-back" onClick={() => setOpened(false)}><ArrowLeft />설정</Button>
        </div>
        <section ref={box} className="flex min-w-0 flex-col gap-4" aria-live="polite">{title}{content}</section>
      </> : <>
        <header className="flex flex-col gap-3"><div><h1 className="text-xl font-extrabold tracking-[-0.03em]">설정</h1><p className="text-sm text-sub">모든 봇에 공통으로 적용돼요. 바꾸면 바로 저장돼요.</p></div>{searchBox}</header>
        <section ref={box} className="flex min-w-0 flex-col gap-4" aria-live="polite">
          <nav aria-label="설정 묶음" className="dk-glass divide-y divide-line overflow-hidden rounded-xl border border-line">{GROUPS.map((x) => navItem(x, true))}</nav>
        </section>
      </>}
    </div>);

  return (
    <div ref={root} className="@container mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-8">
      <header className="relative z-20 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-xl font-extrabold tracking-[-0.03em]">설정</h1><p className="text-sm text-sub">모든 봇에 공통으로 적용돼요. 바꾸면 바로 저장돼요.</p></div>
        <div className="w-full sm:w-80">{searchBox}</div>
      </header>
      <div className="flex gap-6">
        <nav aria-label="설정 묶음" className="flex w-60 shrink-0 flex-col gap-1">{GROUPS.map((x) => navItem(x, false))}</nav>
        <section ref={box} className="flex min-w-0 flex-1 flex-col gap-5" aria-live="polite">{title}{content}</section>
      </div>
    </div>
  );
}
