// 같은 꾸미기 파일을 포켓리스·리스바드에도 입힌다. 두 리스에는 본가의 이름표(risu-btn 등)가 없어서, 다 만든 CSS의 고르개를 그 리스의 요소로 바꿔 준다.
// ─ 본가("risu")는 한 글자도 바꾸지 않는다.
// ─ 바꾼 고르개는 :where(…):not(._) 꼴이라 이름표 하나와 우선순위가 같다. 그래서 규칙끼리 이기고 지는 순서가 본가와 같다.
// ─ :has 안에 :has는 못 쓴다 → 표에 적는 고르개에는 :has를 쓰지 않는다(쓴 것은 다른 :has 안에 안 들어가는 자리뿐).
import { ACTS } from "./risuskin-place.js";
import { sideGap } from "./risuskin-make.js";
import { NAME_ATTR } from "./kitnames.js";
export const HOSTS = { risu: "리스 본가", pocket: "포켓리스", bard: "리스바드" };
const w = (s) => `:where(${s}):not(._)`, NEVER = "._none";

/** 지금 화면이 어느 리스인지. 셋 다 아니면(또는 옛 본가면) "" */
export async function hostOf(doc) {
  const has = async (s) => { try { return !!(await doc.querySelector(s)); } catch { return false; } };
  if (await has(".risu-main-stage,.risu-seg,.risu-field,.risu-btn")) return "risu";
  if (await has(".character-list-sidebar,.settings-workspace,[data-responsive-sidebar-host],[data-skin-part]")) return "bard";
  if (await has('.plugin-compat-items-stretch,main>.isolate.grow,main>.rs-sidebar,main>div>.rs-sidebar,.rs-setting-cont .setting-tabs,[data-slot="button"]')) return "pocket";
  return "";
}
/** 부품이 붙을 자리. 본가 말고는 이름표가 없어서 따로 찾는다 */
export const SPOT = {
  risu: { stage: ".risu-main-stage", home: ".risu-home", bar: ".risu-chat-input-bar" },
  pocket: { stage: "main>.isolate.grow", home: "main>.isolate.grow .items-center.overflow-y-auto.flex-col.h-full:not(.default-chat-screen)", bar: ".default-chat-screen .plugin-compat-items-stretch" },
  bard: { stage: "main main.relative.z-0", home: "main main.relative.z-0>.items-center.overflow-y-auto", bar: ".default-chat-screen .plugin-compat-items-stretch" },
};

const BAR = w(SPOT.pocket.bar), MENU = '[data-slot="dropdown-menu-content"]', WAIT = ":has(>.loadmove)";
const BTN = '[data-slot="button"]:not(.border-transparent.bg-transparent):not(.p-0):not(.h-7)', DLG = '[role="dialog"].bg-darkbg,[role="alertdialog"].bg-darkbg,[role="dialog"].bg-bgcolor,[data-skin-part="modal"]';
const FOOT = '[role$="dialog"]>.flex.flex-col-reverse.gap-2';
const FIELD = '.risu-field-border,[data-slot="input"],[role="combobox"],.n-scroll.border.rounded-md,[data-skin-part="input"]';
/* ── 그 리스에만 있는 버튼. 세 갈래로 나눠 파일이 정한 모양을 그대로 따르게 한다 ──
   TOOL: 그림만 있는 작은 버튼(control.tool·icons)  /  TEXT: 글자 버튼(control.button)  /  고르는 버튼은 NAME의 risu-seg(control.tabs) */
const JUMP = (host) => `${SPOT[host].stage}>.absolute.right-3.z-40,${SPOT[host].stage} .absolute.right-3.bottom-16.z-40`, kids = (l, k) => l.split(",").map((x) => x + k).join(",");
const RAW = ".setting-area .text-textcolor2.mt-2.flex>button,.setting-area .flex.items-end.justify-end>button", MINI = ".n-scroll~.shrink-0>button.p-1,.border>.shrink-0.justify-end>button.p-1";
const TOOL = {
  pocket: `[data-slot="button"].p-0,[data-slot="button"].h-7[title],${kids(JUMP("pocket"), ">button")},${RAW},${MINI},.rs-sidebar>button.border,[class*="bg-black/50"] .no-sort.p-1,[class*="bg-black/50"] button.p-1\\.5.text-textcolor2[aria-label],.dn-t .justify-end>button.shrink-0:not([class*="button-icon"])`,
  bard: `[data-slot="button"].p-0,${kids(JUMP("bard"), ">button")},${RAW},${MINI},.save-load-toolbar .toolbar-button,.save-load-toolbar .page-step,.chat-row-actions-overflow>button,.jump-popover__close,.jump-row__go,.icon-button,.mini-icon-btn,.bgm-icon-button,.bgm-play,.gallery-toolbar__title>button,.bgm-icon,.bgm-maximize,.toolbar-action,.lore-dock-button,.rail-actions>button,.folder-sidebar-toggle,.risu-modal-close,.dn-t .justify-end>button.shrink-0:not([class*="button-icon"])`,
};
const OLD = 'button[class*="focus:ring-selected"]:not(.dk-btn)', TEXT = { pocket: `${OLD},.partial-edit-save-btn,.partial-edit-cancel-btn`, bard: `${OLD},.partial-edit-save-btn,.partial-edit-cancel-btn,.bgm-text-button,.bgm-button,.bgm-folder-button,.gallery-exit,.text-button,.jump-quick-btn,.cm-bulk-btn,.wiki-tools-button,.setting-area button.w-full.min-h-11.justify-center,.rail-title>button,.option-heading>button,.cm-nav-add` };
const CHIP = ".bgm-chip,.jump-chip,.chip,.option-chip,.rs-chip,.pin-chip", TOGGLE = ".setting-area .flex.items-start.mt-2.gap-2:not(.min-h-10)";   // 글 칸이 달린 토글 줄(min-h-10)은 고르는 버튼이 아니다
// 파일이 그린 그림은 본가의 그림 이름에 붙는다. 리스바드는 같은 뜻의 그림을 다른 이름으로 쓴다
const DRAWN = { trash: "trash-bin-trash,trash-bin-trash-bold", copy: "copy", download: "import,feed-bold,file-download-bold", "hard-drive-upload": "export,undo-left-square-bold,file-send-bold", "folder-plus": "add-folder", x: "close-circle-bold", "image-plus": "gallery-wide" };
/* 쓰는 칸 안에 원래 있는 것(OWN)과, 웃는 얼굴 버튼(STICK), 그 밖에 끼어든 것(EXTRA: 다른 플러그인의 버튼·리스바드의 글 다듬기).
   끼어든 것은 너비를 알 수 없어서 글과 겹친다 → 글 칸 바로 위에 한 줄을 따로 내준다 */
const FACEB = ".w-9.h-9:not(:first-child):not([class*=order-])", OWN = `:where([data-slot="dropdown-menu-trigger"],.composer-expand-btn,.button-icon-send,:first-child.w-9,${FACEB},:has(>.loadmove))`, STICK = `:where(${FACEB})`;
const EXTRA = `:not(textarea,script,style,[hidden],[data-slot],.composer-expand-btn,.button-icon-send,:first-child.w-9,${FACEB},[style*="fixed"],[style*="display: none"],[style*="display:none"]):not(:has(>.loadmove))`;
// 말이 하나도 없는 채팅에서는 첫 말이 곧 마지막 말이다(첫 말 고르는 화살표가 늘 보여야 한다)
const LASTMSG = ":where(.chat-message-container:first-of-type,.default-chat-screen>.flex-col-reverse:not(:has(>*))+*):not(._):not(._)";
const both = {
  "risu-chat-input-bar": SPOT.pocket.bar, "risu-chat-menu": MENU, "risu-stage-chat": null, "risu-btn": null, "risu-btn-outlined": `[data-slot="button"].bg-transparent.border-darkborderc,${OLD}.bg-transparent`, "risu-field": FIELD,
  "risu-check": "label.flex.items-center.gap-2.cursor-pointer:not(.chat-row *)", "risu-check-box": '[data-slot="switch"],label.gap-2.cursor-pointer:not(.chat-row *)>span.w-5.h-5', "risu-seg-wrap": NEVER, "risu-card": ".risu-home-card,.grid>button.bg-darkbg", "risu-panel": NEVER, "risu-list": NEVER,
  "risu-sidebar-popout": ".hamburger-menu", "risu-sidebar-overlay": NEVER, "risu-icon-row": NEVER, "risu-icon-tile": NEVER, "risu-slider": NEVER, "risu-slider-track": NEVER, "risu-slider-toggle": NEVER, "risu-filter-chips": NEVER, "risu-search-bar": NEVER, "risu-token-count": NEVER, "risu-accordion": NEVER, "risu-accordion-head": NEVER, "risu-accordion-body": NEVER, "risu-accordion-plain-head": NEVER, "risu-accordion-plain-body": NEVER, "risu-home-section": NEVER, "risu-home-heading": NEVER, "risu-charconfig-title": NEVER,
};
const NAME = {
  pocket: { ...both, "risu-btn": `${BTN},${TEXT.pocket}`, "risu-main-stage": SPOT.pocket.stage, "risu-home": SPOT.pocket.home, "risu-btn-danger": '[data-slot="button"][class*="draculared"]', "risu-seg": `.setting-tabs,${TOGGLE}`, "risu-sidebar-tabs": ".setting-area>.h-8.min-h-8.border-l", "risu-charconfig-tabs": ".setting-area>.flex.mb-2.gap-2", "risu-chat-row": ".setting-area .risu-chat>button.flex", "sidebar-layout-slot": "main>div.z-30.fixed,main>.rs-sidebar,main>.setting-area", "sidebar-motion-panel": "main>div.z-30.fixed", "dynamic-sidebar-slot": null },
  bard: { ...both, "risu-btn": `${BTN},${TEXT.bard}`, "risu-main-stage": SPOT.bard.stage, "risu-home": SPOT.bard.home, "risu-btn-danger": '[data-slot="button"].text-danger', "risu-seg": `.settings-section-tabs,.mode-tabs,.cm-segment,[data-lorebook-primary-tabs],.setting-area .flex.w-full.gap-1.rounded-lg:not([data-character-config-navigation]),${TOGGLE}`, "risu-sidebar-tabs": "[data-character-config-navigation]", "risu-charconfig-tabs": NEVER, "risu-chat-row": ".setting-area .chat-row", "sidebar-layout-slot": "[data-responsive-sidebar-host]", "sidebar-motion-panel": "[data-responsive-sidebar-host]", "dynamic-sidebar-slot": null },
};
/** 이름만 바꿔서는 안 되는 것(구조가 다른 자리). 위에서부터 차례로 */
const TURN = {
  both: [
    [".risu-chat-input-bar>button:last-of-type:not(.button-icon-send):not([aria-labelledby=cancel])", '.risu-chat-input-bar>button[data-slot="dropdown-menu-trigger"]'],
    [".risu-chat-input-bar:has(.risu-chat-menu)>", ".risu-chat-input-bar:has(>button[data-state=open])>"], ["[aria-labelledby=cancel]", WAIT], [".risu-chat-input-bar>div:not(.risu-chat-menu)", `.risu-chat-input-bar>:is(div,button)${STICK}`], [":has(>div:not(.risu-chat-menu))", `:has(>${STICK})`], [".risu-chat-input-bar>button,", `.risu-chat-input-bar>button${OWN},`], [".chat-message-container:first-of-type", LASTMSG],
    [".sidebar-layout-slot .rs-sidebar", ".rs-sidebar:not(._)"], [".sidebar-layout-slot .setting-area", ".setting-area:not(._)"],
    ['.risu-check>input:checked+.risu-check-box', w('[data-slot="switch"][data-state="checked"],label:not(.chat-row *)>input:checked+span.w-5')],
    [">button:is(.bg-darkbutton,.bg-selected)", '>button:is(.bg-darkbutton,.bg-selected,.active,.ring-1,[aria-selected="true"],.cm-segment>[aria-pressed="true"])'],
    [".rs-setting-cont-4 .flex.w-full.rounded-md.border:has(>button.flex-1)", ":is(.rs-setting-cont-4,.setting-area) .flex.w-full.rounded-md.border:has(>button.flex-1)"],
  ],
  pocket: [
    ['.risu-sidebar-tabs+div[class*="max-h-"]', w(".setting-area>.h-8.min-h-8+.flex-col.w-full")], [".rs-sidebar:not(._)>.risu-sidebar-menu+div", ".rs-sidebar:not(._)>.border-b.w-full"], [".rs-sidebar:not(._)>.risu-sidebar-menu", w(".rs-sidebar>button.bg-textcolor2")], [".rs-sidebar:not(._)>.flex.grow", w(".rs-sidebar>.character-list")],
    [".rs-setting-cont-3>button.flex", ".rs-setting-cont-3>button.flex:not(.border)"], [".rs-setting-cont-4>", `${w(".rs-setting-cont-4,.rs-setting-cont-4>.max-w-2xl")}>`],
  ],
  bard: [
    ["[role=listitem]:has(>.bg-white)", '[role=listitem]:has(>[data-skin-state="active"])'], ['.risu-sidebar-tabs+div[class*="max-h-"]', NEVER], [".risu-sidebar-tabs>button:not(.text-textcolor2)", ".risu-sidebar-tabs>button.is-active"], [">div:has(>div>.default-chat-screen)", ">.default-chat-screen"],
    [".rs-sidebar:not(._)>.risu-sidebar-menu+div", ".rs-sidebar:not(._) [data-sidebar-options-divider]"], [".rs-sidebar:not(._)>.risu-sidebar-menu", w(".rs-sidebar [data-sidebar-options]")], [".rs-sidebar:not(._)>.flex.grow", w(".rs-sidebar>.character-list")],
    [".rs-setting-cont-3>button.flex.text-textcolor", `${w(".settings-shell>nav .navigation-items")}>button.active`], [".rs-setting-cont-3>button.flex:not(.text-textcolor2)", `${w(".settings-shell>nav .navigation-items")}>button.active`], [".rs-setting-cont-3>button.flex:not(.text-textcolor)", `${w(".settings-shell>nav .navigation-items")}>button:not(.active)`],
    [".rs-setting-cont-3>button.flex", `${w(".settings-shell>nav .navigation-items")}>button:not(._)`], [":is(.rs-setting-cont-2,.rs-setting-cont-3)>button.absolute", w(".settings-shell>nav>.back-to-app") + ":not(._)"], [".rs-setting-cont-2>button.absolute", NEVER], [".rs-setting-cont-3>button.absolute", w(".settings-shell>nav>.back-to-app") + ":not(._)"],
    [".rs-setting-cont-4>h2:first-of-type", `${w(".settings-standard-page__title")}>h1:not(._)`], [".rs-setting-cont-4>h2", `${w(".settings-standard-page__title")}>h1`], [".rs-setting-cont-3", w(".settings-shell>nav")], [".lucide-contact", ".lucide-user-round"], [".lucide-languages", ".lucide-globe"],
  ],
};
// 채팅 한 줄: 본가는 [이름][버튼들], 리스바드는 [체크][이름 버튼][버튼들]
const ROW_BARD = [[/(\.risu-chat-row(?:\.bg-selected|:hover)?)>div\.grow>\*/g, "$1 .chat-row-actions-inline>button"], [/(\.risu-chat-row(?:\.bg-selected|:hover)?)>div\.grow/g, "$1>.chat-row-actions"], [/(\.risu-chat-row(?:\.bg-selected|:hover)?)>span/g, "$1>button>span"]];
const ROOT = ":where(:root):not(#_) ";

const Z = ":is(.bg-black\\/50,.bg-black\\/60):is(.absolute,.fixed)";
/** lift: 떠 있는 보내기·메뉴 버튼이 옆 판(29) 밑에 깔리지 않게 쓰는 칸을 올린다 */
export function forHost(css, host, kit, c, lift = false) {
  if (!host || host === "risu") return css;
  let s = css.split(ACTS).join(`:is(${ACTS.slice(4, -1)},${w(TOOL[host])})`);
  if (host === "bard") for (const [n, L] of Object.entries(DRAWN)) s = s.replace(new RegExp(`svg\\.lucide-${n}(?![\\w-])`, "g"), `:is(svg.lucide-${n},${w(L.split(",").map((x) => `[data-solar-icon="${x}"]`).join(","))})`);
  if ((kit?.look?.screens?.input?.place ?? "inside") !== "inside") s = s.split(":has(>div:not(.risu-chat-menu))").join(":has(>._none)");   // 웃는 얼굴 버튼이 글 칸 밖에 있으면 자리를 비울 까닭이 없다
  for (const [a, b] of [...TURN.both, ...TURN[host]]) s = s.split(a).join(b);
  if (host === "bard") for (const [re, b] of ROW_BARD) s = s.replace(re, b);
  // 창: 새 창은 화면 맨 위(body)에 따로 뜬다. 창 하나를 가리키는 고르개에 그것도 더한다
  s = s.split(`${Z}>:is(.bg-darkbg,.bg-bgcolor)`).join(`:is(${Z}>:is(.bg-darkbg,.bg-bgcolor),${w(DLG)})`).split(`${Z}.z-1100 h2`).join(`:is(${Z}.z-1100 h2,${w("[data-dialog-title],[data-alert-dialog-title]")})`).split(`${Z}.z-1100 .flex.gap-2.w-full:has(`).join(`:is(${Z}.z-1100 .flex.gap-2.w-full,${w(FOOT)}):has(`);
  s = s.replace(/\.([a-z]+(?:-[a-z]+)+)(?![\w-])/g, (m, n) => { if (n === "risu-stage-chat") return host === "bard" ? ":has(>.default-chat-screen)" : ":has(>div>div>.default-chat-screen)"; if (n === "dynamic-sidebar-slot") return ".fixed"; const v = Object.hasOwn(NAME[host], n) ? NAME[host][n] : undefined; return v === undefined ? m : v === NEVER ? v : w(v); });
  s = s.replace(/#app#app#app /g, ":where(:root):not(#_):not(#_):not(#_) ").replace(/#app#app /g, ":where(:root):not(#_):not(#_) ").replace(/#app /g, ROOT);
  return `${s}\n${patch(host, kit, c, lift)}`;
}

/** 그 리스에만 있는 것·틀이 다른 것을 맞춘다 */
const SHEET = "@media(max-width:640px)", TAB = "@media(min-width:641px)", MID = "@media(min-width:641px) and (max-width:1024px)", WIDE = "@media(min-width:1025px)";
function patch(host, kit, c, lift) {
  const bard = host === "bard", sc = kit?.look?.screens ?? {}, R = ":where(:root):not(#_):not(#_):not(#_) ", out = [], wide = (kit?.look?.width ?? 720) + 48;
  const r = (sel, d) => out.push(`${sel.split("|").map((x) => R + x).join(",")}{${d.split(";").map((x) => (/!important$|^--/.test(x) || !x ? x : `${x}!important`)).join(";")}}`), at = (q, f) => { out.push(`${q}{`); f(); out.push("}"); };
  const RAIL = ".rs-sidebar", SET = ".setting-area", NAV = bard ? ".settings-shell>nav" : ".rs-setting-cont-3", HAM = ".hamburger-menu", WRAP = ".default-chat-screen>.sticky";
  out.push(`/* ══ ${HOSTS[host]}에 맞추기 ══ */`);
  out.push(":where([data-slot],[role$=dialog],[data-bits-floating-content-wrapper]){word-break:keep-all;-webkit-tap-highlight-color:transparent}");

  /* ── 강조색과 알림색: 두 리스는 이것들을 따로 갖고 있다 ── */
  const day = !!c.day, tint = (n, x) => `--risu-theme-${n}:${x};--risu-theme-${n}-bg:color-mix(in srgb,${x} 14%,${c.panel});--risu-theme-${n}-border:color-mix(in srgb,${x} 46%,transparent);--risu-theme-on-${n}:${day ? "#fff" : "#111"}`;
  out.push(`:root:root{${`--risu-theme-primary:${c.accent};--risu-theme-accent:${c.accent};--risu-theme-accenttext:${c.on};--risu-theme-binding:color-mix(in srgb,${c.accent} 16%,${c.panel});--risu-theme-binding-text:${c.text};--risu-theme-binding-border:color-mix(in srgb,${c.accent} 50%,transparent);${tint("info", day ? "#2f5fb3" : "#8fb8ff")};${tint("warning", day ? "#8a5a00" : "#f2c063")};${tint("success", day ? "#1f7a45" : "#7fd6a0")};${tint("danger", day ? "#9b1c16" : "#ff9a94")}`.split(";").join("!important;")}!important}`);

  /* ── 쓰는 칸: 겉 상자는 비우고 안쪽 줄만 쓴다 ── */
  r(WRAP, `padding:0;background:none;pointer-events:none;z-index:${lift ? "32;overflow-x:clip" : 29}`); r(`${WRAP}>div`, "max-width:none;padding:0;pointer-events:none"); r(`${WRAP}>div>*`, "pointer-events:auto");
  r(BAR, `position:relative;bottom:auto;width:100%;min-height:0;flex-wrap:nowrap;gap:0;border:0;border-radius:0;box-shadow:none;max-width:${wide}px;pointer-events:none`);
  r(`${BAR}>textarea`, "order:0;flex:1 1 0;width:100%;color:var(--risu-theme-textcolor)"); r(`${BAR}>textarea:placeholder-shown`, "white-space:nowrap;overflow:hidden;text-overflow:ellipsis"); r(`${BAR}>button${OWN}`, "display:grid;place-items:center"); r(`${BAR}>.composer-expand-btn svg`, "width:18px;height:18px");
  r(`${BAR}>button${WAIT}`, "background:var(--dn-hi);color:var(--risu-theme-textcolor)"); r(`${BAR}>button${WAIT}>.loadmove`, "grid-area:1/1;width:40px;height:40px;margin:0");

  // :has 안에서 style을 보면 안 된다(12-25 렉): 글 칸은 글자마다 높이(style)가 바뀌어, 그때마다 화면 전체의 모양을 다시 계산했다.
  // 줄바꿈은 늘 켜 둔다 — 끼어든 것이 없으면 글 칸 혼자 한 줄이라 모습이 같다
  const X = `${BAR}>${EXTRA}`, HASX = `${BAR}:has(>${EXTRA.replace(":not(:has(>.loadmove))", "").replace(/,\[style[^\]]*\]/g, "")})`, spot = sc.input?.place;
  r(BAR, "flex-wrap:wrap;align-items:center"); r(`${BAR}>textarea`, "flex:1 0 100%"); r(X, "order:-1;position:relative;inset:auto;transform:none;translate:none;flex:0 0 auto;max-width:100%;min-height:36px;margin:0 8px 8px 0;z-index:1"); r(`${BAR}>[data-input-assistant]`, `display:grid;place-items:center;width:40px;height:40px;border-radius:var(--dk-rad2);background-color:var(--dn-r);color:var(--dn-ac)`); r(`${BAR}>[data-input-assistant-undo]`, "display:grid;place-items:center;width:40px;height:40px;color:var(--dn-s)");
  const STK = `${BAR}>:is(div,button)${STICK}`, HASS = `${BAR}:has(>${STICK})`, up = () => { r(STK, "order:-1;position:relative;inset:auto;margin:0 8px 8px 0"); r(HASS, "flex-wrap:wrap"); r(`${HASS}>textarea`, `flex:1 0 100%${spot && spot !== "inside" ? "" : ";padding-left:56px"}`); };
  spot && spot !== "inside" ? up() : at(SHEET, up);   // 폰에서는 글 쓸 자리가 먼저다
  if (spot === "crown") { r(`${X}|${STK}`, "min-height:40px;margin-bottom:36px"); r(`${HASX}>:is(.button-icon-send,:has(>.loadmove))|${HASS}>:is(.button-icon-send,:has(>.loadmove))`, "top:48px"); }   // 보내기가 글 칸 위로 솟아 있으면 그만큼 더 올린다

  /* ── ＋ 메뉴: 자리는 리스가 잡아 준다 ── */
  r(MENU, "position:static;inset:auto;transform-origin:var(--bits-dropdown-menu-content-transform-origin,24px 100%);color:var(--risu-theme-textcolor)"); r(`${MENU}>[role=separator]`, "min-height:1px;height:1px;margin:4px 8px;padding:0;border-radius:0;background:var(--risu-theme-borderc);grid-column:1/-1");
  if (!sc.input?.menu || sc.input.menu === "list") r(`${MENU}>div`, "display:flex;align-items:center;gap:12px;cursor:pointer"); if (sc.input?.menu === "sheet") r(MENU, "width:min(440px,calc(100vw - 24px))"); if (sc.input?.menu === "strip") r(MENU, "display:flex;max-width:calc(100vw - 24px)");

  /* ── 말 아래 버튼: 다시 뽑기 묶음을 풀어 한 줄로 ── */
  r(".dn-t .gap-1:has(>button)", "display:contents"); r(".dn-t .flex-wrap", "flex-wrap:nowrap"); r(".dn-t span.dyna-icon", "align-self:center;padding:0 4px;color:var(--dn-s)");
  // ← 1/10 → 다시 뽑기를 한 덩어리로: 두 리스에는 사이에 숫자와 버튼이 하나씩 더 있다
  if (!(sc.control?.tool && sc.control.tool !== "bare") && !["rail", "plate", "wide"].includes(sc.chat?.tools) && !["apart", "ends"].includes(sc.chat?.roll)) { r(`${LASTMSG} .dn-char .button-icon-unreroll+span`, "align-self:stretch;display:flex;align-items:center;background:var(--dn-r);padding:0 2px"); r(`${LASTMSG} .dn-char .button-icon-reroll:has(+.button-icon-reroll)`, "border-radius:0;margin-right:0"); }
  if (sc.chat?.roll === "ends" && sc.chat?.tools !== "rail") { r(`${LASTMSG} .dn-char .button-icon-unreroll+span`, "order:98;margin-left:auto"); r(`${LASTMSG} .dn-char .button-icon-unreroll~.button-icon-reroll`, "margin-left:0"); }

  r('.setting-tabs>button>span.absolute', "display:none"); r(`${SPOT[host].stage}>.absolute.right-3.z-40|${SPOT[host].stage} .absolute.right-3.bottom-16.z-40`, "top:44%;bottom:auto;translate:0 -50%;transform:none;border-radius:var(--dk-rad2);background:var(--dn-r);border-color:var(--risu-theme-borderc)");
  if (sc.chat?.tools === "rail") r(`${SPOT[host].stage}>.absolute.right-3.z-40|${SPOT[host].stage} .absolute.right-3.bottom-16.z-40`, "right:auto;left:4px");   // 말 버튼이 오른쪽에 세로로 서 있으면 비켜 준다

  /* ── 그 리스에만 있는 버튼: 모양은 위의 재료가 입히고, 여기서는 크기와 담는 판만 맞춘다 ── */
  const pipe = (l) => l.split(",").join("|"), ink = `color-mix(in srgb,${c.accent} 46%,transparent)`, plate = sc.control?.tool && sc.control.tool !== "bare";
  r(pipe(RAW), "display:grid;place-items:center;width:40px;height:40px;margin:0;padding:0"); r(pipe(MINI), "display:grid;place-items:center;width:32px;height:32px;padding:0"); r(pipe(CHIP), `border-radius:var(--dk-rad2);border-color:${ink}`);
  if (plate) { r(pipe(`[data-slot="button"].p-0,[data-slot="button"].h-7[title],.icon-button,.rs-sidebar>button.border`), "border-color:transparent;box-shadow:none"); r('[data-skin-variant="binding"].p-0', "color:var(--dn-ac)"); r(`${BAR}>.composer-expand-btn`, "position:absolute"); }
  r('[data-slot="button"].h-7', "display:inline-flex"); r("svg.absolute.pointer-events-none+input", "padding-left:40px"); if (bard) at(SHEET, () => r(".bgm-toolbar", "flex-wrap:wrap")); r(`${TOGGLE}>button`, "box-shadow:none"); r(pipe(kids(JUMP(host), ">button")), "min-height:40px");
  if (bard) { r('[data-character-config-navigation]>button[aria-pressed="false"]', "color:var(--risu-theme-textcolor2);background-color:transparent;box-shadow:none"); r(".setting-area button.w-full.min-h-11.justify-center", "background-color:var(--dn-ac);color:var(--dn-on)"); r('[data-skin-variant="binding"]:not(.p-0)', "color:var(--risu-theme-textcolor)"); r('.setting-area [data-skin-variant="binding"].p-0', plate ? "background-color:transparent" : "background-color:color-mix(in srgb,var(--dn-ac) 22%,transparent);color:var(--risu-theme-textcolor)"); at(TAB, () => { r(".gallery-toolbar", "grid-template-columns:auto minmax(0,1fr) auto;padding-left:56px"); r(".gallery-toolbar__nav", "justify-self:start"); }); }
  if (bard && plate) { r(".risu-modal-close.absolute|.bgm-maximize", "position:absolute"); r(".bgm-maximize", "right:44px"); r(".bgm-icon|.toolbar-action|.lore-dock-button|.rail-actions>button|.folder-sidebar-toggle", "border-color:transparent;box-shadow:none"); }
  if (bard) { r(".overlay>.shell", "padding:0"); r(".vault-rail", `background:color-mix(in srgb,${c.accent} 9%,${c.panel})`); at(SHEET, () => r(".overlay>.shell", "width:100%;max-width:none;height:100%;max-height:none;margin:0;border:0;border-image:none;border-radius:0;box-shadow:none;clip-path:none;mask:none;-webkit-mask:none")); r(".stage-list>button", "flex-shrink:0"); at(SHEET, () => r(".stage-list", "min-height:76px")); }
  if (bard) { r(".save-load-toolbar|.jump-popover|.bgm-player|.mobile-message-flyout", `border-radius:var(--dk-rad);border-color:${ink}`); r(".save-load-toolbar", `background:${c.panel}`); at(SHEET, () => { r("[data-character-config-navigation]", "display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;height:auto"); r("[data-character-config-navigation]>button", "width:100%;height:44px"); }); }

  /* ── 옆 목록의 토글과 바인딩 ── */
  r(".setting-area .w-32.n-scroll.border", "width:160px;height:112px;min-height:112px"); r(".setting-area .w-32.n-scroll.border textarea", "padding:8px 12px;font-size:14px;line-height:20px"); r(".setting-area .min-h-10.bg-red-900", `background-color:color-mix(in srgb,${c.accent} 14%,transparent)`);
  r(".setting-area .items-stretch.flex>[data-slot=button].p-0|.setting-area [data-slot=button].flex-1~[data-slot=button].p-0", "height:auto;min-height:40px;width:44px;align-self:stretch");
  r('.setting-area [class*="-900"]:not(.min-h-10)', "--risu-theme-textcolor:#fff;--risu-theme-textcolor2:rgba(255,255,255,.86);color:#fff"); r('.setting-area [class*="-900"]:not(.min-h-10) *', "color:inherit");   // 색을 입힌 채팅 폴더: 색이 짙어서 밝은 꾸미기의 글자가 묻힌다
  if (bard) { r('.setting-area [data-skin-variant="binding"]:not(.p-0)', "background-color:color-mix(in srgb,var(--dn-ac) 22%,transparent)"); r("[data-character-workspace-header]>[data-slot=button]", `width:36px;height:36px;border:1px solid ${plate ? "transparent" : ink};border-radius:var(--dk-rad2);${plate ? "" : "background-color:transparent;"}box-shadow:none`); }

  /* ── 말의 차례 표시(리스바드): 이름과 같은 줄 오른쪽에 ── */
  const ch = sc.chat ?? {}, talk = kit?.look?.talk, framed = talk === "card" || (talk !== "both" && ch.char && ch.char !== "none");
  if (bard) { const T = "[data-chat-turn-reference]", H = '[data-chat-turn-reference="header"]'; r(T, "font-size:12px;color:var(--dn-s)"); r(`.risu-chat:has(${H}) [data-chat-turn-reference="footer"]`, "display:none"); r('.risu-chat[data-skin-role="user"] .chat-width:has(>[data-chat-turn-reference])', "text-align:right;max-width:none");
    if (sc.chat?.tools !== "head" && sc.chat?.head !== "end") { r(`.chat-width:has(>${H})`, "position:relative;height:0;margin:0;max-width:none;z-index:2"); r(H, `position:absolute;${framed ? `right:16px;top:${talk === "novel" ? 14 : 26}px` : `right:0;top:${talk === "novel" ? 6 : 22}px`};pointer-events:none;transition:opacity .15s`); r(`.chat-message-container:not(:first-of-type) .risu-chat:hover ${H}`, "opacity:0"); }   // 올리면 그 자리에 말 버튼이 나온다
    at("@media(hover:none)", () => { r(H, "display:none"); r(`.risu-chat:has(${H}) [data-chat-turn-reference="footer"]`, "display:inline"); });   // 손으로 쓰는 화면은 말 버튼이 늘 나와 있다 → 말 끝에 적는다
    r(".toggle-group-count", "color:var(--risu-theme-textcolor)"); }

  /* ── 스위치: 손잡이는 우리가 그린다 ── */
  r('[data-slot="switch"]', "display:inline-block;padding:0"); r('[data-slot="switch-thumb"]', "display:none");

  /* ── 창 ── */
  const D = DLG.split(","), ea = (t) => D.map((x) => x + t).join("|"); r(ea(""), "padding:24px"); r("[data-dialog-title]|[data-alert-dialog-title]", "font-size:19px;font-weight:700;letter-spacing:-.02em"); r(`${FOOT}>[data-slot="button"]`, "min-height:44px");
  r(`${FOOT}>[data-slot="button"]:last-child:not(:first-child):not([class*="danger"]):not([class*="draculared"])|[data-slot="button"].bg-primary`, "background-color:var(--dn-ac);color:var(--dn-on)");
  at(SHEET, () => { r(ea(".fixed"), "top:auto;bottom:0;translate:-50% 0"); r(`${FOOT}>[data-slot="button"]`, "width:100%"); });

  /* ── 설정: 찾기 줄 ── */
  const row = sc.settings?.flow === "row", FIND = bard ? `${NAV}>.search-trigger` : `${NAV}>button.border`;
  r(FIND, "display:flex;flex:none;align-items:center;gap:10px;grid-column:1/-1;width:100%;min-height:44px;margin:0 0 4px;padding:0 14px;border:0;border-radius:var(--dk-rad2);background:var(--dn-r);color:var(--dn-s);font-size:15px;box-shadow:none"); r(`${FIND} svg`, "width:18px;height:18px;flex:none"); r(`${FIND} kbd`, "margin-left:auto;font-size:12px;opacity:.8");
  if (row) at("@media(min-width:700px)", () => { r(FIND, "width:44px;height:44px;padding:0;margin:0;justify-content:center;align-self:center"); r(`${FIND}>:not(svg)`, "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"); });

  if (row) at("@media(min-width:700px) and (max-width:1023px)", () => { r(NAV, "flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden"); r(`${NAV}::before`, "flex:none;align-self:center"); });

  /* ── 옆 목록 ── */
  const flat = (bottom) => {   // 얼굴 줄을 가로로 눕힌다
    r(RAIL, "min-width:0"); r(`${RAIL}>button`, "flex:none;margin:0 8px 0 0;align-self:center;width:44px;min-width:44px;height:44px;border-color:transparent"); r(`${RAIL}>.border-b.w-full`, "position:static;width:0;margin:0;border:0");
    if (bard) { r(".character-sidebar-primary-actions", "display:flex;align-items:center;gap:8px;width:auto;padding:0;border:0;flex:none"); r(".character-sidebar-menu-action", "position:static;display:flex;gap:8px;width:auto"); r(".character-sidebar-menu-action>button", "margin:0;width:44px;min-width:44px;height:44px"); r("[data-sidebar-options-divider]", "position:static;width:0;transform:none"); r("[data-sidebar-persona]", "width:auto"); r(`[data-sidebar-persona]>span|${RAIL}>.py-2>span`, "display:none"); r("[data-sidebar-persona]>button", "width:48px;height:48px;outline:0"); r(`${RAIL}>.py-2`, "width:auto;padding:0 0 0 8px;flex:none"); r(`${RAIL}>.py-2>button`, "width:48px;height:48px"); r(`${RAIL}>.character-list`, "display:flex;align-items:center;justify-content:flex-start;gap:8px;width:auto;align-self:center;padding:6px 12px 6px 8px"); r(`${RAIL}>.sidebar-resize-handle`, "display:none"); r(HAM, bottom ? "bottom:76px;top:auto;left:16px" : "top:72px;bottom:auto;left:16px"); }
  };
  const gap = sideGap(sc.side), listW = (n) => (n ? `calc(100% - ${2 * n}px)` : "100%"), rail = sc.side?.rail, HOLD = bard ? "[data-responsive-sidebar-host]" : "main>div.z-30.fixed", MAIN = bard ? "[data-responsive-sidebar-host]" : "main:has(>.rs-sidebar.flex)", rows = (top) => (top ? "auto minmax(0,1fr)" : "minmax(0,1fr) auto"), seat = (top, n = gap) => { r(RAIL, `grid-area:${top ? 1 : 2}/1`); r(SET, `grid-area:${top ? 2 : 1}/1;width:${listW(n)};min-width:0`); };
  r(`${RAIL} .sidebar-avatar`, "height:auto;min-height:0;aspect-ratio:1");
  if (bard) { r("[data-sidebar-persona]>button|.rs-sidebar .character-toolbar-button--chat", `width:48px;height:48px;outline:0;border:1px solid ${ink};border-radius:var(--dk-rad2);background-color:var(--dn-r)`); r(".rs-sidebar .character-toolbar-button--chat img", "border-radius:0"); at(WIDE, () => { r(`${RAIL}>.character-list`, "width:100%;justify-items:center"); r(`${RAIL} [role=listitem].group`, "justify-content:center;padding:0"); }); }
  const FACE = { round: "50%", ring: "50%", square: "2px", tilt: "2px", arch: "99px 99px 6px 6px" }[sc.side?.face];   // 얼굴 줄에 함께 서는 버튼도 얼굴과 같은 모양으로
  if (bard && FACE) r("[data-sidebar-persona]>button|.rs-sidebar .character-toolbar-button--chat|.rs-sidebar .character-toolbar-button--chat img", `border-radius:${FACE}`);
  if (bard) { r("[data-sidebar-options-divider]", "left:0;width:0;transform:none"); r(HAM, "left:0;top:8px"); r(`${SET}>div`, "padding-top:12px"); r(`${RAIL} [data-sidebar-options]`, "margin:0"); r(`${RAIL} .character-toolbar-button img`, "border-radius:var(--dk-rad2)"); }
  if (!bard) r(SET, "position:relative");   // 포켓리스: 목록 안의 안 보이는 고르기 칸이 화면 밖까지 내려가 페이지가 통째로 밀린다
  r(`${HOLD}.fixed`, "align-items:stretch"); r(".sidebar-dark-animation", "background:rgba(0,0,0,.5)");
  at(SHEET, () => { const top = rail === "top"; r(`${HOLD}.fixed`, `display:grid;grid-template-columns:minmax(0,1fr) 36px;grid-template-rows:${rows(top)}`); r(`${HOLD}.fixed>:last-child`, "grid-area:1/2/3/3;min-width:0;width:auto;height:auto"); seat(top, Math.min(gap, 10)); r(RAIL, "width:auto"); flat(!top); });
  if (rail === "top" || rail === "bottom") { const top = rail === "top";
    at(MID, () => { r(`${HOLD}.fixed`, `display:grid;grid-template-columns:min(384px,calc(100vw - 48px)) minmax(0,1fr);grid-template-rows:${rows(top)}`); r(`${HOLD}.fixed>:last-child`, "grid-area:1/2/3/3"); });
    at(WIDE, () => { r(MAIN, `display:grid;grid-template-columns:384px${bard ? "" : " minmax(0,1fr)"};grid-template-rows:${rows(top)};height:100%${bard ? ";width:auto;flex:none" : ""}`); if (!bard) r("main>.isolate.grow", "grid-area:1/2/3/3"); if (bard) r(`${MAIN}:has(>.rs-sidebar.hidden)`, "display:none"); });
    at(TAB, () => { seat(top); r(RAIL, "width:auto"); flat(!top); }); }
  if (!["top", "bottom"].includes(rail)) at(MID, () => { r(SET, "flex:none;width:min(384px,calc(100vw - 128px));min-width:0"); r(`${HOLD}.fixed>:last-child`, "flex:1 1 0"); });
  if (rail === "right") at(TAB, () => { r(SET, "order:-1"); r(`${HOLD}.fixed>:last-child`, "order:2"); });
  bard ? bardCss(r, at, { NAV, row, sc }) : pocketCss(r, at, { NAV, row, sc });
  (bard ? ["설정", "홈", "놀이터", "모두 보기"] : ["설정", "홈", "놀이터"]).forEach((t, i) => r(`${HAM}>.ico:nth-of-type(${i + 1})::after`, `content:"${t}"`)); r(`${HAM}>.ico:nth-of-type(n+${bard ? 5 : 4})::after`, "content:attr(aria-label)"); r(`${HAM}>.ico:not([${NAME_ATTR}]):has(>div)::after`, 'content:"플러그인"'); r(`${HAM}>.ico[${NAME_ATTR}]::after`, `content:attr(${NAME_ATTR})`); r(`${HAM}>.ico`, "color:var(--risu-theme-textcolor)");
  return out.join("\n");
}
function pocketCss(r, at, { sc }) {
  /* 포켓리스는 옆 목록이 통째로 길게 이어진다 → 아래로 보낸 탭은 늘 보이게 붙여 두고, 채팅 목록은 긴 설정 밑으로 밀지 않는다 */
  if (sc.side?.tabs === "bottom") r(".setting-area>.h-8.min-h-8.border-l", "position:sticky;bottom:0;z-index:55;background:var(--risu-theme-darkbg);box-shadow:0 24px 0 var(--risu-theme-darkbg)");
  if (sc.side?.new === "bottom") r(".setting-area>.h-8.min-h-8+.flex-col.w-full>.border-t", "order:20");
  if (sc.side?.foot === "top") r(".setting-area>.h-8.min-h-8+.flex-col.w-full>.border-t", "order:20;margin:8px 0 0;padding:8px 0 0;border-bottom:0");
  at(WIDE, () => r("main>.rs-sidebar|main>.setting-area", "flex:none"));
  r(".setting-area>.h-8.min-h-8+.flex-col.w-full", "flex:none;height:auto;max-height:none");
}
function bardCss(r, at, { NAV, row }) {
  /* 설정: 다섯 묶음으로 나뉜 메뉴를 한 판에 */
  r(`${NAV}>.navigation-scroll|${NAV} .navigation-section|${NAV} .navigation-items`, "display:contents"); r(NAV, "position:static;max-width:none"); r(".settings-shell", "position:relative");
  r(`${NAV} .navigation-section>h2`, `grid-column:1/-1;flex:none;margin:14px 4px 2px;padding:0;font-size:13px;font-weight:600;color:var(--dn-s);letter-spacing:0`);
  r(`${NAV}>.back-to-app`, "position:absolute;display:grid;place-items:center;left:auto;width:44px;height:44px;min-height:0;margin:0;padding:0;border:0;border-radius:50%;background:var(--dn-r);color:var(--dn-s);z-index:20"); r(`${NAV}>.back-to-app>svg`, "display:none"); r(`${NAV}>.back-to-app>span`, "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)");
  if (row) at("@media(min-width:700px)", () => r(`${NAV} .navigation-section>h2`, "display:none"));
  at("@media(max-width:699px)", () => { r(NAV, "position:relative;width:100%"); r(".settings-standard-page__title>h1", "margin-left:0"); });
  r(".character-toolbar-button.is-active", "background:var(--dn-ac);color:var(--dn-on)"); r(".setting-area .text-primary", "color:color-mix(in srgb,var(--dn-ac) 72%,var(--risu-theme-textcolor))");
  at(TAB, () => r("[data-home-brand]", "padding-left:max(16px,calc(64px - max(0px,(100% - 896px)/2)))"));   // 왼쪽 위의 목록 버튼이 홈 제목을 가리지 않게
  r(".mobile-header", "background:none;border:0"); r(".settings-page", "width:100%;padding:0"); r(".settings-standard-page__header|.settings-standard-page__title-row", "max-width:none;width:100%"); r(".settings-standard-page__header", "margin-bottom:20px"); r(".settings-standard-page__title", "flex:1 1 auto;min-width:0");
}
