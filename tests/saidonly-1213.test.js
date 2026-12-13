// 12-13 Lua 봇이 내 말 앞에 붙인 자료 때문에 기억 분석이 내 말을 놓치고(앞 3,000자만 읽음) 회상 검색어가 자료로 차던 문제(engine/saidonly.js)
import test from "node:test";
import assert from "node:assert/strict";
import { saidOnly } from "../src/engine/saidonly.js";
import { storyText, messageText, extractRpAt } from "../src/data/pot/chat-source.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryRunner } from "../src/data/memoryrunner.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";
const ME = "나는 미나에게 옥상 열쇠를 건넨다.", DATA = `<!--X_P_START-->\n${"승객 수치 7, 거리 3, 날씨 폭우\n".repeat(250)}<!--X_P_END-->`, OOC = "<!--X_OOC-->\n(OOC : 자료를 참고해 쓰세요.)", FULL = `${DATA}\n\n${ME}\n\n${OOC}`;
test("확실한 표시가 있는 글만 빼고, 없으면 그대로", () => {
  assert.equal(saidOnly(FULL), ME); assert.equal(saidOnly(`${DATA}\n\n${OOC}`), ""); assert.equal(saidOnly(`앞말\n${DATA}\n뒷말`), "앞말\n\n뒷말");
  for (const x of [ME, "  (OOC: 천천히 써 줘) 가자  \n\n\n", "<!-- 메모 --> 가자", "<!--A_START-->안 닫힘", "<!--A_START-->x<!--B_END-->", "<!--BOOCH--> 가자", "<!-- dusk-roll:3 --> 가자"]) assert.equal(saidOnly(x), x);
});
test("위키: 읽는 글은 내 말만, 대조하는 글은 원문 그대로. 버튼만 누른 턴은 더 앞의 말과 짝짓지 않는다", () => {
  const m = { role: "user", data: FULL, chatId: "u2" }; assert.equal(storyText(m), ME); assert.ok(messageText(m).includes("승객 수치"));
  const r = extractRpAt({ message: [{ role: "user", data: "옛말", chatId: "u1" }, { role: "user", data: `${DATA}\n\n${OOC}`, chatId: "u2" }, { role: "char", data: "응답", chatId: "a" }] }, 2); assert.equal(r.user.id, "u2"); assert.equal(r.user.text, ".");
});
const LONG = "비가 내리는 옥상에서 미나가 하루의 손을 잡고 오래 숨겨 둔 비밀을 처음으로 털어놓았다. 하루는 아무 대답도 하지 못했다. ".repeat(2);
const setup = () => { const m = new Map(), chat = { id: "t1", message: [{ role: "char", data: LONG, chatId: "a0" }, { role: "user", data: FULL, chatId: "u1" }, { role: "char", data: LONG + "끝", chatId: "a1" }] }, character = { chaId: "c1", name: "봇", chats: [chat] };
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => character, getChatFromIndex: async () => chat, addRisuScriptHandler: async () => {}, addRisuReplacer: async (n, f) => { api.rep = f; } };
  return { api, chat, store: createMemoryStore(api) }; };
test("기억 분석에 내 말이 들어가고 자료는 안 들어간다. 채팅 원문은 그대로", async () => {
  const { api, chat, store } = setup(); await store.updateIndex((i) => { i.settings.staged = false; i.settings.confirm = "now"; }); let sent = "";
  await createMemoryRunner(api, { store, call: async (msgs) => { sent += JSON.stringify(msgs); return "{}"; } }).analyzeAt(0, 0, [2], { manual: true }).catch(() => {});
  assert.ok(sent.includes(ME)); assert.ok(!sent.includes("승객 수치")); assert.ok(!sent.includes("자료를 참고해")); assert.equal(chat.message[1].data, FULL);
});
test("의미 검색어는 내 말이다", async () => {
  const { api, chat, store } = setup(); const ask = "미나가 옥상 열쇠를 어디에 두었다고 했는지 떠올리면서 천천히 계단을 다시 올라가 본다."; chat.message.push({ role: "user", data: `${DATA}\n\n${ask}\n\n${OOC}`, chatId: "u2" });
  await store.updateFolder("c1", "t1", (f) => { f.people = { 미나: { name: "미나", ctx: "always", records: [{ id: "r", at: 0, kind: "A", text: "미나는 바다를 좋아한다", imp: 3 }] } }; }); const seen = [];
  const inj = createMemoryInjector(api, { store, embedder: { cfg: () => ({}), scores: async (_k, _f, q) => { seen.push(q); return null; }, rawScores: async () => null } }); await inj.start();
  await api.rep(chat.message.map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data, memo: x.chatId })), "model"); await inj.stop?.(); assert.deepEqual(seen, [ask]);
});
