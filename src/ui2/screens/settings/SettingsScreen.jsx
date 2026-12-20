/** @jsxRuntime automatic */
// 새 '설정' 화면. 설정 정의 표(src/ui2/settings/defs.js)만 보고 그린다. 값은 옛 화면과 같은 곳(memory index.settings)에 같은 방식으로 저장:
// 바꾼 기록(noteEdits)·변경 이력(pushHist)까지 똑같이 남긴다. 연달아 바꾸면 0.25초 모아 한 번에 저장(옛 saveQuiet와 같음).
// 12-20 1단계(틀): 7묶음 목차 + 찾기. 폰(이 화면 너비 640px 미만)은 묶음 목록 → 눌러서 들어가기, PC는 왼쪽 목차 + 오른쪽 내용.
//   아직 옮기지 않은 칸은 묶음마다 '아직 옛 자리' 목록으로 보여 주고, 누르면 그 화면으로 간다(찾기에도 나온다).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Brain, ChevronRight, Cpu, Dices, MessageSquare, Monitor, RotateCcw, Search, Sparkles, Zap } from "lucide-react";
import { Badge, Button, EmptyState, NumberField, Select, SettingGroup, SettingRow, Skeleton, Switch, TextField, cn, toast, useStagger } from "../../../../ui-kit/index.js";
import { DEFS, GROUPS, NEEDS_MEMORY, readDef, writeDef, isChanged } from "../../settings/defs.js";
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
  useEffect(() => { load(); actions.serverPresets?.().then(setPresets).catch(() => {}); }, []);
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

  const usable = (gid) => hasMem || !NEEDS_MEMORY.has(gid);
  const ok = (d) => S && usable(d.group) && (!d.show || d.show(S));
  const key = q.trim().toLowerCase();
  const found = useMemo(() => {
    if (!key || !S) return null;
    const defs = DEFS.filter((d) => ok(d) && [d.title, d.desc, d.help, d.sub].some((t) => t?.toLowerCase().includes(key)));
    const soon = GROUPS.flatMap((x) => (x.soon ?? []).filter(([t]) => t.toLowerCase().includes(key)).map((it) => [x, it]));
    const groups = GROUPS.filter((x) => [x.label, x.desc].some((t) => t.toLowerCase().includes(key)));
    return { defs, soon, groups };
  }, [S, key]);   // eslint-disable-line
  const changedIn = (gid) => (S && usable(gid) ? DEFS.filter((d) => d.group === gid && isChanged(d, S)).length : 0);
  const movedIn = (gid) => DEFS.filter((d) => d.group === gid).length;

  const box = useRef(null);
  useStagger(box, [g, opened, !!S, !!key], { step: 22, max: 16, duration: 300 });   // 묶음을 바꾸면 줄이 차례로
  const control = (d) => {
    if (d.type === "action") return <Button size="sm" onClick={() => actions[d.action]?.()}>{d.label}</Button>;
    const v = readDef(d, S);
    if (d.type === "switch") return <Switch checked={!!v} onCheckedChange={(x) => save(d, x)} aria-label={d.title} />;
    if (d.type === "number") return <NumberField value={v} onChange={(x) => save(d, x)} min={d.min} max={d.max} step={d.step} unit={d.unit} aria-label={d.title} />;
    if (d.type === "text") return <TextField defaultValue={v} onBlur={(e) => e.target.value !== v && save(d, e.target.value)} aria-label={d.title} placeholder="모델 ID" className="w-full @lg:w-60" />;
    const named = { serverPresets: [{ value: "", label: "지금 분석 모델 그대로" }, ...presets], aiModes: actions.aiModes, aiModesOrNone: [{ value: "", label: "안 함" }, ...actions.aiModes] };
    const options = (named[d.options] ?? d.options).map((o) => ({ ...o, value: o.value || NONE }));
    return <Select value={v || NONE} onValueChange={(x) => save(d, x === NONE ? "" : x)} options={options} aria-label={d.title} className="w-full @lg:w-60" />;
  };
  const row = (d) => <div key={d.id} data-enter=""><SettingRow id={d.id} title={d.title} desc={d.desc} help={d.help} stack={d.type === "select" || d.type === "text"} control={control(d)}
    changed={isChanged(d, S)} onReset={() => save(d, d.def)} error={(d.warn && d.warn(readDef(d, S))) || undefined} /></div>;
  // 아직 옛 자리에 있는 칸: 이름 · 지금 자리 · 그 화면 열기
  const soonRow = ([title, where, tab], gl) => (
    <button key={title} type="button" data-enter="" data-soon={tab} onClick={() => ctx.go(tab)}
      className="dk-press flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-raised/60">
      <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{title}</span><span className="block text-xs text-faint">{gl ? `${gl} · ` : ""}지금은 {where}</span></span>
      <ArrowUpRight className="size-4 shrink-0 text-faint" />
    </button>);

  const group = GROUPS.find((x) => x.id === g);
  const total = S ? DEFS.filter((d) => ok(d) && isChanged(d, S)).length : 0;
  const pick = (id) => { setG(id); setQ(""); setOpened(true); };

  // 묶음 하나의 내용
  const body = () => {
    if (!usable(g)) return <EmptyState icon={<Brain />} title="장기 기억이 꺼져 있어요" desc="장기 기억 애드온을 켜면 이 묶음을 바꿀 수 있어요." />;
    const mine = DEFS.filter((d) => d.group === g && ok(d));
    const subs = [...new Set(mine.map((d) => d.sub ?? ""))];
    return <>
      {subs.map((sub) => { const list = mine.filter((d) => (d.sub ?? "") === sub), common = list.filter((d) => d.tier !== "more"), more = list.filter((d) => d.tier === "more"); return (
        <div key={sub || "_"} className="flex flex-col gap-3">
          {common.length ? <SettingGroup title={sub || (more.length ? "자주 쓰는 것" : undefined)}>{common.map(row)}</SettingGroup> : null}
          {more.length ? <SettingGroup title={sub ? `${sub} · 더 보기` : "더 보기"}>{more.map(row)}</SettingGroup> : null}
        </div>); })}
      {group.soon?.length ? <SettingGroup title={mine.length ? "아직 옛 자리에 있는 설정 · 차례로 여기로 옮겨요" : "아직 옛 자리에 있는 설정 · 차례로 여기로 옮겨요 (누르면 지금 자리로 가요)"}>{group.soon.map((it) => soonRow(it))}</SettingGroup> : null}
      {mine.some((d) => isChanged(d, S)) ? (
        <div className="flex justify-end"><Button variant="ghost" size="sm" onClick={() => mine.filter((d) => isChanged(d, S)).forEach((d) => save(d, d.def))}><RotateCcw />이 묶음 모두 기본값으로</Button></div>
      ) : null}
    </>;
  };
  const results = () => (<>
    {found.groups.length ? <SettingGroup title="묶음">{found.groups.map((x) => (
      <button key={x.id} type="button" data-enter="" onClick={() => pick(x.id)} className="dk-press flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-raised/60">
        <span className="text-sub [&_svg]:size-4">{ICONS[x.icon]}</span><span className="min-w-0 flex-1 text-sm font-medium">{x.label}</span><ChevronRight className="size-4 text-faint" /></button>))}</SettingGroup> : null}
    {found.defs.length ? <SettingGroup title="설정">{found.defs.map(row)}</SettingGroup> : null}
    {found.soon.length ? <SettingGroup title="아직 옛 자리에 있는 설정">{found.soon.map(([x, it]) => soonRow(it, x.label))}</SettingGroup> : null}
    {!found.groups.length && !found.defs.length && !found.soon.length ? <EmptyState icon={<Search />} title="맞는 설정이 없어요" desc="다른 말로 찾아보세요." /> : null}
  </>);

  const searchBox = (
    <label className="flex h-10 w-full items-center gap-2 rounded-full border border-line bg-raised px-4 text-sm focus-within:border-accent @2xl:w-72">
      <Search className="size-4 shrink-0 text-faint" /><input id="rb-set2-find" value={q} onChange={(e) => setQ(e.target.value)} placeholder="설정 찾기 (예: 캐시, 언어)" aria-label="설정 찾기" className="w-full bg-transparent outline-none placeholder:text-faint" />
    </label>);
  const navItem = (x, big) => { const on = g === x.id && !key, n = changedIn(x.id), moved = movedIn(x.id); return (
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
      <div className="min-w-0"><h2 className="text-lg font-bold">{key ? `“${q.trim()}” 찾은 결과` : group.label}</h2><p className="text-sm text-sub">{key ? "설정·묶음·아직 옛 자리에 있는 것까지 찾아요" : group.desc}</p></div>
      {total && !narrow ? <Badge tone="accent">기본값에서 바뀐 칸 {total}</Badge> : null}
    </div>);
  const content = !S ? <div className="flex flex-col gap-2"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div> : key ? results() : body();

  // 폰: 묶음 목록 → 눌러서 들어가기(뒤로 단추). 찾기는 목록 위에서
  if (narrow) return (
    <div ref={root} className="@container mx-auto flex w-full flex-col gap-4 p-4" data-narrow="">
      {opened && !key ? <>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" id="rb-set2-back" onClick={() => setOpened(false)}><ArrowLeft />설정</Button>
        </div>
        <section ref={box} className="flex min-w-0 flex-col gap-4" aria-live="polite">{title}{content}</section>
      </> : <>
        <header className="flex flex-col gap-3"><div><h1 className="text-xl font-extrabold tracking-[-0.03em]">설정</h1><p className="text-sm text-sub">모든 봇에 공통으로 적용돼요. 바꾸면 바로 저장돼요.</p></div>{searchBox}</header>
        <section ref={box} className="flex min-w-0 flex-col gap-4" aria-live="polite">
          {key ? <>{title}{content}</> : <nav aria-label="설정 묶음" className="dk-glass divide-y divide-line overflow-hidden rounded-xl border border-line">{GROUPS.map((x) => navItem(x, true))}</nav>}
        </section>
      </>}
    </div>);

  return (
    <div ref={root} className="@container mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-xl font-extrabold tracking-[-0.03em]">설정</h1><p className="text-sm text-sub">모든 봇에 공통으로 적용돼요. 바꾸면 바로 저장돼요.</p></div>
        <div className="w-full sm:w-72">{searchBox}</div>
      </header>
      <div className="flex gap-6">
        <nav aria-label="설정 묶음" className={cn("flex w-60 shrink-0 flex-col gap-1", key && "opacity-50")}>{GROUPS.map((x) => navItem(x, false))}</nav>
        <section ref={box} className="flex min-w-0 flex-1 flex-col gap-5" aria-live="polite">{title}{content}</section>
      </div>
    </div>
  );
}
