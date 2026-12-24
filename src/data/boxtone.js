// 채팅에 붙는 상자들이 Dusk에서 고른 포인트 색을 따라가게 한다(12-23). 시작할 때 저장된 꾸미기에서 한 번 읽고, 꾸미기를 바꾸면 app.js가 바로 다시 적는다.
import { setBoxTone } from "../engine/boxskin.js";
import { moonPoint } from "../ui/moon/look.js";
export function toneFrom(ui) { setBoxTone(moonPoint(ui?.theme)); }
export async function loadBoxTone(api) {
  try { const raw = await api?.pluginStorage?.getItem?.("rbm:ui:v1"); toneFrom(typeof raw === "string" ? JSON.parse(raw) : raw ?? {}); } catch { /* 못 읽으면 기본색 */ }
}
