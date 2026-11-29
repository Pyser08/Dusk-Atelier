// 2.2.71 신고 사진: 보내기 전에 기기 안에서 줄인다. 캔버스에 다시 그려 긴 변 1600px(아주 긴 세로 캡처는 폭 1080px 기준),
// WebP 0.9(안 되면 JPEG 0.9) → 900KB를 넘으면 품질을 0.8·0.7·0.6으로, 그래도 1MB를 넘으면 크기를 줄여 다시. 다시 그리므로 위치 같은 메타데이터도 빠진다.
export const SHOT_LIMIT = 3, SHOT_SOFT = 900 * 1024, SHOT_HARD = 1000 * 1024;   // 사용자 지시 11-29: 1MB까지는 화질을 살린다
export function fitSize(w, h, { side = 1600, tallWidth = 1080, maxH = 8000 } = {}) {
  if (!(w > 0 && h > 0)) return { w: 0, h: 0 };
  let k = h / w > 2.5 ? Math.min(1, tallWidth / w) : Math.min(1, side / Math.max(w, h));
  if (h * k > maxH) k = maxH / h;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}
const loadImg = (win, file) => new Promise((ok, no) => {
  const url = win.URL.createObjectURL(file), img = new win.Image();
  img.onload = () => { win.URL.revokeObjectURL(url); ok(img); };
  img.onerror = () => { win.URL.revokeObjectURL(url); no(new Error("이미지를 열지 못했어요.")); };
  img.src = url;
});
const toBlob = (c, type, q) => new Promise((ok) => c.toBlob((b) => ok(b), type, q));
const b64 = (blob) => blob.arrayBuffer().then((buf) => { const a = new Uint8Array(buf); let s = ""; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); });
// file(Blob) → { data(base64), type, size, w, h }
export async function packShot(win, file) {
  if (!file || !/^image\//.test(file.type || "image/")) throw new Error("이미지 파일만 붙일 수 있어요.");
  const img = await loadImg(win, file);
  let { w, h } = fitSize(img.naturalWidth || img.width, img.naturalHeight || img.height);
  for (let round = 0; round < 4; round++) {
    const c = win.document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    let type = "image/webp", blob = await toBlob(c, type, 0.9);
    if (!blob || blob.type !== "image/webp") { type = "image/jpeg"; blob = await toBlob(c, type, 0.9); }
    for (const q of type === "image/webp" ? [0.8, 0.7, 0.6] : [0.8, 0.7, 0.6]) { if (!blob || blob.size <= SHOT_SOFT) break; blob = await toBlob(c, type, q) ?? blob; }
    if (blob && blob.size <= SHOT_HARD) return { data: await b64(blob), type, size: blob.size, w, h };
    w = Math.round(w * 0.75); h = Math.round(h * 0.75);
  }
  throw new Error("사진을 충분히 줄이지 못했어요. 더 작은 화면으로 찍어 주세요.");
}
