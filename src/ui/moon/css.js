// '달' 디자인의 모양(12-23, 사용자가 고른 견본). 바깥은 밤하늘, 안은 흰 종이. 이전 화면(.rb-moon 없음)에는 닿지 않는다.
//   리스 문법: 문서 head의 옛 화면 CSS만, 창(.rb-win) 안 absolute. 넓고 좁음은 창 틀과 같은 760px.
const M = ".rb-win.rb-moon";
const W = `${M}:not([data-dk-old])`;
export var MOON_CSS = `
.rb-win:not(.rb-moon) :is(.rb-mside,.rb-mbar,.rb-mhero,.rb-mfold){display:none!important}
${M}{border:0;border-radius:26px;background:radial-gradient(120% 90% at 82% 0,var(--sky4) 0,transparent 46%),linear-gradient(100deg,var(--sky0),var(--sky1) 34%,var(--sky2) 78%,var(--sky3));letter-spacing:-.012em;--rb-r1:14px;--rb-r2:18px;--rb-r3:22px;--rb-r4:28px}
${M} :is(.rb-crail,.rb-cbar,.rb-navwrap,.rb-tabbar,.rb-morehost){display:none!important}
${M}.rb-lay-top .rb-mside{display:none}
.rb-win:not(.rb-moon) #rb-quick{display:none}

/* 맨 위 줄: 밤하늘 위 유리 알약 */
${M} .rb-head{height:64px;padding:0 20px 0 24px;gap:8px;background:none;border:0;color:#fff;position:relative;z-index:3}
${M} .rb-brand{padding:4px 6px 4px 0;gap:12px;color:#fff}${M} .rb-brand b{font-size:16px;font-weight:600;color:#fff}
${M} .rb-rune-logo{width:34px;height:34px;border-radius:12px;box-shadow:0 0 0 1px rgba(255,255,255,.18)}
${M} .rb-head .rb-icon-btn,${M} .rb-head .rb-btn,${M} .rb-mfold{height:44px;min-height:44px;border-radius:22px;border:0;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);color:#fff;transition:transform .35s var(--pop),background .2s}
${M} .rb-head .rb-icon-btn{width:44px}${M} .rb-head .rb-btn{padding:0 16px;font-size:14px;font-weight:500}
${M} .rb-head .rb-btn.rb-updbtn{background:var(--gold);color:#241c08;box-shadow:none;font-weight:600}
${M} .rb-mfold{order:-1;width:44px;flex:none;display:grid;place-items:center;cursor:pointer;background:none;box-shadow:none;margin-left:-2px}
${M} .rb-mfold i{width:18px;height:14px;border-radius:4px;box-shadow:inset 0 0 0 1.7px rgba(255,255,255,.72);position:relative}${M} .rb-mfold i::after{content:"";position:absolute;left:5px;top:0;bottom:0;width:1.7px;background:rgba(255,255,255,.72)}
@media (hover:hover){${M} .rb-head :is(.rb-icon-btn,.rb-btn):hover,${M} .rb-mfold:hover{background:rgba(255,255,255,.18);color:#fff}${M} .rb-head .rb-btn.rb-updbtn:hover{background:var(--gold);color:#241c08;filter:brightness(1.05)}}
${M} .rb-head :is(.rb-icon-btn,.rb-btn):active{transform:scale(.93)}

/* 머리: 큰 제목 + 달 */
${M} .rb-col{position:relative}
${M} .rb-pagehead{display:block;padding:0 48px;min-height:158px;color:#fff;flex:none;transition:min-height .4s var(--out),padding .4s var(--out)}
${M} .rb-ph-text{display:none}
${M} .rb-mhero{display:flex;align-items:flex-start;gap:24px;min-height:158px;transition:min-height .4s var(--out)}
${M} .rb-mhero .tx{flex:1;min-width:0;padding-top:8px;position:relative;z-index:1}
${M} .rb-mback{display:inline-flex;align-items:center;gap:4px;min-height:30px;margin:0 0 2px;padding:0;border:0;background:none;color:var(--nsub);font:inherit;font-size:15px;cursor:pointer}${M} .rb-mback[hidden]{display:none}${M} .rb-mback:disabled{cursor:default}
${M} .rb-mtitle{margin:0;font-size:40px;font-weight:600;line-height:1.16;letter-spacing:-.045em;color:#fff;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;transform-origin:0 50%;transition:font-size .4s var(--out)}
${M} .rb-msub{margin:8px 0 0;font-size:15px;line-height:1.5;color:var(--nsub);max-width:34em;text-wrap:pretty}${M} .rb-msub b{color:#fff;font-weight:600}
${M} .rb-macts{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}${M} .rb-macts[hidden]{display:none}
${M} .rb-macts button{display:inline-flex;align-items:center;gap:7px;height:48px;padding:0 20px;border:0;border-radius:24px;background:linear-gradient(180deg,#fffaf0,#efe2c4);color:#20222e;font:inherit;font-size:15px;font-weight:600;cursor:pointer;box-shadow:0 14px 28px -14px rgba(0,0,0,.6);transition:transform .35s var(--pop)}
${M} .rb-macts button.ic{width:48px;padding:0;justify-content:center}
${M} .rb-mart b.f{display:grid;place-items:center;font-size:64px;font-weight:500;color:#fff}
${M} .rb-macts button.ghost{background:rgba(255,255,255,.13);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}${M} .rb-macts button:active{transform:scale(.95)}
${M} .rb-mart{position:relative;flex:none;width:112px;height:112px;margin:6px 34px 0 0}
${M} .rb-mart .m{position:absolute;inset:0;width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 62% 38%,var(--sky3),var(--sky1) 58%,var(--sky0));box-shadow:0 0 60px -6px rgba(236,217,174,.28),0 18px 40px -18px rgba(0,0,0,.6)}
${M} .rb-mart .f{position:absolute;inset:13%;width:74%;height:74%;border-radius:50%;object-fit:cover;object-position:50% 12%;box-shadow:0 0 0 2px rgba(255,255,255,.14)}
${M} .rb-mart i{position:absolute;left:50%;top:50%;border-radius:50%;border:1px solid rgba(255,255,255,.09);pointer-events:none;translate:-50% -50%}${M} .rb-mart .o1{width:230px;height:230px}${M} .rb-mart .o2{width:380px;height:380px;border-color:rgba(255,255,255,.055)}
${M} .rb-mhero.big,${M} .rb-pagehead:has(>.rb-mhero.big){min-height:204px}${M} .rb-mhero.big .rb-mart{width:158px;height:158px}
@keyframes rbm-moon{from{opacity:0;transform:translateY(22px) rotate(-14deg) scale(.9)}}
@keyframes rbm-title{from{opacity:0;transform:translateY(10px)}}
${M} .rb-mart .m,${M} .rb-mart .f{animation:rbm-moon .7s var(--pop) both}${M} .rb-main[data-r2-enter]{animation:none}
/* 목록 화면의 찾기 칸은 종이 맨 위, 나머지 화면은 하늘 오른쪽 아래에 설명 버튼만 */
${M} #rb-find-btn{display:none}
${M} .rb-ph-tools{display:flex;margin:0 -36px 0 -48px;padding:20px 48px 4px;gap:10px;background:var(--paper);border-radius:30px 30px 0 0;position:relative;z-index:2;width:auto}
${M}:not(.rb-nosearch) .rb-main{border-radius:0}
${M} .rb-ph-tools .rb-search{flex:1;max-width:none;width:auto;height:48px;border-radius:24px;padding:0 18px;background:var(--low);border:0;box-shadow:inset 0 0 0 1px var(--line);color:var(--sub)}
${M} .rb-ph-tools .rb-search input{color:var(--ink);font-size:16px}${M} .rb-ph-tools .rb-search input::placeholder{color:var(--mute,var(--sub))}${M} .rb-ph-tools .rb-search .rb-kbd{display:none}
${M} .rb-ph-tools .rb-icon-btn.boxed{width:48px;height:48px;border-radius:24px;border:0;background:var(--low);color:var(--sub)}
${M}.rb-nosearch .rb-ph-tools{position:absolute;right:48px;bottom:18px;margin:0;padding:0;background:none}
${M}.rb-nosearch .rb-ph-tools .rb-icon-btn.boxed{width:40px;height:40px;background:none;color:var(--nsub)}

/* 종이 */
${M} .rb-main{background:var(--paper);border-radius:30px 30px 0 0;margin-right:12px;position:relative;z-index:1;overflow-x:clip;scrollbar-color:var(--low2) transparent}
${M} .rb-main>[data-dusk-kit]{border-radius:30px 30px 0 0!important}
${M} .rb-detail{background:var(--paper);border:0;box-shadow:-1px 0 0 var(--line);border-radius:30px 0 0 0;margin-top:0}
/* 내려 읽으면 머리가 접힌다 */
${M}.rb-mshut .rb-pagehead,${M}.rb-mshut .rb-mhero{min-height:62px}
${M}.rb-mshut .rb-mtitle{font-size:24px;-webkit-line-clamp:1}${M}.rb-mshut :is(.rb-mback,.rb-msub,.rb-macts){display:none}${M}.rb-mshut .rb-mhero .tx{padding-top:12px}
${M}.rb-mshut .rb-mart{width:44px;height:44px;margin-top:6px}${M}.rb-mshut .rb-mart i{display:none}${M}.rb-mshut.rb-nosearch .rb-ph-tools{bottom:10px;right:112px}
${M} .rb-mart{transition:width .4s var(--out),height .4s var(--out)}

/* PC 왼쪽 메뉴 */
@media (min-width:761px){
  ${M} .rb-mbar{display:none}
  ${M} .rb-mside{position:relative;flex:none;width:256px;display:flex;flex-direction:column;gap:4px;padding:4px 16px 18px;overflow:hidden auto;scrollbar-width:none;transition:width .34s var(--out)}
  ${M} .rb-mside::-webkit-scrollbar{display:none}
  ${M} .rb-mn{position:relative;z-index:1;flex:none;display:flex;align-items:center;gap:14px;height:48px;padding:0 14px 0 6px;border:0;border-radius:24px;background:none;color:rgba(255,255,255,.78);font:inherit;font-size:16px;font-weight:500;text-align:left;cursor:pointer;transition:color .15s,transform .35s var(--pop)}
  ${M} .rb-mn:hover{color:#fff}${M} .rb-mn:active{transform:scale(.97)}
  ${M} .rb-mn .ci{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex:none;transition:background .25s,color .2s}
  ${M} .rb-mn[aria-current]{color:#fff;font-weight:600}${M} .rb-mn[aria-current] .ci{background:radial-gradient(circle at 34% 30%,#fff8e6,#ecd9ae 62%,#cfb882);color:#2a2410;box-shadow:0 6px 16px -6px rgba(0,0,0,.6)}
  ${M} .rb-mn.find{height:44px;margin-bottom:12px;background:rgba(3,6,20,.28);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);font-size:15px}${M} .rb-mn.find .ci svg{width:19px;height:19px}${M} .rb-mn kbd{margin-left:auto;font:500 12px/1 ui-rounded,-apple-system,sans-serif;color:rgba(255,255,255,.62)}
  ${M} .rb-mn-pill{position:absolute;left:0;top:0;border-radius:24px;background:linear-gradient(90deg,rgba(255,255,255,.16),rgba(255,255,255,.05));box-shadow:inset 0 0 0 1px rgba(255,255,255,.09);transition:transform .42s var(--pop),opacity .2s,height .3s}
  ${M} .rb-mn-kids{position:relative;flex:none;margin:2px 0 10px 23px;padding-left:20px}${M} .rb-mn-kids[hidden]{display:none}
  ${M} .rb-mn-kids::before{content:"";position:absolute;left:0;top:8px;bottom:8px;width:1px;background:linear-gradient(180deg,transparent,rgba(255,255,255,.2) 12%,rgba(255,255,255,.2) 88%,transparent)}
  ${M} .rb-mn-kids button{position:relative;display:flex;align-items:center;gap:8px;width:100%;min-height:36px;padding:6px 8px;border:0;border-radius:12px;background:none;color:rgba(255,255,255,.74);font:inherit;font-size:14.5px;line-height:1.3;text-align:left;cursor:pointer;transition:color .15s,transform .3s var(--pop);animation:rbm-title .36s var(--out) both}
  ${M} .rb-mn-kids button span{min-width:0;word-break:keep-all}${M} .rb-mn-kids button:hover{color:#fff}${M} .rb-mn-kids button:active{transform:translateX(3px)}
  ${M} .rb-mn-kids button[aria-current]{color:#fff;font-weight:600}${M} .rb-mn-kids button[aria-current]::before{content:"";position:absolute;left:-24px;top:50%;width:9px;height:9px;margin-top:-4.5px;border-radius:50%;background:var(--gold);box-shadow:0 0 0 4px var(--sky1),0 0 14px 2px rgba(236,217,174,.5)}
  ${M} .rb-mn-kids .get{color:rgba(255,255,255,.6)}${M} .rb-mn-kids em{margin-left:auto;font-style:normal;font-size:12.5px;color:var(--gold);white-space:nowrap}
  ${M}.rb-mnarrow .rb-mside{width:88px;padding:4px 0 16px;align-items:center}${M}.rb-mnarrow .rb-mn{flex-direction:column;justify-content:center;gap:4px;width:76px;height:68px;padding:0;font-size:13px;border-radius:22px}${M}.rb-mnarrow .rb-mn.find{background:none;box-shadow:none}${M}.rb-mnarrow .rb-mn kbd{display:none}${M}.rb-mnarrow .rb-mn-pill{border-radius:22px}
}
${M} .rb-mn:focus-visible,${M} .rb-mn-kids button:focus-visible,${M} .rb-mback:focus-visible,${M} .rb-macts button:focus-visible,${M} .rb-mfold:focus-visible,${M} .rb-head button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
@keyframes rbm-pop{0%{transform:scale(.8)}60%{transform:scale(1.12)}}
${M} .rb-mn.pop .ci{animation:rbm-pop .44s var(--pop)}

/* 폰: 머리는 낮게, 아래는 떠 있는 알약과 둥근 찾기 */
@media (max-width:760px){
  ${M}{border-radius:0;background:radial-gradient(130% 34% at 86% 0,var(--sky4) 0,transparent 70%),linear-gradient(180deg,var(--sky1),var(--sky2) 24%,var(--sky3) 60%)}
  ${M} .rb-mside,${M} .rb-mfold{display:none}
  ${M} .rb-head{height:56px;padding:0 12px 0 20px;gap:6px}${M} .rb-brand>span:not(.rb-rune-logo){display:none}
  ${M} .rb-head .rb-btn.rb-updbtn{padding:0 14px;width:auto}
  ${M} .rb-pagehead{padding:0 22px;min-height:112px}${M} .rb-mhero{min-height:112px;gap:12px}${M} .rb-mhero .tx{padding-top:2px}
  ${M} .rb-mtitle{font-size:34px}${M} .rb-msub{margin-top:6px;font-size:14.5px;line-height:1.45}
  ${M} .rb-mart{width:76px;height:76px;margin:4px 4px 0 0}${M} .rb-mart .o1{width:150px;height:150px}${M} .rb-mart .o2{width:250px;height:250px}
  ${M} .rb-mhero.big,${M} .rb-pagehead:has(>.rb-mhero.big){min-height:172px}${M} .rb-mhero.big .rb-mart{width:118px;height:118px}
  ${M} .rb-main{margin-right:0;border-radius:28px 28px 0 0}${M} .rb-main>[data-dusk-kit]{border-radius:28px 28px 0 0!important}
${M} .rb-ph-tools{margin:0 -22px;padding:18px 22px 2px;border-radius:28px 28px 0 0}${M}.rb-nosearch .rb-ph-tools{right:14px;bottom:4px;width:auto}
  ${M}.rb-mshut .rb-pagehead,${M}.rb-mshut .rb-mhero{min-height:46px}${M}.rb-mshut .rb-mtitle{font-size:20px}${M}.rb-mshut .rb-mhero .tx{padding-top:4px}${M}.rb-mshut .rb-mart{width:34px;height:34px;margin-top:0}${M}.rb-mshut.rb-nosearch .rb-ph-tools{right:56px;bottom:2px}
  ${M} .rb-mbar{position:absolute;z-index:58;left:14px;right:14px;bottom:max(14px,env(safe-area-inset-bottom,0px));display:flex;gap:10px;max-width:500px;margin:0 auto;pointer-events:none}
  ${M} .rb-mbar .in,${M} .rb-mbar .find{pointer-events:auto;height:64px;border:0;border-radius:32px;background:color-mix(in srgb,var(--paper) 90%,transparent);-webkit-backdrop-filter:blur(18px) saturate(1.7);backdrop-filter:blur(18px) saturate(1.7);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--paper) 60%,transparent),0 0 0 .5px rgba(12,18,44,.16),0 16px 34px -14px rgba(12,18,44,.4),0 3px 10px -4px rgba(12,18,44,.16)}
  ${M} .rb-mbar .in{position:relative;flex:1;min-width:0;display:flex;padding:5px}
  ${M} .rb-mbar .rb-mn{position:relative;z-index:1;flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border:0;border-radius:27px;background:none;color:var(--sub);font:inherit;font-size:12px;font-weight:500;cursor:pointer;transition:transform .35s var(--pop),color .2s}
  ${M} .rb-mbar .rb-mn .ci{display:grid;place-items:center;height:24px}${M} .rb-mbar .rb-mn:active{transform:scale(.93)}
  ${M} .rb-mbar .rb-mn[aria-current]{color:var(--blue);font-weight:600}
  ${M} .rb-mbar .find{flex:none;width:64px;color:var(--ink)}${M} .rb-mbar .find .t{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}${M} .rb-mbar .find .ci svg{width:23px;height:23px}
  ${M} .rb-mn-pill{position:absolute;z-index:0;left:0;top:0;border-radius:27px;background:color-mix(in srgb,var(--fill) 13%,transparent);transition:transform .46s var(--pop),width .3s,opacity .2s}
  ${M}[data-scheme=dark] .rb-mbar .in,${M}[data-scheme=dark] .rb-mbar .find{background:color-mix(in srgb,color-mix(in srgb,var(--paper) 86%,#fff) 92%,transparent);box-shadow:inset 0 0 0 1px rgba(255,255,255,.09),0 16px 34px -14px rgba(0,0,0,.75)}
  ${M}[data-scheme=dark] .rb-mn-pill{background:color-mix(in srgb,var(--fill) 36%,transparent)}${M}[data-scheme=dark] .rb-mbar .rb-mn[aria-current]{color:color-mix(in srgb,var(--blue) 60%,#fff)}
  ${M} .rb-main>:last-child{margin-bottom:96px}
  ${M}:is(:has(>.rb-modal),:has(>.rb-full),:has(>.rb-lightbox),:has(>.rb-bsheet-back)) .rb-mbar{visibility:hidden}
  ${M} .rb-cpanel{bottom:0;z-index:62}${M} .rb-cpanel-card{padding-bottom:env(safe-area-inset-bottom,0px)}
}
${M}.rb-lite .rb-mbar :is(.in,.find){background:var(--paper);-webkit-backdrop-filter:none;backdrop-filter:none}
@media (prefers-reduced-transparency:reduce){${M} .rb-mbar :is(.in,.find){background:var(--paper);-webkit-backdrop-filter:none;backdrop-filter:none}}

/* 부품: 버튼, 스위치(달), 칸, 줄, 창 */
${W} .rb-main{font-size:15px}
${W} .rb-phead[data-dup]{display:none}${W} .rb-phead[data-dup]:has(.sw){display:flex}${W} .rb-phead[data-dup]:has(.sw)>:not(.sw){display:none}
.rb-lookpic{height:92px!important;border-radius:16px;overflow:hidden;position:relative;display:flex;gap:5px;padding:0!important}
.rb-lookpic.n{background:radial-gradient(90% 100% at 90% 0,#3c6fd8,transparent 70%),linear-gradient(120deg,#0f1436,#1c2b6e)}.rb-lookpic.n img{position:absolute;right:12px;top:9px;width:34px;height:34px}.rb-lookpic.n .p{position:absolute;left:20%;right:8px;top:52px;bottom:0;border-radius:12px 12px 0 0;background:#fff!important}
.rb-lookpic.o{background:#f1f2f5;padding:10px!important}.rb-lookpic.o .s{width:16px;border-radius:6px;background:#dfe2e9!important}.rb-lookpic.o .c{flex:1;border-radius:8px;background:#fff!important;box-shadow:0 0 0 1px #dfe2e9}
${W} .rb-btn:where(:not(.rb-head *)){border:0;background:var(--low);box-shadow:none;font-weight:500;font-size:15px;color:var(--ink)}${W} .rb-btn.sm,${W} .rb-btn.s{font-size:14px}
${W} .rb-btn.primary{background:var(--fill);color:var(--onf);font-weight:600;box-shadow:0 12px 24px -14px var(--fill)}${W} .rb-btn.soft{background:color-mix(in srgb,var(--fill) 12%,transparent);color:var(--blue)}${W} .rb-btn.ghost{background:none;color:var(--sub)}${W} .rb-btn.danger{background:color-mix(in srgb,var(--danger) 10%,transparent);color:var(--danger)}
${W} .rb-chip{border:0;background:var(--low);font-size:14px;color:var(--ink)}${W} .rb-chip[aria-pressed=true],${W} .rb-chip[aria-checked=true],${W} .rb-chip[aria-selected=true]{background:var(--fill);color:var(--onf);font-weight:600}
${W} .rb-switch{width:54px;height:32px;border:0;background:var(--off);box-shadow:inset 0 1px 3px rgba(0,0,0,.18)!important}${W} .rb-switch::after{content:""!important}
${W} .rb-switch[aria-checked=true]{background:var(--trk)}
${W} .rb-switch::before{content:"";position:absolute;left:4px;top:4px;width:24px;height:24px;margin:0;border-radius:50%;transform:none;background:radial-gradient(circle at 70% 34%,var(--offk) 0 56%,transparent 58%),#f7ecd0;box-shadow:0 2px 6px rgba(0,0,0,.28);transition:transform .42s var(--pop),background .25s}
${W} .rb-switch[aria-checked=true]::before{transform:translateX(22px);background:radial-gradient(circle at 34% 30%,#fffdf6,#f3e4bd 58%,#dcc48e)}
${W} .rb-switch>*{display:none}
${W} .rb-seg{border:0;background:var(--low);padding:4px}${W} .rb-seg button{font-size:14.5px;color:var(--sub)}${W} .rb-seg button[aria-checked=true],${W} .rb-seg button[aria-selected=true]{background:var(--paper);color:var(--ink);font-weight:600;box-shadow:0 1px 2px rgba(10,14,30,.08),0 6px 16px -8px rgba(10,14,30,.24)}
${W} .rb-input,${W} select.rb-input,${W} textarea.rb-input{border:0;background:var(--low);box-shadow:inset 0 0 0 1px var(--line);font-size:15px;color:var(--ink)}${W} .rb-input:focus,${W} .rb-input:focus-visible{box-shadow:inset 0 0 0 2px var(--blue)}
${W} .rb-card,${W} .rb-card.bordered,${W} .rb-pcard,${W} .rb-status{border:0;box-shadow:none;background:var(--low)}${W} .rb-card .rb-card,${W} .rb-modal .rb-card{background:var(--paper)}
${W} .rb-card .rb-btn:not(.primary,.soft,.ghost,.danger),${W} .rb-status .rb-btn:not(.primary,.soft,.ghost,.danger){background:var(--paper);box-shadow:inset 0 0 0 1px var(--line)}
${W} .rb-list:not(.rb-chargal) .rb-row,${W} .rb-modsw-body .rb-list .rb-row,${W} .rb-plugins .rb-row{border:0;border-radius:0;box-shadow:none;background:none;margin:0;border-top:1px solid var(--line)}${W} .rb-list:not(.rb-chargal)>.rb-row:first-child,${W} .rb-plugins .rb-plcat-b>.rb-row:first-child{border-top:0}
${W} .rb-modsw-body .rb-list .rb-row:hover,${W} .rb-plugins .rb-row:hover{box-shadow:none;background:var(--low);border-radius:18px;border-color:transparent}
${W} .rb-row .name{font-size:16px;font-weight:600}${W} .rb-row .meta{font-size:14px;color:var(--sub)}
${W} .rb-chargal .rb-row{border:0;box-shadow:none;background:none;padding:0}
${W} .rb-section{padding:26px 36px 40px;gap:24px}${W} .rb-h2{font-size:21px;font-weight:600;letter-spacing:-.03em}${W} .rb-h3{font-size:17px;font-weight:600}
${W} .rb-modal>*{border:0;border-radius:28px;box-shadow:0 0 0 1px rgba(10,14,30,.05),0 40px 90px -30px rgba(5,8,22,.6)}${W} .rb-menu{border:0;border-radius:24px;padding:8px;box-shadow:0 0 0 1px rgba(10,14,30,.06),0 24px 60px -20px rgba(5,8,22,.5)}${W} .rb-menu button{font-size:15px;border-radius:16px;min-height:44px}
${W} .rb-toast{border:0;border-radius:24px;font-size:14.5px}
${W} .rb-muted{font-size:14px;color:var(--sub)}
@media (max-width:760px){${W} .rb-section{padding:22px 22px 36px}}

/* 찾기 창: 하늘 위에 뜨는 유리 */
${W} .rb-cpanel-back{background:rgba(5,8,22,.46)}
${W} .rb-cpanel-card{border:0;border-radius:30px;background:color-mix(in srgb,var(--paper) 94%,transparent);-webkit-backdrop-filter:blur(26px) saturate(1.6);backdrop-filter:blur(26px) saturate(1.6);box-shadow:0 0 0 1px rgba(255,255,255,.2),0 50px 110px -30px rgba(3,5,16,.75)}
${W} .rb-cpanel-find{height:54px;border-radius:27px;border:0;padding:0 18px;background:var(--low)}${W} .rb-cpanel-input{font-size:17px}${W} .rb-cpanel-mk{display:none}${W} .rb-cpanel-title{font-size:19px;font-weight:600}${W} .rb-cpanel-x{width:44px;height:44px;border-radius:22px}
${W} .rb-cp-gh{font-size:14px;font-weight:600;color:var(--sub);letter-spacing:0}${W} .rb-cp-tile{border:0;background:var(--low);border-radius:20px}${W} .rb-cp-tile .ci{background:none;width:30px}${W} .rb-cp-tile .lb{font-size:15px;font-weight:600}${W} .rb-cp-tile small,${W} .rb-cp-row small{font-size:13px;color:var(--sub)}${W} .rb-cp-row b{font-size:15px}
@media (max-width:760px){${W} .rb-cpanel-card{border-radius:30px 30px 0 0;max-height:86%}}
@media (prefers-reduced-motion:reduce){${M} .rb-mart *,${M} .rb-mn,${M} .rb-mn *,${M} .rb-mn-pill,${M} .rb-mn-kids button{animation:none!important;transition:none!important}}
`;
