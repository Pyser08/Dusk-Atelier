// 신고 #320-19: 보낼 때마다 봇 통째(딸린 채팅 전부)를 여러 번 읽고 몇 초씩 붙잡던 것
import test from "node:test";
import assert from "node:assert/strict";
import { slimBot } from "../src/engine/slimbot.js";
import { scopeIsCopy } from "../src/engine/pot/chat-scope.js";
import { readChar, readCharNow, fullChat, dropReads, dropNowReads } from "../src/data/apiread.js";
import { isChatGenerating as isGenerating } from "../src/engine/chattext.js";
const F = "risupotWikiScopeId", say = (n) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `${i} ` + "가".repeat(500) }));
const bot = () => ({ chaId: "b", name: "봇", chatPage: 1, globalLore: [{ key: "k" }], chats: [
  { id: "c0", name: "첫째", [F]: "c0", message: say(40), hypaV3Data: { big: "x".repeat(9999) } },
  { id: "c1", name: "지금", [F]: "c1", message: say(30), localLore: [{ key: "l" }] },
  { id: "c2", name: "분기", [F]: "c0", message: [...say(10), { role: "char", data: "{{specialcomment::branchedfrom::c0::x}}" }, ...say(4)] },
  { id: "c3", name: "생성 중", message: [...say(3), { role: "char", data: "", isStreaming: true }] }] });
test("지금 채팅만 글까지, 나머지는 이름표·개수·생성 중 표시만. 원본은 그대로", () => {
  const b = bot(), copy = structuredClone(b), s = slimBot(b);
  assert.deepEqual(b, copy); assert.equal(s.chats[1], b.chats[1]); assert.deepEqual(s.globalLore, b.globalLore);
  assert.equal(s.chats[0].name, "첫째"); assert.equal(s.chats[0].id, "c0"); assert.equal(s.chats[0].message.length, 40); assert.equal(s.chats[0].hypaV3Data, undefined);
  assert.ok(JSON.stringify(s).length < JSON.stringify(b).length * 0.5); assert.equal(isGenerating(s), true);
  assert.equal(slimBot(b, [0]).chats[0], b.chats[0], "더 필요한 채팅"); assert.equal(slimBot(null), null);
});
test("분기한 채팅 가리기는 얇은 사본에서도 같은 답", () => {
  const b = bot(), s = slimBot(b);
  for (const i of [0, 1, 2]) assert.equal(scopeIsCopy(s.chats, i, b.chats[i], b.chats[i][F]), scopeIsCopy(b.chats, i, b.chats[i], b.chats[i][F]), `채팅 ${i}`);
  assert.equal(scopeIsCopy(s.chats, 2, b.chats[2], "c0"), true);
  // 분기의 분기: 범위 주인(c0)이 지워져 표식으로만 가릴 수 있을 때
  const g = { chatPage: 0, chats: [{ id: "n2", [F]: "c0", message: [{ data: "{{specialcomment::branchedfrom::n1::x}}" }] }, { id: "n1", [F]: "c0", message: [{ data: "{{specialcomment::branchedfrom::c0::x}}" }] }] };
  for (const page of [0, 1]) for (const i of [0, 1]) assert.equal(scopeIsCopy(slimBot({ ...g, chatPage: page }).chats, i, g.chats[i], "c0"), scopeIsCopy(g.chats, i, g.chats[i], "c0"));
});
test("한 번에 여러 곳이 물어도 한 번만 읽고, 다른 채팅의 글은 그 채팅만 읽는다", async () => {
  dropReads(); dropNowReads(); let n = 0, m = 0; const api = { getCharacterFromIndex: async () => { n++; return bot(); }, getChatFromIndex: async (c, t) => { m++; return bot().chats[t]; } };
  const [a, b] = await Promise.all([readCharNow(api, 0), readCharNow(api, 0)]); assert.equal(n, 1); assert.equal(a, b);
  assert.equal((await fullChat(api, a, 0, 1)).message.length, 30); assert.equal(m, 0);
  assert.match((await fullChat(api, a, 0, 0)).message[0].data, /가/); assert.equal(m, 1);
  assert.match((await readChar(api, 0, 0)).chats[0].message[0].data, /가/, "번호를 주면 그 채팅도 글까지"); dropReads(); dropNowReads();
});
