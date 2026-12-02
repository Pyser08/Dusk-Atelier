// 2.4.0 인물 위키 B안 '캐릭터 카드'(HandOff/NEWUI-2.4.0.md 4): 위 전체 폭 프로필 카드 · 🎯 목표 탭 · 오른쪽 이동 막대(아이콘+이름).
export const PERSONB_CSS = `
.rb-pb>.rb-pb-hero{grid-column:1/-1}
.rb-pb-hero{display:grid;grid-template-columns:150px minmax(0,1fr);gap:18px;padding:16px;border-radius:calc(var(--rb-r3) + 4px);border:1px solid var(--rb-line2);
  background:radial-gradient(80% 120% at 0% 0%,hsl(var(--h) 70% 60% / .16),transparent 60%),var(--rb-glass-bg,var(--rb-surf));animation:rb-pb-pop .45s cubic-bezier(.34,1.56,.64,1) both}
.rb-pb-por{position:relative;aspect-ratio:3/4;border-radius:16px;overflow:hidden;display:grid;place-items:center;border:2px solid hsl(var(--h) 70% 70% / .55);
  background:linear-gradient(160deg,hsl(var(--h) 75% 72%),hsl(var(--h) 55% 40%));box-shadow:0 10px 26px hsl(var(--h) 60% 30% / .35)}
.rb-pb-por img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.rb-pb-por .ini{font-size:56px;font-weight:800;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.25)}
.rb-pb-por.has-img .ini{display:none}
.rb-pb-info{min-width:0;display:flex;flex-direction:column;gap:6px}
.rb-pb-fac{font-size:12px;font-weight:700;color:hsl(var(--h) 80% 75%)}
.rb-pb-name{margin:0;font-size:24px;letter-spacing:-.02em;display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.rb-pb-bio{margin:2px 0;font-size:14px;line-height:1.55;color:var(--rb-sub)}
.rb-pb-tags{display:flex;flex-wrap:wrap;gap:6px}
.rb-pb-info .rb-wk4-more{margin-top:4px}
.rb-pb-kpi{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}
.rb-pb-k{padding:10px 12px;border-radius:13px;background:color-mix(in srgb,var(--rb-surf) 55%,transparent);border:1px solid var(--rb-line)}
.rb-pb-k small{display:block;font-size:12px;color:var(--rb-sub)}.rb-pb-k small.st{color:var(--rb-mute);margin-top:3px}
.rb-pb-k b{font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}
.rb-pb-k .bar{display:block;height:5px;border-radius:9px;background:var(--rb-line);overflow:hidden;margin-top:4px}
.rb-pb-k .bar i{display:block;height:100%;background:linear-gradient(90deg,hsl(var(--h) 75% 70%),hsl(var(--h) 65% 55%));transform-origin:left;animation:rb-pb-fill .8s cubic-bezier(.34,1.56,.64,1) both}
.rb-pb-goals{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.rb-pb-goal{display:grid;grid-template-columns:minmax(0,1fr) 120px 42px;gap:10px;align-items:center}
.rb-pb-goal .t{min-width:0}.rb-pb-goal b{display:block;font-size:14px}.rb-pb-goal em{font-style:normal;font-size:12px;font-weight:700;text-align:right;font-variant-numeric:tabular-nums}
.rb-pb-gbar{display:block;height:6px;border-radius:9px;background:var(--rb-line);overflow:hidden}.rb-pb-gbar i{display:block;height:100%;background:var(--c)}
/* 오른쪽 이동 막대: 아이콘+이름 버튼(원본처럼 늘 보임), 고른 칸 강조 */
.rb-pb .rb-sub.dock{grid-template-columns:minmax(0,1fr) 132px}
.rb-pb .rb-sub-nav.dock{border-radius:18px;padding:6px;gap:4px}
.rb-pb .rb-sub-k{width:auto;height:auto;border-radius:12px;display:flex;align-items:center;justify-content:flex-start;gap:8px;padding:8px 10px;text-align:left}
.rb-pb .rb-sub-k .tip{position:static;opacity:1;transform:none;background:none;color:inherit;padding:0;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.rb-pb .rb-sub-k.sel{transform:none;color:var(--rb-on-acc,#fff)}
@keyframes rb-pb-pop{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
@keyframes rb-pb-fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@media (prefers-reduced-motion:reduce){.rb-pb-hero,.rb-pb-k .bar i{animation:none}}
@media (max-width:760px){.rb-pb-hero{grid-template-columns:96px minmax(0,1fr);gap:12px;padding:12px}.rb-pb-name{font-size:20px}.rb-pb-goal{grid-template-columns:minmax(0,1fr) 70px 36px}}
`;
