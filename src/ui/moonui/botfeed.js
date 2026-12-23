// 봇·모듈 하나를 새 화면에서 고치기. 읽기·쓰기는 engine/botshape.js가 바꿔 주고, 여기서는 앱의 저장 길(백업 → 방금 읽기 → 쓰기)을 그대로 쓴다.
//   화면이 아직 못 하는 일(AI로 다듬기, 그림 관리, 파일로 업데이트)은 앱에 있는 창을 그 자리에서 연다.
import { applyShape, openShape, settleShape, shapeDirty } from "../../engine/botshape.js";
import { Busy, backupSnapshot, isGenerating } from "../../engine/safety.js";
import { createStore } from "../../engine/store.js";
import { ensureCharacterInOrder, uniqueDisplayName } from "../../engine/character.js";
import { buildCharx } from "../../engine/devfile.js";
import { withFreshLoreLua } from "../../data/lorerules.js";
import { newId } from "../../engine/util.js";
import { insertCharacter } from "../../data/addcharacter.js";
import { FOLDER_COLOR_CSS, colorFolder, createFolder2, deleteFolder2, moveChar, renameFolder2 } from "../../data/charorder.js";
import { dbRead } from "../../data/dbcache.js";
import { copyText, download, fmtWhen, pickFiles } from "../dom.js";
import { FOLDER_SWATCHES } from "../theme.js";
import { groupAssetsByChar } from "../screens/assetmgr.js";
import { openCharAssets, openCharEditor } from "../screens/chareditor.js";
import { patchSavedChar } from "../screens/characters.js";
import { syncRuleContent } from "../screens/editor.js";
import { exportRisum, reload } from "../screens/modules.js";
import { moduleJson } from "../../engine/export.js";
import { addBlankBot } from "../screens/newbot.js";
import { addProjects, findProject } from "../screens/dev.js";
import { applyPatchFile, changedKeys, exportMyChanges } from "../screens/patchui.js";

const safe = (n) => String(n ?? "").replace(/[\\/:*?"<>|]+/g, "_").trim().slice(0, 60) || "dusk", ext = (p, e) => (e || /\.([a-z0-9]+)$/i.exec(p ?? "")?.[1] || "png").toLowerCase();
const colNear = (hex, map) => { const v = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = /^#[0-9a-f]{6}$/i.test(hex ?? "") ? v(hex) : null; if (!a) return "default"; let best = "default", at = 1e9; for (const [k, c] of Object.entries(map)) if (c) { const n = v(c).reduce((s, x, i) => s + (x - a[i]) ** 2, 0); if (n < at) { at = n; best = k; } } return best; };

export function createBotFeed(ctx, { toast, listed, refreshed }) {
  const api = ctx.api; let cur = null, q = Promise.resolve(), orderQ = Promise.resolve(), retry = 0, seq = 0, watch = 0;
  const bad = (e, t = "저장하지 못했어요") => { console.log("[Dusk 달] 봇 편집", e?.stack ?? e); toast(`${t}: ${e?.message ?? e}`); };
  const idxOf = async (id) => { for (const fresh of [false, true]) { const L = (fresh ? await api.getDatabase(["characters"]) : await dbRead(api, ["characters"], { characters: ["chaId"] }))?.characters ?? [], i = L.findIndex((c) => c?.chaId === id); if (i >= 0 && (await api.getCharacterFromIndex(i))?.chaId === id) return i; } throw new Error("봇을 다시 찾지 못했어요."); };
  const readBot = async (id, hint) => { let i = hint ?? await idxOf(id), c = await api.getCharacterFromIndex(i); if (c?.chaId !== id) { i = await idxOf(id); c = await api.getCharacterFromIndex(i); } return { i, c }; };
  const readMod = async (id) => { const e = (await ctx.svc.load({ fresh: true })).entries.find((x) => x.module.id === id); if (!e) throw new Error("모듈을 다시 찾지 못했어요."); return e.module; };
  let pers = null; const personas = async () => (pers ??= ((await api.getDatabase(["personas"]).catch(() => null))?.personas ?? []).filter((p) => p?.id).map((p) => [p.id, p.name || "이름 없는 페르소나"]));

  async function open(id, mod) {
    const my = ++seq; await flush(); let raw, i = null;
    if (mod) raw = await readMod(id); else { pers = null; await personas(); ({ i, c: raw } = await readBot(id)); }
    if (my !== seq) return null;
    cur = { id, mod, i, shape: openShape(raw, { mod, colors: FOLDER_SWATCHES, persona: (x) => pers?.find((p) => p[0] === x)?.[1] ?? "지운 페르소나" }), saved: false };
    cur.pics = picsOf(raw, mod); return cur.shape.item;
  }
  /* 저장: 한 줄로 서서, 달라졌을 때만 */
  async function saveNow() {
    const c = cur; if (!c || !shapeDirty(c.shape)) return true;
    if (c.mod) {
      const patch = {}; let r = null, before = null;
      await ctx.svc.run("update", c.id, patch, (m) => { before = structuredClone(m); r = applyShape(m, c.shape, { sync: syncRuleContent }); for (const k of r.changed) patch[k] = r.out[k]; });
      settleShape(c.shape, r); if (!c.saved) { c.saved = true; createStore(api).addBackup({ kind: "module", target: c.id, name: before.name, snapshot: before, note: "편집 전" }).catch(() => {}); }
      ctx.state.modDirty = true; await reload(ctx).catch(() => {}); listed?.(); return true;
    }
    const { i, c: fresh } = await readBot(c.id, c.i); c.i = i; if (isGenerating(fresh)) throw new Busy();
    const r = applyShape(fresh, c.shape, { sync: syncRuleContent }); if (!r.changed.length) { settleShape(c.shape, r); return true; }
    const heavy = r.changed.some((k) => !["chats", "chatPage", "chatFolders"].includes(k)), snap = heavy && !c.saved ? structuredClone(backupSnapshot("character", fresh)) : null;
    await api.setCharacterToIndex(i, r.out); settleShape(c.shape, r); patchSavedChar(ctx, i, r.out);
    if (snap) { c.saved = true; createStore(api).addBackup({ kind: "character", target: c.id, name: fresh.name, snapshot: snap, note: "편집 전" }).catch((e) => toast(`편집 전 백업을 남기지 못했어요: ${e?.message ?? e}`)); }
    return true;
  }
  const save = () => (q = q.then(saveNow).catch(async (e) => {
    clearTimeout(retry);
    if (e instanceof Busy) { toast("답변이 오는 중이에요. 끝나면 저장할게요"); retry = setTimeout(save, 4e3); return false; }
    bad(e); if (e?.name === "ShapeConflict") await again(); return false;
  }));
  const flush = () => (cur && shapeDirty(cur.shape) ? save() : q);
  const again = async () => { const c = cur; if (!c) return; cur = null; try { const item = await open(c.id, c.mod); if (item) refreshed?.(c.id, item); } catch (e) { bad(e, "다시 읽지 못했어요"); } };
  /* 앱에 있는 창을 열고, 닫히면 다시 읽는다 */
  const lend = async (run) => { if (await flush() === false) return; clearInterval(watch); let hd; try { hd = await run(); } catch (e) { return bad(e, "열지 못했어요"); } const p = hd?.panel; if (!p) return again(); watch = setInterval(() => { if (p.isConnected) return; clearInterval(watch); again(); }, 500); };
  const old = (tab) => lend(async () => { if (!cur) return null; if (cur.mod) { const hd = await ctx.openEditor(cur.id); if (tab) hd?.front?.(tab); return hd; } return openCharEditor(ctx, cur.i, cur.id, { startTab: tab }); });
  const assets = () => lend(() => (cur.mod ? ctx.openAssets(cur.id) : openCharAssets(ctx, cur.i, cur.id)));

  /* 그림: 이름으로 묶어서 보여 주고, 고치는 일은 그림 관리 창에서 */
  function picsOf(raw, mod) {
    const A = (mod ? raw.assets : raw.additionalAssets) ?? [], G = [], one = (a) => ({ n: String(a[0] ?? ""), path: a[1], ext: ext(a[1], a[2]) });
    if (!mod && raw.image) G.push({ n: "대표 그림", L: [{ n: raw.name, path: raw.image, ext: ext(raw.image) }] });
    if (!mod && raw.emotionImages?.length) G.push({ n: "표정", L: raw.emotionImages.map(one) });
    let L = []; try { L = A.length ? [...groupAssetsByChar(A)] : []; } catch { L = [{ label: "그림", items: A }]; }
    for (const g of L) if (g.items?.length) G.push({ n: g.label || "기타", L: g.items.map(one) });
    return G;
  }
  const thumb = (p) => (/^(png|jpe?g|webp|gif|avif|bmp|svg)$/.test(p.ext) ? ctx.assets.thumb(p.path, p.ext).catch(() => null) : Promise.resolve(null));

  async function log(id) { const s = createStore(api), [a, b] = await Promise.all([s.listBackups(), s.listHistory()]); return [...a.map((x) => [x, true]), ...b.map((x) => [x, false])].filter(([x]) => x.target === id).sort((x, y) => y[0].t - x[0].t).map(([x, file]) => ({ rec: x, file, when: fmtWhen(x.t), t: [x.note || "업데이트 전", x.summary].filter(Boolean).join(", ") })); }
  const restore = async (rec) => { await flush(); await ctx.legacy.restore(rec); cur && again(); };

  /* 캐릭터 목록: 폴더와 순서는 리스의 characterOrder 하나를 같이 쓴다 */
  const order = (fn) => (orderQ = orderQ.then(async () => { const L = (await api.getDatabase(["characterOrder"]))?.characterOrder; if (!Array.isArray(L)) throw new Error("봇 순서를 읽지 못했어요."); const next = fn(L); await api.setDatabaseLite({ characterOrder: next }); ctx.state.charOrder = next; ctx.state.charsDirty = true; return true; }).catch((e) => { bad(e); listed?.(); return false; }));
  const folders = async () => ((await api.getDatabase(["characterOrder"]))?.characterOrder ?? []).filter((x) => x && typeof x === "object" && Array.isArray(x.data)).map((x) => ({ id: x.id, n: x.name || "이름 없는 폴더", col: FOLDER_COLOR_CSS[x.color] ?? "", ids: x.data }));
  const trash = async (ids) => { const now = await api.getCurrentCharacterIndex?.().catch(() => -1), done = []; for (const id of ids) { const { i, c } = await readBot(id); if (i === now) throw new Error("지금 열려 있는 봇은 지울 수 없어요. 다른 봇을 연 뒤 지워 주세요."); if (isGenerating(c)) throw new Busy(); await api.setCharacterToIndex(i, { ...c, trashTime: Date.now() }); done.push(id); } if (cur && ids.includes(cur.id)) cur = null; ctx.state.charsDirty = true; listed?.(); return done; };
  const untrash = async (ids) => { for (const id of ids) { const { i, c } = await readBot(id), n = { ...c }; delete n.trashTime; await api.setCharacterToIndex(i, n); } ctx.state.charsDirty = true; listed?.(); };
  const blank = async (name) => { const { created } = await addBlankBot(ctx, name); ctx.state.charsDirty = true; await listed?.(); return created.chaId; };
  const dup = async () => {
    await flush(); if (cur.mod) { const m = structuredClone(await readMod(cur.id)); m.id = newId(); m.name = `${m.name} 2`; await ctx.svc.run("create", m); await reload(ctx); await listed?.(); return m.id; }
    const { c } = await readBot(cur.id), base = structuredClone(backupSnapshot("character", c)), all = (await api.getDatabase(["characters"]))?.characters ?? [];
    const { created } = await insertCharacter(api, { characters: all, isGenerating, Busy, hooks: { created: (id) => ctx.watcher?.markKnown?.(id) }, ensureInOrder: (id) => ensureCharacterInOrder(api, id), build: (L) => ({ ...base, chaId: newId(), name: uniqueDisplayName(c.name, L), chats: [{ id: newId(), message: [], note: "", name: "새 채팅", localLore: [], fmIndex: -1 }], chatPage: 0, chatFolders: [] }) });
    ctx.state.charsDirty = true; await listed?.(); return created.chaId;
  };

  /* 채팅 파일: 리스가 내보내고 읽는 모양 그대로 */
  const chatRaw = async (k) => { await flush(); const { c } = await readBot(cur.id, cur.i), i = cur.shape.chats.indexOf(k); return { c, chat: c.chats?.[i] }; };
  const chatOut = async (x) => { const { chat } = await chatRaw(x[3]._s); if (!chat) throw new Error("채팅을 찾지 못했어요."); download(`${safe(cur.shape.item.name)}_${safe(x[0])}.json`, JSON.stringify({ type: "risuChat", ver: 2, data: chat }), "application/json"); };
  const chatAll = async () => { const { c } = await chatRaw(""); download(`${safe(c.name)}_모든 채팅.json`, JSON.stringify({ type: "risuAllChats", ver: 2, data: c.chats }), "application/json"); };
  const chatIn = async () => {
    const [f] = await pickFiles({ accept: ".json" }) ?? []; if (!f) return 0; let j; try { j = JSON.parse(await f.text()); } catch { throw new Error("JSON 파일이 아니에요."); }
    if (!["risuChat", "risuAllChats"].includes(j?.type)) throw new Error("리스에서 내보낸 채팅 파일이 아니에요."); const L = (Array.isArray(j.data) ? j.data : [j.data]).filter((c) => Array.isArray(c?.message)); if (!L.length) throw new Error("안에 채팅이 없어요.");
    await flush(); const { i, c } = await readBot(cur.id, cur.i); if (isGenerating(c)) throw new Busy(); const put = L.map((x) => { const n = { ...x, id: newId(), localLore: x.localLore ?? [], note: x.note ?? "", name: x.name || "가져온 채팅" }; delete n.folderId; delete n.risupotWikiScopeId; delete n.isStreaming; return n; });
    await api.setCharacterToIndex(i, { ...c, chats: [...put, ...(c.chats ?? [])], chatPage: (c.chatPage ?? 0) + put.length }); await again(); return put.length;
  };

  const file = async (id, mod) => { if (mod) return exportRisum(ctx, await readMod(id)); const { c } = await readBot(id); download(`${safe(c.name)}.charx`, await buildCharx(await withFreshLoreLua(api, c, "character"), (p) => ctx.assets.read(p)), "application/octet-stream"); };
  /* 봇 메뉴 */
  const kind = () => (cur.mod ? "module" : "character"), raw = async () => (cur.mod ? readMod(cur.id) : (await readBot(cur.id, cur.i)).c);
  const patchOut = async () => { await flush(); await exportMyChanges(ctx, kind(), await raw()); };
  const patchIn = async () => { await flush(); const c = cur; await applyPatchFile(ctx, kind(), raw, async (res) => { if (c.mod) { const m = await readMod(c.id); await ctx.svc.run("update", c.id, changedKeys(m, res)); await reload(ctx); } else { const { i, c: last } = await readBot(c.id, c.i); if (isGenerating(last)) throw new Busy(); await api.setCharacterToIndex(i, { ...res, chats: last.chats }); } await again(); }); };
  const toDev = async () => { await flush(); if (!findProject(ctx, kind(), cur.id)) await addProjects(ctx, [{ kind: kind(), id: cur.id }]); ctx.go("dev"); };

  /* 모듈 목록 */
  const meta = () => ctx.prefs.meta, mrun = async (f) => { try { const r = await f(); await reload(ctx); await listed?.(); return r ?? true; } catch (e) { bad(e); await listed?.(); return false; } };
  const mods = {
    folders: () => meta().folders.map((f) => ({ id: f.id, n: f.name, col: f.color })), folderOf: (id) => meta().mapping[id] ?? "", color: (id) => meta().nameColors?.[id] ?? "",
    use: (id, bot, on) => mrun(async () => ctx.svc.run("setCharacterLink", await idxOf(bot), id, on)), all: (id, on) => mrun(() => ctx.svc.run("setGlobal", id, on)), on: (ids, on) => mrun(async () => { for (const id of ids) await ctx.svc.run("setEnabled", id, on); }),
    create: async (name) => { const m = ctx.svc.newModule(name); return await mrun(() => ctx.svc.run("create", m)) && m.id; },
    remove: (ids) => mrun(async () => { const L = (await ctx.svc.load({ fresh: true })).entries, out = []; for (const id of ids) { const m = L.find((e) => e.module.id === id)?.module; if (!m) continue; await createStore(api).addBackup({ kind: "module", target: id, name: m.name, snapshot: m, note: "삭제 전" }); await ctx.svc.run("remove", id); out.push(m); } if (cur && ids.includes(cur.id)) cur = null; return out; }),
    back: (L, M, at) => mrun(async () => { for (const [i, m] of L.entries()) { await ctx.svc.run("create", m); if (M[i].all) await ctx.svc.run("setGlobal", m.id, true); for (const b of M[i].use) await ctx.svc.run("setCharacterLink", await idxOf(b), m.id, true); if (!M[i].on) await ctx.svc.run("setEnabled", m.id, false); } await ctx.svc.run("reorder", at); }),
    order: (ids) => mrun(() => ctx.svc.run("reorder", ids)), setFolder: (id, f) => mrun(() => ctx.svc.setFolder(id, f || null)), addFolder: (n) => ctx.svc.createFolder(n, FOLDER_SWATCHES[meta().folders.length % FOLDER_SWATCHES.length]), setColor: (id, c) => mrun(() => ctx.svc.setNameColor(id, c)),
    risum: async (id) => exportRisum(ctx, await readMod(id)), json: async (id) => copyText(moduleJson(await readMod(id))),
    patch: async (id) => exportMyChanges(ctx, "module", await readMod(id)),
    merge: async (ids, name) => { const L = (await ctx.svc.load({ fresh: true })).entries.filter((e) => ids.includes(e.module.id)).map((e) => structuredClone(e.module)), m = ctx.svc.newModule(name), cat = (k) => L.flatMap((x) => x[k] ?? []);
      Object.assign(m, { description: L.map((x) => x.description).filter(Boolean).join("\n\n"), lorebook: cat("lorebook"), regex: cat("regex"), trigger: cat("trigger"), assets: cat("assets") }); for (const k of ["customModuleToggle", "backgroundEmbedding", "cjs"]) { const t = L.map((x) => x[k]).filter(Boolean).join("\n"); if (t) m[k] = t; } if (L.some((x) => x.lowLevelAccess)) m.lowLevelAccess = true; syncRuleContent(m.lorebook); return await mrun(() => ctx.svc.run("create", m)) && m.id; },
  };
  return {
    file, full: (p) => ctx.assets.fullUrl(p.path, p.ext).catch(() => null), open, save, flush, again, old, assets, log, restore, personas, thumb, chatOut, chatAll, chatIn, dup, patchOut, patchIn, toDev, folders, trash, untrash, blank, mods,
    has: (id) => cur?.id === id, at: () => cur, pics: () => cur?.pics ?? [], close: () => flush(), dirty: () => !!cur && shapeDirty(cur.shape),
    update: () => ctx.legacy.open(), merge: async () => { await flush(); await ctx.legacy.openMerge(cur.id); },
    folder: { put: (ids, fid) => order((o) => moveChar(o, ids, { folderId: fid || null })), add: (name, ids = []) => order((o) => createFolder2(o, { id: `df_${newId().slice(0, 10)}`, name, ids })), rename: (id, n) => order((o) => renameFolder2(o, id, n)), color: (id, c) => order((o) => colorFolder(o, id, colNear(c, FOLDER_COLOR_CSS))), move: (id, d) => order((o) => { const c = structuredClone(o), F = (x) => x && typeof x === "object" && Array.isArray(x.data), i = c.findIndex((x) => F(x) && x.id === id); let j = i + d; while (c[j] && !F(c[j])) j += d; if (i < 0 || !c[j]) return c; const [f] = c.splice(i, 1); c.splice(j, 0, f); return c; }), drop: (id) => order((o) => deleteFolder2(o, id)) },
  };
}
