// '달' 화면 묶기: src/ui/moonui/parts/*.js(한 덩어리로 이어지는 조각)와 css/*.css를 moonui.gen.js 하나로 만든다.
//   조각들은 한 함수 안에서 이어 붙는다(서로의 이름을 그대로 쓴다). 앱과는 H(host.js) 하나로만 말한다.
//   쓰는 법: node tools/moonui.mjs   (조각이나 css를 고친 뒤)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { transformSync } from "esbuild";
const D = new URL("../src/ui/moonui/", import.meta.url).pathname, NM = new URL("../node_modules/lucide-react/dist/esm/icons/", import.meta.url).pathname;
const part = (f) => readFileSync(`${D}parts/${f}`, "utf8"), css1 = (f) => readFileSync(`${D}css/${f}.css`, "utf8");
const ORDER = part("order.txt").split("\n").map((l) => l.replace(/#.*/, "").trim()).filter(Boolean), CSS = readFileSync(`${D}css/order.txt`, "utf8").split(/\s+/).filter(Boolean);
let js = ORDER.map((f) => `/* ▼ ${f} */\n${part(f)}`).join("\n");
for (let m; (m = js.match(/\/\*\{\{([\w.-]+)\}\}\*\//));) js = js.replace(m[0], () => part(m[1]));
let shell = part("shell.html");
// 아이콘: 글자 속 "이름"과 {{i:이름}}만 골라 담는다(Lucide, ISC)
const names = new Set([...shell.matchAll(/\{\{i:([\w-]+)\}\}/g), ...js.matchAll(/"([a-z][a-z0-9]*(?:-[a-z0-9]+)*)"/g)].map((m) => m[1]).filter((n) => !["home", "rows", "text"].includes(n) && existsSync(`${NM}${n}.mjs`)));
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
const out = transformSync(`${top}.dkmw{${css}}`, { loader: "css", minify: true, target: "chrome100" }).code;
// js: 한 함수로 싸고 줄인다(이름은 그대로 두어 오류를 읽을 수 있게)
const body = `export function createMoonUI(ROOT, H) {\n${js.replace(/#app\b/g, "#dkm")}\nreturn API;\n}`;
const min = transformSync(body, { loader: "js", minifyWhitespace: true, minifySyntax: true, target: "es2022", charset: "utf8" }).code;
writeFileSync(`${D}moonui.gen.js`, `// 자동 생성(tools/moonui.mjs). 고칠 때는 parts/와 css/를 고치고 다시 만든다. 아이콘: Lucide (ISC)\nexport const SHELL = ${JSON.stringify(shell)};\nexport const MOONUI_CSS = ${JSON.stringify(out)};\n${min}`);
console.log(`moonui: 조각 ${ORDER.length}, 아이콘 ${names.size}, css ${Math.round(out.length / 1024)}KB, js ${Math.round(min.length / 1024)}KB`);
