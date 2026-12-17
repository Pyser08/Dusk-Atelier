// tokens.css + 쓰인 클래스 → ui-kit/tokens.gen.js (Tailwind v4). 빌드 때 자동, 따로: node ui-kit/build-css.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile, optimize } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
const dir = path.dirname(fileURLToPath(import.meta.url));
export async function buildKitCss() {
  const file = path.join(dir, "tokens.css");
  const c = await compile(fs.readFileSync(file, "utf8"), { base: dir, onDependency() {} });
  const scanner = new Scanner({ sources: c.sources });
  const css = optimize(c.build(scanner.scan()), { minify: true }).code;
  const out = `// 자동 생성(ui-kit/build-css.mjs) — 고치지 말고 tokens.css를 고치세요.\nexport default ${JSON.stringify(css)};\n`;
  const dst = path.join(dir, "tokens.gen.js");
  if (!fs.existsSync(dst) || fs.readFileSync(dst, "utf8") !== out) fs.writeFileSync(dst, out);
  return css.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`부품 CSS ${(await buildKitCss() / 1024).toFixed(1)} KB`);
