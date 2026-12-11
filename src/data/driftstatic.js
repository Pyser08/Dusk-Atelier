// 12-11 캐시: 프리셋이 깊이(끝에서 N번째)로 넣는 고정 블록([#Additional Information/Rule for …] 등)은 글이 매 턴 같아도
// 대화가 늘 때마다 실제 자리가 2칸씩 뒤로 밀려(#21 → #23), 직전 요청에서 그 블록이 있던 자리부터 뒤가 매 턴 달라졌다(Gemini 4는 매 턴 0).
// → 대화 사이에 끼어 있는 대화 아닌 칸이 지난 턴과 글은 같은데 놓인 자리(바로 앞 대화 말)가 달라졌으면 '밀리는 고정 블록'으로 기억하고,
//   그 뒤로는 대화 맨 앞(첫 대화 말 바로 앞)에 둔다. 매 턴 바뀌는 글은 volatile.js가 맡는다(여기선 글이 똑같을 때만).
// 같은 자리의 깊이 블록이 user·assistant 역할로 매 턴 조금씩 바뀌면(상태·수치) — system 글은 volatile.js가 끝으로 보내지만 user·assistant는 안 봐서
// 그 자리부터 매 턴 깨졌다 → 첫머리(숫자 뺀 120자)가 지난 턴과 같고 글이 달라졌으면 기억하고, 그 뒤로는 volatile과 똑같이 내 말 바로 앞 Dusk 칸(§2)으로 보낸다.
// 장기기억 애드온 전용(data/): 본체 공유 모듈(engine/)에 새 export를 넣으면 옛 본체에서 애드온이 깨진다.
import { chatRange, headKey } from "../engine/volatile.js";
import { TAIL_MARK, tagged } from "../engine/gemtail.js";

const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + ":" + s.length; };
const chatMsg = (m) => typeof m?.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore" && (m.role === "user" || m.role === "assistant" || m.role === "system");
const duskText = (t) => t.startsWith("[Dusk") || t.startsWith("[System · Dusk") || t.startsWith(TAIL_MARK.trim()) || /^\s*<!-- RISUPOT_/.test(t);
const cand = (m) => !chatMsg(m) && typeof m?.content === "string" && m.content.trim() !== "" && !duskText(m.content) && !m.multimodals?.length;
export const DRIFT_FLAP = 2;   // 옮긴 블록이 사라졌다 돌아오는 일이 이만큼이면 이 채팅에선 새로 옮기지 않는다(깨짐 횟수 상한)

export const createDrift = () => ({ prev: new Map(), moved: new Set(), flap: 0, heads: new Map(), vary: new Set() });
export const driftToJSON = (D) => (D ? { prev: [...D.prev], moved: [...D.moved], flap: D.flap ?? 0, heads: [...(D.heads ?? [])], vary: [...(D.vary ?? [])] } : null);
export const driftFromJSON = (j) => { const D = createDrift(); try { if (Array.isArray(j?.prev)) D.prev = new Map(j.prev.filter((x) => Array.isArray(x) && x.length === 2)); if (Array.isArray(j?.moved)) D.moved = new Set(j.moved.map(String)); D.flap = Number(j?.flap) || 0; if (Array.isArray(j?.heads)) D.heads = new Map(j.heads.filter((x) => Array.isArray(x) && x.length === 2)); if (Array.isArray(j?.vary)) D.vary = new Set(j.vary.map(String)); } catch { /* 처음부터 */ } return D; };

// 반환: 옮긴 사본(옮길 게 없으면 원래 배열). D를 이번 턴 기준으로 갱신한다
// 대화 말인지 첫머리로 본다(표식 없는 옛 메시지가 대화 중간에 섞여도 옮기지 않게): 공백·기호를 뺀 앞 60자
export const chatHead = (t) => String(t ?? "").replace(/[\s\p{P}\p{S}]+/gu, "").slice(0, 60);
export function moveDrift(messages, D, { chatHeads = null } = {}) {
  const list = Array.isArray(messages) ? messages : []; if (!D) return list;
  const isChatText = (t) => { if (!chatHeads?.size) return false; const h = chatHead(t); return h.length >= 8 && [...chatHeads].some((c) => c && (c.startsWith(h) || h.startsWith(c) || h.includes(c.slice(0, 30)))); };
  if (!list.some(chatMsg)) return list;   // 대화 표식(memo)이 없으면 대화 말과 구분이 안 돼 건드리지 않는다
  const [a, b0] = chatRange(list); if (a < 0 || b0 <= a) return list;
  // 마지막 대화 말 뒤~내 말 사이 칸(깊이 0·1)은 이어붙이기 장부(appendledger)가 따로 맡는다 → 그 앞, 대화 사이에 낀 칸만
  let b = b0 - 1; while (b > a && !chatMsg(list[b])) b--;
  const cur = new Map(), idx = [];
  let anchor = "";
  for (let i = a; i < b; i++) { const m = list[i]; if (chatMsg(m)) { anchor = m.memo; continue; } if (!cand(m) || isChatText(m.content)) continue; const k = hash(m.content); if (!cur.has(k)) cur.set(k, anchor); idx.push([i, k]); }
  // 옮겨 둔 블록이 이번엔 없으면(로어북이 꺼짐 등) 앞에서 빠져 한 번 깨진다 → 횟수를 센다
  for (const k of D.moved) if (!cur.has(k) && !list.some((m) => typeof m?.content === "string" && hash(m.content) === k)) { D.moved.delete(k); D.flap = (D.flap ?? 0) + 1; }
  for (const [k, at] of cur) if (!D.moved.has(k) && (D.flap ?? 0) < DRIFT_FLAP && D.prev.has(k) && D.prev.get(k) !== at) D.moved.add(k);
  D.prev = cur;
  // 바뀌는 user·assistant 깊이 블록
  D.heads ??= new Map(); D.vary ??= new Set(); const heads = new Map(), vary = [];
  for (const [i, k] of idx) { const m = list[i]; if (m.role === "system") continue; const h = headKey(m.content); if (D.heads.has(h) && D.heads.get(h) !== k && !D.moved.has(k)) D.vary.add(h); heads.set(h, k); if (D.vary.has(h) && !D.moved.has(k)) vary.push(i); }
  D.heads = heads;
  const go = new Set(idx.filter(([, k]) => D.moved.has(k)).map(([i]) => i)), back = new Set(vary.filter((i) => !go.has(i))); if (!go.size && !back.size) return list;
  const out = [];
  list.forEach((m, i) => { if (i === a) for (const j of [...go].sort((x, y) => x - y)) out.push(list[j]); if (i === b0) for (const j of [...back].sort((x, y) => x - y)) out.push({ role: "user", content: tagged("sys", list[j].content) }); if (!go.has(i) && !back.has(i)) out.push(m); });
  return out;
}
