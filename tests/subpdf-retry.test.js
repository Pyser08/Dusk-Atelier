// 12-10 신고 #133: 장기기억 PDF를 켰는데 보조 모델(프로바이더)이 PDF 첨부를 버리면 'PDF가 없다'는 답 → PDF 없이 글로 한 번 더 보낸다
import test from "node:test";
import assert from "node:assert/strict";
import { callWriterModel } from "../src/data/pot/llm-client.js";
import { setRisuSubPdf } from "../src/data/wikipdf.js";
import { assumePdf } from "../src/engine/pdfprobe.js";
assumePdf(true);   // 12-12 전달 확인은 provider-traces-1212 시험에서 따로 본다
test("12-18 보조 모델이 PDF를 못 받았다고 답해도 글로 다시 보내지 않는다(켜면 늘 PDF)", async () => {
  setRisuSubPdf(true);
  const calls = [];
  const api = { runLLMModel: async ({ messages }) => { const pdf = messages.some((m) => m.multimodals?.length); calls.push(pdf); return { type: "success", result: pdf ? "I'm sorry, but no PDF file was attached to your message." : '{"ok":true}' }; }, getDatabase: async () => ({}), pluginStorage: { getItem: async () => null } };
  const prompt = "x".repeat(5000);
  const out = await callWriterModel(api, null, { provider: "risuai" }, prompt, { stageLabel: "시험" }).catch((e) => `ERR ${e.message}`);
  setRisuSubPdf(false);
  if (calls[0] !== true) return;   // 이 크기에선 PDF를 안 만드는 설정이면 건너뜀(재시도 길만 시험)
  assert.deepEqual(calls, [true]);
});
// 2.5.7 포켓리스·리스바드 모델 프리셋: 이미지 입력이 꺼져 있으면 첨부가 빠지고(→ 표시 토큰), 켜져 있어도 서비스가 PDF를 거절할 수 있다(→ 400)
import { runAI } from "../src/engine/runai.js";
import { pdfRefused } from "../src/engine/pot/pdf-reference.js";
const fakeApi = (onPdf, calls) => ({ runLLMModel: async ({ messages }) => { const pdf = messages.some((m) => m.multimodals?.length); calls.push(pdf); return pdf ? onPdf() : { type: "success", result: '{"ok":true}' }; }, getDatabase: async () => ({}), pluginStorage: { getItem: async () => null } });
const CASES = { dropped: () => ({ type: "success", result: "DUSK_NO_PDF" }), refused: () => ({ type: "fail", result: 'HTTP 400: {"error":{"message":"Invalid image: unsupported MIME type application/pdf"}}' }) };
for (const [why, onPdf] of Object.entries(CASES)) test(`PDF가 ${why}이면 기록도 다른 AI 호출도 글로 한 번 더 보내고 까닭을 알린다`, async () => {
  const told = []; globalThis.__duskNoPdf = (m, w) => told.push(w);
  setRisuSubPdf(false); setRisuSubPdf(true); let calls = [];
  assert.match(await callWriterModel(fakeApi(onPdf, calls), null, { provider: "risuai" }, "x".repeat(5000), { stageLabel: "시험" }), /ok/);
  assert.deepEqual(calls, [true, false]);
  calls = []; await callWriterModel(fakeApi(onPdf, calls), null, { provider: "risuai" }, "y".repeat(5000), { stageLabel: "시험" }); assert.deepEqual(calls, [false], "30분은 처음부터 글로");
  setRisuSubPdf(false); setRisuSubPdf(true); calls = [];
  assert.match(await runAI(fakeApi(onPdf, calls), [{ role: "user", content: "z".repeat(5000) }], { mode: "submodel", pdf: true }), /ok/); assert.deepEqual(calls, [true, false], "껐다 켜면 바로 다시 시도");
  assert.deepEqual(told, [why, why]); setRisuSubPdf(false); delete globalThis.__duskNoPdf;
});
test("키·한도·서버·검열 오류는 PDF 탓으로 보지 않는다", () => { for (const m of ["401 invalid api key", "429 rate limit", "HTTP 503 image backend overloaded", "blocked by safety", "HTTP 400 context_length exceeded"]) assert.equal(pdfRefused(m), false, m); assert.equal(pdfRefused("400 Bad Request"), true); });
