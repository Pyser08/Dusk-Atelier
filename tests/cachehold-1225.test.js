// 12-25 캐시 깨짐 줄이기: 앞 대화 붙들기 · 봉인 · 새로고침 저장 · 훅 사이에 낀 요청
import test from "node:test";
import assert from "node:assert/strict";
import { holdFront, holdBudget, slidOff } from "../src/engine/holdfront.js";
import { createAutoFit, autoFit, autoFitToJSON, autoFitFromJSON, fillRefs, syncSent, bareCells } from "../src/engine/autofit.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";
import { createMemoryStore } from "../src/data/memorystore.js";

const sys = (c) => ({ role: "system", content: c }), u = (n, c = `내 말 ${n}`) => ({ role: "user", content: c, memo: `u${n}` }), a = (n) => ({ role: "assistant", content: `답 ${n} ` + "본문 ".repeat(40), memo: `a${n}` });
const talk = (from, to) => { const l = []; for (let i = from; i < to; i++) l.push(u(i), a(i)); return [...l, u(to)]; };
const chatOf = (to, fix = (m) => m) => ({ message: talk(1, to).map((m) => fix({ chatId: m.memo, data: m.content, role: m.role === "user" ? "user" : "char" })) });

test("붙들기: 리스가 민 앞 대화를 직전에 보낸 그대로 되살린다", () => {
  const prev = [sys("지침"), ...talk(1, 6)], now = [sys("지침"), ...talk(3, 7)], r = holdFront(now, prev, { chat: chatOf(7), room: 5000 });
  assert.equal(r.n, 4); assert.deepEqual(r.messages.map((m) => m.memo ?? "s"), ["s", ...talk(1, 7).map((m) => m.memo)]);
  assert.equal(now.length, 10, "받은 요청은 그대로");
});
test("붙들지 않는다: 지운 말·고친 말·숨긴 말·Dusk가 자른 말·자리가 모자람·밀린 게 아님", () => {
  const prev = [sys("지침"), ...talk(1, 6)], now = [sys("지침"), ...talk(3, 7)], n = (o) => holdFront(now, prev, { chat: chatOf(7), room: 5000, ...o });
  { const c = chatOf(7); c.message.splice(1, 1); assert.equal(n({ chat: c }).n, 0, "지운 말"); }
  assert.equal(n({ intact: (id) => id !== "a1" }).n, 0, "고친 말"); assert.equal(n({ chat: chatOf(7, (m) => (m.chatId === "u2" ? { ...m, disabled: true } : m)) }).n, 0, "숨긴 말");
  assert.equal(n({ chat: chatOf(7, (m) => (m.chatId === "a2" ? { ...m, disabled: "allBefore" } : m)) }).n, 0, "여기까지 숨김"); assert.equal(n({ cutAt: 3 }).n, 0, "Dusk가 자른 말");
  { const r = n({ room: 20 }); assert.equal(r.n, 0); assert.ok(r.over > 20, "넘으면 한꺼번에 놓는다"); }
  assert.deepEqual(slidOff([sys("지침"), ...talk(1, 7)], prev), []); assert.deepEqual(slidOff([sys("지침"), ...talk(20, 22)], prev), [], "전혀 다른 대화"); assert.equal(n({ room: 0 }).n, 0);
});
test("붙들 양: 최대 컨텍스트의 30%까지만", () => {
  const l = [sys("규칙 ".repeat(20000)), ...talk(1, 30)]; assert.ok(holdBudget(l, 10000) <= 3000); assert.ok(holdBudget(l, 200000) < 60000); assert.equal(holdBudget([], 100000), 0);
});
test("봉인: 내 말 뒤 지침이 커도 직전 요청이 그대로 앞에 남는다(전체가 이어져야 하는 모델만)", () => {
  const post = sys("뒤 지침 " + "규칙 ".repeat(1500)), S = createAutoFit(), p = autoFit(S, [sys("지침"), ...talk(1, 3), post], { whole: true }).messages, r = autoFit(S, [sys("지침"), ...talk(1, 4), post], { whole: true });
  assert.equal(r.info.why, "seal"); assert.deepEqual(r.messages.slice(0, p.length), p); assert.equal(r.messages.at(-1).content, post.content, "이번 지침도 끝에 있다");
  const T = createAutoFit(); autoFit(T, [sys("지침"), ...talk(1, 3), post]); assert.notEqual(autoFit(T, [sys("지침"), ...talk(1, 4), post]).info.why, "seal");
  const off = autoFit(S, [sys("지침"), ...talk(1, 5)], { whole: true }).messages; assert.ok(off.some((m) => m.content.includes("No longer applies") && m.content.includes("뒤 지침")), "꺼진 지침은 알린다");
});
test("고친 말·지운 말은 봉인해도 남지 않는다", () => {
  const S = createAutoFit(); autoFit(S, [sys("지침"), ...talk(1, 5)], { whole: true }); const now = [sys("지침"), ...talk(1, 5)]; now[8] = { ...now[8], content: "고친 답" };
  const r = autoFit(S, now, { whole: true }).messages, all = r.map((m) => m.content).join("\n"); assert.ok(all.includes("고친 답")); assert.equal(all.includes(a(4).content), false);
});
test("새로고침 저장: 대화 글은 적지 않고 채팅에서 되살린다. 그사이 고친 말은 앞까지만 지킨다", () => {
  const S = createAutoFit(), l = [sys("지침"), ...talk(1, 5)]; autoFit(S, l, { whole: true }); const text = (c) => (id) => c.message.find((m) => m.chatId === id)?.data ?? null;
  const j = JSON.parse(JSON.stringify(autoFitToJSON(S, text(chatOf(5))))); assert.equal(JSON.stringify(j).includes("본문"), false);
  const R = autoFitFromJSON(j, text(chatOf(5))); assert.deepEqual(bareCells(R.prev), l);
  const late = autoFitFromJSON(j); assert.ok(late.prev.some((m) => m.ref)); assert.deepEqual(JSON.parse(JSON.stringify(autoFitToJSON(late))), j, "채팅 없이 읽었다 다시 적어도 그대로"); fillRefs(late, text(chatOf(5))); assert.deepEqual(bareCells(late.prev), l);
  const E = autoFitFromJSON(j, text(chatOf(5, (m) => (m.chatId === "a3" ? { ...m, data: "고침" } : m)))); assert.equal(E.prev.find((m) => m.memo === "a3").content, "");
});
test("보낸 것에 맞추기: 뒤 단계가 뺀 칸과 바꾼 역할을 다음 턴 기준에 반영한다", () => {
  const S = createAutoFit(), l = [sys("지침"), sys("같은 글"), ...talk(1, 2), sys("뒤")]; autoFit(S, l); syncSent(S, [...l.slice(0, -1), { role: "user", content: "뒤" }]); assert.equal(S.prev.at(-1).role, "user");
  syncSent(S, l.filter((m) => m.content !== "같은 글")); assert.equal(S.prev.length, l.length - 1); syncSent(S, [sys("전혀 다른 요청")]); assert.equal(S.prev.length, l.length - 1);
});

async function setup() {
  const kv = new Map(), chat = { id: "t", message: [] }, char = { chaId: "c", name: "봇", globalLore: [] }, logs = []; let rep = null, n = 0;
  const api = { getDatabase: async () => ({ plugins: [] }), requestPluginPermission: async () => true, getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v), removeItem: async (k) => void kv.delete(k) },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => char, getChatFromIndex: async () => structuredClone(chat), addRisuReplacer: async (t, f) => { rep = f; } };
  const store = createMemoryStore(api), inj = createMemoryInjector(api, { store, log: (...x) => logs.push(x.join(" ")) }); await inj.start(); inj.setFinal(true); let fits = 0;
  { const t = inj.gemTail, f = t.apply; t.apply = (...x) => { fits++; return f(...x); }; const g = t.track; t.track = (...x) => { fits++; return g(...x); }; }
  const build = (asSys) => [{ role: "system", content: "지침" }, ...chat.message.map((x) => (asSys ? { role: "system", content: `${x.role === "user" ? "user" : "assistant"}: ${x.data}` } : { role: x.role === "user" ? "user" : "assistant", content: x.data, memo: x.chatId }))];
  const say = () => { n++; chat.message.push({ role: "user", data: `내 말 ${n}`, chatId: `u${n}` }); }, answer = () => chat.message.push({ role: "char", data: `답 ${n}`, chatId: `a${n}` });
  return { inj, rep: (m) => rep(structuredClone(m), "model"), fin: (m) => inj.finalRequest(structuredClone(m), "model"), build, say, answer, logs, get fits() { return fits; }, get n() { return n; } };
}
const side = [{ role: "system", content: "번역 지시" }, { role: "user", content: "이 글을 번역해" }];
test("기억 훅과 맨 뒤 훅 사이에 다른 모듈이 메인 모델을 불러도 본 요청의 맞춤은 그대로 돈다", async () => {
  const s = await setup();
  for (let i = 0; i < 4; i++) { s.say(); const mine = await s.rep(s.build()), other = await s.rep(side), o = await s.fin(other); assert.ok(o.some((m) => m.content.includes("번역해"))); assert.ok(!o.some((m) => m.content.includes(`내 말 ${s.n}`)), "다른 요청에 본 대화가 섞이지 않는다");
    const before = s.fits, out = await s.fin(mine); assert.equal(s.fits, before + 1, `${s.n}턴 맞춤`); assert.ok(out.some((m) => m.content.includes(`내 말 ${s.n}`))); s.answer(); }
});
test("대화를 모두 system으로 보내는 프리셋에서도 앱을 켠 첫 턴부터 맞춤이 돈다", async () => {
  const s = await setup(); for (let i = 0; i < 3; i++) { s.say(); const before = s.fits; await s.fin(await s.rep(s.build(true))); assert.equal(s.fits, before + 1, `${s.n}턴`); s.answer(); }
});
test("답을 다시 뽑은 턴에 알린 '꺼짐'은 다음 턴에도 남는다(예전엔 빠져서 꺼진 로어북을 계속 따랐다)", () => {
  const lore = sys("로어 3번 " + "설정 ".repeat(300)), S = createAutoFit(), L = (n, on) => [sys("지침 " + "규칙 ".repeat(400)), ...(on ? [lore] : []), ...talk(1, n)], off = (l) => l.some((m) => m.content.includes("No longer applies\n- “로어 3번"));
  autoFit(S, L(2, false)); autoFit(S, L(3, true)); assert.ok(off(autoFit(S, L(3, false)).messages), "다시 뽑은 턴"); assert.ok(off(autoFit(S, L(4, false)).messages), "다음 턴"); assert.ok(off(autoFit(S, L(5, false)).messages), "그다음 턴");
});
