// 비상 사본(12-11 신고 #154): 장기기억 목록·채팅 기억과 애드온 목록이 통째로 사라진 일 → 서로 다른 저장소에 사본을 두고,
// 시작할 때 비어 있으면 되돌릴지 묻는다. 여기는 판단만(순수). 읽고 쓰기는 data/storeguard.js.
export const MEM_INDEX = "dusk.mem.v3.index", MEM_FOLDER = "dusk.mem.v3.f.";
export const GUARD_KEY = "dusk.guard.v1", GUARD_ADDONS_KEY = "dusk.guard.addons.v1";
export const GUARD_MAX_CHARS = 6e6, GUARD_MAX_FOLDERS = 12;

const parse = (raw) => { try { return typeof raw === "string" ? (raw ? JSON.parse(raw) : null) : raw && typeof raw === "object" ? raw : null; } catch { return null; } };
export const folderCount = (idx) => Object.keys(parse(idx)?.folders ?? {}).length;
export const addonIds = (idx) => Object.keys(parse(idx) ?? {});

// 최근에 바뀐 채팅 기억부터
export function recentFolders(idx, max = GUARD_MAX_FOLDERS) {
  return Object.entries(parse(idx)?.folders ?? {}).sort((a, b) => (b[1]?.updatedAt ?? 0) - (a[1]?.updatedAt ?? 0)).slice(0, max).map(([id]) => id);
}

// 사본 만들기: 글자 수 한도 안에서 최근 폴더부터. read(id) → 원문 글(없으면 null)
export function packFolders(ids, read, maxChars = GUARD_MAX_CHARS) {
  const out = {}; let room = maxChars;
  for (const id of ids) { const raw = read(id); if (typeof raw !== "string" || !raw || raw.length > room) continue; out[id] = raw; room -= raw.length; }
  return out;
}

// 새 사본으로 덮어도 되나: 비어 가는 쪽으로는 덮지 않는다(사라진 뒤 빈 상태를 사본으로 저장하면 되돌릴 게 없어짐)
export function mergeGuard(prev, next) {
  const p = prev ?? {}, n = next ?? {};
  const done = (p.asked ?? 0) >= ASK_MAX;   // 세 번 물어도 안 되돌렸으면 일부러 비운 것으로 본다
  const keepMem = !done && folderCount(n.mem?.index) === 0 && folderCount(p.mem?.index) > 0;
  const keepAdd = !done && addonIds(n.addons?.index).length === 0 && addonIds(p.addons?.index).length > 0;
  return { v: 1, at: n.at ?? Date.now(), mem: keepMem ? p.mem : n.mem ?? null, addons: keepAdd ? p.addons : n.addons ?? null, memAt: keepMem ? p.memAt ?? p.at : n.at, addonsAt: keepAdd ? p.addonsAt ?? p.at : n.at,
    ...(keepMem || keepAdd ? { asked: p.asked ?? 0 } : {}) };
}
export const ASK_MAX = 3;

// 지금 상태와 사본을 견줘 무엇이 사라졌나(읽기 실패는 판단하지 않음: cur*가 undefined면 모름)
export function lostOf({ memIndex, addonIndex }, guard) {
  if ((guard?.asked ?? 0) >= ASK_MAX) return { mem: false, addons: false, folders: 0, addonList: [] };
  const mem = memIndex !== undefined && folderCount(memIndex) === 0 && folderCount(guard?.mem?.index) > 0;
  const addons = addonIndex !== undefined && addonIds(addonIndex).length === 0 && addonIds(guard?.addons?.index).length > 0;
  return { mem, addons, folders: mem ? folderCount(guard.mem.index) : 0, addonList: addons ? addonIds(guard.addons.index) : [] };
}

// 장기기억 되돌리기(목록이 비었을 때만 부름): 사본 목록·설정이 기준, 그사이 새로 생긴 채팅 기억 줄은 남긴다. 폴더 글은 지금 없는 것만 쓴다(data 쪽)
export function restoreMemIndex(curRaw, guardRaw) {
  const cur = parse(curRaw), g = parse(guardRaw);
  if (!g) return cur;
  if (!cur) return g;
  return { ...cur, ...g, bots: { ...(cur.bots ?? {}), ...(g.bots ?? {}) }, folders: { ...(cur.folders ?? {}), ...(g.folders ?? {}) } };
}
