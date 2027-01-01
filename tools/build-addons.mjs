// 애드온 빌드: addons/<id>/index.js → addons/dist/<id>.js(ESM) + addons/addons.json(버전·sha256·주소·필요 애드온).
// 코어에 이미 들어 있는 모듈(dom·kit·data/themes 등)은 애드온에 다시 넣지 않고, 실행할 때 코어가 넘겨 준 것(globalThis.__duskLib)을 쓴다.
//   → 같은 모듈 인스턴스(설정·상태 공유), 애드온 크기 작음. 코어가 넘겨줄 목록은 src/addonlib.gen.js로 만든다(코어 빌드에 들어감).
//   애드온이 새 코어 모듈을 쓰기 시작하면 addonlib.gen.js가 바뀌므로 코어도 새로 내고 그 애드온의 minCore를 올려야 한다.
// 사용: node tools/build-addons.mjs [--check]   (BRANCH=addons 기본)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { toAscii } from "./ascii.mjs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rel = (p) => path.relative(root, p).split(path.sep).join("/");
const branch = process.env.BRANCH || "addons";   // 배포 전용 브랜치(빌드 결과만 올림, tools/publish-addons.mjs)
const check = process.argv.includes("--check");
const LIB_FILE = path.join(root, "src/addonlib.gen.js");
const common = { bundle: true, write: false, logLevel: "silent", charset: "utf8", loader: { ".json": "json" }, alias: { fflate: path.join(root, "src/vendor/fflate.js") } };
const define = { __VERSION__: "globalThis.__duskVersion", __CHANGELOG__: '""' };

// 1) 코어에 들어가는 모듈 목록(addonlib.gen.js는 비우고 계산 — 예전 목록이 코어 범위를 넓히지 않게)
const emptyLib = { name: "empty-lib", setup(b) { b.onLoad({ filter: /addonlib\.gen\.js$/ }, () => ({ contents: "export const LIB = {};", loader: "js" })); } };
const coreMeta = (await build({ ...common, entryPoints: [path.join(root, "src/main.js")], format: "iife", metafile: true, define, plugins: [emptyLib] })).metafile;
// 12-14 나눠 쓰지 않는 모듈: 애드온이 저마다 품는다(본체보다 먼저 배포된 애드온이 새 본체를 요구하지 않게)
const PRIVATE = new Set(["src/engine/maincall.js", "src/data/sidecheck.js", "src/engine/importance.js", "src/engine/providerusage.js", "src/engine/answered.js", "src/engine/pricetier.js", "src/engine/pot/wiki-rewind.js", "src/data/forksplit.js", "src/engine/textlookup.js", "src/engine/celljob.js"]);
const coreSet = new Set(Object.keys(coreMeta.inputs).filter((f) => !PRIVATE.has(f)));

// 코어와 같이 써야 하는 바깥 패키지(React와 그 위 부품). 그 밖의 패키지는 예전처럼 애드온이 저마다 품는다.
const SHARED_PKG = /^(react|react-dom|motion|radix-ui|@radix-ui\/[^/]+|sonner|clsx|tailwind-merge|class-variance-authority)(\/.*)?$/;
const cjsCache = new Map();
function isCjs(file) {
  if (!cjsCache.has(file)) { const t = fs.readFileSync(path.join(root, file), "utf8"); cjsCache.set(file, !/^\s*(export|import)\s/m.test(t) && /\bmodule\.exports\b|\bexports\.[\w$]+\s*=/.test(t)); }
  return cjsCache.get(file);
}
const exportsCache = new Map();
async function exportsOf(file) {
  if (!exportsCache.has(file)) {
    const { alias: _a, ...plain } = common;
    const m = (await build({ ...plain, bundle: false, entryPoints: [path.join(root, file)], format: "esm", metafile: true, outdir: "/tmp/x" })).metafile;
    exportsCache.set(file, Object.values(m.outputs)[0].exports ?? []);
  }
  return exportsCache.get(file);
}

const src = JSON.parse(fs.readFileSync(path.join(root, "addons/addons.src.json"), "utf8"));
const dist = path.join(root, "addons/dist");
fs.mkdirSync(dist, { recursive: true });
const out = { format: 1, addons: [] }, usedLib = new Set();
// 2.2.10: 애드온 업데이트 뒤 보여 줄 패치노트(CHANGELOG.md의 그 애드온 절)
const { addonNotesFrom } = await import(new URL("../src/engine/addons.js", import.meta.url).href);
const changelogMd = fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8");
let same = true;
for (const a of src.addons) {
  const shared = new Set();
  const lib = { name: "dusk-lib", setup(b) {
    b.onResolve({ filter: /^\.\.?\// }, (args) => {
      const r = rel(path.resolve(args.resolveDir, args.path));
      // 바깥 패키지 안쪽 파일(아이콘 하나하나 등)은 나눠 쓰지 않는다 — 코어가 수천 개를 통째로 넘기게 되므로. 필요한 것만 애드온이 품는다
      return coreSet.has(r) && !r.startsWith("node_modules/") ? { path: r, namespace: "dusklib" } : undefined;
    });
    // 2.5.0 새 화면(React)을 애드온이 품게 되면서: React·아이콘 같은 바깥 패키지도 코어에 든 것은 코어 것을 쓴다.
    //   애드온이 React를 따로 품으면 코어가 그리는 화면 안에서 훅이 '다른 React'를 봐서 깨진다.
    b.onResolve({ filter: SHARED_PKG }, async (args) => {
      if (args.pluginData?.duskBare) return undefined;
      const res = await b.resolve(args.path, { resolveDir: args.resolveDir, kind: args.kind, importer: args.importer, pluginData: { duskBare: true } });
      if (res.errors.length || !res.path) return undefined;
      const r = rel(res.path);
      return coreSet.has(r) ? { path: r, namespace: "dusklib" } : undefined;
    });
    b.onLoad({ filter: /.*/, namespace: "dusklib" }, async (args) => {
      shared.add(args.path);
      if (isCjs(args.path)) return { loader: "js", contents: `const m = globalThis.__duskLib?.[${JSON.stringify(args.path)}];\nif (!m) throw new Error(${JSON.stringify(`Dusk 코어에 ${args.path}가 없어요 — Dusk를 업데이트해 주세요`)});\nmodule.exports = m.default ?? m;\n` };
      const names = await exportsOf(args.path), named = names.filter((n) => n !== "default");
      // 예전 코어에 이름이 빠져 있으면 'f0 is not a function'처럼 엉뚱하게 터지므로, 켤 때 먼저 확인해 업데이트 안내로 멈춘다
      const need = JSON.stringify(named);
      return { loader: "js", contents: `const m = globalThis.__duskLib?.[${JSON.stringify(args.path)}];\nif (!m) throw new Error(${JSON.stringify(`Dusk 코어에 ${args.path}가 없어요 — Dusk를 업데이트해 주세요`)});\n{ const gone = ${need}.filter((k) => !(k in m)); if (gone.length) throw new Error(${JSON.stringify(`Dusk 본체가 이 애드온보다 오래됐어요(${args.path}에 없는 기능: `)} + gone.slice(0, 3).join(", ") + ") — Dusk를 업데이트해 주세요"); }\n${named.length ? `export const { ${named.join(", ")} } = m;\n` : ""}${names.includes("default") ? "export default m.default;\n" : ""}` };
    });
  } };
  const r = await build({ ...common, entryPoints: [path.join(root, "addons", a.id, "index.js")], format: "esm", target: "es2022", charset: "ascii", legalComments: "none", minify: true, define: { ...define, __ADDON_VERSION__: JSON.stringify(a.version), __CACHE_VERSION__: JSON.stringify(src.addons.find((x) => x.id === "cache")?.version ?? "") }, plugins: [lib], metafile: true });
  shared.forEach((x) => usedLib.add(x));
  if (process.env.DUMP_META) fs.writeFileSync(path.join(process.env.DUMP_META, `${a.id}.json`), JSON.stringify(Object.keys(r.metafile.inputs)));
  const code = toAscii(`/* Dusk Atelier addon ${a.id} v${a.version} - source: addons/${a.id} (${a.id === "protlink" ? "GPL-3.0-or-later" : "Dusk Atelier License, see LICENSE in the repository"}) */\n` + r.outputFiles[0].text, { module: true, name: a.id });
  const file = path.join(dist, `${a.id}.js`);
  if (check) same &&= fs.existsSync(file) && fs.readFileSync(file, "utf8") === code;
  else fs.writeFileSync(file, code);
  out.addons.push({ ...a, notes: addonNotesFrom(changelogMd, a.name), url: `https://raw.githubusercontent.com/Pyser08/Dusk-Atelier/${branch}/addons/dist/${a.id}.js`, sha256: crypto.createHash("sha256").update(code, "utf8").digest("hex"), size: Buffer.byteLength(code) });
  if (!check) console.log(`${a.id} v${a.version} ${(Buffer.byteLength(code) / 1024).toFixed(1)}KB · 코어 모듈 ${shared.size}개 공유`);
}

// 2) 코어가 넘겨 줄 모듈 목록: 코어에 든 모듈 전부(2.0.0). 애드온이 나중에 새 코어 모듈을 써도 코어를 다시 내지 않아도 되게.
//    (예전: 애드온이 지금 쓰는 것만 → 새로 쓰면 옛 코어에서 "코어에 ○○가 없어요")
//    코어 진입점·이 목록 자신·바깥 패키지(node_modules)는 뺀다.
// 2.2.4: 기억 엔진은 이제 애드온 안에 들어간다(고치면 애드온만 올리면 됨). 다만 이미 깔린 예전 애드온(memory ≤0.2.16·cards ≤0.1.3)이
//   새 코어에서 자동 업데이트되기 전 한 번 켜질 때 이 모듈들을 코어에서 찾으므로, 당분간 코어도 계속 넘겨 준다(새 애드온은 쓰지 않음).
const LEGACY_LIB = ["collective", "gauge", "memoryemo", "memoryhuman", "memoryinject", "memoryinner", "memorykeys", "memorylines", "memoryplus", "memoryprompt", "memoryreconcile", "memorytrust", "regress", "embed"].map((n) => `src/engine/${n}.js`);
// 11-23 장기기억 화면 공통 등을 코어에서 뺐다 — 이미 배포된 장기기억(0.3.50 이하)이 새 코어에서도 켜지게 계속 넘겨 준다(코어 화면은 쓰지 않음)
const LEGACY_LIB_FULL = ["src/ui/screens/memory/common.js", "src/ui/screens/memory/username.js", "src/ui/screens/memory/chatload.js", "src/data/memorystore.js", "src/data/memorybutton.js",
  // 2.5.0 새 기억 홈·위키 화면을 장기기억 애드온으로 옮기며 코어에서 빠진 것들 — 시험판 장기기억(1.5.5)이 새 코어에서 한 번 켜질 때 찾으므로 당분간 넘겨 준다
  "src/engine/bodyshape.js", "src/engine/humanitems.js", "src/engine/memoryuser.js", "src/engine/relmap.js"];
// src 밖(ui-kit·node_modules)도 넘길 수 있게: src/addonlib.gen.js 기준 상대 경로
const libPath = (f) => { const r = path.posix.relative("src", f); return r.startsWith(".") ? r : "./" + r; };
const libs = [...new Set([...LEGACY_LIB, ...LEGACY_LIB_FULL, ...usedLib, ...[...coreSet].filter((f) => /^src\//.test(f) && /\.(js|ts)$/.test(f) && !/^src\/(main\.js|addonlib\.gen\.js)$/.test(f))])].sort();
const libCode = `// 자동 생성(node tools/build-addons.mjs) — 고치지 마세요. 애드온이 쓰는 코어 모듈을 이름으로 넘겨 준다.\n${libs.map((f, i) => `import * as m${i} from ${JSON.stringify(libPath(f))};`).join("\n")}\nexport const LIB = {\n${libs.map((f, i) => `  ${JSON.stringify(f)}: m${i}`).join(",\n")}\n};\n`;
const json = JSON.stringify(out, null, 2) + "\n", mf = path.join(root, "addons/addons.json");
// 12-20 애드온 시험판 목록(개발자 설정 '애드온 시험판 받기'): 같은 빌드를 리뉴얼 브랜치 주소로. 배포 목록(addons.json)은 그대로
const TEST_BRANCH = process.env.TEST_BRANCH || "feat/ui-renewal";
const testJson = JSON.stringify({ ...out, addons: out.addons.map((a) => ({ ...a, url: a.url.replace(`/${branch}/addons/dist/`, `/${TEST_BRANCH}/addons/dist/`) })) }, null, 2) + "\n", tf = path.join(root, "addons/test.json");
if (check) {
  same &&= fs.existsSync(mf) && fs.readFileSync(mf, "utf8") === json && fs.existsSync(tf) && fs.readFileSync(tf, "utf8") === testJson && fs.existsSync(LIB_FILE) && fs.readFileSync(LIB_FILE, "utf8") === libCode;
  console.log(same ? "애드온 동일함" : "애드온 다름 — node tools/build-addons.mjs 후 npm run build");
  process.exit(same ? 0 : 1);
}
const libChanged = !fs.existsSync(LIB_FILE) || fs.readFileSync(LIB_FILE, "utf8") !== libCode;
fs.writeFileSync(mf, json);
fs.writeFileSync(tf, testJson);
fs.writeFileSync(LIB_FILE, libCode);
if (libChanged) console.log(`코어가 넘겨 줄 모듈이 바뀌었어요(${libs.length}개) → npm run build로 코어도 다시 빌드하고, 새 모듈을 쓰는 애드온의 minCore를 올려 주세요.`);
