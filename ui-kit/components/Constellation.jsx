/** @jsxRuntime automatic */
import { useMemo, useState } from "react";
import { cn } from "../cn.js";
// Dusk만의 그림: 이야기 속 인물은 별, 관계는 별을 잇는 선. 별 크기 = 기억 개수, 선 굵기 = 관계 세기.
// 처음 한 번 선이 그려지고(드문 순간), 별은 아주 천천히 깜빡인다. 움직임 줄이기면 멈춘 그림.
// people: [{ id, name, x, y, weight }] (x·y는 0~100), links: [[a, b, strength]]
export function Constellation({ people, links, selected, onSelect, className, height = 220 }) {
  const by = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people]);
  const [hover, setHover] = useState(null);
  const focus = hover ?? selected;
  const near = (id) => !focus || id === focus || links.some(([a, b]) => (a === focus && b === id) || (b === focus && a === id));
  return (
    <svg viewBox="0 0 100 60" preserveAspectRatio="xMidYMid meet" className={cn("w-full select-none", className)} style={{ height }} role="group" aria-label="인물 관계 별자리">
      <defs>
        <linearGradient id="dk-cl" x1="0" x2="1"><stop offset="0" stopColor="var(--d-glow-1)" /><stop offset=".5" stopColor="var(--d-glow-2)" /><stop offset="1" stopColor="var(--d-glow-3)" /></linearGradient>
        <radialGradient id="dk-cs"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor="var(--d-glow-1)" /><stop offset="1" stopColor="var(--d-glow-2)" stopOpacity="0" /></radialGradient>
      </defs>
      {links.map(([a, b, s], i) => {
        const p = by[a], q = by[b], len = Math.hypot(q.x - p.x, (q.y - p.y) * 0.6) + 2, on = !focus || a === focus || b === focus;
        return <line key={i} className="dk-draw" x1={p.x} y1={p.y * 0.6} x2={q.x} y2={q.y * 0.6} stroke="url(#dk-cl)" strokeWidth={0.25 + s * 0.35} strokeLinecap="round"
          strokeDasharray={len} style={{ "--len": len, animation: `dk-draw 1.2s var(--ease-out) ${0.15 + i * 0.08}s both`, opacity: on ? 0.9 : 0.15, transition: "opacity 200ms var(--ease-out)" }} />;
      })}
      {people.map((p, i) => {
        const r = 1.1 + p.weight * 1.4, on = near(p.id), sel = selected === p.id;
        return (
          <g key={p.id} transform={`translate(${p.x} ${p.y * 0.6})`} style={{ opacity: on ? 1 : 0.35, transition: "opacity 200ms var(--ease-out)", cursor: onSelect ? "pointer" : undefined }}
            onPointerEnter={() => setHover(p.id)} onPointerLeave={() => setHover(null)} onClick={() => onSelect?.(p.id)}
            role={onSelect ? "button" : undefined} tabIndex={onSelect ? 0 : undefined} aria-label={`${p.name}`} aria-pressed={onSelect ? sel : undefined}
            onKeyDown={(e) => { if (onSelect && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onSelect(p.id); } }}>
            <circle r={r * 3.2} fill="url(#dk-cs)" className="dk-twinkle" style={{ animation: `dk-twinkle ${3 + (i % 4)}s ease-in-out ${i * 0.4}s infinite` }} />
            <circle r={r * 0.55} fill="#fff" />
            {sel ? <circle r={r * 1.6} fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth=".25" /> : null}
            <text y={r * 2.2 + 2.4} textAnchor="middle" fontSize="2.6" fontWeight="600" fill="var(--d-text)" style={{ paintOrder: "stroke", stroke: "var(--d-bg)", strokeWidth: 0.6, strokeOpacity: 0.6 }}>{p.name}</text>
          </g>
        );
      })}
    </svg>
  );
}
