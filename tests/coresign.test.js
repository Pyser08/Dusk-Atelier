// 본체 서명 확인(2.8.0): src/boot/sign.js를 OpenSSL(node:crypto)과 견준다. 시작점은 나간 뒤 못 고치므로 여기서 넉넉히 본다
import test from "node:test";
import assert from "node:assert/strict";
import { createECDH, createHash, createPublicKey, generateKeyPairSync, randomBytes, sign, verify } from "node:crypto";
import { CORE_KEYS, coreMessage, signedBy, verifyDigest } from "../src/boot/sign.js";
import { coreSigner, publicHex, signedOk } from "../tools/corefile.mjs";

const N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n, P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn;
const sha = (t) => createHash("sha256").update(t).digest("hex"), hex = (n) => n.toString(16).padStart(64, "0");
const pair = (curve = "P-256") => generateKeyPairSync("ec", { namedCurve: curve }), sigOf = (t, key) => sign("sha256", Buffer.from(t), { key, dsaEncoding: "ieee-p1363" }).toString("hex");
const pem = (k) => k.export({ type: "pkcs8", format: "pem" });
const openssl = (pub) => { try { const key = createPublicKey({ key: { kty: "EC", crv: "P-256", x: Buffer.from(pub.slice(0, 64), "hex").toString("base64url"), y: Buffer.from(pub.slice(64), "hex").toString("base64url") }, format: "jwk" }); return key; } catch { return null; } };

test("맞는 서명은 모두 받고, 한 비트라도 다르면 모두 버린다(OpenSSL과 같은 답)", () => {
  for (let i = 0; i < 40; i++) {
    const { privateKey, publicKey } = pair(), pub = publicHex(privateKey), text = randomBytes(1 + i * 7).toString("hex"), sig = sigOf(text, privateKey), d = sha(text);
    assert.equal(verifyDigest(d, sig, pub), true);
    const flip = (h) => { const b = Buffer.from(h, "hex"), at = randomBytes(1)[0] % b.length; b[at] ^= 1 << (randomBytes(1)[0] % 8); return b.toString("hex"); };
    const bad = flip(sig), other = `${text}x`;
    assert.equal(verifyDigest(d, bad, pub), verify("sha256", Buffer.from(text), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(bad, "hex"))); assert.equal(verifyDigest(d, bad, pub), false);
    assert.equal(verifyDigest(sha(other), sig, pub), false); assert.equal(verifyDigest(flip(d), sig, pub), false); assert.equal(verifyDigest(d, sig, flip(pub)), false); assert.equal(verifyDigest(d, sig, publicHex(pair().privateKey)), false);
    // 같은 서명의 다른 표기(n-s)는 수학으로는 맞는 서명이다: OpenSSL과 같은 답이어야 한다
    const alt = sig.slice(0, 64) + hex(N - BigInt(`0x${sig.slice(64)}`)); assert.equal(verifyDigest(d, alt, pub), verify("sha256", Buffer.from(text), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(alt, "hex")));
  }
});
test("널리 쓰는 시험값(RFC 6979 A.2.5)", () => {
  const pub = "60fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299";
  assert.equal(verifyDigest(sha("sample"), "efd48b2aacb6a8fd1140dd9cd45e81d69d2c877b56aaf991c34d0ea84eaf3716f7cb1c942d657c41d436c7a1b6e29f65f3e900dbb9aff4064dc4ab2f843acda8", pub), true);
  assert.equal(verifyDigest(sha("test"), "f1abb023518351cd71d881567b1ea663ed3efcf6c5132b354f28d3b0b7d38367019f4113742a2b14bd25926b49c649155f267e60d3814b4c0cc84250e46f0083", pub), true);
  assert.equal(verifyDigest(sha("test"), "efd48b2aacb6a8fd1140dd9cd45e81d69d2c877b56aaf991c34d0ea84eaf3716f7cb1c942d657c41d436c7a1b6e29f65f3e900dbb9aff4064dc4ab2f843acda8", pub), false);
});
test("이상한 값은 계산하기 전에 버린다", () => {
  const { privateKey } = pair(), pub = publicHex(privateKey), d = sha("a"), sig = sigOf("a", privateKey), r = sig.slice(0, 64), s = sig.slice(64);
  for (const v of ["0".repeat(128), "0".repeat(64) + s, r + "0".repeat(64), hex(N) + s, r + hex(N), "f".repeat(128), hex(BigInt(`0x${r}`) + N > 2n ** 256n - 1n ? N : BigInt(`0x${r}`) + N) + s, sig.slice(2), `${sig}00`, sig.toUpperCase().replace(/^\d*$/, "A"), "", null, undefined, 7, {}, [sig]]) assert.equal(verifyDigest(d, v, pub), false, String(v));
  for (const k of ["0".repeat(128), hex(P) + pub.slice(64), pub.slice(0, 64) + hex(P - 1n), pub.slice(64) + pub.slice(0, 64), "", null, undefined, [pub]]) assert.equal(verifyDigest(d, sig, k), false, String(k));
  for (const x of ["", null, undefined, d.slice(2), 1]) assert.equal(verifyDigest(x, sig, pub), false);
  // 공개 열쇠가 기준점과 같거나 반대여도(더하기의 특별한 경우) 맞는 서명을 받는다
  for (const k of [1n, N - 1n, 2n]) { const j = pair().privateKey.export({ format: "jwk" }), g = scalar(k); const key = { key: { ...j, d: Buffer.from(hex(k), "hex").toString("base64url"), x: g.x, y: g.y }, format: "jwk" }; const z = sign("sha256", Buffer.from("a"), { ...key, dsaEncoding: "ieee-p1363" }).toString("hex"); assert.equal(verifyDigest(d, z, [g.x, g.y].map((v) => Buffer.from(v, "base64url").toString("hex")).join("")), true, String(k)); }
});
function scalar(k) { const e = createECDH("prime256v1"); e.setPrivateKey(Buffer.from(hex(k), "hex")); const b = e.getPublicKey(); return { x: b.subarray(1, 33).toString("base64url"), y: b.subarray(33).toString("base64url") }; }

test("목록의 값이 하나라도 바뀌면 서명이 깨진다", async () => {
  const { privateKey } = pair(), pub = publicHex(privateKey), m = coreSigner({ pem: pem(privateKey), keys: [pub] })({ version: "2.8.1", sha256: "a".repeat(64), file: "f", size: 10, gz: 5, loader: 1 });
  assert.equal(await signedBy(m, [pub]), true); assert.equal(await signedBy(m, [publicHex(pair().privateKey), pub]), true); assert.equal(await signedBy(m, []), false); assert.equal(signedOk(m, [pub]), true);
  for (const o of [{ version: "2.9.0" }, { sha256: "b".repeat(64) }, { size: 11 }, { gz: 6 }, { loader: 2 }, { sig: undefined }, { sig: "" }]) assert.equal(await signedBy({ ...m, ...o }, [pub]), false, JSON.stringify(o));
  assert.match(coreMessage(m), /^dusk-core-v1\n2\.8\.1\n/);
});
test("올리는 쪽: 열쇠가 없거나 시작점이 모르는 열쇠면 멈추고, 오류에 열쇠를 싣지 않는다", () => {
  const a = pair().privateKey, p = pem(a); assert.throws(() => coreSigner({ pem: "" }), /열쇠가 없어요/); assert.throws(() => coreSigner({ pem: p, keys: [publicHex(pair().privateKey)] }), /아는 열쇠가 아니에요/);
  const k = pem(pair("P-384").privateKey); assert.throws(() => coreSigner({ pem: k, keys: [] }), /아는 열쇠가 아니에요/);
  try { coreSigner({ pem: p.replace("MIG", "XXX") }); assert.fail(); } catch (e) { assert.match(e.message, /읽지 못했어요/); assert.equal(e.message.includes(p.split("\n")[1].slice(5, 20)), false); }
});
test("시작점에 적힌 공개 열쇠는 진짜 P-256 열쇠다", () => {
  assert.ok(CORE_KEYS.length >= 1); for (const k of CORE_KEYS) { assert.match(k, /^[0-9a-f]{128}$/); assert.ok(openssl(k), "OpenSSL이 읽는다"); assert.equal(verifyDigest(sha("a"), sigOf("a", pair().privateKey), k), false); }
});
