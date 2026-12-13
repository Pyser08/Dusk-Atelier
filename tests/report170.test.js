// 신고 #170: 턴 기록과 짝이 안 맞아도 본문에 dusk-roll 주석이 있으면 주사위 상자를 그린다
import test from "node:test";
import assert from "node:assert/strict";
import { createTurnInfo } from "../src/data/turninfo.js";
const MARK = "<!-- dusk-roll: 경비병 설득 | hard | 62 | fail -->", has = (t) => /x-dusk="dice"/.test(t);
async function rig({ show = true, chat = [] } = {}) {
  const store = new Map(), api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => void store.set(k, v) }, addRisuReplacer: async () => {}, addRisuScriptHandler: async () => {}, getDatabase: async () => ({}),
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chats: [{}] }), getChatFromIndex: async () => ({ message: chat }) };
  let dice = null; const t = createTurnInfo(api, { chip: false, quietMs: 5, diceSource: () => dice }); await t.start(); await t.setDiceShow(show);
  return { t, chat, roll: (rolls) => { dice = { at: Date.now(), rolls, cuts: { easy: 20, normal: 50, hard: 75, extreme: 95 }, mode: "reinterpret" }; } };
}
test("기록이 없는(밀려난) 옛 응답: 주석만으로 상자, 모르는 확률은 안 적음", async () => {
  const old = `오래된 응답입니다. 경비병이 고개를 저었다.\n${MARK}`, { t } = await rig({ chat: [{ role: "char", data: old }] });
  const out = await t.onDisplay(old); assert.ok(has(out)); assert.match(out, /경비병 설득/); assert.match(out, /어려움/); assert.match(out, /실패/); assert.doesNotMatch(out, /성공 \d+%/);
  assert.equal(await t.onDisplay(out), out, "두 번 안 붙음");
});
test("출력 뒤 다른 플러그인이 본문을 통째로 바꿔도 상자가 남는다", async () => {
  const { t, chat, roll } = await rig(); await t.beforeRequest([{ role: "user", content: "설득한다" }], "model"); roll([62, 80, 5]);
  const raw = `<Thoughts>이 장면은 이렇게 가자</Thoughts>경비병이 노려본다.\n${MARK}`; await t.onOutput(raw);
  const changed = `<img src="a.png">\n창을 든 사내가 앞을 막아선다.\n${MARK}`; chat.push({ role: "char", data: changed }); assert.ok(has(await t.onDisplay(changed)));
});
test("짝이 맞으면 예전처럼 당시 확률까지 보여 준다", async () => {
  const { t, chat, roll } = await rig(); await t.beforeRequest([{ role: "user", content: "설득한다" }], "model"); roll([62, 80, 5]);
  const raw = `경비병이 노려보며 창을 고쳐 쥔다.\n${MARK}`; await t.onOutput(raw); chat.push({ role: "char", data: raw }); assert.match(await t.onDisplay(raw), /성공 26%/);
});
test("안 그리는 때: 표시 꺼짐 · 채팅에 없는 글 · 내 말 · 주석 없음", async () => {
  const x = `경비병 이야기입니다.\n${MARK}`;
  assert.ok(!has(await (await rig({ show: false, chat: [{ role: "char", data: x }] })).t.onDisplay(x)));
  assert.ok(!has(await (await rig()).t.onDisplay(x))); assert.ok(!has(await (await rig({ chat: [{ role: "user", data: x }] })).t.onDisplay(x)));
  assert.ok(!has(await (await rig({ chat: [{ role: "char", data: "주석 없는 응답" }] })).t.onDisplay("주석 없는 응답")));
});
