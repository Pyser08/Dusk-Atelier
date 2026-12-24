// 12-20 사용자: '업데이트' 같은 단추는 누르면 원으로 바뀌어 뱅글뱅글 돌다가, 끝나면 원래 모양으로 돌아온다.
// 옛 화면(kit.js btn)·새 화면(ui-kit Button) 공용. 단추 자리(너비)는 그대로 두고 보이는 모양만 clip-path로 가운데 원까지 오므린다(레이아웃 안 바뀜).
// 글은 흐려지고 가운데에 고리가 돈다(rotate). 끝나면 펴지면서 잘 됐으면 살짝 통, 실패면 살짝 흔들림.
// 0.12초 안에 끝나는 일(화면 이동 등)은 모양을 바꾸지 않는다(깜빡임 방지).
const DELAY = 120, OUT = 380;
export function morphStart(el) {
  if (!el || el.dataset.morph === "on") return;
  clearTimeout(el.__moT);
  const cs = getComputedStyle(el);
  el.style.setProperty("--bh", `${el.offsetHeight}px`);
  el.style.setProperty("--mr", cs.borderTopLeftRadius || "999px");
  if (!el.querySelector(":scope > .mo-ring")) { const r = document.createElement("i"); r.className = "mo-ring"; r.setAttribute("aria-hidden", "true"); el.append(r); }
  el.dataset.morph = "prep";
  void el.offsetWidth;   // 펼친 모양을 먼저 그려야 원으로 오므라드는 전환이 보인다
  el.dataset.morph = "on";
  el.setAttribute("aria-busy", "true");
}
export function morphEnd(el, ok = true) {
  if (!el || el.dataset.morph !== "on") return;
  el.removeAttribute("aria-busy");
  el.dataset.morph = ok ? "ok" : "bad";
  clearTimeout(el.__moT);
  el.__moT = setTimeout(() => { delete el.dataset.morph; el.querySelector(":scope > .mo-ring")?.remove(); }, OUT);
}
// 신고 #320-4: 빠르게 두 번 누르면(돌기 전 0.12초 사이, 또는 창이 뜨는 중) 같은 일이 두 번 돌았다 → 누른 그 자리에서 바로 잠근다.
//   약속이 끝나거나 ms가 지나면 푼다(시작·중지를 겸하는 단추가 영영 안 눌리는 일이 없게. 길게 도는 동안은 아래 도는 모양이 눌림을 막는다).
const HELD = new WeakMap();
export const isHeld = (el) => (HELD.get(el) ?? 0) > Date.now();
export function hold(el, r, ms = 700) {
  if (!el || !r || typeof r.then !== "function") return r;
  const until = Date.now() + ms; HELD.set(el, until);
  const off = () => { if (HELD.get(el) === until) HELD.delete(el); };
  r.then(off, off); return r;
}
// 넓은 칸(도구 칸·목록 줄)용: 원으로 오므리지 않고 살짝 흐려져 일하는 중임을 알린다. 여는 데 오래 걸려도 8초까지 한 번만
export function pressRow(e, run) {
  const el = e?.currentTarget; if (el && isHeld(el)) return;
  const r = run?.(e); if (!el || !r || typeof r.then !== "function") return r;
  hold(el, r, 8000);
  const t = setTimeout(() => el.setAttribute("data-wait", ""), DELAY), off = () => { clearTimeout(t); el.removeAttribute("data-wait"); };
  setTimeout(off, 8000); r.then(off, off); return r;
}
// promise가 끝날 때까지 돌린다(DELAY보다 빨리 끝나면 아무 모양도 안 바꿈)
export function morphWhile(el, promise) {
  if (!el || !promise || typeof promise.then !== "function") return promise;
  let started = false;
  // 누른 뒤 확인 창·파일 고르기 같은 걸 띄우고 기다리는 단추는 돌리지 않는다(사람을 기다리는 중이지 일하는 중이 아니라서)
  const waitingOnPerson = () => globalThis.__duskPicking > 0 || [...document.querySelectorAll(".rb-modal, .rb-bsheet-back, .rb-pop, .rb-cpanel:not([hidden])")].some((m) => !m.contains(el) && !m.contains(el.getRootNode?.()?.host ?? null)) || [...document.querySelectorAll("[data-dusk-kit]")].some((h) => h.shadowRoot?.querySelector('[role="dialog"], [role="alertdialog"]'));
  const t = setTimeout(() => { if (el.isConnected && !waitingOnPerson()) { started = true; morphStart(el); } }, DELAY);
  const done = (ok) => { clearTimeout(t); if (started) morphEnd(el, ok); };
  promise.then(() => done(true), () => done(false));
  return promise;
}
// 같은 모양 규칙(그림자 안 ui-kit은 tokens.css, 옛 화면은 이 글을 .rb-win 아래로 붙인다)
export const MORPH_CSS = (scope = "") => `
${scope}[data-morph]{position:relative;transition:clip-path .36s cubic-bezier(.2,.9,.25,1),scale .3s cubic-bezier(.2,1.4,.4,1),translate .3s ease;clip-path:inset(0 0 round var(--mr,999px))}
${scope}[data-morph=on]{clip-path:inset(0 max(0px,calc(50% - var(--bh,36px) / 2)) round 999px);pointer-events:none}
${scope}[data-morph]>*:not(.mo-ring){transition:opacity .18s ease}
${scope}[data-morph=on]>*:not(.mo-ring){opacity:0}
${scope}[data-morph] .mo-ring{position:absolute;left:50%;top:50%;width:calc(var(--bh,36px) * .46);height:calc(var(--bh,36px) * .46);margin:calc(var(--bh,36px) * -.23) 0 0 calc(var(--bh,36px) * -.23);border-radius:50%;border:2px solid currentColor;border-right-color:transparent;opacity:0;transition:opacity .18s ease;pointer-events:none}
${scope}[data-morph=on] .mo-ring{opacity:1;animation:mo-spin .7s linear infinite}
${scope}[data-morph=ok]{animation:mo-pop .38s cubic-bezier(.2,1.4,.4,1)}
${scope}[data-morph=bad]{animation:mo-shake .38s ease}
${scope}[data-wait]{opacity:.62;transition:opacity .2s ease;animation:mo-wait 1.1s ease-in-out infinite}
@keyframes mo-wait{50%{opacity:.4}}
@keyframes mo-spin{to{rotate:360deg}}
@keyframes mo-pop{40%{scale:1.06}}
@keyframes mo-shake{20%,60%{translate:-3px 0}40%,80%{translate:3px 0}}
@media (prefers-reduced-motion:reduce){${scope}[data-morph]{transition:none}${scope}[data-morph=on] .mo-ring{animation-duration:2s}${scope}[data-morph=ok],${scope}[data-morph=bad],${scope}[data-wait]{animation:none}}
`;
