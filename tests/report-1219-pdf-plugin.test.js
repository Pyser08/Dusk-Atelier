// 12-19 '다른 봇 정보를 읽는다(PDF 끄면 정상)' 신고: 늘 PDF 모드여도 첨부를 버리는 플러그인 프로바이더로 가는 채팅엔 PDF를 붙이지 않는다
import test from "node:test";
import assert from "node:assert/strict";
import { createGemTail } from "../src/data/gemtail.js";
import { insertBlock } from "../src/engine/memoryinject.js";
import { runAI } from "../src/engine/runai.js";

const S = (c) => ({ role: "system", content: c }), U = (c) => ({ role: "user", content: c }), A = (c) => ({ role: "assistant", content: c });
const chat = (n, len = 10) => Array.from({ length: n }, (_, i) => [U(`유저${i} ` + "가".repeat(len)), A(`답${i} ` + "나".repeat(len))]).flat();
const MEM = "[Dusk Memory]\n기억";

test("늘 PDF여도 유미로 만든 응답이 있는 채팅엔 PDF를 붙이지 않고, 리스 직결이면 붙인다", async () => {
  delete globalThis.__duskPdfGate; let t = 1e6;
  const pdfMaker = { convert: async (m) => ({ messages: [...m, U("PDF됨")], info: { used: 1 } }) };
  const g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => [] }, { now: () => t, pdfMaker });
  const req = () => insertBlock([S("본문"), ...chat(4), U("마지막 말")], MEM, "end");
  const yumi = { message: [{ role: "char", data: "답", generationInfo: { model: "pluginmodel:::[PM] gemini-3.8-flash (Vertex AI)" } }] };
  assert.notEqual((await g.apply(req(), yumi, "A", { pdf: true })).at(-1).content, "PDF됨");
  const direct = { message: [{ role: "char", data: "답", generationInfo: { model: "gemini-3.8-flash" } }] };
  t += 60e3; assert.equal((await g.apply(req(), direct, "B", { pdf: true })).at(-1).content, "PDF됨");
});

test("보조 모델이 '첨부 없음' 표시로 답하면 같은 요청을 글로 한 번 더 보낸다", async () => {
  const calls = [];
  const api = { runLLMModel: async (o) => { calls.push(o.messages); return { type: "success", result: o.messages.some((m) => m.multimodals?.length) ? "DUSK_NO_PDF" : '{"ok":1}' }; }, pluginStorage: { getItem: async () => null, setItem: async () => {} } };
  const out = await runAI(api, [{ role: "system", content: "지침 ".repeat(50) }, { role: "user", content: "자료 ".repeat(200) }], { mode: "submodel", pdf: true });
  assert.equal(calls.length, 2);
  assert.ok(calls[0].some((m) => m.multimodals?.length));
  assert.ok(!calls[1].some((m) => m.multimodals?.length));
  assert.match(String(out), /ok/);
});
