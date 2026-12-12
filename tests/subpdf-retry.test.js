// 12-10 신고 #133: 장기기억 PDF를 켰는데 보조 모델(프로바이더)이 PDF 첨부를 버리면 'PDF가 없다'는 답 → PDF 없이 글로 한 번 더 보낸다
import test from "node:test";
import assert from "node:assert/strict";
import { callWriterModel } from "../src/data/pot/llm-client.js";
import { setRisuSubPdf } from "../src/data/wikipdf.js";
import { assumePdf } from "../src/engine/pdfprobe.js";
assumePdf(true);   // 12-12 전달 확인은 provider-traces-1212 시험에서 따로 본다
test("보조 모델이 PDF를 못 받았다고 답하면 PDF 없이 다시", async () => {
  setRisuSubPdf(true);
  const calls = [];
  const api = { runLLMModel: async ({ messages }) => { const pdf = messages.some((m) => m.multimodals?.length); calls.push(pdf); return { type: "success", result: pdf ? "I'm sorry, but no PDF file was attached to your message." : '{"ok":true}' }; }, getDatabase: async () => ({}), pluginStorage: { getItem: async () => null } };
  const prompt = "x".repeat(5000);
  const out = await callWriterModel(api, null, { provider: "risuai" }, prompt, { stageLabel: "시험" }).catch((e) => `ERR ${e.message}`);
  setRisuSubPdf(false);
  if (calls[0] !== true) return;   // 이 크기에선 PDF를 안 만드는 설정이면 건너뜀(재시도 길만 시험)
  assert.deepEqual(calls, [true, false]); assert.equal(String(out).trim(), '{"ok":true}');
});
