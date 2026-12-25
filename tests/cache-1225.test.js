// 12-25 캐싱 점검에서 재현한 버그들: 글이 빠지거나(②④) 옛 값이 계속 가거나(①) 꺼진 로어가 켜진 채로 남던 것(③)
import test from "node:test";
import assert from "node:assert/strict";
import { appendLedger, createLedger, ledgerToJSON, ledgerFromJSON, UPDATED } from "../src/engine/appendledger.js";
import { createAutoFit, autoFit, autoFitToJSON, autoFitFromJSON } from "../src/engine/autofit.js";
import { tagged } from "../src/engine/gemtail.js";
import { createGemTail } from "../src/data/gemtail.js";
import { verdict, isMiss } from "../src/engine/cacheview.js";
import { keepOf } from "../src/engine/cachescore.js";
import { isWarm } from "../src/engine/cachestats.js";
import { createLearn, observe } from "../src/engine/cachelearn.js";
const u = (id, t) => ({ role: "user", memo: id, content: t }), a = (id, t) => ({ role: "assistant", memo: id, content: t }), sys = { role: "system", content: "시스템 지침" };
const cell = (kind, t) => ({ role: "user", content: tagged(kind, t) }), flat = (l) => l.map((m) => m.content).join("\n");
const store = () => { const mem = new Map(); return { mem, api: { pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) } } }; };

test("① 같은 턴을 다시 보낼 때 숫자가 바뀌면, 보낸 블럭은 그대로 두고 바뀐 줄을 뒤에 덧붙인다", () => {
  let L = createLedger(); const head = [sys, u("u1", "안녕"), a("a1", "응")];
  const req = (d) => [...head, cell("note", `[Dusk · scene]\n지금: 3월 ${d}일 저녁\n장소: 카페`), u("u2", "간다")];
  const first = appendLedger(req(3), L).messages, b1 = first.at(-2).content;
  const second = appendLedger(req(10), L).messages, b2 = second.at(-2).content;
  assert.ok(b2.startsWith(b1), "앞부분은 글자까지 그대로(캐시)"); assert.ok(b2.includes(UPDATED)); assert.match(b2.slice(b1.length), /3월 10일/); assert.doesNotMatch(b2.slice(b1.length), /카페/, "안 바뀐 줄은 다시 안 보낸다");
  L = ledgerFromJSON(JSON.parse(JSON.stringify(ledgerToJSON(L))));   // 새로고침해도
  const third = appendLedger(req(12), L).messages.at(-2).content; assert.ok(third.startsWith(b1)); assert.match(third, /3월 12일/); assert.doesNotMatch(third, /3월 10일/, "덧붙인 글이 쌓이지 않는다");
  assert.equal(appendLedger(req(3), L).messages.at(-2).content, b1, "처음 값으로 돌아오면 처음 보낸 그대로");
  appendLedger(req(10), L);   // 다음 턴에 값이 3일로 돌아가면 다시 알린다(마지막으로 본 값은 10일)
  const next = appendLedger([...head, u("u2", "간다"), a("a2", "그래"), cell("note", "[Dusk · scene]\n지금: 3월 3일 저녁\n장소: 카페"), u("u3", "또")], L).messages; assert.match(next.at(-2).content, /3월 3일/);
});

const A = "이름: 하나\n성별: 여성\n직업: 학생\n소속: 푸른고등학교 2학년\n성격: 밝고 수다스럽다", B = "이름: 두리\n성별: 여성\n직업: 학생\n소속: 푸른고등학교 2학년\n성격: 조용하고 책을 좋아한다";
test("④ 양식이 같은 로어북: 새로 켜진 인물은 앞 인물과 같은 줄도 빼지 않고 보낸다", () => {
  const L = createLedger(); appendLedger([sys, u("u1", "안녕"), a("a1", "응"), cell("sys", A), u("u2", "간다")], L);
  const out = appendLedger([sys, u("u1", "안녕"), a("a1", "응"), u("u2", "간다"), a("a2", "그래"), cell("sys", A), cell("sys", B), u("u3", "두리")], L).messages.at(-2).content;
  assert.ok(out.includes(B), out); assert.ok(!out.includes("이름: 하나"), "이미 보낸 인물은 다시 안 보낸다");
});
test("④ 한 칸에 합쳐진 로어북도 새 인물 덩어리는 통째로", () => {
  const L = createLedger(), H = (n, x) => `## ${n}\n- 성별: 여성\n- 직업: 학생\n- 소속: 푸른고등학교 2학년\n- 성격: ${x}`; appendLedger([sys, u("u1", "안녕"), a("a1", "응"), cell("sys", H("하나", "밝다")), u("u2", "간다")], L);
  const out = appendLedger([sys, u("u1", "안녕"), a("a1", "응"), u("u2", "간다"), a("a2", "그래"), cell("sys", H("하나", "밝다") + "\n\n" + H("두리", "조용하다")), u("u3", "두리")], L).messages.at(-2).content;
  assert.ok(out.includes(H("두리", "조용하다")), out); assert.ok(!out.includes("## 하나"));
});
test("④ 값만 바뀐 글은 예전처럼 바뀐 줄만 보낸다(입력이 늘지 않게)", () => {
  const L = createLedger(), T = (n) => `[상태] 시각 ${n}시\n` + Array.from({ length: 30 }, (_, i) => `- 규칙 ${"가나다라마"[i % 5]}${i} 늘 같은 줄입니다`).join("\n"); appendLedger([sys, u("u1", "안녕"), a("a1", "응"), cell("sys", T(1)), u("u2", "간다")], L);
  const out = appendLedger([sys, u("u1", "안녕"), a("a1", "응"), u("u2", "간다"), a("a2", "그래"), cell("sys", T(2)), u("u3", "또")], L).messages.at(-2).content;
  assert.match(out, /시각 2시/); assert.doesNotMatch(out, /늘 같은 줄/);
});

const big = "고정 지침 문장. ".repeat(400);
function play(xs, { reload = false } = {}) {
  let S = createAutoFit(), hist = [], notes = [];
  xs.forEach((x, i) => { const out = autoFit(S, [{ role: "system", content: big }, ...(x ? [{ role: "system", content: x }] : []), ...hist, u("u" + i, `말 ${i} 입니다`)]).messages;
    const own = out.filter((m) => m.content.startsWith("[Dusk · prompt updates")); notes.push(own.length > (play.n ?? 0) ? own.at(-1).content : ""); play.n = own.length;
    hist = [...hist, u("u" + i, `말 ${i} 입니다`), a("a" + i, `답 ${i}`)]; if (reload && S.diverged) S = autoFitFromJSON(JSON.parse(JSON.stringify(autoFitToJSON(S)))); });
  play.n = 0; return notes;
}
for (const reload of [false, true]) test(`③ 자동 맞춤이 알린 글이 꺼지면 꺼졌다고 알리고, 다시 켜지면 다시 알린다${reload ? "(새로고침)" : ""}`, () => {
  const fire = "마을에 불이 났다. 모두 대피 중이다.", n = play([null, fire, fire, null, null, fire, null], { reload });
  assert.match(n[1], /### Added/); assert.equal(n[2], ""); assert.match(n[3], /### No longer applies[\s\S]*마을에 불/); assert.equal(n[4], "", "한 번만"); assert.match(n[5], /### Applies again[\s\S]*마을에 불/); assert.match(n[6], /### No longer applies/);
});
test("③ 바뀐 뒤 꺼진 글도 알리고, 새로 생긴 글이 바뀌면 '대신함'으로 알린다", () => {
  const n = play(["마을 상태\n불이 났다", "마을 상태\n불이 꺼졌다", null, null, "마을 상태\n불이 났다"]); assert.match(n[1], /### Updated/); assert.match(n[2], /### No longer applies/); assert.equal(n[3], ""); assert.match(n[4], /### Applies again/);
  const m = play([null, "마을 상태\n불이 났다", "마을 상태\n불이 꺼졌다", "마을 상태\n불이 꺼졌다", "마을 상태\n불이 났다"]); assert.match(m[2], /### Updated[\s\S]*꺼졌다/); assert.doesNotMatch(m[2], /### No longer applies/); assert.equal(m[3], ""); assert.match(m[4], /### Updated[\s\S]*불이 났다/);
});

for (const refresh of [false, true]) test(`② 지난 답에서 지운 문장은 ${refresh ? "새로고침한 뒤에도 " : ""}다시 보내지 않는다`, async () => {
  const { api } = store(), long = "첫 문장입니다. ".repeat(12), chat = { message: [{ role: "user", chatId: "u1", data: "안녕" }, { role: "char", chatId: "a1", data: long + "비밀 문장이에요. " + long }, { role: "user", chatId: "u2", data: "가자" }] };
  const req = () => { const l = chat.message.map((m) => (m.role === "user" ? u : a)(m.chatId, m.data.trim())); return [sys, ...l.slice(0, -1), { role: "system", content: "[Dusk Memory]\n기억 줄" }, l.at(-1)]; };
  let g = createGemTail(api); const send = async (n) => { const out = await g.apply(req(), chat, "b|c"); await g.flush(); chat.message.push({ role: "char", chatId: "a" + n, data: "그래" }, { role: "user", chatId: "u" + (n + 1), data: "또" + n }); return out; };
  await send(2); await send(3); chat.message[1].data = chat.message[1].data.replace("비밀 문장이에요. ", ""); if (refresh) g = createGemTail(api);
  assert.ok(!flat(await send(4)).includes("비밀 문장이에요"));
});
test("⑤ 잠깐 사이에 두 채팅을 보내도 자동 맞춤 기록을 둘 다 저장한다", async () => {
  const { api, mem } = store(), g = createGemTail(api), step = async (key, i, rule) => { const ms = []; for (let j = 0; j <= i; j++) { ms.push(u("u" + j, `말 ${j} 입니다`)); if (j < i) ms.push(a("a" + j, `답 ${j}`)); }
    await g.apply([{ role: "system", content: big }, { role: "user", content: rule }, ...ms], { message: ms.map((m) => ({ role: m.role === "user" ? "user" : "char", chatId: m.memo, data: m.content })) }, key, { autoFit: true }); };
  for (const k of ["b|1", "b|2"]) { await step(k, 0, "처음 규칙입니다. 이대로 하세요."); await step(k, 1, "전혀 다른 규칙으로 바꿨습니다."); } await g.flush();
  assert.deepEqual(Object.keys(JSON.parse(mem.get("dusk-autofit-v1") ?? '{"chats":{}}').chats).sort(), ["b|1", "b|2"]);
});

// 신고 #341·#343: 프로바이더가 글을 PDF·그림으로 바꿔 보내면(입력이 보낸 글의 절반도 안 됨) Dusk 칸·서버 탓으로 적고 '못 이어짐'으로 배웠다
test("⑥ 프로바이더가 글을 바꿔 보낸 턴은 그렇게 알려 주고, 깨짐으로 세거나 배우지 않는다", () => {
  const r = { hook: true, n: 6, gap: 60e3, input: 11962, prevIn: 11962, cached: 0, sentTok: 31000, own: { same: 30693, rest: 0, at: 9, role: "user" } };
  assert.match(verdict(r, {})[1], /PDF나 그림으로 바꿔/); assert.match(verdict({ ...r, input: 804, own: { same: 9000, rest: 6774, at: 42 } }, {})[1], /PDF나 그림으로 바꿔/);
  assert.equal(keepOf(r), null); assert.equal(isMiss(r), false); assert.equal(isWarm(r), false);
  const L = createLearn(); assert.equal(observe(L, { ...r, info: { hasCacheField: true } }, { prevIn: 11962, gap: 60e3, own: r.own, at: 1 }), false); assert.equal(L.bad, 0);
  const plain = { ...r, input: 30500, prevIn: 30500 }; assert.doesNotMatch(verdict(plain, {})[1], /PDF나 그림/); assert.ok(keepOf(plain)); assert.equal(isMiss(plain), true);
});

test("⑦ 프로바이더가 글을 바꿔 보낸 턴을 루네가 Dusk 버그로 신고하지 않는다", async () => {
  const { cacheFacts, parseRuneCache } = await import("../src/engine/runecache.js");
  const r = { hook: true, sentTok: 60000, input: 9000, cached: 0, n: 8, gap: 60e3, model: "gemini-3-pro", moved: 1 }, x = { info: { hasCacheField: true }, diff: { where: "대화 3번째(user)", sysSame: true } };
  const f = cacheFacts(r, x); assert.ok(f.some((v) => v.kind === "setting" && /PDF/.test(v.text))); assert.ok(!f.some((v) => v.kind === "bug"));
  assert.equal(parseRuneCache("[판정:버그]", f).verdict, "setting");
  assert.ok(!cacheFacts({ ...r, input: 58000 }, x).some((v) => /PDF나 그림/.test(v.text)));
});
