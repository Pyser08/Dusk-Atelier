// 리스 설정 화면의 틀: 색만 바꾸는 게 아니라 배치와 생김새가 서로 다르다. look.settings로 고른다.
//   list  = 기본(옆 목록)                         album = 단추 앨범 + 편지지
//   book  = 펼친 수첩(왼쪽 목차, 오른쪽 책장)      chat  = 대화 목록 + 말풍선
// 리스 요소를 숨기지 않는다. 폰(699px까지)은 목록과 내용이 한 화면씩 나오고, 그보다 넓으면 나란히 놓인다(리스의 기준과 같다).
export const SETTINGS = ["list", "album", "book", "chat"];
const uri = (body, box = 24) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${box} ${box}'>${body}</svg>`)}")`;
const A = ".rs-setting-cont", B = ".rs-setting-cont-2", N = ".rs-setting-cont-3", P = ".rs-setting-cont-4", BT = `${N}>button.flex`, ON = `${BT}.text-textcolor`, X = `${B}>button.absolute`, H = `${P}>h2:first-of-type`, WIDE = "@media(min-width:700px)", TINY = "@media(max-width:699px)";
const SEG = `:is(.risu-seg,${P} .flex.w-full.rounded-md.border:has(>button.flex-1))`, ROW = `${P} .flex.items-center:has(>.risu-check:first-child)`, PICK = `${P} button.drop-shadow-lg`, PIC = ">:first-child:not(span)";
// 설정마다 한 줄 설명: 이름만 보고 모르는 사람을 위해. 리스가 붙인 그림 이름으로 짝을 찾으므로 순서가 바뀌어도 맞는다
const ABOUT = { bot: "AI 모델과 프롬프트", contact: "이야기 속의 나", sailboat: "기억, 음성, 그림 AI", monitor: "화면 색과 글자 크기", languages: "쓰는 말과 번역", accessibility: "더 편하게 쓰기", package: "기능 묶음 넣고 빼기", code: "기능을 더하는 플러그인", user: "로그인과 백업", keyboard: "키보드로 빠르게", activity: "잘 아는 사람을 위한 설정", box: "도와준 사람들", sparkle: "한곳에서 쉽게" };

/** kind: 틀, c: 색 한 벌, mark: 작은 무늬 그림의 CSS 값(없으면 틀마다 정한 모양), back: 배경 그림의 CSS 값 */
export function settingsCss(kind, { c, mark = "", back = "", dim = 0.5 } = {}) {
  if (kind === "album") return album(c, mark, back, dim);
  if (kind === "book") return book(c, mark, back, dim);
  if (kind === "chat") return chat(c, mark);
  return "";
}
const sky = (c, back, dim) => `${A},${A}.setting-bg{background:${back ? `linear-gradient(color-mix(in srgb,${c.bg} ${Math.round(dim * 100)}%,transparent),color-mix(in srgb,${c.bg} ${Math.round(Math.min(0.96, dim + 0.25) * 100)}%,transparent)),${back} 100% 0/cover no-repeat,` : ""}${c.bg}!important}`;
// 흰 칸 안의 입력칸과 버튼은 한 단계 다른 색이어야 어디가 칸인지 보인다
const INNER = (col) => `${P} :is(.rounded-md,.rounded-lg,.contain,.risu-panel,.risu-accordion):not(.risu-field):not(.risu-seg):not(.risu-btn):not(button){--dn-f:${col};--dn-r:${col}}${P}>.rounded-md.bg-darkbg{background:var(--dn-c)!important;padding:16px!important}`;
const CALM = (sel) => `@media(prefers-reduced-motion:reduce){${sel}{animation:none!important;transition:none!important}}`;

/* ══ 앨범: 동그란(또는 꽃 모양) 단추를 세 칸씩, 내용은 떠 있는 편지지에 ══ */
function album(c, mark, back, dim) {
  const m = mark || uri("<circle cx='12' cy='12' r='12'/>"), tile = `-webkit-mask:${m} center/contain no-repeat;mask:${m} center/contain no-repeat`;
  return `
/* ── 설정: 앨범 ── */
${sky(c, back, dim)}
${N},${N}.bg-darkbg{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));align-content:start;gap:8px 4px!important;background:none!important;overflow-x:hidden}
${BT}{position:relative;flex-direction:column;justify-content:flex-start;gap:8px!important;min-height:104px;padding:8px 4px!important;border-radius:20px;background:none!important;color:var(--risu-theme-textcolor)!important;font-size:13px!important;line-height:1.35;text-align:center!important}
${BT}::before{content:"";order:-1;flex:none;width:64px;height:64px;background:color-mix(in srgb,${c.accent} 17%,${c.raise});${tile};transition:transform .5s var(--dn-pop),background-color .2s}
${BT}${PIC}{position:relative;flex:none;width:24px!important;height:24px!important;margin:-52px 0 20px;color:var(--dn-ac);transition:color .2s,transform .4s var(--dn-pop)}
${BT}>span{text-wrap:balance;word-break:keep-all}${BT}::after{content:none!important}
${ON}{font-weight:700!important}${ON}::before{background:var(--dn-ac);transform:rotate(36deg) scale(1.12)}${ON}${PIC}{color:var(--dn-on)}
${BT}:active{transform:none!important}${BT}:active::before{transform:rotate(-14deg) scale(.88)}@media(hover:hover){${BT}:hover{background:none!important}${BT}:not(.text-textcolor):hover::before{transform:rotate(14deg) scale(1.06)}}
${P},${P}.bg-bgcolor{--dn-c:${c.raise};--dn-r:${c.raise};background:${c.panel}!important}
${INNER(c.panel)}${H}:has(button)::after{content:none!important}
${H}{margin:0 48px 28px!important;text-align:center;font-size:28px!important}${H}::after{content:"";display:block;width:100%;max-width:220px;height:18px;margin:12px auto 0;background:linear-gradient(var(--dn-ac),var(--dn-ac)) 0 50%/calc(50% - 20px) 1px no-repeat,linear-gradient(var(--dn-ac),var(--dn-ac)) 100% 50%/calc(50% - 20px) 1px no-repeat,var(--dk-mark-ink) 50% 50%/18px no-repeat;opacity:.75}
:root{--dk-mark-ink:${mark || uri(`<circle cx='12' cy='12' r='5' fill='${c.accent}'/>`)}}
${SEG}{border-radius:99px!important}${SEG}>button{border-radius:99px!important}${SEG}>button:is(.bg-darkbutton,.bg-selected){background:color-mix(in srgb,var(--dn-ac) 16%,${c.raise})!important;color:var(--risu-theme-textcolor)!important}
${WIDE}{${B}{max-width:1240px!important;gap:16px;padding:32px 24px}${N}{width:296px;padding:8px 0 24px!important}
${P}{padding:40px clamp(24px,5vw,64px) 48px!important;border-radius:36px;box-shadow:0 1px 0 ${c.raise} inset,0 32px 64px -32px color-mix(in srgb,var(--dn-ac) 46%,transparent);animation:dk-letter .5s cubic-bezier(.2,1.2,.36,1) backwards}${X}{top:52px!important;right:44px!important;background:${c.raise}}}
@media(min-width:700px) and (max-width:1023px){${N},${N}.bg-darkbg{width:212px;grid-template-columns:repeat(2,minmax(0,1fr))}${B}{padding:20px 16px}${X}{top:36px!important;right:32px!important}${P}{padding:32px 24px 40px!important}}
@keyframes dk-letter{from{opacity:0;transform:translateY(28px) scale(.98)}}
@media(max-width:1023px){${A},${A}.setting-bg{background:${back ? `linear-gradient(color-mix(in srgb,${c.bg} ${Math.round(Math.min(0.9, dim + 0.34) * 100)}%,transparent),${c.bg} 62%),${back} 100% 0/cover no-repeat,` : ""}${c.bg}!important}}
${TINY}{${N},${N}.bg-darkbg{padding:16px 16px calc(40px + env(safe-area-inset-bottom))!important;gap:12px 4px!important}${N}::before{content:"설정";grid-column:1/-1;margin:4px 0 12px;font-size:28px;font-weight:750;line-height:44px;letter-spacing:-.03em;text-align:center}${BT}{font-size:14px!important;min-height:112px}${BT}::before{width:72px;height:72px}${BT}${PIC}{margin:-56px 0 24px;animation:none}
${BT}{animation:dk-bloom .46s cubic-bezier(.3,1.4,.5,1) backwards}${BT}:nth-child(n+4){animation-delay:.05s}${BT}:nth-child(n+7){animation-delay:.1s}${BT}:nth-child(n+10){animation-delay:.14s}
${P},${P}.bg-bgcolor{padding-top:16px!important}${H}{margin:0 44px 24px!important;font-size:22px!important;line-height:36px}}
@keyframes dk-bloom{from{opacity:0;transform:scale(.7)}}
${CALM(`${P},${BT},${BT}::before`)}`;
}

/* ══ 수첩: 왼쪽은 로마 숫자 목차, 오른쪽은 넘어가는 책장 ══ */
function book(c, mark, back, dim) {
  const ink = `color-mix(in srgb,${c.accent} 45%,transparent)`, faint = `color-mix(in srgb,${c.accent} 22%,transparent)`, corner = (w) => `linear-gradient(${c.accent},${c.accent}) ${w}`;
  const corners = [["0 0", "0 0"], ["100% 0", "100% 0"], ["0 100%", "0 100%"], ["100% 100%", "100% 100%"]].flatMap(([p]) => [corner(`${p}/28px 2px no-repeat`), corner(`${p}/2px 28px no-repeat`)]).join(",");
  return `
/* ── 설정: 수첩 ── */
${sky(c, back, dim * 0.7)}
${N}{counter-reset:dk-ch;gap:0!important;scrollbar-width:thin}
${N}::before{content:"목차";flex:none;display:block;margin:0 0 12px;padding:0 0 12px;border-bottom:4px double ${ink};font-size:26px;line-height:36px;letter-spacing:.02em;color:var(--dn-ac)}
${BT}{counter-increment:dk-ch;position:relative;min-height:46px;padding:0 12px 0 4px!important;gap:8px!important;border-radius:0!important;background:none!important;color:var(--risu-theme-textcolor)!important;font-size:16px!important}
${BT}::before{content:counter(dk-ch,upper-roman);flex:none;width:40px;font-size:15px;color:var(--dn-ac);text-align:right;padding-right:8px}
${BT}::after{content:"";order:2;flex:1;min-width:12px;width:auto;height:0;align-self:center;margin:6px 0 0;border-bottom:2px dotted ${ink};background:none;-webkit-mask:none;mask:none}
${BT}${PIC}{order:3;width:18px!important;height:18px!important;color:var(--dn-s)}${BT}>span{min-width:0;text-align:left;word-break:keep-all}
${BT}:active{transform:translateX(4px)!important}@media(hover:hover){${BT}:not(.text-textcolor):hover{background:linear-gradient(90deg,${faint},transparent)!important}${BT}:hover${PIC}{color:var(--dn-ac)}}
${P}{--dn-c:transparent;--dn-r:color-mix(in srgb,${c.text} 7%,transparent)}
${H}{padding:0 0 12px;border-bottom:4px double ${ink};font-size:30px!important;font-weight:600!important;letter-spacing:0!important}${H}:not(:has(button))::first-letter{color:var(--dn-ac);font-size:1.3em}
${P}>span.text-textcolor{color:var(--dn-ac)!important;font-size:15px}${P} .risu-btn,${P} .rounded-md.bg-darkbg{border-radius:0!important}${P}>.rounded-md.bg-darkbg{padding:16px 4px!important;background:none!important}
${P} :is(input,textarea,select).risu-field,${PICK}{border-radius:0!important;border:0!important;border-bottom:1px solid ${ink}!important;background-color:var(--dn-r)!important;box-shadow:none!important}
${ROW}{margin:0!important;padding:0 4px;border:0!important;border-bottom:1px dotted ${ink}!important;border-radius:0!important;background:none}${P}>.risu-btn{margin:0!important;padding:0 4px!important;border:0!important;border-bottom:1px dotted ${ink}!important;border-radius:0!important;background:none!important}
${SEG}{border-radius:0!important;padding:0!important;gap:4px;background:none!important;border:0!important;border-bottom:2px solid ${c.accent}!important}${SEG}>button{border-radius:4px 4px 0 0!important;border:1px solid ${ink}!important;border-bottom:0!important;background:none!important}${SEG}>button:is(.bg-darkbutton,.bg-selected){background:var(--dn-ac)!important;color:var(--dn-on)!important}
${ON}{background:var(--dn-ac)!important;color:var(--dn-on)!important;font-weight:600}${ON}:is(:hover,:active){background:var(--dn-ac)!important}${ON}::before,${ON}${PIC}{color:inherit!important}${ON}::after{border-color:color-mix(in srgb,${c.on} 40%,transparent)}
${WIDE}{${A}{align-items:center;padding:28px 24px}${B}{max-width:1180px!important;height:min(100%,880px)!important;background:${c.panel};box-shadow:0 0 0 1px ${ink},5px 5px 0 -1px ${c.raise},5px 5px 0 0 ${faint},10px 10px 0 -1px ${c.panel},10px 10px 0 0 ${faint},0 40px 80px -24px rgba(0,0,0,.6);perspective:1800px}
${B}::before{content:"";position:absolute;inset:12px;z-index:3;pointer-events:none;background:${corners}}
${N},${N}.bg-darkbg{width:min(36%,372px);padding:40px 28px 32px 36px!important;background:linear-gradient(90deg,transparent 78%,rgba(0,0,0,.26))!important}
${ON}{margin-right:-28px;padding-right:32px!important;clip-path:polygon(0 0,100% 0,calc(100% - 14px) 50%,100% 100%,0 100%)}
${P},${P}.bg-bgcolor{padding:40px 48px 56px 52px!important;background:linear-gradient(90deg,rgba(0,0,0,.3),transparent 44px),${mark ? `linear-gradient(color-mix(in srgb,${c.panel} 88%,transparent),color-mix(in srgb,${c.panel} 88%,transparent)),${mark} calc(100% - 40px) calc(100% - 40px)/220px no-repeat,` : ""}${c.panel}!important;transform-origin:0 50%;animation:dk-page .56s cubic-bezier(.2,.8,.25,1) backwards}${X}{top:32px!important;right:36px!important;border-radius:50%;background:${c.raise}}}
@media(min-width:700px) and (max-width:1023px){${A}{padding:16px 16px 24px}${N},${N}.bg-darkbg{width:268px;padding:32px 16px 24px 20px!important}${ON}{margin-right:-16px;padding-right:20px!important}${BT}::before{width:32px}${P},${P}.bg-bgcolor{padding:32px 28px 40px 32px!important}}
@keyframes dk-page{from{opacity:.2;transform:rotateY(-46deg)}}
${TINY}{${N},${N}.bg-darkbg,${P},${P}.bg-bgcolor{background:radial-gradient(circle,${c.bg} 4px,transparent 4.6px) 6px 8px/14px 36px repeat-y,linear-gradient(90deg,${faint},${faint}) 27px 0/1px 100% no-repeat,${c.panel}!important}
${N},${N}.bg-darkbg{padding:12px 16px calc(40px + env(safe-area-inset-bottom)) 36px!important}${N}::before{line-height:44px}${BT}{min-height:52px;font-size:17px!important}${BT}::before{width:36px}
${P},${P}.bg-bgcolor{padding-left:44px!important;transform-origin:0 50%;animation:dk-leaf .44s cubic-bezier(.2,.8,.25,1) backwards}${H}{margin:0 0 20px!important;padding-left:12px;font-size:24px!important;line-height:36px}${X}{left:12px!important;top:12px!important}}
@keyframes dk-leaf{from{opacity:.2;transform:perspective(1200px) rotateY(-38deg)}}
${P} :is(.rounded-md,span){overflow-wrap:anywhere;max-width:100%}
${CALM(`${P},${BT}`)}`;
}

/* ══ 메신저: 설정 하나가 대화방 하나 ══ */
function chat(c, mark) {
  const face = mark || uri(`<g fill='none' stroke='${c.on}' stroke-width='2' stroke-linecap='round'><path d='M5 8h7M17 8h2M5 16h2M12 16h7'/><circle cx='14.5' cy='8' r='2.5'/><circle cx='9.5' cy='16' r='2.5'/></g>`), hue = (n) => `oklch(from ${c.accent} .56 .125 calc(h + ${n}))`;
  return `
/* ── 설정: 메신저 ── */
${A},${A}.setting-bg{background:linear-gradient(90deg,${c.panel} 50%,${c.bg} 50%)!important}
${N}{gap:0!important}${N}::before{content:"설정";flex:none;padding:4px 12px 12px;font-size:26px;font-weight:750;line-height:44px;letter-spacing:-.03em}
${BT}{display:grid!important;grid-template-columns:48px minmax(0,1fr);align-content:center;column-gap:12px!important;row-gap:0!important;min-height:68px!important;padding:8px 12px!important;border-radius:18px;color:var(--risu-theme-textcolor)!important;font-size:16px!important;font-weight:600}
${BT}${PIC}{grid-row:1/3;width:48px!important;height:48px!important;padding:12px;border-radius:50%;background:oklch(from ${c.accent} .56 .15 h);color:#fff;transition:transform .34s var(--dn-pop)}
${[52, 104, 156, 208, 260, 312].map((n, i) => `${BT}:nth-of-type(6n+${i + 2})${PIC}{background:${hue(n)}}`).join("")}
${BT}>span{align-self:end;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:24px}${BT}>span:only-of-type:last-child{grid-column:2}
${BT}::after{content:none;grid-column:2;width:auto!important;height:auto!important;margin:0!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:none!important;-webkit-mask:none!important;mask:none!important;color:var(--dn-s);font-size:14px;font-weight:400;line-height:20px}
${Object.entries(ABOUT).map(([k, v]) => `${BT}:has(>.lucide-${k})::after{content:"${v}"}`).join("")}${BT}:not(:has(>:is(${Object.keys(ABOUT).map((k) => `.lucide-${k}`).join(",")})))>span{grid-row:1/3;align-self:center}
${ON}{background:color-mix(in srgb,var(--dn-ac) 16%,transparent)!important}${BT}:active{background:color-mix(in srgb,var(--dn-ac) 22%,transparent)!important}${BT}:active${PIC}{transform:scale(.88)}
${P},${P}.bg-bgcolor{--dn-c:${c.raise};--dn-r:${c.raise};background:${c.bg}!important;padding-top:0!important;align-items:flex-start}${P}>*{width:100%;max-width:640px}${P}>span.text-textcolor{width:auto}${P}>.mr-2,${P}>.ml-2,${PICK}{margin-left:0!important;margin-right:0!important}
${H}{position:sticky;top:0;z-index:6;flex:none;display:flex;align-items:center;gap:12px;width:auto!important;max-width:none!important;align-self:stretch;min-height:68px;padding:8px 24px!important;background:${c.panel};border-bottom:1px solid var(--risu-theme-borderc);font-size:18px!important;font-weight:700!important;letter-spacing:-.01em!important;line-height:24px!important}
${H}:not(:has(button))::before{content:"";flex:none;width:44px;height:44px;border-radius:50%;background:${face} center/${mark ? "cover" : "24px"} no-repeat,var(--dn-ac)}
${INNER(c.bg)}${P}>span.text-textcolor{margin:16px 0 4px 12px!important;font-size:13px}
${P} :is(input,textarea,select).risu-field,${PICK},${ROW},${P} .risu-panel,${P}>:is(.rounded-md,.contain,.risu-accordion):not(.risu-seg):not(:has(>button.flex-1)){border-radius:6px 20px 20px 20px!important;box-shadow:0 1px 2px rgba(20,40,70,.1)!important}
${ROW}{margin:6px 0 0!important;border:0!important}
${P}>.risu-btn{align-self:flex-end;width:fit-content!important;max-width:min(85%,544px);margin:6px max(0px,calc(100% - 640px)) 0 0!important;min-height:44px;padding:10px 18px!important;border:0!important;border-radius:20px 6px 20px 20px!important;background:color-mix(in srgb,var(--dn-ac) 18%,${c.raise})!important;font-weight:600}${P}>.risu-btn::after{content:none!important}${P}>.risu-btn.risu-btn.risu-btn{border-radius:20px 6px 20px 20px!important;border:0!important;margin-top:6px!important}${ROW}.flex.flex.flex.flex.flex{margin-top:6px!important;border:0!important;border-radius:6px 20px 20px 20px!important}
${SEG}{gap:8px;padding:0!important;background:none!important;border:0!important;flex-wrap:nowrap;overflow-x:auto}${SEG}>button{flex:none!important;padding:0 18px!important;border:1px solid var(--risu-theme-borderc)!important;border-radius:99px!important;background:${c.raise}!important}${SEG}>button:is(.bg-darkbutton,.bg-selected){border-color:transparent!important;background:var(--dn-ac)!important;color:var(--dn-on)!important}
${P}>:not(h2){animation:dk-say .38s cubic-bezier(.3,1.3,.5,1) backwards;transform-origin:0 0}${P}>.risu-btn{transform-origin:100% 0}${[3, 4, 5, 6, 7, 8].map((n) => `${P}>:nth-child(${n}){animation-delay:${(n - 2) * 35}ms}`).join("")}${P}>:nth-child(n+9){animation-delay:.24s}
@keyframes dk-say{from{opacity:0;transform:translateY(12px) scale(.94)}}
${WIDE}{${B}{max-width:none!important}${N},${N}.bg-darkbg{width:328px;padding:16px 12px 24px!important;border-right:1px solid var(--risu-theme-borderc);background:${c.panel}!important}${P}{padding-left:32px!important;padding-right:32px!important;animation:none!important}${H}{margin:0 -32px 16px!important}${X}{top:12px!important;right:16px!important}}
@media(min-width:700px) and (max-width:1023px){${N},${N}.bg-darkbg{width:260px;padding:12px 8px!important}${P}{padding-left:20px!important;padding-right:20px!important}${H}{margin:0 -20px 16px!important}}
${TINY}{${N},${N}.bg-darkbg{padding:12px 8px calc(40px + env(safe-area-inset-bottom))!important;background:${c.panel}!important}${BT}{min-height:76px!important;font-size:17px!important}${H}{margin:0 -16px 12px!important;padding:8px 16px 8px 52px!important;min-height:64px}${X}{top:10px!important;z-index:21}}
${P} :is(.rounded-md,span){overflow-wrap:anywhere}
${CALM(`${P}>*,${BT}${PIC}`)}`;
}
