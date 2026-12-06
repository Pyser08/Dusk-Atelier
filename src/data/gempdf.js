// Gemini 3 이미지 PDF 런타임 (12-06): 묶음 글 → 캔버스로 쪽 그림 → 회색 픽셀 압축 → PDF(base64). 고르기·PDF 바이트는 engine/gempdf.js.
// 같은 묶음은 이 기기 메모리에 기억해 매 턴 바이트까지 같은 PDF를 보낸다(캐시 앞부분 유지). 요청을 오래 막지 않게 시간 예산을 넘으면
// 남은 묶음은 이번엔 글로 보내고 뒤에서 마저 그려 둔다(다음 턴부터 PDF). 캔버스·압축을 못 쓰는 환경이면 아무것도 바꾸지 않는다.
import { estimateTokens } from "../engine/tokens.js";
import { PAGE, MAX_BYTES, planBundles, applyBundles, wrapLines, pageGeometry, buildImagePdf, packGray } from "../engine/gempdf.js";

export const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Segoe UI", sans-serif';
const CACHE_CAP = 60e6, BUDGET_MS = 2500;

function makeCanvas(w, h) {
  const d = globalThis.document;
  if (typeof d?.createElement === "function") { const c = d.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); if (x) return x; }
  if (typeof globalThis.OffscreenCanvas === "function") { const x = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true }); if (x) return x; }
  return null;
}
async function zlib(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
function toBase64(u8) {
  if (typeof u8.toBase64 === "function") return u8.toBase64();
  let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
const yieldNow = () => new Promise((r) => setTimeout(r, 0));

export function createGemPdf({ log = () => {}, now = () => performance.now(), page = PAGE } = {}) {
  const store = new Map(); let size = 0, ctx = null, queue = Promise.resolve();
  const usable = () => typeof globalThis.CompressionStream === "function" && !!(ctx ??= makeCanvas(page.width, page.height));
  const remember = (key, v) => { store.set(key, v); size += v.data.length; while (size > CACHE_CAP && store.size > 1) { const [k, o] = store.entries().next().value; store.delete(k); size -= o.data.length; } };
  const recall = (key) => { const v = store.get(key); if (v) { store.delete(key); store.set(key, v); } return v; };

  async function render(text) {
    const g = pageGeometry(page), font = `${page.fontSize}px ${FONT}`;
    ctx.font = font; ctx.fontKerning = "none";
    const lines = wrapLines(text, g.textWidth, (t) => ctx.measureText(t).width), pages = [];
    for (let at = 0; at < lines.length; at += g.rows) {
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, page.width, page.height);
      ctx.font = font; ctx.fillStyle = "#000"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      lines.slice(at, at + g.rows).forEach((l, r) => { if (l) ctx.fillText(l, page.margin, page.margin + g.lineH * (r + 0.5)); });
      const px = ctx.getImageData(0, 0, page.width, page.height).data, gray = new Uint8Array(px.length >> 2);
      for (let i = 0, j = 0; i < px.length; i += 4, j++) gray[j] = (218 * px[i] + 732 * px[i + 1] + 74 * px[i + 2] + 512) >> 10;
      pages.push({ width: page.width, height: page.height, bits: page.bits, data: await zlib(packGray(gray, page.width, page.height, page.bits)) });
      await yieldNow();
    }
    return { data: toBase64(buildImagePdf(pages)), pages: pages.length };
  }
  // 한 번에 하나씩 그린다(캔버스 하나를 같이 쓰므로)
  const renderOne = (b) => (queue = queue.then(async () => { if (store.has(b.key)) return; try { remember(b.key, await render(b.text)); } catch (e) { log("PDF 쪽 그리기 실패", e?.message ?? e); } }));

  // 요청 사본 → { messages, info }. 실패·못 씀이면 원래 messages
  async function convert(messages) {
    try {
      if (!usable()) return { messages, info: { off: "이 환경에서는 캔버스·압축을 쓸 수 없어요" } };
      const bundles = planBundles(messages); if (!bundles.length) return { messages, info: { bundles: 0 } };
      const t0 = now(), ready = new Map(); let bytes = 0, late = 0, textTok = 0;
      let stop = false;
      for (const b of bundles) {
        if (stop) { if (!store.has(b.key)) { late++; renderOne(b); } continue; }   // 이번엔 글로, 뒤에서 그려 둔다
        if (!store.has(b.key)) { if (now() - t0 > BUDGET_MS) { stop = true; late++; renderOne(b); continue; } await renderOne(b); }
        const v = recall(b.key); if (!v || bytes + v.data.length > MAX_BYTES) break;   // 그리기 실패·상한 — 그 뒤 묶음도 글로(PDF 묶음은 앞에서부터 이어져야 캐시가 맞는다)
        bytes += v.data.length; ready.set(b.key, v.data); textTok += estimateTokens(b.text);
      }
      const r = applyBundles(messages, bundles, ready);
      const pages = [...ready.keys()].reduce((n, k) => n + (store.get(k)?.pages ?? 0), 0);
      return { messages: r.messages, info: { bundles: bundles.length, used: r.used, pages, bytes, late, textTok, ms: Math.round(now() - t0) } };
    } catch (e) { log("이미지 PDF 건너뜀", e?.message ?? e); return { messages, info: { off: String(e?.message ?? e) } }; }
  }
  return { convert, usable, size: () => store.size };
}
