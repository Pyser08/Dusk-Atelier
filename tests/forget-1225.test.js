// 12-25 화면에서 직접 지우거나 고친 기억은 이미 보낸 글(이어붙이기 장부·자동 맞춤)에서도 바로 빠진다
import test from "node:test";
import assert from "node:assert/strict";
import { linesIn, goneLines, goneMatcher, scrubText } from "../src/engine/forget.js";
import { deleteRecord } from "../src/engine/memorydelete.js";
import { forgetting } from "../src/ui/screens/memory/memstore.js";
import { createGemTail } from "../src/data/gemtail.js";
const u = (id, t) => ({ role: "user", memo: id, content: t }), a = (id, t) => ({ role: "assistant", memo: id, content: t }), sys = { role: "system", content: "시스템 지침 ".repeat(200) }, flat = (l) => l.map((m) => m.content).join("\n");
const mk = () => { const mem = new Map(); return { mem, api: { pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) } } }; };
const A = "리안이 지하실에 숨긴 편지를 태웠다", B = "리안과 시장에서 사과를 샀다";

test("지운 글만 찾는다: 위키 이력·지운 목록에 남은 사본과 번호·날짜는 세지 않는다", () => {
  const f = { people: { 리안: { name: "리안", records: [{ id: "r1", act: A, when: "3월 2일", at: 3 }, { id: "r2", act: B, when: "3월 3일", at: 4 }] } }, tomb: [], wiki: { history: [{ before: { text: A } }], documents: { d: { title: "리안", sections: [{ body: "밝다\n편지를 자주 쓴다" }] } } } };
  const was = linesIn(f); deleteRecord(f, "리안", "r1"); f.wiki.documents.d.sections[0].body = "밝다";
  assert.deepEqual(goneLines(was, linesIn(f)).sort(), [A, "편지를 자주 쓴다"].sort());
});
test("줄 찾기: {{user}}가 이름으로 바뀌어도, 뒤가 잘려도 찾고 짧은 말은 낱말일 때만", () => {
  const hit = goneMatcher(["{{user}}에게 비밀 지도를 건넸다", "가".repeat(50) + "나다라", "사과"]);
  assert.ok(hit("- 민준에게 비밀 지도를 건넸다. (3일 전)")); assert.ok(hit("- " + "가".repeat(45) + "…")); assert.ok(hit("좋아하는 것: 사과")); assert.ok(hit("사과를 좋아함")); assert.ok(!hit("사과했다고 말했다")); assert.ok(!hit("민준에게 지도를 보여 줬다"));
  assert.equal(scrubText(`[Dusk Memory]\n- ${A}`, goneMatcher([A])), "", "머리줄만 남으면 비운다");
});

for (const autoFit of [false, true]) for (const refresh of [false, true]) test(`지운 기억은 다음 요청부터 안 가고, 다른 기억과 앞부분은 그대로다(자동 맞춤 ${autoFit ? "켬" : "끔"}${refresh ? "·새로고침" : ""})`, async () => {
  const { api } = mk(); let g = createGemTail(api), mem = [A, B, "창고 열쇠는 리안이 가지고 있다"]; const chat = { message: [{ role: "user", chatId: "u1", data: "안녕 하세요" }, { role: "char", chatId: "a1", data: "어서 오세요 손님" }, { role: "user", chatId: "u2", data: "가게를 둘러본다" }] };
  const send = async (n) => { const l = chat.message.map((m) => (m.role === "user" ? u : a)(m.chatId, m.data)), out = await g.apply([sys, ...l.slice(0, -1), { role: "system", content: `[Dusk Memory]\n${mem.map((x) => `- ${x}`).join("\n")}` }, l.at(-1)], chat, "b|c", { append: true, autoFit }); chat.message.push({ role: "char", chatId: `a${n}`, data: `그래요 ${n}번 손님` }, { role: "user", chatId: `u${n + 1}`, data: `다음 물건 ${n}` }); return out; };
  await send(2); const two = await send(3); assert.ok(flat(two).includes(A), "앞 턴 블럭에 남아 있다"); await g.flush(); if (refresh) g = createGemTail(api);
  const folder = { people: { 리안: { name: "리안", records: mem.map((act, i) => ({ id: `r${i}`, act })) } } }, st = forgetting({ updateFolder: async (_c, _t, fn) => fn(folder) }, () => ({ gemTail: g }));
  await st.updateFolder("b", "c", (f) => { deleteRecord(f, "리안", "r0"); }); mem = mem.slice(1);
  const three = await send(4), t = flat(three); assert.ok(!t.includes(A), t.slice(-600)); for (const x of mem) assert.equal(t.split(x).length - 1, 1, `한 번만 있다: ${x}`);
  assert.equal(three[0].content, two[0].content); await g.flush(); g = createGemTail(api); assert.ok(!flat(await send(5)).includes(A), "새로고침해도 되살아나지 않는다");
});
test("고치면 옛 글은 빠지고 새 글이 가고, 되돌리면 다시 간다. 통째로 지우면 모두 빠진다", async () => {
  const { api } = mk(), g = createGemTail(api); let mem = [A, B]; const chat = { message: [{ role: "user", chatId: "u1", data: "안녕 하세요" }, { role: "char", chatId: "a1", data: "어서 오세요" }, { role: "user", chatId: "u2", data: "가게를 본다" }] };
  const send = async (n) => { const l = chat.message.map((m) => (m.role === "user" ? u : a)(m.chatId, m.data)), cell = mem.length ? [{ role: "system", content: `[Dusk Memory]\n${mem.map((x) => `- ${x}`).join("\n")}` }] : [], out = await g.apply([sys, ...l.slice(0, -1), ...cell, l.at(-1)], chat, "b|c", { append: true }); chat.message.push({ role: "char", chatId: `a${n}`, data: `그래요 ${n}` }, { role: "user", chatId: `u${n + 1}`, data: `또 ${n}` }); return flat(out); };
  await send(2); const C = "리안이 편지를 금고에 넣었다"; await g.forget("b|c", [A]); mem = [C, B]; let t = await send(3); assert.ok(!t.includes(A) && t.includes(C) && t.includes(B));
  await g.forget("b|c", [C]); mem = [A, B]; t = await send(4); assert.ok(t.includes(A) && !t.includes(C));
  const st = forgetting({ deleteBot: async () => 1 }, () => ({ gemTail: g })); mem = []; await st.deleteBot("b"); t = await send(5); assert.ok(!t.includes(A) && !t.includes(B));
});
test("옛 캐싱 애드온(forget 없음)이면 저장만 하고, 알리다 실패해도 저장은 된다. 다시 쓰는 기억 묶음도 버린다", async () => {
  const f = { a: { act: A } }, base = { updateFolder: async (_c, _t, fn) => fn(f), resetAll: async () => 3, getIndex: () => 7 }, drop = [];
  assert.equal(await forgetting(base, () => ({ gemTail: {} })).updateFolder("b", "c", () => 1), 1); assert.equal(forgetting(base, () => null).getIndex(), 7);
  const w = forgetting(base, () => ({ dropBlock: async (...x) => void drop.push(x), gemTail: { forget: async () => { throw new Error("고장"); } } }));
  assert.equal(await w.updateFolder("b", "c", () => 5), 5); assert.deepEqual(drop, [], "사라진 글이 없으면 알리지 않는다");
  assert.equal(await w.updateFolder("b", "c", (x) => { delete x.a; return 2; }), 2); assert.equal(await w.resetAll(), 3); assert.deepEqual(drop, [["b|c", false], ["", true]]);
});
