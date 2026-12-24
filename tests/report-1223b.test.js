// 12-23 신고 #325(긴 정규식 키가 로어북 상자를 밀어냄) · 제보(안 보이는 빈 줄 차이로 캐시가 깨짐)
import test from "node:test";
import assert from "node:assert/strict";
import { matchedKeys, whyText, loreButtonHtml, detectInPrompt } from "../src/engine/lorelog.js";
import { steadyBlanks } from "../src/engine/gemtail.js";

const long = `/(?:${Array.from({ length: 80 }, (_, i) => `낱말${i}`).join("|")}|학교에서)/i`;
test("#325 정규식 키는 원문이 아니라 실제로 걸린 낱말을 남긴다", () => {
  assert.deepEqual(matchedKeys({ key: long, useRegex: true }, "우리는 학교에서 만났다"), ["학교에서"]);
  assert.deepEqual(matchedKeys({ key: "/학교|교실/g", useRegex: true }, "교실 문이 열렸다. 학교가 조용했다"), ["교실"]);
  assert.deepEqual(matchedKeys({ key: "/(?=학교)/", useRegex: true }, "학교"), ["정규식"], "걸린 글자가 없는 정규식");
  assert.deepEqual(matchedKeys({ key: "/[/", useRegex: true }, "학교"), [], "잘못된 정규식");
  assert.deepEqual(matchedKeys({ key: "/학교.*/", useRegex: true }, "학교" + "가".repeat(60)), ["학교" + "가".repeat(22) + "…"]);
  assert.deepEqual(matchedKeys({ key: "학교, 교실" }, "학교와 교실"), ["학교", "교실"], "보통 키는 그대로");
});
test("#325 예전 기록의 긴 이유도 보여 줄 때 줄이고, 상자 칸은 줄어들 수 있다", () => {
  assert.ok([...whyText(`키 일치 · ${long}`)].length <= 49); assert.equal(whyText("키 일치 · 학교"), "키 일치 · 학교");
  const html = loreButtonHtml({ method: "prompt", entries: [{ n: "학교", s: "모듈 · 아주 긴 모듈 이름", w: `키 일치 · ${long}` }] });
  assert.ok(!html.includes("낱말79")); assert.ok(!/<span style="flex:none/.test(html));
});

const sys = (t) => ({ role: "system", content: t }), usr = (t) => ({ role: "user", content: t });
const A = "규칙 하나\n</binder>\n\n[Dusk Fairness]\nResolve events by the logic of the world.\n규칙 둘";
test("제보: 칸 안쪽 빈 줄·줄 끝 공백만 달라지면 지난번에 보낸 글자 그대로 보낸다", () => {
  const seen = new Map(); steadyBlanks([sys(A), usr("안녕")], seen);
  for (const b of [A.replace("</binder>\n\n", "</binder>\n"), A.replace("</binder>\n\n", "</binder>\n\n\n"), A.replace("하나\n", "하나  \n")]) { const out = steadyBlanks([sys(b), usr("또 안녕")], seen); assert.equal(out[0].content, A); }
});
test("제보: 글자나 줄 안 띄어쓰기가 정말 달라졌으면 새 글을 보낸다", () => {
  const seen = new Map(); steadyBlanks([sys(A), usr("안녕")], seen);
  for (const b of [A.replace("규칙 둘", "규칙 셋"), A.replace("규칙 둘", "규칙둘")]) assert.equal(steadyBlanks([sys(b), usr("또")], seen)[0].content, b);
});
