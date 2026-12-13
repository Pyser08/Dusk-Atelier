// 신고 #169: 프롬프트 정규식이 오래된 내 말을 빼거나 바꿀 때 자동으로 되살리기
import test from "node:test";
import assert from "node:assert/strict";
import { createGemTail } from "../src/data/gemtail.js";
import { cacheNote } from "../src/engine/cacheview.js";
import { promptPrint, printHit, reviveUsers } from "../src/engine/revive.js";

const PROMPT = (n) => Array.from({ length: 20 }, (_, i) => `${n} 프롬프트 지침 ${i}번째 줄은 이렇게 길게 적혀 있다`).join("\n");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function rig(kv = new Map()) {
  const h = { kv, info: null }; const api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, getDatabase: async () => ({}) };
  h.open = () => { h.g = createGemTail(api, { onSent: (x) => { h.info = x; } }); }; h.open();
  h.msgs = []; h.t = 0;
  h.say = () => { h.msgs.push({ role: "char", data: `응답 ${h.t} 입니다`, chatId: `a${h.t}` }, { role: "user", data: `내 말 ${h.t}`, chatId: `u${h.t}` }); h.t++; };
  // window: 마지막 몇 개 메시지 안의 내 말만 남기나(Infinity = 정상 프롬프트)
  h.send = async ({ window = 4, prompt = "가", key = "봇|채팅", opts = {}, bot = "" } = {}) => {
    const last = h.msgs.length - 1, me = h.msgs[last], hist = h.msgs.slice(0, -1).filter((m, i) => !m.disabled && (m.role !== "user" || i > last - window)).map((m) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: `<n>${m.data}</n>` }));
    const out = await h.g.apply([{ role: "system", content: PROMPT(prompt) + bot }, ...hist, { role: "system", content: `[Dusk Memory]\n- 기억 ${h.t}` }, { role: "user", memo: me.chatId, content: me.data }], { message: [...h.msgs] }, key, { botTexts: bot ? [bot] : [], ...opts });
    h.ids = out.filter((m) => m.memo?.startsWith?.("u")).map((m) => m.memo); h.out = out; return out;
  };
  h.run = async (n, o) => { for (let i = 0; i < n; i++) { h.say(); await h.send(o); } };
  return h;
}
test("2턴 연속 빠지면 되살리고, 채팅·요청 원본은 그대로", async () => {
  const h = rig(); await h.run(3); assert.equal(h.info.append.revive, undefined); await h.run(5); assert.ok(h.info.append.revive > 0);
  const before = JSON.stringify(h.msgs); h.say(); await h.send(); assert.deepEqual(h.msgs.slice(0, -2), JSON.parse(before));
  const at = (id) => h.out.findIndex((m) => m.memo === id); assert.ok(at("a3") < at("u3") && at("u3") < at("a4"), "원래 자리");
  assert.equal(new Set(h.ids).size, h.ids.length, "겹치지 않음"); assert.match(cacheNote({ n: 5, append: h.info.append }), /되살려/);
});
test("정상 프롬프트와 이어붙이기 끈 채팅은 건드리지 않는다", async () => {
  const h = rig(); await h.run(10, { window: Infinity }); assert.equal(h.info.append.revive, undefined); assert.equal(h.kv.has("dusk-cache-revive"), false);
  const k = rig(); await k.run(10, { opts: { append: false } }); assert.equal(k.info.append.revive, undefined); assert.equal(k.ids.length, 2);
});
test("리롤은 감지 횟수에 넣지 않고, 되살린 모양도 같다", async () => {
  const h = rig(); await h.run(8); const a = JSON.stringify(h.ids); await h.send(); assert.equal(JSON.stringify(h.ids), a);
  const k = rig(); await k.run(3); for (let i = 0; i < 4; i++) await k.send(); assert.equal(k.info.append.revive, undefined);
});
test("직접 지움·고침·비활성화한 말과 앞에서 잘린 대화는 되살리지 않는다", async () => {
  const h = rig(); await h.run(9); assert.ok(h.ids.includes("u3") && h.ids.includes("u4") && h.ids.includes("u5"));
  h.msgs.splice(h.msgs.findIndex((m) => m.chatId === "u3"), 1); h.msgs.find((m) => m.chatId === "u4").data = "고침"; h.msgs.find((m) => m.chatId === "u5").disabled = true;
  await h.run(1); for (const id of ["u3", "u4", "u5"]) assert.equal(h.ids.includes(id), false, id);
  const held = new Map([["u0", { h: "4:x", s: "x" }]]); assert.equal(reviveUsers([{ role: "assistant", memo: "a1", content: "b" }], { message: [{ role: "user", data: "1", chatId: "u0" }, { role: "char", data: "b", chatId: "a1" }, { role: "user", data: "2", chatId: "u1" }] }, held).n, 0);
});
test("새로고침 뒤에도 이어진다", async () => {
  const h = rig(); await h.run(8); const ids = h.ids; await wait(900); h.open(); await h.run(1); assert.deepEqual(h.ids, [...ids, "u8"]);
});
test("같은 프롬프트면 새 채팅·다른 봇에서 처음부터, 다른 프롬프트면 멈춘다", async () => {
  const h = rig(); await h.run(6, { bot: "\n첫 봇만의 설명 문장이 여기에 길게 적혀 있다" });
  const k = rig(h.kv); await k.run(4, { key: "다른봇|새채팅" }); assert.ok(k.ids.includes("u1"), "첫 번째로 빠진 말부터");
  await k.run(3, { key: "다른봇|새채팅", prompt: "나", window: Infinity }); const off = k.info.append.revive; assert.equal(off, undefined);
  const z = rig(h.kv); await z.run(3, { key: "셋째|채팅", prompt: "다" }); assert.equal(z.info.append.revive, undefined);
});
test("지문에 봇 글·Dusk 글이 안 들어가고 저장에도 글이 없다", async () => {
  const b = "그는 북쪽 탑에 사는 마법사이며 말이 적다", p = promptPrint([{ role: "system", content: PROMPT("가") + "\n" + b }, { role: "system", content: "[Dusk Memory]\n이 줄은 지문에 들어가면 안 되는 기억이다" }], [b]); assert.equal(p.length, 20); assert.equal(printHit(p, p), 1);
  const h = rig(); await h.run(6, { key: "bot-id|chat" }); assert.doesNotMatch(h.kv.get("dusk-cache-revive"), /[가-힣]/);
});
// 12-12 누렁이 '쉼표쭈거': 오래된 AI 응답의 쉼표를 지우는 정규식
const commas = (n) => Array.from({ length: 14 }, (_, i) => `문장 ${n}의 ${i}번째 조각입니다`).join(", ");
function aiRig(edit) {
  const h = rig(); h.say = () => { h.msgs.push({ role: "char", data: commas(h.t), chatId: `a${h.t}` }, { role: "user", data: `내 말 ${h.t}`, chatId: `u${h.t}` }); h.t++; };
  h.send = async () => { const last = h.msgs.length - 1; h.out = await h.g.apply([{ role: "system", content: PROMPT("누") }, ...h.msgs.map((m, i) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: i < last - 5 ? edit(m.data) : m.data }))], { message: structuredClone(h.msgs) }, "bot|chat", {}); return h.out; };
  h.text = (id) => h.out.find((m) => m.memo === id)?.content; return h;
}
test("AI 응답: 매 턴 바뀌면 보낸 글로 되돌리고, 새로고침 뒤에도 같다", async () => {
  const h = aiRig((t) => t.replace(/,/g, "")); await h.run(9); assert.ok(h.info.append.reviveAi > 0); assert.equal(h.text("a5"), commas(5)); assert.match(cacheNote({ n: 5, append: h.info.append }), /AI 응답 \d+개/);
  const was = h.msgs.map((m) => h.text(m.chatId)); await wait(900); h.open(); await h.run(1); assert.deepEqual(h.msgs.slice(0, -2).map((m) => h.text(m.chatId)), was);
});
test("AI 응답: 고친 글은(새로고침이 끼어도) 되돌리지 않고, 크게 줄인 글은 보내기 직전 검사가 모아서 적용한다", async () => {
  const h = aiRig((t) => t.replace(/,/g, "")); await h.run(9); await wait(900); h.msgs.find((m) => m.chatId === "a5").data = "새로, 고친 응답"; h.open(); await h.run(1); assert.equal(h.text("a5"), "새로 고친 응답");
  const k = aiRig((t) => t.slice(0, 40)); await k.run(9); assert.equal(k.info.append.reviveAi, undefined); assert.ok(k.info.append.guard > 0); let d = 0; for (let i = 0; i < 40 && !d; i++) { await k.run(1); d = k.info.append.guardDrop ?? 0; } assert.equal(d, 20); assert.equal(k.text("a5").length, 40);   // 12-13 사용자 결정
});
test("20개가 모이면 한꺼번에 적용하고, 새로고침해도 뺀 글이 다시 살아나지 않는다", async () => {
  const h = rig(); let drop = 0; for (let i = 0; i < 40 && !drop; i++) { await h.run(1); drop = h.info.append.reviveDrop ?? 0; }
  assert.equal(drop, 20); assert.deepEqual(h.ids, h.ids.slice(-2), "프롬프트대로"); assert.match(cacheNote({ n: 9, append: h.info.append }), /20개를 이번에 한꺼번에/);
  const ids = h.ids; await h.send(); assert.deepEqual(h.ids, ids, "리롤도 같음");
  await wait(900); h.open(); await h.run(2); assert.equal(h.info.append.reviveDrop, undefined); assert.equal(h.ids.includes("u3"), false); assert.ok(h.info.append.revive <= 2); assert.ok(h.ids.includes(ids[0]), "그 뒤 것은 다시 모은다");
  await h.run(1, { window: Infinity }); assert.ok(h.ids.includes("u3"), "정규식을 끄면 프롬프트대로 돌아온다");
});
test("AI 응답도 모아서 적용한다", async () => {
  const h = aiRig((t) => t.replace(/,/g, "")); let drop = 0; for (let i = 0; i < 40 && !drop; i++) { await h.run(1); drop = h.info.append.reviveDrop ?? 0; }
  assert.equal(drop, 20); assert.doesNotMatch(h.text("a5"), /,/); await h.run(1); assert.doesNotMatch(h.text("a5"), /,/); assert.equal(h.info.append.reviveDrop, undefined);
});
