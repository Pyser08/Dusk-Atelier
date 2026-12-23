// 관리에 보이는 봇, 모듈, 플러그인. 읽기와 켜고 끄기는 이전 관리 화면과 같은 함수로 한다
import { dbRead } from "../../data/dbcache.js";
import { moduleCounts, moduleFlags, hasAssets } from "../../data/modules.js";
import { reload } from "../screens/modules.js";

export function createManageFeed(ctx, { toast, changed }) {
  let run = 0; const faces = new Map();
  const at = (cur, id) => cur?.id === id;
  async function load(cur) {
    const my = ++run, S = ctx.state; let db = {};
    try { db = await dbRead(ctx.api, ["characters", "plugins", "characterOrder"], { characters: ["chaId", "name", "image", "chats", "creator", "trashTime", "additionalData"], plugins: ["name", "displayName", "version", "enabled", "updateURL"] }); } catch (e) { console.log("[Dusk 달] 관리", e?.message ?? e); }
    if (my !== run) return;
    const fold = new Map(); for (const o of db.characterOrder ?? []) if (o && typeof o === "object") for (const id of o.data ?? []) fold.set(id, o.name ?? "");
    const rank = new Map(); for (const o of db.characterOrder ?? []) for (const id of typeof o === "string" ? [o] : o?.data ?? []) rank.set(id, rank.size);
    const bots = (db.characters ?? []).filter((c) => c && !c.trashTime && c.chaId).map((c) => ({ id: c.chaId, n: c.name || "이름 없는 봇", chat: c.chats?.length ? `채팅 ${c.chats.length}개` : c.creator || "", now: at(cur, c.chaId), fo: fold.get(c.chaId) ?? "", img: faces.get(c.chaId) ?? null, path: c.image })).sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6));
    const plugs = (db.plugins ?? []).map((p) => ({ n: p.displayName || p.name || "", v: p.version ?? "", on: p.enabled !== false }));
    changed({ bots, plugs });
    try { if (!S.modData || S.modDirty) { S.modData = await ctx.svc.load(); S.modDirty = false; S.modIndex = null; } } catch (e) { console.log("[Dusk 달] 모듈", e?.message ?? e); }
    if (my !== run) return;
    changed({ mods: mods() });
    for (const b of bots.slice(0, 24)) { if (faces.has(b.id) || !b.path) continue; const u = await ctx.assets.thumb(b.path, (/\.([a-z0-9]+)$/i.exec(b.path)?.[1] ?? "png").toLowerCase()).catch(() => null); faces.set(b.id, u); if (my !== run) return; if (u) changed({ face1: [b.id, u] }); }
  }
  const mods = () => (ctx.state.modData?.entries ?? []).map((e) => { const m = e.module, c = moduleCounts(m), f = moduleFlags(m, ctx.state.modData.globalOn), st = ctx.state;
    return { id: m.id, n: m.name || "이름 없는 모듈", d: String(m.description ?? "").replace(/\s+/g, " ").slice(0, 90) || [c.lore && `로어북 ${c.lore}`, c.regex && `정규식 ${c.regex}`, c.trigger && `트리거 ${c.trigger}`, c.assets && `그림 ${c.assets}`].filter(Boolean).join(", ") || "비어 있어요", on: e.enabled, all: !!f.global, use: [...(st.modData.charUse?.get?.(m.id) ?? [])], lock: e.enabled && hasAssets(m), in: [] }; });
  return {
    load, mods,
    setMod: async (id, v) => { try { await ctx.svc.run("setEnabled", id, v); await reload(ctx); changed({ mods: mods() }); return true; } catch (e) { toast(e?.message ?? String(e)); changed({ mods: mods() }); return false; } },
  };
}
