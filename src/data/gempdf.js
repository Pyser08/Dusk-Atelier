// Gemini 3 PDF 모드 런타임 (12-06): 요청 사본 → 통째로 글자 층 PDF(engine/gempdf.js) 한 장짜리 첨부. 같은 글이면 바로 앞 결과를 다시 쓴다(다시 보내기 등).
import { estimateTokens } from "../engine/tokens.js";
import { MAX_BYTES, planWhole, applyWhole, buildTextPdf, toBase64, wholeWhy } from "../engine/gempdf.js";

export function createGemPdf({ log = () => {}, now = () => Date.now() } = {}) {
  let lastText = "", lastV = null;
  async function convert(messages) {
    try {
      const o = globalThis.__duskPdfGate === true ? {} : { minTok: 0 }, plan = planWhole(messages, o); if (!plan) return { messages, info: { used: 0, off: wholeWhy(messages, o) } };   // 12-18 켜면 늘 PDF(짧아도)
      const t0 = now();
      if (plan.text !== lastText) { const r = buildTextPdf(plan.text); lastV = { data: toBase64(r.bytes), pages: r.pages }; lastText = plan.text; }
      if (lastV.data.length > MAX_BYTES) return { messages, info: { used: 0, off: "PDF가 너무 커요" } };
      return { messages: applyWhole(messages, plan, lastV.data), info: { used: 1, cells: plan.count, pages: lastV.pages, images: plan.images?.length ?? 0, bytes: lastV.data.length, textTok: estimateTokens(plan.text), ms: Math.round(now() - t0) } };
    } catch (e) { log("PDF 건너뜀", e?.message ?? e); return { messages, info: { used: 0, off: String(e?.message ?? e) } }; }
  }
  return { convert };
}
