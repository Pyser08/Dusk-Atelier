// 12-21 애드온 리뉴얼(관리부터): 옛 화면(빛 DOM)을 메인 홈 결(회색 바탕 + 흰 카드 22~24px + 포인트 한 색)로 덮어쓴다.
//   배치·기능은 그대로, 모양과 움직임만. 미리보기 '원래 UI'(.rb-win[data-dk-old])와 옛 코어에서는 닿지 않는다.
//   리스 호환: 중첩·@container·:has 없이 평범한 선택자만. 움직임은 짧고 한 번만(탭을 막 연 뒤 data-r2-enter 동안), 움직임 줄이기 설정이면 끈다.
const W = ".rb-win:not([data-dk-old])";
const E = `${W} .rb-main[data-r2-enter]`;
const stagger = (sel, n = 12, step = 35, base = 40) => Array.from({ length: n }, (_, i) => `${sel}:nth-child(${i + 1}){animation-delay:${base + i * step}ms}`).join("");
export var RENEW_CSS = `
@keyframes rbr-rise{from{opacity:0;transform:translateY(10px)}}
@keyframes rbr-pop{from{opacity:0;transform:scale(.92)}}
@keyframes rbr-push{from{opacity:0;transform:translateX(14px)}}
@keyframes rbr-ping{0%{transform:scale(1);opacity:.7}80%,100%{transform:scale(2.6);opacity:0}}
${W} .rb-memintro{margin:0 0 4px}
${W} .rb-main>.rb-memintro,${W} .rb-main>.rb-br>.rb-memintro{padding-inline:12px}
${W} .rb-ping{position:relative;display:inline-block;width:8px;height:8px;border-radius:99px;background:var(--rb-acc);flex:none}
${W} .rb-ping::after{content:"";position:absolute;inset:0;border-radius:inherit;background:inherit;animation:rbr-ping 1.8s cubic-bezier(.2,.8,.2,1) infinite}

/* ── 공통: 위 칸 고르기(모듈/모듈 병합, 플러그인 네 칸) — 회색 통 안 흰 알약, 칸 이름 아래 한 줄 뜻 ── */
${W} .rb-modsw .rb-seg,${W} .rb-plugins .rb-seg{display:flex;gap:4px;padding:4px;border-radius:20px;background:color-mix(in srgb,var(--rb-surf2) 70%,transparent);border:1px solid var(--rb-line);box-shadow:none;max-width:none;width:100%}
${W} .rb-modsw .rb-seg button,${W} .rb-plugins .rb-seg button{flex:1;min-width:0;height:auto;line-height:1.35;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:16px;padding:8px 10px;min-height:44px;font-weight:700;font-size:13.5px;color:var(--rb-sub);background:transparent;border:0;transition:background .3s cubic-bezier(.2,.8,.2,1),color .2s,box-shadow .3s,transform .16s}
${W} .rb-modsw .rb-seg button[data-sub]::after,${W} .rb-plugins .rb-seg button[data-sub]::after{content:attr(data-sub);font-size:11px;font-weight:500;color:var(--rb-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
${W} .rb-modsw .rb-seg button[aria-checked=true],${W} .rb-plugins .rb-seg button[aria-checked=true]{background:var(--rb-surf);color:var(--rb-acc-text,var(--rb-acc));box-shadow:var(--rb-shadow-card,0 1px 3px rgba(0,0,0,.08))}
${W} .rb-modsw .rb-seg button:hover:not([aria-checked=true]),${W} .rb-plugins .rb-seg button:hover:not([aria-checked=true]){background:color-mix(in srgb,var(--rb-surf) 45%,transparent);color:var(--rb-text)}
${W} .rb-modsw .rb-seg button:active,${W} .rb-plugins .rb-seg button:active{transform:scale(.97)}
${W} .rb-plugins .rb-plug-seg{margin:2px 0 4px}
${W} .rb-modsw{padding:4px 16px 6px}
@media (max-width:560px){${W} .rb-modsw .rb-seg button[data-sub]::after,${W} .rb-plugins .rb-seg button[data-sub]::after{display:none}}

/* ── 공통: 목록 줄(모듈·플러그인·연동) — 흰 카드 22px, 손이 닿으면 살짝 뜸 ── */
${W} .rb-modsw-body .rb-list .rb-row,${W} .rb-plugins .rb-row{border-radius:18px;border:1px solid var(--rb-line);background:var(--rb-surf);box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05));margin:0 0 8px;transition:transform .3s cubic-bezier(.34,1.56,.64,1),box-shadow .2s,border-color .2s,background .2s,opacity .3s}
${W} .rb-modsw-body .rb-list .rb-row:hover,${W} .rb-plugins .rb-row:hover{border-color:color-mix(in srgb,var(--rb-sub) 35%,var(--rb-line));box-shadow:0 8px 22px -14px rgba(0,0,0,.35)}
${W} .rb-modsw-body .rb-list .rb-row[aria-selected=true]{border-color:var(--rb-acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--rb-acc) 18%,transparent);background:color-mix(in srgb,var(--rb-acc) 4%,var(--rb-surf))}
${W} .rb-modsw-body .rb-list .rb-row.off,${W} .rb-plugins .rb-row.off{opacity:.72}
${W} .rb-modsw-body .rb-list .rb-row .grip{transition:color .2s,transform .2s;cursor:grab}
${W} .rb-modsw-body .rb-list .rb-row:hover .grip{color:var(--rb-sub);transform:translateX(-2px)}
${W} .rb-onlab{transition:color .25s}
@media (max-width:560px){${W} .rb-modsw-body .rb-list .rb-row{flex-wrap:wrap;gap:8px 6px;padding-inline:10px}${W} .rb-modsw-body .rb-list .rb-row>.txt{flex:1 1 calc(100% - 84px)}${W} .rb-modsw-body .rb-list .rb-row>.txt .ttl{flex-wrap:wrap}${W} .rb-modsw-body .rb-list .rb-row>.txt .name{white-space:normal;overflow-wrap:anywhere}${W} .rb-modsw-body .rb-list .rb-row>.txt~.rb-onlab+*{margin-left:auto}${W} .rb-modsw-body .rb-list .rb-row .rb-linkrow .rb-btn{max-width:96px;padding-inline:8px}${W} .rb-modsw-body .rb-list .rb-row>.txt~:not(.rb-onlab){margin-top:-40px}}
${W} .rb-switch{transition:background .25s,box-shadow .25s}
${W} .rb-switch[aria-checked=true]{box-shadow:0 0 0 4px color-mix(in srgb,var(--rb-acc) 14%,transparent)}
${E} .rb-modsw-body .rb-list > .rb-row,${E} .rb-plugins .rb-plcat-b > .rb-row,${E} .rb-io-list > .rb-row{animation:rbr-rise .38s cubic-bezier(.2,.8,.2,1) both}
${stagger(`${E} .rb-modsw-body .rb-list > .rb-row`)}${stagger(`${E} .rb-plugins .rb-plcat-b > .rb-row`)}
${W} .rb-modbar{padding:2px 16px 4px}
${W} .rb-modbar .rb-chip{border-radius:999px;transition:background .2s,color .2s,transform .16s}
${W} .rb-modbar .rb-chip:active{transform:scale(.95)}

/* ── 캐릭터: 카드 갤러리 ── */
${W} .rb-chargal .rb-row{border-radius:22px;padding:9px 9px 8px;background:var(--rb-surf);border:1px solid var(--rb-line);box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05));transition:transform .3s cubic-bezier(.34,1.56,.64,1),box-shadow .2s,border-color .2s}
${W} .rb-chargal .rb-row:hover{transform:translateY(-3px);box-shadow:0 14px 30px -18px rgba(0,0,0,.4);border-color:color-mix(in srgb,var(--rb-sub) 30%,var(--rb-line))}
${W} .rb-chargal .rb-row[aria-selected=true]{border-color:var(--rb-acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--rb-acc) 20%,transparent),0 14px 30px -18px rgba(0,0,0,.35)}
${W} .rb-chargal .rb-row > img,${W} .rb-chargal .rb-row > span:not(.grip):not(.rb-mcb){aspect-ratio:5/4;border-radius:16px !important;transition:transform .5s cubic-bezier(.34,1.56,.64,1),filter .3s}
${W} .rb-chargal .rb-row:hover > img,${W} .rb-chargal .rb-row:hover > .rb-cface{transform:scale(1.03);filter:brightness(1.05)}
${W} .rb-chargal .rb-row .name{font-weight:800;font-size:14.5px}
${W} .rb-chargal .rb-row .rb-rowedit{border-radius:999px}
${W} .rb-chargal .rb-row > .grip{opacity:0;transition:opacity .2s}
${W} .rb-chargal .rb-row:hover > .grip,${W} .rb-chargal .rb-row:focus-within > .grip{opacity:1}
@media (hover:none){${W} .rb-chargal .rb-row > .grip{opacity:1}}
${W} .rb-cface{display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;color:#fff;background:linear-gradient(150deg,hsl(var(--h,210) 70% 72%),hsl(calc(var(--h,210) + 40) 60% 52%));text-shadow:0 1px 2px rgba(0,0,0,.15)}
${W} .rb-chargal .rb-cface{font-size:30px}
${E} .rb-chargal > .rb-row,${E} .rb-chargal .rb-folder-body > .rb-row{animation:rbr-rise .4s cubic-bezier(.2,.8,.2,1) both}
${stagger(`${E} .rb-chargal > .rb-row`, 16, 30)}${stagger(`${E} .rb-chargal .rb-folder-body > .rb-row`, 12, 30)}
${W} .rb-list:not(.rb-chargal) .rb-row{border-radius:16px;transition:background .2s}
${W} .rb-folder{border-radius:12px;transition:background .2s}
${W} .rb-folder .chev svg{transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-folder-body.just-opened > *{animation:rbr-rise .32s cubic-bezier(.2,.8,.2,1) both}
${W} .rb-main > .rb-chips{padding-top:2px}
/* 오른쪽 자세히(캐릭터·모듈 공통 패널) */
${W} .rb-detail .rb-stats{gap:8px}
${W} .rb-detail .rb-stat{border-radius:16px;border:1px solid var(--rb-line);background:color-mix(in srgb,var(--rb-surf2) 60%,transparent);transition:background .2s,box-shadow .2s;animation:rbr-rise .36s cubic-bezier(.2,.8,.2,1) both}
${W} .rb-detail .rb-stat:hover{background:var(--rb-surf);box-shadow:var(--rb-shadow-card,0 2px 8px rgba(0,0,0,.08))}
${stagger(`${W} .rb-detail .rb-stats > .rb-stat`, 4, 50, 80)}
${W} .rb-detail .rb-stat b{font-size:22px;font-weight:800;letter-spacing:-.03em}
${W} .rb-detail .rb-field .rb-card{border-radius:16px}
${W} .rb-detail > *{animation:rbr-push .3s cubic-bezier(.2,.8,.2,1) both}
${W} .rb-detail .rb-actlbl{display:block;font-size:11.5px;font-weight:700;color:var(--rb-mute);margin:6px 2px -2px}
${W} .rb-detail .rb-actrow .rb-btn{border-radius:999px}
${W} .rb-detail .rb-actdanger{border-top:1px solid var(--rb-line);padding-top:12px;margin-top:4px}

/* ── 플러그인: 새 버전 띠 · 카테고리 묶음 ── */
${W} .rb-plug-upd{display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:22px;border:1px solid color-mix(in srgb,var(--rb-acc) 35%,transparent);background:color-mix(in srgb,var(--rb-acc) 7%,var(--rb-surf));box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05));animation:rbr-rise .36s cubic-bezier(.2,.8,.2,1) both}
${W} .rb-plug-upd .ico{display:grid;place-items:center;width:34px;height:34px;border-radius:99px;background:var(--rb-acc);color:#fff;flex:none}
${W} .rb-plug-upd .t{display:flex;flex-direction:column;min-width:0;flex:1}
${W} .rb-plug-upd .t small{color:var(--rb-sub);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
${W} .rb-plcat{border-radius:22px;transition:box-shadow .2s}
${W} .rb-plcat .hd .chev svg{transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-plcat:not([open]) .hd .chev svg{transform:rotate(-90deg)}

/* ── 플러그인 › 연동 설정(12-21 다시 짬) ── */
${W} .rb-io-intro{border-radius:24px;display:flex;flex-direction:column;gap:10px}
${W} .rb-io-intro .hd p{margin:2px 0 0}
${W} .rb-io-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
${W} .rb-io-steps li{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:16px;background:color-mix(in srgb,var(--rb-surf2) 55%,transparent);border:1px solid var(--rb-line);animation:rbr-rise .36s cubic-bezier(.2,.8,.2,1) both}
${W} .rb-io-steps .n{display:grid;place-items:center;width:22px;height:22px;border-radius:99px;flex:none;font-size:11.5px;font-weight:800;background:color-mix(in srgb,var(--rb-acc) 16%,transparent);color:var(--rb-acc-text,var(--rb-acc))}
${W} .rb-io-steps b{display:block;font-size:13px}
${W} .rb-io-steps small{display:block;font-size:12px;color:var(--rb-sub);line-height:1.45}
${W} .rb-io-maker{margin:0;font-size:12.5px;color:var(--rb-sub)}
${W} .rb-io-maker .rb-textlink{color:var(--rb-acc-text,var(--rb-acc));font-size:12.5px;font-weight:700}
@media (max-width:700px){${W} .rb-io-steps{grid-template-columns:minmax(0,1fr)}}
${W} .rb-io-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:2px 2px 8px}
${W} .rb-io-head .rb-h3{margin:0}
${W} .rb-io-row{width:100%;text-align:left;align-items:center;gap:12px;padding:12px 14px}
${W} .rb-io-row .ico{display:grid;place-items:center;width:38px;height:38px;border-radius:12px;flex:none;background:color-mix(in srgb,var(--rb-acc) 12%,transparent);color:var(--rb-acc-text,var(--rb-acc));transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-io-row:hover .ico{transform:rotate(-6deg) scale(1.06)}
${W} .rb-io-row.k-wait .ico{background:color-mix(in srgb,#f59e0b 16%,transparent);color:#b45309}
${W} .rb-io-row.k-err .ico{background:color-mix(in srgb,#ef4444 14%,transparent);color:#dc2626}
${W} .rb-io-row.k-off .ico{background:var(--rb-surf2);color:var(--rb-mute)}
${W} .rb-io-row{flex-wrap:wrap}${W} .rb-io-row .txt{flex:1 1 200px;min-width:0}${W} .rb-io-row .why{display:block;margin-top:3px;font-size:12px;color:var(--rb-sub);line-height:1.4}
${W} .rb-io-row .go{display:inline-flex;align-items:center;gap:2px;flex:none;padding:6px 10px 6px 12px;border-radius:999px;font-size:12.5px;font-weight:700;background:var(--rb-surf2);color:var(--rb-text);transition:background .2s,color .2s}
${W} .rb-io-row:hover .go{background:var(--rb-acc);color:#fff}
${W} .rb-io-row .go svg{transition:transform .2s}
${W} .rb-io-row:hover .go svg{transform:translateX(2px)}
@media (max-width:560px){${W} .rb-io-row .go{margin-left:50px}}
${W} .rb-io-empty{border-radius:22px}
${W} #rb-bridge-perms{border-radius:24px}
${W} .rb-io-can{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
${W} .rb-io-can span{padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:color-mix(in srgb,var(--rb-acc) 10%,transparent);color:var(--rb-acc-text,var(--rb-acc))}
${W} .rb-io-can small{flex-basis:100%;font-size:11.5px;color:var(--rb-mute)}
${W} #rb-bridge-perms .rb-srow{border-radius:14px;padding:8px 10px;background:color-mix(in srgb,var(--rb-surf2) 50%,transparent);border:1px solid var(--rb-line)}

/* ── AI 제작 › AI로 봇 만들기: 세 단계 카드 — 왼쪽 색 막대 없이 흰 카드, 고른 시작 방식은 포인트 테두리 + 체크 ── */
${W} .rb-aib{padding-bottom:28px}
${W} .rb-aib-lead{margin:-2px 4px 2px;font-size:13px;color:var(--rb-sub)}
${W} .rb-aib-card{padding:20px 22px 12px;border-radius:24px;border:1px solid var(--rb-line);background:var(--rb-surf);box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05));max-width:900px;animation:rbr-rise .4s cubic-bezier(.2,.8,.2,1) both}
${W} .rb-aib-card::before{display:none}
${W} .rb-aib-bar i{height:6px;transition:background .45s cubic-bezier(.2,.8,.2,1)}
${W} .rb-aib-bar i.on{background:var(--rb-acc);box-shadow:none}
${W} .rb-aib-step .num{transition:background .3s,color .3s,transform .35s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-aib-step .num.on{background:var(--rb-acc);color:#fff;transform:scale(1.08);box-shadow:0 0 0 4px color-mix(in srgb,var(--rb-acc) 16%,transparent)}
${W} .rb-aib-step .num.ok{background:color-mix(in srgb,#22c55e 16%,transparent);color:#16a34a}
${W} .rb-aib-step{animation:rbr-rise .38s cubic-bezier(.2,.8,.2,1) both}
${stagger(`${W} .rb-aib-card > .rb-aib-step`, 4, 60, 80)}
${W} .rb-aib-way{position:relative;border-radius:18px;border:1px solid var(--rb-line);background:color-mix(in srgb,var(--rb-surf2) 45%,var(--rb-surf));transition:transform .3s cubic-bezier(.34,1.56,.64,1),border-color .2s,box-shadow .2s,background .2s}
${W} .rb-aib-way:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--rb-sub) 35%,var(--rb-line));background:var(--rb-surf)}
${W} .rb-aib-way:active{transform:scale(.97)}
${W} .rb-aib-way .ico{color:var(--rb-sub);background:var(--rb-surf);border:1px solid var(--rb-line);transition:color .2s,transform .35s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-aib-way:hover .ico{color:var(--rb-acc);transform:rotate(-6deg) scale(1.06)}
${W} .rb-aib-way[aria-pressed=true]{border-color:var(--rb-acc);background:color-mix(in srgb,var(--rb-acc) 6%,var(--rb-surf));box-shadow:0 0 0 3px color-mix(in srgb,var(--rb-acc) 16%,transparent)}
${W} .rb-aib-way[aria-pressed=true] .ico{color:#fff;background:var(--rb-acc);border-color:transparent}
${W} .rb-aib-way[aria-pressed=true]::after{content:"✓";position:absolute;top:10px;right:12px;width:20px;height:20px;border-radius:99px;display:grid;place-items:center;font-size:12px;font-weight:800;color:#fff;background:var(--rb-acc);animation:rbr-pop .3s cubic-bezier(.34,1.56,.64,1) both}
${W} .rb-aib-step .go .rb-btn{border-radius:999px}

/* ── AI 제작 › AI로 페르소나 만들기: 왼쪽 색 막대 대신 흰 카드 24px + 포인트 한 색 ── */
${W} .rb-pb-card,${W} .rb-pb-box{padding-left:18px;border-radius:22px;border-color:var(--rb-line);background:var(--rb-surf);box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05))}
${W} .rb-pb-card::before,${W} .rb-pb-box::before{display:none}
${W} .rb-pb-mainc > *,${W} .rb-pb-sidec > *{animation:rbr-rise .4s cubic-bezier(.2,.8,.2,1) both}
${stagger(`${W} .rb-pb-mainc > *`, 5, 60, 60)}${stagger(`${W} .rb-pb-sidec > *`, 4, 60, 120)}
${W} .rb-pb-foot{border-radius:999px;box-shadow:0 10px 30px -16px rgba(0,0,0,.35)}
${W} .rb-pb-foot .rb-btn{border-radius:999px}
${W} .rb-pb-tabs button,${W} .rb-pb-nav button{transition:background .2s,color .2s,transform .16s}
${W} .rb-pb-tabs button:active,${W} .rb-pb-nav button:active{transform:scale(.96)}

/* ── 채팅 테마: 어느 리스용인지 한 줄, 테마가 없으면 세 갈래 카드, 테마 줄은 흰 카드 ── */
${W} .rb-ct-top{margin-top:-4px}
${W} .rb-ct-tg{display:flex;flex-direction:column;align-items:flex-end;gap:2px}
${W} .rb-ct-tg small{font-size:11px;color:var(--rb-mute)}
${W} .rb-ct-ways{display:flex;flex-direction:column;gap:12px;padding:18px;border-radius:24px;border:1px solid var(--rb-line);background:var(--rb-surf);box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05));animation:rbr-rise .4s cubic-bezier(.2,.8,.2,1) both}
${W} .rb-ct-ways .hd b{display:block;font-size:15px}
${W} .rb-ct-ways .hd small{color:var(--rb-sub);font-size:12.5px}
${W} .rb-ct-ways .g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
@media (max-width:720px){${W} .rb-ct-ways .g{grid-template-columns:minmax(0,1fr)}}
${W} .rb-ct-way{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:14px;border-radius:18px;border:1px solid var(--rb-line);background:color-mix(in srgb,var(--rb-surf2) 45%,var(--rb-surf));color:var(--rb-text);font:inherit;text-align:left;cursor:pointer;transition:transform .3s cubic-bezier(.34,1.56,.64,1),border-color .2s,box-shadow .2s,background .2s;animation:rbr-rise .38s cubic-bezier(.2,.8,.2,1) both}
${stagger(`${W} .rb-ct-ways .g > .rb-ct-way`, 3, 60, 100)}
${W} .rb-ct-way:hover{transform:translateY(-3px);background:var(--rb-surf);border-color:color-mix(in srgb,var(--rb-sub) 35%,var(--rb-line));box-shadow:0 12px 26px -16px rgba(0,0,0,.35)}
${W} .rb-ct-way:active{transform:scale(.97)}
${W} .rb-ct-way .ico{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;margin-bottom:4px;color:var(--rb-sub);background:var(--rb-surf);border:1px solid var(--rb-line);transition:color .2s,transform .35s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-ct-way:hover .ico{color:var(--rb-acc);transform:rotate(-6deg) scale(1.06)}
${W} .rb-ct-way small{color:var(--rb-sub);font-size:12.5px;line-height:1.45}
${W} .rb-ct-way.main{border-color:color-mix(in srgb,var(--rb-acc) 40%,var(--rb-line));background:color-mix(in srgb,var(--rb-acc) 6%,var(--rb-surf))}
${W} .rb-ct-way.main .ico{color:#fff;background:var(--rb-acc);border-color:transparent}
${W} .rb-ct-way em{position:absolute;top:12px;right:12px;font-style:normal;font-size:11px;font-weight:700;padding:2px 8px;border-radius:99px;background:var(--rb-acc);color:#fff}
${W} .rb-ct-card{border-radius:22px;transition:transform .3s cubic-bezier(.34,1.56,.64,1),box-shadow .2s,border-color .2s;animation:rbr-rise .36s cubic-bezier(.2,.8,.2,1) both}
${stagger(`${W} .rb-ct-list > .rb-ct-card`, 10, 40, 40)}
${W} .rb-ct-card:hover{transform:translateY(-2px);box-shadow:0 12px 26px -18px rgba(0,0,0,.35)}
${W} .rb-ct-card.on{border-color:var(--rb-acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--rb-acc) 16%,transparent)}
${W} .rb-ct-card .sw{transition:transform .4s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-ct-card:hover .sw{transform:rotate(25deg) scale(1.08)}
${W} .rb-ct-card .rb-btn{border-radius:999px}

/* ── 쉬운 로어북: 책·책장 그림은 그대로, 바깥 칸만 메인 홈 결(흰 카드·둥근 알약) ── */
${W} .rb-el-body{display:block;min-width:0}
${W} .rb-el-body .el-search{border-radius:999px;background-color:var(--rb-surf);border-color:var(--rb-line);box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05))}
${W} .rb-el-body .el-bar .rb-btn{border-radius:999px}
${W} .rb-el-body .el-bulk{border-radius:22px}
${W} .rb-el-body .el-tile{border-radius:20px;transition:transform .3s cubic-bezier(.34,1.56,.64,1),box-shadow .2s}
${W} .rb-el-body .el-tile:hover{transform:translateY(-3px)}
${W} .rb-el-body .el-case{border-radius:24px}
${W} .rb-el-body .el-shelves > *{animation:rbr-rise .38s cubic-bezier(.2,.8,.2,1) both}
${stagger(`${W} .rb-el-body .el-shelves > *`, 8, 50, 60)}

/* ── 작은 화면들: 더스크 스텔스·ProtLink+ — 왼쪽 색 막대 대신 흰 카드 24px ── */
${W} .rb-stx{padding:18px 20px 16px;border-radius:24px;border-color:var(--rb-line);background:var(--rb-surf);box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05));animation:rbr-rise .4s cubic-bezier(.2,.8,.2,1) both}
${W} .rb-stx::before{display:none}
${W} .rb-stx-nav{transition:transform .3s cubic-bezier(.34,1.56,.64,1),background .2s,color .2s}
${W} .rb-stx-nav:hover{transform:scale(1.08);color:var(--rb-acc)}
${W} .rb-stx-nav:active{transform:scale(.94)}
${W} .rb-stx-prev{transition:opacity .25s,transform .35s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-stx-chips .rb-chip{border-radius:999px}
${W} .rb-pl-onrow{border-radius:22px;margin:0 0 4px}
${W} #rb-protlink-body .rb-scard{border-radius:22px;transition:box-shadow .2s,transform .3s cubic-bezier(.34,1.56,.64,1)}
${W} #rb-protlink-body .rb-scard:hover{transform:translateY(-2px);box-shadow:0 12px 26px -18px rgba(0,0,0,.35)}
${W} .rb-pl-tl{border-radius:22px}
${W} .rb-pl-tl::before{display:none}

/* 메인 홈 › 도구(12-21): 묶음마다 흰 카드 하나, 안은 한 색 아이콘 줄(왼쪽 색 막대·여러 색 없음) */
${W} .rb-tools3{padding-top:8px}
${W} .rb-tooltiles{gap:0;padding:16px 14px 12px;border-radius:24px;background:var(--rb-surf);border:1px solid var(--rb-line);box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05))}
${W} .rb-tooltiles > .h{display:flex;align-items:center;gap:8px;padding:0 6px 10px;font-size:14px;font-weight:700;color:var(--rb-text)}
${W} .rb-tt-n{font-style:normal;font-size:11.5px;font-weight:700;min-width:22px;height:20px;padding:0 7px;border-radius:999px;display:inline-grid;place-items:center;background:var(--rb-acc-soft);color:var(--rb-acc-text)}
${W} .rb-tooltiles .grid{grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:4px}
${W} .rb-tooltile{flex-direction:row;align-items:center;gap:12px;min-height:0;padding:12px;border:0;border-radius:16px;background:transparent;box-shadow:none;transition:background .2s,transform .3s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-tooltile::before{display:none}
${W} .rb-tooltile .ico{width:42px;height:42px;margin:0;border-radius:14px;flex:none;background:var(--rb-acc-soft);border:0;color:var(--rb-acc-text);box-shadow:none;transition:background .25s,color .25s,transform .3s cubic-bezier(.34,1.56,.64,1)}
${W} .rb-tt-txt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
${W} .rb-tt-txt b{font-size:14px;color:var(--rb-text)}
${W} .rb-tt-txt small{font-size:12.5px;color:var(--rb-sub);line-height:1.45}
${W} .rb-tt-go{display:flex;color:var(--rb-mute);flex:none;transition:transform .25s,color .2s}
@media (hover:hover){${W} .rb-tooltile:hover{background:color-mix(in srgb,var(--rb-surf2) 70%,transparent);border-color:transparent;box-shadow:none}${W} .rb-tooltile:hover .ico{background:var(--rb-acc);color:#fff;transform:scale(1.06)}${W} .rb-tooltile:hover .rb-tt-go{transform:translateX(3px);color:var(--rb-acc)}}
${W} .rb-tooltile:active{transform:scale(.985)}
${W} .rb-tooltile:focus-visible{outline:2px solid var(--rb-acc);outline-offset:1px}
${W} .rb-sthanks{border-radius:24px;border:1px solid var(--rb-line);background:var(--rb-surf);box-shadow:var(--rb-shadow-card,0 1px 2px rgba(0,0,0,.05))}
${W} .rb-sthanks-head{background:none;border-bottom:1px solid var(--rb-line2);padding:18px 108px 14px 20px}
${W} .rb-sthanks-grid{gap:2px 10px;padding:10px 12px 14px}
${W} .rb-sthanks-item{background:transparent;border:0;border-radius:14px;padding:8px;transition:background .2s}
${W} .rb-sthanks-item .emo{background:var(--rb-surf2);box-shadow:none;border-radius:12px}
@media (hover:hover){${W} .rb-sthanks-item:hover{background:color-mix(in srgb,var(--rb-surf2) 70%,transparent)}}
${E} .rb-tools3-grid > *,${E} .rb-tools3-col > *{animation:rbr-rise .4s cubic-bezier(.2,.8,.2,1) both}
${stagger(`${E} .rb-tools3-col > *`, 3, 70, 40)}${E} .rb-tools3-grid > .rb-sthanks{animation-delay:200ms}
${E} .rb-tooltiles .grid > *{animation:rbr-rise .36s cubic-bezier(.2,.8,.2,1) both}${stagger(`${E} .rb-tooltiles .grid > *`, 8, 30, 120)}
@media (max-width:760px){${W} .rb-tooltiles .grid{grid-template-columns:minmax(0,1fr);gap:2px}${W} .rb-tooltile{padding:10px 8px}${W} .rb-tooltile small{-webkit-line-clamp:unset;display:block}${W} .rb-tooltiles{padding:14px 10px 8px;border-radius:22px}${W} .rb-sthanks-head{padding-right:92px}}

/* 12-21 인물 위키 · NSFW 설정 한 장: 묶음 제목 */
${W} .rb-setgrp-h{display:flex;align-items:center;gap:8px;margin:14px 2px 0;font-size:17px;letter-spacing:-.02em;color:var(--rb-text)}
${W} .rb-setgrp-h::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--rb-acc);box-shadow:0 0 0 4px color-mix(in srgb,var(--rb-acc) 16%,transparent)}
${W} .rb-setgrp-h:first-child{margin-top:0}

@media (prefers-reduced-motion:reduce){${W} .rb-tooltile,${W} .rb-tooltile .ico,${W} .rb-tools3-col > *,${W} .rb-tools3-grid > *,${W} .rb-tooltiles .grid > *,${W} .rb-row,${W} .rb-detail > *,${W} .rb-detail .rb-stat,${W} .rb-plug-upd,${W} .rb-io-steps li,${W} .rb-folder-body > *,${W} .rb-aib-card,${W} .rb-aib-step,${W} .rb-pb-mainc > *,${W} .rb-pb-sidec > *,${W} .rb-ct-ways,${W} .rb-ct-way,${W} .rb-ct-card,${W} .rb-el-body .el-shelves > *{animation:none !important}${W} .rb-ping::after{animation:none}${W} .rb-row,${W} .rb-row > img,${W} .rb-cface{transition:none !important}${W} .rb-chargal .rb-row:hover{transform:none}}
`;
