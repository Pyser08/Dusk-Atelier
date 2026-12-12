import test from "node:test";
import assert from "node:assert/strict";
import { callWriterModel } from "../src/data/pot/llm-client.js";
import { wrapPdfReference } from "../src/engine/pot/pdf-reference.js";
import { setRisuSubPdf } from "../src/data/wikipdf.js";
import { assumePdf } from "../src/engine/pdfprobe.js";
assumePdf(true);   // 12-12 전달 확인은 provider-traces-1212 시험에서 따로 본다

// 12-06 장기기억 PDF(보조 모델): 리스 보조 모델 길에서 참고자료만 PDF 첨부로, 지침은 글로. 꺼지면 원본 그대로(참고자료가 글로)
const preset = { provider: "risuai", model: "RisuAI 보조모델", receiveContextAsPdf: false };
const prompt = `Record the scene. Return JSON.\n${wrapPdfReference("유우카: 선생님, 서류가 많아요. ".repeat(50))}\nOutput contract: {"ok":true}`;
function api() { const h = { sent: null }; h.runLLMModel = async (o) => { h.sent = o; return { type: "success", result: '{"ok":true}' }; }; return h; }
test("켜면 요청 전체(지침+참고자료)를 PDF로, 글은 짧은 안내만", async () => {
  setRisuSubPdf(true); const a = api(); assert.equal(await callWriterModel(a, null, preset, prompt, { stageLabel: "Writer batch" }), '{"ok":true}');
  const u = a.sent.messages.at(-1); assert.equal(u.multimodals?.length, 1); assert.match(u.multimodals[0].base64, /^data:application\/pdf;base64,JVBER/);
  assert.doesNotMatch(u.content, /Record the scene|서류가 많아요/); assert.ok(u.content.length < 600, "짧은 안내만"); assert.match(u.content, /PDF/);
});
test("끄면(기본) 첨부 없이 원래 글 그대로", async () => {
  setRisuSubPdf(false); const a = api(); await callWriterModel(a, null, preset, prompt, { stageLabel: "Writer batch" });
  const u = a.sent.messages.at(-1); assert.equal(u.multimodals, undefined); assert.match(u.content, /서류가 많아요/);
  delete globalThis.__duskRisuSubPdf; const b = api(); await callWriterModel(b, null, preset, prompt, { stageLabel: "Writer batch" }); assert.equal(b.sent.messages.at(-1).multimodals, undefined, "스위치가 없으면 원본 동작");
});
import { recorderText } from "../src/engine/recorder.js";
test("Dusk 기록기·연출(recorderText)도 통째로 PDF, 끄면 표시 없이 원래 글", async () => {
  const t = recorderText([{ role: "system", content: "Reply with LINES ONLY" }, { role: "user", content: "유우카가 웃었다. ".repeat(40) }]);
  setRisuSubPdf(true); const a = api(); await callWriterModel(a, null, preset, t, { stageLabel: "Writer Dusk" });
  const u = a.sent.messages.at(-1); assert.equal(u.multimodals?.length, 1); assert.doesNotMatch(u.content, /Reply with LINES ONLY|유우카가 웃었다/);
  setRisuSubPdf(false); const b = api(); await callWriterModel(b, null, preset, t, { stageLabel: "Writer Dusk" });
  const v = b.sent.messages.at(-1).content; assert.match(v, /# DATA\n유우카가 웃었다/); assert.doesNotMatch(v, /RISUPOT_REFERENCE/);
});
