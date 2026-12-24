// '달' 화면 묶기: src/ui/moonui/parts/*.js(한 덩어리로 이어지는 조각)와 css/*.css를 moonui.gen.js 하나로 만든다.
//   조각들은 한 함수 안에서 이어 붙는다(서로의 이름을 그대로 쓴다). 앱과는 H(host.js) 하나로만 말한다.
//   쓰는 법: node tools/moonui.mjs   (조각이나 css를 고친 뒤)
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { transformSync } from "esbuild";
const D = new URL("../src/ui/moonui/", import.meta.url).pathname, NM = new URL("../node_modules/lucide-react/dist/esm/icons/", import.meta.url).pathname;
const part = (f) => readFileSync(`${D}parts/${f}`, "utf8"), css0 = (f) => readFileSync(`${D}css/${f}.css`, "utf8");
// 작은 글자(10~13px)는 --fu가 있으면 한 단계 커진다(구름바다). 없으면 원래 크기 그대로
const css1 = (f) => (f === "cloud" ? css0(f) : css0(f).replace(/font-size:\s*(1[0-3](?:\.\d+)?)px/g, (m, n) => `font-size:calc((${n}px + ${+(Math.max(13, +n + 1) - n).toFixed(2)}*var(--fu, 0px))*var(--fk, 1))`));
const ORDER = part("order.txt").split("\n").map((l) => l.replace(/#.*/, "").trim()).filter(Boolean), CSS = readFileSync(`${D}css/order.txt`, "utf8").split(/\s+/).filter(Boolean);
let js = ORDER.map((f) => `/* ▼ ${f} */\n${part(f)}`).join("\n");
for (let m; (m = js.match(/\/\*\{\{([\w.-]+)\}\}\*\//));) js = js.replace(m[0], () => part(m[1]));
let shell = part("shell.html");
// 아이콘: 글자 속 "이름"과 {{i:이름}}만 골라 담는다(Lucide, ISC)
const names = new Set([...shell.matchAll(/\{\{i:([\w-]+)\}\}/g), ...(js + readFileSync(`${D}finder.js`, "utf8")).matchAll(/"([a-z][a-z0-9]*(?:-[a-z0-9]+)*)"/g)].map((m) => m[1]).filter((n) => !["home", "rows", "text"].includes(n) && existsSync(`${NM}${n}.mjs`)));
const icons = [...names].sort().map((n) => {
  let t = readFileSync(`${NM}${n}.mjs`, "utf8"); const al = t.match(/^export \{ default \} from '\.\/([\w-]+\.mjs)'/); if (al) t = readFileSync(NM + al[1], "utf8");
  const m = t.match(/node: (\[[\s\S]*?\])(?:,\s*aliases|\s*\n?\};)/); if (!m) return "";
  return `<symbol id="i-${n}" viewBox="0 0 24 24">${Function("return " + m[1])().map(([g, a]) => `<${g} ${Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("")}</symbol>`;
}).join("");
shell = shell.replace(/\{\{i:([\w-]+)\}\}/g, (_, n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`).replace("{{icons}}", () => icons);
// css: @property·@keyframes는 밖에, 나머지는 .dkmw 안에서만
let css = CSS.map(css1).join("\n").replace(/#app\b/g, "#dkm"), top = "";
const cut = (re) => { for (let i; (i = css.search(re)) >= 0;) { let k = css.indexOf("{", i), n = 0, j = k; for (; j < css.length; j++) { if (css[j] === "{") n++; if (css[j] === "}" && !--n) break; } top += css.slice(i, j + 1) + "\n"; css = css.slice(0, i) + css.slice(j + 1); } };
cut(/@property\s/); cut(/@keyframes\s/);
// 옛 화면(.rb-body)을 종이 안에 담으므로, 새 화면 규칙이 그 안까지 번지지 않게 한다. 옛 화면에서도 쓰는 이름(또는 태그만)으로 끝나는 선택자에만 붙인다(세기는 그대로)
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "moonui" ? [] : walk(`${d}/${e.name}`)) : /\.jsx?$/.test(e.name) ? [`${d}/${e.name}`] : []));
const SRC = new URL("../src", import.meta.url).pathname, USED = new Set([`${SRC}/ui`, `${SRC}/ui2`].flatMap(walk).flatMap((f) => readFileSync(f, "utf8").split("\n").filter((l) => /class/i.test(l)).flatMap((l) => l.match(/[a-zA-Z][\w-]*/g) ?? [])));
const NOT = ":where(:not(.rb-body *))";
const splitSel = (s) => { const L = []; let n = 0, a = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "\\") i++; else if (c === "(" || c === "[") n++; else if (c === ")" || c === "]") n--; else if (c === "," && !n) { L.push(s.slice(a, i)); a = i + 1; } } return [...L, s.slice(a)]; };
const fence = (s) => { if (!s.includes(".dkmw") || s.includes("rb-") || s.includes(".olds")) return s; let n = 0, at = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "(" || c === "[") n++; else if (c === ")" || c === "]") n--; else if (!n && /[ >+~]/.test(c)) at = i + 1; } const last = s.slice(at), bare = last.replace(/\((?:[^()]|\([^()]*\))*\)/g, ""); if (/^\.dkmw$/.test(bare) || bare.includes("#") || (bare.match(/\.[\w-]+/g) ?? []).some((x) => !USED.has(x.slice(1)))) return s; const m = /(::[\w-]+|:(?:before|after)\b)/.exec(last), k = m ? at + m.index : s.length; return s.slice(0, k) + NOT + s.slice(k); };
const flat = transformSync(`${top}.dkmw{${css}}`, { loader: "css", target: "chrome100" }).code.replace(/^([ \t]*)([^@{}\n;][^{}@]*?)\s*\{/gm, (_, sp, sel) => `${sp}${/^(from|to|[\d.]+%)/.test(sel) ? sel : splitSel(sel).map((x) => fence(x.trim())).join(", ")} {`);
// 꾸미기 배율: 글자 크기(--fk), 모서리(--rk), 흐림(--bk), 그림자(--sk). 변수가 없으면 원래 값 그대로다. 글자는 큰 제목(27px~)과 달 그림은 빼고, 모서리는 카드 크기(12~34px)만
const deco = (s) => s.replace(/(font-size|--t[1-4]):\s*(\d+(?:\.\d+)?)px/g, (m, k, n) => (+n < 27 ? `${k}: calc(${n}px * var(--fk, 1))` : m))
  .replace(/border-radius:([^;}]*)/g, (m, v) => (v.includes("calc") ? m : "border-radius:" + v.replace(/(\d+(?:\.\d+)?)px/g, (x, n) => (+n >= 12 && +n <= 34 ? `calc(${n}px * var(--rk, 1))` : x))))
  .replace(/(?<![\w-])blur\((\d+)px\)/g, "blur(calc($1px * var(--bk, 1)))").replace(/rgba\((6, ?9, ?24|2, ?4, ?14|4, ?7, ?20), ?(0?\.\d+)\)/g, "rgba($1,calc($2 * var(--sk, 1)))");
const out = transformSync(deco(flat), { loader: "css", minify: true, target: "chrome100" }).code;
// js: 한 함수로 싸고 줄인다(이름은 그대로 두어 오류를 읽을 수 있게)
const body = `export function createMoonUI(ROOT, H) {\n${js.replace(/#app\b/g, "#dkm")}\nreturn API;\n}`;
const min = transformSync(body, { loader: "js", minifyWhitespace: true, minifySyntax: true, target: "es2022", charset: "utf8" }).code;
writeFileSync(`${D}moonui.gen.js`, `// 자동 생성(tools/moonui.mjs). 고칠 때는 parts/와 css/를 고치고 다시 만든다. 아이콘: Lucide (ISC)\nexport const SHELL = ${JSON.stringify(shell)};\nexport const MOONUI_CSS = ${JSON.stringify(out)};\n${min}`);
console.log(`moonui: 조각 ${ORDER.length}, 아이콘 ${names.size}, css ${Math.round(out.length / 1024)}KB, js ${Math.round(min.length / 1024)}KB`);
