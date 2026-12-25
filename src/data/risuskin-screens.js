// 리스 새 단장: 채팅 말고 나머지 화면 전부(설정·캐릭터 편집·홈·놀이터·알림과 창). 리스가 붙여 둔 이름표(risu-field 등)를 부품 단위로 갈아입힌다.
// 요소를 숨기거나 지우지 않는다: 자리·크기·모양만 바꾼다. 이름표가 사라지면 그 부분만 원래 모습으로 남는다.
const chev = (d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' fill='none' stroke='#000' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='${d}'/></svg>`)}")`;
export function screensCss({ day = false } = {}) {
  const PG = ".rs-setting-cont-4", SEG = `:is(.risu-seg,${".rs-setting-cont-4"} .flex.w-full.rounded-md.border:has(>button.flex-1))`, AREA = `:is(${PG},.setting-area)`, ROW = `${AREA} .flex.items-center:has(>.risu-check:first-child)`, Z = "#app :is(.bg-black\\/50,.bg-black\\/60):is(.absolute,.fixed)", CARD = `${Z}>:is(.bg-darkbg,.bg-bgcolor)`;
  const red = day ? "#b3261e" : "#ff9a94", mask = (d, s = 18) => `content:"";flex:none;width:${s}px;height:${s}px;background:currentColor;-webkit-mask:${chev(d)} center/contain no-repeat;mask:${chev(d)} center/contain no-repeat`, R = "m9 6 6 6-6 6", D = "m6 9 6 6 6-6", L = "m15 6-6 6 6 6";
  return `
/* ══ 공통 부품 ══ */
.risu-field{border:1px solid transparent!important;border-radius:14px!important;background-color:var(--dn-f)!important;box-shadow:none!important;transition:border-color .15s,background-color .15s!important}
.risu-field:is(input,select){min-height:44px;padding-left:16px!important;font-size:15px!important}.risu-field:is(:focus,:focus-within){border-color:color-mix(in srgb,var(--dn-ac) 60%,transparent)!important}
#app input::placeholder,#app textarea::placeholder{color:var(--dn-s);opacity:.8}div.risu-field textarea{padding:12px 16px!important;font-size:15px!important;line-height:1.6!important}div.risu-field:has(textarea) pre,div.risu-field .highlight{font-size:15px}
td .risu-field:is(input,select){min-height:36px;padding-left:8px!important}
@media(hover:none){#app :is(input:not([type=checkbox]):not([type=range]),textarea,select){font-size:16px!important}}   /* 아이폰이 칸을 누를 때 화면을 확대하지 않게 */
.risu-check-box{position:relative;width:46px!important;height:28px!important;min-width:46px!important;min-height:28px!important;border:0!important;border-radius:99px!important;background:var(--dn-hi)!important;transition:background-color .2s!important}
.risu-check-box>svg{display:none}.risu-check-box::after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.3);transition:transform .32s var(--dn-pop),width .15s,background-color .2s}
.risu-check>input:checked+.risu-check-box{background:var(--dn-ac)!important}.risu-check>input:checked+.risu-check-box::after{transform:translateX(18px);background:var(--dn-on)}
.risu-check:active .risu-check-box::after{width:26px}.risu-check:active>input:checked+.risu-check-box::after{transform:translateX(14px)}
:is(td,.risu-slider-toggle) .risu-check-box{zoom:.72}
.risu-btn{min-height:44px;padding:0 16px!important;border:0!important;border-radius:14px!important;background:var(--dn-r)!important;box-shadow:none!important;font-size:15px!important;font-weight:600;transition:transform .28s var(--dn-pop),background-color .15s!important}
.risu-btn:active{transform:scale(.97);transition-duration:.05s!important}.risu-btn-danger{background:color-mix(in srgb,${red} 16%,transparent)!important;color:${red}!important}.risu-btn-outlined{background:none!important;box-shadow:inset 0 0 0 1px var(--risu-theme-borderc)!important}.risu-btn.bg-bg-selected{background:var(--dn-hi)!important}
td .risu-btn{min-height:36px}
${SEG}{height:auto!important;min-height:48px!important;flex:none;padding:4px;gap:2px;border:0!important;border-radius:18px!important;background:var(--dn-r);scrollbar-width:none}
${SEG}>button{min-height:40px;padding:4px 10px!important;border:0!important;border-radius:14px!important;font-size:14px;font-weight:600;color:var(--dn-s);word-break:keep-all;transition:transform .28s var(--dn-pop),background-color .2s,color .2s}${SEG}>button:is(.bg-darkbutton,.bg-selected){background:var(--dn-hi)!important;color:var(--risu-theme-textcolor)}${SEG}>button:active{transform:scale(.96)}
.risu-seg-wrap{flex-wrap:wrap}.risu-seg-wrap>button{flex:1 1 auto}
#app .segmented-control-container{border:0;border-radius:18px;background:var(--dn-r);max-width:100%;overflow-x:auto;scrollbar-width:none}#app .segmented-indicator{border-radius:14px;background:var(--dn-hi);transition-timing-function:cubic-bezier(.3,1.25,.5,1)}#app .segmented-btn{min-height:40px;border-radius:14px;font-weight:600}#app .segmented-btn-active{color:var(--risu-theme-textcolor)}
.risu-slider{--risu-slider-fill:color-mix(in srgb,var(--dn-ac) 34%,var(--dn-r));--risu-slider-rest:var(--dn-r)}.risu-slider-track{height:44px!important;border:0!important;border-radius:14px!important;overflow:hidden;touch-action:pan-y}.risu-slider-track>span{font-weight:600;font-size:15px}.risu-slider-toggle{height:44px!important;border:0!important;padding:0 8px!important;margin-right:2px;border-radius:14px 4px 4px 14px!important;background:var(--dn-r)}.risu-slider-toggle+.risu-slider-track{border-radius:4px 14px 14px 4px!important}
:is(.risu-accordion-head,.risu-accordion-plain-head){display:flex!important;align-items:center;gap:8px;width:100%;min-height:48px;padding:0 16px!important;border:0!important;border-radius:16px!important;background:var(--dn-r)!important;font-size:15px!important;font-weight:600;text-align:left}:is(.risu-accordion-head,.risu-accordion-plain-head)::after{${mask(D)};margin-left:auto;color:var(--dn-s);transition:transform .3s var(--dn-out)}:is(.risu-accordion-head,.risu-accordion-plain-head)[aria-expanded=true]::after{transform:rotate(180deg)}
:is(.risu-accordion-body,.risu-accordion-plain-body){border:0!important;padding:8px 4px 16px!important;background:none!important;animation:dn-in .25s var(--dn-out)}@keyframes dn-in{from{opacity:0;transform:translateY(-6px)}}
.risu-icon-row{gap:0!important;margin-left:-8px}:is(.risu-icon-row,${PG}>.flex.mr-2)>button{width:44px;height:44px;margin:0!important;display:inline-flex;align-items:center;justify-content:center;border-radius:14px;transition:transform .28s var(--dn-pop),background-color .15s}:is(.risu-icon-row,${PG}>.flex.mr-2)>button:active{transform:scale(.88);background:var(--dn-hi)}
:is(.risu-panel,.risu-list){border:0!important;border-radius:18px!important;background:var(--dn-c)}.risu-panel :is(th,td){border-color:var(--risu-theme-borderc)!important}
.risu-icon-tile{border-radius:18px!important}.risu-token-count{font-size:12px;color:var(--dn-s)}
.risu-filter-chips>button{min-height:36px;border-radius:99px!important;background:var(--dn-r)!important;font-size:14px}.risu-filter-chips>button:is(.ring-1,.ring-3){background:var(--dn-hi)!important;box-shadow:none!important;font-weight:600}
.risu-search-bar{border-radius:16px!important;border:0!important;background:var(--dn-r)!important}
${AREA} .flex-col>.risu-check{min-height:52px;margin:8px 0 0!important;padding:0 16px;border-radius:16px;background:var(--dn-c);flex-direction:row-reverse;justify-content:space-between;gap:16px;font-size:15px}.setting-area .flex-col>.risu-check{background:var(--dn-r)}
/* 켜고 끄는 줄: 이름은 왼쪽, 스위치는 오른쪽, 이어지면 한 묶음 */
${ROW}{margin:12px 0 0!important;padding:0 16px;min-height:52px;border-radius:16px;background:var(--dn-c)}${ROW}>.risu-check:first-child{flex:1;min-width:0;min-height:52px;margin:0!important;flex-direction:row-reverse;justify-content:space-between;gap:16px;font-size:15px}
${ROW}+.flex.items-center:has(>.risu-check:first-child){margin-top:0!important;border-top:1px solid var(--risu-theme-borderc);border-top-left-radius:0;border-top-right-radius:0}${ROW}:has(+.flex.items-center>.risu-check:first-child){border-bottom-left-radius:0;border-bottom-right-radius:0}

/* ══ 설정 ══ */
.rs-setting-cont.setting-bg{background:linear-gradient(to right,var(--risu-theme-darkbg) 50%,var(--risu-theme-bgcolor) 50%)}
${PG}{padding:24px 32px calc(48px + env(safe-area-inset-bottom))!important;scrollbar-width:thin;scrollbar-color:var(--dn-hi) transparent;animation:dn-in .22s var(--dn-out)}
${PG}>h2:first-of-type{margin:4px 56px 20px 0!important;font-size:28px!important;line-height:1.25;letter-spacing:-.03em;font-weight:750}
${PG}>span.text-textcolor{margin:20px 0 8px 4px!important;font-size:14px;font-weight:600;color:var(--dn-s)}${PG}>.risu-seg+span.text-textcolor,${PG}>h2+span.text-textcolor{margin-top:4px!important}
${PG} .text-draculared.text-xs{display:block;margin:-8px 0 16px!important;font-size:13px!important;color:${red}!important}${PG}>h2.\\!mb-0+.text-draculared{margin-top:6px!important}
${PG}>.risu-field:is(.mb-4,.mb-6,.mb-8){margin-bottom:4px!important}${PG} .help{color:var(--dn-s);padding:4px}
.rs-setting-cont-2>button.absolute,.rs-setting-cont-3>button.absolute{top:20px!important;right:20px!important;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:var(--dn-r);color:var(--dn-s)!important;z-index:20;transition:transform .28s var(--dn-pop),background-color .15s}:is(.rs-setting-cont-2,.rs-setting-cont-3)>button.absolute:active{transform:scale(.88)}
:is(.rs-setting-cont-2,.rs-setting-cont-3)>button.absolute svg{display:none}:is(.rs-setting-cont-2,.rs-setting-cont-3)>button.absolute::after{${mask("M18 6 6 18M6 6l12 12", 20)}}
/* 줄줄이 놓인 버튼은 한 묶음 목록으로 */
${PG}>.risu-btn{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;margin:12px 0 0!important;border-radius:16px!important;background:var(--dn-c)!important;font-weight:500;text-align:left}${PG}>.risu-btn:not(.risu-btn-danger)::after{${mask(R, 16)};color:var(--dn-s)}
${PG}>.risu-btn+.risu-btn{margin-top:0!important;border-top:1px solid var(--risu-theme-borderc)!important;border-top-left-radius:0!important;border-top-right-radius:0!important}${PG}>.risu-btn:has(+.risu-btn){border-bottom-left-radius:0!important;border-bottom-right-radius:0!important}${PG}>.risu-btn-danger{color:${red}!important}
${AREA} button.drop-shadow-lg{filter:none;justify-content:space-between;gap:12px;min-height:52px;margin:0 0 8px!important;padding:0 16px!important;border:0!important;border-radius:16px!important;background:var(--dn-r)!important;font-size:15px;font-weight:600;text-align:left}${AREA} button.drop-shadow-lg::after{${mask(R, 16)};color:var(--dn-s)}
/* 목록 줄 안의 그림 버튼: 누를 자리를 넓힌다 */
:is(${PG} :is(.risu-panel,.contain),${CARD}) button:has(>svg:only-child):not(.risu-btn):not(.help){min-width:40px;min-height:40px;display:inline-grid;place-items:center;margin:0!important;border-radius:12px}${PG} .risu-panel{padding:8px 16px!important}
${PG} button:is(.bg-selected,.bg-darkbutton).rounded-md:not(.h-7){min-height:44px;padding:0 16px!important;border-radius:14px!important;background:var(--dn-r)!important;font-weight:600}
/* 상자들 */
${PG} :is(.rounded-md,.rounded-lg):is(.border,.border-1):is(.border-darkborderc,.border-selected):not(.risu-seg):not(:has(>button.flex-1)):not(.risu-btn):not(input):not(button):not(.risu-field){border-color:transparent!important;border-radius:20px!important;background-color:var(--dn-c)}
${PG} .rounded-md.bg-darkbg{border-radius:20px!important}${PG} button:has(>.palette-wheel){border:0!important;border-radius:18px!important;background:var(--dn-c);transition:transform .28s var(--dn-pop),box-shadow .2s}${PG} button:has(>.palette-wheel):active{transform:scale(.95)}${PG} button.border-borderc:has(>.palette-wheel){box-shadow:0 0 0 2px var(--dn-ac)}
${PG} button.h-7{height:36px!important;min-width:44px;border-radius:12px!important;font-size:13px}${PG} input.h-7{height:36px!important;width:76px!important;font-size:14px!important;border:0;border-radius:12px;background:var(--dn-r);text-align:center}${PG} button.h-7.bg-selected{background:var(--dn-hi)!important}
${PG} :is(.h-20.w-20,.h-28.w-28).rounded-md{border-radius:22px!important;box-shadow:none!important}${PG} .ring-3{--tw-ring-color:var(--dn-ac)!important}${PG} :is(button.rounded-full.border){border-style:dashed;color:var(--dn-s)!important}

/* ══ 캐릭터 편집 ══ */
.risu-charconfig-title,.setting-area h2{font-size:20px!important;letter-spacing:-.02em;margin:8px 0 12px!important}.setting-area span.text-textcolor:not(.risu-chat-row span):not(label span):not(button span){font-size:14px;font-weight:600;color:var(--dn-s)}.setting-area .risu-field{margin-bottom:4px}.setting-area .risu-field.mt-2{margin-top:6px!important}.setting-area .risu-panel{background:var(--dn-r);--dn-f:var(--dn-c)}.setting-area ${"."}flex.items-center:has(>.risu-check:first-child){background:var(--dn-r)}

/* ══ 창·알림: PC는 가운데, 폰은 아래에서 ══ */
${Z}{animation:dn-fade .18s}@keyframes dn-fade{from{opacity:0}}
${CARD}{border:1px solid var(--risu-theme-borderc)!important;border-radius:26px!important;background:var(--dn-c)!important;box-shadow:0 30px 80px -20px rgba(0,0,0,.6);scrollbar-width:thin;animation:dn-up .34s var(--dn-pop)}@keyframes dn-up{from{opacity:0;transform:scale(.94) translateY(12px)}}
${Z}.z-1100>.bg-darkbg{padding:24px!important;min-width:min(340px,calc(100vw - 24px))}${Z}.z-1100 h2{width:auto!important;margin:0 0 8px!important;font-size:19px;font-weight:700;letter-spacing:-.02em;color:var(--risu-theme-textcolor)!important}
${Z}.z-1100 span.text-gray-300{font-size:15px;line-height:1.6}${Z} .risu-btn{background:var(--dn-r)!important}${Z}.z-1100 .bg-darkbg>.risu-btn+.risu-btn{margin-top:8px!important}
${Z}.z-1100 .flex.gap-2.w-full>.risu-btn:first-child:not(:last-child),${Z}.z-1100 .bg-darkbg>:is(span,input)+.risu-btn:last-child{background:var(--dn-ac)!important;color:var(--dn-on)!important}
${Z}.z-1100 button.border:not(.risu-btn){border:0!important;border-radius:18px!important;background:var(--dn-r);padding:16px 20px!important;text-align:left;transition:transform .28s var(--dn-pop),background-color .15s}${Z}.z-1100 button.border:not(.risu-btn):active{transform:scale(.98)}
${CARD} button.bg-selected{border-radius:14px}${CARD} button.rounded.text-xs{min-height:36px;padding:0 12px!important;border-radius:99px;font-size:13px;background:var(--dn-r);color:var(--dn-s)}${CARD} button.rounded.text-xs[class*="text-textcolor/90"]{background:var(--dn-ac);color:var(--dn-on)!important}
@media(max-width:640px){${Z}:has(>:is(.bg-darkbg,.bg-bgcolor)){align-items:flex-end!important}${Z}.flex-col:has(>.bg-darkbg){align-items:center!important;justify-content:flex-end!important}${CARD}{width:calc(100vw - 24px)!important;max-width:calc(100vw - 24px)!important;min-width:0!important;max-height:calc(100dvh - 48px)!important;margin:0 auto calc(12px + env(safe-area-inset-bottom))!important;animation:dn-sheet .36s cubic-bezier(.3,1.2,.5,1)}}@keyframes dn-sheet{from{transform:translateY(60px);opacity:0}}

/* ══ 홈·놀이터 ══ */
.risu-home-section{font-size:20px!important;letter-spacing:-.02em}.risu-home .border-t-selected{border-color:transparent!important;margin:8px 0!important}.risu-home :is(.risu-card,.rounded-md.bg-darkbg,.rounded-lg){border:0!important;border-radius:22px!important}
.risu-card{border:0!important;border-radius:22px!important;background:var(--dn-c)!important;transition:transform .3s var(--dn-pop),background-color .15s}button.risu-card:active{transform:scale(.97)}
.risu-main-stage .grid>button.bg-darkbg,.risu-main-stage .grid>button.risu-card{border-radius:20px!important;min-height:64px;padding:16px 20px!important;transition:transform .3s var(--dn-pop),background-color .15s}.risu-main-stage .grid>button.bg-darkbg:not(.risu-card){display:flex;align-items:flex-start;justify-content:center;text-align:left}.risu-main-stage .grid>button.bg-darkbg:active{transform:scale(.97)}.risu-main-stage .grid>button.bg-darkbg :is(h1,h2){font-size:17px!important;font-weight:600}
.risu-main-stage :not(.risu-home)>h2.text-4xl{letter-spacing:-.04em;font-size:30px!important}
@media(hover:hover){.risu-btn:hover,.risu-accordion-head:hover,:is(.risu-icon-row,${PG}>.flex.mr-2)>button:hover,button.risu-card:hover,.risu-main-stage .grid>button.bg-darkbg:hover,${Z}.z-1100 button.border:not(.risu-btn):hover,${AREA} button.drop-shadow-lg:hover,.rs-setting-cont-2>button.absolute:hover{background:var(--dn-hi)!important}.risu-btn-danger:hover{background:color-mix(in srgb,${red} 26%,transparent)!important}}

/* 정해진 색으로 칠해진 글과 바탕도 고른 색을 따라간다(낮 색에서 안 보이던 글) */
#app :is(.text-gray-100,.text-gray-200,.text-gray-300,.text-zinc-100,.text-zinc-200,.text-zinc-300){color:var(--risu-theme-textcolor)!important}#app :is(.text-gray-400,.text-gray-500,.text-zinc-400,.text-zinc-500){color:var(--dn-s)!important}#app :is(.bg-zinc-900,.bg-zinc-950){background-color:var(--dn-c)!important}#app :is(.bg-zinc-800,.bg-zinc-700){background-color:var(--dn-r)!important}#app :is(.border-zinc-700,.border-zinc-800){border-color:var(--risu-theme-borderc)!important}

@media(max-width:1024px){.risu-main-stage .overflow-y-auto:not(.default-chat-screen):not(textarea){padding-bottom:calc(88px + env(safe-area-inset-bottom))!important}}   /* 아래에 뜬 버튼에 마지막 줄이 가리지 않게 */
#app :is(.text-textcolor\\/30,.text-textcolor\\/40,.text-textcolor\\/50,.text-textcolor2){color:var(--dn-s)!important}#app :is(.text-red-300,.text-red-400,.text-red-500){color:${red}!important}#app .bg-slate-700{color:#fff}#app :is(.text-blue-300,.text-blue-400,.text-blue-500){color:${day ? "#2f5fb3" : "#8fb8ff"}!important}${CARD} .bg-selected .text-textcolor2{color:var(--risu-theme-textcolor)!important}
${PG} .border-red-500{border:0!important;border-radius:18px!important;background:color-mix(in srgb,${red} 12%,transparent);color:${red}!important}
/* ══ 폰 ══ */
@media(max-width:699px){
.rs-setting-cont-3{padding:16px 16px calc(32px + env(safe-area-inset-bottom))!important}.rs-setting-cont-3>button.flex{min-height:52px;font-size:16px;color:var(--risu-theme-textcolor)!important}.rs-setting-cont-3>button.flex::after{${mask(R, 16)};margin-left:auto;color:var(--dn-s)}
.rs-setting-cont-2>button.absolute{left:8px!important;right:auto!important;top:12px!important;background:none!important;color:var(--risu-theme-textcolor)!important}.rs-setting-cont-2>button.absolute::after{${mask(L, 26)}}   /* 폰에서 이 버튼은 '닫기'가 아니라 '뒤로'다 */
${PG}{padding:12px 16px calc(40px + env(safe-area-inset-bottom))!important;animation:dn-right .3s var(--dn-out)}${PG}>h2:first-of-type{margin:4px 0 20px 40px!important;font-size:22px!important;line-height:36px}
.rs-setting-cont-2:has(${PG}>h2 button)>button.absolute{left:auto!important;right:8px!important}.rs-setting-cont-2:has(${PG}>h2 button)>button.absolute::after{${mask("M18 6 6 18M6 6l12 12", 20)}}${PG}>h2:first-of-type:has(button){margin-left:0!important}   /* 안쪽에 이미 뒤로 버튼이 있는 화면 */
}@keyframes dn-right{from{transform:translateX(32px);opacity:0}}
`;
}
