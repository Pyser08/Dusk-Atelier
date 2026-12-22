// 2.2.23 성능: 캐릭터(getCharacterFromIndex — 딸린 채팅 전부라 큰 채팅은 수십 MB)·채팅(getChatFromIndex) 읽기를 합친다.
// · 같은 것을 읽는 중이면 그 요청을 같이 기다린다(동시에 들어온 같은 요청은 하나로)
// · 다 읽은 뒤 짧게(기본 3초) 재사용한다 — 화면 하나를 그리며 여러 곳이 같은 걸 읽던 것을 한 번으로. 길게 두면 새 메시지를 놓치므로 짧게.
// · Dusk의 쓰기 계열 호출이 있으면(cacheGen이 바뀌면) 버린다.
// 받은 값은 여럿이 같이 쓰므로 고치면 안 된다(고쳐서 다시 저장하는 곳은 api를 직접 부를 것).
import { cacheGen } from "./dbcache.js";
import { baseApi } from "./addonscope.js";
import { slimBot } from "../engine/slimbot.js";

const TTL = 3000, MAX = 8;
const memo = new Map();   // key → { api, g, done, t, p }
const later = (fn, ms) => { try { const t = setTimeout(fn, ms); t?.unref?.(); } catch { /* 타이머 없음 */ } };
const drop = (key, ent, ms, m = memo) => later(() => { if (m.get(key) === ent) m.delete(key); }, ms + 50);
// fresh: 다 읽은 값은 쓰지 않지만, 지금 읽는 중인 같은 요청이 있으면 그것을 같이 기다린다(11-24: 홈 한 번에 캐릭터 통째 읽기 최대 4회 → 1회)
function read(api, key, fn, ttl = TTL, fresh = false) {
  const base = baseApi(api);   // 신고 #5: 애드온용 api 사본도 원본과 같은 칸을 쓴다
  const g = cacheGen(), hit = memo.get(key);
  if (hit && hit.api === base && hit.g === g && (!hit.done || (!fresh && Date.now() - hit.t < ttl))) return hit.p;
  const ent = { api: base, g, done: false, t: 0, p: null };
  // 12-18 OOM 신고(#243·#260·#263·#265): 다 읽은 값은 TTL이 지나도 Map에 남아(최대 8개) 봇 통째 사본(딸린 채팅 전부, 큰 봇은 수십 MB)을 계속 붙잡았다 → TTL이 지나면 놓는다
  ent.p = Promise.resolve().then(fn).then((v) => { ent.done = true; ent.t = Date.now(); drop(key, ent, ttl); return v; }, (e) => { if (memo.get(key) === ent) memo.delete(key); throw e; });
  memo.delete(key); memo.set(key, ent);
  while (memo.size > MAX) memo.delete(memo.keys().next().value);
  return ent.p;
}
// tag: 열린 채팅 위치 등 — 채팅을 바꾸면(새 채팅을 만들었을 수도 있으니) 다시 읽게 키에 넣는다
// 12-22 신고 #320-19: 지금 채팅(chatPage·tag)만 글까지 두고 다른 채팅은 이름표만 남긴다 — 읽은 뒤 3초씩 봇 통째 사본을 붙잡지 않게. 다른 채팅의 글이 필요하면 readChat
const turnOf = (tag) => (tag !== "" && Number.isInteger(Number(tag)) ? [Number(tag)] : []);
export const readChar = (api, ci, tag = "", { fresh = false } = {}) => read(api, `c:${ci}:${tag}`, () => Promise.resolve(api.getCharacterFromIndex(ci)).then((c) => slimBot(c, turnOf(tag))), TTL, fresh);
export const readChat = (api, ci, ti, { fresh = false } = {}) => read(api, `t:${ci}:${ti}`, () => api.getChatFromIndex(ci, ti), TTL, fresh);
export const dropReads = () => memo.clear();
// 12-15 성능: 한 턴 안의 통째 읽기 합치기. 보낼 때 로어북 로그·로어북 규칙·캐시 배치·이야기 시간 등 10곳 넘게 각자
// getCharacterFromIndex(채팅까지 통째 복사, 신고 기록 평균 0.93초 동안 리스 화면이 멈춤)를 불렀다.
// 읽기 '시작'이 WINDOW 안이고 Dusk 쓰기가 없었으면 그 읽기를 같이 쓴다. 시작 시각 기준이라 오래된 값(새 메시지 전)을 쓸 일이 거의 없다.
// 받은 값은 여럿이 같이 쓰므로 고치면 안 된다 — 고쳐서 저장하는 곳은 api를 직접 부를 것.
const NOW_WINDOW = 1500;
const nowMemo = new Map();   // ci → { api, g, start, p }
export function readCharNow(api, ci) {
  const base = baseApi(api), g = cacheGen(), hit = nowMemo.get(ci), t = Date.now();
  if (hit && hit.api === base && hit.g === g && t - hit.start < NOW_WINDOW) return hit.p;
  const ent = { api: base, g, start: t, p: null };
  ent.p = Promise.resolve().then(() => api.getCharacterFromIndex(ci)).then((v) => { drop(ci, ent, Math.max(0, NOW_WINDOW - (Date.now() - ent.start)), nowMemo); return slimBot(v); }, (e) => { if (nowMemo.get(ci) === ent) nowMemo.delete(ci); throw e; });
  nowMemo.set(ci, ent);
  while (nowMemo.size > 4) nowMemo.delete(nowMemo.keys().next().value);
  return ent.p;
}
export const dropNowReads = () => nowMemo.clear();
// 얇은 봇에서 채팅 하나를 글까지 꺼낸다. 지금 채팅이면 이미 들어 있고, 아니면 그 채팅만 읽는다
export const fullChat = async (api, ch, ci, ti) => { const c = ch?.chats?.[ti]; return c && !c.slim ? c : ((await api.getChatFromIndex?.(ci, ti)) ?? null); };
