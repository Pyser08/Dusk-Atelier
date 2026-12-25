// 리스 꾸미기의 견본과 AI에게 줄 스킬을 플러그인에 담는다: docs/risu-skin → src/data/kitstarters.gen.js
//   쓰는 법: node tools/kitstarters.mjs   (docs/risu-skin을 고친 뒤. tests/kits.test.js가 빠뜨린 것을 잡는다)
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const D = new URL("../docs/risu-skin/", import.meta.url), NAMES = ["벚꽃-필-무렵", "모험가의-수첩", "둘만의-메신저"], rd = (f) => readFileSync(new URL(f, D), "utf8");
export const build = () => `// 자동으로 만든 파일이에요. 고치지 마세요: node tools/kitstarters.mjs\nexport const KIT_SKILL = ${JSON.stringify(rd("SKILL.md"))};\nexport const KIT_STARTERS = [\n${NAMES.map((n) => `  ${JSON.stringify(JSON.stringify(JSON.parse(rd(`examples/${n}.json`))))},`).join("\n")}\n];\n`;
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) { const t = build(); writeFileSync(new URL("../src/data/kitstarters.gen.js", import.meta.url), t); console.log(`kitstarters.gen.js ${Math.round(t.length / 1024)}KB`); }
