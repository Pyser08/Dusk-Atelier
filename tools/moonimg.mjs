// '달' 화면이 쓰는 그림 묶기: node tools/moonimg.mjs <그림 폴더>  → src/ui/moonui/img.gen.js
//   icon 로고, paint·wave 루네, nph·npc 새 화면 사진, oph… 이전 화면 사진(시작 안내에서 고를 때)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const from = process.argv[2], site = new URL("../docs/site/assets/img/", import.meta.url).pathname, uri = (f) => `data:image/webp;base64,${readFileSync(f).toString("base64")}`;
const L = { icon: site + "icon.webp", paint: site + "spot-screen.webp", wave: site + "closing.webp", ...Object.fromEntries([0, 1, 2, 3, 4].map((k) => ["ph" + k, `${from}/il${k}.webp`])), ...Object.fromEntries(["nph", "npc", "oph", "oph2", "opc", "opc2"].map((k) => [k, `${from}/${k}.webp`])) };
writeFileSync(new URL("../src/ui/moonui/img.gen.js", import.meta.url), `// 자동 생성(tools/moonimg.mjs)\nexport const IMG = {\n${Object.entries(L).filter(([, f]) => existsSync(f)).map(([k, f]) => `  ${k}: "${uri(f)}",`).join("\n")}\n};\n`);
