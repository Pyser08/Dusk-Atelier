// 12-18 사용자 결정: Gemini 3 PDF 모드(본 요청)·장기기억 PDF(보조 모델)는 켜면 늘 PDF로 보낸다
import test from "node:test";
import assert from "node:assert/strict";
import { createGemPdf } from "../src/data/gempdf.js";
import { runAI } from "../src/engine/runai.js";
import { assumePdf } from "../src/engine/pdfprobe.js";

test("본 요청 PDF: 짧은 글도 PDF로 묶는다", async () => {
  delete globalThis.__duskPdfGate;
  const p = createGemPdf();
  const msgs = [{ role: "system", content: "지침" }, { role: "user", content: "안녕" }, { role: "assistant", content: "반가워" }, { role: "user", content: "다음" }];
  const r = await p.convert(msgs);
  assert.equal(r.info.used ? true : false, true, JSON.stringify(r.info));
});

test("장기기억 PDF: 전달 확인이 실패로 나와도 PDF로 보낸다", async () => {
  delete globalThis.__duskPdfGate; assumePdf(false);
  let sent = null;
  const api = { runLLMModel: async (o) => { sent = o.messages; return { type: "success", result: "ok" }; }, pluginStorage: { getItem: async () => null, setItem: async () => {} } };
  try { await runAI(api, [{ role: "system", content: "지침 ".repeat(50) }, { role: "user", content: "자료 ".repeat(200) }], { mode: "submodel", pdf: true }); } catch { /* 응답 해석은 이 시험과 무관 */ }
  assumePdf(null);
  assert.ok(sent?.some((m) => m.multimodals?.length), "PDF 첨부");
});
