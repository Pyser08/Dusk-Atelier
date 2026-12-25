// 리스 꾸미기 애드온 한 파일 만들기: addons/risuskin/index.js → test-addons/risu-skin-<버전>.dka (배포 목록에는 넣지 않는다)
// 꾸미기 모듈은 애드온이 품고, 그 밖의 본체 모듈(알림·대화 창·스텔스 등)은 본체가 넘겨준 것(globalThis.__duskLib)을 쓴다.
// 사용: node tools/build-kit-addon.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), rel = (p) => path.relative(root, p).split(path.sep).join("/");
const VERSION = "0.1.5", CORE = "2.7.3";
const OWN = /^src\/data\/(kitlive|kitstore|kitstarters\.gen|risukit[\w-]*|risuskin[\w-]*)\.js$/;
const LIB = new Set([...fs.readFileSync(path.join(root, "src/addonlib.gen.js"), "utf8").matchAll(/^ {2}"([^"]+)": m\d+/gm)].map((m) => m[1])), shared = new Set();
const lib = { name: "dusk-lib", setup(b) {
  b.onResolve({ filter: /^\.\.?\// }, (a) => { const r = rel(path.resolve(a.resolveDir, a.path)); return !OWN.test(r) && LIB.has(r) ? { path: r, namespace: "dusklib" } : undefined; });
  b.onLoad({ filter: /.*/, namespace: "dusklib" }, async (a) => {
    shared.add(a.path); const m = (await build({ bundle: false, write: false, entryPoints: [path.join(root, a.path)], format: "esm", metafile: true, outdir: "/tmp/x", logLevel: "silent" })).metafile, names = Object.values(m.outputs)[0].exports.filter((n) => n !== "default");
    return { loader: "js", contents: `const m = globalThis.__duskLib?.[${JSON.stringify(a.path)}];\nif (!m) throw new Error("Dusk 본체를 업데이트해 주세요 (${a.path})");\nexport const { ${names.join(", ")} } = m;\n` };
  });
} };
const r = await build({ entryPoints: [path.join(root, "addons/risuskin/index.js")], bundle: true, write: false, format: "esm", target: "es2022", charset: "utf8", legalComments: "none", minify: true, logLevel: "error", plugins: [lib], metafile: true });
const meta = { id: "risu-skin", name: "리스 꾸미기 (새 버전 미리 써 보기)", version: VERSION, desc: "새 리스 꾸미기를 먼저 써 봐요. 포켓리스와 리스바드에서도 돼요. 끄면 원래 꾸미기로 돌아가요.", author: "Dusk Atelier", minCore: CORE };
const code = `// Dusk Atelier 커스텀 애드온: ${meta.name} v${VERSION} (Dusk Atelier 라이선스). 아이콘: Lucide (ISC License, Copyright (c) Lucide Contributors)\nexport const meta = ${JSON.stringify(meta)};\n` + r.outputFiles[0].text;
fs.mkdirSync(path.join(root, "test-addons"), { recursive: true }); const out = path.join(root, `test-addons/risu-skin-${VERSION}.dka`); fs.writeFileSync(out, code);
console.log(`${rel(out)} (${(Buffer.byteLength(code) / 1024).toFixed(0)}KB) · 품은 것 ${Object.keys(r.metafile.inputs).filter((f) => OWN.test(f)).length}개 · 본체 것 ${[...shared].join(", ")}`);
