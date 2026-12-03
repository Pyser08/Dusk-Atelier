// 목업용 시험 앱 빌드: tests/e2e/app.entry.js(가짜 RisuAI + 실제 Dusk 앱)를 docs/mockups/_app/app.js로 묶는다.
// 쓰는 곳: docs/mockups/_app/memory-new.html (실제 앱을 띄운 뒤 장기기억 본문만 새 안으로 바꿔 끼우는 목업)
// 실행: node tools/mockup-app.mjs  →  python3 -m http.server 5181 --directory docs  →  http://localhost:5181/mockups/_app/memory-new.html
import { build } from "esbuild";

await build({
  entryPoints: ["tests/e2e/app.entry.js"],
  bundle: true,
  outfile: "docs/mockups/_app/app.js",
  format: "iife",
  platform: "browser",
  logLevel: "error",
  define: { __VERSION__: '"mockup"', __CHANGELOG__: '""' },
  alias: { fflate: process.cwd() + "/src/vendor/fflate.js" },
  loader: { ".json": "json" },
});
console.log("docs/mockups/_app/app.js 만듦");
