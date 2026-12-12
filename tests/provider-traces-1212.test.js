// 12-12 프로바이더 플러그인(유미·컵케이크)이 답에 덧붙인 글이 기억에 안 섞이는지, 첨부를 버리는 연결이면 PDF 대신 글로 가는지
import test from "node:test";
import assert from "node:assert/strict";
import { cleanForMemory, cleanForRecall, stripProviderTraces } from "../src/engine/cleantext.js";
import { contentHash } from "../src/engine/memanchor.js";
import { extractRpAt, messageText, storyText } from "../src/data/pot/chat-source.js";
import { pdfArrives, resetPdfProbe } from "../src/engine/pdfprobe.js";
import { runAI } from "../src/engine/runai.js";
import { callWriterModel } from "../src/data/pot/llm-client.js";
import { setRisuSubPdf } from "../src/data/wikipdf.js";

const S = "하나는 문을 열고 들어왔다. \"늦었네.\"", E = "하나는 앉았다.";
const TRACES = {
  "유미 중간 생각": [`${S}\n<details data-pm-thinking="v1" data-pm-think-id="a1"><summary>생각의 사슬</summary>\n\n지훈이 범인일까\n\n</details>\n\n${E}`, "지훈"],
  "유미 검색 상자": [`${S}\n\n<details class="x-risu-tool-call" data-pm-web-search="v1"><summary>🌐 '서울' 검색</summary>\n<ul><li>서울 날씨</li></ul>\n</details>\n\n${E}`, "서울"],
  "유미 도구·표식": [`${S}\n<tool_call>id1search</tool_call>\n<!-- pm:tool:v1:s:ab_-1 -->${E}\n\n<!-- pm:think:v1:g:${"A".repeat(3000)} -->`, "pm:"],
  "컵케이크 출처": [`${S} ${E}\n\n### Sources\n- [지훈 프로필](<https://b.com>)\n- [둘](<https://c.com>)`, "지훈"],
  "컵케이크 차단": [`${S} ${E}\n\n[⚠️ Gemini Safety Block: SAFETY] [{"category":"X"}]`, "Safety"],
  "컵케이크 끊김": [`${S} ${E}\n\n[⚠️ 응답이 중간에 끊겼어요: network]`, "끊겼어요"],
};
test("덧붙은 글만 빠지고 이야기는 남는다", () => {
  for (const [k, [t, bad]] of Object.entries(TRACES)) {
    for (const f of [cleanForMemory, cleanForRecall]) { const out = f(stripProviderTraces(t)); assert.ok(out.includes(S) && out.includes(E), k); assert.ok(!out.includes(bad) && !/tool_call|id1search|생각의 사슬/.test(out), `${k}: ${out}`); }
  }
  assert.equal(stripProviderTraces("<Thoughts>\n하나가 화내야 한다 (끊김)"), "");
});
test("흔적 없는 글은 한 글자도 안 바뀐다(회상 조각·벡터 유지)", () => {
  for (const t of [S, `  ${S}\n\n\n\n${E}  `, `<Thoughts>생각</Thoughts>\n\n\n\n${S}`, `<details><summary>상태</summary>호감 3</details>${S}`, `### Sources of power\n${S}`, `[⚠️ 경고] ${S}`, `${S}\n\n### Sources\n마을 우물`, `<!-- 작가 메모 -->${S}`]) assert.equal(stripProviderTraces(t), t);
});
test("대조값과 '이미 기록한 응답' 판단용 글은 그대로, 기록 AI가 읽는 글에서만 빠진다", () => {
  const [t] = TRACES["유미 중간 생각"], m = { role: "char", data: t, chatId: "c1" };
  assert.equal(messageText(m), cleanForMemory(t)); assert.ok(messageText(m).includes("지훈"));
  assert.equal(contentHash(m), contentHash({ role: "char", data: cleanForMemory(t) }));
  assert.ok(!storyText(m).includes("지훈")); assert.ok(!extractRpAt({ message: [{ role: "user", data: "안녕" }, m] }, 1).assistant.text.includes("지훈"));
  const u = { role: "user", data: "<tool_call>내가 쓴 글</tool_call>" }; assert.equal(storyText(u), messageText(u));
});

// 첨부를 버리는 연결(유미): 받은 글만 보고 답한다. 전달하는 연결: PDF 글자 층에서 암호를 읽는다
const pdfWord = (url) => { const raw = Buffer.from(url.split(",")[1], "base64").toString("latin1"), map = new Map([...raw.matchAll(/<([0-9A-F]{4})><([0-9A-F]{4})>/g)].map((x) => [x[1], String.fromCharCode(parseInt(x[2], 16))])); const text = [...raw.matchAll(/<((?:[0-9A-F]{4})+)> ?Tj|<((?:[0-9A-F]{4})+)>'/g)].map((x) => (x[1] ?? x[2]).match(/.{4}/g).map((c) => map.get(c) ?? "").join("")).join(""); return text; };
const fake = (sees, real = "race|A|인간") => { const calls = []; return { calls, runLLMModel: async (o) => { const att = o.messages.at(-1).multimodals?.[0]; calls.push({ pdf: !!att, o }); const w = att && sees ? pdfWord(att.base64).match(/DUSK\d{6}/)?.[0] ?? "" : ""; return { type: "success", result: w || (att && !sees ? "알겠습니다." : real) }; } }; };
const msgs = [{ role: "system", content: "지침 ".repeat(400) }, { role: "user", content: "최근 대화 ".repeat(800) }];
test("첨부를 버리면 글로, 전달되면 PDF로. 확인은 한 번만", async () => {
  resetPdfProbe(); const no = fake(false);
  await runAI(no, msgs, { mode: "submodel", pdf: true, noUserPrompts: true }); await runAI(no, msgs, { mode: "submodel", pdf: true, noUserPrompts: true });
  assert.deepEqual(no.calls.map((c) => c.pdf), [true, false, false]); assert.deepEqual(no.calls[1].o.messages, msgs);
  resetPdfProbe(); const yes = fake(true);
  await runAI(yes, msgs, { mode: "submodel", pdf: true, noUserPrompts: true }); await runAI(yes, msgs, { mode: "submodel", pdf: true, noUserPrompts: true });
  assert.deepEqual(yes.calls.map((c) => c.pdf), [true, true, true]); const inside = pdfWord(yes.calls[1].o.messages.at(-1).multimodals[0].base64);
  assert.ok(inside.includes("지침") && inside.split("최근").length > 700 && !inside.includes("[object"), "PDF 안에 요청 글이 실제로 들어 있다");
});
test("위키 기록도 같다. 동시에 불러도 확인은 한 번, PDF를 안 켰으면 확인도 안 한다", async () => {
  resetPdfProbe(); setRisuSubPdf(true); const no = fake(false, '{"ok":true}');
  const run = () => callWriterModel(no, null, { provider: "risuai" }, "기록 ".repeat(3000), { stageLabel: "Writer" });
  assert.deepEqual(await Promise.all([run(), run()]), ['{"ok":true}', '{"ok":true}']); assert.deepEqual(no.calls.map((c) => c.pdf), [true, false, false]);
  resetPdfProbe(); setRisuSubPdf(false); const off = fake(true, '{"ok":true}'); await callWriterModel(off, null, { provider: "risuai" }, "기록", { stageLabel: "Writer" }); assert.deepEqual(off.calls.map((c) => c.pdf), [false]);
});
test("확인 호출이 실패하면 글로 보내고 5분 뒤 다시 확인한다", async () => {
  resetPdfProbe(); let n = 0, t = 0; const api = { runLLMModel: async () => { n++; throw new Error("400"); } };
  assert.equal(await pdfArrives(api, {}, { now: () => t }), false); assert.equal(await pdfArrives(api, {}, { now: () => t }), false); assert.equal(n, 1);
  t = 5 * 60e3 + 1; await pdfArrives(api, {}, { now: () => t }); assert.equal(n, 2); resetPdfProbe();
});

import { latestStoryState } from "../src/engine/storytime.js";
import { excerptAt } from "../src/engine/card/memories.js";
test("생각 속에 적다 만 상태줄·글은 지금 날짜와 발췌에 안 쓰인다", () => {
  const body = "[📅 2025년 3월 4일 | ⏰ 14:00 | 📍 도서관]\n하나는 웃었다.", plain = [{ role: "user", data: "안녕" }, { role: "char", data: body }];
  const th = [plain[0], { role: "char", data: `<Thoughts>\n[📅 2025년 3월 9일 | ⏰ 22:00 | 📍 옥상]으로 넘길까\n</Thoughts>\n\n${body}` }];
  assert.deepEqual(latestStoryState(th), latestStoryState(plain)); assert.equal(latestStoryState(th).date, "2025-03-04");
  assert.equal(excerptAt(th, 1), excerptAt(plain, 1));
});
