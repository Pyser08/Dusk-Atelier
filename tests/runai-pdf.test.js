// 12-06: 새 기능 자동 채우기(runAI 경로)도 장기기억 PDF 토글이면 PDF 한 장으로 리스 보조 모델에 보낸다(텍스트로 1만 5천 토큰).
import test from "node:test";
import assert from "node:assert/strict";
import { runAI } from "../src/engine/runai.js";

const fakeApi = (seen) => ({ runLLMModel: async (o) => { seen.push(o); return { type: "success", result: "race|A|인간" }; } });
const msgs = [{ role: "system", content: "지침 ".repeat(400) }, { role: "user", content: "최근 대화 ".repeat(800) }];

test("pick.pdf면 메시지를 PDF 한 장 + 짧은 글로 바꾼다", async () => {
  const seen = [];
  const out = await runAI(fakeApi(seen), msgs, { mode: "submodel", pdf: true, noUserPrompts: true });
  assert.equal(out, "race|A|인간");
  const m = seen[0].messages, att = m.at(-1).multimodals?.[0];
  assert.ok(att && /^data:application\/pdf;base64,/.test(att.base64));
  assert.ok(JSON.stringify(m).length < JSON.stringify(msgs).length * 2);   // 본문은 PDF 안에
  assert.ok(!m.some((x) => String(x.content).includes("최근 대화 최근 대화")));
});

test("pick.pdf가 없으면 그대로 텍스트", async () => {
  const seen = [];
  await runAI(fakeApi(seen), msgs, { mode: "submodel", noUserPrompts: true });
  assert.deepEqual(seen[0].messages, msgs);
});
