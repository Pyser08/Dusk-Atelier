// 신고 #332: 프로바이더(유미 등)에서 PDF를 이미 켰는데 ⚡ 상자와 루네가 "PDF 설정을 켜라"고 했다. Dusk는 그 설정을 볼 수 없으니 켜라고 하지 않는다
import test from "node:test";
import assert from "node:assert/strict";
import { createGemTail } from "../src/data/gemtail.js";
import { cacheFacts, runeCacheMessages } from "../src/engine/runecache.js";
import { doctorMessages } from "../src/engine/runedoctor.js";

const S = (c) => ({ role: "system", content: c }), U = (c) => ({ role: "user", content: c }), A = (c) => ({ role: "assistant", content: c });
const PUSH = /설정을 켜 ?주세요|켜야 해요|켜 보세요/;
async function offText(model, aiModel) {
  let t = 1e12; const api = { getFetchLogs: async () => [], getDatabase: async () => ({ aiModel, plugins: [{ name: "Yumi Provider Manager", enabled: true }] }), pluginStorage: { getItem: async () => null, setItem: async () => {} }, requestPluginPermission: async () => true };
  const g = createGemTail(api, { now: () => t }); await g.ready?.();
  const chat = { id: "c", message: [{ role: "user", data: "안녕" }, { role: "char", data: "반가워", generationInfo: { model } }, { role: "user", data: "뭐 해?" }] };
  const out = await g.apply([S("지침이에요 ".repeat(20)), U("안녕"), A("반가워"), U("뭐 해?")], chat, "c", { pdf: true });
  assert.ok(!out.some((m) => m.multimodals), "프로바이더로 가는 채팅엔 PDF를 안 붙임"); return g.pdfOffOf("c", t);
}
test("프로바이더로 보내는 채팅: PDF를 안 붙인 까닭만 알리고 켜라고 하지 않는다", async () => {
  for (const [m, a] of [["pluginmodel:::[PM] gemini-3.8-flash (Vertex AI)", "custom"], ["", "pluginmodel:::Yumi"]]) { const off = await offText(m, a); assert.match(off, /플러그인 프로바이더/); assert.match(off, /이미 켰다면 그대로/); assert.doesNotMatch(off, PUSH); }
});
test("루네가 받는 사실과 규칙: 볼 수 없는 설정을 꺼졌다고 단정하지 않는다", async () => {
  const r = { n: 8, model: "gemini-3.8-flash", input: 9000, cached: 0, gap: 6e4, moved: true, pdfOff: await offText("pluginmodel:::[PM] gemini-3.8-flash (Vertex AI)", "custom") };
  const f = cacheFacts(r).find((x) => /PDF/.test(x.text)); assert.equal(f.kind, "normal"); assert.match(f.text, /볼 수 없음/);
  assert.doesNotMatch(runeCacheMessages(r, null).map((m) => m.content).join("\n"), PUSH);
  assert.match(doctorMessages("## 환경")[0].content, /프로바이더에서 이미 켰다면 그대로/);
  assert.doesNotMatch(cacheFacts({ ...r, pdfOff: "메인 모델이 Gemini 3이 아니에요(gemini-4-argon)" }).map((x) => x.text).join(), /볼 수 없음/);
});
