// 장기기억 애드온(0.3.22): 캐릭터 상태창 얼굴 사진. 봇 이미지·에셋에서 그 인물 이름에 맞는 기본 사진을 찾아 작은 썸네일(데이터 URL)로 만든다.
// 못 찾거나 이 환경에서 그림을 줄일 수 없으면 null → 상태창은 원래대로 글자 동그라미.
const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");

// 신고 #5: 이름 정규화는 캐릭터마다 한 번만(인물 수 × 에셋 수만큼 되풀이하던 것)
const pools = new WeakMap();
function poolOf(character) {
  let p = pools.get(character);
  if (!p) pools.set(character, p = [...(character.emotionImages ?? []).map((x) => ({ n: x?.[0], p: x?.[1] })), ...(character.additionalAssets ?? []).map((x) => ({ n: x?.[0], p: x?.[1] }))].filter((x) => x.n && x.p).map((x) => ({ ...x, k: nk(x.n) })));
  return p;
}

// 순수: 캐릭터(봇) 데이터에서 이름에 맞는 이미지 경로. 봇 본인 이름이면 봇 대표 이미지
export function imagePathFor(character, names = []) {
  if (!character) return "";
  const keys = names.map(nk).filter((k) => k.length >= 1);
  if (!keys.length) return "";
  if (keys.includes(nk(character.name)) && character.image) return character.image;
  const pool = poolOf(character);
  const DEF = /(기본|default|neutral|normal|평소|idle|base|profile|프로필|얼굴|face|portrait)/i;
  const hits = pool.filter((x) => keys.some((k) => x.k.includes(k)));
  if (!hits.length) return "";
  return (hits.find((x) => keys.some((k) => x.k === k)) ?? hits.find((x) => DEF.test(x.n)) ?? hits[0]).p;
}

// 바이트 → 정사각 썸네일 JPEG 데이터 URL(가운데 위쪽을 잘라 얼굴이 보이게). 브라우저 기능이 없으면 null
export async function thumbOf(bytes, size = 72, hgt = size) {
  try {
    if (!bytes || typeof createImageBitmap !== "function" || typeof OffscreenCanvas !== "function") return null;
    const bmp = await createImageBitmap(new Blob([bytes]));
    // 2.4.0: 세로 초상(hgt > size)도 — 가로세로 비율에 맞게 가운데 위쪽을 자른다
    const ratio = hgt / size, sw = Math.min(bmp.width, bmp.height / ratio), sh = sw * ratio, sx = (bmp.width - sw) / 2, sy = Math.max(0, (bmp.height - sh) * 0.18);
    const cv = new OffscreenCanvas(size, hgt), g = cv.getContext("2d");
    g.drawImage(bmp, sx, sy, sw, sh, 0, 0, size, hgt); bmp.close?.();
    const blob = await cv.convertToBlob({ type: "image/jpeg", quality: 0.72 });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return `data:image/jpeg;base64,${btoa(bin)}`;
  } catch { return null; }
}

// 경로별 캐시(같은 세션)
const cache = new Map();
export const THUMB_MAX = 80;
export const thumbCacheSize = () => cache.size;
export async function charThumb(api, character, names) {
  const p = imagePathFor(character, names); if (!p) return null;
  if (cache.has(p)) { const j = cache.get(p); cache.delete(p); cache.set(p, j); return j; }   // 최근에 쓴 것을 뒤로
  const job = (async () => { try { const raw = await api.readImage?.(p); const u8 = raw ? (raw instanceof Uint8Array ? raw : new Uint8Array(raw)) : null; return u8 ? await thumbOf(u8) : null; } catch { return null; } })();
  cache.set(p, job);
  while (cache.size > THUMB_MAX) cache.delete(cache.keys().next().value);   // 신고 #31: 끝없이 쌓이지 않게 최근 THUMB_MAX개만
  return job;
}

// 2.4.0 인물 위키 초상(세로 3:4, 240×320).
// 자동: 그 인물 이름이 들어간 에셋 중 'default'가 적힌 것, 그중 이름이 가장 짧은 것 → 없으면 봇 대표 이미지(봇 본인) → 예전 규칙(기본·표정 이름)
// 직접 고른 것(folder.extra.portrait)이 있으면 그것. 못 찾으면 null(이니셜)
export function autoPortrait(character, names = []) {
  if (!character) return null;
  const keys = names.map(nk).filter((k) => k.length >= 1);
  const mine = poolOf(character).filter((x) => keys.some((k) => x.k.includes(k)));
  const def = mine.filter((x) => /default/i.test(x.n)).sort((a, b) => String(a.n).length - String(b.n).length || String(a.n).localeCompare(String(b.n)))[0];
  if (def) return { p: def.p, n: def.n, by: "default" };
  if (keys.includes(nk(character.name)) && character.image) return { p: character.image, n: "봇 대표 이미지", by: "bot" };
  const p = imagePathFor(character, names);
  if (!p) return null;
  return { p, n: poolOf(character).find((x) => x.p === p)?.n ?? "", by: "name" };
}
// 이 봇의 이미지 목록 [이름, 경로, 확장자] — 에셋 관리와 같은 모양(묶음 보기에 그대로 넘긴다)
export function charAssetList(character) {
  const ext = (n) => (/\.([a-z0-9]{2,5})$/i.exec(String(n ?? "")) ?? [])[1] ?? "";
  return [...(character?.emotionImages ?? []).filter((x) => x?.[0] && x?.[1]).map((x) => [x[0], x[1], ext(x[0])]), ...(character?.additionalAssets ?? []).filter((x) => x?.[0] && x?.[1]).map((x) => [x[0], x[1], x[2] ?? ext(x[0])])];
}
const pcache = new Map();
export async function charPortrait(api, character, names, chosen = null) {
  const p = chosen?.p || autoPortrait(character, names)?.p; if (!p) return null;
  if (!pcache.has(p)) {
    pcache.set(p, (async () => { try { const raw = await api.readImage?.(p); const u8 = raw ? (raw instanceof Uint8Array ? raw : new Uint8Array(raw)) : null; return u8 ? await thumbOf(u8, 240, 320) : null; } catch { return null; } })());
    while (pcache.size > 40) pcache.delete(pcache.keys().next().value);
  }
  return pcache.get(p);
}
