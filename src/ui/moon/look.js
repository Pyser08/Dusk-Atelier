// '달' 디자인(12-23): 고른 포인트 색 하나로 옛 화면(--rb-*)과 새 화면(--d-*)의 색을 한꺼번에 정한다.
// 이전 화면을 고른 사람(theme.look === "classic")과 고대비를 켠 사람은 예전 색·모양을 그대로 쓴다.
import { moonPalette, MOON_POINT, rgbOf } from "../../engine/moonpal.js";
import { pointOf, POINT_DEFAULT } from "../theme.js";
const HEX = /^#[0-9a-f]{6}$/i;
export const isMoon = (theme) => theme?.look !== "classic" && theme?.contrast !== "high";
// 고른 적이 없으면 파랑. 예전 기본색(산호)은 '고른 것'인지 알 수 없어, 새 화면에서 직접 골랐을 때만(pointSet) 산호로 본다
export function moonPoint(theme) {
  const p = pointOf(theme);
  return theme?.pointSet && HEX.test(theme.point ?? "") ? theme.point : p === POINT_DEFAULT ? MOON_POINT : p;
}
const a = (hex, n) => `rgba(${rgbOf(hex)},${n})`;
// 옛 화면 변수(themeVars 결과 위에 덮어쓴다)
export function moonRb(theme, mode) {
  const dark = mode !== "light", p = moonPalette(moonPoint(theme), dark);
  return {
    "--rb-backdrop": dark ? "rgba(3,5,14,.7)" : "rgba(16,20,40,.44)",
    "--rb-win": p.paper, "--rb-surf": p.paper, "--rb-surf2": p.low, "--rb-hover": p.low, "--rb-line": p.line, "--rb-line2": p.line, "--rb-line3": p.low2,
    "--rb-text": p.ink, "--rb-sub": p.sub, "--rb-mute": p.mute, "--rb-muted": p.mute, "--rb-grip": p.mute, "--rb-panel": p.paper,
    "--rb-track-off": p.off, "--rb-knob-off": "#fff", "--rb-knob-on": "#fff", "--rb-off-text": p.ink, "--rb-toast": dark ? p.low : p.paper,
    "--rb-acc": p.fill, "--rb-accent": p.blue, "--rb-acc-a": p.fill, "--rb-acc-b": p.fill, "--rb-acc-grad": p.fill, "--rb-deco-grad": p.fill, "--rb-on-acc": p.onf,
    "--rb-acc-text": p.blue, "--rb-acc2-text": p.blue, "--rb-acc-soft": a(p.fill, dark ? 0.26 : 0.1), "--rb-acc2-soft": a(p.fill, dark ? 0.26 : 0.1),
    "--rb-sel-bg": a(p.fill, dark ? 0.2 : 0.07), "--rb-sel-ring": a(p.blue, 0.55), "--rb-focus": a(p.blue, 0.7),
    "--rb-ok": p.okc, "--rb-warn": p.warn, "--rb-danger": p.danger, "--rb-ok-soft": a(p.okc, 0.13), "--rb-warn-soft": a(p.warn, 0.12), "--rb-danger-soft": a(p.danger, 0.11),
    "--rb-shadow": "0 30px 80px -24px rgba(5,8,22,.6)", "--rb-shadow-sm": "0 0 0 1px rgba(10,14,30,.05),0 18px 44px -18px rgba(5,8,22,.45)", "--rb-shadow-card": "none", "--rb-pattern": "none", "--rb-win-grad": "none",
    ...moonOwn(p, dark),
  };
}
// 달 디자인만 쓰는 값(옛 화면·새 화면 공통)
function moonOwn(p, dark) {
  return { "--sky0": p.sky0, "--sky1": p.sky1, "--sky2": p.sky2, "--sky3": p.sky3, "--sky4": p.sky4, "--gold": p.gold, "--deep": p.deep, "--paper": p.paper, "--ink": p.ink, "--sub": p.sub, "--low": p.low, "--low2": p.low2, "--line": p.line,
    "--fill": p.fill, "--onf": p.onf, "--blue": p.blue, "--trk": p.trk, "--off": p.off, "--offk": p.offk, "--warn": p.warn, "--danger": p.danger, "--nsub": p.nsub, "--ninfo": p.ninfo,
    "--pop": "cubic-bezier(.3,1.5,.5,1)", "--out": "cubic-bezier(.2,.8,.2,1)", "--lift": dark ? "0 20px 44px -22px rgba(0,0,0,.8)" : `0 20px 40px -22px ${a(p.sky1, 0.5)}` };
}
// 새 화면(ui-kit) 변수
export function moonKit(theme, mode) {
  const dark = mode !== "light", p = moonPalette(moonPoint(theme), dark);
  return {
    "--d-bg": p.paper, "--d-surface": p.paper, "--d-raised": p.low, "--d-solid": dark ? p.low : p.paper, "--d-line": p.line, "--d-hi": "transparent",
    "--d-text": p.ink, "--d-sub": p.sub, "--d-faint": p.mute, "--d-accent": p.blue, "--d-accent-ink": p.onf, "--d-accent-soft": a(p.fill, dark ? 0.26 : 0.1),
    "--d-ok": p.okc, "--d-warn": p.warn, "--d-bad": p.danger, "--d-glow-4": p.mute, ...moonOwn(p, dark),
  };
}
