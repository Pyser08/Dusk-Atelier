// 코어 애드온을 배포할 모양으로 담는다(2.8.2). 빌드는 build.mjs(addons/core.js·core.json), 올리기는 publish-addons.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createHash, createPrivateKey, createPublicKey, sign } from "node:crypto";
import { CORE_KEYS, coreMessage, verifyDigest } from "../src/boot/sign.js";
import { coreMark, parseCoreEntry } from "../src/boot/coreaddon.js";
import { cmpVer } from "../src/engine/addons.js";
export { coreMark };
export const KEEP = 2;   // 배포 브랜치에 남길 코어 수(옛 목록을 가진 기기가 아직 받을 수 있게). 모듈(.mjs)은 지금 것만 — 브랜치가 45MB를 넘으면 안 된다

/** 코어 코드 + core.json → { gz, entry }. entry는 애드온 목록의 core 칸(서명 포함) */
export function packCore(code, info, sign = coreSigner()) {
  if (/[^\x00-\x7f]/.test(code)) throw new Error("코어에 ASCII가 아닌 글자가 있어요");
  if (!code.startsWith(coreMark(info.version)) || code.length !== info.size || createHash("sha256").update(code).digest("hex") !== info.sha256) throw new Error("addons/core.js와 core.json이 서로 달라요 — npm run build를 다시 해 주세요");
  const gz = zlib.gzipSync(code, { level: 9 });
  const entry = sign({ version: info.version, sha256: info.sha256, file: `core-${info.version}-${info.sha256.slice(0, 12)}.gz`, size: info.size, gz: gz.length, loader: info.loader });
  if (!parseCoreEntry(JSON.stringify({ core: entry }))) throw new Error("만든 목록을 시작점이 읽지 못해요");
  return { gz, entry };
}
/** 배포 폴더(addons/dist)에 코어를 놓고 목록에 넣을 줄을 돌려준다. old: 전에 올라가 있던 파일들 { 이름: 내용 }, pub: 전에 올라가 있던 줄 */
export function placeCore(dist, code, info, { old = {}, pub = null, sign, keys, pem } = {}) {
  if (pub && cmpVer(pub.version, info.version) > 0) throw new Error(`이미 더 새 코어(v${pub.version})가 올라가 있어요`);
  // 버전이 그대로면 올라가 있는 것을 둔다(다른 애드온과 같은 규칙). 이때는 서명 열쇠가 없어도 된다
  const held = pub?.version === info.version && signedOk(pub, keys) && !!old[pub.file];
  const { gz, entry } = held ? { gz: old[pub.file], entry: pub } : packCore(code, info, sign ?? coreSigner(pem ? { pem } : {}));
  const ver = (f) => f.split("-")[1], prev = Object.keys(old).filter((f) => f.endsWith(".gz") && f !== entry.file).sort((a, b) => cmpVer(ver(b), ver(a))).slice(0, KEEP - 1);
  for (const f of prev) fs.writeFileSync(path.join(dist, f), old[f]);
  fs.writeFileSync(path.join(dist, entry.file), gz);
  fs.writeFileSync(path.join(dist, entry.file.replace(/\.gz$/, ".mjs")), `export default ${JSON.stringify(gz.toString("base64"))};\n`);
  return { entry, held, changed: held && pub.sha256 !== info.sha256 };
}

// ── 서명 ── 열쇠는 저장소 밖에 있다(만들기: tools/core-key.mjs)
export const KEY_FILE = process.env.DUSK_CORE_KEY_FILE || path.join(os.homedir(), ".dusk", "core-sign.pem");
/** 개인 열쇠 → 시작점에 적는 공개 열쇠 모양(x·y 16진수) */
export function publicHex(key) { const { x, y } = createPublicKey(key).export({ format: "jwk" }); return [x, y].map((v) => Buffer.from(v, "base64url").toString("hex").padStart(64, "0")).join(""); }
/** 시작점과 같은 계산으로 서명을 확인한다 */
export const signedOk = (m, keys = CORE_KEYS) => keys.some((k) => verifyDigest(createHash("sha256").update(coreMessage(m)).digest("hex"), m.sig, k));
/** 목록에 서명을 붙이는 함수. 시작점이 모르는 열쇠면 올려도 아무도 받지 못하니 여기서 멈춘다 */
export function coreSigner({ pem = process.env.DUSK_CORE_KEY || (fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, "utf8") : ""), keys = CORE_KEYS } = {}) {
  if (!pem) throw new Error(`코어 서명 열쇠가 없어요 — ${KEY_FILE}에 두거나, 깃허브에서는 저장소 비밀값 DUSK_CORE_KEY를 넣어 주세요`);
  let key; try { key = createPrivateKey(pem); } catch { throw new Error("코어 서명 열쇠를 읽지 못했어요"); }   // 원래 오류에는 열쇠 조각이 섞일 수 있어 옮기지 않는다
  if (key.asymmetricKeyDetails?.namedCurve !== "prime256v1" || !keys.includes(publicHex(key))) throw new Error("이 열쇠는 시작점(src/boot/sign.js의 CORE_KEYS)이 아는 열쇠가 아니에요");
  return (m) => {
    const out = { ...m, sig: sign("sha256", Buffer.from(coreMessage(m)), { key, dsaEncoding: "ieee-p1363" }).toString("hex") };
    if (!signedOk(out, keys)) throw new Error("만든 서명을 시작점이 받아들이지 않아요");
    return out;
  };
}
