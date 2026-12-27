// 애드온 목록을 화면이 쓰는 모양으로: { id, n 이름, v 버전, c 묶음, d 설명, req 필요한 것, got 받음, on 켜짐, up 새 버전, need 코어가 낮음, wait 새로고침 필요, err, custom, page 여는 화면이 있나 }
import { rowState, categoryOf } from "../../engine/addons.js";
import { importAddonFile, confirmRemoveOfficial, confirmRemoveCustom, exportCustomAddon, addonOpenTarget } from "../screens/addonsui.js";
import { openAddonMaker } from "../screens/addonmaker.js";

export function createAddonFeed(ctx, { toast, changed }) {
  const A = ctx.addons; let sub = null, last = [], stop = false;
  const cid = (id) => (id.startsWith("c:") ? id.slice(2) : null);
  const fail = (e) => { toast(`애드온: ${e?.message ?? e}`); load(); return false; };
  async function load() {
    if (!A) return [];
    sub ??= A.subscribe?.(() => { if (!stop) load().catch(() => {}); }) ?? true;
    const idx = await A.getIndex(), core = A.core?.() ?? ctx.version;
    let list = A.manifest(); if (!list) list = await A.loadManifest().catch(() => null) ?? [];
    const customs = Object.values(await A.customs?.().catch(() => ({})) ?? {});
    const known = new Set(list.map((a) => a.id));
    const off = [...list.map((a) => { const c = idx[a.id], s = rowState(a, c, core), on = !!c && c.on !== false;
      return { id: a.id, n: a.name, v: s === "update" ? `${c.version} → ${a.version}` : c?.version ?? a.version, c: categoryOf(a), d: a.desc, req: a.requires ?? [], got: !!c, on, up: s === "update", need: s === "needs-core", old: s === "retired" || !!a.retired, wait: !!c?.pendingRestart, busy: !!A.installing?.(a.id),
        err: c?.error ? `오류: ${c.error}` : c?.rolledBack ? `${c.rolledBack}에서 오류가 나 되돌렸어요` : "", page: on && !!addonOpenTarget(ctx, a.id, false) }; }),
      // 목록을 못 받아도(오프라인) 받아 둔 것은 보인다
      ...Object.entries(idx).filter(([id]) => !known.has(id)).map(([id, c]) => ({ id, n: id, v: c.version, c: "manage", d: "", req: [], got: true, on: c.on !== false, up: false, page: c.on !== false && !!addonOpenTarget(ctx, id, false) })),
      ...customs.map((c) => ({ id: `c:${c.id}`, custom: true, n: c.name, v: c.version, by: c.author, c: "custom", d: c.desc, req: [], got: true, on: c.on !== false, up: false, err: c.error ? `오류: ${c.error}` : "", page: c.on !== false && !!addonOpenTarget(ctx, c.id, true) }))];
    changed(last = off); return off;
  }
  const at = (id) => last.find((a) => a.id === id);
  return {
    load: () => load().catch(fail),
    on: (id, v) => Promise.resolve().then(() => (cid(id) ? A.setCustomOn(cid(id), v) : A.setOn(id, v))).then(load).catch(fail),
    get: (id) => Promise.resolve().then(() => A.install(id)).then(() => load()).then(() => true).catch(fail),
    del: async (id) => { const a = at(id) ?? { id }, c = cid(id), x = { id: c ?? id, name: a.n }; try { if (!(await (c ? confirmRemoveCustom(ctx, x) : confirmRemoveOfficial(ctx, x)))) return false; await (c ? A.removeCustom(c) : A.remove(id)); await load(); return true; } catch (e) { return fail(e); } },
    all: async (ids) => { const r = await A.installMany(ids), bad = r.filter((x) => !x.ok); await load(); toast(bad.length ? `${r.length - bad.length}개 받았어요. 못 받은 것: ${bad.map((x) => x.id).join(", ")}` : `${r.length}개 모두 받았어요`); return !bad.length; },
    // 코어도 애드온이다: 같은 버튼으로 함께 확인한다(받기는 시작점이 한다)
    check: async () => { const [r, c] = await Promise.all([A?.check({ force: true, fresh: true }) ?? {}, ctx.coreUp?.check?.().catch(() => null)]); await load(); const n = r.updates?.length, core = c?.phase === "pending" && `코어 ${c.pending} 버전을 받아 뒀어요`; toast(r.error ? `확인하지 못했어요: ${r.error}` : [n ? `${n}개를 새 버전으로 바꿨어요` : "", core].filter(Boolean).join(". ") || "모두 최신이에요"); },
    file: () => importAddonFile(ctx).then((m) => m && load()).catch(fail),
    make: () => openAddonMaker(ctx, { onDone: load }), out: (id) => exportCustomAddon(ctx, { id: cid(id) }).catch(fail),
    edit: async (id) => { const { code } = await A.exportCustom(cid(id)).catch(() => ({})); openAddonMaker(ctx, { existing: code, onDone: load }); },
    open: (id) => addonOpenTarget(ctx, cid(id) ?? id, !!cid(id))?.run?.(), dispose: () => { stop = true; },
  };
}
