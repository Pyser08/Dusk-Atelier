import test from "node:test";
import assert from "node:assert/strict";
import { featureGaps, fillPrompt, FILL_FEATURES } from "../src/data/featurefill.js";

const doc = (id, title) => ({ id, type: "Character", title, aliases: [], sections: [] });
test("새 기능 빈칸: 인물이 있는데 종족·기후·옷차림이 비면 채울 거리, 채운 표시가 있으면 다시 안 물음", () => {
  const f = { wiki: { documents: { a: doc("a", "세라"), u: doc("u", "{{user}}") } } };
  assert.deepEqual(featureGaps(f).map((g) => g.key), ["race", "climate", "tie", "outfit"]);
  assert.deepEqual(featureGaps(f, { race: false, scenePanel: false, human: false }).map((g) => g.key), ["outfit"], "꺼진 기능은 안 물음");
  f.extra = { race: { 세라: { name: "세라", id: "elf" } }, climate: { zone: "oceanic" }, outfit: { 세라: { name: "세라", parts: {}, acc: [] } }, ties: { "a|b": { a: "세라", b: "{{user}}", kinds: { family: { up: "" } } } } };
  assert.deepEqual(featureGaps(f), [], "다 있으면 없음");
  const g = { wiki: { documents: { a: doc("a", "세라") } }, extra: { filled: { race: 1, climate: 1, outfit: 1, tie: 1 } } };
  assert.deepEqual(featureGaps(g), [], "채운 표시가 있으면 찾을 게 없었어도 다시 안 물음");
  assert.deepEqual(featureGaps({ wiki: { documents: {} } }), [], "인물이 없으면 없음");
  assert.ok(FILL_FEATURES.every((x) => x.line.includes("|")), "기능마다 기록기 줄");
});
test("채우기 지시문: 빈칸 기능 줄만, 인물 이름·최근 이야기", () => {
  const f = { wiki: { documents: { a: doc("a", "세라") }, people: { profiles: { a: { summary: "숲의 궁수" } } } } };
  const [sys, user] = fillPrompt(f, [{ key: "race" }], { recent: "AI: 세라가 귀를 쫑긋했다", bot: "엘프 왕국" });
  assert.match(sys.content, /race\|Name/); assert.doesNotMatch(sys.content, /climate\|/);
  assert.match(user.content, /세라: 숲의 궁수/); assert.match(user.content, /귀를 쫑긋/); assert.match(user.content, /엘프 왕국/);
});
import { autoFill, needsManualFill } from "../src/data/featurefill.js";
test("2.5.7 새 채팅의 빈칸은 할 일로 안 띄우고, 저절로 채우기가 실패했을 때만 띄운다", async () => {
  const f = { v: 2, wiki: { documents: { a: doc("a", "세라") } } };
  const store = { peekFolder: async () => f, updateFolder: async (_a, _b, fn) => fn(f) };
  const chat = { message: [{ role: "char", data: "세라가 웃었다" }] };
  const mk = (r) => ({ runLLMModel: async () => r, getDatabase: async () => ({}), pluginStorage: { getItem: async () => null } });
  assert.equal(needsManualFill("c", "t"), false);
  assert.equal(needsManualFill("c", "t", { autoFill: false }), true, "저절로 채우기를 껐으면 띄운다");
  await assert.rejects(autoFill(mk({ type: "fail", result: "HTTP 401 invalid api key" }), store, { chaId: "c", chatId: "t", chat }));
  assert.equal(needsManualFill("c", "t"), true); assert.equal(needsManualFill("c", "다른 채팅"), false);
  await autoFill(mk({ type: "success", result: "race|세라|인간" }), store, { chaId: "c", chatId: "t", chat, force: true });
  assert.equal(needsManualFill("c", "t"), false); assert.deepEqual(featureGaps(f), []);
});
