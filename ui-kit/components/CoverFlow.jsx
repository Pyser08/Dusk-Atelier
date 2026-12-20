/** @jsxRuntime automatic */
// 커버 플로우: 가운데 카드는 정면, 양옆은 비스듬히 기울어 뒤로 물러난다. 아래에 옅은 반사.
// 밀거나(손가락·휠) 화살표 키로 넘기고, 옆 카드를 누르면 가운데로 오고, 가운데 카드를 누르면 연다.
// 기울기는 스크롤 위치에서 바로 계산해 CSS 값으로만 넣는다(React 다시 그리기 없음). 움직임 줄이기면 기울지 않고 평평하게.
import { useEffect, useRef, useState } from "react";
import { cn } from "../cn.js";
import { calm } from "../motion.js";

// 자리(12-19): 폰처럼 좁으면 카드를 작게(160px) 해서 양옆 카드가 보이게, 넓어서 카드가 다 들어가면(PC)
// 가운데 카드부터 보여 줘 다섯 장이 좌우 대칭으로 펼쳐진다. 넓이는 카드 묶음 자체 너비로 판단(@container).
// lite(12-20 폰): 3D는 그대로 두되, 미는 동안엔 카드에 아무것도 쓰지 않고(가운데가 몇 번째인지만 읽음) 멈췄을 때 한 번만 기울기를 정한다.
//   카드는 transform·opacity만 CSS 전환으로 움직여 화면 합성(GPU)만 일한다. 반사·빛자리는 없음.
// 움직임 줄이기(OS 설정)면 기울지 않고 평평하게.
// 폰 3D(12-20 2차): 브라우저가 스크롤에 맞춰 카드 기울기를 직접 돌리는 '스크롤 연동 애니메이션'(animation-timeline: view)을 쓴다.
//   매 프레임 자바스크립트가 끼지 않고 GPU 합성만 일한다(안드로이드 크롬 115+). 안 되는 브라우저는 위의 '멈추면 한 번' 방식.
//   카드 안쪽은 둥근 모서리로 자르지 않는다(3D로 기운 카드를 둥글게 자르면 폰이 따로 가림판을 만들어 무겁다).
// 폰 2.5D(12-20 3차, 실기기 21fps): 스크롤 상자에 진짜 3D(perspective·preserve-3d)를 걸면 안드로이드가 스크롤을 GPU에 못 맡기고
//   매 프레임 다시 그린다. 폰은 평평한 카드를 옆으로 밀어 넣고·줄이고·살짝 비스듬히(skew) 해서 3D처럼 보이게 한다(2D 변형만 → 합성만).
//   겹치는 순서(z-index)는 CSS 애니메이션으로 돌리면 매 프레임 계산이 생기니, 가운데가 바뀔 때만 자바스크립트가 한 번 쓴다.
//   비교용: 화면 속도 재기 표의 '진짜 3D' 단추를 누르면(html[data-dk-try~="real3d"]) 폰도 예전 진짜 3D로 돈다.
const SD = typeof CSS !== "undefined" && !!CSS.supports?.("animation-timeline: view()");
export function CoverFlow({ items, label = "바로가기", start = 0, className, lite = false, ...p }) {
  const sd = lite && SD;
  const track = useRef(null);
  const [cur, setCur] = useState(start);
  const curRef = useRef(start);
  const go = (i, smooth = true) => {
    const t = track.current, el = t?.children[i]; if (!el) return;
    t.scrollTo({ left: el.offsetLeft - (t.clientWidth - el.offsetWidth) / 2, behavior: smooth && !calm() ? "smooth" : "auto" });
  };
  useEffect(() => {
    const t = track.current; if (!t) return;
    let raf = 0, settle = 0;
    const paint = (write) => {
      raf = 0;
      const mid = t.scrollLeft + t.clientWidth / 2, flat = calm();
      let best = 0, bestD = Infinity;
      // 먼저 자리를 모두 읽고 나서 한꺼번에 쓴다(읽기·쓰기를 섞으면 카드마다 레이아웃을 다시 계산해 폰에서 버벅인다)
      const kids = [...t.children], ds = kids.map((el) => (el.offsetLeft + el.offsetWidth / 2 - mid) / el.offsetWidth);   // 카드 몇 장만큼 떨어졌나
      kids.forEach((el, i) => {
        const d = ds[i], a = Math.max(-1, Math.min(1, d));
        if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
        if (sd) { const z = String(100 - Math.round(Math.abs(d) * 10)); if (el.style.zIndex !== z) el.style.zIndex = z; return; }   // 기울기는 CSS, 겹침 순서만
        if (!write) return;
        el.style.setProperty("--ry", flat ? "0deg" : `${-a * 48}deg`);
        el.style.setProperty("--tz", flat ? "0px" : `${-Math.abs(a) * 120}px`);
        el.style.setProperty("--sc", flat ? "1" : `${1 - Math.min(Math.abs(d), 2) * 0.06}`);
        el.style.setProperty("--dim", `${Math.min(Math.abs(d), 2) * 0.22}`);
        el.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
      });
      if (best !== curRef.current) { curRef.current = best; setCur(best); }
    };
    const done = () => { clearTimeout(settle); settle = 0; cancelAnimationFrame(raf); raf = 0; paint(true); };
    // lite: 미는 동안은 읽기만, 멈추면(scrollend, 없으면 마지막 움직임 120ms 뒤) 한 번 쓰기
    let peek = 0;
    const on = () => {
      // 스크롤 연동(sd): 기울기는 CSS가 하니 가운데 번호만 0.1초에 한 번 읽는다(매 프레임 읽지 않음)
      if (sd) { if (!peek) peek = setTimeout(() => { peek = 0; paint(false); }, 80); return; }
      if (!raf) raf = requestAnimationFrame(() => paint(!lite));
      if (lite && !sd) { clearTimeout(settle); settle = setTimeout(done, 120); }
    };
    const fits = t.clientWidth >= items.length * (t.children[0]?.offsetWidth ?? 192) * 0.85;   // 다 들어가면 가운데부터
    const first = fits ? Math.floor((items.length - 1) / 2) : Math.min(start, items.length - 1);
    curRef.current = first; setCur(first);
    go(first, false); paint(true);
    t.addEventListener("scroll", on, { passive: true });
    if (lite) t.addEventListener("scrollend", done);
    const ro = new ResizeObserver(() => { go(curRef.current, false); done(); }); ro.observe(t);
    return () => { t.removeEventListener("scroll", on); t.removeEventListener("scrollend", done); ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(settle); clearTimeout(peek); };
  }, [items.length, lite, sd]);   // eslint-disable-line
  const key = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(Math.min(items.length - 1, curRef.current + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(Math.max(0, curRef.current - 1)); }
  };
  return (
    <section {...p} aria-label={label} aria-roledescription="커버 플로우" onKeyDown={key} className={cn("@container relative", !lite && "[perspective:1100px]", className)}>
      <div ref={track} className={cn("flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-[calc(50%-80px)] @md:px-[calc(50%-96px)] pt-3 pb-12 @md:pt-4 @md:pb-16 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", sd ? "dk-cf-track" : "[perspective:900px] [transform-style:preserve-3d]")}>
        {items.map((it, i) => (
          <button key={it.id ?? i} type="button" id={it.id} aria-current={i === cur ? "true" : undefined}
            onClick={() => (i === cur ? it.onClick?.() : go(i))}
            className={cn("dk-cover group relative -mx-3 w-40 @md:-mx-4 @md:w-48 shrink-0 snap-center first:ml-0 last:mr-0 outline-none", !sd && "[transform:translateZ(var(--tz,0))_rotateY(var(--ry,0))_scale(var(--sc,1))]",
              sd ? "dk-cf-sd" : lite && "[will-change:transform] transition-transform duration-[460ms] [transition-timing-function:var(--ease-pop)]")}>
            <span className={cn("relative flex aspect-[4/5] flex-col justify-between rounded-xl border border-line bg-surface p-4 text-left", lite ? "dk-cover-lite" : "dk-spot shadow-pop overflow-hidden transition-colors",
              i === cur && "border-faint/40 group-focus-visible:ring-2 group-focus-visible:ring-accent")}>
              <span className={cn("grid size-10 place-items-center rounded-lg bg-raised ring-1 ring-inset ring-line transition-colors duration-300 @md:size-12 [&_svg]:size-5 @md:[&_svg]:size-6", i === cur ? "text-accent" : "text-sub")}>{it.icon}</span>
              <span className="flex flex-col gap-1"><b className="text-base font-bold leading-tight">{it.title}</b><span className="line-clamp-3 text-xs text-sub">{it.desc}</span></span>
              <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 rounded-[inherit] bg-bg opacity-[var(--dim,0)]", sd ? "dk-cf-dim" : lite && "transition-opacity duration-[460ms]")} />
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
