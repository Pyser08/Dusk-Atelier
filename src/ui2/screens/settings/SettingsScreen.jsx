/** @jsxRuntime automatic */
// 새 '설정' 화면(2단계). 설정 정의 표(src/ui2/settings/defs.js)만 보고 그린다. 값은 옛 화면과 같은 곳(memory index.settings)에 같은 방식으로 저장:
// 바꾼 기록(noteEdits)·변경 이력(pushHist)까지 똑같이 남긴다. 연달아 바꾸면 0.25초 모아 한 번에 저장(옛 saveQuiet와 같음).
import { useEffect, useMemo, useRef, useState } from "react";
import { Brain, Cloud, Cpu, Layers, RotateCcw, Search, Wrench } from "lucide-react";
import { Badge, Button, EmptyState, NumberField, Select, SettingGroup, SettingRow, Skeleton, Switch, TextField, cn, toast, useStagger } from "../../../../ui-kit/index.js";
import { DEFS, GROUPS, readDef, writeDef, isChanged } from "../../settings/defs.js";
import { noteEdits, DUSK_FOLLOW } from "../../../engine/defaultfollow.js";
import { pushHist } from "../../../engine/settingsutil.js";

const ICONS = { cpu: <Cpu />, brain: <Brain />, layers: <Layers />, cloud: <Cloud />, wrench: <Wrench /> };
const NONE = "__none";   // Radix Select는 빈 값("")을 못 쓴다 → 화면에서만 바꿔 부름

export function SettingsScreen({ ctx, actions }) {
  const M = ctx.memory;
  if (!M?.store) return <div className="p-8"><EmptyState icon={<Brain />} title="장기 기억이 꺼져 있어요" desc="장기 기억을 켜면 여기서 설정을 바꿀 수 있어요." /></div>;
  const [S, setS] = useState(null), [presets, setPresets] = useState([]), [g, setG] = useState(GROUPS[0].id), [q, setQ] = useState("");
  const queue = useRef({ list: [], timer: null });
  const load = () => M.store.getIndex().then((i) => setS(i.settings));
  useEffect(() => { load(); actions.serverPresets?.().then(setPresets).catch(() => {}); }, []);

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

  const shown = useMemo(() => {
    if (!S) return [];
    const ok = (d) => !d.show || d.show(S);
    if (q.trim()) { const k = q.trim().toLowerCase(); return DEFS.filter((d) => ok(d) && [d.title, d.desc, d.help].some((t) => t?.toLowerCase().includes(k))); }
    return DEFS.filter((d) => d.group === g && ok(d));
  }, [S, g, q]);
  const changedIn = (gid) => S ? DEFS.filter((d) => d.group === gid && isChanged(d, S)).length : 0;

  const box = useRef(null);
  useStagger(box, [g, !!S, !!q], { step: 22, max: 16, duration: 300 });   // 묶음을 바꾸면 줄이 차례로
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

  const group = GROUPS.find((x) => x.id === g), common = shown.filter((d) => d.tier !== "more"), more = shown.filter((d) => d.tier === "more");
  const total = S ? DEFS.filter((d) => isChanged(d, S)).length : 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-xl font-extrabold tracking-[-0.03em]">설정</h1><p className="text-sm text-sub">모든 봇에 공통으로 적용돼요. 바꾸면 바로 저장돼요.</p></div>
        <label className="flex h-10 w-full items-center gap-2 rounded-full border border-line bg-raised px-4 text-sm backdrop-blur-md focus-within:border-accent sm:w-72">
          <Search className="size-4 shrink-0 text-faint" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="설정 찾기 (예: 캐시, 언어)" aria-label="설정 찾기" className="w-full bg-transparent outline-none placeholder:text-faint" />
        </label>
      </header>

      <div className="flex flex-col gap-4 md:flex-row md:gap-6">
        <nav aria-label="설정 묶음" className={cn("flex shrink-0 gap-1.5 overflow-x-auto pb-1 md:w-60 md:flex-col md:overflow-visible", q && "opacity-50")}>
          {GROUPS.map((x) => { const on = g === x.id && !q, n = changedIn(x.id); return (
            <button key={x.id} type="button" onClick={() => { setG(x.id); setQ(""); }} aria-current={on ? "page" : undefined}
              className={cn("dk-press flex min-h-10 shrink-0 items-center gap-3 rounded-full px-3.5 py-2 text-left text-sm md:rounded-md md:py-2.5", on ? "dk-dusk text-white shadow-glow" : "text-sub hover:bg-raised hover:text-text")}>
              <span className="[&_svg]:size-4">{ICONS[x.icon]}</span>
              <span className="min-w-0 flex-1"><b className="block font-semibold whitespace-nowrap">{x.label}</b><span className={cn("hidden truncate text-xs md:block", on ? "text-white/80" : "text-faint")}>{x.desc}</span></span>
              {n ? <span className={cn("hidden rounded-full px-1.5 text-xs tabular-nums md:inline", on ? "bg-white/25" : "bg-accent/15 text-accent")}>{n}</span> : null}
            </button>); })}
        </nav>

        <section ref={box} className="flex min-w-0 flex-1 flex-col gap-5" aria-live="polite">
          {!S ? <div className="flex flex-col gap-2"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div> : <>
            <div className="flex items-end justify-between gap-2">
              <div><h2 className="text-lg font-bold">{q ? `“${q}” 찾은 결과` : group.label}</h2><p className="text-sm text-sub">{q ? `${shown.length}칸` : group.desc}</p></div>
              {total ? <Badge tone="accent">기본값에서 바뀐 칸 {total}</Badge> : null}
            </div>
            {!shown.length ? <EmptyState icon={<Search />} title="맞는 설정이 없어요" desc="다른 말로 찾아보세요." /> : null}
            {common.length ? <SettingGroup title={q ? undefined : "자주 쓰는 것"}>{common.map(row)}</SettingGroup> : null}
            {more.length ? <SettingGroup title="더 보기">{more.map(row)}</SettingGroup> : null}
            {!q && shown.some((d) => isChanged(d, S)) ? (
              <div className="flex justify-end"><Button variant="ghost" size="sm" onClick={() => shown.filter((d) => isChanged(d, S)).forEach((d) => save(d, d.def))}><RotateCcw />이 묶음 모두 기본값으로</Button></div>
            ) : null}
          </>}
        </section>
      </div>
    </div>
  );
}
