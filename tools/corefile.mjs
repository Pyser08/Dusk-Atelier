// dusk_atelier.js 안에서 본체만 가르는 표시(2.8.0). build.mjs가 붙이고 publish-core.mjs가 꺼낸다.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, createPrivateKey, createPublicKey, sign } from "node:crypto";
import { CORE_KEYS, coreMessage, verifyDigest } from "../src/boot/sign.js";
export { coreMark } from "../src/boot/coreupdate.js";
import { coreMark } from "../src/boot/coreupdate.js";
export const CORE_END = "\n/*dusk-core-end*/\n";
/** 빌드 파일 → 본체 글. 표시가 하나씩이 아니면 멈춘다 */
export function coreOf(file, version) {
  const a = file.split(coreMark(version)), b = file.split(CORE_END);
  if (a.length !== 2 || b.length !== 2) throw new Error(`dusk_atelier.js에서 본체 v${version}을(를) 찾지 못했어요 — npm run build를 다시 해 주세요`);
  return file.slice(a[0].length, b[0].length);
}

// ── 서명 ── 열쇠는 저장소 밖에 있다(만들기: tools/core-key.mjs)
export const KEY_FILE = process.env.DUSK_CORE_KEY_FILE || path.join(os.homedir(), ".dusk", "core-sign.pem");
/** 개인 열쇠 → 시작점에 적는 공개 열쇠 모양(x·y 16진수) */
export function publicHex(key) { const { x, y } = createPublicKey(key).export({ format: "jwk" }); return [x, y].map((v) => Buffer.from(v, "base64url").toString("hex").padStart(64, "0")).join(""); }
/** 시작점과 같은 계산으로 서명을 확인한다 */
export const signedOk = (m, keys = CORE_KEYS) => keys.some((k) => verifyDigest(createHash("sha256").update(coreMessage(m)).digest("hex"), m.sig, k));
/** 목록에 서명을 붙이는 함수. 시작점이 모르는 열쇠면 올려도 아무도 받지 못하니 여기서 멈춘다 */
export function coreSigner({ pem = process.env.DUSK_CORE_KEY || (fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, "utf8") : ""), keys = CORE_KEYS } = {}) {
  if (!pem) throw new Error(`본체 서명 열쇠가 없어요 — ${KEY_FILE}에 두거나, 깃허브에서는 저장소 비밀값 DUSK_CORE_KEY를 넣어 주세요`);
  let key; try { key = createPrivateKey(pem); } catch { throw new Error("본체 서명 열쇠를 읽지 못했어요"); }   // 원래 오류에는 열쇠 조각이 섞일 수 있어 옮기지 않는다
  if (key.asymmetricKeyDetails?.namedCurve !== "prime256v1" || !keys.includes(publicHex(key))) throw new Error("이 열쇠는 시작점(src/boot/sign.js의 CORE_KEYS)이 아는 열쇠가 아니에요");
  return (m) => {
    const out = { ...m, sig: sign("sha256", Buffer.from(coreMessage(m)), { key, dsaEncoding: "ieee-p1363" }).toString("hex") };
    if (!signedOk(out, keys)) throw new Error("만든 서명을 시작점이 받아들이지 않아요");
    return out;
  };
}
