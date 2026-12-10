// 12-10 신고 #143: 이모지(UTF-16 두 반쪽)가 조각 경계에서 갈라져 Voyage가 400(unpaired surrogate)을 반복했다
import test from "node:test";
import assert from "node:assert/strict";
import { splitText } from "../src/engine/rawrecall.js";
import { buildRequest } from "../src/engine/embed.js";
const unpaired = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
test("조각을 나눌 때 이모지를 반으로 자르지 않는다", () => {
  for (let pad = 0; pad < 4; pad++) { const t = "가".repeat(359 + pad) + "💕".repeat(300); for (const c of splitText(t)) assert.ok(!unpaired.test(c), `pad ${pad}`); }
});
test("보내는 글에 짝 없는 반쪽이 있으면 바꿔서 보낸다", () => {
  const r = buildRequest({ url: "https://api.voyageai.com/v1/embeddings", model: "voyage-4-large" }, "k", { texts: ["앞 \uD83D", "\uDC95 뒤"], type: "document" });
  assert.ok(!unpaired.test(JSON.parse(r.body).input.join("")));
});
