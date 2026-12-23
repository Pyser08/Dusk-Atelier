// '달' 화면(moonui.gen.js)을 앱에 붙이는 다리. 화면은 parts/가 그리고, 여기서는 실제 값을 읽어 주고 저장한다.
//   app.js와의 약속: el(창 안에 깔리는 상자), show(탭)·hero(머리)·look()(색)·esc()·quick(). 이전 화면을 고른 사람에게는 아무것도 만들지 않는다.
//   아직 이쪽에서 그리지 않는 화면은 앱의 화면(.rb-body)을 종이 안에 그대로 담는다.
import { SHELL, createMoonUI } from "./moonui.gen.js";
import { IMG } from "./img.gen.js";
import { createSetRows } from "./setrows.js";
import { createAddonFeed } from "./addonfeed.js";
import { createHomeFeed } from "./homefeed.js";
import { createCacheFeed } from "./cachefeed.js";
import { createManageFeed } from "./managefeed.js";
import { moonPoint } from "../moon/look.js";
import { icon } from "../icons.js";
import { h } from "../dom.js";
import { TABS, SECTION_NAMES, tabHidden, tabMissing } from "../tabs.js";

// 앱의 탭 ↔ 화면. 한 탭에 화면이 여럿이면(설정) 첫 번째가 대문
const SCREEN = { home: "home", "memory-home": "memory", "manage-home": "manage", "work-home": "work", settings2: "set" };
const TAB = { home: "home", memory: "memory-home", who: "memory-home", world: "memory-home", manage: "manage-home", work: "work-home", set: "settings2", cache: "settings2", turns: "settings2", addons: "settings2", grp: "settings2" };
// 아직 앱의 화면으로 가는 곳: 화면 이름 → [탭, 안쪽 화면]
const LEGACY = {
  world: (g) => ["memory", null, g === "line" ? "story" : g === "open" ? "open" : "people"], who: () => ["memory", null, "people"], rmap: ["relmap"], cards: ["cards"], branch: ["branches"], cocoa: ["cocoa"], memx: ["memory", null, "tools"],
  modules: ["modules"], chars: ["characters"], bot: ["characters"], plugs: ["plugins"], links: ["protlink"], aib: ["aibot"], persona: ["personabuilder"], prov: ["provider"], lookx: ["look"], chatth: ["tools", "chattheme"], elore: ["easylore"], sd: ["sdstudio"], dev: ["dev"], tools: ["tools"], stealth: ["stealth"], prompts: ["settings", "prompts"],
};
const NAV = { memory: "memory", manage: "manage", work: "work" };
const KID = { characters: "chars", modules: "modules", plugins: "plugs", protlink: "links", relmap: "rmap", cards: "cards", branches: "branch", cocoa: "cocoa", aibot: "aib", personabuilder: "persona", provider: "prov", look: "lookx", easylore: "elore", sdstudio: "sd", dev: "dev", tools: "tools", stealth: "stealth" };

export function createMoonHost({ win, body, state, prefs, go, moved, close, getCtx }) {
  const el = h("div", { class: "dkmw", hidden: true });
  let API = null, made = null, on = false, shown = "", base = {}, rows = null, ads = null, home = null, cache = null, man = null, saveT = 0, wiki = null, wfrom = null, wst = "wait";
  const ui = () => prefs.ui ?? {}, saveUi = (v) => { if (prefs.ui) Object.assign(prefs.ui, v); prefs.saveUi?.(v)?.catch?.((e) => getCtx().toast?.(`저장하지 못했어요: ${e?.message ?? e}`, { error: true })); };
  const tabOf = (t) => TABS.find((x) => x.id === t);
  const can = (t) => { const L = LEGACY[t]; if (!L || typeof L === "function") return true; const d = tabOf(L[0]); if (!d) return L[0] === "settings"; if (d.dev && !ui().devMode) return false; return !tabHidden(d, ui()) || tabMissing(d, ui()); };

  function make() {
    const ctx = getCtx();
    el.innerHTML = SHELL; win.append(el);
    rows = createSetRows(ctx, { toast: (t) => API?.toast(t) });
    ads = createAddonFeed(ctx, { toast: (t) => API?.toast(t), changed: (L) => API?.addons(L) });
    home = createHomeFeed(ctx, { changed: (o) => API?.fill(o) });
    cache = createCacheFeed(ctx, { changed: (o) => API?.fill(o) });
    man = createManageFeed(ctx, { toast: (t) => API?.toast(t), changed: (o) => API?.fill(o) });
    // 인물위키: 이 기기에 적힌 기록이면 이쪽에서 그리고, 아니면(BardWiki, 옛 장기기억) 앱의 화면을 쓴다
    const wkOn = () => wst !== "old";
    API = createMoonUI(el, {
      wiki: () => wiki, wikiOn: wkOn, wikiOld: (id, tab) => { wiki?.old(id, tab); (state.mem ??= {}).jump = "people"; go("memory", null); },
      move: async (all) => { const { openRegressHere } = await import("../screens/regress.js"); await openRegressHere(ctx, { all }); },
      img: IMG, set: rows, add: [], aim: rows.aim, ver: ctx.version,
      look: () => [moonPoint(ui().theme), state.mode !== "light"],
      saveLook: (c, dark) => ctx.setLookFrom?.(c, dark),
      fab: { choice: () => ctx.fab?.choice?.() ?? null, set: (L) => ctx.fab?.setChoice?.(L) },
      rail: () => (ui().moonRail === "n" ? "n" : "w"), setRail: (v) => saveUi({ moonRail: v === "n" ? "n" : "" }),
      pins: () => ui().moonPins ?? (ui().pins?.length ? [...new Set([...ui().pins, "cache.geminiPdf", "cache.trimOld", "story.fair", "story.outLen", "story.dice", "story.time", "cache.keepAlive"])] : null), setPins: (L) => { clearTimeout(saveT); saveT = setTimeout(() => saveUi({ moonPins: [...L] }), 300); },
      keep: (L) => rows.keepAll(L), open: (id) => rows.open(id),
      addOn: ads.on, addGet: ads.get, addDel: ads.del, addAll: ads.all, addCheck: ads.check, addFile: ads.file, addMake: ads.make, addOut: ads.out, addOpen: ads.open, addEdit: ads.edit,
      home, can, manage: man, pick: (k, id) => { if (k === "bot") { state.charSel = id; go("characters"); return true; } return false; }, close: () => close(), up: () => ctx.updateInfo?.(), bug: () => import("../screens/bugreport.js").then((m) => m.openBugReport(ctx)), imp: () => ctx.legacy.open(),
      legacy(t, g) { const L0 = LEGACY[t]; if (!L0 || (t === "who" || t === "world") && wkOn()) return false; const [tab, sub, jump] = typeof L0 === "function" ? L0(g) : L0; if (jump) { (state.mem ??= {}).jump = jump; } go(tab, sub ?? null); return true; },
      moved(t) { const tab = TAB[t]; if (tab) moved(tab); need(t); },
    });
    rows.onValues((v) => API.values(v));
    API.oldBox().append(body);
    const t = SCREEN[state.tab];
    made = API.boot(t ?? "home").then(async () => {
      if (!t) sync(true); else if (t === "home") API.rise();
      home.load(); ads.load(); cache.load(); if (t !== "home") need(t); else loadWiki();
      API.values(await rows.load());
    }).catch((e) => console.log("[Dusk 달]", e?.stack ?? e));
    return made;
  }
  // 이전 화면을 고르면 앱 화면을 원래 자리로 돌려놓는다
  function set(v, anchor) {
    if (v === on) return; on = v; el.hidden = !v; win.classList.toggle("rb-mui", v);
    if (!v) { if (API) win.insertBefore(body, anchor ?? null); shown = ""; }
    else if (API) { API.oldBox().append(body); API.look(moonPoint(ui().theme), state.mode !== "light"); }
  }
  // 앱 화면의 머리
  const headOf = (o) => { const t = tabOf(state.tab), sec = t?.section, nav = NAV[sec] ?? "home", back = o.back ? { label: o.back.label, run: o.back.run } : null;
    return { title: o.title ?? "", sub: o.sub ?? "", backTo: back, back: back ? ["x", back.label] : [nav === "home" ? "home" : nav, SECTION_NAMES[sec] ?? "홈"], nav, kid: state.tab === "tools" && ["chattheme", "themebuilder", "themestudio"].includes(state.sub) ? "chatth" : state.tab === "memory" ? { story: "world:line", open: "world:open", tools: "memx" }[state.mem?.page] ?? "world:ppl" : KID[state.tab], phase: o.phase ?? .75,
      acts: (o.actions ?? []).filter(Boolean).map((a) => ({ label: a.label, title: a.title, id: a.id, ghost: a.ghost, run: a.run, html: a.icon ? icon(a.icon, 18)?.outerHTML ?? "" : "" })) }; };
  function sync(moved) { API.old(headOf(base), moved); }
  // 앱이 화면을 그리려 할 때. true면 이쪽이 다 그렸으니 앱은 그리지 않는다
  function show(changed) {
    if (!on) return false;
    const t = SCREEN[state.tab], key = `${state.tab}|${state.sub ?? ""}`, was = shown; shown = key;
    if (!API) { make(); return !!t; }
    if (t) {
      if (TAB[API.at()] === state.tab && !changed) { refresh(); return true; }
      if (TAB[API.at()] !== state.tab || state.tab !== "settings2") API.go(t);
      else API.go("set");
      return true;
    }
    if (key !== was || API.at() !== "old") sync(true);
    return false;
  }
  // 인물위키 읽기: 장기기억 애드온이 내주는 것을 쓴다(애드온이 다시 켜지면 새것으로 바꾼다)
  async function loadWiki() {
    const ctx = getCtx(), make = ctx.ext?.get?.("svc", "memoryui")?.wikiFeed;
    if (!make) { wiki = wfrom = null; wst = "old"; return; }
    if (make !== wfrom) { wfrom = make; wiki = make(ctx, { toast: (t) => API?.toast(t), changed: (o) => API?.wiki(o), progress: (o) => API?.prog(o) }); }
    try { const c = await ctx.memory?.switches?.currentChat?.({ fresh: true }); if (!c) { wst = "ok"; API?.wiki({ people: [], lock: [], none: true, noChat: true }); return; } const r = await wiki.load({ chaId: c.chaId, chatId: c.chatId, ci: c.ci, ti: c.ti }); wst = r?.other ? "old" : "ok"; }
    catch (e) { console.log("[Dusk 달] 인물위키를 읽지 못했어요", e?.stack ?? e); wst = "old"; }
  }
  // 화면마다 다시 읽을 것
  const need = (t) => { if (t === "home") home.load(); if (["home", "memory", "who", "world"].includes(t) && !(wiki?.busy)) loadWiki(); if (t === "memory") home.load(); if (t === "home" || t === "cache" || t === "turns") cache.load(); if (t === "manage") getCtx().memory?.switches?.currentChat?.().then((c) => man.load(c && { id: c.chaId }), () => man.load()) ?? man.load(); };
  const refresh = () => { home.load(); ads.load(); rows.reload(); need(API.at()); };
  return {
    el, set, show, refresh,
    base(o) { base = o; if (API && on && !SCREEN[state.tab] && API.at() === "old" && shown === `${state.tab}|${state.sub ?? ""}`) sync(false); },
    hero(o) { base = { ...base, ...o }; if (API && on && API.at() === "old") sync(false); },
    heroBase: () => base,
    look() { if (API && on) API.look(moonPoint(ui().theme), state.mode !== "light"); },
    esc: () => (on && API ? API.esc() : false),
    find: () => API?.openFind(), quick: (open = true) => (open ? API?.quick() : API?.esc()),
    toast: (t) => API?.toast(t), at: () => API?.at(), api: () => API,
    opened(first) { if (!on || !API) return; refresh(); if (!first) API.rise(); },
  };
}
