// 움직임 한곳(Dusk Studio src/ui/motion.js와 같은 느낌·같은 값 — 사용자가 고른 '통통 튀는 찰진 움직임', 12-15).
// 부품·화면은 여기 값과 함수만 쓴다. 운영체제 '동작 줄이기'가 켜져 있으면 튀는 것은 모두 멈추고 흐려지기만 한다.
// transform 대신 scale·translate 속성으로 움직여 자리 잡는 transform(Radix·sonner)과 부딪히지 않는다.
export const POP = "cubic-bezier(.2,1.45,.4,1)", EASE = "cubic-bezier(.2,.85,.25,1)";
export const spring = { type: "spring", duration: 0.42, bounce: 0.38 };   // Motion용(탭 바탕·목록 자리 옮김)
export const DUR = { press: 300, popover: 240, dialog: 320, sheet: 400, toast: 360 };
export const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const play = (el, kf, o = {}) => (!el?.isConnected || calm() || !el.animate ? null : el.animate(kf, { duration: 280, easing: POP, fill: "backwards", ...o }));
export const IN = [{ opacity: 0, scale: 0.86, translate: "0 14px" }, { opacity: 1, scale: 1, translate: "0 0" }];
// 여럿이 차례로 쫙(화면이 새로 열렸을 때·목록이 바뀌었을 때)
export const stagger = (els, { step = 26, max = 32, kf = IN, duration = 340, delay = 0 } = {}) => [...els].slice(0, max).forEach((e, i) => play(e, kf, { delay: delay + i * step, duration }));

// 누르면 통: 누른 뒤에 살짝 줄었다가 부풀었다 돌아온다(큰 것일수록 덜). mountKit이 shadow root에 한 번 건다.
const HIT = "button,[role=button],[role=tab],[role=switch],[role=option],summary,a[href]";
export function bindPress(root) {
  root.addEventListener("click", (e) => {
    const el = e.target.closest?.(HIT);
    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true" || e.target.closest("input,textarea,select")) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const k = Math.min(0.1, 9 / Math.max(r.width, r.height));
    play(el, [{ scale: 1 }, { scale: 1 - k, offset: 0.3, easing: "ease-out" }, { scale: 1 + k * 0.55, offset: 0.62 }, { scale: 1 }], { duration: DUR.press, easing: EASE, fill: "none" });
  }, true);
}
