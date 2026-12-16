// #219(12-16) 릴름에서 열기: 리스는 플러그인의 risuai.net·risuai.xyz 요청을 막지만(assertPluginUrlAllowed), 자기 주소에 ?realm=<id>를 붙여 열면
// 리스 본체가 시작할 때 그 캐릭터의 릴름 창을 띄운다(characterCards.characterURLImport → getRealmInfo). 요청은 리스가 하므로 막히지 않는다.
// 플러그인 창은 새 창·이동을 못 해서 리스 화면에 링크를 띄워 사람이 누르게 한다. 새 버전 자동 확인은 여전히 못 한다.
const ID = /^[A-Za-z0-9_-]{4,80}$/;
// 봇의 릴름 번호: realmId, 없으면 source에 든 realm.risuai.net/character/<id>
export function realmIdOf(char) {
  const r = String(char?.realmId ?? "").trim(); if (ID.test(r)) return r;
  for (const s of Array.isArray(char?.source) ? char.source : []) { const m = String(s).match(/realm\.risuai\.net\/character\/([A-Za-z0-9_-]{4,80})/); if (m) return m[1]; }
  return "";
}
// 앱 주소(플러그인 창을 띄운 리스 화면의 origin). http(s)가 아니면(데스크톱 앱 등) 빈 값 → 사이트 링크만
export function appOrigin(loc = globalThis.location, doc = globalThis.document) {
  const cands = [loc?.ancestorOrigins?.[0], (() => { try { return new URL(doc?.referrer).origin; } catch { return ""; } })()];
  for (const c of cands) { try { const u = new URL(String(c)); if (u.protocol === "https:" || u.protocol === "http:") return u.origin; } catch { /* 다음 */ } }
  return "";
}
export function realmLinks(id, origin) {
  if (!ID.test(String(id ?? ""))) return null;
  return { app: origin ? `${origin}/?realm=${encodeURIComponent(id)}` : "", site: `https://realm.risuai.net/character/${encodeURIComponent(id)}` };
}
