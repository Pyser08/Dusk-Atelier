// 12-20 창 틀(머리줄·사이드바·위쪽 메뉴·아래 탭바·화면 머리)을 새 홈에 맞춤.
// 무채색 바탕·얇은 선·작은 둥글기. 색은 꾸미기의 포인트 색 하나만(지금 있는 자리). 섹션 색·네온 빛·그라데이션은 뺀다.
// 자리·순서는 그대로(app.js 안 바꿈). 맨 마지막에 붙어 앞의 NAV_CSS·styles를 덮는다. 문서 head의 옛 화면 CSS라 리스에서 그대로 먹는다.
export var CHROME_CSS = `
.rb-win{border-radius:16px;border:1px solid var(--rb-line)}
.rb-win .rb-nav,.rb-win .rb-nav-group,.rb-win .rb-nav a,.rb-win .rb-tabbar a,.rb-win .rb-topsec,.rb-win[data-sec]{--k:var(--rb-acc-text);--sec-k:var(--rb-acc-text)}

/* 머리줄 */
.rb-win .rb-head{height:52px;padding:0 10px 0 14px;gap:4px;background:var(--rb-win);border-bottom:1px solid var(--rb-line2)}
.rb-win .rb-brand{gap:9px;padding:4px 10px 4px 2px;border-radius:10px}
.rb-win .rb-rune-logo{width:28px;height:28px;border-radius:8px;box-shadow:0 0 0 1px var(--rb-line)}
.rb-win .rb-brand b{font-size:14px;font-weight:600}
.rb-win .rb-head .rb-icon-btn{width:34px;height:34px;border-radius:9px;color:var(--rb-sub)}
.rb-win .rb-head .rb-btn{height:32px;padding:0 12px;border-radius:9px;font-size:13px;font-weight:500;gap:6px}
.rb-win .rb-head .rb-btn:not(.primary,.soft){background:transparent;border:1px solid var(--rb-line2);color:var(--rb-sub);box-shadow:none}
@media (hover:hover){.rb-win .rb-head .rb-btn:not(.primary,.soft):hover{background:var(--rb-hover);color:var(--rb-text)}}
.rb-win .rb-head .rb-btn.primary{background:var(--rb-acc-a);color:var(--rb-on-acc);border:0;box-shadow:none}

/* 왼쪽 사이드바 */
.rb-win .rb-nav{background:var(--rb-win);border-right:1px solid var(--rb-line2);padding:10px 8px;gap:1px}
.rb-win .rb-nav .ci,.rb-win .rb-nav a.rb-nav-home svg{width:30px;height:30px;border-radius:8px;background:none;border:0;box-shadow:none;color:var(--rb-sub)}
.rb-win .rb-nav a.rb-nav-home svg{padding:6px}
.rb-win .rb-nav .ci svg{width:18px;height:18px;filter:none}
.rb-win .rb-nav-sec{height:36px;min-height:36px;margin-top:10px;padding:0 6px;gap:8px;border-radius:8px;font-size:12.5px;font-weight:600;color:var(--rb-mute)}
.rb-win .rb-nav-sec.here{color:var(--rb-text)}
.rb-win .rb-nav-sec.here .ci,.rb-win .rb-nav a.rb-nav-home[aria-current=page] svg{background:none;border:0;box-shadow:none;color:var(--rb-acc-text)}
.rb-win .rb-nav-group{margin-left:20px;padding-left:8px;border-left:1px solid var(--rb-line2)}
.rb-win .rb-nav a{height:34px;min-height:34px;padding:0 10px;gap:10px;border-radius:8px;font-size:13.5px;font-weight:500;color:var(--rb-sub);box-shadow:none}
.rb-win .rb-nav a.rb-nav-home{height:40px;min-height:40px;padding:0 6px;gap:8px;color:var(--rb-text)}
.rb-win .rb-nav-group a svg{width:17px;height:17px;color:var(--rb-mute)}
@media (hover:hover){.rb-win .rb-nav a:hover,.rb-win .rb-nav-sec:hover{background:var(--rb-hover);color:var(--rb-text)}}
.rb-win .rb-nav a[aria-current=page]{background:var(--rb-surf2);color:var(--rb-text);font-weight:600;box-shadow:none}
.rb-win .rb-nav-group a[aria-current=page]{box-shadow:inset 2px 0 0 var(--rb-acc-text)}
.rb-win .rb-nav a[aria-current=page] svg{color:var(--rb-acc-text)}
.rb-win .rb-nav-mini{background:none}
.rb-win .rb-nav-more,.rb-win .rb-top-more{background:transparent;border:1px solid var(--rb-line2);border-radius:8px;color:var(--rb-sub)}
.rb-win .rb-nav-menu{border-radius:12px;border:1px solid var(--rb-line);background:var(--rb-surf);box-shadow:var(--rb-shadow-sm)}
.rb-win .rb-nav-menu>button{border-radius:8px}
@media (min-width:761px){
  .rb-win:not(.rb-nav-pinned) .rb-nav{padding:10px 10px}
  .rb-win:not(.rb-nav-pinned) .rb-nav:hover,.rb-win:not(.rb-nav-pinned) .rb-nav.rb-nav-kbd{background:var(--rb-win);box-shadow:var(--rb-shadow-sm)}
}

/* 위쪽 메뉴 */
.rb-win .rb-topnav{background:var(--rb-win);border-bottom:1px solid var(--rb-line2);padding:8px 14px}
.rb-win .rb-topsecs{background:var(--rb-surf2);border:1px solid var(--rb-line2);box-shadow:none;padding:3px;gap:2px}
.rb-win .rb-topsecs a{height:32px;padding:0 12px 0 6px;gap:6px;font-weight:500;color:var(--rb-sub);border:0}
.rb-win .rb-topsec .ci,.rb-win .rb-topsecs a[data-tab=home] svg{width:22px;height:22px;padding:3px;background:none;border:0;box-shadow:none;color:inherit}
.rb-win .rb-topnav .rb-topsec .ci svg,.rb-win .rb-topsecs a[data-tab=home][aria-current=page] svg{color:inherit}
.rb-win .rb-topsecs a[aria-current=page]{background:var(--rb-surf);color:var(--rb-text);font-weight:600;box-shadow:var(--rb-shadow-card)}
.rb-win .rb-topsecs a[aria-current=page] .ci,.rb-win .rb-topsecs a[data-tab=home][aria-current=page] svg{color:var(--rb-acc-text)}

/* 섹션 안 칩 줄(폰·위쪽 메뉴) */
.rb-win .rb-morenav .rb-chip{border-radius:999px}
.rb-win .rb-morenav .rb-chip[aria-pressed=true]{background:var(--rb-surf2);color:var(--rb-text);border-color:var(--rb-line3);box-shadow:none;font-weight:600}
.rb-win .rb-morenav .rb-chip[aria-pressed=true] svg{color:var(--rb-acc-text)}

/* 화면 머리(위치·설명·검색·도움말) */
.rb-win .rb-crumb button{border-radius:8px}
.rb-win .rb-crumb button.cur{font-weight:600}
.rb-win .rb-ph-tools .rb-icon-btn.boxed{width:36px;height:36px;border-radius:10px;border:1px solid var(--rb-line2);background:transparent}
.rb-win .rb-ph-tools .rb-search,.rb-win .rb-hfind .rb-search{background:var(--rb-surf);border:1px solid var(--rb-line2);box-shadow:none}

/* 폰: 아래 탭바 */
@media (max-width:760px){
  .rb-win{border-radius:0;border:0}
  .rb-win .rb-head{height:52px;padding:0 6px 0 12px}
  .rb-win .rb-tabbar{height:auto;min-height:60px;margin:0;padding:4px 6px calc(4px + env(safe-area-inset-bottom,0px));border:0;border-top:1px solid var(--rb-line2);border-radius:0;background:var(--rb-win);box-shadow:none}
  .rb-win .rb-tabbar a{gap:2px;margin:0 2px;border-radius:10px;font-size:11px;color:var(--rb-mute)}
  .rb-win .rb-tabbar a .ci{width:auto;min-width:48px;height:28px;padding:0 12px;border-radius:999px;background:none;border:0;box-shadow:none;color:inherit}
  .rb-win .rb-tabbar a .ci svg{filter:none}
  .rb-win .rb-tabbar a[aria-current=page]{color:var(--rb-text);font-weight:600}
  .rb-win .rb-tabbar a[aria-current=page] .ci{background:var(--rb-acc-soft);color:var(--rb-acc-text);box-shadow:none}
  .rb-win .rb-tabbar a[aria-current=page]::before{display:none}
}
`;
