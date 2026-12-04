// GET 대신 받기(2.4.1). 리스 웹의 nativeFetch·risuFetch GET은 진짜 주소를 헤더에만 싣고 늘 같은 주소(/proxy2)로 보낸다.
// 그래서 GitHub 응답(max-age=300)이 브라우저에 '/proxy2' 하나로 캐시돼, 5분 동안 다른 플러그인의 GET까지 이 응답을 받는다
// (Dusk를 열 때·한 시간마다 addons.json을 받으면 다른 플러그인의 프록시·업데이트 확인이 다 막혔다).
// → Dusk는 리스 통로로 GET을 보내지 않는다. 브라우저 fetch(된다면) → Dusk 허브에 POST(캐시 안 됨)로 대신 받기.
export const RELAY_URL = "https://duskhub.duckdns.org/api/get";

const timeout = (p, ms) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error("응답이 없어요")), ms);
  Promise.resolve(p).then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); });
});
const good = (r) => !!r && (r.status ? r.status >= 200 && r.status < 300 : r.ok === true);

// 반환: Response(또는 status·ok·text·json·body를 가진 것) — 못 받으면 마지막 응답이나 null
export async function safeGet(api, url, { range = "", ms = 30e3, relay = RELAY_URL, direct = globalThis.fetch } = {}) {
  let last = null;
  if (typeof direct === "function") {
    const r = await timeout(direct(url, { cache: "no-store", ...(range ? { headers: { Range: range } } : {}) }), ms).catch(() => null);
    if (good(r)) return r;
    last = r ?? last;
  }
  const body = JSON.stringify({ url, ...(range ? { range } : {}) }), headers = { "Content-Type": "application/json" };
  if (typeof api?.nativeFetch === "function") {
    const r = await timeout(api.nativeFetch(relay, { method: "POST", headers, body }), ms).catch(() => null);
    if (good(r)) return r;
    last = r ?? last;
  }
  if (typeof api?.risuFetch === "function") {
    const r = await timeout(api.risuFetch(relay, { method: "POST", headers, body: { url, ...(range ? { range } : {}) }, rawResponse: true }), ms).catch(() => null);
    if (r?.ok) {
      const d = r.data, bytes = d instanceof Uint8Array ? d : d instanceof ArrayBuffer ? new Uint8Array(d) : Array.isArray(d) ? Uint8Array.from(d) : new TextEncoder().encode(typeof d === "string" ? d : JSON.stringify(d ?? ""));
      return new Response(bytes, { status: r.status || 200 });
    }
  }
  return last;
}
export async function safeGetText(api, url, opt) {
  const r = await safeGet(api, url, opt);
  if (!good(r)) return null;
  try { return await r.text(); } catch { return null; }
}
