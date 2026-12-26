// 12-18 사용자 결정: '설정값만 초기화' — 스위치·숫자 같은 설정만 기본값으로 돌린다.
// 남기는 것: 기억·위키·인물 데이터, API 키·모델 연결(dusk.models·dusk.prov·risupot.settings), 성인 프로필, 애드온 설치, 프리셋, 페르소나 연결, 모듈 폴더(메타), 각종 기록(log)
import { DEFAULT_SETTINGS } from "./memorystore.js";

export const RESET_KEYS = Object.freeze([
  "rbm:ui:v1",
  "dusk.ui.cacheAlert", "dusk.ui.cacheAhead", "dusk.ui.cacheBox", "dusk.ui.cacheFx", "dusk.ui.cacheFxTwist", "dusk.ui.cachePopup.v1", "dusk.ui.callShow", "dusk.ui.chatQuick",
  "dusk.ui.diceShow", "dusk.ui.fabLook", "dusk.ui.fabPersona", "dusk.ui.fabPos", "dusk.ui.fairDice", "dusk.ui.fairDiceCount", "dusk.ui.fairDiceCuts",
  "dusk.ui.fairDiceLevel", "dusk.ui.fairDiceMode", "dusk.ui.fairPlay", "dusk.ui.imgFix", "dusk.ui.imgFixHint", "dusk.ui.imgFixUnknown",
  "dusk.ui.memoryButton", "dusk.ui.menuOrder.v1", "dusk.ui.outLen", "dusk.ui.storyTime",
  "dusk-cache-fit", "dusk.mem.quietByCache", "dusk.gauge.mult", "dusk-lore-settings", "dusk-lore-lua-off",
  "dusk.widgethome.on", "dusk.widgethome.onload", "dusk.protlink.on",
]);

const drop = (api, k) => (typeof api?.pluginStorage?.removeItem === "function" ? api.pluginStorage.removeItem(k) : api.pluginStorage.setItem(k, ""));

/** 설정값만 기본으로. memory가 있으면 장기기억 설정(index.settings)도 기본값으로 — 봇별 켜짐·제외 이름·기억 데이터는 그대로 */
export async function resetSettingsOnly(api, memory = null) {
  let n = 0;
  for (const k of RESET_KEYS) { try { await drop(api, k); n++; } catch { /* 하나 실패해도 나머지는 */ } }
  let mem = false;
  if (memory?.store?.updateIndex) { await memory.store.updateIndex((i) => { i.settings = structuredClone(DEFAULT_SETTINGS); }); mem = true; }
  return { keys: n, memory: mem };
}
