// Gemini 3 글자 층 PDF 런타임 (12-06): 묶음 글 → PDF(base64)를 이 기기 메모리에 기억해 둔다(같은 묶음을 매 턴 다시 만들지 않게).
// PDF 만들기·고르기는 순수(engine/gempdf.js) — 같은 글이면 늘 같은 바이트라 캐시 앞부분이 이어진다.
import { estimateTokens } from "../engine/tokens.js";
import { MAX_BYTES, planBundles, applyBundles, buildTextPdf, toBase64 } from "../engine/gempdf.js";

const CACHE_CAP = 40e6;

export function createGemPdf({ log = () => {}, now = () => Date.now() } = {}) {
  const store = new Map(); let size = 0;
  const make = (b) => {
    let v = store.get(b.key);
    if (v) { store.delete(b.key); store.set(b.key, v); return v; }
    const r = buildTextPdf(b.text); v = { data: toBase64(r.bytes), pages: r.pages };
    store.set(b.key, v); size += v.data.length;
    while (size > CACHE_CAP && store.size > 1) { const [k, o] = store.entries().next().value; store.delete(k); size -= o.data.length; }
    return v;
  };
  // 요청 사본 → { messages, info }. 실패면 원래 messages
  async function convert(messages) {
    try {
      const bundles = planBundles(messages); if (!bundles.length) return { messages, info: { bundles: 0 } };
      const t0 = now(), ready = new Map(); let bytes = 0, pages = 0, textTok = 0;
      for (const b of bundles) {
        let v; try { v = make(b); } catch (e) { log("PDF 만들기 실패", e?.message ?? e); break; }   // 그 뒤 묶음도 글로(PDF 묶음은 앞에서부터 이어져야 캐시가 맞는다)
        if (bytes + v.data.length > MAX_BYTES) break;
        bytes += v.data.length; pages += v.pages; textTok += estimateTokens(b.text); ready.set(b.key, v.data);
      }
      const r = applyBundles(messages, bundles, ready);
      return { messages: r.messages, info: { bundles: bundles.length, used: r.used, pages, bytes, textTok, ms: Math.round(now() - t0) } };
    } catch (e) { log("PDF 건너뜀", e?.message ?? e); return { messages, info: { off: String(e?.message ?? e) } }; }
  }
  return { convert, size: () => store.size };
}
