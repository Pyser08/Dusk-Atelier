/** @jsxRuntime automatic */
// 커버 플로우: 가운데 카드는 정면, 양옆은 비스듬히 기울어 뒤로 물러난다. 아래에 옅은 반사.
// 밀거나(손가락·휠·마우스로 끌기) 화살표 키로 넘기고, 옆 카드를 누르면 가운데로 오고, 가운데 카드를 누르면 연다.
// 기울기는 스크롤 위치에서 바로 계산해 CSS 값으로만 넣는다(React 다시 그리기 없음). 움직임 줄이기면 기울지 않고 평평하게.
import { useEffect, useRef, useState } from "react";
import { cn } from "../cn.js";
import { calm } from "../motion.js";

// 자리(12-19): 폰처럼 좁으면 카드를 작게(160px) 해서 양옆 카드가 보이게, 넓어서 카드가 다 들어가면(PC)
// 가운데 카드부터 보여 줘 다섯 장이 좌우 대칭으로 펼쳐진다. 넓이는 카드 묶음 자체 너비로 판단(@container).
// lite(12-20 폰): 아래 "폰 2D" 참고(3D 없음).
// 움직임 줄이기(OS 설정)면 기울지 않고 평평하게.
// (지난 시도: 2차 스크롤 연동 view 타임라인, 3차 2.5D 키프레임 — 둘 다 위아래 스크롤에서 무거워 걷어 냄)
// 폰 2D(12-20 4차, 실기기: 3D 끄기 단추를 누르면 위아래 스크롤이 나아짐 — 3D·2.5D 둘 다 같음): 기울기 장치 자체가 문제였다.
//   스크롤 연동 애니메이션(view 타임라인)은 카드마다 늘 따로 겹(layer)을 만들고, 위아래로 스크롤할 때도 다시 살핀다.
//   이제 폰은 애니메이션 없이 2D 모양(밀어 넣기·줄이기·살짝 비스듬히)을 인라인으로 한 번 써 둔다 → 가만히 있거나 위아래로 스크롤할 땐 평평한 카드와 같다.
//   옆으로 미는 동안만 카드를 겹으로 올리고(data-moving → will-change) 매 프레임 고쳐 쓰며, 멈추면 겹을 내린다.
export function CoverFlow({ items, label = "바로가기", start = 0, className, lite = false, ...p }) {
  const track = useRef(null);
  const [cur, setCur] = useState(start);
  const curRef = useRef(start);
  const go = (i, smooth = true) => {
    const t = track.current, el = t?.children[i]; if (!el) return;
    t.scrollTo({ left: el.offsetLeft - (t.clientWidth - el.offsetWidth) / 2, behavior: smooth && !calm() ? "smooth" : "auto" });
  };
  useEffect(() => {
    const t = track.current; if (!t) return;
    let raf = 0, settle = 0, rest = 0;
    // 신고 #323-10: 카드를 넘기는 동안에도 홈의 테두리 빛·맥박을 멈춘다(tokens.css [data-cf-moving]). 위아래 스크롤 표시(data-scrolling)와는 따로 둔다
    const home = t.closest(".dk-root"), still = () => { clearTimeout(rest); rest = 0; if (home) delete home.dataset.cfMoving; };
    const moving = () => { if (home && !("cfMoving" in home.dataset)) home.dataset.cfMoving = ""; clearTimeout(rest); rest = setTimeout(still, 180); };
    const paint = (write) => {
      raf = 0;
      const mid = t.scrollLeft + t.clientWidth / 2, flat = calm();
      let best = 0, bestD = Infinity;
      // 먼저 자리를 모두 읽고 나서 한꺼번에 쓴다(읽기·쓰기를 섞으면 카드마다 레이아웃을 다시 계산해 폰에서 버벅인다)
      const kids = [...t.children], ds = kids.map((el) => (el.offsetLeft + el.offsetWidth / 2 - mid) / el.offsetWidth);   // 카드 몇 장만큼 떨어졌나
      kids.forEach((el, i) => {
        const d = ds[i], a = Math.max(-1, Math.min(1, d));
        if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
        if (!write) return;
        if (lite) {   // 2D만: 가운데 쪽으로 밀어 넣고·줄이고·살짝 비스듬히
          el.style.transform = flat ? "" : `translateX(${-a * 16}%) scale(${1 - Math.abs(a) * 0.16}) skewY(${a * 4}deg)`;
          el.style.setProperty("--dim", `${Math.abs(a) * 0.22}`);
          el.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
          return;
        }
        el.style.setProperty("--ry", flat ? "0deg" : `${-a * 48}deg`);
        el.style.setProperty("--tz", flat ? "0px" : `${-Math.abs(a) * 120}px`);
        el.style.setProperty("--sc", flat ? "1" : `${1 - Math.min(Math.abs(d), 2) * 0.06}`);
        el.style.setProperty("--dim", `${Math.min(Math.abs(d), 2) * 0.22}`);
        el.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
      });
      if (best !== curRef.current) { curRef.current = best; setCur(best); }
    };
    const done = () => { clearTimeout(settle); settle = 0; cancelAnimationFrame(raf); raf = 0; paint(true); delete t.dataset.moving; still(); };
    // lite: 미는 동안은 읽기만, 멈추면(scrollend, 없으면 마지막 움직임 120ms 뒤) 한 번 쓰기
    const on = () => {
      moving();
      if (lite && !t.dataset.moving) t.dataset.moving = "";   // 미는 동안만 카드를 겹으로
      if (!raf) raf = requestAnimationFrame(() => paint(true));
      if (lite) { clearTimeout(settle); settle = setTimeout(done, 140); }
    };
    const fits = t.clientWidth >= items.length * (t.children[0]?.offsetWidth ?? 192) * 0.85;   // 다 들어가면 가운데부터
    const first = fits ? Math.floor((items.length - 1) / 2) : Math.min(start, items.length - 1);
    curRef.current = first; setCur(first);
    go(first, false); paint(true);
    t.addEventListener("scroll", on, { passive: true });
    if (lite) t.addEventListener("scrollend", done);
    // 12-23 신고 #326: PC는 마우스로 끌어도 안 넘어가고, 가운데 카드를 살짝 끌었다 놓으면 열려 버렸다 → 마우스만 여기서 끈다(손가락·펜은 브라우저 스크롤 그대로).
    // 손을 그대로 따라오고, 놓으면 던진 빠르기까지 보고 가까운 카드로 간다. 가는 중에 다시 잡으면 그 자리에서 이어진다.
    let drag = null, snapT = 0;
    const snapBack = () => { clearTimeout(snapT); t.style.scrollSnapType = ""; t.removeEventListener("scrollend", snapBack); };
    const down = (e) => { if (e.pointerType !== "mouse" || e.button !== 0) return; drag = { id: e.pointerId, x0: e.clientX, x: e.clientX, left: t.scrollLeft, from: curRef.current, moved: false, v: 0, lx: e.clientX, lt: e.timeStamp }; };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 6) return;   // 이만큼은 누르기
        drag.moved = true; clearTimeout(snapT); t.removeEventListener("scrollend", snapBack);
        t.style.scrollSnapType = "none"; t.dataset.grab = ""; drag.left = t.scrollLeft; drag.x = e.clientX; try { t.setPointerCapture(drag.id); } catch { /* 창 밖에서만 놓침 */ }
        return;
      }
      const dt = e.timeStamp - drag.lt; if (dt > 0) { drag.v = drag.v * 0.6 + ((e.clientX - drag.lx) / dt) * 0.4; drag.lx = e.clientX; drag.lt = e.timeStamp; }
      t.scrollLeft = drag.left - dx;
    };
    const up = (e) => {
      const g = drag; if (!g || e.pointerId !== g.id) return; drag = null; if (!g.moved) return;
      delete t.dataset.grab;
      const eat = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; t.addEventListener("click", eat, { capture: true, once: true }); setTimeout(() => t.removeEventListener("click", eat, true), 60);   // 끈 직후의 클릭이 카드를 열지 않게
      const dx = e.clientX - g.x0, v = e.timeStamp - g.lt > 80 ? 0 : g.v, mid = t.scrollLeft - v * 160 + t.clientWidth / 2;
      let to = 0, best = Infinity; [...t.children].forEach((el, i) => { const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid); if (d < best) { best = d; to = i; } });
      if (to === g.from && Math.abs(dx) >= 40 && e.type === "pointerup") to = Math.max(0, Math.min(items.length - 1, g.from - Math.sign(dx)));
      go(to); t.addEventListener("scrollend", snapBack); snapT = setTimeout(snapBack, 700);   // 자리 맞춤을 바로 켜면 툭 튄다
    };
    const noDrag = (e) => e.preventDefault();
    t.addEventListener("pointerdown", down); t.addEventListener("pointermove", move); t.addEventListener("pointerup", up); t.addEventListener("pointercancel", up); t.addEventListener("dragstart", noDrag);
    const ro = new ResizeObserver(() => { go(curRef.current, false); done(); }); ro.observe(t);
    return () => { clearTimeout(snapT); t.removeEventListener("scrollend", snapBack); t.removeEventListener("pointerdown", down); t.removeEventListener("pointermove", move); t.removeEventListener("pointerup", up); t.removeEventListener("pointercancel", up); t.removeEventListener("dragstart", noDrag); t.removeEventListener("scroll", on); t.removeEventListener("scrollend", done); ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(settle); still(); };
  }, [items.length, lite]);   // eslint-disable-line
  const key = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(Math.min(items.length - 1, curRef.current + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(Math.max(0, curRef.current - 1)); }
  };
  return (
    <section {...p} aria-label={label} aria-roledescription="커버 플로우" onKeyDown={key} className={cn("@container relative", !lite && "[perspective:1100px]", className)}>
      <div ref={track} className={cn("flex [@media(hover:hover)]:cursor-grab data-[grab]:cursor-grabbing data-[grab]:[&_*]:cursor-grabbing snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-[calc(50%-80px)] @md:px-[calc(50%-96px)] pt-3 pb-12 @md:pt-4 @md:pb-16 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", !lite && "[perspective:900px] [transform-style:preserve-3d]")}>
        {items.map((it, i) => (
          <button key={it.id ?? i} type="button" id={it.id} aria-current={i === cur ? "true" : undefined}
            onClick={() => (i === cur ? it.onClick?.() : go(i))}
            className={cn("dk-cover group relative -mx-3 w-40 @md:-mx-4 @md:w-48 shrink-0 snap-center first:ml-0 last:mr-0 outline-none", lite ? "dk-cf-2d" : "[transform:translateZ(var(--tz,0))_rotateY(var(--ry,0))_scale(var(--sc,1))]",
)}>
            <span className={cn("relative flex aspect-[4/5] flex-col justify-between rounded-xl border border-line bg-surface p-4 text-left", lite ? "dk-cover-lite" : "dk-spot shadow-pop overflow-hidden transition-colors",
              i === cur && "border-faint/40 group-focus-visible:ring-2 group-focus-visible:ring-accent")}>
              {it.art ?? null}
              <span className={cn("dk-cf-ico grid size-10 place-items-center rounded-lg bg-raised ring-1 ring-inset ring-line transition-colors duration-300 @md:size-12 [&_svg]:size-5 @md:[&_svg]:size-6", i === cur ? "text-accent" : "text-sub")}>{it.icon}</span>
              <span className="flex flex-col gap-1"><b className="text-base font-bold leading-tight">{it.title}</b><span className="line-clamp-3 text-xs text-sub">{it.desc}</span></span>
              <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 rounded-[inherit] bg-bg opacity-[var(--dim,0)]", lite && "dk-cf-dim")} />
            </span>
          </button>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-2 @md:bottom-3 flex justify-center gap-1.5" aria-hidden="true">
        {items.map((_, i) => <span key={i} className={cn("h-1.5 rounded-full transition-all duration-300 [transition-timing-function:var(--ease-pop)]", i === cur ? "w-5 bg-accent" : "w-1.5 bg-line")} />)}
      </div>
    </section>
  );
}
