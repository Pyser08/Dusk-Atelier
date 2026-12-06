// 신고 #22: 장기기억이 '나'로 묶는 이름 — 지금 고른 페르소나·username만(모든 페르소나 X). engine/pastpersona.js liveUserNames 참고.
// 12-06 신고 #105: 지금 채팅에 묶인 페르소나가 있으면 그 이름(다른 채팅에서 고른 페르소나 이름을 이 채팅 인물에게 붙이던 문제)
import { dbRead } from "./dbcache.js";
import { liveUserNames } from "../engine/pastpersona.js";
async function currentChat(api) {
  try { const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex(); return Number.isInteger(ci) && Number.isInteger(ti) && ci >= 0 && ti >= 0 ? await api.getChatFromIndex(ci, ti) : null; } catch { return null; }
}
export async function loadLiveUserNames(api) {
  try { return liveUserNames(await dbRead(api, ["username", "personas", "selectedPersona"]), await currentChat(api)); } catch { return []; }
}
