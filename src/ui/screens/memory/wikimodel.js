// 12-21 새 위키 화면(ctx.ui2.memoryWiki)에 넘길 모델: 세계·상황·시간선·뒤에서·열린 항목의 진짜 기록 값과 고치기 동작.
// 값·동작은 옛 화면(worldtab.js·scenes.js·ledger.js·plusui.js)과 같게 — 같은 저장(editFolder)·같은 확인창·같은 무시 목록.
// 동작 함수는 로컬 저장소일 때만 넣는다(BardWiki 등은 보기만). 새 화면은 함수가 없으면 그 단추를 그리지 않는다.
import { promptDialog, confirmDialog } from "../../kit.js";
import { mem, shownName, fail, visibleRecords } from "./common.js";
import { memStore } from "./memstore.js";
import { rowActions, editForm } from "./editrows.js";
import { goLink, linkIndexOf } from "./wikilinkui.js";
import { newChatFrom } from "./people.js";
import { editSceneWhen } from "./ledger.js";
import { addIgnore, ignoreKeyOf } from "../../../engine/memedit.js";
import { extraOf, nk, WORLD_LABEL } from "../../../engine/memextra.js";
import { rippleStage } from "../../../engine/ripple.js";
import { calOf } from "../../../engine/storycal.js";
import { ZONES } from "../../../engine/weather.js";
import { GRADES } from "../../../engine/memorygrade.js";
import { wikiNote } from "../../../engine/personview.js";
import { openItems, timelineOf } from "../../../engine/memoryplus.js";
import { shownWhen } from "../../../engine/storydate.js";
import { CLOSE_HOW } from "../../../engine/memorylines.js";
import { LINK_KINDS } from "../../../engine/wikilinks.js";
import { plusOf } from "../../../engine/storyplus.js";
import { colorOf, tonesOf } from "../../../engine/pcolor.js";

const editFolder = (env, fn) => Promise.resolve().then(() => memStore(env.ctx).updateFolder(env.bot.id, env.chatItem.id, fn)).then(() => env.redraw()).catch(fail(env.ctx));
const STAGE_I = { fresh: 0, linger: 1, recover: 2, over: 3, normal: 4 };
const safe = (fn, d) => { try { return fn(); } catch { return d; } };

// 사람 얼굴 색: 홈과 같게(퍼스널 컬러가 있으면 그 색)
export function wikiPeople(folder) {
  const hue = (t) => { const pc = tonesOf(colorOf(folder, t)?.c); if (pc) return pc.hue; let x = 0; for (const c of String(t)) x = (x * 31 + c.codePointAt(0)) % 360; return x; };
  return Object.values(folder.people ?? {}).filter((p) => !p.orphan).map((p) => ({ name: shownName(p.name), hue: hue(p.name) }));
}

// ── 세계(worldtab.js와 같은 값·동작)
function worldModel(env) {
  const { folder, ctx } = env, local = env.backend.id === "local", m = mem(ctx), e = extraOf(folder), win = ctx.win;
  const lkGo = (x) => goLink(ctx, x, { redraw: env.redraw });
  const del = (title, fn) => async () => { if (!(await confirmDialog(win, { title, ok: "지우기", danger: true }))) return; editFolder(env, (f) => { f.extra = extraOf(f); fn(f.extra, f); }); };
  const links = (k, name) => {
    const r = safe(() => linkIndexOf(folder).of(k, name), null); if (!r) return { items: [], lines: [] };
    const lines = [...r.goals.map((g) => `🎯 ${g.goal}${g.status === "done" ? " (이룸)" : g.status === "dropped" ? " (접음)" : ` · ${g.prog ?? 0}%`}`), ...r.aboutGoals.map((g) => `🎯 ${g.who}: ${g.goal}`)].slice(0, 6)
      .concat(r.rumors.map((x) => `💬 ${x.from} → ${x.to}: ${x.info}`).slice(-4));
    return { items: r.related.slice(0, 24).map((x) => ({ kind: x.kind, label: LINK_KINDS[x.kind] ?? "", name: shownName(x.name), why: x.why.join(" · "), go: () => lkGo(x) })), lines };
  };
  const docs = Object.fromEntries(Object.keys(WORLD_LABEL).map((k) => [k, Object.entries(e.world[k] ?? {}).sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0)).map(([key, w]) => ({
    key: nk(w.name), name: w.name, desc: w.desc ?? "", owner: w.owner ? shownName(w.owner) : "", members: (w.members ?? []).map(shownName), first: w.first ?? null, n: w.n ?? 1, links: links(k, w.name),
    rename: local ? async () => { const v = await promptDialog(win, { title: w.name, label: "이름", value: w.name, ok: "저장" }); if (!v?.trim() || v.trim() === w.name) return; editFolder(env, (f) => { f.extra = extraOf(f); const box = f.extra.world[k], o = box[key]; if (!o) return; delete box[key]; box[nk(v)] = { ...o, name: v.trim().slice(0, 30), user: true }; }); } : null,
    redesc: local ? async () => { const v = await promptDialog(win, { title: w.name, label: "한 줄 설명", value: w.desc ?? "", ok: "저장" }); if (v == null) return; editFolder(env, (f) => { f.extra = extraOf(f); const o = f.extra.world[k][key]; if (o) o.desc = v.trim().slice(0, 100); }); } : null,
    del: local ? del(`${w.name}을(를) 지울까요?`, (x, f) => { delete x.world[k][key]; addIgnore(f, ignoreKeyOf({ kind: k, name: w.name }), { turn: f.cursor?.at ?? 0 }); }) : null,
  }))]));
  const addDoc = local ? async (k) => {
    const l = WORLD_LABEL[k]; const name = await promptDialog(win, { title: `${l} 추가`, label: "이름", ok: "다음" }); if (!name?.trim()) return;
    const desc = await promptDialog(win, { title: name.trim(), label: "한 줄 설명", ok: "추가" }); if (desc == null) return;
    editFolder(env, (f) => { f.extra = extraOf(f); f.extra.world[k][nk(name)] = { name: name.trim().slice(0, 30), desc: desc.trim().slice(0, 100), at: f.cursor?.at ?? 0, first: f.cursor?.at ?? 0, n: 1, manual: true }; });
  } : null;
  // 줄 목록(목표·소문·캘린더): 옛 화면 editRows와 같은 rowActions(고치기·지우기·추가·되돌리기)
  const rows = (opt, list, map) => { const a = rowActions(env, opt); return { list: list.map((x, i) => ({ ...map(x), ...(local ? { edit: () => a.edit(x, i).catch(fail(ctx)), del: () => a.del(x, i).catch(fail(ctx)) } : {}) })), add: local && a.add ? () => a.add().catch(fail(ctx)) : null, undo: local && a.canUndo ? a.back : null }; };
  const ST = { active: "진행 중", done: "이룸", dropped: "접음" };
  const goals = Object.entries(e.goals).filter(([, g]) => g.list.length).map(([key, g]) => {
    const r = rows({ kind: "goal", id: `goal:${key}`, title: `${shownName(g.name)} 목표`, base: { name: g.name },
      get: (f) => extraOf(f).goals[key]?.list ?? [],
      set: (f, arr) => { f.extra = extraOf(f); const gg = (f.extra.goals[key] ??= { name: g.name, list: [] }); gg.list = arr.map((x) => (x.prog >= 100 && x.status === "active" ? { ...x, status: "done" } : x)); },
      fields: [{ k: "goal", label: "목표", len: 60 }, { k: "prog", label: "진척(0~100)", type: "num", min: 0, max: 100, def: 0 }, { k: "status", label: "상태", type: "select", def: "active", opts: Object.entries(ST) }],
      make: (v, f) => ({ ...v, at: f?.cursor?.at ?? 0, first: f?.cursor?.at ?? 0 }) }, g.list, (x) => ({ goal: x.goal, prog: x.prog ?? 0, status: x.status ?? "active" }));
    return { name: shownName(g.name), list: r.list, add: r.add, undo: r.undo, open: () => lkGo({ kind: "person", name: g.name }) };
  });
  const rum = rows({ kind: "told", id: "rumors", title: "소문", get: (f) => extraOf(f).rumors, set: (f, arr) => { f.extra = extraOf(f); f.extra.rumors = arr; },
    fields: [{ k: "from", label: "말한 사람", len: 30 }, { k: "to", label: "들은 사람", len: 30 }, { k: "info", label: "들은 내용", len: 80 }],
    make: (v, f) => ({ ...v, at: f?.cursor?.at ?? 0, when: "" }) }, e.rumors, (x) => ({ from: shownName(x.from), to: shownName(x.to), info: x.info, at: x.at ?? null, when: x.when ?? "", goFrom: () => lkGo({ kind: "person", name: x.from }), goTo: () => lkGo({ kind: "person", name: x.to }) }));
  rum.list.reverse();   // 최근 것부터(옛 화면과 같게). 동작은 위에서 원래 위치로 묶어 둠
  const c = calOf(e), MD = { len: 5, label: "날짜(월/일, 예: 3/14)" };
  const setCal = (f, key, v) => { f.extra = extraOf(f); f.extra.cal = { ...calOf(f.extra), [key]: v }; };
  const asMap = (arr) => Object.fromEntries(arr.map((x) => [nk(x.name), x]));
  const okMd = (v) => ({ ...v, md: (String(v.md).match(/^(\d{1,2})\s*[/.월-]\s*(\d{1,2})/) ?? []).slice(1, 3).map(Number).join("/") || "" });
  const cal = {
    bday: rows({ kind: "bday", id: "cal:bday", title: "생일", get: (f) => Object.values(calOf(extraOf(f)).bday), set: (f, arr) => setCal(f, "bday", asMap(arr)), fields: [{ k: "name", label: "인물", len: 30 }, { ...MD, k: "md", need: false }], make: (v) => okMd(v) },
      Object.values(c.bday), (x) => ({ md: x.md || "", name: shownName(x.name), note: x.md ? "생일" : "날짜 모름" })),
    couple: rows({ kind: "couple", id: "cal:couple", title: "연인", get: (f) => Object.values(calOf(extraOf(f)).couple), set: (f, arr) => setCal(f, "couple", asMap(arr)), fields: [{ k: "name", label: "두 사람(예: 카엘·미나)", len: 40 }, { k: "since", label: "사귄 날(YYYY-MM-DD, 모르면 비움)", len: 10, need: false }], make: (v) => v },
      Object.values(c.couple), (x) => ({ name: x.name, note: x.since ? `${x.since}부터` : "시작일 모름" })),
    plans: rows({ kind: "plan", id: "cal:plans", title: "약속", get: (f) => calOf(extraOf(f)).plans, set: (f, arr) => setCal(f, "plans", arr), fields: [{ ...MD, k: "md" }, { k: "what", label: "무슨 약속", len: 40 }], make: (v) => okMd(v) },
      c.plans, (x) => ({ md: x.md || "", name: x.what })),
    days: rows({ kind: "day", id: "cal:days", title: "특별한 날", get: (f) => calOf(extraOf(f)).days, set: (f, arr) => setCal(f, "days", arr), fields: [{ ...MD, k: "md" }, { k: "name", label: "이름", len: 30 }, { k: "note", label: "설명", len: 60, need: false }], make: (v) => okMd(v) },
      c.days, (x) => ({ md: x.md || "", name: x.name, note: x.note ?? "" })),
  };
  const cl = e.climate, w = e.weather;
  const editClimate = local ? async () => { const v = await editForm(win, "기후 고치기", [{ k: "zone", label: "기후대", type: "select", def: "temperate", opts: Object.keys(ZONES).map((z) => [z, ZONES[z].label ?? z]) }, { k: "hemi", label: "반구", type: "select", def: "N", opts: [["N", "북반구"], ["S", "남반구"]] }, { k: "region", label: "지역", len: 30, need: false }, { k: "months", label: "한 해 달 수", type: "num", min: 1, max: 30, def: 12 }, { k: "mdays", label: "한 달 날 수(0 = 현실 달력)", type: "num", min: 0, max: 60, def: 0 }], cl ?? {});
    if (v) editFolder(env, (f) => { f.extra = extraOf(f); f.extra.climate = { ...(f.extra.climate ?? {}), ...v, mdays: v.mdays && v.mdays < 5 ? 5 : v.mdays, src: "user", at: f.cursor?.at ?? 0 }; }); } : null;
  const editWeather = local ? async () => { const v = await promptDialog(win, { title: "지금 날씨", label: "예: 맑음, 비, 눈. 비우면 지워요", value: w?.w ?? "", ok: "저장" }); if (v == null) return;
    editFolder(env, (f) => { f.extra = extraOf(f); f.extra.weather = v.trim() ? { w: v.trim().slice(0, 20), at: f.cursor?.at ?? 0, when: "", user: true } : null; }); } : null;
  const now = folder.cursor?.at ?? 0, when = [...(folder.scenes ?? [])].filter((x) => !x.orphan && x.when).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0]?.when ?? "";
  const ripple = (folder.ripples ?? []).map((r) => ({ r, s: safe(() => rippleStage(r, now, when), null) })).filter((x) => x.s).reverse().map(({ r, s }) => ({
    where: r.where, what: r.what, stage: STAGE_I[s] ?? 0, who: r.who ? (/^everyone$/i.test(r.who) ? "모두" : shownName(r.who)) : "", days: r.days ?? 0, at: r.at ?? null,
    del: local ? () => editFolder(env, (f) => { f.ripples = (f.ripples ?? []).filter((x) => !(x.at === r.at && x.where === r.where && x.what === r.what)); }) : null }));
  const routine = Object.entries(folder.routine ?? {}).filter(([, p]) => p.list?.length).map(([key, p]) => ({ name: shownName(p.name), list: p.list.map((r) => ({ part: r.part, what: r.what, at: r.at ?? null,
    del: local ? () => editFolder(env, (f) => { const o = f.routine?.[key]; if (!o) return; o.list = o.list.filter((x) => x.part !== r.part); if (!o.list.length) delete f.routine[key]; }) : null })) }));
  const focus = m.worldFocus || null; if (focus) m.worldFocus = "";
  return { setSec: (v) => { m.worldSec = { doc: "docs", goal: "goals", rumor: "rumors", cal: "cal", ripple: "ripple", routine: "routine" }[v] ?? "docs"; }, on: env.idx?.settings?.inject?.world === true, canEdit: local, sec: { docs: "doc", goals: "goal", rumors: "rumor", cal: "cal", ripple: "ripple", routine: "routine" }[m.worldSec] ?? "doc", focus,
    openSettings: () => { m.page = "home"; m.memTab = "opt"; m.homeSub = "settings"; env.redraw(); },
    docs, addDoc, goals, rumors: rum, cal, climate: cl ? { zone: ZONES[cl.zone]?.label ?? cl.zone, hemi: cl.hemi === "S" ? "남반구" : "북반구", region: cl.region ?? "", months: cl.months ?? 12, mdays: cl.mdays ?? 0 } : null,
    weather: w?.w ?? "", editClimate, editWeather, ripple, routine };
}

// ── 상황(scenes.js와 같은 값·동작)
function sceneModel(env) {
  const m = mem(env.ctx), { folder, caps } = env, local = env.backend?.id === "local";
  const scenes = (folder.scenes ?? []).filter((s) => !s.orphan);
  const bySit = new Map();
  for (const p of Object.values(folder.people ?? {})) for (const r of visibleRecords(p)) { const l = bySit.get(r.sit); if (l) l.push(r); else bySit.set(r.sit, [r]); }
  const latest = scenes.at(-1)?.id;
  const list = scenes.map((s) => {
    const rs = bySit.get(s.id) ?? [], top = rs.reduce((b, r) => GRADES.indexOf(r.g) > GRADES.indexOf(b) ? r.g : b, "");
    return { id: s.id, at: s.at ?? null, place: s.place ?? "", when: shownWhen(s.when ?? ""), sum: s.sum ?? "", facts: (s.facts ?? []).slice(0, 3), wiki: !!s.wiki, recs: rs.length, top,
      who: (s.who ?? []).map(shownName),
      now: s.id === latest ? (s.who ?? []).map((n) => [shownName(n), safe(() => wikiNote(folder.wiki, n, "core.current_state", 90), "")]).filter(([, t]) => t) : null,
      editWhen: local ? () => editSceneWhen(env, s.id, s.when) : null,
      newChat: s.at != null ? () => newChatFrom(env, s.at) : null,
      newBot: s.at != null ? () => { m.compose = { keys: Object.keys(folder.people).filter((k) => visibleRecords(folder.people[k]).some((r) => r.sit === s.id)), to: s.at + 1 }; m.ctab = "compose"; env.ctx.go("cards"); } : null };
  });
  const focus = m.focusScene || null; if (focus) m.focusScene = "";
  return { list, desc: !!m.sceneDesc, setDesc: (v) => { m.sceneDesc = v; }, focus, bard: !local,
    goPerson: (n) => goLink(env.ctx, { kind: "person", name: (scenes.flatMap((s) => s.who ?? []).find((x) => shownName(x) === n) ?? n) }, { redraw: env.redraw }),
    analyze: caps.analyze ? () => { m.page = "home"; env.redraw(); } : null };
}

// ── 시간선(ledger.js renderTimeline과 같은 값·동작)
function timeModel(env) {
  const m = mem(env.ctx), local = env.backend.id === "local";
  return { bard: !local, list: safe(() => timelineOf(env.folder), []).map((x) => ({ id: x.id, at: x.at ?? null, when: x.when, place: x.place ?? "", sum: x.sum ?? "",
    goScene: () => { m.tab = "scenes"; m.focusScene = x.id; env.redraw(); }, editWhen: local ? () => editSceneWhen(env, x.id, x.when) : null })) };
}

// ── 뒤에서(plusui.js renderBehind와 같은 값·동작)
function behindModel(env) {
  const f = env.folder, local = env.backend?.id === "local", p = f?.extra?.plus && typeof f.extra.plus === "object" ? f.extra.plus : {};
  const set = (id, patch) => editFolder(env, (fo) => { fo.extra ??= {}; const pl = plusOf(fo.extra); const b = pl.behind.find((x) => x.id === id); if (b) Object.assign(b, patch); });
  const list = [...(p.behind ?? [])].reverse().map((b) => ({ id: b.id, type: b.type, name: shownName(b.name), what: b.what, hidden: !!b.hidden, revealed: b.revealed ?? null, hint: !!b.hint, at: b.at ?? null,
    ...(local ? {
      toggleHint: () => set(b.id, { hint: !b.hint }),
      reveal: () => set(b.id, { hidden: false, revealed: f.cursor?.at ?? b.at, hint: false }),
      del: async () => { if (await confirmDialog(env.ctx.win, { title: "이 뒷이야기를 지울까요?", body: b.what, ok: "지우기", danger: true })) editFolder(env, (fo) => { const pl = plusOf(fo.extra ??= {}); pl.behind = pl.behind.filter((x) => x.id !== b.id); }); },
    } : {}) }));
  return { list, off: env.idx?.settings?.inject?.behind === "off" };
}

// ── 열린 항목(ledger.js renderOpen과 같은 값·동작)
function openModel(env) {
  const { folder, ctx } = env, local = env.backend.id === "local", m = mem(ctx);
  const one = (x, closed) => ({ id: x.id, kind: x.kind, text: x.text, at: x.at ?? null, who: (x.who ?? []).map(shownName), closed, how: closed ? (x.how in CLOSE_HOW ? x.how : "resolved") : null, closedAt: closed ? x.closedAt ?? null : null, why: closed ? x.why ?? "" : "",
    ...(local ? {
      toggle: () => editFolder(env, (f) => { const o = f.open.find((y) => y.id === x.id); if (o) { o.closed = !closed; delete o.closedBy; delete o.closedOrphan; delete o.how; delete o.why; if (!closed) { o.closedAt = f.cursor?.at ?? null; o.closed_ms = Date.now(); } } }),
      del: async () => { if (!(await confirmDialog(ctx.win, { title: "이 항목을 지울까요?", body: "지운 항목은 되돌릴 수 없어요. 해결된 일이라면 지우지 말고 '해결'을 눌러 두세요.", ok: "삭제", danger: true }))) return; editFolder(env, (f) => { f.open = (f.open ?? []).filter((y) => y.id !== x.id); }); },
    } : {}) });
  const list = [...safe(() => openItems(folder), []).map((x) => one(x, false)), ...safe(() => openItems(folder, { closed: true }), []).map((x) => one(x, true))];
  const add = local ? async () => {
    const v = await promptDialog(ctx.win, { title: "안 풀린 이야기 추가", label: "약속·복선·의문 (80자)", ok: "추가" }); if (!v?.trim()) return;
    editFolder(env, (f) => { (f.open ??= []).push({ id: "o_" + Date.now().toString(36), text: v.trim().slice(0, 80), kind: "question", who: [], at: f.cursor?.at ?? null, at_ms: Date.now(), closed: false }); });
  } : null;
  return { list, add, bard: !local, doneOpen: !!m.openDone, setDoneOpen: (v) => { m.openDone = v; } };
}

export function wikiAreas(env) {
  return { world: worldModel(env), scenes: sceneModel(env), timeline: timeModel(env), behind: behindModel(env), open: openModel(env) };
}
export const NEW_TAB = { people: "people", world: "world", scenes: "scene", timeline: "timeline", behind: "behind", open: "open" };
export const OLD_TAB = Object.fromEntries(Object.entries(NEW_TAB).map(([a, b]) => [b, a]));
