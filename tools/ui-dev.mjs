// UI 리뉴얼 개발 서버: 파일을 고치면 바로 다시 묶고 브라우저가 새로 고쳐진다.
// 실행: node tools/ui-dev.mjs [포트=5182] → http://localhost:5182 (?tab=memory 등으로 다른 화면)
import path from "node:path";
import { context } from "esbuild";
import { fileURLToPath } from "node:url";
import { buildKitCss } from "../ui-kit/build-css.mjs";
process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));   // 어디서 실행해도 저장소 기준
const port = Number(process.argv[2] ?? 5182), root = process.cwd();
const kitCss = { name: "kit-css", setup(b) { b.onStart(async () => { await buildKitCss(); }); } };   // Tailwind: 쓰인 클래스가 바뀌면 CSS도
const ctx = await context({
  entryPoints: { app: "tests/e2e/app.entry.js" }, bundle: true, format: "iife", platform: "browser", outdir: "tools/ui-dev/out", write: false,
  define: { __VERSION__: '"dev"', __CHANGELOG__: '""', "process.env.NODE_ENV": '"development"' },
  alias: { fflate: path.join(root, "src/vendor/fflate.js") }, loader: { ".json": "json" }, logLevel: "info", plugins: [kitCss],
});
await ctx.watch();
const { port: p } = await ctx.serve({ port, host: "127.0.0.1", servedir: "tools/ui-dev" });
console.log(`Dusk UI 개발 서버: http://localhost:${p}`);
