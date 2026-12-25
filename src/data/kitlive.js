// 리스 꾸미기를 실제로 입힌다. 봇을 옮기면 그 봇에 고른 꾸미기로 바뀐다.
// ─ 리스 데이터(theme·guiHTML·customCSS)에는 '늘 쓰는 꾸미기'를 적어 둔다 → 새로고침하면 Dusk가 켜지기 전부터 그 모습이다.
// ─ 봇마다 다른 꾸미기는 화면의 <style id="customcss">만 갈아 끼운다(모든 꾸미기의 채팅 HTML이 같아서 다시 그릴 것이 없다).
// ─ 켜기 전 모습(base)은 처음 쓸 때 한 번 받아 두고, 끄거나 Dusk를 끄면 그대로 돌려놓는다.
// ─ 다른 곳에서 리스 모양을 바꿨으면(우리 표시가 사라짐) 덮어쓰지 않고 물러난다.
import { kitSkin, kitLayout } from "./risukit.js";
import { mountKit, readValues } from "./risukit-view.js";
import { isSkin, normLayout } from "./risuskin.js";
import { hostOf, SPOT } from "./risuskin-hosts.js";
import { createNamer } from "./kitnames.js";
import { iconMarkup } from "../ui/icons.js";
import { createKitStore, pickKit, restKit, PLAIN } from "./kitstore.js";

/** 내용이 같은지만 보는 짧은 표시(FNV-1a) */
const shortHash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
const pad = (n) => String(n).padStart(2, "0"), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEEP = { "보내기 버튼": ".button-icon-send", "글 쓰는 칸": "textarea" };
const calm = () => { try { return globalThis.matchMedia?.("(prefers-reduced-motion:reduce)").matches === true; } catch { return false; } };
export function clock(n = new Date()) { const H = n.getHours(); return { hour: H, time: `${H < 12 ? "오전" : "오후"} ${H % 12 || 12}:${pad(n.getMinutes())}`, date: `${n.getMonth() + 1}월 ${n.getDate()}일 ${"일월화수목금토"[n.getDay()]}요일`, part: H < 6 ? "새벽" : H < 12 ? "아침" : H < 18 ? "낮" : H < 21 ? "저녁" : "밤" }; }
/** 이 꾸미기가 대화를 읽어야 하는지. 안 쓰면 아예 읽지 않는다(긴 채팅은 통째로 복사된다) */
export function kitNeeds(kit) { const t = JSON.stringify(kit.parts); return { chat: Object.keys(kit.read).length > 0 || /\{\s*(?:last|chat|var|user)\b/.test(t) || t.includes('"who":"user"') || t.includes('"vars"'), list: t.includes('"chats"'), any: kit.parts.length > 0 || !!kit.look.fall || !!kit.look.backdrop?.image }; }

export function youOf(d, bound) { const L = d?.personas ?? [], p = (bound && L.find((x) => x?.id === bound)) || L[d?.selectedPersona ?? 0]; return { name: p?.name ?? "", icon: p?.icon ?? "" }; }

/** busy(봇): 답을 쓰는 중인지. docOf(): 리스 화면 문서(권한을 새로 물어도 되는 자리에서만 ask=true). ask(이름, 값) → 글 또는 null */
export function createKits(api, { docOf, ask = async () => null, toast = () => {}, openDusk = () => {}, log = () => {}, onYield = () => {}, clear = async () => {}, busy = () => false, pollMs = 900 } = {}) {
  const store = createKitStore(api); let cha = null, idx = -2, chat = -1, chatId = "", me = null, dead = false, timer = 0, beat = 0, doc = null, clickOff = null, hook = null, lastClick = 0, error = "", chain = Promise.resolve(), view = null, live = null, unsupported = false, asked = false, app = ""; const subs = new Set(), faces = new Map(); let talk = { name: "", msgs: [], vars: {}, list: null, id: "" }, you = { name: "", icon: "" }, dirty = true;
  const S = () => store.S, tell = () => { for (const f of subs) try { f(); } catch { /* 화면이 닫힘 */ } }, serial = (f) => { const r = chain.then(f, f); chain = r.catch(() => {}); return r; }, wanted = () => !S().off && (!!S().def || Object.values(S().bots).some((x) => x !== PLAIN));
  const db = (keys, o) => api.getDatabase(keys, ...(o ? [o] : []));
  async function skinOf(id) { const k = await store.kit(id); if (!k) return null; const alt = !!S().alt[id] && !!k.look.alt, s = kitSkin(k, { alt, host: app || "risu", pos: S().pos[id] ?? null }); return { kit: k, ...s, sig: `${id}|${alt ? 1 : 0}|${shortHash(s.css)}`, bg: (alt ? k.look.alt : k.look.colors).bg }; }

  // ── 리스 데이터 ──
  const say = (t) => { error = t; };
  /** 다른 곳에서 모양을 바꿨다: 그쪽을 살리고 꾸미기만 멈춘다 */
  async function stepAside(d) { S().off = true; S().put = null; await store.save(); if (isSkin(d?.customCSS)) await api.setDatabaseLite({ customCSS: S().base?.css ?? "", ...(d.theme === "customHTML" ? { theme: S().base?.theme || "", guiHTML: S().base?.html ?? "" } : {}) }); await undress(); onYield(); tell(); }
  /** rest: 적어 둘 꾸미기(skinOf) 또는 null(원래 모습). false면 물러났거나 못 썼다 */
  async function write(rest) {
    if ((rest?.sig ?? null) === S().put) return true;
    const d = await db(["theme", "customCSS", "guiHTML"]); if (!d) { say("리스 데이터를 읽지 못했어요. 권한 창에서 허락한 뒤 다시 눌러 주세요."); return false; } const ours = isSkin(d.customCSS);
    if (S().put && (!ours || d.theme !== "customHTML")) { if (!asked) { await stepAside(d); return false; } if (ours && S().base) S().base.theme = d.theme ?? ""; }   // 사용자가 방금 고른 것이면 지금 모양을 새 원래 모습으로 삼는다
    if (!ours) S().base = { theme: d.theme ?? "", css: d.customCSS ?? "", html: d.guiHTML ?? "" }; else if (!S().base) S().base = { theme: "", css: "", html: "" };
    const b = S().base; S().put = rest?.sig ?? null; await store.save(); if (!rest && !ours) return true;   // 원래 모습 그대로였다
    await again(() => api.setDatabaseLite(rest ? { theme: rest.theme, guiHTML: rest.html, customCSS: rest.css } : { theme: b.theme, guiHTML: b.html, customCSS: b.css }));
    const c = await db(["customCSS"]); if (isSkin(c?.customCSS) !== !!rest) { S().put = rest ? null : S().put; await store.save(); say("리스가 Dusk의 저장을 막았어요. 권한 창에서 허락한 뒤 다시 눌러 주세요."); return false; }
    return true;
  }

  // ── 지금 화면 ──
  const page = async (may) => { if (doc) return doc; try { doc = await docOf(may); } catch { doc = null; } return doc; };
  /** 어느 리스인지(본가·포켓리스·리스바드). 켜지는 중이라 아직 화면이 없으면 조금 기다린다. 못 쓰는 리스면 "" */
  async function which(tries = 1) { const d = await page(); for (let i = 0; !app && d && i < tries; i++) { if (i) await sleep(300); app = await hostOf(d); } return app; }
  /** 리스 데이터 쓰기. 포켓리스는 허락을 받은 바로 그 한 번은 쓰지 않고 오류를 낸다 → 다시 읽고 한 번 더 */
  const again = async (f) => { try { return await f(); } catch (e) { if (/just granted/.test(String(e?.message ?? e))) return f(); throw e; } };
  async function paint(css) { const d = await page(); if (!d) return false; const e = await d.querySelector("#customcss"); if (!e) return false; await e.setTextContent(css); return true; }
  async function curtain(bg) {   // 꾸미기가 바뀌는 순간을 그 색의 막으로 덮었다 걷는다. 누르는 것은 막지 않는다
    if (calm()) return () => {}; const d = await page(), body = await d?.querySelector("body"); if (!body) return () => {};
    const e = await d.createElement("div"), css = (o) => `position:fixed;inset:0;z-index:9998;pointer-events:none;background:${bg};opacity:${o};transition:opacity .36s cubic-bezier(.22,.9,.3,1)`; await e.setAttribute("x-dusk", "kit-veil"); await e.setStyleAttribute(css(1)); await body.appendChild(e);
    return async () => { try { await e.setStyleAttribute(css(0)); await sleep(380); } finally { await e.remove().catch?.(() => {}); } };
  }
  async function undress() { const v = view; view = null; live = null; if (v) await v.stop().catch(() => {}); await paint(S().base?.css ?? ""); }
  /** 지금 봇에 맞는 모습으로. 실제로 바뀌었으면 true */
  const settle = ({ soft = true } = {}) => serial(async () => {
    if (dead) return false; await which(); const id = pickKit(S(), cha), rid = restKit(S(), cha), now = id && (await skinOf(id)), rest = rid === id ? now : rid && (await skinOf(rid)); if (id && !now) { say("꾸미기 파일을 읽지 못했어요. 파일을 다시 불러와 주세요."); log("꾸미기 읽기 실패", id); }
    const sig = now?.sig ?? null, first = live === null && S().put === sig, change = (live?.sig ?? null) !== sig; if (!change && (rest?.sig ?? null) === S().put) return false;
    if (now && !(await page())) { say("리스 화면을 꾸미려면 ‘화면 바꾸기’ 권한이 필요해요."); return false; }
    const open = change && !first && soft ? await curtain(now?.bg ?? "#0b0d11") : null;
    try {
      if (!(await write(now ? rest ?? now : null))) return false; error = "";
      if (change) { if (!now) await undress(); else { if (!first) await paint(now.css); const v = view; view = null; if (v) await v.stop().catch(() => {}); live = { id, sig, css: now.css, kit: now.kit, need: kitNeeds(now.kit) }; dirty = true; if (live.need.any) { view = mountKit(hostFor(live), now.kit); await view.tick().catch((e) => log("부품 그리기", e?.message ?? e)); } } }
    } finally { if (open) open().catch?.(() => {}); }
    tell(); return change;
  });

  // ── 부품에 줄 값 ──
  const face = async (id) => { if (!id) return ""; if (!faces.has(id)) { if (faces.size > 24) faces.clear(); let s = ""; try { const b = await api.readImage(id), a = b && new Uint8Array(b.buffer ?? b); if (a?.length) { for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); const t = a[0] === 0xff ? "jpeg" : a[0] === 0x52 ? "webp" : a[0] === 0x47 ? "gif" : "png"; s = `data:image/${t};base64,${btoa(s)}`; } } catch { s = ""; } faces.set(id, s); } return faces.get(id); };
  // 내 이름과 얼굴: 리스는 플러그인에 username을 주지 않는다(allowedDbKeys에 없음) → 페르소나에서 읽는다. 채팅에 따로 묶은 페르소나가 먼저
  const self = async (bound) => youOf(await db(["personas", "selectedPersona"]).catch(() => null), bound);
  async function readTalk(need) {
    if (!dirty) return; dirty = false; if (idx < 0) { you = await self(); talk = { name: "", msgs: [], vars: {}, list: null, id: "" }; return; }
    const c = need.chat || need.list ? await api.getChatFromIndex(idx, chat).catch(() => null) : null; you = await self(c?.bindedPersona); if (c) { talk = { ...talk, name: c.name ?? "", msgs: (c.message ?? []).map((m) => ({ role: m.role, data: m.role === "char" || m === c.message.at(-1) ? String(m.data ?? "") : "" })).slice(-60), count: c.message?.length ?? 0, vars: { ...(c.scriptstate ?? {}) }, id: String(c.id ?? chat) }; }
    if (need.list) { if (talk.list?.idx !== idx || !talk.list.rows[chat] || talk.list.stale) { const b = await api.getCharacterFromIndex(idx).catch(() => null); talk.list = { idx, rows: (b?.chats ?? []).map((x) => ({ name: x.name ?? "", count: x._placeholder ? "" : x.message?.length ?? 0 })) }; } if (c && talk.list.rows[chat]) talk.list.rows[chat] = { name: talk.name, count: talk.count }; }
  }
  // 본가에는 한 칸만 고치는 길(patchDatabase)이 있다. 다른 두 리스에는 없어서 방금 읽은 것을 고쳐 다시 넣는다 → 답을 쓰는 중이면 새 글이 지워질 수 있어 하지 않는다
  const same = () => ({ op: "test", path: ["characters", idx, "chaId"], value: cha });
  /** 답을 쓰는 중인지. 아직 글이 안 나온 때는 봇 데이터로는 모른다 → 멈춤 버튼이 떠 있는지도 본다 */
  const writing = async (c) => busy(c) || !!(await (await page())?.querySelector(`${SPOT[app].bar}>button>.loadmove`));
  async function goChat(i) {
    if (idx < 0 || !cha || !(i >= 0)) return; if (app === "risu") await api.patchDatabase?.([same(), { op: "replace", path: ["characters", idx, "chatPage"], value: i }]);
    else if (i !== chat) await again(async () => { const c = await api.getCharacterFromIndex(idx); if (c?.chaId !== cha || !c.chats?.[i]) return; if (await writing(c)) return toast("답을 쓰는 중이에요. 끝난 뒤에 옮겨 주세요."); await api.setCharacterToIndex(idx, { ...c, chatPage: i }); });
    dirty = true; setTimeout(poke, 60);
  }
  async function putVar(k, v) {
    if (idx < 0 || !cha) return; const key = `$${k}`, c = await api.getChatFromIndex(idx, chat);
    if (app === "risu") { const at = ["characters", idx, "chats", chat, "scriptstate"]; /* 본가는 test와 replace만 받는다(없던 칸도 replace로 만든다) */ await api.patchDatabase?.(c?.scriptstate ? [same(), { op: "replace", path: [...at, key], value: v }] : [same(), { op: "replace", path: at, value: { [key]: v } }]); }
    else { let ok = false; await again(async () => { const n = await api.getChatFromIndex(idx, chat); if (!n || (c?.id && n.id !== c.id)) return; if (await writing({ chats: [n] })) return toast("답을 쓰는 중이에요. 끝난 뒤에 눌러 주세요."); await api.setChatToIndex(idx, chat, { ...n, scriptstate: { ...(n.scriptstate ?? {}), [key]: v } }); ok = true; }); if (!ok) return; }
    talk.vars = { ...talk.vars, [key]: v };
  }
  const hostFor = (L) => ({
    spot: SPOT[app || "risu"],
    q: async (s) => (await page())?.querySelector(s) ?? null, make: async () => (await page()).createElement("div"),
    data: async (read) => { await readTalk(L.need); const vars = Object.fromEntries(Object.entries(talk.vars).map(([k, v]) => [k.replace(/^\$/, ""), v])); return { char: { name: me?.name ?? "", img: await face(me?.image) }, user: { name: you.name, img: await face(you.icon) }, chat: { name: talk.name, count: talk.count ?? 0, index: chat }, chats: (talk.list?.rows ?? []).map((x, i) => ({ ...x, index: i, on: i === chat })), last: talk.msgs.at(-1)?.data ?? "", var: vars, read: readValues(read, talk.msgs.filter((m) => m.role === "char").map((m) => m.data)), now: clock() }; },
    load: () => store.my(L.id, `${cha ?? ""}:${talk.id || chat}`), save: (v) => store.setMy(L.id, `${cha ?? ""}:${talk.id || chat}`, v, L.kit.my), ask, toast,
    chat: goChat,
    look: async () => { const k = L.id; if (S().alt[k]) delete S().alt[k]; else S().alt[k] = true; await store.save(); settle({ soft: true }).catch(() => {}); }, dusk: async () => { openDusk(); },
    setVar: putVar,
  });

  // ── 봇·채팅이 바뀌었는지 ──
  async function who(i) { if (i < 0) return { id: null }; if (app && app !== "risu") { const c = await api.getCharacterFromIndex(i); return c ? { id: c.chaId, name: c.name, image: c.image } : { id: null }; }   // 두 리스는 고른 칸만 읽지 못한다 → 모든 봇 대신 이 봇만
    const d = await db(["characters"], { include: { characters: ["chaId", "name", "image", "type"] } }), c = d?.characters?.[i]; return c ? { id: c.chaId, name: c.name, image: c.image } : { id: null }; }
  let looking = false; async function look() {
    if (dead || looking) return; looking = true;
    try {
      const i = await api.getCurrentCharacterIndex(); let c = -1; if (i >= 0) try { c = await api.getCurrentChatIndex(); } catch { c = -1; } const moved = i !== idx, turned = moved || c !== chat; if (moved) { idx = i; me = await who(i); cha = me.id; } if (turned) { chat = c; dirty = true; }
      if (moved) { if (!(await settle()) && view) await view.tick(); } else if (turned && view) await view.tick();
    } catch (e) { log("봇 확인", e?.message ?? e); } finally { looking = false; }
  }
  const poke = () => { look(); if (view) view.tick().catch(() => {}); };
  async function pulse() {
    if (dead) return; await look(); beat++; if (!live) return;
    if (view && beat % 3 === 0) await view.tick().catch(() => {});
    if (beat % 5 === 0) await serial(async () => {   // 리스가 글자색을 바꾸면 화면의 CSS를 자기 것으로 되돌려 놓는다 → 우리 것이 아니면 다시
      if (!live || dead) return; const e = await (await page())?.querySelector("#customcss"), t = e ? await e.textContent() : null; if (t === live.css) return;
      const d = await db(["theme", "customCSS"]); if (d && (!isSkin(d.customCSS) || d.theme !== "customHTML")) return stepAside(d); await paint(live.css);
    });
    if (beat % 12 === 0) await serial(async () => { const d = live && !dead && (await db(["theme"])); if (d && d.theme !== "customHTML") await stepAside(await db(["theme", "customCSS"])); });
  }
  const loop = () => { timer = setTimeout(async () => { await pulse().catch((e) => log("확인", e?.message ?? e)); if (!dead && timer) loop(); }, pollMs); timer.unref?.(); };
  const onOut = (t) => { if (live?.need.chat || live?.need.list) for (const ms of [900, 3200]) setTimeout(() => { dirty = true; view?.tick().catch(() => {}); }, ms); return t; };
  // 왼쪽 위 메뉴의 플러그인 항목에 이름 붙이기(꾸미기를 입힌 동안만)
  const naming = createNamer({ page, plugins: async () => (await db(["plugins"]))?.plugins ?? [], own: [{ name: "Dusk Atelier", icon: iconMarkup("module", 20) }], log }), names = () => { if (live && !dead) naming(); };
  async function watch() {
    if (timer || dead) return; idx = -2; await look(); if (!live && !unsupported) await settle({ soft: false }); loop(); const d = await page();
    if (d && !clickOff) { const id = await d.addEventListener("click", () => { for (const ms of [0, 60, 200, 500]) setTimeout(look, ms); for (const ms of [30, 160, 700]) setTimeout(names, ms); const n = Date.now(); if (live?.need.chat && n - lastClick > 4000) { lastClick = n; setTimeout(() => { dirty = true; view?.tick().catch(() => {}); }, 700); } }); clickOff = async () => { try { await d.removeEventListener("click", id); } catch { /* 이미 없음 */ } }; }
    if (!hook && typeof api.addRisuScriptHandler === "function") { hook = onOut; try { await api.addRisuScriptHandler("output", onOut); } catch { hook = null; } }
  }
  async function rest() { clearTimeout(timer); timer = 0; const f = clickOff; clickOff = null; if (f) await f(); if (hook) { try { await api.removeRisuScriptHandler?.("output", hook); } catch { /* 이미 없음 */ } hook = null; } }

  /** 입힌 뒤 꼭 필요한 것이 보이는지. 채팅이 닫혀 있거나 못 재면 빈 목록 */
  async function lost() { const d = await page(), bar = d && idx >= 0 ? await d.querySelector(SPOT[app || "risu"].bar) : null; if (!bar) return []; const out = []; for (const [n, s] of Object.entries(KEEP)) { const e = await bar.querySelector(s); if (!e) continue; const r = await e.getBoundingClientRect(); if (r.width < 24 || r.height < 20 || r.right < 8 || r.bottom < 8) out.push(n); } return out; }
  // ── 버튼 자리 옮기기(ui/kitmove.js가 화면 위에 손잡이를 그린다) ──
  async function rects() {
    const d = await page(), p = SPOT[app || "risu"], B = p.bar, T = ".chat-message-container:first-of-type .dn-t", plus = app === "risu" ? `${B}>button:last-of-type:not(.button-icon-send):not([aria-labelledby=cancel])` : `${B}>button[data-slot="dropdown-menu-trigger"]`;
    const q = async (s) => { const e = await d.querySelector(s), r = e && (await e.getBoundingClientRect()); return r?.width ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null; };
    const [side, menu, send, un, re, row, pill, stage] = await Promise.all([`${p.stage}>button.absolute`, plus, `${B}>.button-icon-send`, `${T} .button-icon-unreroll`, `${T} .button-icon-reroll`, `${T} .button-icon-menu`, `${B}>textarea`, p.stage].map(q));
    const L = [un, re].filter(Boolean), box = (f, k) => f(...L.map((x) => x[k])), roll = L.length ? { left: box(Math.min, "left"), top: box(Math.min, "top"), right: box(Math.max, "right"), bottom: box(Math.max, "bottom") } : null; if (roll) { roll.width = roll.right - roll.left; roll.height = roll.bottom - roll.top; }
    return { side, menu, send, roll, row, pill, stage, fix: app === "bard" ? stage : null };   // 바드의 채팅 칸은 떠 있는 것의 기준도 겸한다
  }
  /** 지금 입힌 꾸미기의 버튼을 옮길 준비. 못 옮기면 why: none(입힌 것이 없음) · chat(채팅이 닫혀 있음) */
  async function mover() {
    await store.load(); if (!live || !(await page())) return { ok: false, why: "none" }; const r = await rects(); if (!r.pill || !r.stage) return { ok: false, why: "chat" };
    const id = live.id, kit = live.kit, c = S().alt[id] && kit.look.alt ? kit.look.alt : kit.look.colors, base = kitLayout(kit), was = S().pos[id];
    const put = (pos) => serial(async () => { const v = normLayout(pos); if (JSON.stringify(v) === JSON.stringify(base)) delete S().pos[id]; else S().pos[id] = v; const s = live?.id === id && (await skinOf(id)); if (s) { live.css = s.css; live.sig = s.sig; await paint(s.css); } });
    return { ok: true, base, pos: was ?? base, c, rects, scheme: app === "bard" ? "" : "normal",   // 바드만 리스가 color-scheme을 정하고, Dusk가 이미 그 값을 따른다
       apply: put, async done(pos) { await put(pos); await store.save(); await settle({ soft: false }); tell(); } };
  }
  /** 고른 것을 저장하고 입힌다. 문제가 있으면 바꾸기 전으로 */
  const change = async (edit) => { asked = true; try { return await apply(edit); } finally { asked = false; } };
  async function apply(edit) {
    await store.load(); error = ""; const was = structuredClone({ def: S().def, bots: S().bots, off: S().off }); edit(S()); await store.save();
    if (wanted()) { if (!(await page(true))) { Object.assign(S(), was); await store.save(); return { ok: false, error: "리스 화면을 꾸미려면 ‘화면 바꾸기’ 권한이 필요해요. 다시 누르고 권한 창에서 허락해 주세요." }; } if (!(await which(4))) { Object.assign(S(), was); await store.save(); return { ok: false, error: "이 리스에서는 아직 쓸 수 없어요. 리스 본가(2026.12.240부터), 포켓리스, 리스바드의 최신 버전에서 돼요." }; } }
    if (wanted() && !live) await clear(doc);   // 스텔스·채팅 테마와 겹치면 둘 다 이상해진다 → 먼저 그쪽을 끈다
    if (timer) await settle(); else if (wanted()) await watch(); else await settle();
    if (error) { const e = error; Object.assign(S(), was); await store.save(); await settle(); error = ""; tell(); return { ok: false, error: e }; }
    if (live) { await sleep(120); const miss = await lost(); if (miss.length) { Object.assign(S(), was); await store.save(); await settle(); tell(); return { ok: false, error: `${miss.join(", ")}이 안 보여서 바꾸기 전으로 되돌렸어요. 꾸미기 파일의 css를 고쳐 달라고 해 주세요.` }; } }
    if (!wanted()) await rest(); tell(); return { ok: true, was };
  }
  return {
    store, subscribe: (f) => (subs.add(f), () => subs.delete(f)),
    async start() { await store.load(); if (!wanted()) { if (S().put) await settle({ soft: false }); return false; } const d = await page(); if (!d) return false; if (!(await which(12))) { unsupported = true; return false; } await watch(); return true; },
    state: () => ({ list: S().list.map((k) => ({ ...k, def: S().def === k.id, bots: Object.keys(S().bots).filter((c) => S().bots[c] === k.id), alt: !!S().alt[k.id] })), def: S().def, bots: { ...S().bots }, off: S().off, now: live?.id ?? null, cha, on: wanted() }),
    use: (id) => change((s) => { s.def = id; s.off = false; }), assign: (ids, id) => change((s) => { for (const c of ids) if (id == null) delete s.bots[c]; else s.bots[c] = id; if (id && id !== PLAIN) s.off = false; }),
    /** 원래대로: 고른 것은 기억해 두고 모두 멈춘다 / 다시 켜기 */
    off: () => change((s) => { s.off = true; }), on: () => change((s) => { s.off = false; }), restore: (was) => change((s) => Object.assign(s, structuredClone(was))),
    async add(text) { const r = await store.add(text); if (r.ok) { if (timer) { const s = await settle(); if (s) { const m = await lost(); if (m.length && r.before) { await store.add(r.before); await settle(); return { ok: false, errors: [`적용: ${m.join(", ")}이 안 보여서 예전 파일로 되돌렸어요. css에서 이 부분을 가리는 것을 빼 주세요.`], warns: [] }; } } } tell(); } return r; },
    async del(id) { const w = await store.del(id); if (timer) await settle(); if (!wanted()) await rest(); tell(); return w; }, async undel(w) { await store.undel(w); if (wanted()) { if (timer) await settle(); else await watch(); } tell(); },
    async alt(id) { if (S().alt[id]) delete S().alt[id]; else S().alt[id] = true; await store.save(); await settle(); tell(); return !!S().alt[id]; },
    /** 스텔스·채팅 테마가 리스 모양을 쓰기 직전: 먼저 원래 모습을 돌려놓고 물러난다 */
    async yield() { await store.load(); if (!wanted() && !S().put) return false; S().off = true; await store.save(); await settle({ soft: false }); await rest(); tell(); return true; },
    mover, refresh: () => { dirty = true; return look().then(() => view?.tick()); },
    /** Dusk를 끌 때(리스는 1초만 기다린다): 원래 모습부터 돌려놓는다. 고른 것은 남아 다시 켜면 돌아온다 */
    async stop() { if (dead) return; dead = true; clearTimeout(timer); timer = 0; const v = view; view = null; const had = S().put; if (!had && !live) return; const b = S().base ?? { theme: "", css: "", html: "" }; S().put = null; await Promise.all([api.setDatabaseLite({ theme: b.theme, guiHTML: b.html, customCSS: b.css }), paint(b.css).catch(() => {}), store.save().catch(() => {}), v?.stop().catch(() => {})]); live = null; },
  };
}

/** 켜져 있던 스텔스·채팅 테마를 끈다(한 번에 한 가지 모양만) */
export async function clearLooks(api, doc) {
  const [{ loadStealth, saveStealth, disableStealth }, { loadThemes, saveThemes, applyToDocument }] = await Promise.all([import("./stealth-apply.js"), import("./themes.js")]);
  const st = await loadStealth(api); if (st.active) await saveStealth(api, await disableStealth(api, st));
  const D = await loadThemes(api), on = Object.keys(D.active ?? {}).filter((k) => D.active[k]); if (on.length) { for (const k of on) D.active[k] = null; await saveThemes(api, D); await applyToDocument(doc, null).catch(() => {}); }
}
