// 리스 새 단장(견본, 12-24): 새 리스(2026.12.240)의 화면을 통째로 다시 꾸미는 CSS + 말 상자 HTML을 만든다.
// 결과는 리스 설정(customCSS·guiHTML)에 저장한다 → 리스가 켜질 때 화면을 그리기 전에 스스로 불러와서, 플러그인을 기다리지 않는다.
// 지킬 것: 리스 버튼을 새로 만들거나 옮기지 않고(자리만 CSS로), 설정·Dusk로 가는 메뉴는 숨기지 않는다. 바깥 글꼴·그림은 받지 않는다(켜지는 시간).
import { screensCss } from "./risuskin-screens.js";
export const SKIN_MARK = "/*dusk-risu-skin:1*/";
export const PALETTES = {
  night: { name: "밤", bg: "#10131a", panel: "#151922", raise: "#1d222d", high: "#2a303d", text: "#eef0f4", sub: "#a2aab8", line: "rgba(255,255,255,.09)", accent: "#f3dca8", on: "#2a2110", me: "#26416f", meText: "#f3f6fc", say: "#f3dca8", act: "#9db2cf" },
  day: { name: "낮", bg: "#fbfaf7", panel: "#f2f0ea", raise: "#ffffff", high: "#e6e3da", text: "#22252c", sub: "#646a76", line: "rgba(30,34,44,.12)", accent: "#2f5fb3", on: "#ffffff", me: "#dce7fa", meText: "#1b2c4d", say: "#8a4b12", act: "#56698a" }
};
// 버튼 자리. "L"·"R" = 쓰는 칸(또는 답 아래 줄)의 왼쪽·오른쪽, { ax:"l|r", ay:"t|b", x, y } = 화면 모서리에서 떨어진 만큼(창 크기가 바뀌어도 그 모서리를 따라간다)
export const POS_KEYS = ["side", "menu", "send", "roll"];
export const POS_PRESETS = {
  basic: { name: "기본", s: { side: "L", menu: "L", send: "R", roll: "L" }, l: { side: { ax: "l", ay: "t", x: 12, y: 12 }, menu: "L", send: "R", roll: "L" } },
  left: { name: "왼손", s: { side: "R", menu: "L", send: "L", roll: "L" }, l: { side: { ax: "l", ay: "t", x: 12, y: 12 }, menu: "L", send: "L", roll: "L" } },
  right: { name: "오른손", s: { side: "R", menu: "R", send: "R", roll: "R" }, l: { side: { ax: "l", ay: "t", x: 12, y: 12 }, menu: "R", send: "R", roll: "R" } }
};
const num = (v, d) => Math.min(4000, Math.max(0, Math.round(Number(v)))) || d;
/** 모서리에서 멀리 떨어진 자리: 창이 작아져도 화면 밖으로 나가지 않게 붙든다 */
const far = (n, big) => (n > big ? `min(${n}px,100% - 60px)` : `${n}px`), EDGE = { l: "left", r: "right", t: "top", b: "bottom" };
/** 떠 있는 자리 하나를 CSS로(!important 없이) */
export const freeAt = (v) => `${EDGE[v.ax]}:calc(${far(v.x, 600)});${EDGE[v.ax === "l" ? "r" : "l"]}:auto;${EDGE[v.ay]}:calc(${far(v.y, 400)} + env(safe-area-inset-${EDGE[v.ay]}));${EDGE[v.ay === "t" ? "b" : "t"]}:auto`;
/** 저장된 자리를 믿지 않고 고친다: 모르는 값은 기본 자리로 */
export function normPos(pos) {
  const one = (k, v) => Object.fromEntries(POS_KEYS.map((n) => { const x = v?.[n]; if (x === "L" || x === "R") return [n, x]; if (x && typeof x === "object" && /^[lr]$/.test(x.ax) && /^[tb]$/.test(x.ay)) return [n, { ax: x.ax, ay: x.ay, x: num(x.x, 0), y: num(x.y, 0) }]; return [n, POS_PRESETS.basic[k][n]]; }));
  return { s: one("s", pos?.s), l: one("l", pos?.l) };
}
// 줄지어 있는 버튼들의 순서·숨기기. [이름표, 리스 아이콘 이름, 보일 이름, 'l'=숨길 수 없음 · 'c'=쓸 때만 나옴]
// plug = 플러그인이 더한 것들(Dusk도 여기) → 하나로 묶어 옮기고, 숨기지는 못하게 한다(Dusk로 돌아올 길이 사라지면 안 된다)
export const LISTS = {
  menu: [["auto", "dices", "자동 진행", "c"], ["tts", "mic-off", "읽기 멈춤", "c"], ["go", "step-forward", "응답 계속하기"], ["chats", "database", "채팅 목록", "c"], ["easy", "sparkle", "간편 패널", "c"], ["plug", "", "플러그인 메뉴", "l"], ["mem", "brain", "기억 창", "c"], ["trans", "globe", "자동 번역", "c"], ["shot", "camera", "스크린샷"], ["file", "image-plus", "파일 업로드"], ["sug", "reply", "자동 제안"], ["mod", "package", "모듈"], ["guide", "compass", "안내", "c"], ["roll", "refresh-ccw", "다시 뽑기", "c"]],
  msg: [["trans", "languages", "번역", "c"], ["edit", "pencil", "고치기"], ["copy", "copy", "복사", "c"], ["tts", "volume-2", "읽어 주기", "c"], ["del", "trash", "지우기"], ["more", "menu", "더 보기", "l"], ["mark", "bookmark", "책갈피", "c"], ["branch", "split", "여기서 갈라지기"], ["off", "power-off", "이 말 빼기"], ["cut", "scissors", "여기까지 빼기"]],
  row: [["more", "menu", "더 보기"], ["name", "pencil", "이름 고치기"], ["save", "download", "내보내기"], ["del", "trash", "지우기"]],
  foot: [["save", "download", "내보내기"], ["load", "hard-drive-upload", "가져오기"], ["edit", "pencil", "목록 고치기"], ["branch", "split", "갈라진 채팅"], ["mark", "bookmark-check", "책갈피"], ["dir", "folder-plus", "새 폴더"]],
  pop: [["set", "settings", "설정", "l"], ["home", "house", "홈"], ["play", "shell", "놀이터"], ["plug", "", "플러그인 메뉴", "l"], ["all", "layout-grid", "모두 보기"]]
};
/** 저장된 순서를 믿지 않고 고친다: 모르는 것·겹친 것은 빼고, 새로 생긴 것은 원래 이웃 뒤에 끼운다 */
export function normLists(v) {
  const out = { newChat: v?.newChat === "bottom" ? "bottom" : "top" };
  for (const [k, items] of Object.entries(LISTS)) {
    const all = items.map((x) => x[0]), arr = (a) => (Array.isArray(a) ? [...new Set(a)].filter((x) => all.includes(x)) : []), order = arr(v?.[k]?.order);
    all.forEach((id, i) => { if (!order.includes(id)) order.splice(i ? order.indexOf(all[i - 1]) + 1 : 0, 0, id); });
    out[k] = { order, hide: all.filter((id) => arr(v?.[k]?.hide).includes(id) && !items.find((x) => x[0] === id)[3]?.includes("l")) };
  }
  return out;
}
export const normLayout = (v) => ({ ...normPos(v), list: normLists(v?.list) });
export const SKIN_DEF = { palette: "night", size: 16, width: 720 };
export const SKIN_HTML = `<div class="dn dn-{{role}}"><div class="dn-h"><div class="dn-a"><risuicon></risuicon></div><div class="dn-n">{{#when::{{role}}::is::char}}{{char}}{{:else}}{{user}}{{/when}}</div></div><div class="dn-b"><risutextbox></risutextbox></div><div class="dn-t"><risubuttons></risubuttons></div><div class="dn-g"><risugeninfo></risugeninfo></div></div>`;
const ico = (d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' fill='none' stroke='#000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${d}</svg>`)}")`;
const I = { list: ico("<path d='M8 6h12M8 12h12M8 18h12'/><circle cx='4' cy='6' r='.6'/><circle cx='4' cy='12' r='.6'/><circle cx='4' cy='18' r='.6'/>"), chats: ico("<rect x='3' y='4' width='18' height='16' rx='3'/><path d='M9 4v16'/>"), up: ico("<path d='M12 19V5M6 11l6-6 6 6'/>"), plus: ico("<path d='M12 5v14M5 12h14'/>") };

export function buildSkin(opt = {}) {
  const o = { ...SKIN_DEF, ...opt }, c = o.palette?.bg ? o.palette : PALETTES[o.palette] ?? PALETTES.night, L = o.lang === "en" ? ["Settings", "Home", "Playground", "All"] : ["설정", "홈", "놀이터", "모두 보기"];
  const P = normLayout(o.pos), S = ".risu-main-stage", BAR = ".risu-chat-input-bar", SIDE = ".sidebar-layout-slot", RAIL = `${SIDE} .rs-sidebar`, SET = `${SIDE} .setting-area`, TAB = `${S}>button.absolute`, MENU = `${BAR}>button:last-of-type:not(.button-icon-send):not([aria-labelledby=cancel])`, SEND = `${BAR}>:is(.button-icon-send,[aria-labelledby=cancel])`, LAST = ".chat-message-container:first-of-type .dn-t";
  // 자리 하나를 CSS로. e = 화면 가장자리 간격, b = 바닥 간격, small = 폰·태블릿(옆 목록 버튼이 쓰는 칸 옆에 붙을 수 있다)
  const env = (a) => (a === "b" ? " + env(safe-area-inset-bottom)" : a === "t" ? " + env(safe-area-inset-top)" : ""), full = { l: "left", r: "right", t: "top", b: "bottom" };
  const free = (v, dx = 0) => `${full[v.ax]}:calc(${far(v.x + dx, 600)})!important;${full[v.ax === "l" ? "r" : "l"]}:auto!important;${full[v.ay]}:calc(${far(v.y, 400)}${env(v.ay)})!important;${full[v.ay === "t" ? "b" : "t"]}:auto!important;`;
  const FLOAT = "width:52px!important;height:52px!important;z-index:31!important;box-shadow:0 8px 24px -6px rgba(0,0,0,.55)!important;";
  function place(v, e, b, small) {
    const out = [], dock = small && typeof v.side === "string" ? v.side : "", pl = e + (dock === "L" ? 52 : 0), pr = e + (dock === "R" ? 52 : 0), n = { L: 0, R: 0 }, base = `calc(${b + 4}px + env(safe-area-inset-bottom))`;
    const slot = (sel, side) => { const i = n[side]++; out.push(`${sel}{${side === "L" ? `left:${pl + 4 + i * 44}px;right:auto` : `right:${pr + 4 + i * 44}px;left:auto`};bottom:${base}}`); };
    if (typeof v.send === "string") slot(SEND, v.send); else out.push(`${SEND}{position:fixed!important;${free(v.send)}${FLOAT}}`);
    if (typeof v.menu === "string") slot(MENU, v.menu); else out.push(`${MENU}{position:fixed!important;${free(v.menu)}${FLOAT}background:var(--dn-r)!important}`);
    if (o.host && o.host !== "risu") slot(`${BAR}>.composer-expand-btn`, typeof v.send === "string" ? v.send : "R");   // 포켓·바드에만 있는 '크게 쓰기' 버튼
    const tl = n.L ? n.L * 44 + 12 : 20, tr = n.R ? n.R * 44 + 12 : 20, ST = `${BAR}>div:not(.risu-chat-menu)`;
    out.push(`${BAR}{padding:0 ${pr}px calc(${b}px + env(safe-area-inset-bottom)) ${pl}px!important}${BAR}>textarea{padding:13px ${tr}px 13px ${tl}px!important}${ST}{left:${pl + 4 + n.L * 44}px;bottom:${base}}${BAR}:has(>div:not(.risu-chat-menu))>textarea{padding-left:${n.L * 44 + 56}px!important}`);
    out.push(typeof v.menu === "string" ? `.risu-chat-menu{${v.menu === "L" ? `left:${pl}px!important;right:auto` : `right:${pr}px!important;left:auto`}!important;bottom:calc(100% + 4px)!important;transform-origin:${v.menu === "L" ? "24px" : "calc(100% - 24px)"} 100%}` : `.risu-chat-menu{position:fixed!important;z-index:32;${free({ ...v.menu, y: v.menu.y + 60 })}transform-origin:${v.menu.ax === "l" ? "24px" : "calc(100% - 24px)"} ${v.menu.ay === "b" ? "100%" : "0"};max-height:calc(100dvh - ${v.menu.y + 84}px)!important}`);
    out.push(`${TAB}{z-index:30!important;${dock ? `${dock === "L" ? "left" : "right"}:${e}px!important;${dock === "L" ? "right" : "left"}:auto!important;top:auto!important;bottom:${base}!important;background:var(--dn-r)!important` : `${free(typeof v.side === "string" ? POS_PRESETS.basic.l.side : v.side)}${small || v.side.ay === "b" ? "background:var(--dn-r)!important" : ""}`}}`);
    if (typeof v.roll === "string") out.push(v.roll === "R" ? `.chat-message-container:first-of-type .dn-char .dn-t{justify-self:end!important;margin:12px -4px 0 0!important}` : "");
    else { const un = `${LAST} .button-icon-unreroll`, re = `${LAST} .button-icon-reroll`, rt = v.roll.ax === "r"; out.push(`${un},${re}{position:fixed!important;margin:0!important;${FLOAT}z-index:28!important}${re}{${free(v.roll, rt ? 0 : 54)}}${un}{${free(v.roll, rt ? 54 : 0)}}${LAST}{opacity:1!important}`); }
    return out.join("\n");
  }
  // 순서를 바꾼 묶음만 CSS를 더한다(안 바꿨으면 리스가 정한 차례 그대로)
  const FOOT = '.risu-sidebar-tabs+div[class*="max-h-"]>.border-t>.flex.items-center:first-child', MSG = ":is(.dn-t>div>div,#app .bg-darkbg.border.fixed.z-50.items-start)>button";
  const AT = { menu: ".risu-chat-menu>div", msg: MSG, row: ".risu-chat-row>div.grow>*", foot: `${FOOT}>button`, pop: ".risu-sidebar-popout>.ico" };
  const orders = Object.entries(LISTS).map(([k, items]) => {
    const { order, hide } = P.list[k], moved = order.some((id, i) => id !== items[i][0]), at = (id) => { const ic = items.find((x) => x[0] === id)[1]; return `${AT[k]}${ic ? `:has(>svg.lucide-${ic})` : ":not(:has(>svg.lucide-icon))"}`; };
    return (moved ? order.map((id, i) => `${at(id)}{order:${i + 1}}`).join("") + (k === "msg" ? `.dn-t .button-icon-unreroll{order:90}.dn-t .button-icon-reroll{order:91}` : k === "foot" ? `${FOOT}>button{margin-left:0!important}` : "") : "")
      + hide.map((id) => `${at(id)}${k === "msg" && id === "edit" ? ":not(.text-blue-400)" : ""}{display:none!important}`).join("");   // 고치는 중에는 끝내는 버튼이라 숨기지 않는다
  }).join("\n") + (P.list.newChat === "bottom" ? '.risu-sidebar-tabs+div[class*="max-h-"]>button:first-child{order:5;margin-top:8px}' : "");
  const css = `${SKIN_MARK}
:root{--risu-theme-bgcolor:${c.bg}!important;--risu-theme-darkbg:${c.panel}!important;--risu-theme-borderc:${c.line}!important;--risu-theme-darkborderc:${c.line}!important;--risu-theme-selected:${c.high}!important;--risu-theme-darkbutton:${c.raise}!important;--risu-theme-textcolor:${c.text}!important;--risu-theme-textcolor2:${c.sub}!important;
--FontColorStandard:${c.text}!important;--FontColorQuote1:${c.say}!important;--FontColorQuote2:${c.say}!important;--FontColorItalic:${c.act}!important;--FontColorBold:${c.text}!important;--FontColorItalicBold:${c.act}!important;
--radius-sm:8px;--radius-md:12px;--radius-lg:16px;--dn-ac:${c.accent};--dn-on:${c.on};--dn-r:${c.raise};--dn-hi:${c.high};--dn-c:${c.panel};--dn-f:${c.raise};--dn-s:${c.sub};--dn-pop:cubic-bezier(.3,1.5,.5,1);--dn-out:cubic-bezier(.22,.9,.3,1);--risu-animation-speed:.32s!important}
#app{font-family:-apple-system,BlinkMacSystemFont,"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
#app :focus-visible:not(textarea):not(input){outline:2px solid var(--dn-ac);outline-offset:2px}

/* ── 말: 이름 줄 아래로 글이 화면 폭을 다 쓴다. 내 말은 오른쪽 말풍선 ── */
.default-chat-screen{scrollbar-width:thin;scrollbar-color:var(--dn-hi) transparent}
.default-chat-screen .risu-chat>div{margin:0 auto!important;padding:0 24px!important;max-width:${o.width + 48}px!important;display:block!important}
.dn{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px;padding:12px 0 16px}
.dn-h{display:flex;align-items:center;gap:12px;min-width:0;min-height:44px}
.dn-a>div{width:40px!important;height:40px!important;min-width:40px!important;border-radius:14px!important;box-shadow:none!important;background-color:var(--dn-hi)!important;background-size:cover!important;background-position:50% 18%!important}
.dn-n{font-size:15px;font-weight:650;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dn-b{grid-column:1/-1;min-width:0;padding-top:4px}
.dn .chattext{display:block;max-width:100%!important;font-size:${o.size}px!important;line-height:1.78!important;letter-spacing:-.004em;word-break:keep-all;overflow-wrap:anywhere}
.dn .chattext p{margin:0 0 .85em!important}.dn .chattext p:last-child{margin-bottom:0!important}
.dn .chattext em{font-style:normal}.dn .chattext strong{font-weight:700}
.dn .chattext img{border-radius:16px;max-width:100%;height:auto}.dn .chattext pre{background:var(--dn-r)!important;border-radius:16px;padding:16px;overflow-x:auto;white-space:pre}.dn .chattext table{display:block;overflow-x:auto;max-width:100%}.dn .chattext th,.dn .chattext td{white-space:nowrap;padding:8px 12px 8px 0!important}.dn .chattext hr{border-color:var(--risu-theme-borderc);margin:24px 0}
.dn .message-edit-area,.dn textarea{width:100%;border-radius:16px;background:var(--dn-r);padding:12px 16px;font-size:${o.size}px}
.dn-t{grid-column:2;grid-row:1;align-self:center;color:var(--dn-s)}.dn-t>div>div{gap:0!important;margin:0!important}
.dn-t button{min-width:36px;height:44px;justify-content:center;border-radius:12px;display:flex;align-items:center;transition:transform .28s var(--dn-pop),color .15s,background-color .15s}
.dn-t button:active{transform:scale(.86);transition-duration:.05s}.dn-t button svg{width:18px;height:18px}.chat-message-container:first-of-type .dn-t .dyna-icon{display:flex!important}
.dn-g{grid-column:1/-1}.dn-g:empty{display:none}
/* 마지막 답: 다 읽은 자리 바로 아래에 버튼 */
.chat-message-container:first-of-type .dn-char .dn-t{grid-column:1/-1;grid-row:3;justify-self:start;margin:12px 0 0 -9px}
.chat-message-container:first-of-type .dn-char .dn-t button{min-width:44px}
.dn-t .button-icon-unreroll,.dn-t .button-icon-reroll{background:var(--dn-r);color:var(--risu-theme-textcolor)}
.dn-t .button-icon-unreroll{border-radius:14px 4px 4px 14px;margin-left:8px;margin-right:2px}.dn-t .button-icon-reroll{border-radius:14px;margin-left:8px}.dn-t .button-icon-unreroll~.button-icon-reroll{border-radius:4px 14px 14px 4px;margin-left:0}
.dn-user{grid-template-columns:minmax(0,1fr);justify-items:end;padding:8px 0}
.dn-user .dn-h{display:none}.dn-user .dn-b{grid-column:1;max-width:min(84%,560px);padding:10px 16px;border-radius:20px 20px 6px 20px;background:${c.me}}
.dn-user .chattext,.dn-user .chattext p,.dn-user .chattext strong{color:${c.meText}!important}.dn-user .chattext em{color:${c.act}!important}.dn-user .dn-b:has(textarea){width:100%;max-width:100%;background:none;padding:0}
.dn-user .dn-t{grid-column:1;grid-row:3}
@media(hover:hover){.dn-t{opacity:0;transition:opacity .15s}.risu-chat:hover .dn-t,.dn-t:focus-within,.chat-message-container:first-of-type .dn-char .dn-t{opacity:1}.dn-t button:hover{background:var(--dn-hi);color:var(--risu-theme-textcolor)}.dn-user{margin-bottom:-32px}.dn-user .dn-t button{height:32px}}
@media(hover:none){.dn-t{opacity:.72}.dn-user{grid-template-columns:minmax(0,1fr) auto;column-gap:4px}.dn-user .dn-b{grid-column:2;grid-row:1;max-width:min(70vw,520px)}.dn-user .dn-b:has(textarea){grid-column:1/-1;max-width:100%}.dn-user .dn-t{grid-column:1;grid-row:1;align-self:end}.dn-user:has(textarea) .dn-t{grid-row:2;grid-column:1/-1}.dn-user .dn-t button{min-width:36px}}

/* ── 쓰는 칸: 늘 아래에 떠 있는 한 줄. [메뉴][글][보내기] ── */
${BAR}{position:sticky!important;bottom:0;z-index:29;margin:0 auto!important;max-width:${o.width + 48}px;align-items:flex-end!important;background:none!important;pointer-events:none;isolation:isolate}
${BAR}::before{content:"";position:absolute;inset:-28px 0 0;z-index:-2;background:linear-gradient(transparent,${c.bg} 44px)}
${BAR}>*{pointer-events:auto}
${BAR}>textarea{margin:0!important;min-height:52px;max-height:40dvh;overflow-y:auto!important;border:1px solid var(--risu-theme-borderc)!important;border-radius:26px!important;background:var(--dn-r)!important;font-size:16px!important;line-height:24px!important;box-shadow:0 10px 30px -12px rgba(0,0,0,.5);transition:border-color .15s;scrollbar-width:none}
${BAR}>textarea:focus{border-color:color-mix(in srgb,var(--dn-ac) 55%,transparent)!important}
${BAR}>button,${BAR}>div:not(.risu-chat-menu){position:absolute;z-index:1;width:44px!important;height:44px!important;margin:0!important;padding:0!important;border:0!important;border-radius:50%!important;background:none!important;color:var(--dn-s)!important;transition:transform .3s var(--dn-pop),background-color .15s!important}
${BAR}>button:active{transform:scale(.88);transition-duration:.05s!important}
${MENU} svg{display:none}${MENU}::after{content:"";width:22px;height:22px;background:currentColor;-webkit-mask:${I.plus} center/contain no-repeat;mask:${I.plus} center/contain no-repeat;transition:transform .35s var(--dn-pop)}
${BAR}:has(.risu-chat-menu)>button:last-of-type:not(.button-icon-send):not([aria-labelledby=cancel])::after{transform:rotate(45deg)}
${BAR}>.button-icon-send{background:var(--dn-ac)!important;color:var(--dn-on)!important}
${BAR}>.button-icon-send svg{display:none}${BAR}>.button-icon-send::after{content:"";width:22px;height:22px;background:currentColor;-webkit-mask:${I.up} center/contain no-repeat;mask:${I.up} center/contain no-repeat}
/* 답을 기다릴 때: 도는 고리 안의 네모를 누르면 멈춘다 */
${BAR}>button[aria-labelledby=cancel]{background:var(--dn-hi)!important;color:var(--risu-theme-textcolor)!important;display:grid!important;place-items:center}
${BAR}>button[aria-labelledby=cancel]>.loadmove{grid-area:1/1;width:40px!important;height:40px!important;margin:0!important;border-width:2px!important}
${BAR}>button[aria-labelledby=cancel]::before{content:"";grid-area:1/1;width:14px;height:14px;border-radius:4px;background:currentColor}
/* ＋ 메뉴: 누른 버튼에서 펼쳐진다 */
.risu-chat-menu{position:absolute!important;min-width:232px;max-width:calc(100vw - 32px);max-height:min(60dvh,520px)!important;overflow-y:auto;padding:8px!important;gap:0!important;border:1px solid var(--risu-theme-borderc);border-radius:22px!important;background:var(--dn-r)!important;box-shadow:0 20px 50px -12px rgba(0,0,0,.6);animation:dn-pop .3s var(--dn-pop)}
.risu-chat-menu>div{min-height:44px;padding:0 12px;border-radius:14px;font-size:15px;transition:background-color .12s,transform .25s var(--dn-pop)}.risu-chat-menu>div:active{background:var(--dn-hi);transform:scale(.98);transition-duration:.05s}.risu-chat-menu svg{width:20px;height:20px;color:var(--dn-s)}
@keyframes dn-pop{from{opacity:0;transform:scale(.86) translateY(8px)}}
@media(hover:hover){.rs-setting-cont-3>button.flex:hover,.risu-charconfig-tabs>button:hover{background:var(--dn-r)}#app .bg-darkbg.border.fixed.z-50.items-start>button:hover{background:var(--dn-hi)}.risu-chat-menu>div:hover{background:var(--dn-hi);color:var(--risu-theme-textcolor)!important}}

/* ── 옆 목록 ── */
${TAB}{border:0!important;border-radius:14px!important;width:44px!important;height:44px!important;background:var(--risu-theme-bgcolor)!important;color:var(--dn-s)!important;opacity:1!important;transition:transform .3s var(--dn-pop),background-color .15s!important}
${TAB}:active{transform:scale(.88);transition-duration:.05s!important}${TAB} svg{display:none}${TAB}::after{content:"";width:22px;height:22px;background:currentColor;-webkit-mask:${I.chats} center/contain no-repeat;mask:${I.chats} center/contain no-repeat}
${SIDE}{background:var(--risu-theme-darkbg)}
${RAIL}{background:var(--risu-theme-bgcolor)!important;box-shadow:none!important}
${RAIL}>.risu-sidebar-menu{width:48px!important;min-width:48px!important;height:44px!important;min-height:44px!important;border-radius:16px!important;background:var(--dn-r)!important;color:var(--risu-theme-textcolor)!important}
${RAIL}>.risu-sidebar-menu+div{border:0!important;margin:0!important}
.sidebar-avatar{width:48px!important;height:48px!important;min-width:48px!important;border-radius:16px!important;object-position:50% 12%;transition:transform .3s var(--dn-pop),border-radius .3s var(--dn-out),box-shadow .2s}
.avatar{border:0!important}.avatar:active .sidebar-avatar{transform:scale(.9);transition-duration:.05s}
${RAIL} [role=listitem]>.absolute.rounded-full{opacity:0}
${RAIL} [role=listitem]:has(>.bg-white) .sidebar-avatar{box-shadow:0 0 0 3px var(--risu-theme-bgcolor),0 0 0 5px var(--dn-ac)}
.risu-sidebar-popout{width:max-content!important;min-width:200px!important;left:12px!important;top:8px!important;align-items:stretch!important;padding:8px!important;border:1px solid var(--risu-theme-borderc)!important;border-radius:22px!important;background:var(--dn-r)!important;box-shadow:0 20px 50px -12px rgba(0,0,0,.6);z-index:60!important;transform-origin:24px 0;animation:dn-pop .3s var(--dn-pop)}
.risu-sidebar-popout>div{display:none}
.risu-sidebar-popout .ico{width:100%!important;height:44px!important;min-height:44px!important;justify-content:flex-start!important;gap:12px;padding:0 12px;border-radius:14px!important;background:none!important;box-shadow:none!important;color:var(--risu-theme-textcolor);font-size:15px}
.risu-sidebar-popout .ico svg{width:20px;height:20px;color:var(--dn-s)}.risu-sidebar-popout .ico:active{background:var(--dn-hi)!important}
.risu-sidebar-popout .ico:nth-of-type(1)::after{content:"${L[0]}"}.risu-sidebar-popout .ico:nth-of-type(2)::after{content:"${L[1]}"}.risu-sidebar-popout .ico:nth-of-type(3)::after{content:"${L[2]}"}.risu-sidebar-popout .ico:has(>div)::after{content:"플러그인"}.risu-sidebar-popout .ico:last-of-type::after{content:"${L[3]}"}.risu-sidebar-popout .ico[x-dk-name]::after{content:attr(x-dk-name)}
${RAIL}:has(.risu-sidebar-popout){z-index:40;overflow:visible}
@media(hover:hover){${TAB}:hover,.risu-sidebar-popout .ico:hover{background:var(--dn-hi)!important}.avatar:hover .sidebar-avatar{transform:scale(1.06)}}
.risu-sidebar-tabs{bottom:0!important;height:44px!important;min-height:44px!important;margin-bottom:12px;padding:4px;border:0!important;border-radius:16px!important;background:var(--dn-r)}
.risu-sidebar-tabs>button{border:0!important;border-radius:12px!important;font-size:14px;font-weight:600;transition:background-color .2s,color .2s}.risu-sidebar-tabs>button:not(.text-textcolor2){background:var(--dn-hi)}
${SET}{padding:12px 16px 12px!important}.risu-sidebar-tabs+div[class*="max-h-"]>button:first-child{bottom:0!important;min-height:44px;border:0!important;border-radius:16px!important;background:var(--dn-r)!important;font-size:15px;font-weight:600;flex:none}.risu-sidebar-tabs+div[class*="max-h-"]>button:first-child:active{transform:scale(.98)}.risu-sidebar-tabs+div[class*="max-h-"]{height:auto!important;max-height:none!important;flex:1 1 0;min-height:0}
.risu-sidebar-tabs+div[class*="max-h-"]>.border-t>.flex.items-center:first-child{margin:4px 0 0 -8px!important}.risu-sidebar-tabs+div[class*="max-h-"]>.border-t>.flex.items-center:first-child>button{width:44px;height:44px;margin-right:0!important;display:flex;align-items:center;justify-content:center;border-radius:14px}.risu-sidebar-tabs+div[class*="max-h-"]>.border-t>.flex.items-center:first-child>button:active{transform:scale(.88);background:var(--dn-hi)}
${SET}>button:first-child{display:none!important}
/* 색을 입힌 채팅 폴더: 색이 늘 짙어서 밝은 꾸미기의 글자가 묻힌다 */
${SET} [class*="bg-"][class*="-900"]:not(.min-h-10),${SET} [class*="bg-"][class*="-900"]:not(.min-h-10) *{color:#fff!important}
/* 채팅 목록: 이름이 먼저. 버튼은 고른 채팅에만 */
.risu-chat-row{min-height:48px;padding:0 4px 0 12px!important;gap:8px;border-radius:14px!important;transition:background-color .15s}
.risu-chat-row>span{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;font-size:15px}
.risu-chat-row>div.grow{flex:none!important}.risu-chat-row>div.grow>*{display:none;width:36px;height:44px;margin:0!important;align-items:center;justify-content:center}
.risu-chat-row.bg-selected{background:var(--dn-hi)!important}.risu-chat-row.bg-selected>span{font-weight:650}.risu-chat-row.bg-selected>div.grow>*{display:flex}
@media(hover:hover){.risu-chat-row:hover{background:color-mix(in srgb,var(--dn-hi) 55%,transparent)}.risu-chat-row:hover>div.grow>*{display:flex}}
.risu-charconfig-tabs{gap:0!important;margin:0 0 8px -8px!important;flex-wrap:wrap}.risu-charconfig-tabs>button{width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:14px;transition:transform .28s var(--dn-pop),background-color .15s}.risu-charconfig-tabs>button svg{width:22px;height:22px}.risu-charconfig-tabs>button:not(.text-textcolor2){background:var(--dn-hi)}.risu-charconfig-tabs>button:active{transform:scale(.88)}
/* 설정: 누를 줄은 넓게 */
.rs-setting-cont-3{gap:0!important;padding:24px 12px!important}.rs-setting-cont-3>button.flex{min-height:44px;padding:0 12px;border-radius:14px;gap:12px!important;font-size:15px;text-align:left;transition:transform .28s var(--dn-pop),background-color .15s}.rs-setting-cont-3>button.flex:not(.text-textcolor2){background:var(--dn-hi);font-weight:600}.rs-setting-cont-3>button.flex:active{transform:scale(.98);background:var(--dn-hi)}.rs-setting-cont-3>button.flex svg{width:20px;height:20px;flex:none}
/* 말의 ☰ 메뉴 */
#app .bg-darkbg.border.fixed.z-50.items-start{padding:8px!important;gap:0!important;align-items:stretch!important;min-width:200px;border-radius:22px!important;background:var(--dn-r)!important;box-shadow:0 20px 50px -12px rgba(0,0,0,.6);animation:dn-pop .28s var(--dn-pop)}
#app .bg-darkbg.border.fixed.z-50.items-start>button{min-height:44px;padding:0 12px;gap:8px;border-radius:14px;font-size:15px;color:var(--risu-theme-textcolor)}#app .bg-darkbg.border.fixed.z-50.items-start>button:active{background:var(--dn-hi)}
/* 창 전체에 같은 누름 느낌 */
@media(prefers-reduced-motion:no-preference){#app button{transition-property:transform,background-color,border-color,color,opacity}}

/* ── 폰·좁은 창 ── */
@media(max-width:1024px){
${SIDE}.dynamic-sidebar-slot{--sidebar-natural-size:380px!important;box-shadow:30px 0 60px -20px rgba(0,0,0,.6)}
${SET}{width:100%!important;min-width:0!important;padding-left:16px!important;padding-right:16px!important}
.risu-sidebar-overlay{z-index:40!important}
}
@media(max-width:640px){
.default-chat-screen .risu-chat>div{padding:0 16px!important}
.default-chat-screen .risu-chat:last-child{padding-top:16px}
.sidebar-motion-panel{flex-direction:column-reverse!important}
${RAIL}{width:100%!important;height:auto!important;flex:none;flex-direction:row!important;padding:12px 0 calc(12px + env(safe-area-inset-bottom)) 16px;border-top:1px solid var(--risu-theme-borderc);overflow:visible!important}
${RAIL}>.risu-sidebar-menu{margin:0!important;flex:none}
${RAIL}>.risu-sidebar-menu+div{position:static!important;width:0!important}
${RAIL}>.flex.grow{flex-direction:row!important;overflow-x:auto!important;overflow-y:hidden!important;padding:6px 12px 6px 4px;scrollbar-width:none;min-width:0}
${RAIL}>.flex.grow>*{flex:none}${RAIL} .h-4.min-h-4.w-14{width:8px!important;height:48px!important}${RAIL} [role=listitem].group{padding:0 2px}
${RAIL}>.flex.grow .p-1.flex-col{flex-direction:row!important;margin:0!important;padding:0 4px!important}
.risu-sidebar-popout{top:auto!important;bottom:calc(76px + env(safe-area-inset-bottom))!important;left:16px!important;transform-origin:24px 100%}
${SET}{flex:1 1 0;height:auto!important;min-height:0;padding:16px 16px 8px!important}
}
/* ── 버튼 자리 ── */
@media(min-width:1025px){${place(P.l, 24, 16)}}
@media(min-width:641px) and (max-width:1024px){${place(P.s, 24, 16, true)}}
@media(max-width:640px){${place(P.s, 12, 12, true)}}
/* ── 버튼 순서 ── */
${orders}
${screensCss({ day: o.palette?.bg ? o.palette.day : o.palette === "day" })}
@media(prefers-reduced-motion:reduce){#app *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`;
  return { css, html: SKIN_HTML, theme: "customHTML" };
}
export const isSkin = (css) => String(css ?? "").includes(SKIN_MARK);
