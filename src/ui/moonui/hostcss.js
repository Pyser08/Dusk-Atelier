// 새 화면을 앱 창에 깔 때 필요한 것: 옛 머리·메뉴는 숨기고, 담아 온 옛 화면은 종이 안을 채운다
export const MOONHOST_CSS = `
.rb-win>.dkmw{position:absolute;inset:0;z-index:1;border-radius:inherit;overflow:hidden;font-size:16px;line-height:1.5;letter-spacing:0}
.rb-win.rb-mui>:is(.rb-head,.rb-topnav,.rb-tabbar,.rb-crail-bar,.rb-mbar){display:none!important}
.rb-win.rb-mui{padding:0!important}
.dkmw .rb-body{flex:1;min-width:0;min-height:0;height:100%;margin:0!important;padding:0!important;background:none!important}
.dkmw .rb-body>:is(.rb-crail,.rb-mside,.rb-navwrap,.rb-nav){display:none!important}
.dkmw .rb-col>.rb-pagehead,.dkmw .rb-col>.rb-more{display:none!important}
.dkmw .rb-col{background:none!important;padding:0!important}
`;
