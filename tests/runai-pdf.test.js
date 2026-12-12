// 12-06: 새 기능 자동 채우기(runAI 경로)도 장기기억 PDF 토글이면 PDF 한 장으로 리스 보조 모델에 보낸다(텍스트로 1만 5천 토큰).
import test from "node:test";
import assert from "node:assert/strict";
import { runAI } from "../src/engine/runai.js";
import { assumePdf } from "../src/engine/pdfprobe.js";
assumePdf(true);   // 12-12 전달 확인은 provider-traces-1212 시험에서 따로 본다

const fakeApi = (seen) => ({ runLLMModel: async (o) => { seen.push(o); return { type: "success", result: "race|A|인간" }; } });
const msgs = [{ role: "system", content: "지침 ".repeat(400) }, { role: "user", content: "최근 대화 ".repeat(800) }];

test("pick.pdf면 메시지를 PDF 한 장 + 짧은 글로 바꾼다", async () => {
  const seen = [];
  const out = await runAI(fakeApi(seen), msgs, { mode: "submodel", pdf: true, noUserPrompts: true });
  assert.equal(out, "race|A|인간");
  const m = seen[0].messages, att = m.at(-1).multimodals?.[0];
  assert.ok(att && /^data:application\/pdf;base64,/.test(att.base64));
  // 12-12: 크기만 보던 확인은 PDF 안이 '[object Object]'여도 통과했다 → 글자 층을 꺼내 본문이 실제로 들었는지 본다
  const raw = Buffer.from(att.base64.split(",")[1], "base64").toString("latin1"), map = new Map([...raw.matchAll(/<([0-9A-F]{4})><([0-9A-F]{4})>/g)].map((x) => [x[1], String.fromCharCode(parseInt(x[2], 16))]));
  const inside = [...raw.matchAll(/<((?:[0-9A-F]{4})+)> Tj/g)].map((x) => x[1].match(/.{4}/g).map((c) => map.get(c) ?? "").join("")).join("");
  assert.ok(inside.includes("지침") && inside.includes("최근") && !inside.includes("[object"));
  assert.ok(!m.some((x) => String(x.content).includes("최근 대화 최근 대화")));
});

test("pick.pdf가 없으면 그대로 텍스트", async () => {
  const seen = [];
  await runAI(fakeApi(seen), msgs, { mode: "submodel", noUserPrompts: true });
  assert.deepEqual(seen[0].messages, msgs);
});
