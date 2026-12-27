// 본체 자동 업데이트의 서명 열쇠(2.8.0). 열쇠는 저장소에 넣지 않는다: 이 컴퓨터의 ~/.dusk/core-sign.pem 또는 환경변수 DUSK_CORE_KEY(깃허브 배포용).
//   node tools/core-key.mjs new     새로 만든다(이미 있으면 멈춘다). 화면에는 공개 열쇠만 나온다 → src/boot/sign.js의 CORE_KEYS에 넣는다
//   node tools/core-key.mjs check   지금 열쇠로 서명하면 시작점이 받아들이는지 확인한다(배포 맨 처음에 부른다)
// 잃어버리면 그 뒤로는 자동 업데이트를 낼 수 없고, 새 열쇠를 넣은 설치 파일을 모두가 + 버튼으로 받아야 한다. 꼭 다른 곳에도 보관한다.
import fs from "node:fs";
import path from "node:path";
import { generateKeyPairSync } from "node:crypto";
import { KEY_FILE, coreSigner, publicHex } from "./corefile.mjs";

const cmd = process.argv[2];
if (cmd === "new") {
  if (fs.existsSync(KEY_FILE)) { console.error(`이미 있어요: ${KEY_FILE}`); process.exit(1); }
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true, mode: 0o700 });
  fs.writeFileSync(KEY_FILE, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600, flag: "wx" });
  console.log(`만들었어요: ${KEY_FILE}\n공개 열쇠: ${publicHex(privateKey)}`);
} else if (cmd === "check") {
  try { coreSigner()({ version: "0.0.0", sha256: "0".repeat(64), size: 1, gz: 1, loader: 1 }); console.log("서명 열쇠 확인됨"); } catch (e) { console.error(`✘ ${e.message}`); process.exit(1); }
} else { console.error("쓰는 법: node tools/core-key.mjs new | check"); process.exit(1); }
