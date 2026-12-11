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

// 12-11: 리스 플러그인 창은 CSP(connect-src)가 GitHub 직접 접속을 막아, 목록을 받을 때마다 콘솔에
// "Refused to connect … violates the document's Content Security Policy"가 찍혔다(받기는 허브로 됨). 브라우저가 찍는 거라 catch로 못 숨긴다
// → 페이지 CSP(meta)를 읽어 막힌 주소면 직접 받기를 건너뛰고, 읽을 수 없으면 한 번 막힌(실패한) 사이트는 이번 실행 동안 다시 시도하지 않는다.
const blocked = new Set();
const originOf = (u) => { try { return new URL(u).origin; } catch { return ""; } };
// CSP 글 → 그 주소로 connect가 되는가(true/false). 정책에 connect-src·default-src가 없으면 null(모름)
export function cspAllows(policy, url) {
  const dirs = new Map();
  for (const part of String(policy ?? "").split(";")) { const [name, ...vals] = part.trim().split(/\s+/); if (name && !dirs.has(name.toLowerCase())) dirs.set(name.toLowerCase(), vals); }
  const list = dirs.get("connect-src") ?? dirs.get("default-src"); if (!list) return null;
  let u; try { u = new URL(url); } catch { return false; }
  return list.some((t) => {
    t = t.replace(/^'|'$/g, "").toLowerCase();
    if (t === "*") return u.protocol === "https:" || u.protocol === "http:";
    if (t === "none") return false;
    if (/^[a-z][a-z0-9+.-]*:$/.test(t)) return u.protocol === t;
    if (t === "self") { try { return u.origin === globalThis.location?.origin; } catch { return false; } }
    const m = t.match(/^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*\.)?([^/:]+)(?::(\d+|\*))?(\/.*)?$/); if (!m) return false;
    if (m[1] && m[1] + ":" !== u.protocol) return false;
    const host = u.hostname.toLowerCase();
    if (m[2] ? !(host.endsWith("." + m[3])) : host !== m[3]) return false;
    if (m[5] && m[5] !== "/" && !u.pathname.startsWith(m[5].replace(/\/$/, "") + (m[5].endsWith("/") ? "/" : ""))) return false;
    return true;
  });
}
function pageAllows(url, doc = globalThis.document) {
  let ok = null;
  try { for (const m of doc?.querySelectorAll?.('meta[http-equiv="Content-Security-Policy" i]') ?? []) { const v = cspAllows(m.getAttribute("content"), url); if (v === false) return false; if (v) ok = true; } } catch { /* 못 읽음 */ }
  return ok;
}
export const _resetBlocked = () => blocked.clear();

// 반환: Response(또는 status·ok·text·json·body를 가진 것) — 못 받으면 마지막 응답이나 null
export async function safeGet(api, url, { range = "", ms = 30e3, relay = RELAY_URL, direct = globalThis.fetch, doc = globalThis.document } = {}) {
  let last = null;
  const origin = originOf(url);
  if (typeof direct === "function" && !blocked.has(origin) && pageAllows(url, doc) !== false) {
    let threw = false;
    const r = await timeout(direct(url, { cache: "no-store", ...(range ? { headers: { Range: range } } : {}) }), ms).catch((e) => { threw = e?.name === "TypeError"; return null; });
    if (good(r)) return r;
    if (threw && origin) blocked.add(origin);   // 접속 자체가 막힘(CSP·CORS) — 이번 실행 동안 다시 시도하지 않는다(응답이 늦은 건 세지 않음)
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
