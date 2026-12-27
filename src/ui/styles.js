import { PROB_CSS } from './probpick.js';
import { SIZE_CSS } from './screens/sizemeter/css.js';
import { PROVIDER_CSS } from './screens/provider/css.js';
import { GLASS_CSS } from './glasscss.js';
import { NAV_CSS } from './navcss.js';
import { CHROME_CSS } from './chromecss.js';
import { CRAIL_CSS } from './crailcss.js';
import { MORPH_CSS } from '../../ui-kit/busymorph.js';
import { HOMEGRID_CSS } from './screens/homegridcss.js';
import { MEMHUB_CSS } from './screens/memhubcss.js';
import { WORKHUB_CSS } from './screens/workhubcss.js';
import { MANAGEHUB_CSS } from './screens/managehubcss.js';
import { GLANCE_CSS } from './screens/provider/glance.js';
import { AIBOT_CSS } from './screens/aibot.js';
import { MEMTHEME_CSS } from './screens/memthemecss.js';
import { RENEW_CSS } from './screens/renewcss.js';
import { MOON_CSS } from './moon/css.js';
import { MOONUI_CSS } from './moonui/moonui.gen.js';
import { MOONHOST_CSS } from './moonui/hostcss.js';
export var FONT_LINK = "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap";
// 한글(대부분 주석)이 한 자라도 있으면 이 글 전체(75만 자)가 램을 두 배로 쓴다 → CSS 표기(\ac00 )로 바꿔 담는다. 화면에 나오는 글자는 같다
const ascii = (s) => s.replace(/[^\x00-\x7f]/gu, (c) => `\\${c.codePointAt(0).toString(16)} `);
export var CSS2 = ascii(`:root,.rb-root{--rb-ease:cubic-bezier(.22,1.12,.36,1);--rb-ease-out:cubic-bezier(.2,.8,.2,1);--rb-ease-in:cubic-bezier(.4,0,.7,.2)}

*{box-sizing:border-box}
[hidden]{display:none !important}
html,body{margin:0;height:100%;background:transparent}
.rb-root{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--rb-backdrop);
  font:14px/1.5 'IBM Plex Sans KR',system-ui,-apple-system,'Segoe UI','Noto Sans KR',sans-serif;color:var(--rb-text);z-index:10}
.rb-root[hidden]{display:none}
.rb-root button,.rb-root input,.rb-root select,.rb-root textarea{font:inherit;color:inherit}
.rb-win{width:100%;max-width:min(1560px,100%);height:100%;max-height:min(1040px,100%);display:flex;flex-direction:column;overflow:hidden;zoom:var(--rb-zoom,1);
  border-radius:var(--rb-r4);background:var(--rb-win);border:var(--rb-bw,1px) solid var(--rb-line);box-shadow:var(--rb-shadow);position:relative}
.rb-scroll{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--rb-line3) transparent}
.rb-scroll::-webkit-scrollbar{width:10px;height:10px}.rb-scroll::-webkit-scrollbar-thumb{background:var(--rb-line3);border-radius:10px;border:3px solid var(--rb-win)}

/* 머리줄 */
.rb-head{height:60px;flex-shrink:0;display:flex;align-items:center;gap:12px;padding:0 18px;background:var(--rb-surf);border-bottom:var(--rb-bw,1px) solid var(--rb-line2)}
.rb-brand{display:flex;align-items:center;gap:11px;flex-shrink:0;border:0;background:transparent;padding:4px 8px 4px 0;margin:0;border-radius:var(--rb-r2);cursor:pointer;text-align:left;color:inherit}
@media (hover: hover){.rb-brand:hover .rb-logo{filter:brightness(1.08)}}
.rb-logo{width:34px;height:34px;border-radius:11px;background:var(--rb-acc-grad);color:var(--rb-on-acc);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.rb-brand b{display:block;font-size:15px;font-weight:700;line-height:1.2;letter-spacing:-.01em}.rb-brand small{display:block;font-size:11px;color:var(--rb-sub)}
.rb-search{flex:1;max-width:360px;height:var(--rb-ctl);display:flex;align-items:center;gap:10px;padding:0 14px;border-radius:999px;background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line3);color:var(--rb-sub)}
.rb-search:focus-within{border-color:var(--rb-sel-ring);box-shadow:0 0 0 3px var(--rb-acc-soft)}
.rb-search{min-width:0}
.rb-search input{flex:1;min-width:0;width:0;background:transparent;border:0;outline:none;font-size:14px;color:var(--rb-text)}
.rb-search input::placeholder{color:var(--rb-mute)}
.rb-kbd{font-size:11px;color:var(--rb-mute);border:1px solid var(--rb-line3);border-radius:6px;padding:1px 6px}
.rb-spacer{flex:1}
/* 12-09 신고 #125: 글자를 크게 둔 폰(S24 포켓리스)에서 상단 줄이 넘쳐 닫기 버튼이 화면 밖으로 밀렸다 → 로고 글자가 먼저 줄고, 버튼은 줄지 않는다 */
.rb-head{min-width:0;overflow:hidden}.rb-head>*{flex-shrink:0}.rb-head>.rb-brand{flex-shrink:1;min-width:0}.rb-head>.rb-spacer{flex-shrink:1;min-width:0}
.rb-brand>span{min-width:0;overflow:hidden}.rb-brand b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-width: 420px){.rb-win .rb-head .rb-brand>span{display:none}.rb-win .rb-head{gap:4px;padding:0 8px}}

/* 버튼: 주(채움) · 보조(테두리) · 조용히(ghost) · 위험 */
.rb-btn{height:var(--rb-ctl);display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:0 16px;border-radius:var(--rb-r2);border:var(--rb-bw,1px) solid var(--rb-line3);
  background:var(--rb-surf);color:var(--rb-text);font-size:14px;font-weight:500;cursor:pointer;white-space:nowrap;transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),filter .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),transform .32s var(--rb-ease,cubic-bezier(.22,1.12,.36,1)),box-shadow .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
@media (hover: hover){.rb-btn:hover{background:var(--rb-hover);border-color:var(--rb-grip)}}
.rb-btn:focus-visible,.rb-chip:focus-visible,.rb-nav a:focus-visible,.rb-switch:focus-visible,.rb-icon-btn:focus-visible,.rb-hcard:focus-visible,.rb-brand:focus-visible,.rb-topnav a:focus-visible,.rb-tabbar a:focus-visible,.rb-opt:focus-visible,.rb-crumb button:focus-visible{outline:3px solid var(--rb-focus);outline-offset:2px}
.rb-row:focus-visible{outline:3px solid var(--rb-focus);outline-offset:-3px}
.rb-btn.primary{border-color:transparent;background:var(--rb-acc-grad);color:var(--rb-on-acc);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.18)}
@media (hover: hover){.rb-btn.primary:hover{filter:brightness(1.1);background:var(--rb-acc-grad)}}
.rb-btn.soft{border-color:transparent;background:color-mix(in srgb,var(--rb-acc) 14%,transparent);color:var(--rb-acc);font-weight:600}
.rb-head .rb-btn.rb-updbtn{border-color:transparent;background:color-mix(in srgb,var(--rb-acc) 14%,transparent);color:var(--rb-acc);font-weight:600}
.rb-btn.ghost{border-color:transparent;background:transparent;color:var(--rb-sub)}
@media (hover: hover){.rb-btn.ghost:hover{background:var(--rb-hover);color:var(--rb-text);border-color:transparent}}
.rb-btn.danger{border-color:transparent;background:var(--rb-danger-soft);color:var(--rb-danger);font-weight:600}
@media (hover: hover){.rb-btn.danger:hover{background:var(--rb-danger-soft);filter:brightness(.95);border-color:var(--rb-danger)}}
.rb-btn.lg{height:calc(var(--rb-ctl) + 4px);padding:0 22px;font-size:15px}
.rb-btn.sm{height:var(--rb-ctl-sm);padding:0 12px;border-radius:var(--rb-r1);font-size:13px}
.rb-btn[disabled]{opacity:.5;cursor:not-allowed;filter:none}
.rb-icon-btn{width:var(--rb-ctl);height:var(--rb-ctl);display:inline-flex;align-items:center;justify-content:center;border-radius:var(--rb-r2);border:0;background:transparent;color:var(--rb-sub);cursor:pointer;flex-shrink:0;transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),transform .32s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
.rb-bell{position:relative}.rb-bell[hidden],.rb-bell-dot[hidden]{display:none !important}.rb-bell-dot{position:absolute;top:6px;right:6px;width:8px;height:8px;border-radius:50%;background:var(--rb-danger,#ff5a6a);box-shadow:0 0 0 2px var(--rb-bg,#111)}.rb-bell-list{display:flex;flex-direction:column;gap:8px;max-height:min(60vh,420px);overflow:auto}.rb-bell-item{padding:10px 12px;border-radius:var(--rb-r2);background:var(--rb-surf2);border:1px solid var(--rb-line2,transparent)}.rb-bell-item.new{border-color:var(--rb-accent)}.rb-bell-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.rb-bell-row .rb-chip{cursor:default}.rb-bell-new{font-size:11px;font-weight:700;color:var(--rb-accent)}.rb-bell-title{font-size:12.5px;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rb-bell-reply{margin-top:6px;font-size:13px;overflow-wrap:anywhere}
@media (hover: hover){.rb-icon-btn:hover{background:var(--rb-hover);color:var(--rb-text)}}
.rb-icon-btn.boxed{border:var(--rb-bw,1px) solid var(--rb-line3);background:var(--rb-surf)}

/* 본문: 왼쪽 메뉴(선택) · 본문 열 · 오른쪽 상세 */
.rb-body{flex:1;display:flex;min-height:0}
.rb-col{flex:1;min-width:0;display:flex;flex-direction:column;min-height:0}
.rb-nav{width:216px;flex-shrink:0;padding:14px 10px;display:flex;flex-direction:column;gap:4px;border-right:var(--rb-bw,1px) solid var(--rb-line2);background:var(--rb-win);overflow:auto}
.rb-nav a{height:calc(var(--rb-ctl) + 2px);display:flex;align-items:center;gap:12px;padding:0 12px;border-radius:var(--rb-r2);color:var(--rb-sub);text-decoration:none;font-size:14px;font-weight:500;cursor:pointer;white-space:nowrap}
@media (hover: hover){.rb-nav a:hover{background:var(--rb-hover);color:var(--rb-text)}}
.rb-nav a[aria-current=page]{background:var(--rb-surf);color:var(--rb-text);font-weight:700;box-shadow:var(--rb-shadow-card),inset 3px 0 0 var(--rb-acc-text)}
.rb-nav a[aria-current=page] svg{color:var(--rb-acc-text)}
.rb-nav a span{flex:1}.rb-nav a small{font-size:12px;color:var(--rb-sub)}
.rb-nav-card{padding:14px;border-radius:var(--rb-r3);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line);display:flex;flex-direction:column;gap:6px}
.rb-nav-hint{padding:12px 4px 0;font-size:12px;color:var(--rb-mute);line-height:1.5}
.rb-main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column}
.rb-detail{width:380px;flex-shrink:0;border-left:var(--rb-bw,1px) solid var(--rb-line2);background:var(--rb-win);padding:20px;display:flex;flex-direction:column;gap:18px}

/* 메뉴 위치: 왼쪽(기본) · 위쪽 */
.rb-lay-left .rb-topnav,.rb-lay-top .rb-nav{display:none}
.rb-nav-lab{padding:14px 12px 4px;font-size:11.5px;font-weight:700;letter-spacing:.04em;color:var(--rb-mute)}
.rb-nav-lab:first-child{padding-top:2px}
.rb-topsep{flex-shrink:0;width:1px;align-self:center;height:20px;background:var(--rb-line3);margin:0 4px}
.rb-win .rb-topnav{gap:0;padding-left:12px;padding-right:12px}
.rb-win .rb-topnav a{padding:0 10px;gap:6px}
.rb-topnav .rb-layseg{margin-left:auto;flex-shrink:0;align-self:center;position:sticky;right:0;box-shadow:-14px 0 10px -2px var(--rb-surf)}
.rb-layseg{display:inline-flex;border:var(--rb-bw,1px) solid var(--rb-line3);border-radius:999px;overflow:hidden;background:var(--rb-surf)}
.rb-layseg button{height:30px;padding:0 12px;border:0;background:transparent;color:var(--rb-sub);font-size:12.5px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-family:inherit}
.rb-layseg button[aria-pressed=true]{background:var(--rb-text);color:var(--rb-win);font-weight:700}
.rb-nav .rb-layseg{margin:12px 4px 0;align-self:flex-start}
.rb-morenav{display:none}
/* 1.7.0 공용 부품: 머리 · 상태 카드 · 동작 줄 · 고급 · 시트 · 작은 창 */
.rb-phead{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:4px 0 2px}
.rb-phead .t{flex:1;min-width:160px;display:flex;flex-direction:column;gap:2px}
.rb-phead .sw{display:inline-flex;align-items:center;gap:10px;font-size:13.5px;font-weight:600;color:var(--rb-sub)}
.rb-status{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:var(--rb-r3);border:var(--rb-bw,1px) solid var(--rb-line);background:var(--rb-surf);box-shadow:var(--rb-shadow-card)}
.rb-status .dot{width:12px;height:12px;border-radius:50%;flex-shrink:0;background:var(--rb-grip)}
.rb-status .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;font-size:13.5px;color:var(--rb-sub)}
.rb-status .t b{font-size:15px;color:var(--rb-text)}
.rb-status.k-on .dot{background:var(--rb-ok)}.rb-status.k-on .t b{color:var(--rb-ok)}
.rb-status.k-prep{background:var(--rb-warn-soft)}.rb-status.k-prep .dot{background:var(--rb-warn)}.rb-status.k-prep .t b{color:var(--rb-warn)}
.rb-status.k-err{background:var(--rb-danger-soft)}.rb-status.k-err .dot{background:var(--rb-danger)}.rb-status.k-err .t b{color:var(--rb-danger)}
.rb-actions{display:flex;gap:10px;flex-wrap:wrap}
.rb-actions .rb-btn{flex:1 1 auto;min-height:44px;justify-content:center}
.rb-adv{display:flex;flex-direction:column;gap:12px;padding:16px;border-radius:var(--rb-r3);border:var(--rb-bw,1px) dashed var(--rb-line3);background:transparent}
.rb-advlink{align-self:flex-start;display:inline-flex;align-items:center;gap:4px;border:0;background:none;color:var(--rb-mute);font-size:13px;cursor:pointer;padding:8px 2px;font-family:inherit;text-decoration:underline;text-underline-offset:3px}
.rb-bsheet-back{position:absolute;inset:0;z-index:60;background:rgba(10,9,8,.45);display:flex;align-items:flex-end}
.rb-bsheet{width:100%;max-height:82%;background:var(--rb-win);border-radius:var(--rb-r4) var(--rb-r4) 0 0;box-shadow:var(--rb-shadow);display:flex;flex-direction:column;animation:rb-bs-up .34s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
.rb-bsheet .grab{width:40px;height:4px;border-radius:4px;background:var(--rb-line3);margin:8px auto 0}
.rb-bsheet .hd{display:flex;align-items:center;justify-content:space-between;padding:8px 16px 4px;gap:8px}
.rb-bsheet .bd{padding:8px 16px 20px;overflow:auto;display:flex;flex-direction:column;gap:14px}
@keyframes rb-bs-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
.rb-pop{position:absolute;z-index:60;max-width:calc(100% - 16px);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line);border-radius:var(--rb-r3);box-shadow:var(--rb-shadow-sm);display:flex;flex-direction:column;max-height:70%}
.rb-pop .hd{padding:12px 16px 0}.rb-pop .bd{padding:12px 16px 16px;overflow:auto;display:flex;flex-direction:column;gap:12px}
.rb-interim{display:flex;flex-direction:column;gap:14px;padding:18px 22px 28px;max-width:720px}
.rb-mem2{display:flex;flex-direction:column;gap:14px;padding:18px 22px 28px;min-height:0}
.rb-mem2-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;max-width:760px}
.rb-mem2-main,.rb-mem2-side{display:flex;flex-direction:column;gap:14px;min-width:0}
.rb-mem2-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.rb-mem2-head .rb-h2{margin:0}
.rb-mbar{display:flex;height:14px;border-radius:999px;overflow:hidden;background:var(--rb-line2);gap:2px}
.rb-mbar i,.rb-mbar-legend i{background:var(--rb-grip)}
.rb-mbar i.u-used,.rb-mbar-legend i.u-used{background:var(--rb-ok)}
.rb-mbar i.u-digested,.rb-mbar-legend i.u-digested{background:var(--rb-acc-a)}
.rb-mbar i.u-unrelated,.rb-mbar-legend i.u-unrelated{background:var(--rb-grip)}
.rb-mbar i.u-budget,.rb-mbar-legend i.u-budget{background:var(--rb-warn)}
.rb-mbar-legend{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px;color:var(--rb-sub)}
.rb-mbar-legend li{display:inline-flex;align-items:center;gap:6px}.rb-mbar-legend i{width:10px;height:10px;border-radius:50%;display:inline-block}
.rb-mem-usage,.rb-mem-recentbox{display:flex;flex-direction:column;gap:10px;padding:14px 16px}
.rb-mem-integrated{padding:12px 16px}
.rb-mem-integrated>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;min-height:28px}
.rb-mem-integrated>summary::-webkit-details-marker{display:none}
.rb-mem-integrated>summary:before{content:"＋";display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;flex:none;border-radius:7px;background:var(--rb-surf2);color:var(--rb-acc-text);font-size:14px}
.rb-mem-integrated[open]>summary:before{content:"−"}
.rb-mem-integrated-body{min-width:0;padding-top:12px}
.rb-mem-integrated-body>.rb-mem2-grid{max-width:none}
.rb-mem-integrated-body>.rb-ppl{max-width:none}
.rb-mem-integrated-settings{margin:0}
.rb-mem-status-row{display:flex;align-items:stretch;gap:10px;min-width:0}
.rb-mem-status-row>.rb-status{flex:1;min-width:0}
.rb-mem-status-row>.rb-btn{align-self:stretch;flex-shrink:0}
.rb-mem-embed-highlight{border:1px solid var(--rb-acc-text)!important;background:var(--rb-acc-soft)!important;box-shadow:inset 3px 0 0 var(--rb-acc-text);border-radius:var(--rb-r2)}
.rb-mem-embed-highlight .t{color:var(--rb-acc-text)!important}
.rb-mem-embed-highlight .go{color:var(--rb-acc-text)!important}
@media(max-width:560px){.rb-mem-status-row{flex-direction:column}.rb-mem-status-row>.rb-btn{width:100%}}
.rb-mem-rechead{display:flex;align-items:center;justify-content:space-between}
.rb-mbots{gap:8px}.rb-mbot{display:flex;align-items:center;gap:10px;padding:8px 12px}
.rb-mbot-open{flex:1;min-width:0;display:flex;align-items:center;gap:12px;text-align:left;background:none;border:0;padding:4px 0;color:inherit;cursor:pointer}
.rb-mbot-open .txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rb-mbot-open .name{font-weight:600;display:flex;gap:6px;align-items:center}.rb-mbot-open .meta{font-size:12px;color:var(--rb-mute)}
.rb-danger-zone h3{color:var(--rb-danger)}
.rb-pot-chars{display:flex;flex-direction:column;gap:10px;padding:14px 16px}
.rb-pot-charlist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.rb-pot-charrow{display:flex;align-items:center;gap:12px;padding:6px 0}.rb-pot-charrow .n{flex:1;min-width:0;font-weight:600}
.rb-conflict{display:flex;flex-direction:column;gap:8px}
.rb-psec{display:flex;flex-direction:column;gap:8px;padding:14px 16px}.rb-psec h4{margin:0;font-size:15px}.rb-psec p{margin:0}
.rb-pcard .rb-mem-meter{grid-template-columns:48px 1fr auto}
.rb-ppl{display:flex;flex-direction:column;gap:14px;max-width:760px}
.rb-ppl.wide{display:grid;grid-template-columns:380px minmax(0,1fr);gap:20px;max-width:none;align-items:start}
.rb-ppl-full{grid-column:1/-1;min-width:0}
.rb-ppl-left,.rb-ppl-right,.rb-ppl-list,.rb-pdetail{display:flex;flex-direction:column;gap:12px;min-width:0}
.rb-pcard{display:flex;align-items:flex-start;gap:12px;text-align:left;padding:12px 14px;border-radius:var(--rb-r3);border:var(--rb-bw,1px) solid var(--rb-line);background:var(--rb-surf);color:inherit;cursor:pointer;box-shadow:var(--rb-shadow-card)}
.rb-pcard.is-active{border-color:var(--rb-acc-a);background:var(--rb-acc-soft)}
.rb-pcard .txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}.rb-pcard .name{font-weight:700;display:flex;gap:6px;align-items:center;flex-wrap:wrap}.rb-pcard .meta{font-size:12.5px;color:var(--rb-sub);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
/* 1.7.0 7단계: 꾸미기 · 설정 */
.rb-look-prev{display:flex;flex-direction:column;gap:8px;padding:16px}
.rb-look-prev .cap,.rb-scard .h,.rb-lcard .h{font-size:13px;font-weight:700;color:var(--rb-mute)}
.rb-bub{max-width:80%;padding:10px 14px;font-size:14px;line-height:1.5}
.rb-bub.o{align-self:flex-start;border-radius:14px 14px 14px 4px;background:var(--rb-surf2);color:var(--rb-text)}
.rb-bub.m{align-self:flex-end;border-radius:14px 14px 4px 14px;background:var(--rb-acc-grad);color:var(--rb-on-acc)}
.rb-lcard{display:flex;flex-direction:column;gap:10px;padding:16px}
.rb-accpicks{display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap}
.rb-accpick{display:flex;flex-direction:column;align-items:center;gap:6px;border:0;background:none;padding:4px 2px;height:auto;min-height:44px;cursor:pointer;font-size:12px;color:var(--rb-sub);font-family:inherit;min-width:48px}
.rb-accpick i{width:40px;height:40px;flex:none;border-radius:50%;display:block}
.rb-points{display:grid;grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:10px 4px}
.rb-points .rb-accpick{min-width:0}
.rb-accpick[aria-pressed=true]{color:var(--rb-text);font-weight:700}
.rb-accpick[aria-pressed=true] i{outline:3px solid var(--rb-text);outline-offset:2px}
.rb-lfield{display:flex;flex-direction:column;gap:6px}.rb-lfield>b{font-size:14px}.rb-lfield>small{font-size:12.5px;color:var(--rb-sub);line-height:1.5;word-break:keep-all}
.rb-bigbtn{min-height:48px;justify-content:center;width:100%;font-size:15px}
.rb-scard{display:flex;flex-direction:column;padding:2px 16px 4px}
.rb-scard .h{padding:14px 0 4px}
.rb-scard.dev{border-color:var(--rb-acc2-text)}.rb-scard.dev .h{color:var(--rb-acc2-text)}
.rb-srow{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:56px;padding:8px 0;border-bottom:var(--rb-bw,1px) solid var(--rb-line2);font-size:14.5px;font-weight:500}
.rb-scard>.rb-srow:last-child{border-bottom:0}
.rb-srow .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.rb-srow small{font-size:12.5px;color:var(--rb-mute);font-weight:400;line-height:1.5;word-break:normal;overflow-wrap:anywhere;white-space:normal}
.rb-mem-embed-highlight{box-sizing:border-box;width:100%;min-width:0;max-width:100%;padding:10px 14px!important;gap:12px}.rb-mem-embed-highlight .t{flex:1 1 0;min-width:0;overflow-wrap:anywhere}.rb-mem-embed-highlight .go{flex:0 0 auto}
button.rb-srow{width:100%;background:none;border-top:0;border-left:0;border-right:0;text-align:left;color:inherit;font-family:inherit;cursor:pointer}
.rb-srow .go{color:var(--rb-mute);display:inline-flex}
.rb-srow>.rb-seg{width:min(260px,100%);flex-shrink:0}
@media (max-width:560px){.rb-srow.has-seg{flex-direction:column;align-items:stretch;gap:8px}.rb-srow.has-seg>.rb-seg{width:100%}}
@media (max-width:760px){.rb-pc-only{display:none!important}}
.rb-adv-note{margin:0;font-size:12.5px;line-height:1.7;color:var(--rb-sub);word-break:keep-all}
.rb-simple-note{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:var(--rb-r3);border:var(--rb-bw,1px) solid var(--rb-line);background:var(--rb-acc-soft)}
.rb-simple-note .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;font-size:13.5px;color:var(--rb-sub);line-height:1.55}.rb-simple-note .t b{font-size:14.5px;color:var(--rb-text)}
.rb-simple-note .acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
.rb-simple-note .rb-note-list{list-style:none;margin:8px 0;padding:0;display:grid;gap:8px;max-width:640px}.rb-note-list li{margin:0}.rb-note-list strong{font-weight:650;color:var(--rb-text);margin-right:4px}.rb-simple-note .t small{font-size:12.5px;line-height:1.5;color:var(--rb-sub);max-width:640px}
@keyframes rb-note-in{from{opacity:0;transform:translateY(10px) scale(.985)}}.rb-simple-note{scroll-margin-top:84px}.rb-note-in{animation:rb-note-in .48s cubic-bezier(.2,1.25,.35,1) both}@media (prefers-reduced-motion:reduce){.rb-note-in{animation-duration:.01s}}
@media (min-width:1000px){.rb-mem2-grid.has-adv{max-width:none;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr)}}

.rb-topnav{flex-shrink:0;display:flex;gap:6px;padding:10px 16px;overflow-x:auto;scrollbar-width:thin;background:var(--rb-surf);border-bottom:var(--rb-bw,1px) solid var(--rb-line2)}
.rb-topnav a{height:var(--rb-ctl);display:inline-flex;align-items:center;gap:8px;padding:0 14px;border-radius:999px;color:var(--rb-sub);text-decoration:none;font-size:14px;font-weight:500;cursor:pointer;white-space:nowrap;flex-shrink:0;border:var(--rb-bw,1px) solid transparent}
@media (hover: hover){.rb-topnav a:hover{background:var(--rb-hover);color:var(--rb-text)}}
.rb-topnav a[aria-current=page]{background:var(--rb-acc-soft);color:var(--rb-text);font-weight:700;border-color:var(--rb-sel-ring)}
.rb-topnav a[aria-current=page] svg{color:var(--rb-acc-text)}
.rb-topnav a small{font-size:12px;color:var(--rb-sub)}
.rb-topnav a[hidden],.rb-nav a[hidden]{display:none !important}

/* 탭마다 맨 위 줄: 위치(홈 › 탭) + 한 줄 설명 + 검색 + 도움말 */
.rb-pagehead{flex-shrink:0;display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:16px 22px 10px;position:relative}
.rb-is-home .rb-pagehead{display:none}
.rb-ph-text{flex:1;min-width:220px;display:flex;flex-direction:column;gap:3px}
.rb-crumb{display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:13px;color:var(--rb-sub)}
.rb-crumb button{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border:0;border-radius:var(--rb-r1);background:transparent;color:var(--rb-sub);font-size:13px;font-weight:500;cursor:pointer}
@media (hover: hover){.rb-crumb button:hover{background:var(--rb-hover);color:var(--rb-text)}}
.rb-crumb button.cur{color:var(--rb-text);font-weight:700;font-size:15px}
.rb-crumb .sep{color:var(--rb-grip);display:flex}
.rb-backhead{display:flex;flex-direction:column;align-items:flex-start;gap:0;min-width:0}
.rb-win .rb-backlink{display:inline-flex;align-items:center;gap:2px;min-height:44px;margin-left:-6px;padding:0 12px 0 2px;border:0;border-radius:10px;background:none;color:var(--rb-acc-text,var(--rb-acc));font:inherit;font-size:15px;font-weight:500;cursor:pointer}
.rb-backlink:focus-visible{outline:2px solid var(--rb-focus,var(--rb-acc));outline-offset:-2px}
.rb-ph-desc[hidden]{display:none}
.rb-ph-desc{font-size:13px;color:var(--rb-sub);line-height:1.5;padding-left:2px;word-break:keep-all}
.rb-ph-tools{display:flex;align-items:center;gap:8px;flex:0 1 auto}
.rb-ph-tools .rb-search{width:300px;max-width:100%;flex:0 1 300px}
.rb-nosearch .rb-ph-tools .rb-search{display:none}
.rb-help{position:absolute;right:22px;top:calc(100% - 4px);z-index:35;width:min(380px,calc(100% - 32px));padding:18px;border-radius:var(--rb-r3);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line3);box-shadow:var(--rb-shadow-sm);display:flex;flex-direction:column;gap:10px;animation:rb-pop .24s var(--rb-ease,cubic-bezier(.22,1.12,.36,1));transform-origin:top right}
.rb-help h3{margin:0;font-size:15px;display:flex;align-items:center;gap:8px}.rb-help h3 svg{color:var(--rb-acc-text)}
.rb-help ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-size:13px;color:var(--rb-sub);line-height:1.55}
.rb-help li{display:flex;gap:8px;word-break:keep-all}.rb-help li::before{content:"";flex-shrink:0;width:6px;height:6px;border-radius:99px;background:var(--rb-acc-text);margin-top:8px}

/* 홈 카드 */
.rb-home{flex:1;overflow:auto;padding:30px 30px 40px;display:flex;flex-direction:column;gap:28px;width:100%;max-width:1180px;margin:0 auto}
.rb-home-hero{display:flex;flex-direction:column;gap:6px}
.rb-home-hero h1{margin:0;font-size:30px;font-weight:700;letter-spacing:-.02em;line-height:1.25}
.rb-home-hero p{margin:0;color:var(--rb-sub);font-size:14.5px;word-break:keep-all}
.rb-home-sec{display:flex;flex-direction:column;gap:12px}
.rb-home-sec>h2{margin:0;font-size:12.5px;font-weight:700;color:var(--rb-sub);letter-spacing:.02em}
.rb-home-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.rb-home-grid.sm{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}
.rb-hcard{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:14px;padding:20px;border-radius:var(--rb-r3);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line2);box-shadow:var(--rb-shadow-card);text-align:left;cursor:pointer;color:inherit;min-height:160px;transition:transform .32s var(--rb-ease,cubic-bezier(.22,1.12,.36,1)),border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),box-shadow .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
@media (hover: hover){.rb-hcard:hover{transform:translateY(-2px);border-color:var(--rb-sel-ring);box-shadow:var(--rb-shadow-sm)}}
.rb-hcard:active{transform:translateY(0)}
.rb-hcard .ico{width:48px;height:48px;border-radius:15px;display:grid;place-items:center;background:var(--rb-acc-soft);color:var(--rb-acc-text);flex-shrink:0}
.rb-hcard b{font-size:17px;font-weight:700;letter-spacing:-.01em}
.rb-hcard small{font-size:13px;color:var(--rb-sub);line-height:1.5;word-break:keep-all}
.rb-hcard .t{display:flex;flex-direction:column;gap:5px;min-width:0}
.rb-hcard .cnt{position:absolute;top:18px;right:18px;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--rb-surf2);color:var(--rb-sub)}
.rb-hcard.main{background:var(--rb-acc-grad);color:var(--rb-on-acc);border-color:transparent}
.rb-hcard.main .ico{background:rgba(255,255,255,.22);color:var(--rb-on-acc)}
.rb-hcard.main small{color:var(--rb-on-acc);opacity:.92}
.rb-hcard.mini{min-height:0;flex-direction:row;align-items:center;gap:14px;padding:14px 16px}
.rb-hcard.mini .ico{width:40px;height:40px;border-radius:12px}
.rb-hcard.mini .t{display:flex;flex-direction:column;gap:2px;min-width:0}
.rb-hcard.mini b{font-size:15px}
.rb-home-foot{display:flex;gap:10px;flex-wrap:wrap;align-items:center;color:var(--rb-mute);font-size:12.5px}

/* 오른쪽 설명 패널 · 번호 안내 */
.rb-twocol{flex:1;display:flex;align-items:flex-start;gap:8px;container-type:inline-size}
.rb-guide{width:300px;flex-shrink:0;margin:20px 22px 20px 0;padding:18px;border-radius:var(--rb-r3);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line2);box-shadow:var(--rb-shadow-card);display:flex;flex-direction:column;gap:12px;position:sticky;top:20px}
.rb-guide-h{display:flex;align-items:center;gap:8px;color:var(--rb-acc-text)}.rb-guide-h b{font-size:15px;color:var(--rb-text)}
.rb-guide-list{display:flex;flex-direction:column;gap:6px}
.rb-guide-row{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;text-align:left;padding:10px 12px;border-radius:var(--rb-r2);border:var(--rb-bw,1px) solid var(--rb-line2);background:var(--rb-win);cursor:pointer;color:var(--rb-text)}
@media (hover: hover){.rb-guide-row:hover{border-color:var(--rb-sel-ring);background:var(--rb-hover)}}
.rb-guide-row:focus-visible{outline:3px solid var(--rb-focus);outline-offset:2px}
.rb-guide-row .q{flex:1 1 100%;font-size:13px;font-weight:600;line-height:1.4;word-break:keep-all}
.rb-guide-row small{flex:1;font-size:12px;color:var(--rb-acc-text);font-weight:600}
.rb-guide-row .go{color:var(--rb-mute);display:flex}
@container (max-width:900px){.rb-guide{display:none}}
.rb-steps{text-align:left;max-width:440px;margin:6px auto 0;display:flex;flex-direction:column;gap:10px}
.rb-steps ol{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
.rb-steps li{display:flex;gap:12px;align-items:flex-start;font-size:13px;color:var(--rb-sub);line-height:1.55;word-break:keep-all}
.rb-steps li i{flex-shrink:0;width:24px;height:24px;border-radius:99px;background:var(--rb-acc-soft);color:var(--rb-acc-text);display:grid;place-items:center;font-style:normal;font-size:12px;font-weight:800}
.rb-mem-empty{display:flex;flex-direction:column;align-items:center;gap:10px;margin:auto}

/* 칩·배지 */
.rb-chips{display:flex;align-items:center;gap:8px;padding:12px 22px 10px;flex-wrap:wrap}
.rb-chips.rb-fchips{padding-top:0;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin}
.rb-chips.rb-fchips .rb-chip{flex-shrink:0}
.rb-modbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 22px 10px}
.rb-modbar .rb-chips{padding:0;flex:1 1 auto;min-width:0}
.rb-modacts{display:flex;align-items:center;gap:8px;margin-left:auto;flex-shrink:0}
.rb-chip{height:var(--rb-ctl-sm);padding:0 14px;border-radius:999px;border:var(--rb-bw,1px) solid var(--rb-line3);background:var(--rb-surf);color:var(--rb-sub);font-size:13px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
@media (hover: hover){.rb-chip:hover{color:var(--rb-text);border-color:var(--rb-grip)}}
.rb-chip[aria-pressed=true]{border-color:var(--rb-sel-ring);background:var(--rb-acc-soft);color:var(--rb-text);font-weight:700}
.rb-chip small{opacity:.75;font-size:inherit}
.rb-traybtn{height:var(--rb-ctl-sm);padding:0 10px 0 12px;border-radius:999px;border:var(--rb-bw,1px) solid var(--rb-line3);background:var(--rb-surf);color:var(--rb-sub);font-size:13px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:6px;flex-shrink:0;white-space:nowrap;transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
@media (hover: hover){.rb-traybtn:hover{color:var(--rb-text);border-color:var(--rb-grip)}}
.rb-traybtn b{font-weight:600;color:var(--rb-text)}
.rb-traybtn.on{border-color:var(--rb-sel-ring);background:var(--rb-acc-soft)}
.rb-traybtn[aria-expanded=true]{border-color:var(--rb-sel-ring);color:var(--rb-text)}
.rb-traybtn .chev{display:flex;transition:transform .18s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-traybtn[aria-expanded=true] .chev{transform:rotate(180deg)}
.rb-tray{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:0 22px 12px;animation:rb-expand .28s var(--rb-ease,cubic-bezier(.22,1.12,.36,1));transform-origin:top}
.rb-tray .rb-chip{flex-shrink:0}
.rb-badge{display:inline-flex;align-items:center;font-size:11px;font-weight:600;border-radius:999px;padding:2px 9px;white-space:nowrap;flex-shrink:0}
.k-acc{color:var(--rb-acc-text);background:var(--rb-acc-soft)}.k-acc2{color:var(--rb-acc2-text);background:var(--rb-acc2-soft)}
.k-warn{color:var(--rb-warn);background:var(--rb-warn-soft)}.k-ok{color:var(--rb-teal);background:var(--rb-teal-soft)}
.k-danger{color:var(--rb-rose);background:var(--rb-rose-soft)}.k-mute{color:var(--rb-sub);background:var(--rb-surf2)}

/* 목록 줄: 둥근 카드 줄 (어디를 잡아도 끌 수 있어요) */
.rb-list{flex:1;padding:4px 22px 22px;display:flex;flex-direction:column;gap:8px}
.rb-row{display:flex;align-items:center;gap:12px;padding:var(--rb-row-py) 16px;border-radius:var(--rb-r3);cursor:pointer;border:var(--rb-bw,1px) solid var(--rb-line2);background:var(--rb-surf);box-shadow:var(--rb-shadow-card);text-align:left;width:100%;color:inherit;transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),box-shadow .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),opacity .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
@media (hover: hover){.rb-row:hover{border-color:var(--rb-line3);background:var(--rb-surf);box-shadow:var(--rb-shadow-sm)}}
.rb-row[aria-selected=true]{background:linear-gradient(var(--rb-sel-bg),var(--rb-sel-bg)),var(--rb-surf);border-color:var(--rb-sel-ring);box-shadow:inset 0 0 0 1px var(--rb-sel-ring)}
.rb-row .grip{color:var(--rb-grip);cursor:grab;flex-shrink:0;display:flex}
.rb-row .txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.rb-row .ttl{display:flex;align-items:center;gap:8px;min-width:0}
.rb-row .name{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-row .meta{font-size:12px;color:var(--rb-mute)}
@media (max-width:900px){.rb-row .rb-rowedit{font-size:0;gap:0;padding-inline:10px}.rb-row .name{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}}
.rb-row.off{background:transparent;box-shadow:none}
.rb-row.off .name{color:var(--rb-mute)}
.rb-row{-webkit-touch-callout:none}
.rb-mcb{display:none;flex-shrink:0;width:22px;height:22px;border-radius:7px;border:2px solid var(--rb-grip);align-items:center;justify-content:center;cursor:pointer;color:var(--rb-on-acc);margin:-4px -2px}
.rb-mcb::after{content:'';width:10px;height:6px;border:2.5px solid currentColor;border-top:0;border-right:0;transform:rotate(-45deg) translate(1px,-1px);opacity:0}
.picking .rb-mcb{display:flex}
.picking .rb-row{user-select:none;-webkit-user-select:none}
.rb-row.picked{background:linear-gradient(var(--rb-acc-soft),var(--rb-acc-soft)),var(--rb-surf);box-shadow:inset 0 0 0 1px var(--rb-sel-ring)}
.rb-row.picked .rb-mcb{background:var(--rb-acc-grad);border-color:transparent}
.rb-row.picked .rb-mcb::after{opacity:1}
.rb-pickbar{display:flex;flex-shrink:0;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 10px;margin:0 22px 6px;border-radius:var(--rb-r2);background:var(--rb-sel-bg);border:var(--rb-bw,1px) solid var(--rb-sel-ring)}
.rb-pickbar b{font-size:13px;margin-right:auto}
.rb-pickbar[hidden]{display:none}
.rb-folder{height:calc(var(--rb-ctl) - 2px);display:flex;align-items:center;gap:10px;padding:0 12px;margin-top:6px;border:0;border-radius:var(--rb-r2);background:transparent;color:var(--rb-text);cursor:pointer;text-align:left;width:100%}
@media (hover: hover){.rb-folder:hover{background:var(--rb-hover)}}
.rb-folder .chev{color:var(--rb-sub);transition:transform .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1));display:flex}
.rb-folder[aria-expanded=true] .chev{transform:rotate(90deg)}
.rb-folder b{font-size:13px;font-weight:700}.rb-folder small{font-size:12px;color:var(--rb-mute)}
.rb-folder-body{display:flex;flex-direction:column;gap:8px;padding-left:14px;margin-left:16px;box-shadow:inset 2px 0 0 var(--rb-line2)}

/* 스위치: 색 + 글자(켜짐/꺼짐)로 상태를 알려 줘요 */
.rb-switch{position:relative;flex-shrink:0;width:66px;height:30px;border-radius:999px;border:var(--rb-bw,1px) solid var(--rb-line3);padding:0;cursor:pointer;background:var(--rb-track-off);transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1));display:inline-block}
.rb-switch>span{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:999px;background:var(--rb-knob-off);box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .16s cubic-bezier(.2,.7,.2,1)}
.rb-switch::after{content:"꺼짐";position:absolute;right:9px;top:50%;transform:translateY(-50%);font-size:11px;font-weight:700;color:var(--rb-off-text,var(--rb-text));pointer-events:none;line-height:1}
.rb-switch[aria-checked=true]{background:var(--rb-acc-grad);border-color:transparent}
.rb-switch[aria-checked=true]>span{background:var(--rb-knob-on);transform:translateX(36px)}
.rb-switch[aria-checked=true]::after{content:"켜짐";right:auto;left:10px;color:var(--rb-on-acc)}
.rb-switch[disabled]{opacity:.5;cursor:not-allowed}

/* 카드·필드 */
.rb-card{border-radius:var(--rb-r3);background:var(--rb-surf);overflow:hidden}
.rb-card.pad{padding:18px}
.rb-card.bordered{border:var(--rb-bw,1px) solid var(--rb-line2);box-shadow:var(--rb-shadow-card)}
.rb-discover{padding:14px 16px}
.rb-mem-chg{padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.rb-kv{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--rb-line2);font-size:13px}
.rb-kv:last-child{border-bottom:0}.rb-kv>span:first-child{flex:1}.rb-kv>span:last-child{font-size:12px;color:var(--rb-sub)}
.rb-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.rb-stat{padding:12px 14px;border-radius:var(--rb-r2);background:var(--rb-surf)}
.rb-stat small{display:block;font-size:11px;color:var(--rb-sub)}.rb-stat b{display:block;font-size:18px;font-weight:600;margin-top:2px}
.rb-label{font-size:12px;font-weight:700;color:var(--rb-sub)}
.rb-h2{margin:0;font-size:20px;font-weight:700;line-height:1.35;letter-spacing:-.01em}
.rb-h3{margin:0;font-size:16px;font-weight:600}
.rb-p{margin:0;font-size:13px;color:var(--rb-sub);line-height:1.6}
.rb-muted{font-size:12px;color:var(--rb-mute);line-height:1.5}
.rb-rcount{align-self:flex-end;font-variant-numeric:tabular-nums}.rb-dialog .rb-rcount.over{color:var(--rb-danger)!important;font-weight:600}
.rb-input{height:calc(var(--rb-ctl) + 2px);width:100%;padding:0 14px;border-radius:var(--rb-r2);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line3);color:var(--rb-text);font-size:14px;outline:none}
/* 여러 줄 칸은 줄 수(rows)대로 커진다. :where라 따로 정한 높이가 있으면 그쪽이 이긴다 (신고 #334) */
:where(textarea).rb-input{height:auto;padding:10px 14px;line-height:1.5}
.rb-input:focus{border-color:var(--rb-sel-ring);box-shadow:0 0 0 3px var(--rb-acc-soft)}
.rb-field{display:flex;flex-direction:column;gap:6px}
.rb-seg{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);padding:4px;border-radius:var(--rb-r2);background:var(--rb-surf2);border:var(--rb-bw,1px) solid var(--rb-line2)}
.rb-seg button{height:calc(var(--rb-ctl) - 6px);border:0;border-radius:var(--rb-r1);background:transparent;color:var(--rb-sub);font-size:13px;cursor:pointer}
@media (hover: hover){.rb-seg button:hover{color:var(--rb-text)}}
.rb-seg-nowrap .rb-seg button{white-space:nowrap;padding:0 10px}
.rb-seg button[aria-checked=true]{background:var(--rb-surf);color:var(--rb-text);font-weight:700;box-shadow:var(--rb-shadow-card),inset 0 0 0 1px var(--rb-line3)}
.rb-fld{display:grid;gap:10px;padding:14px 16px;border-radius:var(--rb-r2);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line2)}
.rb-fld.row{display:flex;align-items:center;justify-content:space-between;gap:14px}
.rb-fld .rb-opts{grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}.rb-fld .rb-opt{padding:10px 12px}
.rb-flds{display:grid;gap:10px}
.rb-fld-top{display:flex;align-items:center;justify-content:space-between;gap:12px}
.rb-fld-lab{min-width:0;display:grid;gap:2px}.rb-fld-lab b{font-size:14px;color:var(--rb-text)}.rb-fld-lab small{font-size:12.5px;color:var(--rb-sub);line-height:1.45;word-break:keep-all}
.rb-fld-val{display:flex;align-items:center;gap:6px;flex-shrink:0}
.rb-fld-val .rb-input{width:76px;height:34px;padding:0 8px;text-align:center;font-weight:700}
.rb-fld-ends{display:flex;justify-content:space-between;font-size:11px;margin-top:-4px}
.rb-fld select.rb-input{width:100%}
.rb-range{--pct:0%;-webkit-appearance:none;appearance:none;width:100%;height:6px;margin:6px 0;border-radius:99px;outline:none;cursor:pointer;background:linear-gradient(to right,var(--rb-acc-grad-solid,var(--rb-text)) var(--pct),var(--rb-line3) var(--pct))}
.rb-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:20px;height:20px;border-radius:50%;background:var(--rb-surf);border:2px solid var(--rb-text);box-shadow:var(--rb-shadow-card);cursor:grab}
.rb-range::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:var(--rb-surf);border:2px solid var(--rb-text);box-shadow:var(--rb-shadow-card);cursor:grab}
.rb-range::-moz-range-track{background:transparent}
.rb-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px var(--rb-acc-soft)}.rb-range:focus-visible::-moz-range-thumb{box-shadow:0 0 0 4px var(--rb-acc-soft)}
.rb-range:disabled{opacity:.45;cursor:not-allowed}
.rb-empty{padding:44px 20px;text-align:center;color:var(--rb-mute);font-size:13px;line-height:1.7}.rb-empty-card{display:flex;flex-direction:column;align-items:center;gap:8px;max-width:420px;margin:0 auto}.rb-empty-card .ico{width:56px;height:56px;border-radius:18px;background:var(--rb-acc-soft);color:var(--rb-acc-text);display:flex;align-items:center;justify-content:center}.rb-empty-card b{font-size:16px;color:var(--rb-text)}.rb-empty-card p{margin:0;word-break:keep-all}.rb-tour-card{position:absolute;z-index:80;width:min(340px,calc(100% - 24px));display:flex;flex-direction:column;gap:12px;padding:18px 18px 16px;border-radius:var(--rb-r4);background:var(--rb-win);border:var(--rb-bw,1px) solid var(--rb-line3);box-shadow:var(--rb-shadow);animation:rb-in .26s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
.rb-tour-card.center{left:50%;top:50%;transform:translate(-50%,-50%);width:min(400px,calc(100% - 24px))}
.rb-tour-card .head{display:flex;align-items:center;gap:10px}
.rb-tour-card .ico{width:40px;height:40px;border-radius:13px;background:var(--rb-acc-soft);color:var(--rb-acc-text);display:flex;align-items:center;justify-content:center;flex:none}
.rb-tour-card h2{margin:0;font-size:17px}
.rb-tour-card p{margin:0;font-size:14px;line-height:1.7;word-break:keep-all;color:var(--rb-mute)}
.rb-tour-card .dots{display:flex;gap:6px}
.rb-tour-card .dots i{width:7px;height:7px;border-radius:4px;background:var(--rb-line3);transition:width .18s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-tour-card .dots i.on{background:var(--rb-acc-text);width:20px}
.rb-tour-card .acts{display:flex;gap:8px;width:100%;justify-content:space-between;align-items:center}
.rb-tour-card .acts .r{display:flex;gap:8px}
.rb-tour-ring{position:absolute;z-index:79;pointer-events:none;border-radius:var(--rb-r3);outline:3px solid var(--rb-acc-text);outline-offset:0;animation:rb-tour-pulse 1.4s ease-in-out infinite;transition:left .22s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),top .22s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),width .22s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),height .22s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}.rb-tour-ring[hidden]{display:none}
@keyframes rb-tour-pulse{0%,100%{box-shadow:0 0 0 0 var(--rb-acc-soft)}50%{box-shadow:0 0 0 10px var(--rb-acc-soft)}}
.rb-tour{align-items:center;text-align:center;gap:10px}.rb-tour .ico{width:68px;height:68px;border-radius:22px;background:var(--rb-acc-soft);color:var(--rb-acc-text);display:flex;align-items:center;justify-content:center}.rb-tour h2{margin:6px 0 0;font-size:19px}.rb-tour p{margin:0;font-size:14px;line-height:1.7;word-break:keep-all;color:var(--rb-mute)}.rb-tour .dots{display:flex;gap:6px;margin:6px 0}.rb-tour .dots i{width:7px;height:7px;border-radius:4px;background:var(--rb-line3);transition:width .18s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}.rb-tour .dots i.on{background:var(--rb-acc-text);width:20px}.rb-tour .acts{display:flex;gap:8px;width:100%;justify-content:space-between;align-items:center}.rb-tour .acts .r{display:flex;gap:8px}.rb-tip{position:fixed;z-index:99999;max-width:260px;padding:7px 11px;border-radius:10px;background:var(--rb-text);color:var(--rb-win);font-size:12.5px;line-height:1.5;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.25);word-break:keep-all}.rb-empty-card .acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:8px}
.rb-section{padding:20px 22px;display:flex;flex-direction:column;gap:20px}
.rb-section.rb-scroll>*{flex-shrink:0}

/* 진행 · 알림 */
.rb-progress{height:8px;border-radius:999px;background:var(--rb-track-off);overflow:hidden}
.rb-progress>i{display:block;height:100%;width:0;border-radius:999px;background:var(--rb-deco-grad);transition:width .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-note{display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border-radius:var(--rb-r2);font-size:13px;line-height:1.6}
.rb-note.warn{background:var(--rb-warn-soft);color:var(--rb-text);box-shadow:inset 0 0 0 1px var(--rb-warn)}
.rb-note.warn svg{color:var(--rb-warn);flex-shrink:0}
.rb-note.info{background:var(--rb-surf2);color:var(--rb-sub)}
.rb-note.info svg{color:var(--rb-acc-text);flex-shrink:0}
.rb-note.err{background:var(--rb-danger-soft);box-shadow:inset 0 0 0 1px var(--rb-danger)}
.rb-note.err svg{color:var(--rb-danger);flex-shrink:0}
.rb-toasts{position:absolute;left:20px;bottom:20px;display:flex;flex-direction:column;gap:8px;z-index:56;pointer-events:none}   /* 2.5.7: 창(.rb-modal 50) 위. 창 뒤에 깔려 ‘되돌리기’가 안 눌렸다 */
.rb-toast:not(.err):not(:has(.act)){pointer-events:none!important}   /* 누를 것이 없는 알림은 뒤의 버튼을 막지 않는다 */
.rb-toast{pointer-events:auto;display:flex;align-items:center;gap:12px;padding:12px 14px 12px 16px;border-radius:var(--rb-r3);background:var(--rb-toast);border:var(--rb-bw,1px) solid var(--rb-line3);box-shadow:var(--rb-shadow-sm);font-size:13px;animation:rb-in .28s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
.rb-toast svg{flex-shrink:0;color:var(--rb-ok)}.rb-toast.err svg{color:var(--rb-danger)}
.rb-toast .act{flex:none;white-space:nowrap;height:36px;padding:0 12px;border-radius:var(--rb-r1);border:0;background:var(--rb-acc-soft);color:var(--rb-acc-text);font-size:13px;font-weight:600;cursor:pointer}
.rb-drop{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:var(--rb-backdrop);border-radius:var(--rb-r4)}
.rb-drop>div{display:flex;align-items:center;gap:12px;padding:28px 36px;border-radius:var(--rb-r4);border:2px dashed var(--rb-sel-ring);background:var(--rb-win);color:var(--rb-acc-text);font-size:15px;font-weight:600}
@keyframes rb-in{from{opacity:0;transform:translateY(10px) scale(.992)}to{opacity:1;transform:none}}
@keyframes rb-fade{from{opacity:0}to{opacity:1}}
@keyframes rb-pop{from{opacity:0;transform:scale(.94) translateY(-6px)}to{opacity:1;transform:none}}
@keyframes rb-rot{to{transform:rotate(360deg)}}
@keyframes rb-shimmer{from{background-position:100% 0}to{background-position:-100% 0}}
@keyframes rb-flash{from{background:var(--rb-acc-soft);box-shadow:inset 0 0 0 1px var(--rb-sel-ring)}}
@keyframes rb-expand{from{opacity:0;transform:translateY(-8px) scaleY(.98)}to{opacity:1;transform:none}}

/* 움직임: 로딩 · 강조 */
.rb-loading{display:flex;flex-direction:column;gap:8px;padding:12px 22px;animation:rb-fade .2s var(--rb-ease,cubic-bezier(.22,1.12,.36,1)) .12s both}
.rb-skel-row{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:var(--rb-r3);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line2);animation:rb-in .32s var(--rb-ease,cubic-bezier(.22,1.12,.36,1)) var(--d,0ms) both}
.rb-skel{display:block;border-radius:8px;background:linear-gradient(90deg,var(--rb-surf2) 25%,var(--rb-hover) 50%,var(--rb-surf2) 75%);background-size:200% 100%;animation:rb-shimmer 1.3s linear infinite}
.rb-loading-label{display:flex;align-items:center;justify-content:center;gap:8px;padding:16px 0 4px;color:var(--rb-mute);font-size:13px}
.rb-spin{display:inline-block;width:14px;height:14px;border-radius:50%;border:2px solid var(--rb-line3);border-top-color:var(--rb-acc-text);animation:rb-rot .7s linear infinite;vertical-align:-2px;flex-shrink:0}
.rb-row.just-moved{animation:rb-flash .7s ease-out}
.rb-folder-body.just-opened{animation:rb-expand .26s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
.rb-btn:active:not([disabled]),.rb-icon-btn:active:not([disabled]){transform:translateY(1px)}

/* 대화상자 · 시트 · 메뉴 */
.rb-modal{position:absolute;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--rb-backdrop);animation:rb-fade .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-dialog{width:100%;max-width:440px;border-radius:var(--rb-r4);background:var(--rb-win);border:var(--rb-bw,1px) solid var(--rb-line3);box-shadow:var(--rb-shadow);padding:24px;display:flex;flex-direction:column;gap:14px;animation:rb-in .26s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
/* 빠른 판(z 70)에서 연 확인 창·메뉴가 판 뒤에 깔려 눌리지 않던 것(2.8.2). 판은 닫히면 사라지므로 떠 있는 동안만 올린다 */
.rb-win:has(>.rb-mquick)>.rb-modal{z-index:71}.rb-win:has(>.rb-mquick)>:is(.rb-menu,.rb-pop,.rb-lightbox){z-index:72}
.rb-dialog .btns,.rb-dialog-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
/* 2.5.7: 긴 창에서 '닫기·저장'이 맨 아래까지 내려야만 보이던 것 → 마지막 단추 줄을 창 아래에 붙여 둔다 */
.rb-dialog>:is(.btns,.rb-dialog-actions):last-child{position:sticky;bottom:calc(var(--dlg-p,24px)*-1);z-index:4;margin:0 calc(var(--dlg-p,24px)*-1) calc(var(--dlg-p,24px)*-1);padding:12px var(--dlg-p,24px) 18px;background:var(--rb-win);border-radius:0 0 var(--rb-r4) var(--rb-r4)}
.rb-updbtn .v{font-style:normal}
.rb-dialog.rb-ea{--dlg-p:0px}
.rb-skin-glass .rb-dialog>:is(.btns,.rb-dialog-actions):last-child{background:color-mix(in srgb,var(--rb-gbg) 92%,white 8%)}.rb-skin-glass.rb-glass-light .rb-dialog>:is(.btns,.rb-dialog-actions):last-child{background:#fff}
/* 2.5.7: 아주 작은 단추(설명 i·?·빼기·글 링크)는 겉모양은 두고 누르는 자리만 넓힌다. 이름 없는 small은 11px보다 작아지지 않게 */
:is(.rb-ibtn,.rb-help-q,.rb-guideq,.rb-textlink)::after{content:"";position:absolute;inset:-8px}.rb-bzb::after{content:"";position:absolute;inset:-7px -1px}
:where(.rb-win) small{font-size:max(11px,.86em)}
.rb-dialog>*{flex-shrink:0}.rb-modal>.rb-dialog,.rb-modal>.rb-card-dialog,.rb-modal>.rb-seed-dlg{max-height:100%!important;overflow-y:auto;overscroll-behavior:contain}   /* 신고 #108: 창이 낮아지면 입력칸이 0으로 줄지 않고 창이 스크롤 · 신고 #309: 창 안 인라인 max-height:90vh(화면 기준)가 Dusk 창보다 커서 아래가 잘렸다 → 늘 Dusk 창 높이 안으로 */
.rb-menu{position:absolute;z-index:60;min-width:210px;padding:6px;border-radius:var(--rb-r3);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line3);box-shadow:var(--rb-shadow-sm);display:flex;flex-direction:column;animation:rb-pop .24s var(--rb-ease,cubic-bezier(.22,1.12,.36,1));transform-origin:top right}
.rb-menu button{height:var(--rb-ctl);display:flex;align-items:center;gap:10px;padding:0 12px;border:0;border-radius:var(--rb-r1);background:transparent;color:var(--rb-text);font-size:13px;cursor:pointer;text-align:left}
.rb-menu button:focus-visible{background:var(--rb-hover);outline:none}
.rb-menu button[aria-current=true]{background:var(--rb-acc-soft);font-weight:700}
@media (hover: hover){.rb-menu button:hover{background:var(--rb-hover)}}
.rb-menu button.danger{color:var(--rb-danger)}
.rb-menu hr{border:0;border-top:1px solid var(--rb-line2);margin:4px 0}
.rb-swatches{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.rb-swatch{width:32px;height:32px;border-radius:999px;border:0;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
.rb-swatch[aria-pressed=true]{box-shadow:0 0 0 2px var(--rb-win),0 0 0 4px var(--rb-text)}
.rb-presets{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.rb-preset{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:10px;border-radius:var(--rb-r2);cursor:pointer;color:var(--rb-text);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line3);position:relative}
@media (hover: hover){.rb-preset:hover{border-color:var(--rb-grip)}}
.rb-preset[aria-pressed=true]{border-color:var(--rb-text);box-shadow:0 0 0 1px var(--rb-text)}
.rb-preset[aria-pressed=true]::after{content:"✓ 사용 중";position:absolute;top:16px;right:16px;font-size:11px;font-weight:700;color:#fff;background:rgba(0,0,0,.62);padding:2px 8px;border-radius:999px}
.rb-preset i{display:block;width:100%;height:34px;border-radius:var(--rb-r1)}
.rb-color{display:flex;align-items:center;gap:10px;height:48px;padding:0 12px;border-radius:var(--rb-r2);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line3);cursor:pointer}
.rb-color input{width:28px;height:28px;border:0;padding:0;background:transparent;cursor:pointer}
.rb-color span{flex:1;font-size:13px}.rb-color small{font-size:12px;color:var(--rb-sub)}

/* 고르기 카드(설정): 그림 + 이름 + 한 줄 설명 */
.rb-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.rb-opt{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:var(--rb-r2);border:var(--rb-bw,1px) solid var(--rb-line3);background:var(--rb-surf);cursor:pointer;text-align:left;color:var(--rb-text);position:relative}
@media (hover: hover){.rb-opt:hover{border-color:var(--rb-grip)}}
.rb-opt[aria-checked=true]{border-color:var(--rb-text);box-shadow:0 0 0 1px var(--rb-text)}
.rb-opt[aria-checked=true]::after{content:"✓";position:absolute;top:10px;right:10px;width:22px;height:22px;border-radius:99px;background:var(--rb-text);color:var(--rb-win);display:grid;place-items:center;font-size:12px;font-weight:800}
.rb-opt b{font-size:14px;padding-right:26px;word-break:keep-all}.rb-opt small{font-size:12px;color:var(--rb-sub);line-height:1.45;word-break:keep-all}
.rb-opt .pic{height:58px;border-radius:var(--rb-r1);background:var(--rb-surf2);border:1px solid var(--rb-line2);display:flex;gap:4px;padding:6px;overflow:hidden}
.rb-opt .pic i{display:block;border-radius:4px;background:var(--rb-line3)}
.rb-opt .pic i.a{background:var(--rb-acc-a)}
.rb-toggle{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:var(--rb-r2);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line2)}
.rb-toggle .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rb-toggle b{font-size:14px}.rb-toggle small{font-size:12.5px;color:var(--rb-sub);line-height:1.5;word-break:keep-all}
.rb-fold{border-radius:var(--rb-r2);border:var(--rb-bw,1px) solid var(--rb-line2);background:var(--rb-surf)}
.rb-fold>summary{display:flex;align-items:center;gap:8px;min-height:var(--rb-ctl);padding:0 14px;cursor:pointer;font-size:13px;font-weight:600;color:var(--rb-sub);list-style:none}
.rb-fold>summary::-webkit-details-marker{display:none}
.rb-fold>summary::after{content:"▾";margin-left:auto}
.rb-fold[open]>summary::after{content:"▴"}
.rb-fold>div{padding:4px 14px 14px;display:flex;flex-direction:column;gap:10px}

/* 전체 화면 패널(에디터·에셋 관리자) */
.rb-full{position:absolute;inset:0;z-index:25;display:flex;flex-direction:column;background:var(--rb-win);animation:rb-in .26s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
.rb-full-head{min-height:60px;flex-shrink:0;display:flex;align-items:center;gap:10px;padding:8px 16px;background:var(--rb-surf);border-bottom:var(--rb-bw,1px) solid var(--rb-line2);flex-wrap:wrap}
.rb-full-head .ttl{flex:1;min-width:120px;display:flex;flex-direction:column}
.rb-full-head .ttl small{font-size:11px;color:var(--rb-sub)}.rb-full-head .ttl b{font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-tabs{display:flex;gap:4px;padding:8px 16px 0;background:var(--rb-surf);border-bottom:var(--rb-bw,1px) solid var(--rb-line2);overflow-x:auto;flex-shrink:0}
.rb-tabs button{height:var(--rb-ctl);padding:0 14px;border:0;border-bottom:3px solid transparent;background:transparent;color:var(--rb-sub);font-size:14px;font-weight:500;cursor:pointer;white-space:nowrap}
.rb-tabs button[aria-selected=true]{color:var(--rb-text);border-bottom-color:var(--rb-acc-text);font-weight:600}
.rb-tabs button small{margin-left:6px;font-size:12px;opacity:.75}
.rb-split{flex:1;display:flex;min-height:0}
.rb-split>*{min-height:0}
.rb-scroll,.rb-split>.pane,.rb-side-list{-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.rb-split>.side{width:320px;flex-shrink:0;border-right:var(--rb-bw,1px) solid var(--rb-line2);background:var(--rb-surf);display:flex;flex-direction:column;min-height:0}
.rb-split>.pane{flex:1;min-width:0;overflow:auto;padding:20px;display:flex;flex-direction:column;gap:16px}
.rb-side-tools{display:flex;gap:6px;padding:12px;border-bottom:1px solid var(--rb-line2);flex-wrap:wrap}
.rb-side-list{flex:1;overflow:auto;padding:8px;display:flex;flex-direction:column;gap:2px}
.rb-item{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:var(--rb-r1);border:0;background:transparent;color:var(--rb-text);text-align:left;cursor:pointer;width:100%;font-size:13px}
@media (hover: hover){.rb-item:hover{background:var(--rb-hover)}}
.rb-item[aria-selected=true]{background:var(--rb-sel-bg);box-shadow:inset 0 0 0 1px var(--rb-sel-ring)}
.rb-item .t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-item.off .t{color:var(--rb-mute);text-decoration:line-through}
.rb-item.child{padding-left:28px}
.rb-item-row{display:flex;align-items:center;gap:2px;border-radius:10px}
.rb-item-row>.grip{color:var(--rb-grip);cursor:grab;display:flex;padding:6px 2px;flex-shrink:0;touch-action:none}
.rb-item-row>.rb-item{flex:1;min-width:0}
.rb-item.divider .t{color:var(--rb-mute);font-size:12px;letter-spacing:.02em}
.rb-item.divider{padding-top:6px;padding-bottom:6px}
.rb-form{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.rb-form .wide{grid-column:1/-1}
.rb-textarea{width:100%;min-height:120px;padding:12px 14px;border-radius:var(--rb-r2);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line3);color:var(--rb-text);font:13px/1.6 ui-monospace,'JetBrains Mono',Consolas,'D2Coding',monospace;resize:vertical;outline:none;tab-size:4}
.rb-textarea:focus{border-color:var(--rb-sel-ring);box-shadow:0 0 0 3px var(--rb-acc-soft)}
.rb-textarea.tall{min-height:max(300px,46vh)}
.rb-check{display:flex;align-items:center;gap:10px;min-height:44px;font-size:13px;cursor:pointer}
.rb-check input{width:18px;height:18px;accent-color:var(--rb-acc-a);margin:0}
select.rb-input{appearance:auto}
.rb-issues{display:flex;flex-direction:column;gap:6px}
.rb-issue{display:flex;gap:8px;align-items:flex-start;font-size:12px;padding:8px 10px;border-radius:10px;background:var(--rb-surf2);cursor:pointer;border:0;color:var(--rb-text);text-align:left;width:100%}
.rb-issue.err svg{color:var(--rb-danger)}.rb-issue.warn svg{color:var(--rb-warn)}
.rb-cbs{display:flex;flex-direction:column;gap:4px;max-height:60vh;overflow:auto}
.rb-cbs button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px;border-radius:10px;border:0;background:var(--rb-surf);color:var(--rb-text);cursor:pointer;text-align:left}
.rb-cbs code{font:12px ui-monospace,Consolas,monospace;color:var(--rb-acc-text)}.rb-cbs span{font-size:12px;color:var(--rb-sub)}
/* 에셋 격자 */
.rb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px;align-content:start}
.rb-tile{position:relative;display:flex;flex-direction:column;border-radius:var(--rb-r2);background:var(--rb-surf);border:var(--rb-bw,1px) solid var(--rb-line2);box-shadow:var(--rb-shadow-card);overflow:hidden;cursor:pointer;text-align:left;padding:0;color:var(--rb-text)}
.rb-tile[aria-selected=true]{border-color:var(--rb-acc-text);box-shadow:0 0 0 2px var(--rb-sel-ring)}
.rb-tile .img{aspect-ratio:1/1;width:100%;background:var(--rb-surf2) center/contain no-repeat;display:flex;align-items:center;justify-content:center;color:var(--rb-mute)}
.rb-tile img{width:100%;height:100%;object-fit:contain;display:block}
.rb-tile .cap{padding:6px 8px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-tile .cap small{display:block;color:var(--rb-mute);font-size:11px}
.rb-tile .sel{position:absolute;top:6px;left:6px;width:22px;height:22px;border-radius:7px;background:var(--rb-win);border:1px solid var(--rb-line3);display:flex;align-items:center;justify-content:center;color:var(--rb-on-acc)}
.rb-tile[aria-selected=true] .sel{background:var(--rb-acc-grad);border:0}
/* 에셋 목록 보기: 캐릭터별 묶음 */
.rb-grid.list{display:flex;flex-direction:column;gap:4px}
.rb-viewtoggle{position:relative;display:inline-grid;grid-template-columns:1fr 1fr;padding:3px;border-radius:12px;background:var(--rb-surf);border:1px solid var(--rb-line3);flex-shrink:0}
.rb-viewtoggle>i{position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:9px;background:var(--rb-acc-grad);box-shadow:0 2px 8px rgba(0,0,0,.25);transition:transform .2s cubic-bezier(.2,.7,.2,1)}
.rb-viewtoggle[data-v=list]>i{transform:translateX(100%)}
.rb-viewtoggle button{position:relative;z-index:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 14px;border:0;background:transparent;color:var(--rb-sub);font-size:13px;font-weight:500;cursor:pointer;transition:color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-viewtoggle button[aria-checked=true]{color:var(--rb-on-acc);font-weight:600}
.rb-am-group{margin-top:6px}
.rb-am-group.sub{margin-top:2px;min-height:36px;font-size:13px}
.rb-am-group[aria-expanded=true] .chev{transform:rotate(90deg)}
.rb-am-group-body{display:flex;flex-direction:column;gap:4px;padding-left:14px;animation:rb-expand .26s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
.rb-grid.list .rb-tile{flex-direction:row;align-items:center;gap:10px;padding:6px 10px 6px 40px;min-height:52px}
.rb-grid.list .rb-tile .img{width:40px;height:40px;aspect-ratio:auto;flex-shrink:0;border-radius:8px;overflow:hidden}
.rb-grid.list .rb-tile .cap{flex:1;min-width:0;padding:0;font-size:13px}
.rb-grid.list .rb-tile .cap small{display:inline;margin-left:8px}
.rb-grid.list .rb-tile .sel{top:50%;left:10px;transform:translateY(-50%)}
.rb-folders{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.rb-lightbox{position:absolute;inset:0;z-index:55;background:rgba(5,6,12,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px}
.rb-lightbox img{max-width:100%;max-height:calc(100% - 80px);object-fit:contain;border-radius:8px}
.rb-lightbox .bar{display:flex;gap:8px;align-items:center;color:#e9eaf6;font-size:13px;flex-wrap:wrap;justify-content:center}
@media (max-width: 760px){
  .rb-split{flex-direction:column}
  .rb-split>.side{width:auto;max-height:38%;border-right:0;border-bottom:1px solid var(--rb-line2)}
  .rb-split>.pane{padding:14px}
  .rb-split>aside{width:auto !important;border-left:0 !important;border-top:1px solid var(--rb-line2);max-height:45%}
  .rb-grid{grid-template-columns:repeat(auto-fill,minmax(100px,1fr))}
  .rb-am-info.none{display:none !important}
  .rb-am-thumb{max-height:140px !important}
  .rb-split.m-list>.side{max-height:none;flex:1;border-bottom:0}
  .rb-split.m-list>.pane{display:none}
  .rb-split.m-item>.side{display:none}
  .rb-hist-root{flex-direction:column;flex-wrap:nowrap}
  .rb-hist-pane{min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
}
.rb-mobile-only{display:none}
@media (max-width: 760px){ .rb-mobile-only{display:block} }

/* 모바일: 아래 탭 바(홈·모듈·캐릭터·기억·더보기), 상세는 시트 */
.rb-tabbar{display:none}
.rb-tabbar a[hidden]{display:none!important}
.rb-sheet-back{display:none}
.rb-sheet-head{display:none}
@media (max-width: 760px){
  .rb-root{padding:0}
  .rb-win{max-width:none;max-height:none;border-radius:0;border:0}
  .rb-brand small{display:none}
  .rb-head{padding:0 12px;gap:8px;height:56px}
  .rb-head .rb-btn .lbl{display:none}.rb-head .rb-btn{width:44px;padding:0}
  .rb-head .rb-updbtn{width:auto;padding:0 12px}.rb-head .rb-updbtn .lbl{display:inline;font-size:13px}.rb-head .rb-updbtn .lbl .v{display:none}   /* 2.5.7: 폰에서 글자 없는 빨간 단추만 보여 무엇인지 몰랐다 */
  .rb-nav,.rb-topnav,.rb-navwrap{display:none !important}
  .rb-in-more .rb-morenav{display:flex;gap:8px;padding:10px 16px 4px;overflow-x:auto;scrollbar-width:none;flex-shrink:0}
  .rb-morenav .rb-chip{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px}
  .rb-morenav .rb-chip[aria-pressed=true]{background:var(--rb-text);color:var(--rb-win);border-color:var(--rb-text)}
  .rb-interim{padding:12px 16px 24px}
  .rb-mem2{padding:12px 16px 24px}
  .rb-pagehead{padding:12px 16px 8px;gap:8px}
  .rb-ph-tools{width:100%}
  .rb-ph-tools .rb-search{width:auto;flex:1 1 auto;max-width:none;height:44px}
  .rb-help{right:12px;left:12px;width:auto}
  .rb-home{padding:18px 16px 28px;gap:22px}
  .rb-home-hero h1{font-size:24px}
  .rb-home-grid,.rb-home-grid.sm{grid-template-columns:1fr;gap:10px}
  .rb-hcard{min-height:0;padding:16px;gap:14px;flex-direction:row;align-items:center}
  .rb-hcard .ico{width:46px;height:46px}
  .rb-hcard b{font-size:16px}
  .rb-hcard .cnt{top:12px;right:12px}
  .rb-kbd{display:none}
  .rb-tabbar{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);height:68px;flex-shrink:0;border-top:var(--rb-bw,1px) solid var(--rb-line2);background:var(--rb-surf)}
  .rb-tabbar a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-decoration:none;color:var(--rb-sub);font-size:11px;font-weight:500;cursor:pointer;position:relative}
  .rb-tabbar a[aria-current=page]{color:var(--rb-acc-text);font-weight:700}
  .rb-tabbar a[aria-current=page]::before{content:"";position:absolute;top:0;left:30%;right:30%;height:3px;border-radius:0 0 4px 4px;background:var(--rb-acc-text)}
  .rb-chips{flex-wrap:nowrap;overflow-x:auto;padding:12px 16px 8px}
  .rb-modbar{padding:12px 16px 8px;gap:8px 8px}
  .rb-modbar .rb-chips{flex:1 1 100%;padding:0 0 2px}
  .rb-modacts{margin-left:0;width:100%;justify-content:flex-end}
  .rb-list{padding:4px 14px 18px}
  .rb-chip{flex-shrink:0}
  .rb-tray{flex-wrap:nowrap;overflow-x:auto;padding:0 16px 10px}
  .rb-detail{position:absolute;left:0;right:0;bottom:68px;width:auto;max-height:72%;border-left:0;border-radius:var(--rb-r4) var(--rb-r4) 0 0;background:var(--rb-win);box-shadow:var(--rb-shadow);z-index:20;overflow:auto;transform:translateY(105%);visibility:hidden;pointer-events:none;transition:transform .2s ease-out,visibility 0s linear .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
  .rb-detail.open{transform:none;visibility:visible;pointer-events:auto;transition:transform .2s ease-out}
  .rb-detail::before{content:'';display:block;width:40px;height:5px;border-radius:999px;background:var(--rb-line3);margin:-8px auto 4px}
  .rb-sheet-head{display:flex;justify-content:flex-end;margin:-8px -8px -12px}
  .rb-sheet-back.open{display:block;position:absolute;inset:0;bottom:68px;background:var(--rb-backdrop);z-index:19}
  .rb-presets{grid-template-columns:repeat(2,minmax(0,1fr))}
  .rb-toasts{left:12px;right:12px;bottom:80px}
}
button,a,[role=option],.rb-tile{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
@media (max-width: 760px){ .rb-input,.rb-textarea,.rb-search input,select{font-size:16px !important} }
@media (prefers-reduced-motion: reduce){*{transition:none !important;animation:none !important}}

.rb-thanks{position:relative;margin-top:22px;border-radius:20px;overflow:hidden;padding:22px 22px 54px;background:linear-gradient(135deg,#0d2a4a 0%,#123e66 45%,#1b5a86 100%);color:#e8f6ff;box-shadow:0 14px 40px rgba(6,30,60,.35);animation:rb-fade .4s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
.rb-thanks-waves{position:absolute;left:0;right:0;bottom:0;height:64px;color:#7fd3ff;pointer-events:none}
.rb-thanks-waves svg{width:200%;height:100%;animation:rb-wave 9s linear infinite}
@keyframes rb-wave{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@media (prefers-reduced-motion:reduce){.rb-thanks-waves svg{animation:none}}
.rb-thanks-body{position:relative;display:flex;gap:18px;align-items:flex-start}
.rb-thanks-emoji{font-size:46px;line-height:1;filter:drop-shadow(0 6px 14px rgba(0,0,0,.3));animation:rb-bob 3.2s ease-in-out infinite}
@keyframes rb-bob{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-5px) rotate(4deg)}}
.rb-thanks-body>div{display:flex;flex-direction:column;gap:4px;min-width:0}
.rb-thanks-kicker{font-size:11px;font-weight:800;letter-spacing:.18em;color:#9fe0ff}
.rb-thanks-title{font-size:24px;font-weight:800;letter-spacing:-.01em;background:linear-gradient(90deg,#ffffff,#9fe0ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.rb-thanks-text{font-size:13.5px;line-height:1.7;color:#cfeaff;word-break:keep-all}
.rb-credits{display:flex;flex-direction:column;gap:12px;margin-top:0}
.rb-cr{position:relative;border-radius:20px;overflow:hidden;padding:22px;color:#f3ecff;box-shadow:0 14px 40px rgba(30,16,70,.35);opacity:0;transform:translateY(-12px) scale(.98);animation:rb-cr-in .6s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--rb-ci) * .1s);transition:transform .25s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),box-shadow .25s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-cr[data-credit=pot]{background:linear-gradient(135deg,#1a1245 0%,#2e1f7a 48%,#5b34a8 100%)}
.rb-cr[data-credit=arcana]{background:linear-gradient(135deg,#3a0f3a 0%,#7a1f5c 48%,#c2477a 100%)}
.rb-cr[data-credit=bb]{background:linear-gradient(135deg,#0b2a30 0%,#12565a 48%,#2f9a8a 100%)}
.rb-cr[data-credit=cocoa]{background:linear-gradient(135deg,#2a1a0f 0%,#6b3f1d 48%,#c98a4b 100%)}
.rb-cr[data-credit=hypa]{background:linear-gradient(135deg,#0f1f3a 0%,#1d3f7a 48%,#4b7fd0 100%)}
@media (hover:hover){.rb-cr:hover{transform:translateY(-3px);box-shadow:0 20px 48px rgba(60,30,120,.45)}}
.rb-cr-fx{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.rb-cr-glow{position:absolute;width:260px;height:260px;right:-60px;top:-90px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.28),transparent 65%);animation:rb-cr-drift 7s ease-in-out infinite}
.rb-cr[data-credit=pot] .rb-cr-glow{background:radial-gradient(circle,rgba(150,170,255,.45),transparent 65%)}
.rb-cr[data-credit=arcana] .rb-cr-glow{background:radial-gradient(circle,rgba(255,190,120,.45),transparent 65%)}
.rb-cr[data-credit=bb] .rb-cr-glow{background:radial-gradient(circle,rgba(120,240,200,.4),transparent 65%)}
.rb-cr[data-credit=cocoa] .rb-cr-glow{background:radial-gradient(circle,rgba(255,200,140,.42),transparent 65%)}
.rb-cr[data-credit=hypa] .rb-cr-glow{background:radial-gradient(circle,rgba(150,190,255,.42),transparent 65%)}
.rb-cr-shine{position:absolute;top:0;bottom:0;width:38%;left:-45%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.14),transparent);transform:skewX(-18deg);animation:rb-cr-shine 5.5s ease-in-out infinite;animation-delay:calc(var(--rb-ci) * 1.2s)}
.rb-cr-star{position:absolute;width:3px;height:3px;border-radius:50%;background:#fff;box-shadow:0 0 8px 2px rgba(255,255,255,.7);opacity:.2;animation:rb-cr-twinkle 3s ease-in-out infinite}
.rb-cr-body{position:relative;display:flex;gap:18px;align-items:flex-start}
.rb-cr-emoji{font-size:46px;line-height:1;filter:drop-shadow(0 6px 14px rgba(0,0,0,.35));animation:rb-bob 3.2s ease-in-out infinite;animation-delay:calc(var(--rb-ci) * -.8s)}
.rb-cr-txt{display:flex;flex-direction:column;gap:5px;min-width:0}
.rb-cr-kicker{font-size:11px;font-weight:800;letter-spacing:.18em;color:rgba(255,255,255,.62)}
.rb-cr-title{font-size:24px;font-weight:800;letter-spacing:-.01em;background:linear-gradient(90deg,#fff,#d9c8ff,#fff);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:rb-cr-text 6s linear infinite}
.rb-cr[data-credit=arcana] .rb-cr-title{background-image:linear-gradient(90deg,#fff,#ffd6a8,#fff)}
.rb-cr[data-credit=bb] .rb-cr-title{background-image:linear-gradient(90deg,#fff,#b8f5e4,#fff)}
.rb-cr[data-credit=cocoa] .rb-cr-title{background-image:linear-gradient(90deg,#fff,#ffe0b8,#fff)}
.rb-cr[data-credit=hypa] .rb-cr-title{background-image:linear-gradient(90deg,#fff,#c4dbff,#fff)}
.rb-cr-desc{font-size:13.5px;line-height:1.7;color:rgba(255,255,255,.82);word-break:keep-all}
.rb-cr-link{align-self:flex-start;margin-top:6px;font-size:12.5px;font-weight:700;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);color:#fff;text-decoration:none;backdrop-filter:blur(4px);transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),transform .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-cr-link:hover{background:rgba(255,255,255,.28);transform:translateX(2px)}
@keyframes rb-cr-in{to{opacity:1;transform:none}}
@keyframes rb-cr-drift{0%,100%{transform:translate(0,0)}50%{transform:translate(-26px,18px)}}
@keyframes rb-cr-shine{0%,55%{left:-45%}100%{left:130%}}
@keyframes rb-cr-twinkle{0%,100%{opacity:.15;transform:scale(.8)}50%{opacity:.95;transform:scale(1.3)}}
@keyframes rb-cr-text{to{background-position:-200% 0}}
@media (max-width:520px){.rb-cr{padding:18px}.rb-cr-body{gap:14px}.rb-cr-emoji{font-size:36px}.rb-cr-title{font-size:21px}}
@media (prefers-reduced-motion:reduce){.rb-cr{opacity:1;transform:none;animation:none}.rb-cr-emoji,.rb-cr-glow,.rb-cr-shine,.rb-cr-star,.rb-cr-title{animation:none}.rb-cr-star{opacity:.5}}
.rb-da{margin-top:10px;border:1px solid var(--rb-line);border-radius:16px;background:var(--rb-surf);padding:14px;display:flex;flex-direction:column;gap:12px}
.rb-da.on{border-color:var(--rb-sel-ring);box-shadow:0 0 0 1px var(--rb-acc-soft) inset}
.rb-da-head{display:flex;align-items:center;gap:12px}
.rb-da-ico{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--rb-acc-soft);color:var(--rb-acc-text);flex-shrink:0}
.rb-da-ttl{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.rb-da-ttl b{font-size:15px;color:var(--rb-text)}
.rb-da-ttl small{font-size:12.5px;color:var(--rb-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-da-hint,.rb-da-foot{margin:0;font-size:12.5px;line-height:1.6;color:var(--rb-sub);word-break:keep-all}
.rb-da-foot{color:var(--rb-mute)}
.rb-da-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:10px}
.rb-da-card{background:var(--rb-win);border:1px solid var(--rb-line);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px;min-width:0}
.rb-da-card>header{display:flex;align-items:center;gap:8px;color:var(--rb-text);flex-wrap:wrap}
.rb-da-card>header b{font-size:14px}
.rb-da-card>header small{flex-basis:100%;font-size:12px;color:var(--rb-sub);word-break:keep-all}
.rb-da-line{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.rb-da-line>.rb-seg{flex:1;min-width:200px}
.rb-da-line>.rb-input{flex:1;min-width:140px}
.rb-da-lab{width:84px;flex-shrink:0;font-size:12.5px;font-weight:600;color:var(--rb-sub)}
.rb-da-note{font-size:12.5px;color:var(--rb-sub)}
.rb-da-conds{display:flex;flex-direction:column;gap:6px}
.rb-da-cond{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px;border-radius:10px;background:var(--rb-surf)}
.rb-da-cond .rb-input{height:34px;min-width:0}
.rb-da-cond .rb-da-type{flex:0 1 230px}
.rb-da-params{flex:1 1 220px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.rb-da-params>.rb-input{flex:1 1 110px}
.rb-da-cond>select.rb-input{flex:1 1 180px}
.rb-da-idx{width:22px;height:22px;border-radius:999px;display:grid;place-items:center;font-size:11.5px;font-weight:700;background:var(--rb-acc-soft);color:var(--rb-acc-text);flex-shrink:0}
.rb-da-arrow{font-weight:700;color:var(--rb-acc-text);padding:0 2px}
.rb-da-empty{margin:0;font-size:12.5px;color:var(--rb-mute)}
.rb-da-sub{display:flex;flex-direction:column;gap:8px;padding-top:10px;border-top:1px dashed var(--rb-line)}
.rb-da-range{flex:1;min-width:120px;accent-color:var(--rb-acc-text)}
.rb-da .rb-input.rb-da-num{flex:0 0 auto;min-width:0;height:36px;text-align:center;padding:0 6px}
.rb-da .rb-input{height:36px}
.rb-da-params>select.rb-input{flex:1 1 140px;min-width:140px}
.rb-da .rb-seg button{height:auto;min-height:36px;padding:6px 4px;line-height:1.35;word-break:keep-all}
.rb-da-note{line-height:1.55}
.rb-da-err{flex-basis:100%;font-size:12.5px;line-height:1.5;color:var(--rb-danger,#e5484d)}
.rb-da-pair{display:flex;flex-direction:column;gap:4px}
.rb-da-opts{display:flex;gap:12px;align-items:center;flex-wrap:nowrap}
.rb-da-opts .rb-check{white-space:nowrap}
@media (max-width:560px){.rb-da{padding:10px}.rb-da-lab{width:100%}.rb-da-line>.rb-seg{min-width:100%}}


`+String.raw`
@media(max-width:760px){
 .rb-mem-status{align-items:stretch}
 .rb-mem-status-actions{width:100%}
 .rb-mem-status-actions>.rb-btn{flex:1}
 .rb-mem-timeline-heading{align-items:flex-start}
 .rb-mem-filters{width:100%}
 .rb-mem-filters .rb-chip{flex:1;justify-content:center;padding:0 6px}
 .rb-mem-event{padding:12px}
 .rb-mem-event-head>.rb-muted{margin-left:0;width:100%}
}

.rb-mem-wrap{container-type:inline-size;container-name:memwrap;flex:1;min-height:0;min-width:0;display:flex}
.rb-mem-root{display:flex;flex:1;min-height:0;min-width:0;gap:0;overflow:hidden}
.rb-mem-back{display:none}
/* 세로 flex 안에서 내용이 길 때(설정 탭 등) 머리·상태·알약 탭이 줄어들어 가려지지 않게 */
.rb-mem-col>*{flex-shrink:0}
.rb-mem-tabs,.rb-mem-chats,.rb-mem-status,.rb-mem-head{flex-shrink:0}
.rb-mem-mode{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;background:var(--rb-surf2);color:var(--rb-sub);border:1px solid var(--rb-line2)}
.rb-mem-mode.bardwiki{background:var(--rb-acc-soft);color:var(--rb-acc-text);border-color:var(--rb-sel-ring)}
.rb-mem-mode.local{background:var(--rb-acc-soft);color:var(--rb-text)}
.rb-mem-col{display:flex;flex-direction:column;gap:10px;min-width:0;overflow:auto;padding:12px}
.rb-mem-col.list{width:280px;flex-shrink:0;border-right:1px solid var(--rb-line2)}.rb-mem-col.view{flex:1}
/* 좁은 폭(휴대폰·좁은 창)에서는 한 번에 한 칸만: 컨테이너 폭 기준 + 뷰포트 기준을 함께 건다 */
@container memwrap (max-width:900px){
 .rb-mem-root .rb-mem-col.list{width:auto;flex:1;border-right:0}
 .rb-mem-root[data-view=bots] .rb-mem-col.view{display:none}
 .rb-mem-root[data-view=bot] .rb-mem-col.list{display:none}
 .rb-mem-back{display:inline-flex}
 .rb-mem-col{padding:10px}
 .rb-mem-grid{grid-template-columns:1fr}
 .rb-mem-tabs{flex-wrap:nowrap;justify-content:center;gap:4px}.rb-mem-tabs .rb-chip{flex:1 1 0;min-width:0;min-height:44px;padding-left:4px;padding-right:4px;justify-content:center;text-align:center;white-space:nowrap;font-size:14px}
 .rb-mem-tools .rb-search{min-width:0;flex-basis:100%}
 .rb-mem-head{flex-wrap:wrap}
 .rb-mem-range input{width:96px}
}
@media(max-width:900px){
 .rb-mem-root .rb-mem-col.list{width:auto;flex:1;border-right:0}
 .rb-mem-root[data-view=bots] .rb-mem-col.view{display:none}
 .rb-mem-root[data-view=bot] .rb-mem-col.list{display:none}
 .rb-mem-back{display:inline-flex}
}
.rb-mem-diag{overflow-wrap:anywhere}
.rb-mem-fold{border:1px solid var(--rb-line2);border-radius:14px;background:var(--rb-surf);flex-shrink:0}
.rb-mem-fold>summary{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:0 14px;cursor:pointer;font-weight:700;list-style:none}
.rb-mem-fold>summary::-webkit-details-marker{display:none}
.rb-mem-fold>summary::after{content:"▾";color:var(--rb-mute);margin-left:auto;padding-left:8px}
.rb-mem-fold[open]>summary::after{content:"▴"}
.rb-mem-fold>summary .rb-mem-mode{margin-left:8px}
.rb-mem-setpanel{width:100%;max-width:820px;margin:0 auto;display:flex;flex-direction:column;gap:12px;padding:6px 4px 20px}.rb-mem-sethead{display:flex;align-items:center;gap:10px;font-size:17px;padding:6px 0}.rb-mem-sethead .rb-btn{margin-left:auto}
.rb-wk{display:grid;grid-template-columns:210px minmax(0,1fr);gap:16px;align-items:start}
.rb-wk-side{display:flex;flex-direction:column;gap:8px;min-width:0;position:sticky;top:0;max-height:calc(100dvh - 120px)}
.rb-wk-side .rb-wk-list{overflow-y:auto;min-height:0;padding-bottom:4px}
.rb-wk-count{display:flex;justify-content:space-between;font-size:12px;color:var(--rb-mute);padding:0 4px}
.rb-wk-list{display:flex;flex-direction:column;gap:6px}
.rb-wk-row{display:flex;align-items:center;gap:8px;min-height:48px;padding:6px 10px;border:1px solid var(--rb-line2);border-radius:12px;background:var(--rb-surf);color:inherit;text-align:left;cursor:pointer}
.rb-wk-row .txt{display:flex;flex-direction:column;min-width:0}.rb-wk-row .name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rb-wk-row[aria-pressed=true]{border-color:var(--rb-line3);box-shadow:inset 0 0 0 1px var(--rb-line3)}
.rb-wk-main,.rb-wk-page{display:flex;flex-direction:column;gap:14px;min-width:0}
.rb-wk-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.rb-wk-head h2{margin:2px 0 0;font-size:22px}
.rb-wk-eyebrow{font-size:11px;letter-spacing:.08em}
.rb-wk-title{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.rb-wk-title h3{margin:0;font-size:20px}
.rb-wk-n{display:inline-flex;align-items:center;padding:1px 8px;border-radius:999px;border:1px solid var(--rb-line2);font-size:12px;color:var(--rb-sub)}
.rb-wk-manage{border:1px solid var(--rb-line2);border-radius:12px;background:var(--rb-surf)}.rb-wk-manage>summary{padding:10px 14px;cursor:pointer;min-height:44px;display:flex;align-items:center;gap:8px}
.rb-wk-mbody{display:flex;flex-direction:column;gap:8px;padding:0 14px 12px}
.rb-wk-sec{display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--rb-line2);padding-top:12px}
.rb-wk-sh{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.rb-wk-sh h3{margin:0;font-size:16px}
.rb-wk-stack{display:flex;flex-direction:column;gap:10px}
.rb-wk-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.rb-wk-grid .wide{grid-column:1/-1}
.rb-wk-card{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border:1px solid var(--rb-line2);border-radius:14px;background:var(--rb-surf);min-width:0}
.rb-wk-ch{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.rb-wk-val{font-variant-numeric:tabular-nums}
.rb-wk-meta{font-size:12px}.rb-wk-body{margin:0;white-space:pre-wrap;line-height:1.55;overflow-wrap:anywhere}
.rb-wk-unset{margin:6px 0;font-size:18px;color:var(--rb-mute)}
.rb-wk-delta{align-self:flex-start;font-size:12px;padding:1px 8px;border-radius:8px;border:1px solid var(--rb-line2)}
.rb-mem-advfold{border:1px solid var(--rb-line3);border-left:4px solid var(--rb-text);border-radius:12px;background:var(--rb-surf2);margin:6px 0}
.rb-mem-advfold>summary{display:flex;align-items:center;gap:8px;min-height:52px;padding:0 14px;font-size:15px;font-weight:700;cursor:pointer;list-style:none}
.rb-mem-advfold>summary::-webkit-details-marker{display:none}.rb-mem-advfold>summary::before{content:"고급";font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--rb-text);color:var(--rb-win)}
.rb-mem-advfold>summary::after{content:"▾";margin-left:auto;font-size:16px;color:var(--rb-sub)}.rb-mem-advfold[open]>summary::after{content:"▴"}
.rb-mem-advfold>*:not(summary){margin-left:14px;margin-right:14px}.rb-mem-advfold[open]{padding-bottom:12px}
.rb-mem-navtabs{position:relative;z-index:3;background:none}   /* 2.2.4: 고정 배경(창 색) 상자가 글래스 테마에서 짙은 사각형으로 보였다 → 배경 없이 */
.rb-mem-anchor{scroll-margin-top:64px;display:flex;flex-direction:column;gap:10px;padding-top:6px}.rb-mem-anchor+.rb-mem-anchor{border-top:1px solid var(--rb-line2);margin-top:18px;padding-top:18px}
.rb-mem-anchortitle{margin:0;font-size:18px}.rb-mem-anchor-body{min-width:0}
.rb-wk-headwrap{display:flex;flex-direction:column;gap:10px}.rb-wk-auto{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.rb-wk-auto .rb-note{flex:1;min-width:220px;margin:0}
.rb-wk-auto-controls{display:flex;flex-direction:column;gap:10px;margin:10px 0 14px;padding:12px 14px}
.rb-wk-char-controls{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--rb-line);padding-top:10px}
.rb-wk-char-controls>p{margin:0}
.rb-wk-auto-advanced{border-top:1px solid var(--rb-line);padding-top:8px}
.rb-wk-foot{display:flex;align-items:center;gap:10px;justify-content:space-between}
.rb-wk-empty{margin:0;font-size:13px}.rb-wk-form{display:flex;flex-direction:column;gap:10px}
.rb-wk-head .rb-mem-rowact{flex-wrap:wrap;justify-content:flex-end}
.rb-wk-story{display:flex;flex-direction:column;gap:10px}
.rb-wk-card .rb-mem-rowact,.rb-wk-ch .rb-mem-rowact{flex-wrap:wrap}
.rb-wk-row{transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),transform .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),box-shadow .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
@media(hover:hover){.rb-wk-row:hover{border-color:var(--rb-sel-ring);transform:translateY(-1px);box-shadow:var(--rb-shadow-card)}.rb-wk-card:hover{box-shadow:0 4px 14px var(--rb-acc-soft)}}
.rb-wk-row[aria-pressed=true]{background:linear-gradient(var(--rb-acc-soft),var(--rb-acc-soft)),var(--rb-surf);border-color:var(--rb-sel-ring);box-shadow:inset 3px 0 0 var(--rb-acc-text)}
.rb-wk-card{border:1px solid var(--rb-line2);background:linear-gradient(180deg,var(--rb-acc-soft) 0,transparent 46px),var(--rb-surf)}
.rb-wk-eyebrow{color:var(--rb-acc-text);letter-spacing:.04em;font-weight:700}
.rb-wk-count,.rb-wk-n{background:var(--rb-acc-soft);color:var(--rb-acc-text);border-radius:99px;padding:1px 8px;font-weight:700}
.rb-wk-sh{display:flex;align-items:center;gap:8px}.rb-wk-sh::before{content:"";width:4px;height:1.1em;border-radius:4px;background:var(--rb-acc-grad)}
.rb-mem-navtabs{border-bottom:1px solid var(--rb-line2);padding-bottom:8px}
.rb-mem-navtabs .rb-chip{border-radius:999px;transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-mem-advfold{border-left-color:var(--rb-acc-text)}.rb-mem-advfold>summary::before{background:var(--rb-acc-grad);color:var(--rb-on-acc)}
.rb-mem-topgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:12px;align-items:start}
.rb-mem-topgrid>*{min-width:0;margin:0}
@container memwrap (max-width:900px){.rb-mem-topgrid{grid-template-columns:1fr}}
@media(max-width:900px){.rb-mem-topgrid{grid-template-columns:1fr}}
.rb-mem-status{border-radius:16px;box-shadow:var(--rb-shadow-card);border-left:4px solid var(--rb-acc-text)}
.rb-wk-card{border-radius:16px;box-shadow:var(--rb-shadow-card);transition:box-shadow .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-wk-bar{height:8px!important;background:var(--rb-acc-soft)!important}
.rb-wk-bar i{background:var(--rb-acc-grad)!important;opacity:1!important;box-shadow:0 0 6px var(--rb-acc-soft)}
.rb-wk-val{color:var(--rb-acc-text)}
.rb-mem-anchortitle{padding-left:10px;border-left:4px solid var(--rb-acc-text)}
.rb-mem-navtabs .rb-chip[aria-pressed=true]{background:var(--rb-acc-grad);color:var(--rb-on-acc);border-color:transparent}
.rb-wk-bar{height:6px;border-radius:99px;background:var(--rb-surf2);overflow:hidden}.rb-wk-bar i{display:block;height:100%;border-radius:99px;background:var(--rb-text);opacity:.7}
.rb-wk-range{display:flex;justify-content:space-between;gap:8px;font-size:12px}
@container memwrap (max-width:900px){.rb-wk{grid-template-columns:1fr}.rb-wk-side{position:static;max-height:none}.rb-wk-side .rb-wk-list{overflow-y:visible}.rb-wk-list{flex-direction:row;overflow-x:auto}.rb-wk-row{flex:0 0 auto}.rb-wk-grid{grid-template-columns:1fr}.rb-wk-emo{grid-template-columns:1fr}}
@media(max-width:900px){.rb-wk{grid-template-columns:1fr}.rb-wk-side{position:static;max-height:none}.rb-wk-side .rb-wk-list{overflow-y:visible}.rb-wk-list{flex-direction:row;overflow-x:auto}.rb-wk-row{flex:0 0 auto}.rb-wk-grid{grid-template-columns:1fr}.rb-wk-emo{grid-template-columns:1fr}}
/* v1.8.3 인물 위키 개편(personv2.js): 머리 · 탭 · 요약 · 관계 카드. 넓으면 요약 왼쪽 고정 + 오른쪽 탭 */
.rb-wk2{display:flex;flex-direction:column;gap:12px;min-width:0;container:wk2/inline-size}
.rb-wk2-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;min-width:0}
.rb-wk2-head .rb-mem-av{width:44px;height:44px;font-size:18px}
.rb-wk2-name{display:flex;flex-direction:column;min-width:0}.rb-wk2-name h3{margin:0;font-size:20px;font-weight:800}
.rb-wk2-gap{padding:9px 12px;border-radius:var(--rb-r2);background:var(--rb-warn-soft);color:var(--rb-warn);font-size:13px}
.rb-wk2-tabs{display:flex;gap:4px;padding:4px;border-radius:var(--rb-r3);background:var(--rb-surf);border:1px solid var(--rb-line2);overflow-x:auto;scrollbar-width:none}
.rb-wk2-tab{flex:1 0 auto;white-space:nowrap;padding:0 10px;min-height:var(--rb-ctl-sm);border:0;border-radius:var(--rb-r2);background:transparent;color:var(--rb-sub);font:inherit;font-size:13.5px;cursor:pointer}
.rb-wk2-tab[aria-selected="true"]{background:var(--rb-acc-grad);color:var(--rb-on-acc);font-weight:700}
.rb-wk2-body{display:flex;flex-direction:column;gap:12px;min-width:0}
.rb-wk2-sum,.rb-wk2-pane{display:flex;flex-direction:column;gap:12px;min-width:0}
.rb-wk2[data-tab="sum"] .rb-wk2-pane{display:none}.rb-wk2:not([data-tab="sum"]) .rb-wk2-sum{display:none}
.rb-wk2-card{border-radius:var(--rb-r4);background:var(--rb-surf);border:1px solid var(--rb-line);padding:14px 16px;display:flex;flex-direction:column;gap:10px;min-width:0}
.rb-wk2-card.warn{background:var(--rb-warn-soft);border-color:var(--rb-warn)}
.rb-wk2-ch{display:flex;align-items:center;gap:8px;min-width:0}.rb-wk2-ch b{font-size:15px}
.rb-wk2-p{margin:0;line-height:1.75;color:var(--rb-text)}
.rb-wk2-chips{display:flex;flex-wrap:wrap;gap:6px}.rb-wk2-chip{font-size:12.5px;padding:4px 10px;border-radius:999px;background:var(--rb-surf2)}.rb-wk2-chip small{color:var(--rb-mute)}
.rb-wk2-ero-row{display:grid;gap:4px;margin-top:8px}
.rb-wk2-chg{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 12px;align-items:center}.rb-wk2-chg small{color:var(--rb-mute)}.rb-wk2-chg s{color:var(--rb-mute)}.rb-wk2-chg .arr{font-style:normal;color:var(--rb-acc);margin:0 6px}
.rb-wk2-glance{display:flex;flex-direction:column;gap:6px;max-height:460px;overflow-y:auto;scrollbar-width:thin}
.rb-wk2-gl{display:grid;grid-template-columns:auto minmax(56px,1fr) minmax(0,140px) 72px;align-items:center;gap:10px;padding:6px;border:0;border-radius:var(--rb-r2);background:transparent;color:var(--rb-text);font:inherit;text-align:left;cursor:pointer}
.rb-wk2-gl small{text-align:right;font-size:12px}
.st-0{color:var(--rb-sub)}.st-1{color:var(--rb-accent)}.st-2,.st-3{color:var(--rb-ok)}
.rb-wk2-trk{display:flex;gap:3px}.rb-wk2-trk i{flex:1;height:6px;border-radius:3px;background:var(--rb-line)}.rb-wk2-trk i.on{background:var(--rb-acc)}
.rb-wk2-mom{display:flex;flex-direction:column;gap:8px}.rb-wk2-mrow{display:flex;gap:10px;align-items:flex-start}.rb-wk2-mrow.vague{opacity:.6}
.rb-wk2-mrow .t{display:flex;flex-direction:column;gap:3px;line-height:1.55;min-width:0}
.rb-wk2-g{flex:none;width:26px;height:26px;border-radius:8px;background:var(--rb-surf2);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800}.rb-wk2-g.g-A{background:var(--rb-acc-grad);color:var(--rb-on-acc)}
.rb-wk2-mrow .tag{align-self:flex-start;font-size:11.5px;padding:2px 8px;border-radius:999px;background:var(--rb-surf2);color:var(--rb-sub)}.rb-wk2-mrow .tag.old{background:var(--rb-teal-soft);color:var(--rb-teal)}
.rb-wk2-pick{display:flex;flex-direction:column;gap:8px}.rb-wk2-pickrow{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}
.rb-wk2-who{flex:0 0 auto;min-width:84px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 8px;border-radius:var(--rb-r3);border:1px solid var(--rb-line);background:var(--rb-surf);color:var(--rb-text);font:inherit;cursor:pointer}
.rb-wk2-who[aria-pressed="true"]{border:2px solid var(--rb-acc);background:var(--rb-acc-soft)}.rb-wk2-who small{font-size:11.5px}
.rb-wk2-cards{display:block;column-width:300px;column-gap:12px}.rb-wk2-cards>*{break-inside:avoid;margin:0 0 12px;width:100%;box-sizing:border-box}
.rb-wk2-steps{display:flex;align-items:flex-start}.rb-wk2-steps .st{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;position:relative}
.rb-wk2-steps .st::before{content:"";position:absolute;top:6px;right:50%;width:100%;height:3px;background:var(--rb-line);z-index:0}.rb-wk2-steps .st:first-child::before{display:none}
.rb-wk2-steps .st.past::before,.rb-wk2-steps .st.now::before{background:var(--rb-acc)}
.rb-wk2-steps i{position:relative;z-index:1;width:14px;height:14px;border-radius:50%;border:2px solid var(--rb-line);background:var(--rb-surf);box-sizing:border-box}
.rb-wk2-steps .past i{background:var(--rb-acc);border-color:var(--rb-acc)}.rb-wk2-steps .now i{background:var(--rb-acc);border-color:var(--rb-acc);box-shadow:0 0 0 5px var(--rb-acc-soft)}
.rb-wk2-steps small{font-size:11.5px;color:var(--rb-mute);text-align:center}.rb-wk2-steps .now small{color:var(--rb-accent);font-weight:800}
.rb-wk2-bar{display:grid;grid-template-columns:8px 48px minmax(0,1fr) auto auto;align-items:center;gap:8px;font-size:13.5px}
.rb-wk2-bar .track{position:relative;height:10px;border-radius:5px;background:var(--rb-surf2);overflow:hidden}.rb-wk2-bar .track i{position:absolute;left:0;top:0;height:10px;border-radius:5px}.rb-wk2-bar .track i.ghost{opacity:.28}
.rb-wk2-bar .dot{width:8px;height:8px;border-radius:50%}
.rb-wk2-card[hidden]{display:none}
.rb-wk2-nums{display:flex;flex-direction:column;gap:9px}.rb-wk2-nums:empty{display:none}
.rb-wk2-num{display:grid;grid-template-columns:minmax(0,1fr) minmax(60px,220px) auto;align-items:center;gap:4px 8px;font-size:13.5px}
.rb-wk2-num .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rb-wk2-num .v{font-variant-numeric:tabular-nums}.rb-wk2-num .s{grid-column:1/-1;margin-top:-4px}
.rb-wk2-num .track{position:relative;height:8px;border-radius:4px;background:var(--rb-surf2);overflow:hidden}.rb-wk2-num .track i{position:absolute;left:0;top:0;height:8px;border-radius:4px;background:var(--rb-accent)}
.rb-wk2-unset{font-size:12px}
.rb-wk2-rift{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:var(--rb-r2);background:var(--rb-surf2)}.rb-wk2-rift .t{font-size:14px}.rb-wk2-rift.done{opacity:.6}
.rb-wk2-badge.st{background:var(--rb-danger-soft,var(--rb-surf2));color:var(--rb-danger)}.rb-wk2-rift.s-apologized .rb-wk2-badge.st{background:var(--rb-warn-soft);color:var(--rb-warn)}.rb-wk2-rift.s-resolved .rb-wk2-badge.st{background:var(--rb-ok-soft,var(--rb-surf2));color:var(--rb-ok)}
.rb-wk2-badge.gr{background:var(--rb-surf);color:var(--rb-sub)}
.rb-wk2-face{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 10px;align-items:baseline;font-size:13.5px}.rb-wk2-face small{color:var(--rb-sub);font-size:12px}
.e-trust{background:var(--rb-ok)}.e-affection{background:var(--rb-rose)}.e-hostility{background:var(--rb-danger)}.e-dependence{background:var(--rb-teal)}.e-respect{background:var(--rb-warn)}.e-fear{background:var(--rb-sub)}
.rb-wk2-note{font-size:12.5px;padding:7px 10px;border-radius:var(--rb-r2);background:var(--rb-surf2);color:var(--rb-sub)}.rb-wk2-note.cool::before{content:"↓ ";color:var(--rb-teal)}
.rb-wk2-link{align-self:flex-start;border:0;background:none;padding:8px 0;color:var(--rb-accent);font:inherit;font-size:12.5px;cursor:pointer;text-decoration:underline}
.rb-wk2-talk{display:flex;flex-direction:column;gap:6px}.rb-wk2-tline{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.rb-wk2-bubble{padding:7px 14px;border-radius:16px 16px 16px 4px;background:var(--rb-acc-soft);font-size:15px;font-weight:700}
.rb-wk2-tchg{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12.5px;color:var(--rb-sub)}.rb-wk2-tchg s{color:var(--rb-mute)}
.rb-wk2-badge{padding:2px 8px;border-radius:999px;background:var(--rb-teal-soft);color:var(--rb-teal)}
.rb-wk2-acts{display:flex;gap:6px;flex-wrap:wrap}.rb-wk2-hr{border:0;border-top:1px solid var(--rb-line2);margin:2px 0;width:100%}
.rb-wk2-bond{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:var(--rb-r2);background:var(--rb-surf2)}
.rb-wk2-exp{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.rb-wk2-exp>div{display:flex;flex-direction:column;gap:3px;padding:10px 12px;border-radius:var(--rb-r2);background:var(--rb-surf2)}
.rb-wk2-belief{display:flex;flex-direction:column;gap:4px}.rb-wk2-belief small{color:var(--rb-warn)}.rb-wk2-belief.done{opacity:.6}
.rb-wk2-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.rb-wk2-hint{margin:0;font-size:12px}
.rb-wk3{display:flex;flex-direction:column;gap:12px;min-width:0}
.rb-wk3-toc{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}.rb-wk3-toc::-webkit-scrollbar{display:none}.rb-wk3-toc .lbl{display:none}
.rb-wk3-tocb{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--rb-line);background:var(--rb-surf);color:var(--rb-text);font:inherit;font-size:13px;cursor:pointer}.rb-wk3-tocb small{color:var(--rb-mute)}
.rb-wk3-grid{display:flex;flex-direction:column;gap:12px;min-width:0}
.rb-wk3-card{scroll-margin-top:12px}
.rb-wk3-axes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 16px}
.rb-wk3-ax{display:flex;flex-direction:column;gap:4px;min-width:0}.rb-wk3-ax .l{display:flex;align-items:center;gap:6px;font-size:12.5px}.rb-wk3-ax .l span{flex:1;min-width:0}.rb-wk3-ax .l b{color:var(--rb-acc-text,var(--rb-accent))}
.rb-wk3-ax .track,.rb-wk3-num .track{position:relative;display:block;height:6px;border-radius:3px;background:var(--rb-surf2);overflow:hidden}.rb-wk3-ax .track i,.rb-wk3-num .track i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--rb-acc)}
.rb-wk3-ax .band{display:none;font-size:11.5px;color:var(--rb-mute);line-height:1.45}.rb-wk3-prof.more .rb-wk3-ax .band{display:block}
.rb-wk3-more summary{cursor:pointer;color:var(--rb-accent);font-size:12.5px;padding:4px 0}
.rb-wk3-morebody{display:flex;flex-direction:column;gap:10px;padding-top:8px}.rb-wk3-morebody p{margin:2px 0 0;line-height:1.6;font-size:13.5px}
.rb-wk3-pins{display:flex;flex-direction:column;gap:6px}
.rb-wk3-chip{display:inline-flex;align-items:center;min-height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--rb-line);background:var(--rb-surf);color:var(--rb-text);font:inherit;font-size:12.5px;cursor:pointer}.rb-wk3-chip.dash{border-style:dashed;background:transparent;color:var(--rb-sub)}.rb-wk3-chip.on{border-color:var(--rb-acc);background:var(--rb-acc-soft)}
.rb-wk3-pinned{margin-left:6px;font-size:11px;padding:1px 7px;border-radius:999px;background:var(--rb-acc-soft);color:var(--rb-accent);font-weight:600}
.rb-wk3-nums{display:flex;flex-direction:column;gap:10px}.rb-wk3-nums:empty{display:none}
.rb-wk3-num{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:4px 8px;width:100%;padding:4px 0;border:0;background:none;color:inherit;font:inherit;font-size:13.5px;text-align:left}button.rb-wk3-num{cursor:pointer;border-radius:var(--rb-r2)}
.rb-wk3-num .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rb-wk3-num .track{grid-column:1/-1;height:8px}.rb-wk3-num .v{font-variant-numeric:tabular-nums}.rb-wk3-num .d{font-size:11.5px}.rb-wk3-num .d.up{color:var(--rb-ok)}.rb-wk3-num .d.down{color:var(--rb-danger)}
.rb-wk3-unset{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-top:10px;border-top:1px dashed var(--rb-line)}
.rb-wk3-sugcard{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:var(--rb-r2);background:var(--rb-acc-soft)}.rb-wk3-sugcard p{margin:0}
.rb-wk3-emo{display:flex;flex-direction:column;gap:2px}
.rb-wk3-emorow{display:flex;gap:10px;align-items:baseline;padding:6px 4px;border:0;border-radius:var(--rb-r2);background:none;color:inherit;font:inherit;font-size:13.5px;text-align:left;cursor:pointer}.rb-wk3-emorow .to{flex:none;min-width:64px;color:var(--rb-sub)}
.rb-wk3-item{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:var(--rb-r2);background:var(--rb-surf2)}.rb-wk3-item .txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.rb-wk3-item p{margin:0;font-size:13.5px;line-height:1.6;white-space:pre-wrap}.rb-wk3-item b{font-size:13.5px}
.rb-wk3-empty{border-radius:var(--rb-r4);border:1px dashed var(--rb-line);padding:14px 16px;display:flex;flex-direction:column;gap:10px;scroll-margin-top:12px}
.rb-wk3-sheetacts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0}
@media(max-width:600px){.rb-modal:has(.rb-wk3-sheet){align-items:flex-end;padding:0}.rb-wk3-sheet{width:100%!important;max-width:none!important;border-radius:22px 22px 0 0!important}}
@media(hover:hover){.rb-wk3-tocb:hover,button.rb-wk3-num:hover,.rb-wk3-emorow:hover,.rb-wk3-chip:hover{background:var(--rb-hover)}}
@container wk2 (min-width:760px){.rb-wk3{display:grid;grid-template-columns:140px minmax(0,1fr);gap:18px;align-items:start}
.rb-wk3-toc{flex-direction:column;gap:2px;position:sticky;top:72px;overflow:visible}.rb-wk3-toc .lbl{display:block;padding:0 10px 6px}
.rb-wk3-tocb{justify-content:space-between;border:0;background:transparent;min-height:34px;border-radius:10px;color:var(--rb-sub)}
.rb-wk3-grid{display:block;column-count:2;column-gap:14px}.rb-wk3-grid>*{break-inside:avoid;margin:0 0 14px;width:100%;box-sizing:border-box}.rb-wk3-empty,.rb-wk3-panel{column-span:all}.rb-wk3-ax .band{display:block}}
/* 문서가 없는 인물: 목차 칸이 없으니 2칸 배치를 쓰지 않는다(좁아지던 버그) */
@container wk2 (min-width:760px){.rb-wk3.rb-wk3-solo{display:block}.rb-wk3-solo .rb-wk3-grid{column-count:1}}
@container wk2 (min-width:1100px){.rb-wk2-body{display:grid;grid-template-columns:minmax(260px,320px) minmax(0,1fr);gap:16px;align-items:start}
.rb-wk2 .rb-wk2-sum,.rb-wk2 .rb-wk2-pane{display:flex!important}.rb-wk2-tab[data-t="sum"]{display:none}.rb-wk2[data-tab="sum"] .rb-wk2-tab.pane-sel{background:var(--rb-acc-grad);color:var(--rb-on-acc);font-weight:700}}
@media(hover:hover){.rb-wk2-gl:hover,.rb-wk2-who:hover{background:var(--rb-hover)}}
.rb-mem-foldbody{display:flex;flex-direction:column;gap:10px;padding:0 10px 12px}
.rb-mem-modeline{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:0 4px}
.rb-mem-fold-panel{display:flex;flex-direction:column;border:1px solid var(--rb-line2);border-radius:14px;background:var(--rb-surf);padding:10px 0 2px;flex-shrink:0}
.rb-mem-fold-panel[hidden]{display:none}
.rb-mem-scope{display:inline-block;margin-left:8px;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:600;vertical-align:middle;border:1px solid var(--rb-line2);color:var(--rb-muted);background:var(--rb-surf)}
.rb-mem-scope.chat{color:var(--rb-acc-text);border-color:var(--rb-acc-text)}
.rb-mem-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}
.rb-mem-tools .rb-mem-search{flex:1 1 220px;min-width:0}
.rb-mem-botwrap{display:flex;flex-direction:column;gap:10px;min-height:0}
.rb-mem-botlist{display:flex;flex-direction:column;gap:4px}
.rb-mem-botlist .rb-row .txt,.rb-mem-card .txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;text-align:left}
.rb-mem-botlist .name,.rb-mem-card .name{font-weight:600;display:flex;gap:6px;align-items:center}
.rb-mem-botlist .meta,.rb-mem-card .meta{font-size:12px;color:var(--rb-mute)}
.rb-mem-dot{width:8px;height:8px;border-radius:50%;background:var(--rb-line3);flex-shrink:0}.rb-mem-dot.on{background:var(--rb-acc-grad);box-shadow:0 0 0 3px var(--rb-acc-soft)}
.rb-mem-head{display:flex;align-items:center;gap:10px}.rb-mem-head h2{margin:0;font-size:18px}
.rb-mem-status{padding:12px 14px;display:flex;flex-direction:column;gap:4px;font-size:13px}
.rb-mem-chats{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;flex-wrap:wrap}
.rb-mem-tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--rb-line2);padding-bottom:8px}
.rb-mem-tabs .rb-chip{min-height:40px}
.rb-mem-body{display:flex;flex-direction:column;gap:12px}
.rb-mem-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.rb-mem-tools .rb-search{flex:1;min-width:160px}
.rb-mem-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
.rb-mem-card{display:flex;gap:12px;align-items:center;padding:12px;border-radius:14px;background:var(--rb-surf);border:1px solid var(--rb-line);cursor:pointer;min-height:56px;text-align:left;color:inherit}
.rb-mem-card:hover{border-color:var(--rb-sel-ring)}.rb-mem-card:focus-visible{outline:2px solid var(--rb-sel-ring);outline-offset:2px}
.rb-mem-card.me{border-color:var(--rb-acc);background:color-mix(in srgb,var(--rb-acc) 10%,var(--rb-surf))}.rb-mem-av[data-me]{background:var(--rb-acc);color:#fff;box-shadow:0 0 0 3px color-mix(in srgb,var(--rb-acc) 35%,transparent)}
.rb-mem-av{width:40px;height:40px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;background:var(--rb-surf2);box-shadow:0 0 0 3px var(--g,var(--rb-line3))}
[data-g=D]{--g:#8b9bb4}[data-g=C]{--g:#5b8def}[data-g=B]{--g:#9a6bff}[data-g=A]{--g:#f0a23c}[data-g=S]{--g:#e8548f}[data-g=EX]{--g:#ffd24a}
.rb-grade{display:inline-flex;align-items:center;justify-content:center;min-width:26px;height:20px;padding:0 6px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.02em;color:var(--g,var(--rb-sub));background:color-mix(in srgb,var(--g,var(--rb-sub)) 16%,transparent);border:1px solid color-mix(in srgb,var(--g,var(--rb-sub)) 55%,transparent);flex-shrink:0}
.rb-grade[data-g=A]{box-shadow:0 0 8px color-mix(in srgb,var(--g) 45%,transparent)}
.rb-grade[data-g=S]{box-shadow:0 0 10px color-mix(in srgb,var(--g) 55%,transparent)}
.rb-grade[data-g=EX]{background:linear-gradient(135deg,#ffd24a33,#e8548f33);box-shadow:0 0 12px #ffd24a77}
.rb-mem-minibar{display:flex;gap:2px;height:5px;margin-top:4px}.rb-mem-minibar i{border-radius:3px;background:var(--g);opacity:.85;min-width:2px}
.rb-mem-phead{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.rb-mem-phead h3{margin:0}
.rb-mem-digest{padding:10px 14px;font-size:13px}
.rb-mem-reclist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.rb-mem-rec{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;background:var(--rb-surf)}.rb-mem-rec .txt{min-width:0;overflow-wrap:anywhere}
.rb-mem-link{border:0;background:none;color:var(--rb-acc-text);cursor:pointer;padding:2px 4px;border-radius:6px;font:inherit;display:inline-flex;gap:4px;align-items:center;min-height:28px}
.rb-mem-timeline{display:flex;flex-direction:column;gap:10px}.rb-mem-scene{padding:12px 14px;display:flex;flex-direction:column;gap:6px}.rb-mem-scene.is-focus{box-shadow:0 0 0 2px var(--rb-sel-ring)}
.rb-mem-scene p{margin:0}.rb-mem-shead{display:flex;gap:8px;align-items:center}.rb-mem-facts{margin:0;padding-left:18px;font-size:13px;color:var(--rb-sub)}
.rb-mem-who{display:flex;gap:6px;flex-wrap:wrap}.rb-mem-who .rb-mem-av{width:22px;height:22px;font-size:11px;box-shadow:none}
.rb-mem-sact{display:flex;gap:8px;flex-wrap:wrap}
.rb-mem-sec{padding:14px;display:flex;flex-direction:column;gap:10px}.rb-mem-sec h3{margin:0;font-size:14px}
.rb-def{margin-left:6px;font-weight:500;font-size:11.5px;opacity:.7;white-space:nowrap}.rb-mem-field{display:flex;flex-direction:column;gap:4px;font-size:13px}.rb-mem-field.row{flex-direction:row;align-items:center;justify-content:space-between}.rb-mem-field>span{font-weight:600;color:var(--rb-sub)}
.rb-mem-range{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.rb-mem-range label{display:flex;gap:6px;align-items:center}.rb-mem-range input{width:110px}
.rb-mem-check{display:flex;gap:8px;align-items:center;font-size:13px;min-height:36px}
.rb-mem-flowsteps{display:flex;gap:6px;flex-wrap:wrap;list-style:none;margin:0;padding:0;font-size:12px}.rb-mem-flowsteps li{padding:5px 10px;border-radius:999px;background:var(--rb-surf2);color:var(--rb-mute)}
.rb-mem-flowsteps li[aria-current=step]{background:var(--rb-acc-soft);color:var(--rb-text);font-weight:700}.rb-mem-flowsteps li.done{color:var(--rb-sub)}
.rb-mem-card.pick input{flex-shrink:0}.rb-mem-pre{white-space:pre-wrap;font-size:12px;background:var(--rb-surf2);padding:10px;border-radius:10px;max-height:260px;overflow:auto}
.rb-mem-man summary{cursor:pointer;font-size:13px;min-height:32px}
.rb-card-edit{display:grid;grid-template-columns:minmax(220px,340px) minmax(0,1fr);gap:16px;align-items:start}
.rb-card-side{display:flex;flex-direction:column;gap:10px;position:sticky;top:0}
.rb-card-form{display:flex;flex-direction:column;gap:12px;min-width:0}
.rb-card-canvas{width:100%;aspect-ratio:2/3;height:auto;border-radius:14px;background:#0b0b14;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.rb-card-slider{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--rb-sub)}.rb-card-slider span{width:56px;flex-shrink:0}.rb-card-slider input{flex:1;min-width:0;height:28px}
.rb-card-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;max-height:280px;overflow:auto;padding:2px}
.rb-card-thumb{display:flex;flex-direction:column;gap:4px;padding:4px;border-radius:10px;border:2px solid transparent;background:var(--rb-surf);cursor:pointer;color:var(--rb-sub);font-size:11px;min-height:44px}
.rb-card-thumb img{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:8px;background:var(--rb-surf2)}
.rb-card-thumb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rb-card-thumb[aria-pressed=true]{border-color:var(--rb-sel-ring);color:var(--rb-text)}
.rb-card-tagpool{max-height:200px;overflow:auto;margin-top:6px}
.rb-card-tile{border-left:4px solid var(--g,var(--rb-line))}
.rb-card-dialog{width:min(420px,94vw);max-height:92vh;overflow:auto}.rb-card-dialog .rb-card-canvas{margin:8px 0}
@container memwrap (max-width:900px){.rb-card-edit{grid-template-columns:1fr}.rb-card-side{position:static;max-width:340px;width:100%;margin:0 auto}}

.rb-wiz{display:flex;flex-direction:column;gap:14px;max-width:520px;width:100%}.rb-wiz-dots{display:flex;gap:8px;list-style:none;margin:0;padding:0}.rb-wiz-dots li{flex:1;display:flex;align-items:center;gap:6px;font-size:12px;color:var(--rb-mute)}.rb-wiz-dots li i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:var(--rb-surf2);font-style:normal;font-weight:700}.rb-wiz-dots li.on{color:var(--rb-text);font-weight:700}.rb-wiz-dots li.on i{background:var(--rb-acc-a);color:#fff}.rb-wiz-dots li.done i{background:var(--rb-acc-soft)}.rb-wiz-body{display:flex;flex-direction:column;gap:12px}.rb-wiz-sum{padding:10px 12px;border-radius:10px;background:var(--rb-surf2);font-weight:700}
.rb-guideq{position:relative;width:22px;height:22px;border-radius:50%;border:1px solid var(--rb-line);background:var(--rb-surf2);color:var(--rb-sub);font-size:12px;font-weight:700;margin-left:6px;cursor:pointer;vertical-align:middle;line-height:1}.rb-guideq:hover,.rb-guideq:focus-visible{background:var(--rb-acc-soft);color:var(--rb-text)}.rb-gd{max-width:480px;display:flex;flex-direction:column;gap:12px}.rb-gd-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}.rb-gd-list li{display:flex;gap:8px;align-items:flex-start}.rb-gd-list i{flex:none;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:var(--rb-acc-soft);font-style:normal;font-size:12px;font-weight:700}.rb-gd-more{display:flex;gap:6px;flex-wrap:wrap}
.rb-mem-ed{padding:14px;margin-bottom:10px;display:flex;flex-direction:column;gap:10px}.rb-mem-ed>summary{cursor:pointer;display:flex;gap:6px;align-items:baseline}.rb-mem-edhelp{margin:0;font-size:12px}
.rb-mem-edbar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px}.rb-mem-edbody{display:flex;flex-direction:column;gap:8px}
.rb-mem-edlist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}.rb-mem-edperson{border:1px solid var(--rb-line);border-radius:12px;padding:8px 10px;margin-top:6px}.rb-mem-edperson>summary{cursor:pointer;font-weight:600;min-height:36px;display:flex;align-items:center}
.rb-mem-edrec{border:1px solid var(--rb-line);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px;background:var(--rb-surf2)}.rb-mem-edrec.ended{opacity:.7;border-style:dashed}
.rb-mem-edhead{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px}.rb-mem-edctrl{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12px}.rb-mem-edctrl label{display:flex;gap:4px;align-items:center;white-space:nowrap}
.rb-mem-edsel{height:36px;min-width:84px}.rb-mem-edtxt{min-height:44px;height:auto;padding:8px;resize:vertical}.rb-mem-eddetail{display:flex;flex-direction:column;gap:8px;padding-top:6px;border-top:1px dashed var(--rb-line)}
.rb-mem-edrow{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.rb-mem-edrow>.rb-input{flex:1;min-width:120px}.rb-mem-edkeys,.rb-mem-edlocks{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
#rb-nsfw-editor>*{flex-shrink:0}#rb-nsfw-editor textarea.rb-input{min-height:3.2em}
.rb-mem-edhist{margin:4px 0 0;padding-left:18px;font-size:12px}.rb-mem-lock{font-size:12px}.rb-mem-edpre{white-space:pre-wrap;max-height:50vh;overflow:auto;font-size:12px;padding:10px;border-radius:10px;background:var(--rb-surf2);margin:0}
.rb-mem-tb{display:inline-flex;align-items:center;font-size:11px;font-weight:600;border-radius:999px;padding:2px 8px;background:var(--rb-surf);border:1px solid var(--rb-line);white-space:nowrap}.rb-mem-tb.k-infer{border-color:var(--rb-acc-a)}.rb-mem-tb.k-c1{opacity:.75}.rb-mem-tb.k-end,.rb-mem-tb.k-hold{border-style:dashed}
.rb-wk-emo{grid-column:1/-1;padding:12px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 22px}.rb-wk-emo .rb-wk-top,.rb-wk-emo>p{grid-column:1/-1;margin:0}.rb-wk-emorow{display:grid;grid-template-columns:4.5em 1fr 1.6em;align-items:center;gap:8px;font-size:13px}.rb-wk-emorow b{text-align:right}
.rb-mem-lorecard{padding:10px;display:flex;flex-direction:column;gap:6px}.rb-mem-lorerow{display:flex;flex-direction:column;gap:6px;list-style:none}.rb-mem-lorerow.hidden .rb-mem-edtxt{opacity:.5;text-decoration:line-through}.rb-mem-lorerow.edited .rb-mem-edtxt{border-color:var(--rb-acc-a)}
.rb-mem-edpair{padding:12px;display:flex;flex-direction:column;gap:8px;margin-top:8px}.rb-mem-edgauge{display:grid;grid-template-columns:64px 1fr 52px auto auto;gap:8px;align-items:center;font-size:13px}.rb-mem-edrange{width:100%;min-height:36px}.rb-mem-edrange.unset{opacity:.45}.rb-mem-edval{text-align:right}
@media(max-width:560px){.rb-mem-edgauge{grid-template-columns:56px 1fr 48px}.rb-mem-edgauge .rb-btn{grid-column:2/4}}
.rb-mem-modebar{padding:14px;display:flex;flex-direction:column;gap:12px;margin-bottom:10px;border:1px solid var(--rb-line);background:linear-gradient(135deg,var(--rb-acc-soft),transparent 70%)}.rb-mem-modebar.pot{border-color:var(--rb-acc-a)}
.rb-mem-mbrow{display:flex;align-items:center;gap:12px}.rb-mem-mbrow .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rb-mem-mbrow b{font-size:15px}.rb-mem-mbrow .ic{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--rb-acc-soft);color:var(--rb-acc-text);flex-shrink:0}
.rb-mem-mbrow.pot{padding-top:12px;border-top:1px dashed var(--rb-line)}
.rb-mem-home{padding:14px;display:flex;flex-direction:column;gap:12px}.rb-mem-home.on{border-color:var(--rb-acc-a)}
.rb-mem-homehead{display:flex;align-items:center;gap:12px}.rb-mem-homehead .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rb-mem-homehead b{font-size:16px}
.rb-mem-flowsteps{display:flex;gap:4px;list-style:none;margin:0;padding:0}
.rb-mem-flowstep{flex:1;min-width:0;white-space:nowrap;word-break:keep-all;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11.5px;color:var(--rb-mute);position:relative}
.rb-mem-flowstep i{width:12px;height:12px;border-radius:50%;background:var(--rb-line3);display:block}
.rb-mem-flowstep.is-done{color:var(--rb-text)}.rb-mem-flowstep.is-done i{background:var(--rb-acc-grad);box-shadow:0 0 0 3px var(--rb-acc-soft)}
.rb-mem-flowstep.is-skip i{background:transparent;border:2px solid var(--rb-line3)}
.rb-mem-recent{margin:0}.rb-mem-recent .rb-mem-rec{padding:6px 0}
.rb-mem-feats{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:10px}
.rb-mem-feat{padding:12px;display:flex;flex-direction:column;gap:6px}.rb-mem-feat:not(.on){opacity:.72}
.rb-mem-feat p{margin:0}.rb-mem-featsum{font-size:12.5px;color:var(--rb-sub)}
.rb-mem-apiform{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.rb-mem-adv{margin-top:2px}.rb-mem-adv>summary{font-weight:700;cursor:pointer;min-height:40px;display:flex;align-items:center}
.rb-mem-cycle{font-size:13px;line-height:1.6;padding:8px 10px;border-radius:10px;background:var(--rb-acc-soft);color:var(--rb-acc-text)}
.rb-mem-meterrow{display:flex;align-items:center;gap:6px}.rb-mem-meterrow .rb-mem-meter{flex:1;min-width:0}
.rb-mem-rowact{display:inline-flex;gap:4px;margin-left:8px;vertical-align:middle}
.rb-mem-wikinote{margin:6px 0;font-size:13px;line-height:1.6;color:var(--rb-mute)}.rb-mem-wikinote b{color:var(--rb-acc-text)}
.rb-mem-adult>summary{font-weight:700}
.rb-mem-state{padding:12px 14px;display:flex;flex-direction:column;gap:10px}.rb-mem-state h4{margin:0;font-size:14px}
.rb-mem-meters{display:flex;flex-direction:column;gap:6px}
.rb-mem-meter{display:grid;grid-template-columns:72px 1fr auto;align-items:center;gap:10px;background:none;border:0;padding:4px 0;text-align:left;cursor:pointer;color:inherit;font:inherit}
.rb-mem-meter .bar{height:8px;border-radius:99px;background:var(--rb-line2);overflow:hidden}.rb-mem-meter .bar i{display:block;height:100%;background:var(--rb-acc-grad);border-radius:99px}
.rb-mem-meter .v{font-variant-numeric:tabular-nums;font-weight:700}.rb-mem-meter .v small{color:var(--rb-sub);font-weight:400}
.rb-mem-texts{margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:13px}.rb-mem-texts dt{color:var(--rb-mute);white-space:nowrap}.rb-mem-texts dd{margin:0;overflow-wrap:anywhere}
.rb-mem-tlchips{margin:2px 0}
.rb-mem-kind{flex-shrink:0;min-width:34px;text-align:center;font-size:11px;font-weight:700;padding:2px 6px;border-radius:99px;background:var(--rb-acc-soft);color:var(--rb-text)}
.rb-mem-kind.k-open{background:transparent;border:1px solid var(--rb-line3)}.rb-mem-kind.k-rel{background:var(--rb-line2)}
.rb-mem-story-row .txt{flex:1;min-width:0}
.rb-mem-checks{display:flex;flex-direction:column;max-height:260px;overflow:auto;border:1px solid var(--rb-line2);border-radius:10px;padding:4px 10px;margin:8px 0}
.rb-mem-pgroups{display:flex;flex-direction:column;gap:10px}.rb-mem-pgroup>summary{cursor:pointer;font-weight:700;font-size:14px;padding:8px 2px;display:flex;align-items:center;gap:4px;min-height:36px}.rb-mem-pgroup[open]>summary{margin-bottom:6px}
.rb-mem-usage{margin:6px 0 0;padding-left:18px;font-size:12px}.rb-mem-formula{font-size:12px;margin:4px 0 0}
@media (prefers-reduced-motion:no-preference){.rb-mem-flowstep i{transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),box-shadow .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}}

.rb-hhead{display:flex;align-items:center;gap:12px}.rb-hhead .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rb-hhead small{font-size:12px;font-weight:700;color:var(--rb-sub)}
.rb-hhead h1{margin:0;font-size:24px;font-weight:700;letter-spacing:-.02em;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rb-hstats{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.rb-hstats .rb-hall{flex:none;display:inline-flex;align-items:center;margin-left:auto}
.rb-hstat-memory .lab{min-height:36px}.rb-hstat-memory .rb-status{min-height:76px}
.rb-hstat{display:flex;flex-direction:column;gap:6px;min-width:0}.rb-hstat .lab{display:flex;align-items:center;justify-content:space-between;gap:4px;border:1px solid transparent;border-radius:var(--rb-r2);background:none;padding:2px 4px;color:var(--rb-text);font:inherit;cursor:pointer;min-height:28px;transition:border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}.rb-hstat .lab b{font-size:14px}
.rb-hstat .rb-status{margin:0;height:100%}
@media (hover:hover){.rb-hstat-memory .rb-status:hover{border-color:var(--rb-sel-ring)}}
.rb-hstat-memory:focus-visible .rb-status{outline:3px solid var(--rb-focus);outline-offset:2px}
.rb-hdo h2,.rb-hrecent h2{margin:0 0 10px;font-size:12.5px;font-weight:700;color:var(--rb-sub);letter-spacing:.02em}
.rb-hgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.rb-htile{position:relative;display:flex;align-items:center;gap:12px;text-align:left;padding:14px;border-radius:var(--rb-r3);border:var(--rb-bw,1px) solid var(--rb-line2);background:var(--rb-surf);color:var(--rb-text);font:inherit;cursor:pointer;min-width:0;min-height:68px}
.rb-htile .ico{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;background:var(--rb-acc-soft);color:var(--rb-acc-text);flex-shrink:0}
.rb-htile .t{display:flex;flex-direction:column;gap:2px;min-width:0}.rb-htile b{font-size:14.5px;font-weight:700}.rb-htile small{font-size:12px;color:var(--rb-sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rb-htile .cnt{position:absolute;top:8px;right:8px;min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:var(--rb-acc);color:var(--rb-on-acc);font-size:12px;font-weight:700;display:grid;place-items:center}
@media (hover:hover){.rb-htile:hover{border-color:var(--rb-sel-ring)}}
.rb-hrecent{display:flex;flex-direction:column;align-items:flex-start;gap:8px}.rb-hrecent .rb-card{width:100%}.rb-hrec-empty{padding:12px 14px;border-radius:12px;border:1px dashed var(--rb-line);width:100%}
@media (max-width:1000px){.rb-hbody{grid-template-columns:minmax(0,1fr)}.rb-hrecent{display:flex}}
@media (max-width:760px){.rb-home2{padding:14px 16px 28px;gap:14px}.rb-hhead h1{font-size:20px}.rb-hstats{grid-template-columns:1fr}.rb-hgrid{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .rb-htile{flex-direction:column;justify-content:center;text-align:center;gap:6px;padding:12px 4px;min-height:92px}.rb-htile .t{align-items:center}.rb-htile small{display:none}.rb-htile b{font-size:13px}.rb-htile .cnt{top:6px;right:6px}}

.rb-tgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.rb-ttile{display:flex;flex-direction:column;align-items:flex-start;gap:6px;text-align:left;padding:16px;border-radius:var(--rb-r3);border:var(--rb-bw,1px) solid var(--rb-line2);background:var(--rb-surf);color:var(--rb-text);font:inherit;cursor:pointer;min-width:0}
.rb-ttile .ico{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;background:var(--rb-acc-soft);color:var(--rb-acc-text);margin-bottom:4px}.rb-ttile b{font-size:15px}.rb-ttile small{font-size:12.5px;color:var(--rb-sub);line-height:1.45;word-break:keep-all}
@media (hover:hover){.rb-ttile:hover{border-color:var(--rb-sel-ring)}}
.rb-thanks-sec{display:flex;flex-direction:column;gap:10px;margin-top:8px}.rb-thanks-sec .rb-label{margin:0}
@media (max-width:1000px){.rb-tgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}

.rb-cards2{flex:1;overflow:auto;padding:4px 22px 24px;display:flex;flex-direction:column;gap:12px}
.rb-cards2-top{display:flex}.rb-cards2-pick{display:flex;flex-direction:column;gap:4px;width:100%;max-width:420px}.rb-cards2-pick small{font-size:12px;font-weight:700;color:var(--rb-sub)}
.rb-cards2 .rb-mem-head{display:none}

/* 도구 탭 '도움 주신 분들': 작고 조용하게 */
.rb-thanks-sec{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px;align-items:stretch}.rb-thanks-sec>.rb-label{grid-column:1/-1}
.rb-thanks-sec .rb-credits{display:contents}
.rb-thanks-sec .rb-thanks,.rb-thanks-sec .rb-cr{margin:0;padding:10px 12px;border-radius:12px;box-shadow:none;transform:none}
.rb-thanks-sec .rb-thanks{padding-bottom:10px}.rb-thanks-sec .rb-thanks-waves,.rb-thanks-sec .rb-cr-fx{display:none}
.rb-thanks-sec .rb-thanks-body,.rb-thanks-sec .rb-cr-body{gap:10px;align-items:center}
.rb-thanks-sec .rb-thanks-emoji,.rb-thanks-sec .rb-cr-emoji{font-size:22px;animation:none;filter:none}
.rb-thanks-sec .rb-thanks-kicker,.rb-thanks-sec .rb-cr-kicker{display:none}
.rb-thanks-sec .rb-thanks-title,.rb-thanks-sec .rb-cr-title{font-size:14px;animation:none}
.rb-thanks-sec .rb-thanks-text,.rb-thanks-sec .rb-cr-desc{font-size:11.5px;line-height:1.45}
.rb-thanks-sec .rb-cr-link{margin-top:2px;padding:2px 8px;font-size:11px}
@media (hover:hover){.rb-thanks-sec .rb-cr:hover{transform:none;box-shadow:none}}

/* 홈 바로가기: 실제 앱에서 사용하는 CSS2에 적용 */

/* 홈 이야기 도우미: 실제 스위치가 button.rb-switch인 구조를 기준으로 폭을 분리 */

/* 페르소나 AI 대화: ChatGPT식 비모달 플로팅 패널 */
.rb-pb-chat-fab{position:absolute!important;right:24px;bottom:22px;z-index:60;border-radius:999px!important;box-shadow:0 5px 18px rgba(0,0,0,.2)}
.rb-pb-chat{position:fixed;right:24px;bottom:84px;z-index:59;width:min(410px,calc(100vw - 32px));height:min(590px,calc(100dvh - 118px));min-height:300px;display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--rb-line2);border-radius:20px;background:var(--rb-surf);color:var(--rb-text);box-shadow:0 14px 48px rgba(0,0,0,.24);animation:rb-pop .26s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
.rb-pb-chat[hidden]{display:none!important}
.rb-pb-chat-head{flex:none;display:flex;align-items:center;gap:12px;padding:13px 15px;border-bottom:1px solid var(--rb-line2)}
.rb-pb-chat-brand{display:flex;align-items:center;gap:10px;min-width:0;flex:1}
.rb-pb-chat-brand>div{display:flex;flex-direction:column;gap:2px;min-width:0}
.rb-pb-chat-brand b{font-size:14px}.rb-pb-chat-brand small{font-size:11.5px;color:var(--rb-sub)}
.rb-pb-chat-mark{display:grid;place-items:center;width:32px;height:32px;flex:none;border-radius:50%;background:var(--rb-acc-soft);color:var(--rb-acc-text);font-size:19px}
.rb-pb-chat-log{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:16px;padding:16px 14px;scroll-behavior:smooth}
.rb-pb-chat-msg{max-width:100%;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;line-height:1.65}
.rb-pb-chat-msg.user{align-self:flex-end;max-width:88%}
.rb-pb-chat-msg.user .bubble{padding:9px 13px;border-radius:18px;background:var(--rb-acc-soft);color:var(--rb-text)}
.rb-pb-chat-msg.assistant{align-self:stretch}
.rb-pb-chat-msg.assistant .answer{padding:1px 2px}
.rb-pb-chat-compose{display:flex;align-items:flex-end;gap:8px;margin:0 12px;padding:9px 9px 9px 14px;border:1px solid var(--rb-line3);border-radius:22px;background:var(--rb-bg,transparent);box-shadow:0 2px 8px rgba(0,0,0,.05)}
.rb-pb-chat-input{flex:1;min-width:0;max-height:120px;resize:vertical;border:0!important;outline:0!important;background:transparent!important;color:var(--rb-text);font:inherit;font-size:13px;line-height:1.5;padding:5px 0!important}
.rb-pb-chat-send{width:36px;height:36px;min-width:36px;padding:0!important;border-radius:50%!important}
.rb-pb-chat-hint{flex:none;margin:7px 12px 10px;text-align:center;color:var(--rb-mute);font-size:11.5px;line-height:1.45}
.rb-skills .rb-chips{min-width:0;flex-wrap:wrap;overflow:visible;padding:8px 0 4px}.rb-skills .rb-chip{max-width:100%;height:auto;min-height:var(--rb-ctl-sm);padding-top:5px;padding-bottom:5px;white-space:normal;overflow-wrap:anywhere;text-align:left;line-height:1.35}
.rb-skills .rb-field,.rb-skills .rb-card{min-width:0;overflow-wrap:anywhere}.rb-skills .rb-note{overflow-wrap:anywhere}
.rb-sk-li{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.rb-sk-li .txt{flex:1 1 160px;min-width:0;overflow-wrap:anywhere}
.rb-sk-chat{height:min(680px,calc(100dvh - 118px))}.rb-sk-ai{max-width:132px;height:30px;font-size:12px;padding:0 8px}
.rb-sk-draft{flex:none;max-height:42%;overflow:auto;margin:0 12px 8px;border:1px solid var(--rb-line2);border-radius:14px;padding:8px 10px;background:var(--rb-surf)}
.rb-sk-det summary{cursor:pointer;font-size:12.5px;font-weight:600}.rb-sk-warn{color:var(--rb-warn,#b45309)}.rb-sk-empty{margin:0;font-size:12px}
.rb-sk-pre{margin:8px 0;max-height:150px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-size:11.5px;line-height:1.5;padding:8px 10px;border-radius:10px;background:var(--rb-bg,transparent);border:1px solid var(--rb-line2)}
.rb-sk-diag{margin:4px 0;padding-left:16px;font-size:11.5px}.rb-sk-acts{flex-wrap:wrap;gap:6px}.rb-sk-upd{margin-top:6px;font-size:11.5px;color:var(--rb-acc-text)}
.rb-sk-fab{right:24px}
.rb-sk-card{display:flex;flex-direction:column;gap:12px;min-width:0}.rb-sk-card>b:first-child,.rb-sk-bar>b{font-size:15px}
.rb-sk-card .rb-toggle{padding:0;border:0;background:none;box-shadow:none}
.rb-sk-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}.rb-sk-bar .rb-spacer{flex:1}
.rb-sk-card .rb-field>div{overflow-wrap:anywhere}.rb-sk-card>button,.rb-sk-card>div>button:only-child{align-self:flex-start}.rb-sk-card>p{margin:0}
@media(max-width:560px){.rb-pb-chat-fab{right:14px;bottom:14px}.rb-pb-chat{right:10px;bottom:72px;width:calc(100% - 20px);height:min(72%,620px);border-radius:18px}}
/* v1.8.1 모바일 가독성: 위쪽 영역 줄이기 · 누르는 칸 키우기 · 작은 글씨 올리기 · 칩 줄 끝 표시 · 위키 머리·기록 줄 정리 */
  .rb-qs-scroll{max-height:min(62vh,460px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--rb-acc,#8b6fe0) transparent}.rb-qs-scroll::-webkit-scrollbar{width:6px}.rb-qs-scroll::-webkit-scrollbar-thumb{background:var(--rb-acc,#8b6fe0);border-radius:6px}.rb-qs-wrap{position:relative;display:flex;flex-direction:column;min-height:0}.rb-qs-hint{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);z-index:2;padding:4px 12px;border-radius:999px;border:1px solid var(--rb-line2);background:var(--rb-glass-bg,var(--rb-surf));color:var(--rb-text,inherit);font-size:12px;cursor:pointer;box-shadow:var(--rb-shadow-card);animation:rbQsBob 1.6s ease-in-out infinite}.rb-qs-hint[hidden]{display:none}@keyframes rbQsBob{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,3px)}}.rb-calm .rb-qs-hint{animation:none}.rb-qs-scroll.rb-qs-more{-webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - 44px),rgba(0,0,0,.18));mask-image:linear-gradient(to bottom,#000 calc(100% - 44px),rgba(0,0,0,.18))}
@media (max-width:760px){
  .rb-crumb{display:none}
  .rb-pagehead{padding:10px 16px 4px;gap:6px}
  .rb-ph-text{min-width:0}
  .rb-nosearch .rb-pagehead{flex-wrap:nowrap;align-items:flex-start}
  .rb-nosearch .rb-ph-tools{width:auto;flex:none}
  /* 신고 #96: 이 줄에서 검색 칸이 작은 동그라미로 줄어 입력칸 폭이 4px였다 — 폭이 0에 가까운 칸은 글자가 앞에 끼어들어 '장기'가 '기장'·'ㅇㅈㅏ'로 갈라졌다.
     누르거나 글이 있으면 머리줄 한 줄을 다 쓰게 펼친다 */
  .rb-nosearch .rb-pagehead:has(.rb-ph-tools .rb-search:focus-within),.rb-nosearch .rb-pagehead:has(.rb-ph-tools .rb-search input:not(:placeholder-shown)){flex-wrap:wrap}
  .rb-nosearch .rb-ph-tools:has(.rb-search:focus-within),.rb-nosearch .rb-ph-tools:has(.rb-search input:not(:placeholder-shown)){width:100%;flex:1 1 100%}
  .rb-nosearch .rb-ph-tools .rb-search:focus-within,.rb-nosearch .rb-ph-tools .rb-search:has(input:not(:placeholder-shown)){flex:1 1 auto;min-width:0}
  .rb-ph-tools .rb-search input:focus{min-width:96px}
  .rb-ph-desc{font-size:13.5px;line-height:1.45}
  .rb-btn,.rb-chip,.rb-traybtn{min-height:40px}
  .rb-btn.sm,.rb-btn.s{min-height:38px}
  .rb-morenav,.rb-chips,.rb-tray{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 22px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 22px),transparent)}
  .rb-badge,.rb-tabbar a,.rb-cr-kicker,.rb-cr-desc,.rb-cr-link,.rb-thanks-text,.rb-stat small,.rb-home2 .rb-htile>.t>small,.rb-home2 .rb-story-helper .rb-srow .t small,.rb-mem-kind,.rb-mem-scope,.rb-mem-tb,.rb-wk-eyebrow,.rb-nav-lab,.rb-tile .cap small,.rb-grade{font-size:12px}
  .rb-section-links{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px}
  .rb-section-tile{min-height:104px}
  /* 인물 위키: 항목 머리는 '제목 · 개수 · 접기' 한 줄 + 아래 줄에 '직접 추가 · AI 작성' */
  .rb-wk-sh{row-gap:8px}
  .rb-wk-sh>div:first-child{order:1;min-width:0;flex:1 1 auto}
  .rb-wk-sh>.rb-wk-n{order:2}
  .rb-wk-sh>span[style*="flex"]{display:none}
  .rb-wk-sh>.rb-btn:last-child{order:3;margin-left:auto}
  .rb-wk-sh>.rb-mem-rowact{order:4;flex:1 1 100%;display:flex;gap:8px}
  .rb-wk-sh>.rb-mem-rowact .rb-btn{flex:1 1 0}
  .rb-wk-sec{gap:8px}
  .rb-wk-head{flex-wrap:wrap}
  /* 기록·사건 한 줄: 글이 한 글자씩 꺾이지 않게 글 칸이 남은 폭을 다 쓴다 */
  .rb-mem-rec{gap:8px;padding:10px}
  .rb-mem-rec .txt{flex:1 1 0;min-width:0}
  .rb-mem-rec>span[style*="flex:1"]{display:none}
}

/* 1.8.3 꾸미기 확장: 글꼴·줄 높이·글자 굵기·바탕 무늬·유리 카드·사이드바 색·아이콘 굵기·움직임 줄이기 (기본값이면 예전과 똑같음) */
.rb-win{font-family:var(--rb-font,inherit);line-height:var(--rb-lh,1.5);font-weight:var(--rb-fw,400);background-image:var(--rb-win-grad,none)}
.rb-main{background-image:var(--rb-pattern,none);background-size:var(--rb-pattern-size,auto)}
.rb-nav{background:var(--rb-side,transparent)}
.rb-win svg[stroke-width]{stroke-width:var(--rb-icon-w,2)}
.rb-win.rb-glass .rb-card,.rb-win.rb-glass .rb-nav-card{background:color-mix(in srgb,var(--rb-surf) 70%,transparent);backdrop-filter:var(--rb-glass);-webkit-backdrop-filter:var(--rb-glass)}
.rb-win.rb-calm *,.rb-win.rb-calm *::before,.rb-win.rb-calm *::after{animation-duration:.001ms !important;animation-iteration-count:1 !important;transition-duration:.001ms !important;scroll-behavior:auto !important}

/* 1.8.3 꾸미기 부품 */
.rb-setgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
.rb-setpick{display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:6px 6px 8px;border-radius:var(--rb-r2);border:var(--rb-bw,1px) solid var(--rb-line);background:var(--rb-surf);color:var(--rb-sub);font-size:12.5px;cursor:pointer;font-family:inherit;text-align:center}
.rb-setpick .mini{display:block;position:relative;height:44px;border-radius:calc(var(--rb-r1) - 2px);border:1px solid var(--rb-line2);overflow:hidden}
.rb-setpick .mini b{position:absolute;left:6px;right:6px;top:8px;height:16px;border-radius:5px;display:block}
.rb-setpick .mini u{position:absolute;left:6px;width:34%;bottom:6px;height:8px;border-radius:4px;display:block}
.rb-setpick .mini.die{display:flex;align-items:center;justify-content:center;font-size:22px;background:var(--rb-surf2)}
.rb-setpick[aria-pressed=true]{color:var(--rb-text);font-weight:700;border-color:var(--rb-acc-a);box-shadow:0 0 0 2px var(--rb-sel-ring)}
.rb-accgroups{display:flex;flex-direction:column;gap:10px}.rb-accgroup{display:flex;flex-direction:column;gap:4px}.rb-accgroup>small{font-size:12px;color:var(--rb-mute);font-weight:600}
.rb-accpick i.none{display:flex;align-items:center;justify-content:center;border:1px dashed var(--rb-line3);color:var(--rb-mute)}
.rb-seg.is-off{opacity:.55}
.rb-shape{display:flex;flex-direction:column;gap:14px}
.rb-morefold{border-top:var(--rb-bw,1px) solid var(--rb-line2);padding-top:10px}
.rb-morefold>summary{cursor:pointer;font-weight:600;font-size:14px;list-style:none;display:flex;align-items:center;gap:6px;min-height:36px}
.rb-morefold>summary::-webkit-details-marker{display:none}
.rb-morefold[open]>summary{margin-bottom:10px}
.rb-look-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;max-width:760px}
.rb-look-side{display:flex;flex-direction:column;gap:14px;min-width:0;order:-1}
.rb-look-pick{display:flex;flex-direction:column;gap:14px;min-width:0}
.rb-look-adv{min-width:0;grid-column:1/-1}
@media (min-width:1000px){.rb-look-grid{max-width:none;grid-template-columns:minmax(0,1.25fr) minmax(300px,.9fr) }.rb-look-pick{grid-column:1;grid-row:1}.rb-look-side{order:0;position:sticky;top:0;grid-column:2;grid-row:1 / span 2}.rb-look-adv{grid-column:1;grid-row:2}}
.rb-look-prev.is-scoped{background:var(--rb-win);color:var(--rb-text)}
.rb-prev-sample{display:flex;align-items:center;gap:8px}
.rb-prev-btn{padding:6px 14px;border-radius:var(--rb-r1);background:var(--rb-acc-grad);color:var(--rb-on-acc);font-size:13px;font-weight:600}
.rb-prev-chip{padding:5px 10px;border-radius:999px;background:var(--rb-acc-soft);color:var(--rb-acc-text);font-size:12.5px}
.rb-prev-sw{width:38px;height:22px;border-radius:999px;background:var(--rb-acc-a);position:relative}.rb-prev-sw::after{content:"";position:absolute;right:3px;top:3px;width:16px;height:16px;border-radius:50%;background:var(--rb-knob-on)}
.rb-minelist{display:flex;flex-direction:column;gap:6px}
.rb-mine{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.rb-mine-name{flex:1 1 120px;display:flex;align-items:center;gap:8px;min-height:36px;background:none;border:0;color:var(--rb-text);font-weight:600;font-size:14px;cursor:pointer;text-align:left;font-family:inherit}
.rb-mine-name i{width:18px;height:18px;border-radius:50%;flex:none}
.rb-textlink{position:relative;border:0;background:none;color:var(--rb-mute);text-decoration:underline;font-size:12.5px;cursor:pointer;padding:6px 4px}
/* 1.8.3 홈(목업 1): 상태 카드 + 숫자, 작은 바로가기 4칸, 이어서 하기 칩, 최근 기록·빠른 설정 */
.rb-hnums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.rb-hnum{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:10px 12px;border-radius:var(--rb-r2);background:var(--rb-surf2)}
.rb-hnum b{font-size:20px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}.rb-hnum small{font-size:12px;color:var(--rb-sub)}
.rb-hnum.only-pc{display:none}
@media (min-width:1001px){.rb-hnums{grid-template-columns:repeat(4,minmax(0,1fr))}.rb-hnum.only-pc{display:flex}}
.rb-hcont h2{margin:0 0 8px;font-size:14px;font-weight:700;color:var(--rb-sub)}
.rb-hcont .rb-chips{display:flex;flex-wrap:wrap;gap:8px;padding:0}
.rb-addonbox{padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.rb-addon-head{display:flex;flex-direction:column;gap:4px}
.rb-addon-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.rb-addon-head h2{margin:0;font-size:14px;font-weight:700;color:var(--rb-sub)}
.rb-addon-head small{font-size:12.5px;line-height:1.5}
.rb-addon-tools{display:flex;gap:6px;flex-shrink:0;margin-left:auto}
.rb-addon-cat{display:flex;flex-direction:column}
.rb-addon-cat+.rb-addon-cat{margin-top:8px}
.rb-addon-cath{margin:4px 0 2px;font-size:12.5px;font-weight:700;color:var(--rb-mute);display:flex;align-items:center;gap:6px;letter-spacing:.02em}
.rb-addon-cath small{font-weight:600;font-size:11px;padding:1px 7px;border-radius:999px;background:var(--rb-line2);color:var(--rb-sub)}
.rb-addon-foot.rb-addon-bar{justify-content:flex-end;margin:0 0 6px;padding-top:0;border-top:0}
.rb-addon-cat.is-update .rb-addon-cath{color:var(--rb-accent)}
.rb-addon-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin-top:4px}
.rb-addon-tile{display:flex;flex-direction:column;gap:6px;min-width:0;padding:12px 12px 10px;border:1px solid var(--rb-line);border-radius:14px;background:var(--rb-surf2);transition:border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-addon-tile.is-on{border-color:color-mix(in srgb,var(--rb-accent) 45%,var(--rb-line))}
.rb-addon-tt{display:flex;align-items:center;gap:6px;min-width:0}
.rb-addon-tt b{font-size:13.5px;font-weight:700;min-width:0;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;line-height:1.35}
.rb-addon-tt .sp{flex:1}
.rb-addon-chip{flex:none;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;background:var(--rb-line2);color:var(--rb-sub);white-space:nowrap}
.rb-addon-chip.c-on{background:color-mix(in srgb,var(--rb-ok) 20%,transparent);color:var(--rb-ok)}
.rb-addon-chip.c-new,.rb-addon-chip.c-upd{background:color-mix(in srgb,var(--rb-accent) 22%,transparent);color:var(--rb-accent)}
.rb-addon-chip.c-warn{background:var(--rb-warn-soft);color:var(--rb-warn)}
.rb-addon-desc{margin:0;font-size:12.5px;line-height:1.5;color:var(--rb-sub);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rb-addon-sub{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.rb-addon-meta{font-size:11.5px;color:var(--rb-mute);line-height:1.4}
.rb-addon-tile .rb-addon-acts{margin-top:auto;justify-content:flex-start;padding-top:2px}
.rb-addon-note,.rb-addon-empty{margin:2px 0 6px;font-size:12.5px;line-height:1.55}
.rb-addon-empty{padding:10px 12px;border-radius:12px;border:1px dashed var(--rb-line)}
.rb-addon-acts{display:flex;gap:6px;align-items:center;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end}
.rb-addon-foot{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding-top:4px}
@media (max-width:600px){.rb-addon-grid{grid-template-columns:1fr;gap:8px}.rb-addon-tile{padding:10px 12px}.rb-addon-desc{-webkit-line-clamp:unset;display:block;overflow:visible}}   /* 2.2.4 모바일: 두 칸이면 이름·설명이 잘렸다 → 한 칸, 이름 줄바꿈, 설명 전부 */
.rb-amk{max-width:560px;max-height:calc(100vh - 40px);overflow:auto}
.rb-amk-step{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px;border:var(--rb-bw,1px) solid var(--rb-line2)}
.rb-amk-row{display:flex;gap:8px;flex-wrap:wrap}
.rb-amk-code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;min-height:140px}
.rb-amk-msg{margin:0;font-size:12.5px;min-height:1em}
.rb-addon-page{display:flex;flex-direction:column;gap:12px;padding-top:8px}
.rb-addon-card{padding:14px 16px}
/* 1.8.3 개요(목업 1) */
.rb-win.rb-on-hub .rb-morenav{display:none!important}
.rb-hub{display:flex;flex-direction:column;gap:14px;padding:18px 22px 28px;max-width:760px}
.rb-hub .rb-section-head .rb-p{margin:4px 0 0;color:var(--rb-sub)}
.rb-hub-body{display:flex;flex-direction:column;gap:14px}
.rb-hubstat{padding:12px 14px}.rb-hubstat .rb-status{border:0;padding:0;background:none;box-shadow:none;min-height:0}
.rb-hub-list h2{margin:0 0 8px;font-size:14px;font-weight:700;color:var(--rb-sub)}
.rb-hubrow{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border:0;border-bottom:1px solid var(--rb-line2);background:none;color:var(--rb-text);text-align:left;cursor:pointer;font-family:inherit}
.rb-hubrow:last-child{border-bottom:0}
@media (hover:hover){.rb-hubrow:hover{background:var(--rb-hover)}}
.rb-hubrow .ico{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--rb-acc-soft);color:var(--rb-acc-text);flex:none}
.rb-hubrow .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rb-hubrow b{font-size:14.5px}.rb-hubrow small{font-size:12.5px;color:var(--rb-sub)}
.rb-hubrow .go{color:var(--rb-mute)}
.rb-hub-big{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.rb-hub .rb-hubbig{min-height:96px}
.rb-hub .rb-hubbig .t small{display:block!important;white-space:normal}
@media (max-width:760px){.rb-hub{padding:12px 16px 24px}.rb-hub .rb-hubbig{flex-direction:column;align-items:flex-start}}
/* 1.8.3 장기 기억 메인(목업 3) */
.rb-mem-statuscard{display:flex;flex-direction:column;gap:12px;padding:14px 16px}
.rb-mem-statushead{display:flex;align-items:center;gap:12px}
.rb-mem-statushead .rb-status{flex:1;min-width:0;border:0;padding:0;background:none;box-shadow:none;min-height:0}
.rb-mem-statuscard .rb-hnums{grid-template-columns:repeat(3,minmax(0,1fr))!important}
.rb-mem-statuscard .rb-mbar-legend{margin:0}
.rb-mem3 .rb-mem-short .rb-hgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.rb-mem3 .rb-mem-short .rb-htile{flex-direction:column;justify-content:center;align-items:center;text-align:center;min-height:76px;padding:10px 6px;gap:6px}
.rb-mem3 .rb-mem-short .rb-htile .ico{width:36px;height:36px;border-radius:11px}
.rb-mem3 .rb-mem-short .rb-htile b{font-size:13px;word-break:keep-all}
.rb-mem3 .rb-mem-short h2{margin:0 0 8px;font-size:14px;font-weight:700;color:var(--rb-sub)}
.rb-mem-rechead{display:flex;align-items:center;justify-content:space-between}
.rb-mem-grps{display:flex;flex-direction:column;gap:8px}.rb-mem-grps>.rb-h3{margin:4px 0 2px}
.rb-mem-grp>summary{display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;list-style:none}
.rb-mem-grp>summary::-webkit-details-marker{display:none}
.rb-mem-grp>summary .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rb-mem-grp>summary small{font-size:12.5px;color:var(--rb-sub)}
.rb-mem-grp>summary .go{color:var(--rb-mute);transition:transform .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-mem-grp[open]>summary .go{transform:rotate(90deg)}
.rb-mem-grp.is-danger>summary b{color:var(--rb-danger)}
.rb-mem-grpbody{display:flex;flex-direction:column;gap:10px;padding:0 12px 12px}
@media (min-width:1000px){.rb-mem3.rb-mem2-grid{max-width:none;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr)}}
/* 1.8.3 기록 보기(목업 3): 한 번에 한 구역, 칩에 개수, PC 왼쪽 구역 목록 */
.rb-mem-dhead{flex-wrap:wrap}.rb-mem-dhead .rb-mem-chatpick{width:auto;max-width:260px;margin-left:auto}
.rb-mem-dgrid{display:flex;flex-direction:column;gap:12px;min-width:0}
.rb-mem-sectabs{display:flex;gap:6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
.rb-mem-sectab{white-space:nowrap;flex:none;display:inline-flex;align-items:center;gap:6px}
.rb-mem-sectab .n{min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:var(--rb-surf2);color:var(--rb-sub);font-size:11.5px;font-weight:700;display:inline-grid;place-items:center}
.rb-mem-sectab[aria-pressed=true] .n{background:var(--rb-acc-a);color:var(--rb-on-acc)}
.rb-mem-secbody{min-width:0}
.rb-mem-secbody>.rb-mem-anchor{padding-top:0}
.rb-mem-empty1{display:flex;align-items:center;gap:8px;margin:0;padding:12px 14px;border-radius:var(--rb-r2);border:1px dashed var(--rb-line3);color:var(--rb-sub);font-size:13.5px}
.rb-mem-timeline{list-style:none;margin:0;padding:0 0 0 18px;border-left:2px solid var(--rb-line);display:flex;flex-direction:column;gap:10px}
.rb-mem-timeline>li{position:relative}
.rb-mem-timeline>li::before{content:"";position:absolute;left:-26px;top:16px;width:12px;height:12px;border-radius:50%;background:var(--rb-surf);border:2px solid var(--rb-line3)}
.rb-mem-timeline>li:last-child::before{background:var(--rb-acc-a);border-color:var(--rb-acc-a)}
@media (min-width:1000px){
  .rb-mem-dgrid{display:grid;grid-template-columns:200px minmax(0,1fr);gap:18px;align-items:start}
  .rb-mem-sectabs{flex-direction:column;overflow:visible;position:sticky;top:0}
  .rb-mem-sectab{justify-content:space-between;width:100%;border-radius:var(--rb-r2);height:42px;padding:0 12px}
}
.rb-mem-botsum{margin:0;font-size:13px;font-weight:700;color:var(--rb-sub)}
/* 1.8.3 코코아(목업 2) */
.rb-sk-top{display:flex;align-items:center;gap:12px;padding:14px 16px}.rb-sk-top .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rb-sk-top small{font-size:12.5px;color:var(--rb-sub)}
.rb-sk-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.rb-sk-row{display:flex;flex-direction:column;gap:6px;padding:10px 0;border-top:1px solid var(--rb-line2)}
.rb-sk-row:first-child{border-top:0}
.rb-sk-rowmain{display:flex;align-items:center;gap:8px}
.rb-sk-open{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;border:0;background:none;color:var(--rb-text);text-align:left;cursor:pointer;padding:4px 0;font-family:inherit}
.rb-sk-open small{font-size:12.5px;color:var(--rb-sub)}
.rb-sk-stages{padding:0!important}
.rb-sk-hint{font-size:12.5px;margin:4px 0 0}
.rb-sk3 .rb-sk-bar{flex-wrap:wrap;gap:6px}.rb-sk3 .rb-sk-bar>b{white-space:nowrap}
@media (max-width:420px){.rb-sk3 .rb-sk-bar .rb-btn.sm{padding:0 12px}.rb-sk3 .rb-sk-bar>b:first-child{flex:1 1 100%}.rb-sk3 .rb-sk-bar>b:first-child+.rb-spacer{display:none}.rb-sk3 .rb-sk-bar>.rb-icon-btn:last-child{margin-left:auto}}
/* 1.8.3 기억 카드(목업 2) */
.rb-cards3-pick{display:flex;align-items:center;gap:12px;padding:12px 14px}
.rb-cards3-pick .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rb-cards3-pick small{font-size:12.5px;color:var(--rb-sub)}
.rb-cards3-av{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--rb-acc-soft);color:var(--rb-acc-text);font-weight:700;flex:none}
.rb-cards3-seg{max-width:420px}
.rb-cards3-chats{display:flex;flex-direction:column;max-height:50vh;overflow:auto}
.rb-mem-steps{list-style:none!important;margin:0;padding:0;display:flex;gap:6px;align-items:flex-start;counter-reset:none}
.rb-mem-steps>li{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;color:var(--rb-mute);text-align:center;position:relative;min-width:0}
.rb-mem-steps>li::before{content:none!important}
.rb-mem-steps>li .n{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;border:2px solid var(--rb-line3);background:var(--rb-surf);font-weight:700;font-size:12.5px;color:var(--rb-sub)}
.rb-mem-steps>li.done .n{background:var(--rb-acc-soft);border-color:var(--rb-acc-a);color:var(--rb-acc-text)}
.rb-mem-steps>li[aria-current=step]{color:var(--rb-text);font-weight:700}
.rb-mem-steps>li[aria-current=step] .n{background:var(--rb-acc-a);border-color:var(--rb-acc-a);color:var(--rb-on-acc)}
.rb-mem-steps>li .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.rb-compose-nav{justify-content:flex-end!important;margin-top:12px}
.rb-compose-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;align-items:start;margin-top:12px}
.rb-compose-prev{display:flex;flex-direction:column;gap:10px;padding:14px;position:sticky;top:0}
.rb-compose-ph{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;aspect-ratio:3/4;border:1px dashed var(--rb-line3);border-radius:var(--rb-r2)}
.rb-cards3-grid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))!important}
@media (max-width:560px){.rb-cards3-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
.rb-cards3-new{justify-content:center;border-style:dashed!important;color:var(--rb-sub)}
.rb-list-hint{margin:6px 22px 14px;font-size:12.5px}
@media (max-width:760px){.rb-list-hint{margin:6px 16px 14px}}
/* 1.8.3 모듈(목업 4) */
.rb-linkrow{margin-top:4px}
.rb-btn.rb-linkchip{height:24px;padding:0 8px;font-size:12px;border-radius:999px;gap:4px;background:var(--rb-surf2);border-color:transparent;color:var(--rb-sub)}
.rb-btn.rb-linkchip svg{width:12px;height:12px}
#rb-mod-kind[aria-pressed=true]{border-color:var(--rb-sel-ring);background:var(--rb-acc-soft);color:var(--rb-text);font-weight:700}
@media (max-width:760px){.rb-modacts{justify-content:flex-start!important;min-width:0}.rb-btn.rb-linkchip{height:26px!important;min-height:26px!important;padding:0 8px!important}}
.rb-plug-group>summary{list-style:none;cursor:pointer;margin:0 0 6px}.rb-plug-group>summary::-webkit-details-marker{display:none}
.rb-plug-group:not([open])>summary svg{transform:rotate(-90deg)}
/* 1.8.3 도구(목업 5) */
.rb-tools3{padding:18px 22px 28px}
.rb-tools3-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;max-width:760px}
.rb-tools3-col{display:flex;flex-direction:column;gap:14px;min-width:0}
@media (min-width:1000px){.rb-tools3-grid{max-width:none;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);align-items:start}}
.rb-toolrow{display:flex;align-items:center;gap:12px}
.rb-toolrow .ico{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--rb-acc-soft);color:var(--rb-acc-text);flex:none}
.rb-credit{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--rb-line2)}
.rb-credit:first-of-type{border-top:0}
.rb-credit .emo{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--rb-surf2);font-size:17px;flex:none}
.rb-credit .t{display:flex;flex-direction:column;gap:2px;min-width:0}.rb-credit small{font-size:12.5px;color:var(--rb-sub)}
@media (max-width:760px){.rb-tools3{padding:12px 16px 24px}}
.rb-srow>.val{flex:none;font-size:13px;color:var(--rb-sub);max-width:46%;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rb-mem2-side>.rb-scard+.rb-scard,.rb-mem2-side>.rb-card+.rb-card{margin-top:0}
/* 1.8.3 AI로 봇 만들기(목업 5) */
.rb-ai-stephead{display:flex;align-items:flex-start;gap:10px}
.rb-ai-stephead .n{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--rb-acc-a);color:var(--rb-on-acc);font-weight:700;font-size:13px;flex:none}
.rb-ai-startgrid{display:flex;flex-direction:column;gap:14px}
.rb-ai-steps{display:flex;flex-direction:column;gap:14px;min-width:0}
.rb-ai-start{display:flex;flex-direction:column;gap:8px;position:sticky;bottom:0;z-index:2;box-shadow:var(--rb-shadow-sm)}
.rb-ai-start .rb-btn{justify-content:center}
@media (min-width:1000px){.rb-ai-startgrid{display:grid;grid-template-columns:minmax(0,1fr) 260px;align-items:start}.rb-ai-start{top:0;bottom:auto;box-shadow:var(--rb-shadow-card)}}
@media (max-width:999px){.rb-ai-start{flex-direction:row;flex-wrap:nowrap;align-items:center;padding:10px 12px!important;padding-right:118px!important}.rb-ai-start>b,.rb-ai-start>.rb-muted,.rb-ai-start>div.rb-muted{display:none}.rb-ai-start .rb-btn{flex:1;min-width:0}}
.rb-chipseg{background:none!important;border:0!important;padding:0!important;gap:6px;grid-auto-columns:max-content!important}
.rb-chipseg button{border:var(--rb-bw,1px) solid var(--rb-line)!important;border-radius:999px!important;background:var(--rb-surf)!important;height:34px!important;padding:0 14px!important}
.rb-chipseg button[aria-checked=true]{background:var(--rb-text)!important;color:var(--rb-win)!important;border-color:var(--rb-text)!important}
/* 1.8.3 AI로 페르소나 만들기(목업 5) */
.rb-pb-fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px}
.rb-pb-fold>summary::-webkit-details-marker{display:none}
.rb-pb-aiset>summary{font-size:12.5px;color:var(--rb-sub);padding:2px 0}
.rb-pb-aiset[open]>summary{margin-bottom:6px}
.rb-pb-slot>summary{padding:2px 0}.rb-pb-slot>summary .t{flex:1;display:flex;flex-direction:column;gap:2px}.rb-pb-slot>summary small{font-size:12px}
.rb-pb-slot>summary .go{color:var(--rb-mute);transition:transform .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}.rb-pb-slot[open]>summary .go{transform:rotate(90deg)}
.rb-pb-slot[open]>summary{margin-bottom:10px}
.rb-pb-aimore{display:flex;flex-direction:column;gap:8px}
.rb-pb-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.rb-pb-sheethead{margin-top:4px}
@media (min-width:1000px){
  .rb-pb3{display:grid!important;grid-template-columns:minmax(0,1fr) 380px;column-gap:16px;align-items:start;max-width:none!important}
  .rb-pb3>*{grid-column:1}
  .rb-pb3>.rb-pb-side{grid-column:2;grid-row:1/span 8;position:sticky;top:0}
}
/* 모바일: 떠 있는 'AI 대화' 버튼이 아래 탭바(68px)를 가리지 않게 위로 올린다 */
@media (max-width:760px){.rb-pb-chat-fab{bottom:82px!important}.rb-pb-chat{bottom:136px!important;height:min(64%,560px)!important}}
/* 1.8.3 시작 안내(목업 6): 플러그인 창을 꽉 채운다 */
.rb-onb{position:absolute;inset:0;z-index:300;background:var(--rb-win);background-image:var(--rb-win-grad,none);display:flex;flex-direction:column;border-radius:inherit;overflow:hidden}
.rb-onb-top{display:flex;align-items:center;gap:8px;padding:12px 18px;border-bottom:1px solid var(--rb-line2);flex:none}
.rb-onb-top .brand{flex:1;font-size:14px}.rb-onb-top .count{font-size:12.5px;color:var(--rb-sub);font-variant-numeric:tabular-nums}
.rb-onb-welcome{display:flex;flex-direction:column;height:100%}
.rb-onb-welcome .rb-onb-top{border-bottom:0;justify-content:flex-end}
.rb-onb-hero{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;text-align:center;max-width:520px;margin:0 auto}
.rb-onb-hero h2{margin:0;font-size:22px}.rb-onb-hero p{margin:0;color:var(--rb-sub);line-height:1.6}
.rb-onb-logo{width:60px;height:60px;border-radius:18px;display:grid;place-items:center;background:var(--rb-acc-grad);color:var(--rb-on-acc)}
.rb-onb-feats{display:flex;flex-direction:column;gap:8px;width:100%;text-align:left}
.rb-onb-feats>div{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:var(--rb-r3);background:var(--rb-surf);border:1px solid var(--rb-line2)}
.rb-onb-feats>div>svg{color:var(--rb-acc-text);flex:none}.rb-onb-feats span{display:flex;flex-direction:column;gap:2px}.rb-onb-feats small{color:var(--rb-sub);font-size:12.5px}
.rb-onb-hero>.rb-btn{min-height:48px;width:100%;justify-content:center;font-size:15px}
.rb-onb-frame{display:flex;flex-direction:column;height:100%;min-height:0}
.rb-onb-main{flex:1;min-height:0;display:flex}
.rb-onb-steps{display:none;list-style:none;margin:0;padding:16px 10px;flex-direction:column;gap:4px;width:200px;border-right:1px solid var(--rb-line2);flex:none}
.rb-onb-steps button{display:flex;align-items:center;gap:10px;width:100%;height:42px;padding:0 12px;border:0;border-radius:var(--rb-r2);background:none;color:var(--rb-sub);cursor:pointer;font-family:inherit;font-size:14px;text-align:left}
.rb-onb-steps i{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;border:2px solid var(--rb-line3);font-style:normal;font-size:12px;font-weight:700}
.rb-onb-steps li.done i{background:var(--rb-acc-soft);border-color:var(--rb-acc-a);color:var(--rb-acc-text)}
.rb-onb-steps li.on button{background:var(--rb-surf);color:var(--rb-text);font-weight:700;box-shadow:var(--rb-shadow-card)}
.rb-onb-steps li.on i{background:var(--rb-acc-a);border-color:var(--rb-acc-a);color:var(--rb-on-acc)}
.rb-onb-center{flex:1;min-width:0;display:flex;flex-direction:column;gap:12px;padding:18px 18px 0;overflow:auto}
.rb-onb-side{width:340px;flex:none;display:flex;flex-direction:column;gap:12px;padding:18px;border-left:1px solid var(--rb-line2);overflow:auto}
.rb-onb-head .kicker{font-size:12px;font-weight:700;color:var(--rb-acc-text)}.rb-onb-head h2{margin:4px 0 4px;font-size:20px}.rb-onb-head p{margin:0;color:var(--rb-sub);font-size:13.5px;line-height:1.6}
.rb-onb-sec{padding-bottom:12px!important}.rb-onb-sec .rb-lfield,.rb-onb-sec>.rb-seg{margin-top:6px}
.rb-onb-field{flex-direction:column!important;align-items:stretch!important;gap:4px!important}
.rb-onb-row{display:flex;gap:8px;margin-top:6px}
.rb-onb-nav{position:sticky;bottom:0;display:flex;justify-content:space-between;gap:10px;padding:12px 0 16px;margin-top:auto;background:linear-gradient(transparent,var(--rb-win) 30%)}
.rb-onb-nav .rb-btn{min-width:110px;justify-content:center}
.rb-onb-found{display:flex;align-items:center;gap:12px;padding:6px 0}.rb-onb-found .t{flex:1;display:flex;flex-direction:column;gap:2px}.rb-onb-found small{color:var(--rb-sub);font-size:12.5px}
.rb-onb-found.warn b{color:var(--rb-warn)}
.rb-onb-sum .rb-btn{flex:none}
.rb-onb-tip{display:flex;gap:10px;padding:12px 14px;border-radius:var(--rb-r3);background:var(--rb-acc-soft);color:var(--rb-text)}.rb-onb-tip div{display:flex;flex-direction:column;gap:2px}.rb-onb-tip small{color:var(--rb-sub);line-height:1.5}
.rb-onb-sethead{display:flex;align-items:center;justify-content:space-between}
@media (min-width:1000px){.rb-onb-steps{display:flex}.rb-onb-center{padding:24px 28px 0}.rb-onb-top .count{display:none}}
@media (max-width:999px){.rb-onb-side{display:none}}
.rb-onb-center>*,.rb-onb-side>*{flex-shrink:0}
@media (max-width:999px){.rb-onb-top .brand{font-size:0}.rb-onb-top .brand::after{content:"시작 안내";font-size:14px}}
.rb-onb .rb-accpicks{justify-content:flex-start}
.rb-sthanks{padding:0;overflow:hidden}
.rb-sthanks-head{display:flex;flex-direction:column;gap:3px;padding:16px 18px 14px;background:linear-gradient(135deg,var(--rb-acc-soft),transparent 80%);border-bottom:var(--rb-bw,1px) solid var(--rb-line2)}
.rb-sthanks-head .k{font-size:11px;font-weight:800;letter-spacing:.2em;color:var(--rb-acc)}
.rb-sthanks-head b{font-size:17px;font-weight:800;color:var(--rb-text)}
.rb-sthanks-head small{font-size:12.5px;color:var(--rb-sub);line-height:1.5}
.rb-sthanks-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:12px}
.rb-sthanks-item{display:flex;align-items:center;gap:10px;min-width:0;padding:10px;border-radius:var(--rb-r3);background:var(--rb-surf2);border:var(--rb-bw,1px) solid var(--rb-line2)}
.rb-sthanks-item .emo{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--rb-win);font-size:19px;flex:none;box-shadow:inset 0 0 0 1px var(--rb-line2)}
.rb-sthanks-item .t{display:flex;flex-direction:column;gap:1px;min-width:0}
.rb-sthanks-item b{font-size:13.5px;color:var(--rb-text);overflow-wrap:anywhere}
.rb-sthanks-item small{font-size:11.5px;color:var(--rb-sub);line-height:1.4}
@media (max-width:420px){.rb-sthanks-grid{grid-template-columns:minmax(0,1fr)}}
.rb-onb~.rb-modal,.rb-onb~.rb-bsheet-back{z-index:310}
.rb-dice{width:min(440px,100%);max-height:calc(100dvh - 32px);overflow-y:auto}
.rb-dice .hd{display:flex;align-items:center;justify-content:space-between;gap:8px}
.rb-dice .hd b{font-size:16px}
.rb-dice .cuts{font-size:12.5px;color:var(--rb-mute);margin-top:6px;line-height:1.5}
.rb-dice .lv{display:flex;flex-direction:column;gap:6px}
.rb-dice .lv>.l{font-size:13px;font-weight:600;color:var(--rb-sub)}
.rb-dice-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.rb-dice-grid label{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--rb-sub)}
.rb-dice-grid .rb-input{width:100%;min-width:0;box-sizing:border-box}
.rb-srow .val{color:var(--rb-sub);font-size:13px;font-weight:500;white-space:nowrap}
.rb-srow.dicebox .end{display:inline-flex;align-items:center;gap:4px}
.rb-dlog-stat{display:flex;flex-direction:column;gap:6px}
.rb-dlog-stat .nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(56px,1fr));gap:6px}
.rb-dlog-stat .nums>span{display:flex;flex-direction:column;align-items:center;padding:6px 4px;border-radius:var(--rb-r2);background:var(--rb-surf2)}
.rb-dlog-stat .nums b{font-size:16px}.rb-dlog-stat .nums small{font-size:11px;color:var(--rb-sub)}
.rb-dlog-list{display:flex;flex-direction:column;max-height:46vh;overflow-y:auto}
.rb-dlog-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:var(--rb-bw,1px) solid var(--rb-line2)}
.rb-dlog-row .when{display:flex;flex-direction:column;font-size:12.5px;color:var(--rb-sub);min-width:0}.rb-dlog-row .when small{color:var(--rb-mute);overflow-wrap:anywhere}
.rb-dlog-row .rolls{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
.rb-dlog-row .roll{min-width:30px;text-align:center;padding:2px 6px;border-radius:999px;font-weight:700;font-size:12.5px;background:var(--rb-surf2)}
.rb-dlog .vf2{color:var(--rb-danger)}.rb-dlog .vf{color:var(--rb-warn)}.rb-dlog .vm{color:var(--rb-sub)}.rb-dlog .vs{color:var(--rb-ok)}.rb-dlog .vs2{color:var(--rb-acc)}
.rb-dlog .roll.vf2{background:var(--rb-danger-soft)}.rb-dlog .roll.vf{background:var(--rb-warn-soft)}.rb-dlog .roll.vs{background:var(--rb-ok-soft)}.rb-dlog .roll.vs2{background:var(--rb-acc-soft)}
.rb-dlog-empty{padding:14px 0;text-align:center}
.rb-me{display:flex;flex-direction:column;gap:14px;padding-bottom:28px;container-type:inline-size;container-name:me}
.rb-me .rb-card{padding:16px 18px}
.rb-me-nums small{word-break:keep-all}.rb-me-nums{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px}
.rb-me .h,.rb-me-sec>.h{font-size:12.5px;font-weight:700;color:var(--rb-sub)}
.rb-me-av{background:var(--rb-acc-grad)!important;color:var(--rb-on-acc)!important;font-weight:800}
.rb-me-av.sm{width:34px;height:34px;flex:none}
.rb-me-entry{padding:12px 14px!important;gap:12px!important;justify-content:flex-start!important;border-bottom:var(--rb-bw,1px) solid var(--rb-line)!important}
.rb-me-entry .t{flex:1}
.rb-ff{display:flex;flex-direction:column;gap:12px;width:100%;max-width:760px;margin:0 auto}
.rb-ff h2{font-size:16px;margin:4px 2px}
.rb-ff-list{display:flex;flex-direction:column;gap:8px}
.rb-ff-row{width:100%;text-align:left;cursor:pointer;border-radius:var(--rb-r2)}
.rb-ff-row.off{opacity:.6}
.rb-ff-row svg{flex:none;color:var(--rb-mute)}
.rb-found{animation:rb-flash 1.8s ease-out;border-radius:var(--rb-r2)}
.rb-me-head{display:flex;flex-direction:column;gap:12px;background:linear-gradient(135deg,var(--rb-acc-soft),transparent 75%),var(--rb-win)}
.rb-me-hrow{display:flex;align-items:center;gap:12px}.rb-me-hrow .rb-mem-av{width:48px;height:48px;font-size:18px}
.rb-me-hrow .t{display:flex;flex-direction:column;gap:2px;min-width:0}.rb-me-hrow b{font-size:20px}.rb-me-hrow small{color:var(--rb-sub);overflow-wrap:anywhere}
.rb-me-merge{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-color:var(--rb-warn)!important;background:var(--rb-warn-soft)}
.rb-me-merge .t{display:flex;flex-direction:column;gap:3px;flex:1;min-width:220px}.rb-me-merge small{color:var(--rb-sub);line-height:1.5}
.rb-me-moments ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
.rb-me-moments li{display:flex;align-items:center;gap:8px;font-size:13.5px}.rb-me-moments li.vague{opacity:.6}
.rb-me-grid{display:block}.rb-me-grid>*{margin:0 0 12px}
@container me (min-width:720px){.rb-me-grid{column-count:2;column-gap:12px}.rb-me-grid>*{break-inside:avoid;width:100%;box-sizing:border-box}}
.rb-me-card{display:flex;flex-direction:column;gap:12px}
.rb-me-chead{display:flex;align-items:center;gap:10px}.rb-me-chead .t{display:flex;flex-direction:column;flex:1;min-width:0}.rb-me-chead small{color:var(--rb-mute);font-size:12px}
.rb-me-stage{flex:none;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--rb-surf2);color:var(--rb-sub)}
.rb-me-stage.s-close,.rb-me-stage.s-very-close{background:var(--rb-acc-soft);color:var(--rb-acc)}
.rb-me-sec{display:flex;flex-direction:column;gap:6px}
.rb-me-kv{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;padding:3px 0;border-bottom:var(--rb-bw,1px) dashed var(--rb-line2)}.rb-me-kv span{color:var(--rb-sub)}.rb-me-kv b{text-align:right;overflow-wrap:anywhere;font-weight:600}
.rb-me-quote{margin:0;padding:8px 12px;border-left:3px solid var(--rb-acc);background:var(--rb-surf2);border-radius:0 var(--rb-r2) var(--rb-r2) 0;font-size:13.5px}
.rb-me-foot{display:flex;justify-content:space-between;align-items:center;gap:8px}
.rb-me-dlg{width:min(460px,100%);max-height:calc(100dvh - 32px);overflow-y:auto}
.rb-me-emo{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}@media (max-width:420px){.rb-me-emo{grid-template-columns:repeat(2,minmax(0,1fr))}}.rb-me-foot .rb-textlink{display:inline-flex;align-items:center;gap:2px}
.rb-me-flags .rb-chip.warn{border-color:var(--rb-warn);color:var(--rb-warn)}
.rb-rune-logo{display:block;width:34px;height:34px;padding:0;object-fit:cover;background:none;box-shadow:0 0 0 1px var(--rb-line2)}
.rb-empty-card .rune{display:flex;align-items:center;justify-content:center}
.rb-rune-face{display:block;width:76px;height:76px;object-fit:contain;filter:drop-shadow(0 4px 10px rgba(30,20,60,.18))}
.rb-onb-rune{display:flex;flex-direction:column;align-items:center;gap:8px}
.rb-rune-wave{display:block;width:150px;height:auto;filter:drop-shadow(0 8px 16px rgba(30,20,60,.25))}
.rb-rune-bubble{padding:8px 14px;border-radius:14px;background:var(--rb-acc-soft);color:var(--rb-text);font-size:13.5px;font-weight:600;line-height:1.5;word-break:keep-all}
.rb-onb-head.has-rune{display:flex;align-items:center;gap:14px}.rb-onb-head.has-rune .rb-rune-face{width:64px;height:64px;flex:none}
@media (max-width:560px){.rb-rune-wave{width:120px}}
.rb-rune-sd{display:block;height:auto;filter:drop-shadow(0 6px 12px rgba(30,20,60,.22))}
.rb-wn-rune{display:flex;align-items:center;gap:12px}.rb-rune-sd.sm{width:64px;flex:none}
.rb-sthanks-head{position:relative;padding-right:96px}.rb-rune-sd.thanks{position:absolute;right:14px;bottom:6px;width:70px}

/* ── 2.0.0 다듬기: 배치는 그대로, 모양만 더 둥글고 부드럽게 ── */
.rb-btn,.rb-btn.sm,.rb-btn.lg{border-radius:var(--rb-pill,999px);transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),box-shadow .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),transform .16s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-btn:active:not(:disabled){transform:scale(.97)}
.rb-icon-btn{border-radius:var(--rb-pill,999px);transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-btn.primary{box-shadow:0 4px 14px color-mix(in srgb,var(--rb-acc) 28%,transparent)}
.rb-input,select.rb-input,textarea.rb-input{transition:border-color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),box-shadow .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-input:focus,.rb-input:focus-visible{border-color:var(--rb-acc-text);box-shadow:0 0 0 3px color-mix(in srgb,var(--rb-acc) 22%,transparent)}
.rb-card,.rb-status,.rb-pcard,.rb-nav-card,.rb-simple-note{border-color:color-mix(in srgb,var(--rb-line) 70%,transparent)}
.rb-card.bordered,.rb-pcard,.rb-status{box-shadow:var(--rb-shadow-card)}
@media (hover:hover){.rb-card.bordered:is(button,a):hover,.rb-pcard:hover,.rb-wk-row:hover,.rb-wk2-who:hover{box-shadow:var(--rb-shadow-card),0 0 0 1px var(--rb-line3);transform:translateY(-1px)}}
.rb-card.bordered:is(button,a),.rb-pcard,.rb-wk-row,.rb-wk2-who{transition:transform .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),box-shadow .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-seg{border-radius:var(--rb-pill,999px)}.rb-seg>button,.rb-seg>[role=radio],.rb-seg>label{border-radius:var(--rb-pill,999px)}
.rb-wk2-tabs,.rb-mem-sectabs .rb-chip{border-radius:var(--rb-pill,999px)}.rb-wk2-tab{border-radius:var(--rb-pill,999px)}
.rb-nav a{border-radius:var(--rb-pill,999px)}
.rb-nav a[aria-current=page]{box-shadow:var(--rb-shadow-card),inset 0 0 0 1px var(--rb-line2)}
.rb-topnav a{transition:background .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1)),color .2s var(--rb-ease-out,cubic-bezier(.2,.8,.2,1))}
.rb-pop,.rb-help{border-radius:var(--rb-r3);box-shadow:var(--rb-shadow-sm)}
.rb-dialog{border-radius:var(--rb-r4)}
.rb-wk-row{border-radius:var(--rb-r3)}
.rb-scroll::-webkit-scrollbar-thumb{border-radius:var(--rb-pill,999px)}
@media (prefers-reduced-motion:reduce){.rb-btn,.rb-card,.rb-pcard,.rb-wk-row,.rb-wk2-who{transition:none!important;transform:none!important}}

/* 2.2.12 움직임: 누르면 살짝 눌렸다 쫀득하게 돌아오고, 대화상자는 부드럽게 튀어나와요 */
.rb-btn:active:not(:disabled),.rb-chip:active,.rb-iconbtn:active:not(:disabled){transform:scale(.965);transition-duration:.08s}
.rb-wk2-tab:active,.rb-tab:active{transform:scale(.97);transition-duration:.08s}
.rb-modal>.rb-dialog,.rb-modal>.rb-wk3-sheet{animation:rb-pop .3s var(--rb-ease,cubic-bezier(.22,1.12,.36,1))}
@media (prefers-reduced-motion:reduce){.rb-btn:active,.rb-chip:active,.rb-tab:active,.rb-wk2-tab:active,.rb-iconbtn:active{transform:none}.rb-modal>.rb-dialog,.rb-modal>.rb-wk3-sheet{animation:none}}
`+PROB_CSS+PROVIDER_CSS+SIZE_CSS+GLASS_CSS+NAV_CSS+HOMEGRID_CSS+MEMHUB_CSS+MEMTHEME_CSS+WORKHUB_CSS+MANAGEHUB_CSS+GLANCE_CSS+AIBOT_CSS+CHROME_CSS+CRAIL_CSS+MORPH_CSS(".rb-win ")+RENEW_CSS+MOON_CSS+MOONUI_CSS+MOONHOST_CSS);
