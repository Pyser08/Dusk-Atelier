// 이번 판의 결 저장: 새 채팅에서 한 번 뽑아 folder.grain에. 봇마다 최근 조합을 기억해(pluginStorage) 연달아 같은 판이 나오지 않게 한다.
import { makeGrain, GRAIN_NEW, GRAIN_RECENT } from "../engine/grain.js";
export const GRAIN_KEY = "dusk-grain-recent", BOT_MAX = 60;
async function readRecent(api) { try { const v = await api.pluginStorage.getItem(GRAIN_KEY), o = typeof v === "string" ? JSON.parse(v) : v; return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch { return {}; } }
// salt: 다시 뽑기용(같은 채팅에서 다른 결과)
export async function drawGrain(api, { chaId, chatId, name, level = "normal", at = 0, salt = "" }) {
  const all = await readRecent(api), recent = Array.isArray(all[chaId]) ? all[chaId] : [];
  const { grain, mark } = makeGrain(`${chaId}|${chatId}|${salt}`, name, recent, { level, at });
  delete all[chaId]; all[chaId] = [...recent, mark].slice(-GRAIN_RECENT);   // 최근에 쓴 봇이 뒤로 → 오래된 봇부터 정리
  for (const k of Object.keys(all).slice(0, Math.max(0, Object.keys(all).length - BOT_MAX))) delete all[k];
  try { await api.pluginStorage.setItem(GRAIN_KEY, JSON.stringify(all)); } catch { /* 저장 못 해도 이번 판은 그대로 */ }
  return grain;
}
// 새 채팅(내 말 3번까지)이고 아직 없으면 뽑아 저장한다. 하던 채팅엔 자동으로 넣지 않는다(중간에 사람이 바뀌어 보인다)
export async function ensureGrain(api, store, folder, { chaId, chatId, name, level, userTurns, at = 0 }) {
  if (!folder || folder.grain || level === "off" || userTurns > GRAIN_NEW) return folder?.grain ?? null;
  const grain = await drawGrain(api, { chaId, chatId, name, level, at });
  let kept = grain; await store.updateFolder(chaId, chatId, (f) => { f.grain ??= grain; kept = f.grain; });
  folder.grain = kept; return kept;
}
