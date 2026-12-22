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
  // sonner(알림)는 자기 CSS를 document.head에 넣는데, 우리 화면은 Shadow DOM이라 거기 CSS가 닿지 않아
  // 리스 안에서 알림이 모양 없이 글자만 떴다(12-20) → 그림자 안 CSS에 함께 싣는다.
  const sonner = fs.readFileSync(path.join(dir, "../node_modules/sonner/dist/styles.css"), "utf8");
  const css = optimize(c.build(scanner.scan()) + "\n" + sonner, { minify: true }).code;
  const out = `// 자동 생성(ui-kit/build-css.mjs) — 고치지 말고 tokens.css를 고치세요.\nexport default ${JSON.stringify(css)};\n`;
  const dst = path.join(dir, "tokens.gen.js");
  if (!fs.existsSync(dst) || fs.readFileSync(dst, "utf8") !== out) fs.writeFileSync(dst, out);
  return css.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`부품 CSS ${(await buildKitCss() / 1024).toFixed(1)} KB`);
