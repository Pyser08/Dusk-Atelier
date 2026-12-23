/** @jsxRuntime automatic */
import { createRoot } from "react-dom/client";
import { useState } from "react";
import css from "./tokens.gen.js";
import { PortalCtx } from "./portal.js";
import { Toaster } from "./components/Toast.jsx";
import { bindPress } from "./motion.js";

// @property는 Shadow DOM 안에서 무시되므로 문서 쪽에 한 번만 올린다(전역이지만 --tw- 이름이라 리스와 안 겹침).
const PROP_RE = /@property\s+[^{]+\{[^}]*\}/g;
let propsHoisted = false;
function hoistProps() {
  if (propsHoisted) return; propsHoisted = true;
  const s = document.createElement("style"); s.dataset.duskKitProps = "";
  s.textContent = (css.match(PROP_RE) ?? []).join("\n");
  document.head.append(s);
}
const shadowCss = css.replace(PROP_RE, "").replaceAll(":root", ":host");

function Shell({ theme, vars, fill, moon, children }) {
  const [portal, setPortal] = useState(null);
  return (
    <div className={fill ? "dk-root dk-fill absolute inset-0 isolate" : "dk-root relative isolate min-h-full"} data-theme={theme} data-moon={moon ? "" : undefined} style={vars}>
      <div className="dk-top" aria-hidden="true" />
      <PortalCtx.Provider value={portal}>{portal ? children : null}</PortalCtx.Provider>
      <Toaster theme={theme} />
      <div ref={setPortal} className="dk-root contents" data-theme={theme} data-moon={moon ? "" : undefined} style={vars} />
    </div>
  );
}

// host 안에 Shadow DOM을 만들고 React 화면을 띄운다. 돌려준 함수로 정리.
// host가 문서에서 빠지면 저절로 정리한다(옛 화면이 main을 갈아 끼울 때).
// Esc가 새 화면 팝업(선택·창·도움말)을 닫을 때 옛 화면 틀이 Dusk 창까지 닫지 않게 표시해 둔다.
// 레이어가 열리기 전에 등록하므로 같은 capture 단계에서 Radix보다 먼저 본다. 옛 쪽은 e.duskKitEsc를 확인.
const LAYER = "[data-radix-popper-content-wrapper], [role=dialog], [role=listbox], [role=menu]";
let escHooked = false;
function hookEsc() {
  if (escHooked) return; escHooked = true;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if ([...document.querySelectorAll("[data-dusk-kit]")].some((h) => h.shadowRoot?.querySelector(LAYER))) e.duskKitEsc = true;
  }, true);
}

// fill: 화면 틀(host, position:relative)에 딱 맞게 깔고 스크롤은 화면 안에서 한다(새 홈: 꺼내는 판·손잡이가 창 안에 머물게).
//   퍼센트 높이(min-h-full)에 기대지 않아 폰에서도 높이가 늘 잡힌다(12-20 폰 스크롤 안 됨).
// vars: 꾸미기에서 고른 포인트 색(--d-accent·--d-accent-ink·--d-accent-soft). 칸마다 inline으로 줘서 Shadow DOM 안에서만 먹는다.
export function mountKit(host, node, { theme = "dark", vars, fill = false, moon = false } = {}) {
  hoistProps(); hookEsc();
  host.dataset.duskKit = "";
  const sr = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  sr.replaceChildren();
  const style = document.createElement("style"); style.textContent = shadowCss;
  const box = document.createElement("div"); box.style.cssText = "display:contents";
  sr.append(style, box);
  if (!sr.__duskPress) {
    sr.__duskPress = true; bindPress(sr);   // 누르면 통(모든 버튼·탭·스위치)
    // 빛자리(.dk-spot): 마우스 자리를 CSS 값으로만 넘긴다(다시 그리기 없음)
    sr.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const el = e.target.closest?.(".dk-spot"); if (!el) return; const r = el.getBoundingClientRect(); el.style.setProperty("--mx", `${e.clientX - r.left}px`); el.style.setProperty("--my", `${e.clientY - r.top}px`); }, { passive: true });
    // 손가락: 누른 자리에 빛자리(테두리 빛)를 켜고, 떼면 0.35초 뒤 끈다.
    // 12-20 폰 스크롤 21fps: 손가락을 대자마자 켜면 스크롤을 시작할 때마다 카드 한 장을 통째로 다시 칠한다(그리고 곧 끈다).
    //   그래서 0.12초 기다렸다가, 그 사이 손가락이 8px 넘게 움직이거나 스크롤로 바뀌면(pointercancel) 아예 켜지 않는다 — 누르기만 빛난다.
    let lit = null, fade = null, litT = 0, waitT = 0, at = null;
    const off = (el) => el?.removeAttribute("data-lit");
    const drop = () => { clearTimeout(waitT); waitT = 0; at = null; };
    sr.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return; const el = e.target.closest?.(".dk-spot"); if (!el) return;
      clearTimeout(litT); off(fade); off(lit); fade = null; lit = null; drop();
      at = { el, x: e.clientX, y: e.clientY };
      waitT = setTimeout(() => {
        waitT = 0; if (!at) return;
        const r = el.getBoundingClientRect(); el.style.setProperty("--mx", `${at.x - r.left}px`); el.style.setProperty("--my", `${at.y - r.top}px`);
        el.setAttribute("data-lit", ""); lit = el; at = null;
      }, 120);
    }, { passive: true });
    sr.addEventListener("pointermove", (e) => { if (at && e.pointerType !== "mouse" && Math.hypot(e.clientX - at.x, e.clientY - at.y) > 8) drop(); }, { passive: true });
    sr.addEventListener("pointerup", () => { drop(); if (!lit) return; fade = lit; lit = null; litT = setTimeout(() => { off(fade); fade = null; }, 350); }, { passive: true });
    sr.addEventListener("pointercancel", () => { drop(); clearTimeout(litT); off(lit); off(fade); lit = fade = null; }, { passive: true });
  }
  // 신고 #320-9: 문서에서 빠지면 정리하는데, 옛 화면이 만들어 둔 화면을 그대로 다시 붙이면(도구·관계도) 빈 칸만 남았다 → 다시 붙으면 다시 그린다
  let root = null, over = false;
  const draw = () => { root = createRoot(box); root.render(<Shell theme={theme} vars={vars} fill={fill} moon={moon}>{node}</Shell>); live.set(host, sleep); };
  const drop = () => { const r = root; root = null; live.delete(host); if (r) queueMicrotask(() => r.unmount()); };
  const sleep = () => { if (!root) return; drop(); host.setAttribute("data-dusk-asleep", ""); };
  host.__duskWake = () => { if (over || root) return; host.removeAttribute("data-dusk-asleep"); draw(); };
  watch(); draw();
  return () => { if (over) return; over = true; host.removeAttribute("data-dusk-asleep"); delete host.__duskWake; drop(); };
}
// 화면마다 지켜보는 눈을 따로 두지 않고 하나로: 빠진 화면은 재우고, 다시 붙은 화면은 깨운다. 잠든 화면은 붙잡지 않아 버려지면 메모리에서 사라진다
const live = new Map();
let eye = null;
function watch() {
  if (eye) return;
  eye = new MutationObserver((list) => {
    for (const [host, sleep] of [...live]) if (!host.isConnected) sleep();
    for (const m of list) for (const n of m.addedNodes) {
      if (n.nodeType !== 1 || !n.isConnected) continue;
      if (n.hasAttribute("data-dusk-asleep")) n.__duskWake?.();
      for (const el of n.querySelectorAll("[data-dusk-asleep]")) el.__duskWake?.();
    }
  });
  eye.observe(document.body, { childList: true, subtree: true });
}
