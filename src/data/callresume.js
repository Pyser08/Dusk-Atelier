// 신고 #365: 긴 응답은 모델을 수십 번 불러야 기록 하나가 되는데, 중간에 한도(429)에 걸리면 그때까지 받은 답을 모두 버리고 처음부터 다시 했다
//   (응답 3개에 54번 → 한 번에 30번만 되는 사람은 몇 번을 눌러도 0개).
//   → 받은 답을 여기 모아 두고, 같은 글을 같은 지침·같은 모델로 다시 물으면 그 답을 쓴다. 기록이 폴더에 들어가면 지운다.
// 저장은 채팅 기억 폴더가 아니라 따로 둔 작은 칸에: 폴더는 수 MB라 부를 때마다 쓰면 무겁다.
import { stripThoughts } from "../engine/memorylines.js";

export const RESUME_KEY = "dusk.mem.resume.v1";
const MAX_CHATS = 3, MAX_CHARS = 600e3, KEEP_MS = 7 * 864e5;

// 53비트 해시(짧고 겹칠 일이 거의 없다)
function hash(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57; const t = String(s ?? "");
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36) + "." + t.length.toString(36);
}
// 처음 묻는 요청(지침 + 글)만. 형식을 다시 안내하는 재질문(메시지 3개 이상)은 저장하지 않는다.
//   글이 같으면 같은 질문으로 본다: 그사이 다른 응답이 기록돼 '아는 인물' 목록 등이 달라져도 이어 쓸 수 있게 새 응답 글과 물은 인물만 본다
export function askKey(msgs, pick = {}) {
  if (msgs?.length !== 2 || typeof msgs[1]?.content !== "string") return null;
  let body = msgs[1].content;
  try { const p = JSON.parse(body); if (p?.newest?.text) body = JSON.stringify([p.newest.text, p.focus ?? "", (Array.isArray(p.people) ? p.people : []).map((x) => x?.name ?? ""), !!p.overview]); } catch { /* JSON이 아니면 글 전체로 */ }
  return [hash(msgs[0].content), hash(body), hash([pick.mode, pick.provider, pick.model, pick.presetId].map((x) => x ?? "").join("|"))].join("-");
}

const parsed = async (api) => { try { const raw = await api.pluginStorage?.getItem?.(RESUME_KEY); return (typeof raw === "string" ? JSON.parse(raw) : raw) || null; } catch { return null; } };
// 기억을 지우면(채팅·봇·모두) 모아 둔 답도 지운다. 저장소(memorystore3)가 부른다. hit(채팅 열쇠) → 지울 것인가
export async function forgetResume(api, hit) {
  const v = await parsed(api); if (!v?.chats) return;
  const left = Object.entries(v.chats).filter(([k]) => !hit(k));
  if (left.length) await api.pluginStorage.setItem(RESUME_KEY, JSON.stringify({ ...v, chats: Object.fromEntries(left) })); else await api.pluginStorage.removeItem(RESUME_KEY);
}

export function createCallResume(api, { now = () => Date.now(), log = () => {} } = {}) {
  let chats = null, saved = false, line = Promise.resolve();
  const load = async () => {
    if (chats) return chats;
    const v = await parsed(api);
    if (chats) return chats;
    chats = new Map(); saved = !!v;
    for (const [k, x] of Object.entries(v?.chats ?? {})) if (x?.a && typeof x.a === "object" && now() - (Number(x.at) || 0) < KEEP_MS) chats.set(k, { at: Number(x.at), kept: true, a: new Map(Object.entries(x.a).filter(([, t]) => typeof t === "string" && t)) });
    return chats;
  };
  const write = () => (line = line.then(async () => {
    const L = [...chats].filter(([, x]) => x.a.size).sort((x, y) => y[1].at - x[1].at).slice(0, MAX_CHATS);
    if (!L.length) { if (saved) { saved = false; await (api.pluginStorage?.removeItem ? api.pluginStorage.removeItem(RESUME_KEY) : api.pluginStorage?.setItem?.(RESUME_KEY, "")); } return; }
    let left = MAX_CHARS; const out = {};
    for (const [k, x] of L) { const a = {}; for (const [q, t] of x.a) { if ((left -= t.length + q.length) < 0) break; a[q] = t; } out[k] = { at: x.at, a }; x.kept = true; }
    await api.pluginStorage?.setItem?.(RESUME_KEY, JSON.stringify({ v: 1, chats: out })); saved = true;
  }).catch((e) => log("읽은 데까지 저장하지 못했어요", e?.message ?? e)));

  // 응답(묶음) 하나를 기록하는 동안의 칸. used: 이번에 쓴 답, part: 지금 조각에서 쓴 답
  async function open(chatKey) {
    const all = await load(); await line;
    if (all.get(chatKey)?.kept && !(await parsed(api))?.chats?.[chatKey]) all.delete(chatKey);   // 그사이 사용자가 이 기억을 지웠다(forgetResume)
    const box = all.get(chatKey) ?? { at: 0, a: new Map() }, used = new Set(); let part = new Set(), hits = 0;
    return {
      get hits() { return hits; }, get size() { return used.size; },
      get(k) { const t = k && box.a.get(k); if (!t) return null; used.add(k); part.add(k); hits++; return t; },
      put(k, raw) { const t = k ? String(stripThoughts(raw) ?? "").trim() : ""; if (!t) return; if (!all.has(chatKey)) all.set(chatKey, box); box.a.set(k, t); box.at = now(); used.add(k); part.add(k); },
      nextPart() { part = new Set(); },
      // 답이 있었는데도 읽지 못했으면(형식 오류) 그 조각의 답은 버린다 — 다음에도 같은 답으로 또 실패하지 않게
      dropPart() { for (const k of part) box.a.delete(k); part = new Set(); },
      save: () => (used.size ? write() : Promise.resolve()),
      done() { for (const k of used) box.a.delete(k); if (!box.a.size) all.delete(chatKey); return saved ? write() : Promise.resolve(); }
    };
  }
  return { open };
}
