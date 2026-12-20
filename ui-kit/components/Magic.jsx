/** @jsxRuntime automatic */
// Magic UI에서 옮긴 효과들(MIT). 쓰는 곳 원칙(Impeccable delight·Emil 빈도표):
//  MagicCard   — 마우스 따라 비치는 빛. 마우스 있는 기기에서만, 고를 수 있는 카드에.
//  BorderBeam  — 테두리를 도는 빛 한 점. '지금 일하는 중'인 카드에만(작업이 끝나면 사라짐).
//  ShimmerButton — 화면에 하나뿐인 가장 중요한 버튼에만.
//  NumberTicker — 숫자가 바뀔 때 굴러 올라감(처음 한 번 + 값이 바뀔 때).
//  AnimatedList — 새로 생긴 기억이 위에 쌓일 때.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { cn } from "../cn.js";
import { spring } from "../motion.js";

export function MagicCard({ children, className, size = 220, ...p }) {
  const x = useMotionValue(-size), y = useMotionValue(-size);
  const bg = useMotionTemplate`radial-gradient(${size}px circle at ${x}px ${y}px, color-mix(in oklab, var(--d-text) 4%, transparent), transparent 70%)`;
  const ring = useMotionTemplate`radial-gradient(${size}px circle at ${x}px ${y}px, color-mix(in oklab, var(--d-accent) 70%, transparent), var(--d-line) 60%)`;
  const move = (e) => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); x.set(e.clientX - r.left); y.set(e.clientY - r.top); };
  const leave = () => { x.set(-size); y.set(-size); };
  return (
    <div {...p} onPointerMove={move} onPointerLeave={leave} data-slot="magic-card" className={cn("group relative rounded-lg", className)}>
      <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] p-px [mask:linear-gradient(#fff_0_0)_content-box_exclude,linear-gradient(#fff_0_0)]" style={{ background: ring }} />
      <div className="dk-glass relative h-full rounded-[inherit] border border-line shadow-card">
        <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: bg }} />
        <div className="relative">{children}</div>
      </div>
    </div>
  );
}

// 화면 밖에 있으면 멈춘다(12-19): 테두리 빛은 매 프레임 다시 그려서, 안 보이는데도 돌면 폰 스크롤이 버벅인다
export function BorderBeam({ size = 70, duration = 5, width = 1.5, className }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 rounded-[inherit]", className)}
      style={{ border: `${width}px solid transparent`, mask: "linear-gradient(transparent,transparent) padding-box, linear-gradient(#000,#000) border-box", maskComposite: "intersect", WebkitMask: "linear-gradient(transparent,transparent) padding-box, linear-gradient(#000,#000) border-box", WebkitMaskComposite: "source-in" }}>
      <div className="dk-beam-dot absolute aspect-square bg-gradient-to-l from-glow-1 via-glow-2 to-transparent"
        style={{ width: size, offsetPath: `rect(0 auto auto 0 round ${size}px)`, animation: `dk-beam ${duration}s linear infinite`, animationPlayState: seen ? "running" : "paused" }} />
    </div>
  );
}

// 가벼운 테두리 빛(12-20 폰): 포인트 색 쐐기를 한 번 그려 둔 큰 원판(conic)을 돌리기만 한다(rotate = 화면 합성만, 다시 칠하기 없음).
// 테두리 모양은 멈춰 있는 가림(mask)이 만든다. 화면 밖이면 멈추고, 스크롤 중([data-scrolling])·움직임 줄이기면 CSS가 멈춘다.
export function BorderGlow({ duration = 6, width = 1.5, className }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]", className)}
      style={{ border: `${width}px solid transparent`, mask: "linear-gradient(transparent,transparent) padding-box, linear-gradient(#000,#000) border-box", maskComposite: "intersect", WebkitMask: "linear-gradient(transparent,transparent) padding-box, linear-gradient(#000,#000) border-box", WebkitMaskComposite: "source-in" }}>
      <div className="dk-glow-spin absolute top-1/2 left-1/2 aspect-square w-[160%] min-w-[400px]"
        style={{ translate: "-50% -50%", background: "conic-gradient(from 0deg, transparent 0 72%, color-mix(in oklab, var(--d-accent) 40%, transparent) 84%, var(--d-accent) 92%, transparent 97%)", animationDuration: `${duration}s`, animationPlayState: seen ? undefined : "paused" }} />
    </div>
  );
}

export function ShimmerButton({ children, className, ...p }) {
  return (
    <button type="button" data-slot="shimmer-button" className={cn("dk-press group relative isolate inline-flex h-12 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full px-6 text-base font-bold text-accent-ink outline-none focus-visible:ring-[3px] focus-visible:ring-glow-2/50 [&_svg]:size-[18px]", className)} {...p}>
      <span aria-hidden="true" className="absolute inset-0 -z-30 overflow-visible blur-[2px] [container-type:size]">
        <span className="dk-shimmer absolute inset-0 aspect-square h-[100cqh]" style={{ animation: "dk-shimmer-slide 3s ease-in-out infinite alternate" }}>
          <span className="dk-shimmer absolute -inset-full w-auto [background:conic-gradient(from_225deg,transparent_0,#fff_90deg,transparent_90deg)]" style={{ animation: "dk-spin-around 6s infinite linear" }} />
        </span>
      </span>
      <span aria-hidden="true" className="dk-dusk absolute inset-[1.5px] -z-20 rounded-full" />
      <span aria-hidden="true" className="absolute inset-0 -z-10 rounded-full shadow-[inset_0_-8px_12px_rgb(255_255_255/.18)] transition-shadow duration-200 group-hover:shadow-[inset_0_-6px_12px_rgb(255_255_255/.32)]" />
      {children}
    </button>
  );
}

export function NumberTicker({ value, className, decimals = 0 }) {
  const ref = useRef(null), reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0), sp = useSpring(mv, { damping: 60, stiffness: 140 });
  const seen = useInView(ref, { once: true });
  useEffect(() => { if (seen) mv.set(value); }, [seen, value, mv]);
  useEffect(() => sp.on("change", (v) => { if (ref.current) ref.current.textContent = Intl.NumberFormat("ko-KR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(+v.toFixed(decimals)); }), [sp, decimals]);
  return <span ref={ref} className={cn("inline-block tabular-nums", className)} aria-label={String(value)}>{reduce ? value.toLocaleString("ko-KR") : 0}</span>;
}

// items: [{ id, node }] — 새 것이 위로 들어오며 아래를 밀어낸다(스프링).
export function AnimatedList({ items, className }) {
  return (
    <ul className={cn("flex list-none flex-col gap-2", className)}>
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.li key={it.id} layout initial={{ opacity: 0, scale: 0.96, y: -8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring}>{it.node}</motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
