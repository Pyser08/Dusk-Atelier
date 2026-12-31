// '달' 설정의 데이터 쪽: 앱의 설정 표(settings/defs.js, ctxdefs.js)를 화면이 쓰는 줄 모양으로 바꾸고, 읽고, 같은 곳에 저장한다.
//   값·저장 방식은 이전 설정 화면(settings/useSettings.jsx)과 똑같다: 연달아 바꾸면 0.25초 모아 한 번에, 바꾼 기록과 변경 이력까지.
//   화면 줄 = { id, g 묶음, s 작은 제목, t 종류, n 이름, d 설명, u 단위, def 기본값, min, max, step, o 고르기 [[값, 이름]] }
import { DEFS, GROUPS, NEEDS_MEMORY, readDef, writeDef } from "../../ui2/settings/defs.js";
import { ctxDefs } from "../../ui2/settings/ctxdefs.js";
import { settingsActions } from "../../ui2/settings/actions.js";
import { noteEdits, DUSK_FOLLOW } from "../../engine/defaultfollow.js";
import { pushHist } from "../../engine/settingsutil.js";
import { loadDiceLevel, loadDiceMode, DICE_LEVEL_KEY, DICE_MODE_KEY } from "../../data/fairplay.js";
import { loadFabLook, saveFabLook, FAB_LOOK_MOON } from "../../data/floatbtn.js";
import { setDice, setFabShown, quickValues } from "../quickdata.js";

// 묶음과 작은 제목의 이름(견본 그대로). 저장과는 상관없다
const GNAME = { story: "이야기 전개", devices: "인물과 관계" };
const SNAME = { "연애·모순": "연애와 속마음", "연애·모순 · 세부 장치": "연애와 속마음 · 더 세밀하게", "묘사·지침": "묘사" };
const sub = (s) => SNAME[s] ?? s ?? "";
const T = { action: "open" };
const optsOf = (o) => (Array.isArray(o) ? o.map((x) => [x.value, x.label]) : []);

export function createSetRows(ctx, { toast }) {
  const M = ctx.memory, hasMem = !!M?.store, acts = settingsActions(ctx, () => reload());
  let CX = []; try { CX = ctxDefs(ctx).filter((d) => d.id !== "app.layout");   /* 이전 화면의 메뉴 위치: 이 화면은 꾸미기 → 모양 → 메뉴 자리를 쓴다 (신고 #334) */ } catch { /* 옛 환경 */ }
  let S = null, kaLive = null, presets = [], onValues = () => {};
  const byId = new Map();
  const rowOf = (d) => {
    const r = { id: d.id, g: d.group, s: sub(d.sub), more: d.tier === "more", t: T[d.type] ?? d.type, n: d.title, d: d.desc ?? "", help: d.help, u: d.unit, min: d.min, max: d.max, step: d.step, def: d.def, free: d.free };
    if (d.type === "action") r.v = d.label;
    if (d.options) r.o = typeof d.options === "string" ? d.options : typeof d.options === "function" ? optsOf(d.options()) : optsOf(d.options);
    if (d.id === "chat.fab") Object.assign(r, { t: "switch", n: "떠 있는 버튼", d: "채팅 위 동그란 버튼" });
    if (d.group === "addons") r.aid = d.addon ?? /^addon\.([\w-]+)\./.exec(d.id)?.[1];
    byId.set(d.id, { d, r }); return r;
  };
  const rows = [...DEFS.filter((d) => hasMem || !NEEDS_MEMORY.has(d.group)), ...CX].map(rowOf);
  { const i = rows.findIndex((r) => r.id === "chat.fab"); if (i >= 0) rows.splice(i + 1, 0, { id: "chat.fabSet", g: "chat", s: rows[i].s, t: "open", n: "버튼 꾸미기", d: "크기, 또렷한 정도, 넣을 것" }); }
  const groups = GROUPS.map((g) => ({ id: g.id, n: GNAME[g.id] ?? g.label, sub: g.subOrder?.map(sub), fold: g.folded?.map(sub) }));
  const aim = { aiModes: acts.aiModes.map((o) => [o.value, o.label]) };
  aim.aiModesOrNone = [["", "안 함"], ...aim.aiModes]; aim.serverPresets = [["", "지금 분석 모델 그대로"]];

  // 읽기: 기억 설정은 한 번에, 나머지 칸은 저마다(하나가 막혀도 나머지는 뜬다)
  async function load(ids) {
    const want = ids && new Set(ids), out = {};
    if (hasMem) { try { S = (await M.store.getIndex()).settings; kaLive = null; } catch { /* 아직 준비 전 */ } }
    if (S) for (const d of DEFS) if ((!want || want.has(d.id)) && d.type !== "action") out[d.id] = readDef(d, S);
    await Promise.all(CX.filter((d) => !want || want.has(d.id)).map(async (d) => {
      try { const v = await d.load(); byId.get(d.id).last = v; out[d.id] = d.id === "chat.fab" ? (ctx.fab?.choice ? (await ctx.fab.choice()).shown : !!v) : d.type === "open" ? undefined : v ?? ""; if (d.value) { const t = d.value(v); if (t) byId.get(d.id).r.v = t; else delete byId.get(d.id).r.v; } if (typeof d.options === "function") byId.get(d.id).r.o = optsOf(d.options()); } catch { byId.get(d.id).bad = true; }
    }));
    // 이야기 전개의 두 칸은 막대로 고른다: 유저 편향 없애기(꺼짐~강하게), 답변 길이(최소·최대)
    if (!want || want.has("story.dice")) { const q = await quickValues(ctx).catch(() => ({})), lv = await loadDiceLevel(ctx.api).catch(() => "normal"); out["story.dice"] = q.dice ? lv : "off"; fair = !!q.fair; }
    if (!want || want.has("story.dice.claim")) out["story.dice.claim"] = await loadDiceMode(ctx.api);
    if (ctx.outLen && (!want || want.has("story.outLen"))) { out["story.outWait"] = await ctx.outLen.ensure?.() === false; const c = ctx.outLen.get(); out["story.outMin"] = c.on ? c.min || 0 : 0; out["story.outMax"] = c.on ? c.max || 0 : 0; out["story.outLen"] = `${out["story.outMin"]}|${out["story.outMax"]}`; }
    if (!want || want.has("chat.fab")) { const l = await loadFabLook(ctx.api, FAB_LOOK_MOON); look = l; out["chat.fabSize"] = l.size; out["chat.fabOp"] = Math.round(l.opacity * 100); }
    if (!presets.length) acts.serverPresets?.().then((p) => { presets = p; aim.serverPresets.splice(1, 9e9, ...p.map((x) => [x.value, x.label])); }).catch(() => {});
    return out;
  }
  let fair = false, look = null;
  // 막 켰을 때 못 읽은 설정(lateload.js)을 뒤늦게 읽으면 그 줄만 다시 보인다
  for (const [x, ids] of [[ctx.outLen, ["story.outLen"]], [ctx.fairPlay, ["story.fair", "story.dice", "story.dice.claim"]], [ctx.storyTime, ["story.time"]], [ctx.imgFix, ["story.imgFix", "story.imgHint"]]]) if (x?.ready?.() === false) x.onLoaded(() => reload(ids).catch(() => {}));
  // 다시 읽는 사이에 바꾼 값은 덮어쓰지 않는다(busy = 아직 저장 중인 줄)
  const busy = new Map(), hold = (id, n) => { const v = (busy.get(id) ?? 0) + n; v > 0 ? busy.set(id, v) : busy.delete(id); };
  const reload = async (ids) => { const was = new Set(busy.keys()), v = await load(ids); for (const id of [...was, ...busy.keys()]) delete v[id]; onValues(v); };

  // 저장
  const queue = []; let timer = null;
  const flush = () => {
    const list = queue.splice(0); if (!list.length) return;
    M.store.updateIndex((i) => {
      const before = structuredClone(i.settings); for (const [d, v] of list) writeDef(d, i.settings, v);
      i.settings.edited = noteEdits(before, i.settings, i.settings.edited, DUSK_FOLLOW); i.settingsHistory = pushHist(i.settingsHistory, "dusk", before, i.settings);
    }).then(() => { if (list.some(([d]) => d.after === "refresh")) acts.refresh?.(); }).catch((e) => { toast(`저장하지 못했어요: ${e?.message ?? e}`); reload(); });
  };
  async function save(id, v) {
    if (id === "story.outLen") { const [a, b] = String(v).split("|").map(Number); return void await ctx.outLen.save({ on: !!(a || b), min: a || "", max: b || "" }); }
    if (id === "story.dice") {
      if (v !== "off") { if (ctx.fairPlay?.setDiceLevel) await ctx.fairPlay.setDiceLevel(v); else await ctx.api.pluginStorage.setItem(DICE_LEVEL_KEY, v); }
      return void await setDice(ctx, v !== "off", fair);
    }
    if (id === "story.dice.claim") { if (ctx.fairPlay?.setDiceMode) await ctx.fairPlay.setDiceMode(v); else await ctx.api.pluginStorage.setItem(DICE_MODE_KEY, v); return; }   // 신고 #361을 보다 찾음: 고르면 화면만 바뀌고 저장되지 않았다
    if (id === "chat.fab") { await setFabShown(ctx, !!v); if (await ctx.fab?.setShown?.(!!v) === false && v) throw new Error("리스 화면 접근을 허락해야 띄울 수 있어요. 다시 켜면 다시 물어봐요."); return; }
    if (id === "chat.fabSize" || id === "chat.fabOp") { look = await saveFabLook(ctx.api, { ...look, ...(id === "chat.fabSize" ? { size: v } : { opacity: v / 100 }) }); return void await (ctx.fab ? ctx.fab.setLook(look) : ctx.memoryButton?.setLook?.(look)); }
    const x = byId.get(id); if (!x) return;
    if (id === "story.fair") fair = !!v;
    if (CX.includes(x.d)) { const msg = await x.d.save(v); if (x.d.reload && !id.startsWith("cache.")) reload(CX.filter((d) => d.reload).map((d) => d.id)); return msg; }
    if (!hasMem) return;
    // 신고 #363: 전에는 다음 메시지를 보낼 때에야 새 값을 읽어, 껐다 켜도 쉬는 연결이 풀리지 않았다 → 바꾸는 즉시 알린다
    if (id.startsWith("cache.keepAlive")) { kaLive = { ...S?.inject?.keepAlive, ...kaLive, [id === "cache.keepAlive" ? "on" : id.split(".").at(-1)]: v }; try { M.injector?.gemTail?.setKeepAlive?.(kaLive); } catch { /* 다음 메시지 때 읽는다 */ } }
    queue.push([x.d, v]); clearTimeout(timer); timer = setTimeout(flush, 250);
  }
  const keep = (id, v) => { hold(id, 1); return Promise.resolve().then(() => save(id, v)).then(() => hold(id, -1), (e) => { hold(id, -1); toast(`저장하지 못했어요: ${e?.message ?? e}`); return reload([id]); }); };
  // 한꺼번에 바뀐 것들. 캐시는 서로 얽혀 있어(자동 맞춤은 나머지를 켜고, 하나를 끄면 자동 맞춤도 꺼진다) 차례대로 저장한다
  const FIT = ["cache.fit", "cache.append", "cache.fixedFront", "cache.liftPost", "cache.autoFit"]; let line = Promise.resolve();
  function keepAll(list) {
    const m = new Map(list), all = m.get("cache.all"), fit = FIT.filter((k) => m.has(k)); m.delete("cache.all");
    if (typeof all === "boolean" && fit.length && fit.every((k) => m.get(k) === all)) { for (const k of fit) m.delete(k); m.set("cache.all", all); }
    const C = [...m].filter(([k]) => k.startsWith("cache.")).sort((a, b) => (a[1] === true) - (b[1] === true) || FIT.indexOf(a[0]) - FIT.indexOf(b[0]));
    if (C.length) { for (const [k] of C) hold(k, 1); line = line.then(async () => { for (const [k, v] of C) { await keep(k, v); hold(k, -1); } if (![...busy.keys()].some((k) => k.startsWith("cache."))) await reload(CX.filter((d) => d.reload).map((d) => d.id)); }); }
    for (const [k, v] of m) if (!k.startsWith("cache.")) keep(k, v);
  }
  async function open(id) {
    const x = byId.get(id); if (!x) return;
    try { if (x.d.type === "action") return void await acts[x.d.action]?.(); await x.d.open?.(x.last); await reload([id]); } catch (e) { toast(String(e?.message ?? e)); }
  }
  return { rows, groups, aim, hasMem, needs: NEEDS_MEMORY, load, reload, keep, keepAll, open, defOf: (id) => byId.get(id)?.d, onValues: (f) => { onValues = f; } };
}
