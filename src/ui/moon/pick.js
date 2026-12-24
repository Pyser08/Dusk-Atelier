// '새 화면 / 이전 화면' 고르기와 미리보기 색(12-23). 꾸미기와 시작 안내가 같이 쓴다. 저장 칸은 theme.look("classic"이면 이전 화면)
import { h } from "../dom.js";
import { optionCards } from "../kit.js";
import { effectiveTheme, themeVars } from "../theme.js";
import { isMoon, moonPoint, moonRb } from "./look.js";
import { moonOf } from "./nav.js";

const pic = (moon) => h("div", { class: `rb-lookpic ${moon ? "n" : "o"}`, "aria-hidden": "true" }, moon ? [h("img", { src: moonOf(0.75), alt: "" }), h("i", { class: "p" })] : [h("i", { class: "s" }), h("i", { class: "c" }), h("i", { class: "c" }), h("i", { class: "c" })]);
export const lookCards = (get, onPick) => optionCards([
  { value: "moon", label: "새 화면 (추천)", text: "밤하늘과 달. 큰 글씨로 간단하게 보여요.", pic: pic(true) },
  { value: "classic", label: "이전 화면", text: "지금까지 쓰던 모양 그대로예요.", pic: pic(false) },
], get()?.look === "classic" ? "classic" : "moon", onPick, "화면 모양");
// 고른 색 표시: 새 화면에서 색을 고른 적이 없으면 파랑이 눌린 것으로 보인다
export const shownTheme = (theme) => (isMoon(theme) ? { ...theme, point: moonPoint(theme).toLowerCase() } : theme);
// 새 화면에서 직접 고른 색만 '고른 색'으로 친다(예전 기본색 산호와 구분)
export const pickPatch = (patch) => (patch && "point" in patch && !("pointSet" in patch) ? { ...patch, pointSet: true } : patch);
export function previewVars(theme, mode) {
  const r = themeVars(effectiveTheme(theme, mode), mode);
  return { scheme: r.scheme, vars: isMoon(theme) ? { ...r.vars, ...moonRb(theme, mode) } : r.vars };
}
