// 12-20 사이드바 C안 모양(crail.js). 깔끔한 무채색 바탕에 포인트 색 하나만: 지금 자리 아이콘·옅은 포인트 바탕·작은 표시 막대·가운데 찾기 단추.
// 리스 문법: 문서 head의 옛 화면 CSS(rb- 변수)만 쓰고, 판은 .rb-win 안 absolute. 넓고 좁음은 옛 창 틀과 같은 760px.
// 메뉴 위치 '왼쪽'(기본) = 아이콘 줄, '위쪽' = 옛 위쪽 바. 폰은 늘 아래 탭(.rb-cbar).
export var CRAIL_CSS = `
.rb-win{position:relative}
.rb-crail,.rb-cbar{display:none}
.rb-win .rb-crail-btn{position:relative;border:0;background:none;color:var(--rb-sub);cursor:pointer;font:inherit;-webkit-tap-highlight-color:transparent}
.rb-win .rb-crail-btn .ci{display:grid;place-items:center;border-radius:12px;transition:background .18s cubic-bezier(.2,.8,.2,1),color .18s cubic-bezier(.2,.8,.2,1)}
.rb-win .rb-crail-btn .ci svg{width:20px;height:20px}
.rb-win .rb-crail-btn .t{font-size:10.5px;font-weight:600;letter-spacing:-.01em;line-height:1.2;white-space:nowrap}
.rb-win .rb-crail-btn[aria-current=page]{color:var(--rb-text)}
.rb-win .rb-crail-btn[aria-current=page] .ci{background:color-mix(in srgb,var(--rb-acc-text) 15%,transparent);color:var(--rb-acc-text)}
.rb-win .rb-crail-btn[data-open] .ci{background:var(--rb-surf2);color:var(--rb-text)}
.rb-win .rb-crail-btn:focus-visible{outline:none}
.rb-win .rb-crail-btn:focus-visible .ci{box-shadow:0 0 0 2px var(--rb-acc-text)}

@media (min-width:761px){
  .rb-win.rb-lay-left .rb-navwrap,.rb-win.rb-lay-left .rb-morehost{display:none}
  .rb-win.rb-lay-left .rb-crail{display:flex;flex-direction:column;align-items:center;gap:4px;width:72px;flex:none;padding:12px 0;background:var(--rb-win);border-right:1px solid var(--rb-line2)}
  .rb-win .rb-crail .rb-crail-btn{width:60px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px 0 6px;border-radius:12px}
  .rb-win .rb-crail .rb-crail-btn .ci{width:42px;height:34px}
  .rb-win .rb-crail .rb-crail-btn[aria-current=page]::before{content:"";position:absolute;left:-6px;top:12px;width:3px;height:18px;border-radius:0 3px 3px 0;background:var(--rb-acc-text)}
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
  .rb-win .rb-cbar{display:flex;align-items:stretch;flex:none;height:62px;padding:0 6px env(safe-area-inset-bottom,0px);background:var(--rb-win);border-top:1px solid var(--rb-line2);position:relative;z-index:5}
  .rb-win .rb-cbar .rb-crail-btn{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:0}
  .rb-win .rb-cbar .rb-crail-btn .ci{width:46px;height:28px;border-radius:999px}
  .rb-win .rb-cbar .rb-crail-btn .t{font-size:11px}
  .rb-win .rb-cbar .rb-cbar-find{flex:none;width:68px}
  .rb-win .rb-cbar .rb-cbar-find .ci{width:50px;height:50px;margin-top:-22px;border-radius:999px;background:var(--rb-acc-a);color:var(--rb-on-acc);box-shadow:0 0 0 4px var(--rb-win),0 10px 22px -10px var(--rb-acc-a)}
  .rb-win .rb-cbar .rb-cbar-find .ci svg{width:22px;height:22px}
  .rb-win .rb-cbar .rb-cbar-find[data-open] .ci{background:var(--rb-acc-a);color:var(--rb-on-acc)}
  .rb-win .rb-cbar .rb-cbar-find .t{color:var(--rb-text)}
}

/* 가운데 판 */
.rb-win .rb-cpanel{position:absolute;inset:0;z-index:60;display:flex;justify-content:center;align-items:flex-start;padding:64px 24px 24px}
.rb-win .rb-cpanel[hidden]{display:none}
.rb-win .rb-cpanel-back{position:absolute;inset:0;background:rgba(8,8,10,.42);animation:rb-cp-fade .18s ease-out}
.rb-win[data-scheme=light] .rb-cpanel-back{background:rgba(20,20,24,.18)}
.rb-win .rb-cpanel-card{position:relative;display:flex;flex-direction:column;width:min(640px,100%);max-height:calc(100% - 40px);border-radius:18px;border:1px solid var(--rb-line);background:var(--rb-surf);box-shadow:0 24px 60px -18px rgba(0,0,0,.55);overflow:hidden;animation:rb-cp-in .22s cubic-bezier(.2,.9,.25,1)}
.rb-win .rb-cpanel-head{display:flex;align-items:center;gap:8px;padding:14px 12px 6px 18px}
.rb-win .rb-cpanel-title{flex:1;font-size:15px;font-weight:700;letter-spacing:-.01em;color:var(--rb-text)}
.rb-win .rb-cpanel-x{width:34px;height:34px;display:grid;place-items:center;border:0;border-radius:10px;background:none;color:var(--rb-sub);cursor:pointer}
.rb-win .rb-cpanel-find{order:-1;display:flex;align-items:center;gap:8px;margin:4px 14px 8px;height:44px;padding:0 14px;border-radius:12px;background:var(--rb-surf2);border:1px solid var(--rb-line2);color:var(--rb-mute)}
.rb-win .rb-cpanel-find:focus-within{border-color:var(--rb-acc-text);color:var(--rb-acc-text)}
.rb-win .rb-cpanel-input{flex:1;min-width:0;height:100%;border:0;outline:0;background:none;color:var(--rb-text);font:inherit;font-size:15px}
.rb-win .rb-cpanel-input::placeholder{color:var(--rb-mute)}
.rb-win .rb-cpanel-card>.rb-cpanel-head{order:-2}
.rb-win .rb-cpanel-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:6px 14px 16px;overflow-y:auto;overscroll-behavior:contain;min-height:0}
.rb-win .rb-cpanel[data-mode=find] .rb-cpanel-list{grid-template-columns:minmax(0,1fr);gap:2px}
.rb-win .rb-cp-item{display:flex;align-items:center;gap:12px;min-height:56px;padding:10px 12px;border:1px solid var(--rb-line2);border-radius:14px;background:none;color:var(--rb-text);text-align:left;font:inherit;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.rb-win .rb-cpanel[data-mode=find] .rb-cp-item{border-color:transparent;min-height:52px}
.rb-win .rb-cp-item .ci{flex:none;width:36px;height:36px;display:grid;place-items:center;border-radius:10px;background:var(--rb-surf2);color:var(--rb-sub)}
.rb-win .rb-cp-item .ci svg{width:18px;height:18px}
.rb-win .rb-cp-item .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.rb-win .rb-cp-item b{font-size:14px;font-weight:600;letter-spacing:-.01em}
.rb-win .rb-cp-item small{font-size:12px;line-height:1.35;color:var(--rb-mute);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.rb-win .rb-cp-item .wh{flex:none;max-width:40%;font-size:11.5px;color:var(--rb-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-win .rb-cp-item[aria-selected=true]{background:var(--rb-hover);border-color:var(--rb-line)}
.rb-win .rb-cp-item[aria-current=page]{border-color:color-mix(in srgb,var(--rb-acc-text) 45%,transparent)}
.rb-win .rb-cp-item[aria-current=page] .ci,.rb-win .rb-cp-item[aria-selected=true] .ci{background:color-mix(in srgb,var(--rb-acc-text) 15%,transparent);color:var(--rb-acc-text)}
.rb-win .rb-cp-item[aria-current=page] b::after{content:"지금";margin-left:6px;padding:1px 6px;border-radius:99px;font-size:10.5px;font-weight:700;vertical-align:1px;background:color-mix(in srgb,var(--rb-acc-text) 15%,transparent);color:var(--rb-acc-text)}
.rb-win .rb-cp-item:focus-visible{outline:2px solid var(--rb-acc-text);outline-offset:1px}
.rb-win .rb-cp-empty{grid-column:1/-1;padding:24px 8px;text-align:center;font-size:13px;color:var(--rb-mute)}
@keyframes rb-cp-fade{from{opacity:0}}
@keyframes rb-cp-in{from{opacity:0;transform:translateY(-6px) scale(.985)}}
@keyframes rb-cp-up{from{opacity:0;transform:translateY(18px)}}
@media (max-width:760px){
  .rb-win .rb-cpanel{padding:0;align-items:flex-end;bottom:calc(62px + env(safe-area-inset-bottom,0px))}
  .rb-win .rb-cpanel-card{width:100%;max-height:82%;border-radius:20px 20px 0 0;border-width:1px 0 0;box-shadow:0 -12px 40px -16px rgba(0,0,0,.5);animation:rb-cp-up .24s cubic-bezier(.2,.9,.25,1)}
  .rb-win .rb-cpanel-card::before{content:"";position:absolute;top:7px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:99px;background:var(--rb-line)}
  .rb-win .rb-cpanel-head{padding:18px 10px 4px 18px}
  .rb-win .rb-cpanel-list{grid-template-columns:minmax(0,1fr);gap:6px;padding:6px 12px 8px}
  .rb-win .rb-cpanel-find{order:3;margin:4px 12px 12px;height:48px}
  .rb-win .rb-cpanel-input{font-size:16px}
}
@media (max-width:760px) and (min-width:440px){.rb-win .rb-cpanel:not([data-mode=find]) .rb-cpanel-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (hover:hover){.rb-win .rb-cpanel-x:hover{background:var(--rb-hover);color:var(--rb-text)}.rb-win .rb-cp-item:hover{background:var(--rb-hover)}}
@media (prefers-reduced-motion:reduce){.rb-win .rb-cpanel-card,.rb-win .rb-cpanel-back{animation:none}}
.rb-win.rb-calm .rb-cpanel-card,.rb-win.rb-calm .rb-cpanel-back{animation:none}
`;
