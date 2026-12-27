// '달' 플러그인·공유 링크 화면의 데이터 쪽. 이전 관리 화면(screens/plugins.js, pluginmgr.js, protlink.js)과 같은 함수로 읽고 바꾼다.
//   목록을 바꾸는 일(켜기, 순서, 지우기, 넣기, 코드)은 리스가 막아서 서버(Dusk Cellar)가 이어져 있을 때만 된다(can).
import * as P from "../../data/plugins.js";
import * as M from "../../data/pluginmgr.js";
import * as T from "../../data/pluginTemplate.js";
import { createCellar } from "../../data/cellar.js";
import { hasPluginEdit, createCellarPlugins, describeEditError, headerProblem } from "../../data/cellarplugins.js";
import { mgrOf } from "../screens/pluginmgr.js";
import { safeGet } from "../../data/safeget.js";
import { rankTargets, guessKind, fitFiles } from "../../engine/protlink.js";
import { fmtWhen, fmtBytes } from "../dom.js";

const NOTE = "리스를 새로고침하면 적용돼요";
export function createPlugFeed(ctx, { changed }) {
  const cel = () => (ctx.cellar ??= ctx.memory?.cellar ?? createCellar(ctx.api));
  let sv = null, list = [], upd = null, io = [], perms = {}, reload = false, run = 0;
  const can = () => hasPluginEdit(sv), mgr = () => mgrOf(ctx, sv), at = (i) => list.find((p) => p.order === +i);
  const out = () => changed({ pgs: list.map((p) => (p.self && ctx.coreUp ? { ...p, version: ctx.coreUp.status().running } : p)).map((p) => ({ i: p.order, k: p.name, n: p.displayName, d: [p.category, p.version && `버전 ${p.version}`].filter(Boolean).join(", ") || p.name, v: p.version || "", on: p.enabled, self: p.self, dup: p.dup, al: p.alias, ct: p.category, up: upd?.[p.name]?.hasUpdate ? upd[p.name].latest : "", url: p.updateURL, io: io.find((e) => e.pluginName === p.name)?.id ?? "" })),
    pgc: { can: can(), reload, ready: true, checked: !!upd, io: io.length, perms: Object.values(perms).filter((x) => x?.allow).length } });
  async function load(fresh) {
    const my = ++run, base = await P.listPlugins(ctx.api).catch(() => []);
    if (my !== run) return;
    list = base; io = await P.listInterop(ctx.api, new Set(base.map((p) => p.name))).catch(() => []); perms = ctx.bridge ? await ctx.bridge.perms().catch(() => ({})) : {};
    if (my !== run) return; if (!sv || !can()) out();
    sv = (!fresh && cel().peek()) || await cel().status().catch(() => null);
    if (my !== run) return;
    if (can()) try { const l = M.fromServerList((await mgr().list()).plugins, await P.loadCategories(ctx.api)); if (my !== run) return; reload = M.needsReload(base, l); list = l; } catch { /* 서버를 못 읽으면 리스 쪽 목록 그대로 */ }
    out();
  }
  const bad = (e) => new Error(describeEditError(e).text);
  async function ops(L, sha) {
    let r; try { r = await mgr().mutate(L, sha); } catch (e) { throw bad(e); }
    await load(); if (r.overwritten) throw new Error("열려 있는 리스가 옛 목록으로 다시 저장했어요. 리스를 새로고침한 뒤 다시 해 주세요");
    return !r.adopted || r.stillPending ? "리스의 ‘외부 변경 검토’에서 받아들여 주세요" : NOTE;
  }
  const one = (p) => ({ name: p.name, ...(p.dup ? { index: p.order } : {}) });
  const put = async (code, keep = true) => { const l = (await mgr().list()).plugins, x = M.buildRegister(code, { existing: l }); if (!x.ok) throw new Error(x.problems[0]); const plugin = await mgr().packPlugin(x.plugin); return ops([{ op: "add", plugin, ...(x.exists ? { replace: true, keepSettings: keep } : {}) }]); };
  const presets = () => M.loadPresets(ctx.api), cp = () => createCellarPlugins(ctx.api, { url: sv.url, via: sv.via });
  return {
    load, can,
    set: (i, on) => ops([{ op: "set", ...one(at(i)), fields: { enabled: on } }]), alias: (i, v) => ops([{ op: "set", ...one(at(i)), fields: { alias: v.trim() || null } }]),
    cat: async (i, v) => { await P.setCategory(ctx.api, at(i).name, v.trim()); at(i).category = v.trim(); out(); },
    del: (i) => ops([{ op: "remove", ...one(at(i)) }]),
    order: async (L) => ops([{ op: "order", order: L }], (await mgr().list()).listSha),
    check: async () => { upd = await P.checkUpdates(ctx.api, list).catch(() => ({})); out(); return Object.values(upd).filter((x) => x.hasUpdate).length; },
    // 새 버전 받기: 업데이트 주소의 코드로 바꾼다. 설정값과 켜짐은 그대로
    async update(i) { const p = at(i), r = await safeGet(ctx.api, p.updateURL, {}); if (!r || !(r.status >= 200 && r.status < 300)) throw new Error("새 버전을 받지 못했어요"); const code = await r.text(); if (headerProblem(code, p.name)) throw new Error("받은 파일이 이 플러그인이 아니에요"); const t = await put(code, true); if (upd) delete upd[p.name]; out(); return t; },
    look: async (code) => { const l = can() ? (await mgr().list()).plugins : list, x = M.buildRegister(code, { existing: l }); return { ok: x.ok, bad: x.problems, warn: x.warnings, n: x.plugin.displayName, v: x.plugin.versionOfPlugin, args: Object.keys(x.plugin.arguments).length, has: x.exists, old: /^2(\.0)?$/.test(M.parseRegister(code).api) }; }, to21: M.convertApi21,
    // 서버가 없으면 리스에게 설치를 부탁한다(리스가 한 번 더 묻는다)
    async add(code, keep) { if (can()) return put(code, keep); if (typeof ctx.api.setDatabase !== "function") throw new Error("리스 설정의 플러그인에서 넣어 주세요"); const o = T.toPluginObject(code); await ctx.svc.serial(() => ctx.api.setDatabase({ plugins: [o] })); const now = (await ctx.api.getDatabase(["plugins"]).catch(() => null))?.plugins ?? []; await load(); if (!now.some((p) => p.name === o.name && p.script === o.script)) throw new Error("넣지 않았어요. 리스의 확인 창에서 허락해 주세요"); return NOTE; },
    code: async (i) => { const p = at(i); try { const g = await cp().get(p.name, p.dup ? p.order : undefined); return { code: g.script, sha: g.sha256 }; } catch (e) { throw bad(e); } },
    async save(i, code, sha) { const p = at(i), t = headerProblem(code, p.name); if (t) throw new Error(t); try { await cp().apply([{ name: p.name, ...(p.dup ? { index: p.order } : {}), expectSha: sha, script: code }]); } catch (e) { throw bad(e); } await load(); return NOTE; },
    dups: async () => { const l = (await mgr().list()).plugins, g = M.dupPlan(l); return { g, go: () => ops(M.dupOps(g, l)) }; },
    backup: async () => { const [ex, categories, pr] = await Promise.all([mgr().exportAll(), P.loadCategories(ctx.api), presets()]); return JSON.stringify(M.makeBackup({ plugins: ex.plugins, categories, presets: Object.keys(pr.presets).length ? pr : null })); }, exportAll: () => P.exportAll(ctx.api),
    parse: (text) => { const b = M.parseBackup(text); return { b, at: b.createdAt?.slice(0, 10) ?? "", n: b.plugins.length }; },
    async plan(b, scope, mode) {
      const [ex, curCategories, curPresets] = await Promise.all([mgr().exportAll(), P.loadCategories(ctx.api), presets()]), x = M.planRestore(b, ex.plugins, { scope, mode, curCategories, curPresets });
      return { s: x.summary, big: x.pluginsChanged, go: async () => { let t = ""; if (x.pluginsChanged) t = await ops([{ op: "replaceAll", plugins: await Promise.all(x.plugins.map((p) => mgr().packPlugin(p))) }], ex.listSha); if (scope !== "plugins") { await ctx.api.pluginStorage.setItem("rbm:pluginCats:v1", JSON.stringify(x.categories)); if (x.presets) await M.savePresets(ctx.api, x.presets); } await load(); return t; } };
    },
    sets: async () => { const s = await presets(); return { act: s.active, pair: s.pair, L: Object.entries(s.presets).map(([n, x]) => ({ n, on: Object.values(x.enabled ?? {}).filter(Boolean).length })) }; },
    async use(n) { const s = await presets(), x = M.presetOps(s.presets[n], (await mgr().list()).plugins); let t = NOTE; if (x.ops.length) t = await ops(x.ops); if (x.order) t = await ops([{ op: "order", order: x.order }], (await mgr().list()).listSha); for (const [k, c] of Object.entries(x.categories)) await P.setCategory(ctx.api, k, c); s.active = n; await M.savePresets(ctx.api, s); await load(); return t + (x.missing.length ? `. 없는 플러그인 ${x.missing.length}개는 건너뛰었어요` : ""); },
    async setNew(n) { const s = await presets(); s.presets[n] = M.snapshotPreset(list, await P.loadCategories(ctx.api)); s.active = n; await M.savePresets(ctx.api, s); },
    async setName(a, b) { const s = await presets(); if (s.presets[b]) throw new Error("같은 이름이 이미 있어요"); s.presets[b] = s.presets[a]; delete s.presets[a]; if (s.active === a) s.active = b; for (const k of ["mobile", "desktop"]) if (s.pair[k] === a) s.pair[k] = b; await M.savePresets(ctx.api, s); },
    async setDel(n) { const s = await presets(), was = structuredClone(s); delete s.presets[n]; if (s.active === n) s.active = null; for (const k of ["mobile", "desktop"]) if (s.pair[k] === n) s.pair[k] = null; await M.savePresets(ctx.api, s); return () => M.savePresets(ctx.api, was); },
    async setPair(k, n) { const s = await presets(); s.pair[k] = n || null; await M.savePresets(ctx.api, s); },
    setOut: async () => { const s = await presets(); return JSON.stringify(M.exportPresets(s, Object.keys(s.presets))); }, setIn: async (t) => { const r = M.importPresets(await presets(), t, { onDup: "number" }); await M.savePresets(ctx.api, r.state); return r.added.length; },
    async left() { const [l, categories, pr] = await Promise.all([can() ? mgr().list().then((x) => x.plugins) : list, P.loadCategories(ctx.api), presets()]), o = M.orphanMeta(l, { categories, presets: pr }); return [...o.categories.map((n) => ({ k: "c|" + n, n, d: `분류 ‘${categories[n]}’` })), ...Object.entries(o.presets).flatMap(([p, L]) => L.map((n) => ({ k: `p|${p}|${n}`, n, d: `묶음 ‘${p}’에 남아 있어요` })))]; },
    async leftDel(L) { const s = await presets(); for (const k of L) { const [t, a, b] = k.split("|"); if (t === "c") await P.setCategory(ctx.api, a, ""); else { const x = s.presets[a]; delete x.enabled[b]; x.order = (x.order ?? []).filter((y) => y !== b); delete x.categories?.[b]; } } await M.savePresets(ctx.api, s); },
    cats: async () => M.categoriesJson(await P.loadCategories(ctx.api)), async setCats(t) { const next = M.parseCategories(t), cur = await P.loadCategories(ctx.api); for (const n of new Set([...Object.keys(cur), ...Object.keys(next)])) await P.setCategory(ctx.api, n, next[n] ?? ""); await load(); },
    // 다른 플러그인의 설정(DA Interop)
    io: async () => (io = await P.listInterop(ctx.api, new Set(list.map((p) => p.name)))).map((e) => ({ ...e, st: e.lastError ? [0, `오류: ${e.lastError}`] : e.installed === false ? [.05, "지운 플러그인이에요"] : e.pendingRev ? [.5, "플러그인이 켜지면 적용돼요"] : [1, "적용됐어요"] })),
    async ioSend(id, values, preset) { const e = io.find((x) => x.id === id), v = preset ? P.presetValues(e, preset) : { ...e.values, ...values }, rev = await ctx.svc.serial(() => P.sendPatch(ctx.api, id, v, preset ?? null)), r = await P.waitAck(ctx.api, id, rev); return r.ok ? "적용됐어요" : r.error === "timeout" ? "보냈어요. 플러그인이 켜지면 적용돼요" : `적용하지 못했어요: ${r.error}`; }, ioDel: (id) => ctx.svc.serial(() => P.pruneInterop(ctx.api, id)),
    perms: async () => { perms = ctx.bridge ? await ctx.bridge.perms() : {}; return Object.entries(perms).map(([id, p]) => ({ id, on: !!p?.allow, at: p?.at ? fmtWhen(p.at) : "" })); }, perm: async (id, v) => { await ctx.bridge?.setPerm(id, v); perms = await ctx.bridge?.perms() ?? {}; out(); },
    // 플러그인들이 함께 쓰는 저장소
    keys: () => (P.storageAvailable(ctx.api) ? P.storageKeyList(ctx.api) : null), key: async (k) => { const r = await P.storageGet(ctx.api, k), raw = typeof r.value === "string" ? r.value : JSON.stringify(r.value, null, 2) ?? ""; return { ...r, raw, text: (() => { if (raw.length > 2e5) return raw; try { return JSON.stringify(JSON.parse(raw), null, 2); } catch { return raw; } })(), big: fmtBytes(r.size) }; }, keyDel: (k) => ctx.api.pluginStorage.removeItem(k),
    keyEdit: (it, done) => import("../screens/storageedit.js").then((m) => m.editStorageItem(ctx, it, done)), keyNew: (done) => import("../screens/storageedit.js").then((m) => m.openStorageNew(ctx, done)), keyIn: (L, done) => import("../screens/storageedit.js").then((m) => m.openStorageImport(ctx, L, done)), keyOut: (L) => import("../../data/storagemgr.js").then((m) => m.exportStorage(ctx.api, L)),
    // 직접 만들기
    async draft() { let v = null; try { const r = await ctx.api.pluginStorage.getItem(T.DRAFT_KEY); v = typeof r === "string" ? JSON.parse(r) : r; } catch { /* 없음 */ } const meta = { ...T.DEFAULT_META, ...v?.meta }; return { meta, code: v?.code || T.buildTemplate(meta) }; },
    draftSave: (d) => ctx.api.pluginStorage.setItem(T.DRAFT_KEY, JSON.stringify({ v: 1, ...d, at: Date.now() })), fresh: (m) => T.buildTemplate(m), sync: (c, m) => T.syncMeta(c, m), test: (c, m) => T.checkCode(c, m), help: () => T.HELP_ORDER.map((k) => T.HELP[k]),
  };
}

// ── 공유 링크(ProtLink+) ──
const KIND = { bot: "character", mod: "module", plug: "plugin" }, BACK = { character: "bot", module: "mod", plugin: "plug" };
export function createLinkFeed(ctx, { changed }) {
  const pl = () => ctx.protlink, when = (t) => (t ? fmtWhen(t) : "아직");
  let raw = null;
  async function load() {
    const L = pl(); if (!L) return changed({ lks: [], lkc: { none: true } });
    const on = L.on(), dup = on && await L.originalInstalled().catch(() => false), r = on ? await L.list() : { items: [] };
    changed({ lks: r.items.map((x) => ({ id: x.id, n: x.name, k: BACK[x.kind], to: x.target?.id ?? "", tn: x.target?.name ?? "", f: x.pending.join(", "), nw: x.update ? 1 : 0, w: when(x.checkedAt), err: x.error ?? "" })), lkc: { none: false, on, ready: true, run: L.isRunning(), err: dup ? "원래 ‘ProtLink+’ 플러그인이 켜져 있어요. 그쪽을 끄면 여기서 쓸 수 있어요." : on && !L.isRunning() ? L.lastError() : "", chk: L.settings().check } });
  }
  const say = (r) => (r.kind === "plugin" ? (r.pluginUpdated ? "새 파일로 바꿨어요. 리스를 새로고침하면 적용돼요" : `${r.names.join(", ")} 파일로 저장했어요. 리스에서 플러그인으로 넣어 주세요`) : "받았어요. 열린 창에서 이어서 해 주세요");
  return {
    load, check: async () => { const L = await pl().checkAll(); await load(); return L; }, get: async (id, on) => { try { return say(await pl().apply(id, { onProgress: on })); } finally { await load(); } },
    open: async (url, pw) => { const r = await pl().inspect(url, pw); if (r.status !== "ready") return { st: r.status }; raw = r; return { st: "ready", n: r.rootName, c: r.files.length, k: BACK[guessKind(r.files) ?? "character"] }; },
    fit: (k) => fitFiles(raw?.files ?? [], KIND[k]).map((f) => f.name), targets: async (k, hint) => rankTargets([hint, ...(raw?.files ?? []).map((f) => f.name)].filter(Boolean), await pl().targets(KIND[k])).map((t) => ({ id: t.id, n: t.name, d: t.reason || t.extra || "", top: t.score >= 70 })),
    add: async ({ url, pw, n, k, to }) => { await pl().add({ url, password: pw, name: n || raw?.rootName, kind: KIND[k], target: to, files: raw?.files ?? [] }); await load(); }, once: async ({ url, pw, k }) => (await pl().once(url, pw, fitFiles(raw?.files ?? [], KIND[k]), {})).join(", "),
    move: async (id, k, to) => { await pl().relink(id, KIND[k], to); await load(); }, name: async (id, n) => { await pl().rename(id, n); await load(); }, del: async (id) => { await pl().remove(id); await load(); },
    set: async (v) => { await pl().set(v); await load(); }, auto: async (v) => { await pl().setSettings({ check: v }); await load(); }, retry: async () => { await pl().boot(); await load(); },
    realm: async (id, n) => { const r = await pl().realmOf(id); if (!r) throw new Error("릴름에서 받은 봇만 열 수 있어요"); const { showRealmLinks } = await import("../realmlink.js"); await showRealmLinks(ctx.api, { id: r, name: n }, { toast: ctx.toast }); },
  };
}
