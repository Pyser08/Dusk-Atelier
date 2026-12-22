/** @jsxRuntime automatic */
// 꺼내는 판(12-20): side="right"는 오른쪽에서 밀려 나오고, side="bottom"(폰)은 아래에서 올라오는 시트.
// 화면 전체가 아니라 가장 가까운 자리 잡힌 상자(Dusk 화면 틀 .dk-root) 안에만 뜬다(absolute) — 플러그인 창을 뚫고 나가지 않게.
// 그래서 이 판을 쓰는 화면은 틀(host)이 스크롤하지 말고 화면 안에서 스크롤해야 한다(새 홈처럼).
// Esc·바깥 누르면 닫기는 Radix Dialog(modal 아님 — modal은 문서 전체 스크롤을 잠그는데 Shadow DOM 안 스크롤까지 막아
// 폰에서 화면이 안 밀렸다, 12-20). 어두운 바탕은 직접 깔고, 누르면 닫는다. 폰 시트는 위 손잡이를 끌어 내려 닫을 수 있다.
// PullTab: 폰은 화면 아래 끝에서 조금 띄운 손잡이, PC는 오른쪽 가장자리 손잡이(둘 다 Dusk 화면 틀 안 absolute) — 누르거나 위로 끌면 판을 연다(맨 아래 끝 밀기는 안드로이드 홈 제스처와 부딪혀서 피함).
import { useRef } from "react";
import { createPortal } from "react-dom";
import { Dialog as D } from "radix-ui";
import { ChevronLeft, ChevronUp, X } from "lucide-react";
import { cn } from "../cn.js";
import { usePortal } from "../portal.js";

export function Drawer({ open, onOpenChange, title, desc, children, className, side = "right" }) {
  const bottom = side === "bottom";
  const container = usePortal();
  const panel = useRef(null);
  const g = useRef(null);
  // 폰 시트: 손잡이를 끌어 내리면 따라오고, 4분의 1 넘게 내리거나 빠르게 튕기면 닫힌다
  const down = (e) => {
    const el = panel.current; if (!el || !bottom) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 지원 안 함 */ }
    g.current = { y: e.clientY, t: performance.now(), dy: 0 };
    el.style.transition = "none";
  };
  const move = (e) => {
    const s = g.current, el = panel.current; if (!s || !el) return;
    s.dy = Math.max(0, e.clientY - s.y);
    el.style.transform = `translateY(${s.dy}px)`;
  };
  const up = () => {
    const s = g.current, el = panel.current; g.current = null; if (!s || !el) return;
    const fast = s.dy / Math.max(1, performance.now() - s.t) > 0.6;
    if (s.dy > el.offsetHeight / 4 || (fast && s.dy > 40)) { el.style.transition = ""; onOpenChange(false); return; }
    el.style.transition = "transform 360ms var(--ease-pop)";
    el.style.transform = "";
  };
  return (
    <D.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <D.Portal container={container}>
        {open ? <div aria-hidden="true" onClick={() => onOpenChange(false)} className="absolute inset-0 z-40 bg-black/50 animate-[dk-fade-in_200ms_var(--ease-out)]" /> : null}
        <D.Content ref={panel} data-side={side} onInteractOutside={(e) => e.preventDefault()} className={cn("dk-drawer absolute z-50 flex flex-col bg-solid shadow-pop outline-none",
          bottom ? "inset-x-0 bottom-0 max-h-[88%] rounded-t-2xl border-t border-line" : "top-0 right-0 bottom-0 w-[min(440px,92%)] rounded-l-2xl border-l border-line", className)}>
          <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            className={cn("flex justify-center pt-2.5 pb-1 [touch-action:none]", !bottom && "hidden")} aria-hidden="true">
            <span className="h-1.5 w-11 rounded-full bg-line" />
          </div>
          <div className={cn("flex items-start gap-3 px-5 pb-3", bottom ? "pt-3" : "pt-5")}>
            <div className="min-w-0 flex-1">
              <D.Title className="text-lg font-semibold">{title}</D.Title>
              {desc ? <D.Description className="mt-0.5 text-sm text-sub">{desc}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
            </div>
            <D.Close className="grid size-9 place-items-center rounded-md text-sub hover:bg-raised hover:text-text" aria-label="닫기"><X className="size-4" /></D.Close>
          </div>
          <div className="@container min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

// side="bottom"(폰): 아래 가운데, 누르거나 위로 끌면. side="right"(PC): 오른쪽 가장자리 가운데, 누르거나 왼쪽으로 끌면(올리면 살짝 나온다)
// short: 보이는 글(없으면 PC는 화살표만 — 12-20 글자 줄이기). label은 읽어 주기·말풍선용 전체 이름
export function PullTab({ label, short, onOpen, className, side = "bottom", id }) {
  const container = usePortal();
  const s = useRef(null);
  const right = side === "right";
  const down = (e) => { s.current = { x: e.clientX, y: e.clientY, done: false }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 지원 안 함 */ } };
  const move = (e) => { const g = s.current; if (!g || g.done) return; if ((right ? g.x - e.clientX : g.y - e.clientY) > 24) { g.done = true; onOpen(); } };
  const up = () => { s.current = null; };
  if (!container) return null;
  return createPortal(right ? (
    <button type="button" id={id} aria-haspopup="dialog" aria-label={label} title={label} onClick={onOpen} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      className={cn("group absolute top-1/2 right-0 z-30 flex -translate-y-1/2 translate-x-1.5 items-center gap-1.5 rounded-l-2xl border border-r-0 border-line bg-solid py-3 pr-2.5 pl-1.5 shadow-pop transition-transform duration-300 [transition-timing-function:var(--ease-pop)] hover:translate-x-0 active:scale-95 [touch-action:none] animate-[dk-pop-in_360ms_var(--ease-pop)_backwards]", className)}>
      <span aria-hidden="true" className="h-9 w-1 rounded-full bg-line transition-colors group-hover:bg-accent" />
      <span className="flex flex-col items-center gap-1.5 text-xs font-semibold text-text"><ChevronLeft className="size-4 text-accent transition-transform duration-300 [transition-timing-function:var(--ease-pop)] group-hover:-translate-x-0.5" />
        {short ? <span className="max-h-48 overflow-hidden [writing-mode:vertical-rl]">{short}</span> : null}</span>
    </button>
  ) : (
    <button type="button" id={id} aria-haspopup="dialog" aria-label={short && short !== label ? label : undefined} onClick={onOpen} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      className={cn("dk-press group absolute bottom-4 left-1/2 z-30 flex max-w-[calc(100%-32px)] -translate-x-1/2 flex-col items-center gap-1 rounded-2xl border border-line bg-solid px-4 pt-1.5 pb-2 shadow-pop [touch-action:none] animate-[dk-pop-in_360ms_var(--ease-pop)_backwards]", className)}>
      <span aria-hidden="true" className="h-1 w-9 rounded-full bg-line transition-colors group-active:bg-accent" />
      <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-text"><ChevronUp className="size-4 shrink-0 text-accent transition-transform duration-300 [transition-timing-function:var(--ease-pop)] group-active:-translate-y-0.5" /><span className="truncate">{short || label}</span></span>
    </button>
  ), container);
}
