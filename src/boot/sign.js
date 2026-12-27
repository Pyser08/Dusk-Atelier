// 새 본체가 정말 우리가 올린 것인지 서명으로 확인한다(2.8.0). 받는 길(허브·깃허브)이 뚫려도 열쇠 없이는 켜지는 본체를 만들 수 없다.
// 방식은 ECDSA P-256 + SHA-256. 브라우저의 crypto.subtle은 http 주소로 여는 서버형 리스에서 막혀 있어 확인하는 쪽만 직접 계산한다(비밀을 다루지 않는다).
// 서명하는 쪽은 tools/corefile.mjs, 열쇠 만들기는 tools/core-key.mjs. 시험은 OpenSSL과 견준다(tests/coresign.test.js).
// 여기는 시작점이라 나간 뒤에는 리스의 + 버튼으로만 바뀐다. 열쇠를 바꾸면 LOADER도 올려야 한다.
import { sha256 } from "../engine/hash.js";

/** 공개 열쇠(x·y를 이어 붙인 16진수). 여럿이면 그중 하나로 서명하면 된다 */
export const CORE_KEYS = ["14e0e671320a4aa6dfa535470e783435d7e55df819915ef3e5196fb8b0d89e6ab7b2dd3582a328098f34ab0e0606a2d480dec0eb267bae3599603636e80c2f02"];
/** 서명하는 글: 켜질 코드를 정하는 값 전부. 맨 앞 이름은 다른 데 쓴 서명을 가져다 쓰지 못하게 한다 */
export const coreMessage = (m) => ["dusk-core-v1", m.version, m.sha256, m.size, m.gz, m.loader].join("\n");

const P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn, N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n, B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn;
const G = [0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n, 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n, 1n], O = [0n, 1n, 0n];
const mod = (a, m = P) => { const r = a % m; return r < 0n ? r + m : r; };
function inv(a, m) { let r = mod(a, m), q = m, x = 1n, y = 0n; while (r > 1n) { const k = q / r; [q, r] = [r, q - k * r]; [y, x] = [x, y - k * x]; } return mod(x, m); }
// 점은 [X, Y, Z] (x = X/Z², y = Y/Z³). Z가 0이면 무한원점
function dbl([X, Y, Z]) {
  if (!Z || !Y) return O;
  const d = mod(Z * Z), g = mod(Y * Y), b = mod(X * g), a = mod(3n * (X - d) * (X + d)), x = mod(a * a - 8n * b);
  return [x, mod(a * (4n * b - x) - 8n * g * g), mod(2n * Y * Z)];
}
function add(p, q) {
  if (!p[2]) return q; if (!q[2]) return p;
  const z1 = mod(p[2] * p[2]), z2 = mod(q[2] * q[2]), u1 = mod(p[0] * z2), u2 = mod(q[0] * z1), s1 = mod(p[1] * z2 * q[2]), s2 = mod(q[1] * z1 * p[2]);
  if (u1 === u2) return s1 === s2 ? dbl(p) : O;
  const h = mod(u2 - u1), r = mod(s2 - s1), h2 = mod(h * h), h3 = mod(h * h2), v = mod(u1 * h2), x = mod(r * r - h3 - 2n * v);
  return [x, mod(r * (v - x) - s1 * h3), mod(p[2] * q[2] * h)];
}
const big = (hex) => BigInt(`0x${hex}`), HEX128 = /^[0-9a-f]{128}$/;
/** 글의 sha256(digest)에 한 서명(r·s를 이어 붙인 16진수 128자)이 이 공개 열쇠의 것인가 */
export function verifyDigest(digest, sig, key) {
  if (![digest + digest, sig, key].every((v) => typeof v === "string" && HEX128.test(v))) return false;
  const r = big(sig.slice(0, 64)), s = big(sig.slice(64)), x = big(key.slice(0, 64)), y = big(key.slice(64));
  if (r < 1n || r >= N || s < 1n || s >= N) return false;
  if (x >= P || y >= P || mod(y * y - x * x * x + 3n * x - B) !== 0n) return false;   // 곡선 위의 점이 아니면 열쇠가 아니다
  const e = big(digest), w = inv(s, N), a = mod(e * w, N), b = mod(r * w, N), Q = [x, y, 1n], GQ = add(G, Q);
  let R = O;
  for (let i = 255n; i >= 0n; i--) { R = dbl(R); const p = (a >> i) & 1n, q = (b >> i) & 1n; if (p && q) R = add(R, GQ); else if (p) R = add(R, G); else if (q) R = add(R, Q); }
  if (!R[2]) return false;
  const z = inv(R[2], P);
  return mod(mod(R[0] * z * z), N) === r;
}
export async function signedBy(m, keys = CORE_KEYS) { const d = await sha256(new TextEncoder().encode(coreMessage(m))); return keys.some((k) => verifyDigest(d, m.sig, k)); }
