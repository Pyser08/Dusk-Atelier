// 12-21 위젯 홈 'Dusk 홈' 디자인(새 기본): 사용자가 고른 시안 D '옆 패널' — 왼쪽 패널(이름·단추·인사말·안내) + 오른쪽 위젯, 둥근 카드 22px + 포인트 한 색.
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
/* 12-21 사용자 선택 시안 D '옆 패널': 왼쪽에 이름·단추(세로)·인사말·안내를 모은 패널, 오른쪽에 위젯. 색은 리스 테마/홈 꾸미기 색을 그대로 따른다.
   짜임은 float(왼쪽 패널) + 오른쪽 여백 — 그리드 자리 계산 없이 배치 편집 막대·빈 화면 안내도 오른쪽 위에 그대로 붙는다. 좁은 화면(900px 이하)은 위아래 한 줄. */
.page[data-surface="home"]{background:var(--bg)}
.page[data-surface="home"] .backdrop{background:var(--bg)}
.page[data-surface="home"] .shell{max-width:1400px}
.page[data-surface="home"] .shell::after{content:"";display:block;clear:both}
.page[data-surface="home"] .topbar,.page[data-surface="home"] .greeting,.page[data-surface="home"] .wh-intro{float:left;clear:left;width:260px;box-sizing:border-box}
.page[data-surface="home"] .shell > :not(.topbar):not(.greeting):not(.wh-intro):not(footer){margin-left:288px}
.page[data-surface="home"] footer{clear:both}
.page[data-surface="home"] .topbar{flex-direction:column;align-items:stretch;gap:16px;margin:0;padding:20px 18px 14px;border-radius:24px 24px 0 0;background:var(--surface);border:1px solid color-mix(in srgb,var(--line) 70%,transparent);border-bottom:0;animation:wh-rise .4s cubic-bezier(.2,.8,.2,1) both}
.page[data-surface="home"] .brand-mark{border-radius:14px;background:var(--accent);color:#fff;transition:transform .4s cubic-bezier(.34,1.56,.64,1)}
.page[data-surface="home"] .brand:hover .brand-mark{transform:rotate(-8deg) scale(1.06)}
.page[data-surface="home"] .top-actions{flex-direction:column;align-items:stretch;gap:4px}
.page[data-surface="home"] .top-actions .pill,.page[data-surface="home"] .top-actions button{justify-content:flex-start;border:0;border-radius:12px;background:transparent;padding:10px 12px;font-size:13px;color:var(--ink);transition:background .2s,color .2s,transform .2s}
.page[data-surface="home"] .top-actions .pill:hover,.page[data-surface="home"] .top-actions button:hover{background:color-mix(in srgb,var(--accent) 13%,transparent);color:var(--accent);transform:translateX(2px)}
.page[data-surface="home"] .top-actions button:active{transform:scale(.97)}
.page[data-surface="home"] .top-actions .return{color:var(--muted)}
.page[data-surface="home"] .greeting{margin:0;padding:6px 20px 20px;text-align:left;background:var(--surface);border:1px solid color-mix(in srgb,var(--line) 70%,transparent);border-top:1px dashed color-mix(in srgb,var(--line) 80%,transparent);border-radius:0 0 24px 24px;animation:wh-rise .4s .05s cubic-bezier(.2,.8,.2,1) both}
.page[data-surface="home"] .greeting-heading{justify-content:flex-start;align-items:flex-start;gap:6px}
.page[data-surface="home"] .greeting-title{font-size:20px;font-weight:800;letter-spacing:-.02em;line-height:1.35}
.page[data-surface="home"] .greeting-subtitle{margin-top:6px;font-size:13px}
.page[data-surface="home"] .wh-intro{margin-top:14px}
.page[data-surface="home"] .wh-intro ol{grid-template-columns:minmax(0,1fr)}
.page[data-surface="home"] .layout-grid .card{border-radius:22px;border:1px solid color-mix(in srgb,var(--line) 70%,transparent);box-shadow:0 1px 2px #0000000d,0 10px 28px -20px #00000059;transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .25s;animation:wh-rise .45s cubic-bezier(.2,.8,.2,1) both}
.page[data-surface="home"] .layout-grid .card:hover{transform:translateY(-3px);box-shadow:0 2px 4px #0000000f,0 18px 36px -20px #00000066}
.page[data-surface="home"] .layout-grid > :nth-child(1){animation-delay:80ms}.page[data-surface="home"] .layout-grid > :nth-child(2){animation-delay:125ms}.page[data-surface="home"] .layout-grid > :nth-child(3){animation-delay:170ms}.page[data-surface="home"] .layout-grid > :nth-child(4){animation-delay:215ms}.page[data-surface="home"] .layout-grid > :nth-child(5){animation-delay:260ms}.page[data-surface="home"] .layout-grid > :nth-child(6){animation-delay:305ms}.page[data-surface="home"] .layout-grid > :nth-child(7){animation-delay:350ms}.page[data-surface="home"] .layout-grid > :nth-child(8){animation-delay:395ms}.page[data-surface="home"] .layout-grid > :nth-child(9){animation-delay:440ms}.page[data-surface="home"] .layout-grid > :nth-child(10){animation-delay:485ms}.page[data-surface="home"] .layout-grid > :nth-child(11){animation-delay:530ms}.page[data-surface="home"] .layout-grid > :nth-child(12){animation-delay:575ms}.page[data-surface="home"] .layout-grid > :nth-child(13){animation-delay:620ms}.page[data-surface="home"] .layout-grid > :nth-child(14){animation-delay:665ms}
.page[data-surface="home"] .card-head h2{font-weight:800;letter-spacing:-.02em}
.page[data-surface="home"] .card-head h2 svg{color:var(--accent)}
.page[data-surface="home"] .primary{border-radius:999px}
.page[data-surface="home"] .list > *{transition:background .2s,transform .2s}
.page[data-surface="home"] .list > *:hover{transform:translateX(2px)}
.page[data-surface="home"].editing-layout .topbar,.page[data-surface="home"].editing-layout .greeting,.page[data-surface="home"].editing-layout .wh-intro{float:none;width:auto}
.page[data-surface="home"].editing-layout .shell > *{margin-left:0}
@media (max-width:900px){.page[data-surface="home"] .topbar,.page[data-surface="home"] .greeting,.page[data-surface="home"] .wh-intro{float:none;width:auto}.page[data-surface="home"] .shell > :not(.topbar):not(.greeting):not(.wh-intro):not(footer){margin-left:0}.page[data-surface="home"] .topbar{flex-direction:row;flex-wrap:wrap;align-items:center;border-radius:20px;border-bottom:1px solid color-mix(in srgb,var(--line) 70%,transparent);margin-bottom:12px;padding:14px 16px}.page[data-surface="home"] .top-actions{flex-direction:row;flex-wrap:wrap;justify-content:flex-start;gap:2px}.page[data-surface="home"] .top-actions .pill,.page[data-surface="home"] .top-actions button{padding:8px 10px}.page[data-surface="home"] .greeting{border-radius:20px;border-top:1px solid color-mix(in srgb,var(--line) 70%,transparent);padding:16px 18px;margin-bottom:14px}.page[data-surface="home"] .wh-intro{margin:0 0 14px}}
@media (prefers-reduced-motion:reduce){.wh-intro,.page[data-surface="home"] .layout-grid .card,.page[data-surface="home"] .greeting,.page[data-surface="home"] .topbar{animation:none}.page[data-surface="home"] .layout-grid .card:hover,.wh-intro-go:hover{transform:none}}
`;
