// '달' 도구 화면과 설정에서 뜨는 창들의 데이터 쪽: 모듈 묶음, 백업, 기록, 용량, 읽은 로어북, 업데이트 설정, 정리, Dusk Cellar, 채팅 메뉴, 기억 프롬프트.
//   이전 화면(screens/tools.js, presets.js, history.js, sizemeter.js, lorelog.js, settingstab.js, promptstab.js)과 같은 함수를 쓴다.
import * as MP from "../../data/presets.js";
import { createStore } from "../../engine/store.js";
import { scanSizes } from "../../data/sizemeter.js";
import { isToggleEntry } from "../../engine/lorelog.js";
import { displayList } from "../../engine/menuorder.js";
import { createCellar, loadCellarEnabled, loadCellarUrl, saveCellarEnabled, saveCellarUrl, CELLAR_DEFAULT_URL } from "../../data/cellar.js";
import { createCellarBackups } from "../../data/cellarbackup.js";
import { isRunning, jobText } from "../../engine/celljob.js";
import { createCellarUpdate } from "../../data/cellarupdate.js";
import { scanRisum } from "../../engine/formats/risum.js";
import { readAssetBytes } from "../../engine/formats/bytes.js";
import { createZip } from "../../engine/zipwrite.js";
import { safeFileName } from "../../engine/export.js";
import { persistentWrites, watchDefaults } from "../watch.js";
import { fmtBytes, fmtWhen, download } from "../dom.js";
import { applyCore, coreLine } from "../hostupdate.js";
import { reload } from "../screens/modules.js";
import { fullBackup, fullRestore, cleanupOptions, runCleanup } from "../screens/tools.js";

const KINDS = [["characters", "봇", "user-round"], ["modules", "모듈", "layers"], ["plugins", "플러그인", "puzzle"], ["storage", "저장소", "database"]];
export function createToolFeed(ctx, { changed, mods }) {
  const cel = () => (ctx.cellar ??= ctx.memory?.cellar ?? createCellar(ctx.api)), entries = async () => { const s = await ctx.svc.load(); return { e: s.entries, g: [...s.globalOn] }; };
  const modName = async () => (await ctx.svc.load()).entries.map((e) => e.module), say = (p) => { const S = Object.values(p.moduleStates ?? {}), on = S.filter((s) => s.enabled).length; return on ? `모듈 ${on}개 켜기` : "모듈 없이"; };
  const setP = async (f) => { const d = await MP.loadPresets(ctx.api), r = await f(d); await MP.savePresets(ctx.api, d); await sets(); return r; };
  async function sets() {
    const d = await MP.loadPresets(ctx.api);
    if (!Object.keys(d.presets).length) { const { e, g } = await entries(); d.presets[MP.DEFAULT_PRESET] = MP.snapshotOf(e, g); d.active = MP.DEFAULT_PRESET; await MP.savePresets(ctx.api, d); }
    changed({ ps: { act: d.active, mob: d.defaultMobile ?? "", pc: d.defaultDesktop ?? "", L: Object.entries(d.presets).map(([n, p]) => ({ n, d: say(p), base: n === MP.DEFAULT_PRESET })) } });
  }
  let size = null, sizing = null, insp = null, pr = null;
  const store = () => createStore(ctx.api);
  // 채팅 메뉴 순서
  const menuF = { get: async () => { const s = await ctx.menuOrder.state(); return { L: displayList(s, s.seen).map((x) => ({ n: x.key, on: !x.hidden })), no: !!ctx.menuOrder.isDenied() }; }, use: () => ctx.menuOrder.use(), save: (L) => ctx.menuOrder.save({ order: L.map((x) => x.n), hidden: L.filter((x) => !x.on).map((x) => x.n) }), sub: (f) => ctx.menuOrder.subscribe(f), ask: async () => { ctx.menuOrder.retry(); await ctx.menuOrder.use(); }, reset: () => ctx.menuOrder.reset(), clear: () => ctx.menuOrder.clearSeen() };
  return {
    load: sets, more: () => (ctx.ext?.list("row", "tools.frequent") ?? []).filter((r) => !/chattheme|stealth/.test(r.id) && (!r.when || r.when(ctx))).map((r) => ({ id: r.id, n: r.title, d: r.desc })), run: (id) => (ctx.ext?.list("row", "tools.frequent") ?? []).find((r) => r.id === id)?.onClick(ctx),
    use: async (n) => { const r = await ctx.svc.serial(() => MP.applyPreset(ctx.api, n)); await reload(ctx).catch(() => {}); await sets(); mods?.(); return r.skipped ? `그림이 든 모듈 ${r.skipped}개는 켜 뒀어요` : ""; },
    add: async (n) => { const { e, g } = await entries(); return setP((d) => { const k = MP.uniquePresetName(d, n); d.presets[k] = MP.snapshotOf(e, g); d.active = k; return k; }); }, over: async (n) => { const { e, g } = await entries(); let was; await setP((d) => { was = d.presets[n]; d.presets[n] = MP.snapshotOf(e, g); }); return () => setP((d) => { d.presets[n] = was; }); },
    name: (a, b) => setP((d) => { if (d.presets[b]) throw new Error("같은 이름이 이미 있어요"); d.presets[b] = d.presets[a]; delete d.presets[a]; for (const k of ["active", "defaultMobile", "defaultDesktop"]) if (d[k] === a) d[k] = b; }),
    del: async (n) => { const was = structuredClone(await MP.loadPresets(ctx.api)); await setP((d) => { delete d.presets[n]; for (const k of ["defaultMobile", "defaultDesktop"]) if (d[k] === n) delete d[k]; if (d.active === n) d.active = MP.DEFAULT_PRESET; }); return async () => { await MP.savePresets(ctx.api, was); await sets(); }; },
    pair: (k, n) => setP((d) => { const o = k === "mob" ? "defaultDesktop" : "defaultMobile"; if (n && d[o] === n) throw new Error("폰과 PC에 서로 다른 묶음을 골라 주세요"); d[k === "mob" ? "defaultMobile" : "defaultDesktop"] = n || undefined; d.lastDeviceType ??= MP.isMobileDevice() ? "mobile" : "desktop"; }),
    out: async (n) => { const d = await MP.loadPresets(ctx.api), P = n ? { [n]: d.presets[n] } : d.presets, b = MP.presetBundle(P, await modName()); return { code: MP.encodePresetCode(b), file: JSON.stringify(b, null, 2) }; },
    read: async (text) => { const b = MP.parsePresetBundle(text), d = await MP.loadPresets(ctx.api), N = Object.keys(b.presets); return { b, n: N.length, dup: N.filter((x) => d.presets[x]) }; },
    put: async (b, how) => { const M = await modName(); let n = 0, miss = 0; await setP((d) => { for (const [k, p] of Object.entries(b.presets)) { if (d.presets[k] && how === "skip") continue; const r = MP.remapPreset(p, b.names, M); miss += r.missing; d.presets[d.presets[k] && how === "rename" ? MP.uniquePresetName(d, k) : k] = r.preset; n++; } }); return { n, miss }; },
    // 백업
    backup: (mode, step) => fullBackup(ctx, { mode, step }), restore: (file, ask, step) => fullRestore(ctx, { file, ask, step }),
    // 기록
    hist: async () => { const s = store(), [a, b] = await Promise.all([s.listBackups(), s.listHistory()]); return [...a.map((x) => [x, 1]), ...b.map((x) => [x, 0])].sort((x, y) => y[0].t - x[0].t).slice(0, 300).map(([r, file]) => ({ r, file, id: r.target, k: r.kind === "character" ? "bot" : "mod", n: r.name || "이름 없음", t: r.note || "업데이트하기 전", w: fmtWhen(r.t), s: r.summary ?? "", big: file && r.size ? fmtBytes(r.size) : "" })); },
    back: (r) => ctx.legacy.restore(r), diff: async (r) => { const { diffSummary } = await import("../screens/editor.js"), a = await store().loadBackup(r), now = (await ctx.svc.load()).entries.find((e) => e.module.id === r.target)?.module; return now ? diffSummary(a, now) : ["지금은 이 모듈이 없어요. 되돌리면 다시 생겨요."]; },
    keepN: () => String(ctx.prefs.ui?.keepBackups ?? 5), setKeep: (n) => ctx.prefs.saveUi({ keepBackups: Number(n) }),
    // 용량
    kinds: KINDS, size: () => size, sizing: () => !!sizing, stop: () => { if (sizing) sizing.off = true; },
    measure: async (step) => { if (sizing) return size; const run = (sizing = { off: false }); try { const r = await scanSizes(ctx.api, { cancelled: () => run.off, onProgress: (p) => step?.(p.phase === "chars" ? `봇 ${p.done}/${p.total}` : p.phase === "assets" ? (p.total ? `모듈 그림 ${p.done}/${p.total}` : "모듈 그림") : p.phase === "storage" ? "저장소" : "준비 중") });
      const rep = r.report; size = { at: fmtWhen(r.at), all: fmtBytes(rep.totals.all), K: KINDS.map(([k, n, i]) => ({ k, n, i, v: rep.totals[k], b: fmtBytes(rep.totals[k]) })), L: rep.all.map((x) => ({ k: x.kind, id: x.kind === "characters" ? x.key.split(":")[1] : x.id, n: x.name, v: x.bytes, b: fmtBytes(x.bytes), on: x.active, st: x.statusLabel ?? "", hook: x.render?.hasHook ? x.render.reasons : null, heavy: x.render?.score ?? 0, P: x.parts.map((p) => [p.label, fmtBytes(p.bytes)]) })).sort((a, b) => b.v - a.v), waste: rep.waste.bytes >= 10240 ? fmtBytes(rep.waste.bytes) : "", wasteN: rep.waste.modules + rep.waste.plugins, cut: r.cancelled }; return size; } finally { sizing = null; } },
    // 읽은 로어북
    lore: async (all) => { const L = (await ctx.loreLog?.list().catch(() => [])) ?? []; let id = null; try { const ci = await ctx.api.getCurrentCharacterIndex(), hi = await ctx.api.getCurrentChatIndex(); if (ci >= 0 && hi >= 0) id = (await ctx.api.getChatFromIndex(ci, hi))?.id ?? `${ci}:${hi}`; } catch { /* 채팅 밖 */ }
  return { chat: !!id, total: L.length, L: L.filter((r) => all || !id || r.chatId === id).reverse().slice(0, 150).map((r) => ({ at: fmtWhen(r.at), turn: r.turn, who: r.char || "", q: r.input ?? "", est: r.method !== "prompt", E: [...(r.entries ?? [])].sort((a, b) => isToggleEntry(a) - isToggleEntry(b)).map((e) => ({ n: e.n, s: e.s ?? "", w: String(e.w ?? "").slice(0, 60), tog: isToggleEntry(e) })) })) }; }, loreDel: () => ctx.loreLog.clear(),
    // 모듈 파일 들여다보기
    peek: async (f) => { const s = await scanRisum(f), m = s.module; insp = { f, s }; const sum = s.assets.reduce((a, x) => a + x.size, 0), enc = new TextEncoder(); return { n: m.name || f.name, big: fmtBytes(f.size), lore: m.lorebook?.length ?? 0, rx: m.regex?.length ?? 0, tr: m.trigger?.length ?? 0, img: s.assets.length, imgB: fmtBytes(sum), low: !!m.lowLevelAccess, F: Object.keys(m).map((k) => [k, enc.encode(JSON.stringify(m[k]) ?? "").length]).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => [k, v, fmtBytes(v)]), A: [...s.assets].sort((a, b) => b.size - a.size).slice(0, 200).map((a) => [`${a.name || "이름 없음"}.${a.ext}`, fmtBytes(a.size)]) }; },
    unzip: async () => { const { f, s } = insp, z = createZip(), m = s.module; z.add("module.json", JSON.stringify({ ...m, type: "risuModule" }, null, 2)); for (const a of s.assets) z.add(`assets/${safeFileName(a.name || String(a.index))}.${a.ext || "png"}`, await readAssetBytes(f, { ...a, source: undefined })); download(`${safeFileName(m.name)}-extracted.zip`, z.blob()); },
    // 업데이트 설정
    upd: async () => ({ ...watchDefaults(ctx.prefs.ui), node: await persistentWrites(ctx.api).catch(() => true), s: ctx.watcher?.status ?? null }), updSet: async (k, v) => { await ctx.prefs.saveUi({ [k]: v }); if (k === "autoDetect") ctx.watcher?.setEnabled(v); }, updGo: async () => { await ctx.watcher?.check(true); const s = ctx.watcher?.status; if (s?.lastError) throw new Error(s.lastError); return s; },
    // 코어 애드온(받고 바꾸는 일은 시작점 src/boot/coreaddon.js). 시험용으로 열었으면 없다
    core: ctx.coreUp ? { st: () => { const s = ctx.coreUp.status(); return { ...s, L: coreLine(s, watchDefaults(ctx.prefs.ui).coreIdle && !!ctx.canIdle?.()) }; }, idle: () => !!ctx.canIdle?.(), on: (f) => ctx.coreUp.onChange(f), soon: () => ctx.coreUp.checkSoon(), auto: (v) => ctx.coreUp.setAuto(v), back: () => ctx.coreUp.revert(), run: async (go) => { if (go === "apply") return applyCore(ctx.coreUp); const s = await ctx.coreUp.check({ want: go === "get" }); if (s.phase === "error") throw new Error(s.error); return ""; } } : null,
    // 정리
    clean: () => cleanupOptions(ctx), cleanGo: async (L) => { await runCleanup(ctx, L); await reload(ctx).catch(() => {}); await sets(); mods?.(); },
    // Dusk Cellar
    cel: async (fresh) => { const on = await loadCellarEnabled(ctx.api), url = await loadCellarUrl(ctx.api), s = await cel().status({ fresh }).catch((e) => ({ ok: false, error: String(e?.message ?? e) })), R = ctx.memory?.remote; if (fresh) await R?.detect?.().catch(() => {}); const m = R?.state?.(); return { on, url, def: CELLAR_DEFAULT_URL, ok: !!s.ok, v: s.version ?? "", err: s.error ?? "", bk: !!s.features?.includes?.("backup"), up: !!s.features?.includes?.("update"), mem: !m ? "" : m.mode !== "remote" ? "이 기기" : m.online ? "서버" : "서버(지금은 끊겨 있어요)", wait: m?.queued ?? 0, far: m?.mode === "remote" }; },
    celOn: async (v) => { await saveCellarEnabled(ctx.api, v); cel().forget(); }, celUrl: async (v) => { await saveCellarUrl(ctx.api, v); cel().forget(); }, celMem: async () => { const R = ctx.memory.remote; return (await R.disable({ force: !R.state().online })).pulled; },
    celUp: async () => { const s = cel().peek(), u = createCellarUpdate(ctx.api, { url: s.url, via: s.via }), c = await u.check(); return { ...c, go: async (step) => { const r = await u.apply({ onWait: (i) => step?.(Math.round((i + 1) * 1.5)) }); cel().forget(); return r; } }; },
    celBk: () => { const s = cel().peek(), b = createCellarBackups(ctx.api, { url: s.url, via: s.via }); return { list: async () => { const r = await b.list(); const on = isRunning(r.job); return { job: on, say: on ? jobText(r.job) : "", err: !on && r.job?.error ? String(r.job.error) : "", back: r.restore, L: r.items.map((x) => ({ id: x.id, w: x.at || x.t || x.created ? fmtWhen(x.at ?? x.t ?? x.created) : String(x.id), d: [x.label, fmtBytes(x.bytes)].filter(Boolean).join(", "), bad: x.unstable })) }; }, make: () => b.create("수동"), back: (id, step) => b.restore(id, { onWait: (i) => step?.((i + 1) * 2) }), del: (id) => b.remove(id), cancel: () => b.cancel() }; },
    // 채팅 메뉴
    get menu() { return ctx.menuOrder ? menuF : null; },   // main.js가 앱을 만든 뒤에 붙여 준다
    sent: async (k) => (k === "stats" ? { o: await ctx.hub.previewCacheStats() } : { o: await ctx.hub.previewBreaks(), a: await ctx.hub.breakAnswer() }), sentText: (v) => ctx.hub.setBreaks(v ? "all" : "notext"), again: () => ctx.prefs.saveUi({ discover: {} }), parts: () => import("../screens/about.js").then((m) => ({ v: m.VERSION, L: m.PARTS, url: m.SOURCE_URL })),
    // 기억·인물 위키에 덧붙는 내 프롬프트
    prs: async () => { const T = ctx.ext?.get("svc", "memoryui")?.tracked; pr = T ? T(ctx, await ctx.memory?.flow?.settings?.().catch(() => null)) : null; return pr ? structuredClone(pr.rawSnapshot().customPrompts ?? []) : null; }, prSet: (L) => pr.update((x) => { x.customPrompts = structuredClone(L); }),
    prRead: async (f) => (await import("../screens/promptstab.js")).readPromptFile(f), prOut: async (L) => (await import("../../engine/promptimport.js")).toJson(L),
  };
}
