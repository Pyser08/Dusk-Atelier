// 꾸미기 파일(risukit): 사람들이 바깥에서 AI와 함께 만든 JSON 한 장으로 리스를 꾸민다. 형식 설명은 docs/risu-skin/SKILL.md
// 지킬 것: 파일 안의 코드는 절대 실행하지 않는다. 바깥 주소를 부르지 못한다. 리스 버튼을 숨기지 못한다. 틀린 곳은 사람과 AI가 읽을 수 있는 말로 알려 준다.
import { forHost } from "./risuskin-hosts.js";
import { buildSkin, normLayout, PALETTES, POS_PRESETS, POS_KEYS, LISTS } from "./risuskin.js";
import { KIT_ICONS } from "./risukit-icons.js";
import { SETTINGS, settingsCss } from "./risuskin-settings.js";
import { SCREENS, readScreens, makeCss, mapUi, checkUi } from "./risuskin-make.js";
export const KIT_VERSION = 1;
export const KIT_LIMIT = { file: 1500000, image: 400000, images: 40, imageSum: 1000000, css: 30000, parts: 10, blocks: 220, depth: 7 };
export const WHERE = { top: "채팅 위쪽 띠", left: "왼쪽 판", right: "오른쪽 판", screen: "전체 화면", float: "떠 있는 단추", home: "홈 화면 위" };
export const COLOR_KEYS = ["bg", "panel", "raise", "high", "text", "sub", "line", "accent", "on", "me", "meText", "say", "act"];
export const FONTS = { sans: "", serif: '"Nanum Myeongjo","Noto Serif KR",AppleMyungjo,Batang,Georgia,serif', round: '"SF Pro Rounded","NanumSquareRound","Nanum Gothic","Apple SD Gothic Neo","Malgun Gothic",ui-rounded,sans-serif', mono: 'ui-monospace,"SF Mono","D2Coding",Menlo,Consolas,"Apple SD Gothic Neo","Malgun Gothic",monospace' };
export const SHAPES = { sharp: 3, soft: 0, round: 0 };
export const TALKS = ["bubble", "both", "novel", "card"];
// 블록 종류마다 쓸 수 있는 항목. 앞의 * 는 꼭 있어야 하는 것
const COMMON = ["t", "when", "class", "grow"];
export const BLOCKS = {
  text: ["*text", "size", "weight", "align", "tone", "lines"], image: ["*image", "height", "fit", "alt"], face: ["who", "size"], bar: ["*value", "max", "label", "show"], hearts: ["*value", "max", "label"], ring: ["*value", "max", "label", "size"],
  stat: ["*label", "*value"], button: ["label", "icon", "*do", "kind"], toggle: ["*label", "*key"], step: ["*label", "*key", "min", "max", "by"], pick: ["label", "*key", "*options"], list: ["*from", "*items", "do", "empty", "max"],
  row: ["*items", "gap", "align"], col: ["*items", "gap", "align"], grid: ["*items", "cols", "gap"], card: ["*items", "gap"], tabs: ["*key", "*tabs"], line: [], space: ["height"]
};
export const ACTIONS = { open: "part", close: "part", toggle: "part", set: "pair", add: "pair", flip: "key", ask: "key", dice: "dice", chat: "text", look: "text", toast: "text", setVar: "pair", dusk: "any" };
const FROM = ["chats", "vars"], own = (o, k) => o != null && typeof o === "object" && Object.hasOwn(o, k), isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v), KEY = /^[\p{L}_][\p{L}\p{N}_-]{0,30}$/u, SAFE_ID = /^[a-z][a-z0-9-]{0,30}$/;

/* ── 색 ── */
const hex = (v) => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(v ?? "").trim()); if (!m) return null; const s = m[1].length === 3 ? [...m[1]].map((x) => x + x).join("") : m[1]; return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)); };
const toHex = (a) => "#" + a.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join(""), mix = (a, b, r) => a.map((v, i) => v + (b[i] - v) * r);
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** 바탕·글자·강조 세 색만 있어도 나머지를 만들고, 흐려서 안 읽히는 색은 읽힐 때까지 글자색 쪽으로 옮긴다 */
export function fillColors(v, note = () => {}) {
  const day0 = hex(v?.bg) ? lum(hex(v.bg)) > 0.35 : false, base = PALETTES[day0 ? "day" : "night"], bg = hex(v?.bg) ?? hex(base.bg), day = lum(bg) > 0.35, end = day ? [18, 20, 26] : [244, 246, 250];
  const get = (k, d) => hex(v?.[k]) ?? d, fix = (k, c, on, min) => { if (contrast(c, on) >= min) return c; for (let r = 0.1; r <= 1.001; r += 0.1) { const n = mix(c, end, r); if (contrast(n, on) >= min) { if (v?.[k]) note(`색 ${k} ${v[k]}은(는) 바탕과 비슷해서 안 읽혀요. ${toHex(n)}(으)로 바꿨어요.`); return n; } } return end; };
  let text = fix("text", get("text", end), bg, 7); const panel = get("panel", mix(bg, text, 0.045)), raise = get("raise", day ? mix(bg, [255, 255, 255], 0.75) : mix(bg, text, 0.085)), high = get("high", mix(bg, text, day ? 0.13 : 0.16));
  const worst = [bg, panel, raise, high].sort((a, b) => contrast(text, a) - contrast(text, b))[0]; text = fix("text", text, worst, 4.5);
  const low = (c) => [bg, panel, raise].sort((a, b) => contrast(c, a) - contrast(c, b))[0], soft = (k, d) => { const c = get(k, d); return fix(k, c, low(c), 4.5); };
  const accent = fix("accent", get("accent", hex(base.accent)), low(get("accent", hex(base.accent))), 3), me = get("me", mix(bg, accent, day ? 0.18 : 0.3)), pickOn = (c) => (contrast([255, 255, 255], c) >= contrast([20, 20, 26], c) ? [255, 255, 255] : [20, 20, 26]);
  const on = hex(v?.on) && contrast(hex(v.on), accent) >= 4.5 ? hex(v.on) : pickOn(accent), meText = hex(v?.meText) && contrast(hex(v.meText), me) >= 4.5 ? hex(v.meText) : contrast(text, me) >= 4.5 ? text : pickOn(me);
  const out = { bg, panel, raise, high, text, sub: soft("sub", mix(text, bg, 0.35)), accent, on, me, meText, say: soft("say", accent), act: soft("act", mix(text, bg, 0.28)) }; out.meAct = contrast(mix(meText, me, 0.22), me) >= 4.5 ? mix(meText, me, 0.22) : meText;
  return { ...Object.fromEntries(Object.entries(out).map(([k, c]) => [k, toHex(c)])), line: hex(v?.line) ? toHex(hex(v.line)) : `rgba(${text.map(Math.round).join(",")},.12)`, day };
}

/* ── CSS 검사: 바깥 주소, 숨기기, 짝이 안 맞는 괄호를 막는다 ── */
const unesc = (s) => s.replace(/\\([0-9a-f]{1,6})\s?/gi, (_, h) => { const n = parseInt(h, 16); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ""; }).replace(/\\([^\n])/g, "$1");
const HIDE = /(?:^|[;\s])(?:(display|visibility|pointer-events|content-visibility)\s*:\s*(?:none|hidden|collapse|var\()|(opacity)\s*:\s*(?:0?\.[0-4]\d*|0+(?:\.0*)?|[0-4]?\d(?:\.\d+)?%|var\(|calc\()|(zoom|scale)\s*:|(clip-path|clip|mask|mask-image|-webkit-mask|-webkit-mask-image|-webkit-text-security)\s*:|(font-size)\s*:\s*(?:0*\.[0-4]\d*|0+(?:\.[0-4]\d*)?)(?![\d.])|((?:max-)?(?:width|height))\s*:\s*0(?![.\d]))/i;
const MOVE = /(?:^|[;\s])(?:transform|translate|inset|left|right|top|bottom|margin[\w-]*|text-indent|z-index|position|animation[\w-]*|rotate|offset[\w-]*|filter|color|-webkit-text-fill-color)\s*:/i;
// 고르개에서 따옴표 글·[속성]·괄호 조건을 뺀다. 괄호 안의 쉼표나 .dk- 글자에 속지 않게
const pureSel = (sel) => { let t = String(sel).replace(/"[^"]*"|'[^']*'/g, "").replace(/\[[^\]]*\]/g, ""), p; do { p = t; t = t.replace(/\([^()]*\)/g, ""); } while (t !== p); return t; };
// 12-25: 마지막에 가리키는 것이 꾸미기 부품이거나 그 안쪽일 때만 우리 것. 예전엔 .dk-만 들어 있으면 넘겨서 ".dk-x ~ button"으로 옆의 리스 버튼을 숨길 수 있었다
function inKit(sel) {
  let at = 0;   // 0 바깥, 1 부품 자신, 2 부품 안쪽
  for (const [, how, name] of sel.trim().matchAll(/(\s*[>+~]\s*|\s+|^)([^\s>+~]+)/g)) { const next = /[+~]/.test(how); at = at === 2 || (at === 1 && !next) ? 2 : /\.dk-/.test(name) ? 1 : 0; }
  return at > 0;
}
export function checkCss(raw) {
  const bad = [], src = String(raw ?? "");
  if (src.length > KIT_LIMIT.css) return [`css가 너무 길어요(${src.length}자). ${KIT_LIMIT.css}자까지 쓸 수 있어요.`];
  let s = "", i = 0; for (; i < src.length; i++) { if (src[i] === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); if (e < 0) return ["css에 닫지 않은 주석(/*)이 있어요."]; i = e + 1; s += " "; } else if (src[i] === '"' || src[i] === "'") { const q = src[i]; let j = i + 1; while (j < src.length && src[j] !== q) { if (src[j] === "\n") return ["css에 닫지 않은 따옴표가 있어요."]; if (src[j] === "\\") j++; j++; } if (j >= src.length) return ["css에 닫지 않은 따옴표가 있어요."]; s += q + src.slice(i + 1, j).replace(/[{};]/g, "_") + q; i = j; } else s += src[i]; }
  for (const t of [s, unesc(s), unesc(src)]) { const m = /@\s*(import|font-face|namespace|charset|property|layer)|(?:^|[^\w-])((?:url|src|image|image-set|-webkit-image-set|cross-fade|-webkit-cross-fade|element|paint|attr|expression)\s*\()|(<\/?\s*style|-moz-binding|behavior\s*:|javascript\s*:)/i.exec(t); if (m) { bad.push(`css에 ${(m[1] ? "@" + m[1] : m[2] ?? m[3]).trim()} 은(는) 쓸 수 없어요. 그림은 images에 넣고 var(--dk-img-이름)으로 쓰세요.`); break; } }
  // 규칙 하나씩: 안쪽에 또 규칙을 넣는 건 @media·@supports·@keyframes만
  const stack = []; let buf = ""; const ours = (sel) => pureSel(sel).split(",").every((x) => inKit(x) || /::(?:before|after)\s*$/.test(x));
  for (const ch of s) {
    if (ch === "{") { const h = buf.trim(); if (stack.length && !stack.at(-1).at) { bad.push(`css 규칙 안에 규칙을 넣지 마세요: ${h.slice(-50)}`); return bad; } if (h.startsWith("@") && !/^@(media|supports|(-webkit-)?keyframes)\b/i.test(h)) bad.push(`css에 ${h.split(/\s/)[0]} 은(는) 쓸 수 없어요.`); stack.push({ h, at: h.startsWith("@") }); buf = ""; }
    else if (ch === "}") { const r = stack.pop(); if (!r) { bad.push("css의 중괄호 짝이 안 맞아요: }가 더 많아요."); return bad; } if (!r.at && !/^(?:from|to|[\d.]+%)(?:\s*,|$)/i.test(r.h) && /\.ui-/.test(r.h)) bad.push(...checkUi(r.h, unesc(buf)));   // 이름표로 쓴 규칙은 따로 더 촘촘히 본다
      else if (!r.at && !/^(?:from|to|[\d.]+%)(?:\s*,|$)/i.test(r.h) && !ours(r.h)) { const d = unesc(buf), m = HIDE.exec(d); if (m) bad.push(`리스 화면을 숨기거나 막는 css는 쓸 수 없어요: ${r.h.slice(0, 60)} { ${m[0].trim()} }`); else if (MOVE.test(d) && /button|\.button-icon|sidebar|\.risu-|\[aria|\.rs-|z-1100|bg-black/.test(r.h) && /(?:transform|translate|inset|left|right|top|bottom|margin[\w-]*|text-indent|position|animation[\w-]*|offset[\w-]*)\s*:/i.test(d)) bad.push(`리스 버튼 자리는 css로 옮기지 말고 layout을 쓰세요: ${r.h.slice(0, 60)}`); } buf = ""; }
    else buf += ch;
  }
  if (stack.length) bad.push("css의 중괄호 짝이 안 맞아요: 닫지 않은 {가 있어요.");
  return [...new Set(bad)];
}
/** 그림 하나를 화면에서 쓸 수 있는 주소로. SVG 글은 그림으로만 쓰여서 안의 코드가 돌지 않지만, 위험한 것은 한 번 더 거른다 */
export function imageUri(v) {
  const s = String(v ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/^\s*<\?xml[^>]*\?>/, "").trim();
  if (/^data:image\/(?:png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=\s]+$/.test(s)) return { uri: s.replace(/\s/g, "") };
  if (!/^<svg[\s>]/i.test(s)) return { err: "그림은 <svg …>로 시작하는 SVG 글이거나 data:image/png;base64, 같은 주소여야 해요. 인터넷 주소는 쓸 수 없어요." };
  if (/<\s*(script|foreignObject|iframe|image|use|a|style|animate|set)\b|\son\w+\s*=|<!|javascript:/i.test(s) || /(?:href|src)\s*=\s*["'](?!#)/i.test(s) || /url\(\s*["']?(?!#)/i.test(s)) return { err: "SVG 안에는 도형과 색만 넣을 수 있어요(script·style·image·use·바깥 주소는 안 돼요)." };
  if (!/<\/svg>\s*$/i.test(s)) return { err: "SVG가 </svg>로 끝나지 않아요." };
  if (!/viewBox=/i.test(s)) return { err: "SVG에 viewBox가 없어요." };
  return { uri: `data:image/svg+xml,${encodeURIComponent(/xmlns=/.test(s) ? s : s.replace(/^<svg/i, "<svg xmlns='http://www.w3.org/2000/svg'"))}` };
}

/* ── 파일 읽기 ── */
export function parseKit(input) {
  const errors = [], warns = [], E = (at, m) => errors.push(`${at}: ${m}`), W = (at, m) => warns.push(`${at}: ${m}`), fail = () => ({ ok: false, errors, warns, kit: null });
  let j = input;
  if (typeof input === "string") {
    if (input.length > KIT_LIMIT.file) { E("파일", `너무 커요(${Math.round(input.length / 1000)}KB). 1500KB까지예요.`); return fail(); }
    const t = input.replace(/^\uFEFF/, "").trim(), m = /^```\w*\s*([\s\S]*?)\s*```$/.exec(t);   // AI가 감싼 ``` 는 벗긴다
    try { j = JSON.parse(m ? m[1] : t); } catch (e) { E("파일", `JSON으로 읽을 수 없어요. ${String(e.message).slice(0, 120)}`); return fail(); }
  } else { try { if (JSON.stringify(input).length > KIT_LIMIT.file) { E("파일", "너무 커요."); return fail(); } } catch { E("파일", "읽을 수 없어요."); return fail(); } }
  if (!isObj(j) || !own(j, "risukit")) { E("파일", "꾸미기 파일이 아니에요. 맨 위에 \"risukit\": 1 이 있어야 해요."); return fail(); }
  if (j.risukit !== KIT_VERSION) { E("risukit", `${KIT_VERSION}만 읽을 수 있어요. 지금 값: ${JSON.stringify(j.risukit)}`); return fail(); }
  const str = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u200b-\u200f\u202a-\u202e]/g, "").slice(0, n) : ""), oneOf = (at, v, all, d) => { if (v === undefined) return d; if (all.includes(v)) return v; E(at, `${JSON.stringify(v)}은(는) 없는 값이에요. 쓸 수 있는 것: ${all.join(", ")}`); return d; };
  const range = (at, v, a, b, d) => { if (v === undefined) return d; const n = Number(v); if (!Number.isFinite(n)) { E(at, `숫자여야 해요. 지금 값: ${JSON.stringify(v)}`); return d; } if (n < a || n > b) W(at, `${a}~${b} 사이로 맞췄어요(적힌 값 ${n}).`); return Math.min(b, Math.max(a, n)); };
  const extra = (at, o, all) => { for (const k of Object.keys(o)) if (!all.includes(k)) W(at, `"${k}"은(는) 모르는 항목이라 건너뛰었어요. 쓸 수 있는 것: ${all.join(", ")}`); };
  extra("파일", j, ["risukit", "name", "by", "about", "look", "layout", "images", "read", "my", "parts", "css"]);
  const kit = { risukit: 1, name: str(j.name, 40).trim(), by: str(j.by, 40), about: str(j.about, 200), images: {}, read: {}, my: {}, parts: [], css: "" };
  if (!kit.name) E("name", "이름이 필요해요.");

  // 그림
  let sum = 0; for (const [k, v] of Object.entries(isObj(j.images) ? j.images : {})) { const at = `images.${k}`; if (!SAFE_ID.test(k)) { E(at, "이름은 영어 소문자·숫자·-만 쓸 수 있어요."); continue; } if (Object.keys(kit.images).length >= KIT_LIMIT.images) { E("images", `${KIT_LIMIT.images}장까지 넣을 수 있어요.`); break; } if (String(v).length > KIT_LIMIT.image) { E(at, `너무 커요(${Math.round(String(v).length / 1000)}KB). 한 장에 400KB까지예요.`); continue; } const r = imageUri(v); if (r.err) E(at, r.err); else { kit.images[k] = r.uri; sum += r.uri.length; } }
  if (sum > KIT_LIMIT.imageSum) E("images", `모두 합쳐 1000KB까지예요(지금 ${Math.round(sum / 1000)}KB). 그림을 줄여 주세요.`);
  const img = (at, v) => { if (v === undefined) return ""; if (!own(kit.images, v)) { E(at, `images에 "${v}" 그림이 없어요.`); return ""; } return v; };

  // 모양
  const L = isObj(j.look) ? j.look : {}; extra("look", L, ["colors", "alt", "font", "size", "width", "shape", "talk", "settings", "screens", "mark", "backdrop", "fall"]);
  const colors = (at, v) => { if (v === undefined) return null; if (!isObj(v)) { E(at, "색 이름과 값을 묶은 { } 여야 해요."); return null; } extra(at, v, COLOR_KEYS); for (const k of COLOR_KEYS) if (v[k] !== undefined && !hex(v[k])) E(`${at}.${k}`, `색은 #1a2b3c처럼 적어 주세요. 지금 값: ${JSON.stringify(v[k])}`); return fillColors(v, (m) => W(at, m)); };
  kit.look = { colors: colors("look.colors", L.colors) ?? fillColors({}), alt: colors("look.alt", L.alt), font: oneOf("look.font", L.font, Object.keys(FONTS), "sans"), size: range("look.size", L.size, 14, 22, 16), width: range("look.width", L.width, 560, 960, 720), shape: oneOf("look.shape", L.shape, Object.keys(SHAPES), "round"), talk: oneOf("look.talk", L.talk, TALKS, "bubble"), settings: isObj(L.settings) ? "list" : oneOf("look.settings", L.settings, SETTINGS, "list"), mark: img("look.mark", L.mark) };
  // 화면마다 새로 짓기. settings에 바로 { }를 적어도 받아 준다
  const scr = readScreens(isObj(L.settings) ? { ...(isObj(L.screens) ? L.screens : {}), settings: L.settings } : L.screens, { E, W, oneOf, img, isObj, own }); if (scr) { kit.look.screens = scr; const miss = Object.keys(SCREENS).filter((k) => !scr[k]); if (miss.length && typeof L.settings !== "string") W("look.screens", `${miss.join(", ")}이(가) 없어서 그 화면은 기본 모양이에요.`); }
  else if (L.colors && L.settings !== undefined && L.settings !== "list" && kit.by !== "견본") W("look.settings", `"${L.settings}"만 적으면 견본과 같은 설정 화면이 나와요. look.screens로 이 주제만의 화면을 지어 주세요.`);
  if (scr?.settings) for (const [k, need] of [["settings", ["badge", "mark"]], ["chat", ["face", "mark"]], ["chat", ["split", "mark"]], ["input", ["send", "mark"]], ["control", ["switch", "mark"]]]) if (scr[k]?.[need[0]] === need[1] && !kit.look.mark) W(`look.screens.${k}.${need[0]}`, "look.mark에 그림이 없어서 기본 마름모로 그려요.");
  if (isObj(L.backdrop)) { extra("look.backdrop", L.backdrop, ["image", "fit", "dim"]); kit.look.backdrop = { image: img("look.backdrop.image", L.backdrop.image), fit: oneOf("look.backdrop.fit", L.backdrop.fit, ["cover", "bottom", "tile"], "cover"), dim: range("look.backdrop.dim", L.backdrop.dim, 0, 0.95, 0.5) }; }
  if (isObj(L.fall)) { extra("look.fall", L.fall, ["image", "count", "size", "speed"]); kit.look.fall = { image: img("look.fall.image", L.fall.image), count: Math.round(range("look.fall.count", L.fall.count, 1, 16, 8)), size: range("look.fall.size", L.fall.size, 6, 48, 18), speed: oneOf("look.fall.speed", L.fall.speed, ["slow", "normal", "fast"], "slow") }; }

  // 버튼 자리·순서: 이미 있는 자리 규칙을 그대로 쓴다
  if (isObj(j.layout)) { const y = j.layout; extra("layout", y, ["hand", "order", "hide", "newChat"]); const list = { newChat: y.newChat }; for (const what of ["order", "hide"]) for (const [k, a] of Object.entries(isObj(y[what]) ? y[what] : {})) { if (!own(LISTS, k)) { E(`layout.${what}.${k}`, `없는 묶음이에요. 쓸 수 있는 것: ${Object.keys(LISTS).join(", ")}`); continue; } const all = LISTS[k].map((x) => x[0]); for (const id of Array.isArray(a) ? a : []) if (!all.includes(id)) E(`layout.${what}.${k}`, `"${id}"은(는) 없어요. 쓸 수 있는 것: ${all.join(", ")}`); else if (what === "hide" && LISTS[k].find((x) => x[0] === id)[3]?.includes("l")) W(`layout.hide.${k}`, `"${id}"은(는) 꼭 필요한 버튼이라 숨기지 않아요.`); (list[k] ??= {})[what] = a; } kit.layout = normLayout({ ...POS_PRESETS[oneOf("layout.hand", y.hand, Object.keys(POS_PRESETS), "basic")], list }); }

  // 대화에서 읽을 값, 기억해 둘 값
  for (const [k, v] of Object.entries(isObj(j.read) ? j.read : {})) { const at = `read.${k}`; if (!KEY.test(k)) { E(at, "이름은 글자로 시작하고 글자·숫자·_·-만 쓸 수 있어요."); continue; } if (!isObj(v) || !str(v.label, 40).trim()) { E(at, 'label이 필요해요. 예: { "label": "호감도", "kind": "number" }'); continue; } extra(at, v, ["label", "kind", "init"]); kit.read[k] = { label: str(v.label, 40).trim(), kind: oneOf(`${at}.kind`, v.kind, ["number", "text"], "number"), init: ["string", "number"].includes(typeof v.init) ? String(v.init).slice(0, 80) : "" }; }
  for (const [k, v] of Object.entries(isObj(j.my) ? j.my : {})) { const at = `my.${k}`; if (!KEY.test(k)) { E(at, "이름은 글자로 시작하고 글자·숫자·_·-만 쓸 수 있어요."); continue; } if (!isObj(v)) { E(at, '처음 값을 { "init": … }로 적어 주세요.'); continue; } extra(at, v, ["init", "per"]); kit.my[k] = { init: ["string", "number", "boolean"].includes(typeof v.init) ? (typeof v.init === "string" ? v.init.slice(0, 500) : v.init) : "", per: oneOf(`${at}.per`, v.per, ["chat", "all"], "chat") }; }

  // 부품
  const PATHS = { char: ["name"], user: ["name"], chat: ["name", "count", "index"], now: ["time", "date", "part", "hour"], item: ["name", "index", "count", "on", "key", "value"], last: [], var: null, read: Object.keys(kit.read), my: Object.keys(kit.my) };
  const tpl = (at, v, inList) => { const s = typeof v === "number" || typeof v === "boolean" ? String(v) : str(v, 600); for (const m of s.matchAll(/\{([^{}|]+)(?:\|[^{}]*)?\}/g)) { const [a, ...b] = m[1].trim().split("."), rest = b.join("."); if (!own(PATHS, a)) E(at, `{${m[1]}}은(는) 없는 값이에요. 쓸 수 있는 것: ${Object.keys(PATHS).join(", ")}`); else if (a === "item" && !inList) E(at, "{item.…}은 list 안에서만 쓸 수 있어요."); else if (PATHS[a]?.length && !PATHS[a].includes(rest)) E(at, `{${m[1]}}은(는) 없어요. ${a}에서 쓸 수 있는 것: ${PATHS[a].join(", ")}`); else if ((a === "read" || a === "my") && !PATHS[a].includes(rest)) E(at, `{${m[1]}}을(를) 쓰려면 ${a}에 "${rest}"을(를) 먼저 적어야 해요.`); } return s; };
  const parts = Array.isArray(j.parts) ? j.parts : [], ids = parts.map((p) => p?.id); let blocks = 0;
  const myKey = (at, k) => { if (!own(kit.my, k)) E(at, `my에 "${k}"이(가) 없어요. 먼저 my에 처음 값을 적어 주세요.`); return String(k); };
  const doing = (at, v, inList) => { const L = Array.isArray(v) ? v : [v]; if (L.length > 4) E(at, "한 번에 4가지까지 할 수 있어요."); return L.slice(0, 4).flatMap((d, i) => { const a = isObj(d) ? Object.keys(d).filter((k) => own(ACTIONS, k)) : []; if (a.length !== 1) { E(at, `할 일은 하나씩 { "open": "부품id" }처럼 적어 주세요. 쓸 수 있는 것: ${Object.keys(ACTIONS).join(", ")}`); return []; } const k = a[0], x = d[k], w = `${at}.${k}`;
    if (ACTIONS[k] === "part") { if (k === "close" && x === true) return [{ k, v: "" }]; if (!ids.includes(x)) E(w, `"${x}"이라는 부품이 없어요. 있는 부품: ${ids.join(", ")}`); return [{ k, v: String(x) }]; }
    if (ACTIONS[k] === "pair") { if (!Array.isArray(x) || x.length !== 2) { E(w, `["이름", 값]처럼 적어 주세요.`); return []; } if (k !== "setVar") myKey(w, x[0]); else if (!KEY.test(String(x[0]))) E(w, "변수 이름이 이상해요."); return [{ k, key: String(x[0]), v: tpl(w, x[1], inList) }]; }
    if (ACTIONS[k] === "key") return [{ k, key: myKey(w, x), label: str(d.label, 40) }];
    if (k === "dice") { if (!isObj(x)) { E(w, '{ "sides": 20, "key": "이름" }처럼 적어 주세요.'); return []; } return [{ k, sides: Math.round(range(`${w}.sides`, x.sides, 2, 1000, 20)), key: myKey(w, x.key) }]; }
    if (k === "look") return [{ k, v: oneOf(w, x, ["flip"], "flip") }];
    return [{ k, v: k === "dusk" ? "" : tpl(w, x, inList) }]; }); };
  const cond = (at, v, inList) => { if (v === undefined) return undefined; if (!isObj(v)) { E(at, '{ "value": "{read.호감도}", "gte": 80 }처럼 적어 주세요.'); return undefined; } const op = ["eq", "ne", "gte", "lte", "has"].filter((k) => own(v, k)); if (op.length !== 1) { E(at, "eq, ne, gte, lte, has 중 하나만 적어 주세요."); return undefined; } return { value: tpl(`${at}.value`, v.value, inList), op: op[0], to: tpl(`${at}.${op[0]}`, v[op[0]], inList) }; };
  const items = (at, v, depth, inList) => { if (!Array.isArray(v)) { E(at, "[ ] 안에 블록을 적어 주세요."); return []; } if (depth > KIT_LIMIT.depth) { E(at, `너무 깊어요. ${KIT_LIMIT.depth}겹까지예요.`); return []; } return v.map((b, i) => block(`${at}[${i}]`, b, depth, inList)).filter(Boolean); };
  function block(at, b, depth, inList) {
    if (++blocks > KIT_LIMIT.blocks) { if (blocks === KIT_LIMIT.blocks + 1) E("parts", `블록이 너무 많아요. ${KIT_LIMIT.blocks}개까지예요.`); return null; }
    if (!isObj(b) || !own(BLOCKS, b.t)) { E(at, `t가 ${JSON.stringify(b?.t)}예요. 쓸 수 있는 것: ${Object.keys(BLOCKS).join(", ")}`); return null; }
    const K = BLOCKS[b.t], o = { t: b.t }; extra(at, b, [...COMMON, ...K.map((k) => k.replace("*", ""))]); for (const k of K) if (k[0] === "*" && b[k.slice(1)] === undefined) E(at, `${b.t}에는 ${k.slice(1)}이(가) 필요해요.`);
    if (b.when !== undefined) o.when = cond(`${at}.when`, b.when, inList); if (b.grow) o.grow = true; if (b.class !== undefined) { if (SAFE_ID.test(b.class)) o.class = b.class; else E(`${at}.class`, "영어 소문자·숫자·-만 쓸 수 있어요."); }
    const T = (k, d) => (b[k] === undefined ? d : tpl(`${at}.${k}`, b[k], inList)), icon = () => { if (b.icon === undefined) return ""; if (!own(KIT_ICONS, b.icon)) { W(`${at}.icon`, `"${b.icon}" 아이콘이 없어서 별로 바꿨어요. 쓸 수 있는 것: ${Object.keys(KIT_ICONS).join(", ")}`); return "star"; } return b.icon; };
    if (b.t === "text") Object.assign(o, { text: T("text", ""), size: oneOf(`${at}.size`, b.size, ["xs", "s", "m", "l", "xl", "xxl"], "m"), weight: oneOf(`${at}.weight`, b.weight, ["normal", "bold"], "normal"), align: oneOf(`${at}.align`, b.align, ["left", "center", "right"], "left"), tone: oneOf(`${at}.tone`, b.tone, ["main", "sub", "accent"], "main"), lines: range(`${at}.lines`, b.lines, 0, 20, 0) });
    else if (b.t === "image") Object.assign(o, { image: img(`${at}.image`, b.image), height: range(`${at}.height`, b.height, 8, 400, 120), fit: oneOf(`${at}.fit`, b.fit, ["cover", "contain"], "contain"), alt: str(b.alt, 80) });
    else if (b.t === "face") Object.assign(o, { who: oneOf(`${at}.who`, b.who, ["char", "user"], "char"), size: range(`${at}.size`, b.size, 24, 240, 64) });
    else if (["bar", "hearts", "ring"].includes(b.t)) Object.assign(o, { value: T("value", "0"), max: b.t === "hearts" ? range(`${at}.max`, b.max, 1, 10, 5) : T("max", "100"), label: T("label", ""), show: b.show !== false, size: b.t === "ring" ? range(`${at}.size`, b.size, 48, 200, 88) : 0 });
    else if (b.t === "stat") Object.assign(o, { label: T("label", ""), value: T("value", "") });
    else if (b.t === "button") { Object.assign(o, { label: T("label", ""), icon: icon(), kind: oneOf(`${at}.kind`, b.kind, ["fill", "soft", "plain"], "soft"), do: b.do === undefined ? [] : doing(`${at}.do`, b.do, inList) }); if (!o.label) E(at, "버튼에는 label이 필요해요. 그림만 보이게 하려면 class로 글자를 작게 하지 말고 짧은 이름을 쓰세요."); }
    else if (b.t === "toggle") Object.assign(o, { label: T("label", ""), key: myKey(`${at}.key`, b.key) });
    else if (b.t === "step") Object.assign(o, { label: T("label", ""), key: myKey(`${at}.key`, b.key), min: range(`${at}.min`, b.min, -1e6, 1e6, 0), max: range(`${at}.max`, b.max, -1e6, 1e6, 999), by: range(`${at}.by`, b.by, 0.01, 1e5, 1) });
    else if (b.t === "pick") { const a = Array.isArray(b.options) ? b.options.filter((x) => ["string", "number"].includes(typeof x)).map((x) => String(x).slice(0, 30)) : []; if (a.length < 2 || a.length > 6) E(`${at}.options`, "2개에서 6개까지 적어 주세요."); Object.assign(o, { label: T("label", ""), key: myKey(`${at}.key`, b.key), options: a.slice(0, 6) }); }
    else if (b.t === "list") Object.assign(o, { from: oneOf(`${at}.from`, b.from, FROM, "chats"), empty: str(b.empty, 100), max: range(`${at}.max`, b.max, 1, 50, 20), items: items(`${at}.items`, b.items, depth + 1, true), do: b.do === undefined ? null : doing(`${at}.do`, b.do, true) });
    else if (b.t === "tabs") { const a = Array.isArray(b.tabs) ? b.tabs : []; if (a.length < 2 || a.length > 5) E(`${at}.tabs`, "2개에서 5개까지 적어 주세요."); Object.assign(o, { key: myKey(`${at}.key`, b.key), tabs: a.slice(0, 5).map((x, i) => ({ label: str(x?.label, 20) || `${i + 1}`, items: items(`${at}.tabs[${i}].items`, x?.items, depth + 1, inList) })) }); }
    else if (["row", "col", "grid", "card"].includes(b.t)) Object.assign(o, { items: items(`${at}.items`, b.items, depth + 1, inList), gap: oneOf(`${at}.gap`, b.gap, [0, 4, 8, 12, 16, 24], b.t === "row" ? 8 : 12), align: oneOf(`${at}.align`, b.align, ["start", "center", "end", "between"], b.t === "row" ? "center" : "start"), cols: b.t === "grid" ? Math.round(range(`${at}.cols`, b.cols, 2, 4, 2)) : 0 });
    else if (b.t === "space") o.height = range(`${at}.height`, b.height, 4, 64, 16);
    return o;
  }
  if (parts.length > KIT_LIMIT.parts) E("parts", `부품은 ${KIT_LIMIT.parts}개까지예요.`);
  const seen = {}; parts.slice(0, KIT_LIMIT.parts).forEach((p, i) => { const at = `parts[${i}]`; if (!isObj(p)) return E(at, "{ } 여야 해요."); extra(at, p, ["id", "where", "title", "icon", "size", "class", "when", "items", "corner", "do"]);
    if (!SAFE_ID.test(p.id ?? "")) return E(`${at}.id`, "영어 소문자로 된 id가 필요해요. 예: \"love\""); if (seen[p.id]) return E(`${at}.id`, `"${p.id}"이(가) 두 번 나와요.`); seen[p.id] = 1;
    const where = oneOf(`${at}.where`, p.where, Object.keys(WHERE), "right"), o = { id: p.id, where, title: tpl(`${at}.title`, p.title ?? "", false).slice(0, 80), size: oneOf(`${at}.size`, p.size, ["s", "m", "l"], "m"), icon: own(KIT_ICONS, p.icon) ? p.icon : "sparkles" }; if (p.icon !== undefined && !own(KIT_ICONS, p.icon)) W(`${at}.icon`, `"${p.icon}" 아이콘이 없어서 바꿨어요. 쓸 수 있는 것: ${Object.keys(KIT_ICONS).join(", ")}`);
    if (p.class !== undefined) { if (SAFE_ID.test(p.class)) o.class = p.class; else E(`${at}.class`, "영어 소문자·숫자·-만 쓸 수 있어요."); } if (p.when !== undefined) o.when = cond(`${at}.when`, p.when, false);
    if (["top", "left", "right", "home"].includes(where)) { if (seen[`@${where}`]) return E(at, `${WHERE[where]}에는 부품을 하나만 놓을 수 있어요. 내용을 한 부품에 모아 주세요.`); seen[`@${where}`] = 1; }
    if (["left", "right", "screen"].includes(where) && !o.title) E(`${at}.title`, "이름이 필요해요. 폰에서 여는 버튼과 창 제목에 쓰여요.");
    if (where === "float") { o.corner = oneOf(`${at}.corner`, p.corner, ["tl", "tr", "bl", "br"], "br"); o.items = []; if (!o.title) E(`${at}.title`, "버튼 이름이 필요해요."); if (p.do === undefined) E(`${at}.do`, "눌렀을 때 할 일이 필요해요."); else o.do = doing(`${at}.do`, p.do, false); if (p.items) W(at, "떠 있는 단추에는 items를 넣을 수 없어요."); } else o.items = items(`${at}.items`, p.items, 1, false);
    kit.parts.push(o); });
  const opened = new Set(); JSON.stringify(kit.parts, (k, v) => { if (isObj(v) && (v.k === "open" || v.k === "toggle")) opened.add(v.v); return v; }); for (const p of kit.parts) if (p.where === "screen" && !opened.has(p.id)) E(`parts.${p.id}`, "이 화면을 여는 버튼이 없어요. 다른 부품에 { \"open\": \"" + p.id + "\" } 버튼을 넣어 주세요.");

  if (j.css !== undefined) { if (typeof j.css !== "string") E("css", "글이어야 해요."); else { const bad = checkCss(j.css); for (const m of bad) E("css", m); if (!bad.length) { kit.css = j.css; for (const m of j.css.matchAll(/--dk-img-([\w-]+)/g)) if (!own(kit.images, m[1])) W("css", `images에 "${m[1]}" 그림이 없어요.`); } } }
  if (!L.colors && !kit.parts.length && !kit.css && !kit.layout) W("파일", "바꾸는 것이 하나도 없어요.");
  return { ok: !errors.length, errors, warns, kit: errors.length ? null : kit };
}
/** 넣기 전에 보여 줄 한눈 요약 */
const L_NAME = { album: "단추 앨범", book: "펼친 수첩", chat: "대화 목록" };
export function kitSummary(kit) {
  const n = Object.keys(kit.images).length, acts = new Set(); JSON.stringify(kit.parts, (k, v) => { if (isObj(v) && typeof v.k === "string") acts.add(v.k); return v; });
  return [kit.look.alt ? "색 두 벌" : "색과 글꼴", ...(kit.look.backdrop || kit.look.fall ? ["배경 꾸밈"] : []), ...(kit.look.screens ? ["화면마다 새로 지은 모양"] : L_NAME[kit.look.settings] ? [`설정 화면: ${L_NAME[kit.look.settings]}`] : []), ...(kit.layout ? ["버튼 자리·순서"] : []), ...kit.parts.map((p) => `${WHERE[p.where]}: ${p.title.replace(/\{[^}]*\}/g, "…") || "정보"}`), ...(n ? [`그림 ${n}장`] : []), ...(kit.css ? ["직접 쓴 꾸밈"] : []), ...(acts.has("setVar") ? ["누르면 이 채팅의 변수를 바꿔요"] : [])];
}

/* ── 모양을 리스에 저장할 CSS로 ── */
import { partsCss, kitCss } from "./risukit-view.js";
// 폰에서 옆 목록 버튼이 붙은 쪽. 보내기·＋를 사람이 화면 아무 데나 끌어다 놓았으면 null(그 자리를 지킨다)
const dockOf = (v) => { const { s, l } = normLayout(v); return [s.send, s.menu, l.send, l.menu].some((x) => typeof x === "object") ? null : typeof s.side === "string" ? s.side : "L"; };
/** 마지막 말 찾기를 가볍게(12-25 렉): 말 칸은 모두 같은 div라 첫 칸이 곧 첫 번째다. of-type은 말 하나만 바뀌어도 모든 말을 다시 센다 */
const light = (css) => css.replaceAll(".chat-message-container:first-of-type", ".chat-message-container:first-child");
/** 이 꾸미기에서 버튼이 처음 보이는 자리. 파일의 배치(place)가 정한 쪽까지 담는다 */
export function kitLayout(kit) {
  const v = normLayout(kit.layout), p = kit.look.screens?.input?.place; if (!p || p === "inside" || dockOf(kit.layout) === null) return v;
  if (p === "right" || p === "swap") { for (const d of ["s", "l"]) { v[d].menu = "R"; v[d].send = p === "swap" ? "L" : "R"; } v.s.side = "R"; } else { for (const d of ["s", "l"]) { v[d].menu = "L"; v[d].send = "R"; } if (p === "stack" || p === "wide") v.s.side = "L"; }
  return v;
}
/** 사람이 옮긴 자리(pos)를 파일의 배치와 합친다. 옮긴 버튼만 움직이고 나머지는 파일이 정한 자리에 남는다.
    글 칸 안에서 왼쪽·오른쪽을 바꿨으면 그 기기에서는 기본 배치로 바꾼다(skip) */
function movedOf(kit, pos) {
  const dock = dockOf(kit.layout); if (!pos) return { pos: kit.layout, dock, mv: null };
  const start = normLayout(kit.layout), show = kitLayout(kit), P = normLayout(pos), place = kit.look.screens?.input?.place, mv = {};
  for (const d of ["s", "l"]) {
    const diff = (k) => JSON.stringify(P[d][k]) !== JSON.stringify(show[d][k]), str = (k) => diff(k) && typeof P[d][k] === "string", free = (k) => (diff(k) && typeof P[d][k] === "object" ? P[d][k] : null);
    const skip = !!place && place !== "inside" && (str("send") || str("menu") || (d === "s" && str("side") && place !== "outside" && place !== "crown"));
    mv[d] = { skip, send: free("send"), menu: free("menu"), side: free("side") }; if (!skip) for (const k of POS_KEYS) if (!diff(k)) P[d][k] = start[d][k];
  }
  return { pos: P, dock: dock === null ? null : typeof P.s.side === "string" ? P.s.side : dock, mv };
}
export function kitSkin(kit, { alt = false, pos = null, host = "risu" } = {}) {
  const at = movedOf(kit, pos), lay = normLayout(at.pos), lift = ["s", "l"].some((d) => typeof lay[d].send === "object" || typeof lay[d].menu === "object");
  const L = kit.look, c = alt && L.alt ? L.alt : L.colors, base = buildSkin({ palette: c, size: L.size, width: L.width, pos: at.pos, host }), B = L.backdrop, S = ".risu-main-stage", BAR = ".risu-chat-input-bar", F = FONTS[L.font], r = SHAPES[L.shape];
  const talk = { bubble: "", both: ".dn-char .dn-b{justify-self:start;max-width:min(88%,600px);margin-top:4px;padding:12px 16px;border-radius:6px 20px 20px 20px;background:var(--dn-r)}.dn-char .dn-b:has(textarea){max-width:100%;width:100%}", novel: ".dn-char .dn-h{min-height:0}.dn-char .dn-a{display:none}.dn-char .dn-n{font-size:13px;letter-spacing:.06em;color:var(--dn-ac)}.dn .chattext{line-height:1.95!important}.dn-char .chattext p{text-indent:1em}.dn-user .dn-b{border-radius:0;background:none;padding:4px 0 4px 16px;border-left:2px solid var(--dn-ac)}.dn-user .chattext,.dn-user .chattext p,.dn-user .chattext strong{color:var(--risu-theme-textcolor)!important}", card: ".dn-char{margin:8px 0;padding:16px 20px;border:1px solid var(--risu-theme-borderc);border-radius:24px;background:var(--dn-c)}.dn-char .dn-t{margin-right:-8px}" }[L.talk];
  const shape = L.shape === "round" ? "" : `#app :is(.risu-field,.risu-btn,.risu-seg,.risu-seg>button,.risu-panel,.risu-list,.risu-card,.risu-chat-menu,.risu-chat-menu>div,.risu-chat-row,.risu-sidebar-popout,.risu-sidebar-popout .ico,.risu-sidebar-tabs,.risu-sidebar-tabs>button,.sidebar-avatar,.dn-a>div,.dn-b,.dn-char,.dn-t button,${BAR}>textarea,${BAR}>button,${S}>button,.rs-setting-cont-3>button,.risu-accordion-head,.bg-black\\/50>div,.grid>button){border-radius:${L.shape === "sharp" ? r : 10}px!important}`;
  const day = c.day ? 1 : 0, back = B?.image ? `.dk-back::before{content:"";position:absolute;inset:0;background:var(--dk-img-${B.image}) ${B.fit === "tile" ? "0 0/160px repeat" : B.fit === "bottom" ? "50% 100%/max(100%,900px) auto no-repeat" : "50% 50%/cover no-repeat"}}.dk-back::after{content:"";position:absolute;inset:0;background:linear-gradient(color-mix(in srgb,${c.bg} ${Math.round(B.dim * 100)}%,transparent) 60%,${c.bg} calc(100% - 90px))}` : "";
  const imgs = Object.entries(kit.images).map(([k, v]) => `--dk-img-${k}:url("${v}")`).join(";");
  // 내 말에 바탕이 깔리는가(책처럼 보이는 꾸미기는 깔지 않는다). 깔리면 그 위의 색, 아니면 화면의 색을 쓴다
  const meFrame = L.screens?.chat?.me, bare = meFrame ? meFrame === "none" : L.talk === "novel";
  const meInk = `.dn-user .chattext em{color:${bare ? c.act : c.meAct}!important}${L.talk === "novel" && !bare ? `.dn-user :is(.chattext,.chattext p,.chattext strong){color:${c.meText}!important}` : ""}`;
  const css = `${base.css}
/* ══ 꾸미기 파일: ${kit.name.replace(/[*/\\<>]/g, "")} ══ */
:root{--dk-rad:${L.shape === "sharp" ? 3 : L.shape === "soft" ? 10 : 20}px;--dk-rad2:${L.shape === "sharp" ? 2 : L.shape === "soft" ? 8 : 14}px;--dk-day:${day}${imgs ? ";" + imgs : ""}}
${F ? `:root{--risu-font-family:${F}!important}#app,#app :is(button,input,textarea,select,.chattext){font-family:${F}}` : ""}${talk}${shape}${back}
${settingsCss(L.screens?.settings ? "list" : L.settings, { c, mark: L.mark ? `var(--dk-img-${L.mark})` : "", back: B?.image && B.fit !== "tile" ? `var(--dk-img-${B.image})` : "", dim: B?.dim })}
${meInk}
${partsCss(kit)}
${L.screens ? makeCss({ ...L.screens, talk: L.talk }, { c, mark: L.mark ? `var(--dk-img-${L.mark})` : "", back: B?.image && B.fit !== "tile" ? `var(--dk-img-${B.image})` : "", dim: B?.dim, dock: at.dock, mv: at.mv, host, shade: (bg, accent = c.accent) => fillColors({ bg, accent }) }) : ""}
${mapUi(kit.css)}`;
  return { css: light(kitCss(forHost(css + (lift ? `\n#app#app ${S}>button.absolute{z-index:33!important}${host === "risu" ? `#app#app ${BAR}{z-index:32!important}` : ""}` : ""), host, kit, c, lift))), html: base.html, theme: base.theme };
}
