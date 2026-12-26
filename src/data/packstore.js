// 12-26 캐시 맞춤 기록(보낸 요청의 모양)을 눌러 담는다. 큰 로어북을 쓰는 채팅은 기록이 저장 한도(글자 수)를 넘어, 저장을 조용히 건너뛰고 며칠 전 기록이 남았다
//   → 앱을 다시 열 때마다 "6,342분 쉬었다"고 잘못 보고 통째로 새로 시작했다(신고 #344). 눌러 담으면 같은 바이트에 두세 배가 들어간다
// 누를 수 없는 환경(옛 브라우저)이면 예전 모양 그대로. 읽을 때는 둘 다 읽는다
const MIN = 120000;   // 이보다 짧으면 누르지 않는다(누르는 시간이 아깝다)
const can = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function" && typeof btoa === "function";
const pipe = async (bytes, s) => { const w = s.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {}); return new Uint8Array(await new Response(s.readable).arrayBuffer()); };
const b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export const canPack = can;
/** 저장할 글. 짧거나 못 누르면 그대로 */
export async function packText(text) { if (text.length < MIN || !can()) return text; try { return JSON.stringify({ v: 2, z: b64(await pipe(new TextEncoder().encode(text), new CompressionStream("deflate-raw"))) }); } catch { return text; } }
/** 저장된 값 → 객체(못 읽으면 null) */
export async function readPacked(raw) { const v = typeof raw === "string" ? JSON.parse(raw) : raw; if (v?.v !== 2 || typeof v.z !== "string") return v ?? null; return can() ? JSON.parse(new TextDecoder().decode(await pipe(unb64(v.z), new DecompressionStream("deflate-raw")))) : null; }
