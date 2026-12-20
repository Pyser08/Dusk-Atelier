/** @jsxRuntime automatic */
// 커버 플로우: 가운데 카드는 정면, 양옆은 비스듬히 기울어 뒤로 물러난다. 아래에 옅은 반사.
// 밀거나(손가락·휠) 화살표 키로 넘기고, 옆 카드를 누르면 가운데로 오고, 가운데 카드를 누르면 연다.
// 기울기는 스크롤 위치에서 바로 계산해 CSS 값으로만 넣는다(React 다시 그리기 없음). 움직임 줄이기면 기울지 않고 평평하게.
import { useEffect, useRef, useState } from "react";
import { cn } from "../cn.js";
import { calm } from "../motion.js";

// 자리(12-19): 폰처럼 좁으면 카드를 작게(160px) 해서 양옆 카드가 보이게, 넓어서 카드가 다 들어가면(PC)
// 가운데 카드부터 보여 줘 다섯 장이 좌우 대칭으로 펼쳐진다. 넓이는 카드 묶음 자체 너비로 판단(@container).
// flat(12-20 폰 버벅임): 기울기·깊이·어둡게를 모두 끄고 그냥 옆으로 미는 줄. 밀 때는 '가운데 카드가 몇 번째인지'만 읽고 아무것도 쓰지 않는다.
export function CoverFlow({ items, label = "바로가기", start = 0, className, flat: flatOnly = false, ...p }) {
  const track = useRef(null);
  const [cur, setCur] = useState(start);
  const curRef = useRef(start);
  const go = (i, smooth = true) => {
    const t = track.current, el = t?.children[i]; if (!el) return;
    t.scrollTo({ left: el.offsetLeft - (t.clientWidth - el.offsetWidth) / 2, behavior: smooth && !calm() ? "smooth" : "auto" });
  };
  useEffect(() => {
    const t = track.current; if (!t) return;
    let raf = 0;
    const paint = () => {
      raf = 0;
      const mid = t.scrollLeft + t.clientWidth / 2, flat = flatOnly || calm();
      let best = 0, bestD = Infinity;
      // 먼저 자리를 모두 읽고 나서 한꺼번에 쓴다(읽기·쓰기를 섞으면 카드마다 레이아웃을 다시 계산해 폰에서 버벅인다)
      const kids = [...t.children], ds = kids.map((el) => (el.offsetLeft + el.offsetWidth / 2 - mid) / el.offsetWidth);   // 카드 몇 장만큼 떨어졌나
      kids.forEach((el, i) => {
        const d = ds[i], a = Math.max(-1, Math.min(1, d));
        if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
        if (flatOnly) return;   // 평평한 줄: 카드에 아무것도 쓰지 않는다
        el.style.setProperty("--ry", flat ? "0deg" : `${-a * 48}deg`);
        el.style.setProperty("--tz", flat ? "0px" : `${-Math.abs(a) * 120}px`);
        el.style.setProperty("--sc", flat ? "1" : `${1 - Math.min(Math.abs(d), 2) * 0.06}`);
        el.style.setProperty("--dim", `${Math.min(Math.abs(d), 2) * 0.22}`);
        el.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
      });
      if (best !== curRef.current) { curRef.current = best; setCur(best); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const fits = t.clientWidth >= items.length * (t.children[0]?.offsetWidth ?? 192) * 0.85;   // 다 들어가면 가운데부터
    const first = fits ? Math.floor((items.length - 1) / 2) : Math.min(start, items.length - 1);
    curRef.current = first; setCur(first);
    go(first, false); paint();
    t.addEventListener("scroll", on, { passive: true });
    const ro = new ResizeObserver(() => { go(curRef.current, false); on(); }); ro.observe(t);
    return () => { t.removeEventListener("scroll", on); ro.disconnect(); cancelAnimationFrame(raf); };
  }, [items.length, flatOnly]);   // eslint-disable-line
  const key = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(Math.min(items.length - 1, curRef.current + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(Math.max(0, curRef.current - 1)); }
  };
  return (
    <section {...p} aria-label={label} aria-roledescription="커버 플로우" onKeyDown={key} className={cn("@container relative", !flatOnly && "[perspective:1100px]", className)}>
      <div ref={track} className={cn("flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-[calc(50%-80px)] @md:px-[calc(50%-96px)] pt-3 pb-12 @md:pt-4 @md:pb-16 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", flatOnly ? "gap-3" : "[perspective:900px] [transform-style:preserve-3d]")}>
        {items.map((it, i) => (
          <button key={it.id ?? i} type="button" id={it.id} aria-current={i === cur ? "true" : undefined}
            onClick={() => (i === cur ? it.onClick?.() : go(i))}
            className={cn("group relative w-40 @md:w-48 shrink-0 snap-center outline-none", flatOnly ? "" : "dk-cover -mx-3 @md:-mx-4 first:ml-0 last:mr-0 [transform:translateZ(var(--tz,0))_rotateY(var(--ry,0))_scale(var(--sc,1))]")}>
            <span className={cn("relative flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-xl border border-line bg-surface p-4 text-left transition-colors", !flatOnly && "dk-spot shadow-pop",
              i === cur && "border-faint/40 group-focus-visible:ring-2 group-focus-visible:ring-accent")}>
              <span className={cn("grid size-10 place-items-center rounded-lg bg-raised ring-1 ring-inset ring-line transition-colors duration-300 @md:size-12 [&_svg]:size-5 @md:[&_svg]:size-6", i === cur ? "text-accent" : "text-sub")}>{it.icon}</span>
              <span className="flex flex-col gap-1"><b className="text-base font-bold leading-tight">{it.title}</b><span className="line-clamp-3 text-xs text-sub">{it.desc}</span></span>
              {flatOnly ? null : <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] bg-bg opacity-[var(--dim,0)]" />}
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
