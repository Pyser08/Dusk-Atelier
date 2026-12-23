// 12-20 사이드바 C안 모양(crail.js). 깔끔한 무채색 바탕에 포인트 색 하나만: 지금 자리 아이콘·옅은 포인트 바탕·작은 표시 막대·가운데 찾기 단추.
// 리스 문법: 문서 head의 옛 화면 CSS(rb- 변수)만 쓰고, 판은 .rb-win 안 absolute. 넓고 좁음은 옛 창 틀과 같은 760px.
// 메뉴 위치 '왼쪽'(기본) = 아이콘 줄, '위쪽' = 옛 위쪽 바. 폰은 늘 아래 탭(.rb-cbar).
export var CRAIL_CSS = `
.rb-win{position:relative}
.rb-crail,.rb-cbar{display:none}
/* 12-20: 화면 머리의 '기능 찾기' 칸은 뺀다(사용자: 메뉴 찾기와 같은 일). 목록 화면(캐릭터·모듈·플러그인·기록)의 목록 검색은 그대로 */
.rb-win.rb-nosearch .rb-ph-tools .rb-search{display:none!important}
.rb-win .rb-crail-btn{position:relative;border:0;background:none;color:var(--rb-sub);cursor:pointer;font:inherit;-webkit-tap-highlight-color:transparent}
.rb-win .rb-crail-btn .ci{display:grid;place-items:center;border-radius:12px;transition:background .18s cubic-bezier(.2,.8,.2,1),color .18s cubic-bezier(.2,.8,.2,1)}
.rb-win .rb-crail-btn .ci svg{width:20px;height:20px}
.rb-win .rb-crail-btn .t{font-size:11px;font-weight:600;letter-spacing:-.01em;line-height:1.2;white-space:nowrap}
.rb-win .rb-crail-btn[aria-current=page]{color:var(--rb-text)}
.rb-win .rb-crail-btn[aria-current=page] .ci{background:color-mix(in srgb,var(--rb-acc-text) 15%,transparent);color:var(--rb-acc-text)}
.rb-win .rb-crail-btn[data-open] .ci{background:var(--rb-surf2);color:var(--rb-text)}
.rb-win .rb-crail-btn:focus-visible{outline:none}
.rb-win .rb-crail-btn:focus-visible .ci{box-shadow:0 0 0 2px var(--rb-acc-text)}

@media (min-width:761px){
  .rb-win.rb-lay-left .rb-navwrap,.rb-win.rb-lay-left .rb-morehost{display:none}
  /* 12-22: 처음 쓰는 사람은 아이콘만으로 뜻을 몰랐다 → 아이콘 아래 두세 글자 이름만(폰 아래 탭과 같은 모양). 설명 글은 넣지 않는다(12-20 '글자가 너무 많다') */
  .rb-win.rb-lay-left .rb-crail{display:flex;flex-direction:column;align-items:center;gap:8px;width:72px;flex:none;padding:12px 0;background:var(--rb-win);border-right:1px solid var(--rb-line2);position:relative;z-index:6}
  .rb-win .rb-crail .rb-crail-btn{width:72px;display:flex;flex-direction:column;align-items:center;gap:3px;padding:2px 0}
  .rb-win .rb-crail .rb-crail-btn[hidden]{display:none}
  .rb-win .rb-crail .rb-crail-btn .ci{width:42px;height:36px}
  .rb-win .rb-crail .rb-crail-btn .t{font-size:11.5px;font-weight:600;line-height:1.3;letter-spacing:-.02em}
  .rb-win .rb-crail .rb-crail-btn[aria-current=page] .t{color:var(--rb-acc-text)}
  .rb-win .rb-crail .rb-crail-btn[aria-current=page]::before{content:"";position:absolute;left:0;top:11px;width:3px;height:18px;border-radius:0 3px 3px 0;background:var(--rb-acc-text)}
  .rb-win .rb-crail-sp{flex:1}
}
@media (min-width:761px) and (hover:hover){
  .rb-win .rb-crail .rb-crail-btn:hover{color:var(--rb-text)}
  .rb-win .rb-crail .rb-crail-btn:hover .ci{background:var(--rb-hover)}
  .rb-win .rb-crail .rb-crail-btn[aria-current=page]:hover .ci{background:color-mix(in srgb,var(--rb-acc-text) 20%,transparent)}
}

/* 폰 아래 탭 */
@media (max-width:760px){
  .rb-win .rb-tabbar,.rb-win .rb-morehost{display:none}
  .rb-win .rb-cbar{display:flex;align-items:stretch;flex:none;height:62px;padding:0 6px env(safe-area-inset-bottom,0px);background:var(--rb-win);border-top:1px solid var(--rb-line2);position:relative;z-index:65}
  /* 12-20 사용자: 판이 열리면 가운데 둥근 찾기 단추가 판에 덮여 반으로 잘렸다 → 아래 탭을 판(z 60)보다 위로. 판 아래쪽은 단추가 올라오는 만큼 비워 둔다 */
  .rb-win .rb-cbar .rb-crail-btn{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:0}
  .rb-win .rb-cbar .rb-crail-btn .ci{width:46px;height:28px;border-radius:999px}
  .rb-win .rb-cbar .rb-crail-btn .t{font-size:11px}
  .rb-win .rb-cbar .rb-cbar-find{flex:none;width:68px}
  .rb-win .rb-cbar .rb-cbar-find .ci{width:50px;height:50px;margin-top:-22px;border-radius:999px;background:var(--rb-acc-a);color:var(--rb-on-acc);box-shadow:0 0 0 4px var(--rb-win),0 10px 22px -10px var(--rb-acc-a)}
  .rb-win .rb-cbar .rb-cbar-find .ci svg{width:22px;height:22px}
  .rb-win .rb-cbar .rb-cbar-find[data-open] .ci{background:var(--rb-acc-a);color:var(--rb-on-acc)}
  .rb-win .rb-cbar .rb-cbar-find .t{color:var(--rb-text)}
  /* 신고 #320-8: 창·편집기가 뜨면 아래 탭이 그 위에 남아 창 아래쪽 단추를 가렸다 → 떠 있는 동안 숨긴다 */
  .rb-win:has(>.rb-modal) .rb-cbar,.rb-win:has(>.rb-full) .rb-cbar,.rb-win:has(>.rb-lightbox) .rb-cbar,.rb-win:has(>.rb-bsheet-back) .rb-cbar{visibility:hidden}
  .rb-win>.rb-menu,.rb-win .rb-pop{z-index:70}
}

/* 가운데 판(2차): 설명 있는 칸(12-22). 바탕은 깔끔하게, 포인트 색은 표시 막대·아이콘 바탕·지금 화면에만 */
.rb-win .rb-cpanel{position:absolute;inset:0;z-index:60;display:flex;justify-content:center;align-items:flex-start;padding:72px 24px 24px}
.rb-win .rb-cpanel[hidden]{display:none}
.rb-win .rb-cpanel-back{position:absolute;inset:0;background:rgba(8,8,10,.34);animation:rb-cp-fade .18s ease-out}
.rb-win[data-scheme=light] .rb-cpanel-back{background:rgba(20,20,24,.16)}
.rb-win .rb-cpanel-card{position:relative;display:flex;flex-direction:column;width:min(560px,100%);max-height:calc(100% - 40px);border-radius:20px;border:1px solid var(--rb-line);background:var(--rb-surf);box-shadow:0 24px 60px -20px rgba(0,0,0,.5);overflow:hidden;outline:none;animation:rb-cp-in .22s cubic-bezier(.2,.9,.25,1)}
.rb-win .rb-cpanel-head{flex:none;display:flex;align-items:center;gap:10px;padding:16px 12px 8px 20px}
.rb-win .rb-cpanel-mk{width:4px;height:16px;border-radius:99px;background:var(--rb-acc-text)}
.rb-win .rb-cpanel-title{font-size:16px;font-weight:700;letter-spacing:-.02em;color:var(--rb-text)}
.rb-win .rb-cpanel-n{flex:1;font-size:12px;color:var(--rb-mute)}
.rb-win .rb-cpanel-x{width:34px;height:34px;display:grid;place-items:center;border:0;border-radius:10px;background:none;color:var(--rb-mute);cursor:pointer}
.rb-win .rb-cpanel-find{flex:none;display:flex;align-items:center;gap:10px;margin:2px 16px 6px;height:46px;padding:0 14px;border-radius:14px;background:var(--rb-surf2);border:1px solid transparent;color:var(--rb-mute)}
.rb-win .rb-cpanel-find[hidden]{display:none}
.rb-win .rb-cpanel-find:focus-within{border-color:color-mix(in srgb,var(--rb-acc-text) 55%,transparent);color:var(--rb-acc-text)}
.rb-win .rb-cpanel-input{flex:1;min-width:0;height:100%;border:0;outline:0;background:none;color:var(--rb-text);font:inherit;font-size:15px}
.rb-win .rb-cpanel-input::placeholder{color:var(--rb-mute)}
.rb-win .rb-cpanel-body{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 16px 18px}
.rb-win .rb-cp-group+.rb-cp-group{margin-top:14px}
.rb-win .rb-cp-gh{margin:0 0 8px 4px;font-size:11.5px;font-weight:700;letter-spacing:.02em;color:var(--rb-mute)}
.rb-win .rb-cp-group.dev{padding-top:12px;border-top:1px dashed var(--rb-line2)}
.rb-win .rb-cp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.rb-win .rb-cp-tile{position:relative;display:flex;align-items:center;gap:12px;min-width:0;min-height:68px;padding:10px 12px;border:1px solid var(--rb-line2);border-radius:16px;background:none;color:var(--rb-text);text-align:left;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .15s ease}
.rb-win .rb-cp-tile .ci{flex:none;width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:color-mix(in srgb,var(--rb-acc-text) 11%,transparent);color:var(--rb-acc-text);transition:transform .18s cubic-bezier(.2,.9,.25,1),background .15s ease}
.rb-win .rb-cp-tile .ci svg{width:22px;height:22px}
.rb-win .rb-cp-tile .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.rb-win .rb-cp-tile .lb{font-size:14px;font-weight:700;line-height:1.3;letter-spacing:-.02em;word-break:keep-all}
.rb-win .rb-cp-tile small{font-size:12px;line-height:1.35;color:var(--rb-sub);word-break:keep-all}
.rb-win .rb-cp-get{flex:none;padding:4px 9px;border-radius:99px;background:color-mix(in srgb,var(--rb-acc-text) 12%,transparent);color:var(--rb-acc-text);font-size:11.5px;font-weight:700;white-space:nowrap}
.rb-win .rb-cp-group.dev .rb-cp-tile .ci{width:40px;height:40px;border-radius:12px;background:var(--rb-surf2);color:var(--rb-sub)}
.rb-win .rb-cp-group.dev .rb-cp-tile .lb{font-size:11.5px;color:var(--rb-sub)}
.rb-win .rb-cp-tile:active .ci{transform:scale(.92)}
.rb-win .rb-cp-tile[aria-current=page] .ci{background:var(--rb-acc-a);color:var(--rb-on-acc);box-shadow:0 8px 18px -10px var(--rb-acc-a)}
.rb-win .rb-cp-tile[aria-current=page] .lb{color:var(--rb-acc-text)}
.rb-win .rb-cp-tile[aria-selected=true]{background:var(--rb-hover)}
.rb-win .rb-cp-rows{display:flex;flex-direction:column;gap:2px}
.rb-win .rb-cp-row{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 10px;border:0;border-radius:12px;background:none;color:var(--rb-text);text-align:left;font:inherit;cursor:pointer}
.rb-win .rb-cp-row .ci{flex:none;width:36px;height:36px;display:grid;place-items:center;border-radius:11px;background:color-mix(in srgb,var(--rb-acc-text) 11%,transparent);color:var(--rb-acc-text)}
.rb-win .rb-cp-row .ci svg{width:18px;height:18px}
.rb-win .rb-cp-row .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.rb-win .rb-cp-row b{font-size:14px;font-weight:600;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-win .rb-cp-row small{font-size:12px;color:var(--rb-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-win .rb-cp-row[aria-selected=true]{background:var(--rb-hover)}
.rb-win .rb-cp-row[aria-current=page] b{color:var(--rb-acc-text)}
.rb-win .rb-cp-tile:focus-visible,.rb-win .rb-cp-row:focus-visible{outline:2px solid var(--rb-acc-text);outline-offset:-2px}
.rb-win .rb-cp-empty{padding:28px 8px;text-align:center;font-size:13px;color:var(--rb-mute)}
@keyframes rb-cp-fade{from{opacity:0}}
@keyframes rb-cp-in{from{opacity:0;transform:translateY(-6px) scale(.985)}}
@keyframes rb-cp-up{from{opacity:0;transform:translateY(24px)}}
@media (max-width:760px){
  .rb-win .rb-cpanel{padding:0;align-items:flex-end;bottom:calc(62px + env(safe-area-inset-bottom,0px))}
  .rb-win .rb-cpanel-card{width:100%;max-height:78%;border-radius:24px 24px 0 0;border-width:1px 0 0;box-shadow:0 -16px 40px -20px rgba(0,0,0,.45);animation:rb-cp-up .26s cubic-bezier(.2,.9,.25,1)}
  .rb-win .rb-cpanel-card::before{content:"";position:absolute;top:8px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:99px;background:var(--rb-line)}
  .rb-win .rb-cpanel-head{padding:22px 10px 10px 20px}
  .rb-win .rb-cpanel-body{padding:2px 12px 36px}
  .rb-win .rb-cp-tile{min-height:64px;padding:9px 10px;gap:10px}
  .rb-win .rb-cp-tile .ci{width:36px;height:36px;border-radius:11px}
  .rb-win .rb-cp-tile .ci svg{width:19px;height:19px}
  .rb-win .rb-cp-tile small{font-size:11.5px}
  .rb-win .rb-cp-tile:has(.rb-cp-get){display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px 10px;align-content:center}
  .rb-win .rb-cp-tile .rb-cp-get{grid-column:1;grid-row:2;justify-self:center;padding:2px 7px;font-size:11px}
  .rb-win .rb-cp-tile:has(.rb-cp-get) .ci{grid-row:1;justify-self:center}
  .rb-win .rb-cp-tile:has(.rb-cp-get) .tx{grid-column:2;grid-row:1/3;align-self:center}
  .rb-win .rb-cpanel-input{font-size:16px}
}
@media (max-width:340px){.rb-win .rb-cp-grid{grid-template-columns:minmax(0,1fr)}}
@media (hover:hover){.rb-win .rb-cpanel-x:hover{background:var(--rb-hover);color:var(--rb-text)}.rb-win .rb-cp-tile:hover{background:var(--rb-hover)}.rb-win .rb-cp-row:hover{background:var(--rb-hover)}}
@media (prefers-reduced-motion:reduce){.rb-win .rb-cpanel-card,.rb-win .rb-cpanel-back{animation:none}}
.rb-win.rb-calm .rb-cpanel-card,.rb-win.rb-calm .rb-cpanel-back{animation:none}
/* 12-20 은은한 효과(사용자: 과하지 않지만 이쁘게): 아이콘 살짝 뜨기·누르면 오므림·지금 자리가 되면 한 번 톡, 판 칸이 차례로 떠오름 */
.rb-win .rb-crail-btn .ci svg{transition:transform .22s cubic-bezier(.2,1.4,.4,1)}
@media (hover:hover){.rb-win .rb-crail-btn:hover .ci svg{transform:translateY(-1px) scale(1.06)}}
.rb-win .rb-crail-btn:active .ci{transform:scale(.9)}
.rb-win .rb-crail-btn .ci{transition:background .18s cubic-bezier(.2,.8,.2,1),color .18s cubic-bezier(.2,.8,.2,1),transform .16s ease}
.rb-win .rb-crail-btn[aria-current=page] .ci svg{animation:rb-ci-pop .42s cubic-bezier(.2,1.5,.4,1)}
@keyframes rb-ci-pop{0%{transform:scale(.82)}60%{transform:scale(1.1)}100%{transform:none}}
.rb-win .rb-cpanel:not([hidden]) .rb-cp-tile,.rb-win .rb-cpanel:not([hidden]) .rb-cp-row{animation:rb-cp-rise .32s cubic-bezier(.2,.9,.25,1) both}
.rb-win .rb-cp-grid>:nth-child(2),.rb-win .rb-cp-rows>:nth-child(2){animation-delay:20ms}
.rb-win .rb-cp-grid>:nth-child(3),.rb-win .rb-cp-rows>:nth-child(3){animation-delay:40ms}
.rb-win .rb-cp-grid>:nth-child(4),.rb-win .rb-cp-rows>:nth-child(4){animation-delay:60ms}
.rb-win .rb-cp-grid>:nth-child(5),.rb-win .rb-cp-rows>:nth-child(5){animation-delay:80ms}
.rb-win .rb-cp-grid>:nth-child(6),.rb-win .rb-cp-rows>:nth-child(6){animation-delay:100ms}
.rb-win .rb-cp-grid>:nth-child(n+7),.rb-win .rb-cp-rows>:nth-child(n+7){animation-delay:120ms}
@keyframes rb-cp-rise{from{opacity:0;transform:translateY(6px) scale(.97)}}
@media (prefers-reduced-motion:reduce){.rb-win .rb-crail-btn .ci svg,.rb-win .rb-cp-tile,.rb-win .rb-cp-row{animation:none!important;transition:none}}
.rb-win.rb-calm .rb-crail-btn .ci svg,.rb-win.rb-calm .rb-cp-tile,.rb-win.rb-calm .rb-cp-row{animation:none!important}
`;
