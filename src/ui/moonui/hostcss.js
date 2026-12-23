// 새 화면을 앱 창에 깔 때 필요한 것: 옛 머리·메뉴는 숨기고, 담아 온 옛 화면은 종이 안을 채운다
export const MOONHOST_CSS = `
.rb-win>.dkmw{position:absolute;inset:0;z-index:1;border-radius:inherit;overflow:hidden;font-size:16px;line-height:1.5;letter-spacing:0;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo',Pretendard,'Noto Sans KR','Malgun Gothic',sans-serif;-webkit-font-smoothing:antialiased}
.rb-win.rb-mui>:is(.rb-head,.rb-topnav,.rb-tabbar,.rb-crail-bar,.rb-mbar){display:none!important}
.rb-win.rb-mui{padding:0!important}
.dkmw .rb-body{flex:1;min-width:0;min-height:0;height:100%;margin:0!important;padding:0!important;background:none!important}
.dkmw .rb-body>:is(.rb-crail,.rb-mside,.rb-navwrap,.rb-nav){display:none!important}
.dkmw .rb-col>.rb-pagehead,.dkmw .rb-col>.rb-more{display:none!important}
.dkmw .rb-col{background:none!important;padding:0!important}
.dkmw .rb-main>*{margin-bottom:0!important}
.dkmw .rb-main>.rb-scroll{padding-bottom:132px!important}
#dkm:not([data-w=s]) .rb-main>.rb-scroll{padding-bottom:48px!important}
/* 상자 속 상자를 걷고, 줄은 실선으로만 나눈다 */
.dkmw .rb-body :is(.rb-card,.rb-scard,.rb-wh-sec,.rb-tool-sec).bordered,.dkmw .rb-body .rb-card{border:0!important;box-shadow:none!important;border-radius:24px}
.dkmw .rb-body .rb-card .rb-card,.dkmw .rb-body .rb-card .rb-toggle{border:0!important;background:none!important;box-shadow:none!important;padding-left:0;padding-right:0}
.dkmw .rb-body .rb-intro{margin-bottom:0}
`;
