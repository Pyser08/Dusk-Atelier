// 관리에 보이는 봇, 모듈, 플러그인. 읽기와 켜고 끄기는 이전 관리 화면과 같은 함수로 한다
import { dbRead } from "../../data/dbcache.js";
import { moduleCounts, moduleFlags, hasAssets } from "../../data/modules.js";
import { FOLDER_COLOR_CSS } from "../../data/charorder.js";
import { reload } from "../screens/modules.js";

// 그림이 없거나 봇 화면을 열 때 쓰는 봇마다의 색(늘 같은 색)
const HUES = ["#a78bfa", "#34d399", "#fb7185", "#60a5fa", "#f59e0b", "#22d3ee", "#f472b6", "#818cf8"], hue = (id) => HUES[[...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];

export function createManageFeed(ctx, { toast, changed }) {
  let run = 0, links = new Map(), faces = new Map(); const paths = new Map();
  const folderName = (id) => { const M = ctx.prefs.meta, f = M.folders.find((x) => x.id === M.mapping[id]); return f?.name ?? ""; };
  const at = (cur, id) => cur?.id === id;
  async function load(cur) {
    const my = ++run, S = ctx.state; let db = {};
    try { db = await dbRead(ctx.api, ["characters", "plugins", "characterOrder"], { characters: ["chaId", "name", "image", "chats", "creator", "characterVersion", "trashTime", "modules"], plugins: ["name", "displayName", "versionOfPlugin", "enabled", "updateURL"] }); } catch (e) { console.log("[Dusk 달] 관리", e?.message ?? e); }
    if (my !== run) return;
    // 폴더: 이름으로 묶어 보여 준다(같은 이름이면 번호를 붙인다)
    const fold = new Map(), bfold = []; for (const o of db.characterOrder ?? []) if (o && typeof o === "object") { let n = o.name || "이름 없는 폴더", k = 2; while (bfold.some((f) => f.n === n)) n = `${o.name || "이름 없는 폴더"} ${k++}`; bfold.push({ id: o.id, n, col: FOLDER_COLOR_CSS[o.color] ?? "" }); for (const id of o.data ?? []) fold.set(id, n); }
    links = new Map(); for (const c of db.characters ?? []) if (c?.chaId && !c.trashTime) for (const m of c.modules ?? []) links.set(m, [...(links.get(m) ?? []), c.chaId]);
    const rank = new Map(); for (const o of db.characterOrder ?? []) for (const id of typeof o === "string" ? [o] : o?.data ?? []) rank.set(id, rank.size);
    const bots = (db.characters ?? []).filter((c) => c && !c.trashTime && c.chaId).map((c) => ({ id: c.chaId, n: c.name || "이름 없는 봇", col: hue(c.chaId), chat: c.chats?.length ? `채팅 ${c.chats.length}개` : c.creator || "", now: at(cur, c.chaId), ver: c.characterVersion || "", at: Math.max(0, ...(c.chats ?? []).map((x) => Number(x?.lastDate) || Number(x?.message?.at?.(-1)?.time) || 0)), fo: fold.get(c.chaId) ?? "", img: faces.get(c.chaId) ?? null, path: c.image })).sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6));
    const plugs = (db.plugins ?? []).map((p) => ({ n: p.displayName || p.name || "", v: p.versionOfPlugin ?? "", on: p.enabled !== false }));
    faces = new Map([...faces].filter(([id]) => bots.some((b) => b.id === id && b.path === paths.get(id)))); for (const b of bots) { paths.set(b.id, b.path); b.img = faces.get(b.id) ?? null; }
    changed({ bots, bfold, plugs });
    try { if (!S.modData || S.modDirty) { S.modData = await ctx.svc.load(); S.modDirty = false; S.modIndex = null; } } catch (e) { console.log("[Dusk 달] 모듈", e?.message ?? e); }
    if (my !== run) return;
    changed({ mods: mods() });
    for (const b of bots.slice(0, 12)) { if (faces.has(b.id) || !b.path) continue; const u = await face(b.id); if (my !== run) return; if (u) changed({ face1: [b.id, u] }); }
  }
  const mods = () => (ctx.state.modData?.entries ?? []).map((e) => { const m = e.module, c = moduleCounts(m), f = moduleFlags(m, ctx.state.modData.globalOn), st = ctx.state;
    return { id: m.id, n: m.name || "이름 없는 모듈", d: String(m.description ?? "").replace(/\s+/g, " ").slice(0, 90) || [c.lore && `로어북 ${c.lore}`, c.regex && `정규식 ${c.regex}`, c.trigger && `트리거 ${c.trigger}`, c.assets && `그림 ${c.assets}`].filter(Boolean).join(", ") || "비어 있어요", on: e.enabled, all: !!f.global, use: [...(links.get(m.id) ?? [])], lock: e.enabled && hasAssets(m), fo: folderName(m.id), cl: ctx.prefs.meta.nameColors?.[m.id] ?? "", kd: [c.lore && "lore", c.regex && "rx", c.trigger && "tr", (m.backgroundEmbedding || m.cjs) && "css"].filter(Boolean), in: [c.lore && [String(c.lore), "로어북", ""], c.regex && [String(c.regex), "정규식", ""], c.trigger && [String(c.trigger), "트리거", ""], c.assets && [String(c.assets), "그림", ""]].filter(Boolean) }; });
  const face = async (id) => { if (faces.has(id)) return faces.get(id); const p = paths.get(id); if (!p) return null; const u = await ctx.assets.thumb(p, (/\.([a-z0-9]+)$/i.exec(p)?.[1] ?? "png").toLowerCase()).catch(() => null); faces.set(id, u); return u; };
  let last = null;
  return {
    load: (cur) => load(last = cur ?? last), reload: () => load(last), mods, face,
    setMod: async (id, v) => { try { await ctx.svc.run("setEnabled", id, v); await reload(ctx); changed({ mods: mods() }); return true; } catch (e) { toast(e?.message ?? String(e)); changed({ mods: mods() }); return false; } },
  };
}
