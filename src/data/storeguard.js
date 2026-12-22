// 비상 사본(12-11 신고 #154 — 장기기억과 받은 애드온 목록이 통째로 사라짐). 판단은 engine/storeguard.js.
// · 장기기억(리스 동기화 저장소 pluginStorage) → 기기 저장소(getLocalPluginStorage)에 목록 + 최근 채팅 기억(최대 12개·600만 자)
// · 애드온 목록(기기 저장소) → 기기 사본 + 동기화 저장소에도 한 벌
// · 비어 가는 쪽으로는 사본을 덮지 않는다. 시작 40초 뒤 비었는지 보고, 비었으면 알림을 눌러 되돌린다(누르지 않으면 아무것도 안 함).
// 읽기가 실패하면(호스트 저장소가 아직 안 열림 등) 판단도 저장도 하지 않는다.
import { MEM_INDEX, MEM_FOLDER, GUARD_KEY, GUARD_ADDONS_KEY, recentFolders, packFolders, mergeGuard, lostOf, restoreMemIndex, addonIds, folderCount } from "../engine/storeguard.js";

const ADDON_INDEX = "dusk.addon.index";
const usable = (s) => s && typeof s.getItem === "function" && typeof s.setItem === "function";
const parse = (raw) => { try { return typeof raw === "string" ? (raw ? JSON.parse(raw) : null) : raw && typeof raw === "object" ? raw : null; } catch { return null; } };
const asText = (v) => (v == null || v === "" ? null : typeof v === "string" ? v : JSON.stringify(v));

export function createStoreGuard(api, { addons = null, ask = null, toast = null, log = (...a) => console.log("[Dusk 비상 사본]", ...a), every = 20 * 60e3 } = {}) {
  let localP = null, timer = null, busy = false, lastSeen = null;   // 12-21 가볍게: 지난 사본 때와 목록(기억 인덱스·애드온 목록)이 같으면 수 MB를 다시 읽고 비교하지 않는다
  const local = () => localP ??= (async () => { try { const s = await api.getLocalPluginStorage?.(); if (usable(s)) return s; } catch { /* 아래로 */ } return usable(api.safeLocalStorage) ? api.safeLocalStorage : null; })();
  const synced = () => (usable(api.pluginStorage) ? api.pluginStorage : null);
  // 실패는 undefined(모름), 없으면 null
  const read = async (s, k) => { if (!s) return undefined; try { return asText(await s.getItem(k)); } catch { return undefined; } };
  async function readGuard() {
    const g = parse(await read(await local(), GUARD_KEY)) ?? {};
    const a = parse(await read(synced(), GUARD_ADDONS_KEY));
    if (a?.index && addonIds(a.index).length > addonIds(g.addons?.index).length) g.addons = a;   // 기기 저장소가 비었으면 동기화 저장소 쪽
    return g;
  }

  async function snapshot() {
    if (busy) return false; busy = true;
    try {
      const S = synced(), L = await local(); if (!S || !L) return false;
      const memIndex = await read(S, MEM_INDEX), addonIndex = await read(L, ADDON_INDEX);
      if (memIndex === undefined || addonIndex === undefined) return false;
      const seen = `${memIndex ?? ""}\u0000${addonIndex ?? ""}`;
      if (seen === lastSeen) return true;   // 기억 폴더를 쓰면 인덱스(updatedAt)가 늘 바뀐다 → 같으면 사본도 그대로
      const raws = new Map();
      for (const id of recentFolders(memIndex)) { const r = await read(S, MEM_FOLDER + id); if (typeof r === "string") raws.set(id, r); }
      const at = Date.now();
      const next = { at, mem: memIndex ? { index: memIndex, folders: packFolders([...raws.keys()], (id) => raws.get(id)) } : null, addons: addonIndex ? { index: addonIndex } : null };
      const prev = parse(await read(L, GUARD_KEY));
      const merged = mergeGuard(prev, next);
      const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
      if (!(prev && same(prev.mem, merged.mem) && same(prev.addons, merged.addons) && (prev.asked ?? 0) === (merged.asked ?? 0))) await L.setItem(GUARD_KEY, JSON.stringify(merged));   // 같으면 안 씀(수 MB)
      if (addonIds(addonIndex).length) await S.setItem(GUARD_ADDONS_KEY, JSON.stringify({ at, index: addonIndex })).catch?.(() => {});
      lastSeen = seen;
      return true;
    } catch (e) { log("사본 저장 실패", e?.message ?? e); return false; } finally { busy = false; }
  }

  async function check() {
    const S = synced(), L = await local();
    const cur = { memIndex: await read(S, MEM_INDEX), addonIndex: await read(L, ADDON_INDEX) };
    const guard = await readGuard();
    return { lost: lostOf(cur, guard), guard, cur };
  }

  async function restore({ mem = true, addonsToo = true } = {}) {
    const { lost, guard, cur } = await check(), S = synced(), done = { folders: 0, addons: [] };
    if (mem && lost.mem && S) {
      for (const [id, raw] of Object.entries(guard.mem.folders ?? {})) { const now = await read(S, MEM_FOLDER + id); if (now === null) { await S.setItem(MEM_FOLDER + id, raw); done.folders++; } }
      await S.setItem(MEM_INDEX, JSON.stringify(restoreMemIndex(cur.memIndex, guard.mem.index)));
      done.chats = folderCount(guard.mem.index);
    }
    if (addonsToo && lost.addons && addons?.installMany) {
      const r = await addons.installMany(lost.addonList).catch(() => []);
      done.addons = (r ?? []).filter((x) => x.ok).map((x) => x.id);
    }
    return done;
  }

  // 시작할 때: 비었는지 보고 물어본 뒤, 주기적으로 사본
  async function start({ delay = 40e3 } = {}) {
    setTimeout(async () => {
      try {
        const { lost, guard } = await check();
        if ((lost.mem || lost.addons) && ask) {
          const when = new Date((lost.mem ? guard.memAt : guard.addonsAt) ?? guard.at ?? Date.now()).toLocaleString();
          const what = [lost.mem ? `장기기억(채팅 ${lost.folders}개 목록)` : "", lost.addons ? `받은 애드온 ${lost.addonList.length}개` : ""].filter(Boolean).join(" · ");
          log("비어 있음", what);
          const ok = await ask({ title: "Dusk 저장 데이터가 비어 있어요", text: `${what}이(가) 사라졌어요. 기기에 남은 비상 사본(${when})으로 되돌릴까요?` });
          if (ok) {
            const d = await restore();
            toast?.(`되돌렸어요${d.chats ? ` · 장기기억 채팅 ${d.chats}개(기억 글 ${d.folders}개)` : ""}${d.addons.length ? ` · 애드온 ${d.addons.join(", ")}` : ""}. 리스를 새로고침해 주세요.`);
          } else {   // 안 눌렀으면 센다(세 번이면 더 묻지 않고 사본도 새로 씀)
            const L = await local(); const g = parse(await read(L, GUARD_KEY));
            if (L && g) await L.setItem(GUARD_KEY, JSON.stringify({ ...g, asked: (g.asked ?? 0) + 1 })).catch?.(() => {});
          }
        } else await snapshot();
      } catch (e) { log("시작 확인 실패", e?.message ?? e); }
      clearInterval(timer); timer = setInterval(() => { snapshot().catch(() => {}); }, every);
    }, delay);
  }
  return { start, snapshot, check, restore, stop: () => clearInterval(timer) };
}
