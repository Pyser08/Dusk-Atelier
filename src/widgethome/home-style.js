// 12-21 위젯 홈 'Dusk 홈' 디자인(새 기본): Dusk 메인 홈과 같은 결 — 평평한 바탕 + 둥근 흰 카드 24px + 포인트 한 색.
//   색은 그대로 리스 테마를 따른다(--bg·--surface·--ink·--accent…). 카드가 차례로 들어오고, 손이 닿으면 살짝 뜬다(움직임 줄이기면 끔).
//   '처음이라면' 띠(.wh-intro)는 모든 디자인에 공통.
export const HOME_CSS = `
@keyframes wh-rise{from{opacity:0;transform:translateY(12px)}}
@keyframes wh-pop{from{opacity:0;transform:scale(.96)}}
.wh-intro{margin:0 0 14px;padding:14px 16px;border-radius:20px;border:1px solid color-mix(in srgb,var(--accent) 30%,var(--line));background:color-mix(in srgb,var(--accent) 7%,var(--surface));color:var(--ink);animation:wh-rise .4s cubic-bezier(.2,.8,.2,1) both}
.wh-intro-t{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.wh-intro-t strong{font-size:14px}
.wh-intro ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.wh-intro-go{width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:10px 12px;border-radius:14px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;text-align:left;cursor:pointer;transition:transform .3s cubic-bezier(.34,1.56,.64,1),border-color .2s}
.wh-intro-go:hover{transform:translateY(-2px);border-color:var(--accent)}
.wh-intro-go:active{transform:scale(.97)}
.wh-intro-go b{font-size:13px}.wh-intro-go span{font-size:12px;color:var(--muted);line-height:1.4}
@media(max-width:640px){.wh-intro ol{grid-template-columns:minmax(0,1fr)}}
.page[data-surface="home"]{background:var(--bg)}
.page[data-surface="home"] .backdrop{background:var(--bg)}
.page[data-surface="home"] .layout-grid .card{border-radius:24px;border:1px solid color-mix(in srgb,var(--line) 70%,transparent);box-shadow:0 1px 2px #0000000d,0 10px 28px -18px #00000059;transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .25s;animation:wh-rise .45s cubic-bezier(.2,.8,.2,1) both}
.page[data-surface="home"] .layout-grid .card:hover{transform:translateY(-3px);box-shadow:0 2px 4px #0000000f,0 18px 36px -20px #00000066}
${Array.from({ length: 14 }, (_, i) => `.page[data-surface="home"] .layout-grid .card:nth-child(${i + 1}){animation-delay:${60 + i * 45}ms}`).join("")}
.page[data-surface="home"] .card-head h2{font-weight:800;letter-spacing:-.02em}
.page[data-surface="home"] .card-head h2 svg{color:var(--accent)}
.page[data-surface="home"] .topbar .pill,.page[data-surface="home"] .top-actions button{border-radius:999px;transition:transform .16s,border-color .2s,background .2s}
.page[data-surface="home"] .top-actions button:hover{border-color:var(--accent)}
.page[data-surface="home"] .top-actions button:active{transform:scale(.96)}
.page[data-surface="home"] .brand-mark{border-radius:14px;background:var(--accent);color:#fff;transition:transform .4s cubic-bezier(.34,1.56,.64,1)}
.page[data-surface="home"] .brand:hover .brand-mark{transform:rotate(-8deg) scale(1.06)}
.page[data-surface="home"] .greeting{animation:wh-rise .4s cubic-bezier(.2,.8,.2,1) both}
.page[data-surface="home"] .greeting-title{font-weight:800;letter-spacing:-.03em}
.page[data-surface="home"] .primary{border-radius:999px}
.page[data-surface="home"] .list > *{transition:background .2s,transform .2s}
.page[data-surface="home"] .list > *:hover{transform:translateX(2px)}
@media (prefers-reduced-motion:reduce){.wh-intro,.page[data-surface="home"] .layout-grid .card,.page[data-surface="home"] .greeting{animation:none}.page[data-surface="home"] .layout-grid .card:hover,.wh-intro-go:hover{transform:none}}
`;
