// ProtLink+의 리스 릴름 연결: 릴름 캐릭터 주소를 Proton 공유와 같은 모양(share)으로 감싼다.
// 정보는 리스 본체와 같은 /hub/info/{id}, 받기는 같은 /api/v1/download/dynamic/{id}를 쓴다(비공개 주소 없음).
// 파일은 하나뿐인 가상 파일로 보이고, uid에 '바뀜 표시'(올린 시각·대표 이미지·이름·설명)를 넣어
// 값이 바뀌면 diffSnapshots가 '같은 자리에 다시 올라온 파일(changed)'로 본다.
const HUB = "https://sv.risuai.xyz", REALM = "https://realm.risuai.net";
const ID_RE = /^[a-zA-Z0-9_-]{6,128}$/;

// 릴름 주소에서 캐릭터 id를 꺼낸다. 아니면 ""
export function realmId(url) {
  let u;
  try { u = new URL(String(url ?? "").trim()); } catch { return ""; }
  if (u.protocol !== "https:") return "";
  const host = u.hostname.toLowerCase();
  const q = u.searchParams.get("realm");
  if (q && ID_RE.test(q)) return q;   // 리스 공유 링크(?realm=id)
  if (host !== "realm.risuai.net") return "";
  const m = /^\/character\/([^/]+)\/?$/.exec(u.pathname);
  const id = m ? decodeURIComponent(m[1]) : "";
  return ID_RE.test(id) ? id : "";
}
export const isRealmUrl = (url) => !!realmId(url);

function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); }
const extOf = (type) => (type === "charx" ? "charx" : type === "normal" || type === "png" ? "png" : "charx");
const safeName = (s) => String(s ?? "").replace(/[\\/:*?"<>|\n\r\t]+/g, " ").trim().slice(0, 80) || "realm";

// 정보 → 가상 파일 하나
export function realmFile(info) {
  const minutes = Number(info?.date) || 0;
  const sig = hash([minutes, info?.img ?? "", info?.name ?? "", info?.desc ?? "", info?.type ?? ""].join("\u0001"));
  return { uid: `realm:${info.id}:${sig}`, name: `${safeName(info.name)}.${extOf(info.type)}`, path: [], ...(minutes ? { modifiedAt: minutes * 60000 } : {}) };
}

async function bytesOf(res) {
  if (typeof res.arrayBuffer === "function") return new Uint8Array(await res.arrayBuffer());
  throw new Error("응답을 읽지 못했어요.");
}

// share 모양: { root:{name}, realm:true, files(), download(file, {signal,onProgress}) }
export async function openRealm(api, url, signal) {
  const id = realmId(url);
  if (!id) throw new Error("릴름 주소가 올바르지 않아요.");
  const get = api.nativeFetch ? (u, init) => api.nativeFetch(u, init) : (u, init) => fetch(u, init);
  const res = await get(`${HUB}/hub/info/${encodeURIComponent(id)}`, { method: "GET", signal });
  if (!res || res.status !== 200) throw new Error(res?.status === 404 ? "릴름에서 이 캐릭터를 찾지 못했어요(지워졌거나 비공개)." : `릴름 정보를 받지 못했어요(${res?.status ?? "연결 실패"}).`);
  const info = await res.json();
  if (!info || String(info.id ?? id) !== id) info.id = id;
  const file = realmFile(info);
  return {
    realm: true, id, root: { name: String(info.name ?? "") },
    files: () => [file],
    async download(_f, { signal: sig, onProgress } = {}) {
      const r = await get(`${REALM}/api/v1/download/dynamic/${encodeURIComponent(id)}?cors=true`, { method: "GET", headers: { "x-risu-api-version": "4" }, signal: sig });
      if (!r || r.status !== 200) throw new Error(`릴름에서 받지 못했어요(${r?.status ?? "연결 실패"}).`);
      const type = String(r.headers?.get?.("content-type") ?? "");
      const bytes = await bytesOf(r);
      onProgress?.(bytes.length, bytes.length);
      // 옛 방식 카드는 JSON({card, img})으로 온다 → 카드 JSON만 넘긴다(가져오기 창이 캐릭터 JSON으로 읽음)
      if (/json/i.test(type)) {
        const j = JSON.parse(new TextDecoder().decode(bytes));
        if (j?.card?.data?.extensions) j.card.data.extensions.risuRealmImportId = id;
        return new TextEncoder().encode(JSON.stringify(j.card ?? j));
      }
      return bytes;
    }
  };
}
// 가상 파일의 실제 받는 이름: JSON으로 올 수 있으니 받은 뒤 이름을 고친다
export function realmSavedName(name, bytes) {
  const json = bytes?.[0] === 0x7b;   // '{'
  return json ? String(name).replace(/\.[a-z0-9]+$/i, ".json") : name;
}

// ── 릴름 봇 찾기: 이름으로 릴름을 검색한다(리스 본체 검색과 같은 주소) ──
export async function searchRealm(api, q, signal) {
  const get = api.nativeFetch ? (u, init) => api.nativeFetch(u, init) : (u, init) => fetch(u, init);
  const arg = `search==${String(q ?? "").slice(0, 100)}&&page==0&&nsfw==true&&sort==&&web==other`;
  const r = await get(`${HUB}/realm/${encodeURIComponent(arg)}?cache=30`, { method: "GET", signal });
  if (!r || r.status !== 200) throw new Error(`릴름 검색이 안 돼요(${r?.status ?? "연결 실패"}).`);
  const j = await r.json();
  const cards = Array.isArray(j) ? j : Array.isArray(j?.cards) ? j.cards : [];
  return cards.filter((c) => c && typeof c.id === "string" && ID_RE.test(c.id)).map((c) => ({ id: c.id, name: String(c.name ?? ""), author: String(c.authorname ?? ""), img: String(c.img ?? ""), date: Number(c.date) || 0 }));
}
// 봇 하나와 검색 결과 견주기: 이름이 같으면 2점, 한쪽이 다른 쪽을 품으면 1점, 제작자까지 같으면 +1. 0점은 뺀다.
export function rankRealm(bot, cards, norm) {
  const n = norm(bot?.name), cr = norm(bot?.creator);
  return (cards ?? []).map((c) => {
    const m = norm(c.name);
    let score = !n || !m ? 0 : m === n ? 2 : Math.min(n.length, m.length) >= 2 && (m.includes(n) || n.includes(m)) ? 1 : 0;
    const sameAuthor = !!(score && cr && norm(c.author) === cr);
    if (sameAuthor) score++;
    return { ...c, score, sameAuthor };
  }).filter((c) => c.score > 0).sort((a, b) => b.score - a.score || b.date - a.date).slice(0, 5);
}
export const realmUrl = (id) => `${REALM}/character/${encodeURIComponent(id)}`;
