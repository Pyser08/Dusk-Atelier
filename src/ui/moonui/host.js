// '달' 화면(moonui.gen.js)을 앱에 붙이는 다리. 화면은 parts/가 그리고, 여기서는 실제 값을 읽어 주고 저장한다.
//   app.js와의 약속: el(창 안에 깔리는 상자), show(탭)·hero(머리)·look()(색)·esc()·quick(). 이전 화면을 고른 사람에게는 아무것도 만들지 않는다.
//   아직 이쪽에서 그리지 않는 화면은 앱의 화면(.rb-body)을 종이 안에 그대로 담는다.
import { SHELL, createMoonUI } from "./moonui.gen.js";
import * as finder from "./finder.js";
import { IMG } from "./img.gen.js";
import { createSetRows } from "./setrows.js";
import { createAddonFeed } from "./addonfeed.js";
import { createHomeFeed } from "./homefeed.js";
import { createCacheFeed, keepAliveSay } from "./cachefeed.js";
import { createManageFeed } from "./managefeed.js";
import { createBotFeed } from "./botfeed.js";
import { createStartFeed } from "./startfeed.js";
import { createPlugFeed, createLinkFeed } from "./plugfeed.js";
import { createToolFeed } from "./toolfeed.js";
import { createCraftFeed } from "./craftfeed.js";
import { createAiFeed } from "./aifeed.js";
import { createShelfFeed } from "./shelffeed.js";
import { createPixFeed } from "./pixfeed.js";
import { createDevFeed } from "./devfeed.js";
import { createMakeFeed } from "./makefeed.js";
import { createThemeFeed } from "./themefeed.js";
import { createDiceFeed } from "./dicefeed.js";
import { createKitFeed } from "./kitfeed.js";
import { moonPoint } from "../moon/look.js";
import { normalizeTheme, parseThemeCode, simpleTheme } from "../theme.js";
import { sizeOf } from "../lookparts.js";
import { icon } from "../icons.js";
import { h } from "../dom.js";
import { logFailure } from "../../data/memlog.js";
import { loadUserName, watchUserName } from "../screens/memory/username.js";
import { TABS, SECTION_NAMES, tabHidden, tabMissing } from "../tabs.js";

// 앱의 탭 ↔ 화면. 한 탭에 화면이 여럿이면(설정) 첫 번째가 대문
const SCREEN = { characters: "chars", modules: "modules", home: "home", "memory-home": "memory", "manage-home": "manage", "work-home": "work", settings2: "set", plugins: "plugs", protlink: "links", tools: "tools", easylore: "elore", look: "lookx", dev: "dev", aibot: "aib", personabuilder: "persona", cards: "cards", branches: "branch", cocoa: "cocoa", relmap: "rmap" };
const TAB = { memx: "memory-home", rmap: "relmap", chatth: "work-home", kitx: "work-home", dev: "dev", aib: "aibot", persona: "personabuilder", cards: "cards", branch: "branches", cocoa: "cocoa", elore: "easylore", lookx: "look", plugs: "plugins", links: "protlink", tools: "tools", chars: "characters", bot: "characters", modules: "modules", home: "home", memory: "memory-home", who: "memory-home", world: "memory-home", manage: "manage-home", work: "work-home", set: "settings2", cache: "settings2", turns: "settings2", addons: "settings2", grp: "settings2" };
// 아직 앱의 화면으로 가는 곳: 화면 이름 → [탭, 안쪽 화면]
const LEGACY = {
  world: (g) => ["memory", null, g === "line" ? "story" : g === "open" ? "open" : "people"], who: () => ["memory", null, "people"], rmap: ["relmap"], cards: ["cards"], branch: ["branches"], cocoa: ["cocoa"], memx: ["memory", null, "tools"],
  prov: ["provider"], stealth: ["stealth"],
};
const NAV = { memory: "memory", manage: "manage", work: "work" };
const KID = { plugins: "plugs", protlink: "links", relmap: "rmap", cards: "cards", branches: "branch", cocoa: "cocoa", aibot: "aib", personabuilder: "persona", provider: "prov", look: "lookx", easylore: "elore", sdstudio: "sd", dev: "dev", tools: "tools", stealth: "stealth" };

export function createMoonHost({ win, body, state, prefs, go, moved, close, getCtx }) {
  const el = h("div", { class: "dkmw", hidden: true });
  let API = null, made = null, on = false, shown = "", base = {}, rows = null, ads = null, home = null, cache = null, man = null, bots = null, first = null, saveT = 0, guideEnd = null, plug = null, link = null, tool = null, craft = null, aim = null, theme = null, kit = null, shelf = null, pix = null, dev = null, maker = null, hadMem = false, wiki = null, wfrom = null, wst = "wait";
  // 신고 #334: 기억을 보여 주는 화면에서는 {{user}} 대신 지금 이름을 보인다(보이는 글만, 저장된 값은 그대로). 봇 설명·코드처럼 원문이 필요한 곳은 뺀다
  const NAMED = new Set(["home", "memory", "world", "who", "cards", "branch", "rmap", "memx"]); let nameMo = null;
  const named = (e) => !e.closest("pre,code,.cde") && NAMED.has(e.closest(".scr")?.dataset.s ?? API?.at());
  const ui = () => prefs.ui ?? {}, saveUi = (v) => { if (prefs.ui) Object.assign(prefs.ui, v); prefs.saveUi?.(v)?.catch?.((e) => getCtx().toast?.(`저장하지 못했어요: ${e?.message ?? e}`, { error: true })); };
  const setTheme = (p) => { const theme = simpleTheme({ ...ui().theme, ...p }); prefs.noteUi({ theme }); getCtx().applyTheme(); saveUi({ theme }); };
  const tabOf = (t) => TABS.find((x) => x.id === t);
  const NEED = { plugs: ["plugins"], links: ["protlink"], tools: ["tools"], elore: ["easylore"], lookx: ["look"], dev: ["dev"] };   // 앱의 탭이 숨겨져 있으면 같이 숨는 화면
  // 기억 카드는 기억카드 애드온이, 나뉜 채팅과 스킬은 장기기억 애드온이 자료를 내준다. 애드온이 옛 판이면 앱의 원래 화면을 연다.
  const MEMO = { cards: "cards", branch: "branch", cocoa: "skills", rmap: "relmap", memx: "tools" }, feeds = new Map(), feedOf = (svc) => { const ctx = getCtx(), make = ctx.ext?.get?.("svc", svc)?.moonFeed; if (!make) return null; let f = feeds.get(make); if (!f) { f = make(ctx, { changed: (o) => API?.fill(o), ai: aim }); feeds.set(make, f); } return f; };
  const memo = { get cards() { return feedOf("cards"); }, get branch() { return feedOf("memoryui")?.branch; }, get relmap() { return feedOf("memoryui")?.relmap; }, get skills() { return feedOf("memoryui")?.skills; }, get tools() { return feedOf("memoryui")?.tools; } };
  let oldAt = ""; const scrOf = () => (state.tab === oldAt || state.tab === "tools" && state.sub ? (/^(chattheme|themebuilder|themestudio)$/.test(state.sub) ? "chatth" : undefined) : (MEMO[SCREEN[state.tab]] && !memo[MEMO[SCREEN[state.tab]]] ? undefined : SCREEN[state.tab]));   // 새 화면이 있어도 앱의 화면을 잠깐 열 때(oldGo)
  const can = (t) => { const L = LEGACY[t] ?? NEED[t]; if (!L || typeof L === "function") return true; const d = tabOf(L[0]); if (!d) return L[0] === "settings"; if (d.dev && !ui().devMode) return false; return !tabHidden(d, ui()) || tabMissing(d, ui()); };

  function make(at) {
    const ctx = getCtx();
    el.innerHTML = SHELL; win.append(el); hadMem = !!ctx.memory?.store; ctx.moonGuide = guide; loadUserName(ctx).finally(() => { nameMo ??= watchUserName(el, named); });
    rows = createSetRows(ctx, { toast: (t) => API?.toast(t) });
    ads = createAddonFeed(ctx, { toast: (t) => API?.toast(t), changed: (L) => API?.addons(L) });
    home = createHomeFeed(ctx, { changed: (o) => API?.fill(o) });
    cache = createCacheFeed(ctx, { changed: (o) => API?.fill(o) });
    man = createManageFeed(ctx, { toast: (t) => API?.toast(t), changed: (o) => API?.fill(o) });
    bots = createBotFeed(ctx, { toast: (t) => API?.toast(t), listed: () => loadMan(), refreshed: (id, item) => API?.botIn(id, item) });
    first = createStartFeed(ctx); plug = createPlugFeed(ctx, { changed: (o) => API?.fill(o) }); link = createLinkFeed(ctx, { changed: (o) => API?.fill(o) }); tool = createToolFeed(ctx, { changed: (o) => API?.fill(o), mods: () => loadMan() }); craft = createCraftFeed(ctx); aim = createAiFeed(ctx); aim.load(); maker = createMakeFeed(ctx, { changed: (o) => API?.fill(o), ai: aim, listed: () => loadMan() }); dev = createDevFeed(ctx, { changed: (o) => API?.fill(o) }); pix = createPixFeed(ctx, { changed: (o) => API?.fill(o), ai: aim }); shelf = createShelfFeed(ctx, { changed: (o) => API?.fill(o) }); theme = createThemeFeed(ctx, { changed: (o) => API?.fill(o), ai: aim }); kit = createKitFeed(ctx, { changed: (o) => API?.fill(o) });
    // 인물위키: 이 기기에 적힌 기록이면 이쪽에서 그리고, 아니면(BardWiki, 옛 장기기억) 앱의 화면을 쓴다
    const wkOn = () => wst !== "old";
    API = createMoonUI(el, {
      wiki: () => wiki, wikiOn: wkOn, wikiOld: (id, tab) => { wiki?.old(id, tab); (state.mem ??= {}).jump = "people"; go("memory", null); }, memPage: (p) => { const m = (state.mem ??= {}); m.page = "pot"; m.potTab = p; go("memory", null); },
      move: async (all) => { const { openRegressHere } = await import("../screens/regress.js"); await openRegressHere(ctx, { all }); },
      img: IMG, set: rows, add: [], aim: rows.aim, ver: ctx.version, finder,
      look: () => [moonPoint(ui().theme), state.mode !== "light"],
      deco: {
        get: () => ui().moonLook ?? {}, set: (v) => { prefs.noteUi({ moonLook: v }); return prefs.saveUi({ moonLook: v }); },
        mode: (v) => { if (v) setTheme({ mode: v }); return ui().theme?.mode ?? "auto"; },
        zoom: (v) => { if (v) setTheme({ zoom: v, size: sizeOf(v) }); return normalizeTheme(ui().theme).zoom; },
        old: (t) => { const o = parseThemeCode(t), k = o?.look ?? o?.theme ?? o; return k ? { pick: k.point ?? k.a, dark: k.mode ? k.mode === "dark" ? 1 : 0 : null } : null; },
      },
      saveLook: (c, dark) => ctx.setLookFrom?.(c, dark),
      fab: { choice: () => ctx.fab?.choice?.() ?? null, set: (L) => ctx.fab?.setChoice?.(L) },
      rail: () => (ui().moonRail === "n" ? "n" : "w"), setRail: (v) => saveUi({ moonRail: v === "n" ? "n" : "" }),
      pins: () => ui().moonPins ?? (ui().pins?.length ? [...new Set([...ui().pins, "cache.geminiPdf", "cache.trimOld", "story.fair", "story.outLen", "story.dice", "story.time", "cache.keepAlive"])] : null), setPins: (L) => { clearTimeout(saveT); saveT = setTimeout(() => saveUi({ moonPins: [...L] }), 300); },
      room: (set) => { try { return globalThis.__duskRoomSay?.(Number(set) || 0) ?? null; } catch { return null; } },   // 신고 #375: 옛 대화 자르는 한도가 지금 채팅에서 실제로 얼마인지
      ka: () => { try { return keepAliveSay(ctx.memory?.injector?.gemTail?.keepAlive?.status?.()); } catch { return null; } },   // 신고 #363: 캐시 지키기가 지금 어떤지(다음 시각·멈춘 까닭)
      keep: (L) => rows.keepAll(L), open: (id) => rows.open(id),
      addOn: ads.on, addGet: ads.get, addDel: ads.del, addAll: ads.all, addCheck: ads.check, addFile: ads.file, addMake: ads.make, addOut: ads.out, addOpen: ads.open, addEdit: ads.edit,
      tagFix: () => import("../screens/assetfix.js").then((m) => m.openAssetFix(ctx)), home, memLoad: () => loadWiki(), can, oldGo: (tab, view) => { oldAt = tab; if (tab === "plugins") state.pluginView = view; state.tab = ""; go(tab); }, plug, link, tool, craft, aiq: aim, theme, kit, shelf, pix, dev, make: maker, memo, manage: man, start: { ...first, end: guideDone }, bot: bots, modLinks: async (id, anchor) => { const e = (await ctx.svc.load()).entries.find((x) => x.module.id === id); if (e) (await import("../screens/modlinks.js")).openModuleLinks(ctx, e, anchor, { refresh: () => loadMan() }); }, close: () => close(), up: () => ctx.updateInfo?.(), bug: () => import("../screens/bugreport.js").then((m) => m.openBugReport(ctx)), imp: () => ctx.legacy.open(),
      dice: createDiceFeed(ctx),
      legacy(t, g) { const L0 = LEGACY[t]; if (!L0 || (t === "who" || t === "world") && wkOn() || MEMO[t] && memo[MEMO[t]]) return false; const [tab, sub, jump] = typeof L0 === "function" ? L0(g) : L0; if (jump) { (state.mem ??= {}).jump = jump; } go(tab, sub ?? null); return true; },
      moved(t) { const tab = TAB[t]; oldAt = ""; if (tab) moved(tab); need(t); },
    });
    rows.onValues((v) => API.values(v));
    API.oldBox().append(body);
    const t = at ?? scrOf();
    made = API.boot(t ?? "home").then(async () => {
      if (!t) sync(true); else if (t === "home") API.rise();
      home.load(); ads.load(); cache.load(); if (t !== "home") need(t); else loadWiki();
      API.values(await rows.load());
    }).catch((e) => console.log("[Dusk 달]", e?.stack ?? e));
    return made;
  }
  // 장기기억을 새로 받거나 지우면 설정 줄이 달라진다: 화면을 새로 만든다
  function rebuild() { if (!API) return made; const at = ["addons", "cache", "turns"].includes(API.at()) && TAB[API.at()] === state.tab ? API.at() : undefined; /* 신고 #349: 애드온 화면에서 장기기억을 켜고 끄면 설정 첫 화면으로 튀었다 */ ads?.dispose?.(); body.remove(); el.innerHTML = ""; API = null; wiki = wfrom = null; wst = "wait"; return make(at); }
  const memMoved = () => !!API && hadMem !== !!getCtx().memory?.store;
  // 첫 설정과 둘러보기(onboarding.js, tour.js가 부른다)
  const guide = { on: () => on && !!API,
    start: (o) => new Promise((r) => { guideEnd = r; (async () => { await made; if (state.tab !== "home") go("home"); await API.start(o); })().catch((e) => { console.log("[Dusk 달] 첫 설정을 열지 못했어요", e?.stack ?? e); r(); }); }),
    tour: async (k = "all") => { await made; if (state.tab !== "home") go("home"); await API.tour(k); }, pick: () => API?.tour() };
  async function guideDone(scr, adv) {
    const ctx = getCtx(), { markDone } = await import("../onboarding.js"); await markDone(ctx);
    if (scr === "old") { await first.adv(adv); await first.look("old"); go("home"); const { openTour } = await import("../tour.js"); await openTour(ctx); ctx.toast?.("새 화면은 꾸미기의 ‘화면 모양’에서 다시 고를 수 있어요"); }
    else { if (memMoved()) await rebuild(); await API.tour("all"); }
    const r = guideEnd; guideEnd = null; r?.(true);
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
    if (memMoved() && !API.busy()) rebuild();
    if (state.tab !== oldAt) oldAt = "";
    const t = scrOf(), key = `${state.tab}|${state.sub ?? ""}`, was = shown; shown = key;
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
    if (!make) { await loadUserName(ctx); wiki = wfrom = null; wst = "old"; return; }   // 채팅을 바꾸면 이름도 바뀐다. 애드온의 load는 읽은 채팅으로 이름을 스스로 챙긴다(신고 #377: 같은 채팅을 두 번 읽었다)
    if (make !== wfrom) { wfrom = make; wiki = make(ctx, { toast: (t) => API?.toast(t), changed: (o) => API?.wiki(o), progress: (o) => API?.prog(o) }); }
    try { const c = await ctx.memory?.switches?.currentChat?.({ fresh: true }); if (!c) { await loadUserName(ctx); wst = "ok"; API?.wiki({ people: [], lock: [], none: true, noChat: true }); return; } const r = await wiki.load({ chaId: c.chaId, chatId: c.chatId, ci: c.ci, ti: c.ti }); wst = r?.other ? "old" : "ok"; }
    catch (e) { console.log("[Dusk 달] 인물위키를 읽지 못했어요", e?.stack ?? e);
      // 신고 #362: 저장된 기억을 못 읽은 것뿐인데 '0개를 기억했어요'와 '나머지도 기억하기'가 나와 다시 분석하게 만들었다 → 못 읽었다고 말하고 다시 읽기를 준다
      if (e?.code === "unreadable") { wst = "ok"; API?.wiki({ people: [], lock: [], none: true }); API?.prog({ total: 0, left: 0, lost: String(e.message) }); return logFailure({ area: "인물 위키 화면", title: "저장된 기억을 읽지 못했어요", error: e }); }
      logFailure({ area: "인물 위키 화면", title: "기록을 읽지 못해 옛 화면으로 열어요", error: e }); wst = "old"; }
  }
  // 화면마다 다시 읽을 것
  const bad = (e) => { console.log("[Dusk 달] 기억 화면을 읽지 못했어요", e?.stack ?? e); API?.toast(`읽지 못했어요: ${String(e?.message ?? e).replace(/</g, "&lt;")}`); };
  const need = (t) => { if (t === "set" || t === "grp") rows.reload(["app.stats", "app.cacheStats", "app.breaks", "app.breakText"]); if (t === "home") home.load(); if (["home", "memory", "who", "world", "rmap", "cards", "branch", "memx"].includes(t) && !(wiki?.busy)) loadWiki(); if (t === "memory") home.load(); if (t === "home" || t === "cache" || t === "turns") cache.load(); if (["manage", "chars", "modules", "memx"].includes(t)) loadMan(); if (t === "plugs") plug.load(); if (t === "tools") tool.load(); if (t === "chatth") theme.load(); if (t === "kitx") { kit.load().catch(bad); loadMan(); } if (t === "elore") shelf.load(); if (t === "sd") pix.load(); if (t === "dev") dev.load(); if (t === "persona") maker.persona.load(); if (MEMO[t]) memo[MEMO[t]]?.load().catch(bad); if (t === "aib") loadMan(); if (t === "links") { link.load(); if (!plug.can()) loadMan(); } };
  const loadMan = async () => { const c = await getCtx().memory?.switches?.currentChat?.().catch(() => null); return man.load(c && { id: c.chaId }); };
  const refresh = () => { home.load(); ads.load(); rows.reload(); need(API.at()); };
  return {
    el, set, show, refresh,
    base(o) { base = o; if (API && on && !scrOf() && API.at() === "old" && shown === `${state.tab}|${state.sub ?? ""}`) sync(false); },
    hero(o) { base = { ...base, ...o }; if (API && on && API.at() === "old") sync(false); },
    heroBase: () => base,
    look() { if (API && on) API.look(moonPoint(ui().theme), state.mode !== "light"); },
    esc: () => (on && API ? API.esc() : false),
    find: () => API?.openFind(), quick: (open = true) => (open ? API?.quick() : API?.esc()),
    toast: (t) => API?.toast(t), at: () => API?.at(), api: () => API,
    opened(first) { if (!on || !API) return; refresh(); if (API.at() === "bot") bots?.again(); if (!first) API.rise(); },
  };
}
