/** @jsxRuntime automatic */
// 설정 칸을 읽고·저장하고·칸(스위치·숫자·고르기)을 그리는 몸통. 새 설정 화면(SettingsScreen)과 홈 꺼내는 판의 '즐겨찾기'(PinnedSettings)가 함께 쓴다.
// 값은 옛 화면과 같은 곳(memory index.settings)에 같은 방식으로 저장: 바꾼 기록(noteEdits)·변경 이력(pushHist)까지. 연달아 바꾸면 0.25초 모아 한 번에.
// ids를 주면 그 칸만 읽는다(즐겨찾기 판 — 꽂은 칸만).
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Button, NumberField, Select, Skeleton, Switch, TextField, toast } from "../../../ui-kit/index.js";
import { DEFS, NEEDS_MEMORY, readDef, writeDef } from "./defs.js";
import { ctxDefs } from "./ctxdefs.js";
import { noteEdits, DUSK_FOLLOW } from "../../engine/defaultfollow.js";
import { pushHist } from "../../engine/settingsutil.js";

const NONE = "__none";   // Radix Select는 빈 값("")을 못 쓴다 → 화면에서만 바꿔 부름
export const isCx = (d) => typeof d.load === "function";

export function useSettings(ctx, actions, { ids } = {}) {
  const M = ctx.memory, hasMem = !!M?.store;
  const want = ids ? new Set(ids) : null;
  const [S, setS] = useState(hasMem ? null : {}), [presets, setPresets] = useState([]);
  const queue = useRef({ list: [], timer: null });
  const load = () => (hasMem ? M.store.getIndex().then((i) => setS(i.settings)) : Promise.resolve());
  // ctxdefs 칸: 열 때 한 번에 읽는다. X = { 칸 id: 값 }
  const CX = useMemo(() => { try { return ctxDefs(ctx); } catch { return []; } }, []);   // eslint-disable-line
  const [X, setX] = useState(null);
  const loadX = () => { const list = want ? CX.filter((d) => want.has(d.id)) : CX;
    return Promise.all(list.map((d) => Promise.resolve().then(() => d.load()).catch(() => undefined))).then((vs) => setX((o) => ({ ...(want ? o : null), ...Object.fromEntries(list.map((d, i) => [d.id, vs[i]])) }))); };
  const idKey = ids ? ids.join("|") : "";
  useEffect(() => { load(); actions.serverPresets?.().then(setPresets).catch(() => {}); }, []);   // eslint-disable-line
  useEffect(() => { loadX(); }, [idKey]);   // eslint-disable-line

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
  const ok = (d) => (isCx(d) ? true : S && usable(d.group) && (!d.show || d.show(S)));
  const ALL = useMemo(() => [...DEFS, ...CX], [CX]);

  const control = (d) => {
    if (isCx(d)) {
      const v = X?.[d.id];
      if (!X || !(d.id in X)) return <Skeleton className="h-6 w-11" />;
      if (d.type === "switch") return <Switch checked={!!v} onCheckedChange={(x) => saveCx(d, x)} aria-label={d.title} />;
      if (d.type === "number") return <NumberField value={Number(v) || 0} onChange={(x) => saveCx(d, x)} min={d.min} max={d.free ? undefined : d.max} step={d.step} unit={d.unit} aria-label={d.title} />;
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
    if (!S) return <Skeleton className="h-6 w-11" />;
    const v = readDef(d, S);
    if (d.type === "switch") return <Switch checked={!!v} onCheckedChange={(x) => save(d, x)} aria-label={d.title} />;
    if (d.type === "number") return <NumberField value={v} onChange={(x) => save(d, x)} min={d.min} max={d.free ? undefined : d.max} step={d.step} unit={d.unit} aria-label={d.title} />;
    if (d.type === "text") return <TextField defaultValue={v} onBlur={(e) => e.target.value !== v && save(d, e.target.value)} aria-label={d.title} placeholder="모델 ID" className="w-full @lg:w-60" />;
    const named = { serverPresets: [{ value: "", label: "지금 분석 모델 그대로" }, ...presets], aiModes: actions.aiModes, aiModesOrNone: [{ value: "", label: "안 함" }, ...(actions.aiModes ?? [])] };
    const options = (named[d.options] ?? d.options ?? []).map((o) => ({ ...o, value: o.value || NONE }));
    return <Select value={v || NONE} onValueChange={(x) => save(d, x === NONE ? "" : x)} options={options} aria-label={d.title} className="w-full @lg:w-60" />;
  };
  return { S, X, CX, ALL, hasMem, presets, load, loadX, save, saveCx, openCx, usable, ok, control };
}

// 📌 꽂은 설정(12-20 5단계): prefs.ui.pins = [칸 id, …]. 꽂은 차례대로 즐겨찾기 판에 뜬다
export const getPins = (ctx) => (Array.isArray(ctx.prefs?.ui?.pins) ? ctx.prefs.ui.pins.filter((x) => typeof x === "string") : []);
export function usePins(ctx) {
  const [pins, set] = useState(() => getPins(ctx));
  useEffect(() => { const on = () => set(getPins(ctx)); addEventListener("dusk:pins", on); return () => removeEventListener("dusk:pins", on); }, []);   // eslint-disable-line
  const toggle = (id, title) => {
    const cur = getPins(ctx), on = !cur.includes(id);
    const next = on ? [...cur, id] : cur.filter((x) => x !== id);
    if (ctx.prefs?.ui) ctx.prefs.ui.pins = next;
    set(next);
    try { dispatchEvent(new Event("dusk:pins")); } catch { /* 없음 */ }
    Promise.resolve(ctx.prefs?.saveUi?.({ pins: next })).catch((e) => toast.error(`즐겨찾기를 저장하지 못했어요: ${e?.message ?? e}`));
    toast(on ? `즐겨찾기에 꽂았어요: ${title}` : `즐겨찾기에서 뺐어요: ${title}`);
  };
  return [pins, toggle];
}
