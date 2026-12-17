// 12-14 모듈이 메인 모델을 직접 부른 요청(헌터넷 등)을 본 대화와 가린다
import test from "node:test";
import assert from "node:assert/strict";
import { mainVerdict, headOf } from "../src/engine/maincall.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";
const U = (i) => ({ role: "user", data: `나는 ${i}번째로 문을 열고 들어가 그녀에게 말을 건넨다.`, chatId: "u" + i }), C = (i) => ({ role: "char", data: `그녀는 ${i}번째 대답을 하고 창밖의 바다를 오래 바라보았다.`, chatId: "c" + i });
const talk = (n) => Array.from({ length: n }, (_, i) => [U(i), C(i)]).flat();
const chat = (message) => ({ message }), bare = (l) => l.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data }));
const PRE = { role: "system", content: "당신은 이야기를 쓰는 작가다. 규칙을 지킨다." }, MOD = { role: "user", content: "너는 화면에 띄울 게시판 글을 만드는 도구다." };
const head = headOf([PRE]);
test("말 표식이 있으면 본 대화", () => assert.equal(mainVerdict([MOD, { role: "user", content: "x", memo: "u0" }], chat(talk(3)), head), "main"));
test("응답 뒤에 온 표식 없는 요청은 다른 요청(짧은 것, 대화를 통째로 복사한 것 모두)", () => {
  const m = talk(10); for (const q of [[MOD], [MOD, ...bare(m.slice(-4))], [MOD, ...bare(m)], [{ role: "user", content: "요약해라" }]]) assert.equal(mainVerdict(q, chat(m), head), "side");
});
test("내 말을 보낸 직후 모듈이 먼저 부른 요청(번역·검사 등)도 다른 요청", () => { const m = [...talk(10), U(99)]; assert.equal(mainVerdict([MOD, ...bare(m.slice(-2))], chat(m), head), "side"); });
test("표식을 지우는 프리셋의 본 대화: 합친 칸·system으로 바꾼 칸·이어쓰기·첫 턴", () => {
  const m = [...talk(10), U(99)], one = { role: "user", content: bare(m).map((x) => x.content).join("\n") };
  assert.equal(mainVerdict([PRE, one], chat(m), ""), "main"); assert.equal(mainVerdict([PRE, one], chat(m), head), "main");
  assert.equal(mainVerdict([{ role: "system", content: "새 프리셋으로 바꿨다" }, one], chat(m), head), "main", "프리셋을 바꾼 턴");
  assert.equal(mainVerdict([PRE, ...bare(talk(10))], chat(talk(10)), head), "main", "이어쓰기"); assert.equal(mainVerdict([PRE, ...bare([U(0)])], chat([U(0)]), ""), "main");
});
test("비교할 지난 요청이 없고 증거도 모자라면 애매", () => { assert.equal(mainVerdict([MOD, ...bare(talk(2))], chat(talk(9)), ""), "unsure"); assert.equal(mainVerdict([{ role: "system", content: "<lb-process> 단계" }], chat(talk(2)), ""), "side"); });
test("지난 대화는 있는데 내 말만 정규식이 고쳐 보낸 요청은 버리지 않는다(애매 → 기억은 넣음)", () => { const m = [...talk(10), U(99)]; assert.equal(mainVerdict([{ role: "system", content: "바뀐 머리" }, ...bare(talk(10)), { role: "user", content: "고쳐 쓴 말" }], chat(m), head), "unsure"); });

const rig = async () => {
  const kv = new Map(), msgs = [...talk(6), U(50)], cur = { id: "t", message: msgs }; let rep = null; const sent = [];
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => structuredClone(cur), addRisuReplacer: async (n, f) => { rep = f; } };
  const store = createMemoryStore(api), inj = createMemoryInjector(api, { store }); await inj.start(); inj.setFinal(true); inj.gemTail.setOnSent((x) => sent.push(x));
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 8 }; f.scenes.push({ id: "s", at: 3, sum: "장면", facts: [], who: [] }); f.people["미나"] = { name: "미나", ctx: "always", records: [{ id: "r", at: 0, kind: "A", text: "미나는 바다를 좋아한다", imp: 3 }] }; });
  const go = async (q) => inj.finalRequest(await rep(structuredClone(q), "model"), "model");
  return { cur, sent, go, inj, main: () => [PRE, ...cur.message.map((m) => ({ ...bare([m])[0], memo: m.chatId }))] };
};
test("다른 요청은 글자 하나 안 바뀌고, 캐시 기록도 안 남고, 다음 본 요청이 그 요청이 없었을 때와 똑같다", async () => {
  const run = async (side) => { const r = await rig(); const a = await r.go(r.main()); assert.ok(a.length > 14 && JSON.stringify(a).includes("[Dusk"), JSON.stringify(a).slice(-600)); r.cur.message.push(C(50));
    if (side) { const q = [MOD, ...bare(r.cur.message.slice(-4))], n = r.sent.length, outs = await Promise.all([r.go(q), r.go(q), r.go([MOD])]); assert.deepEqual(outs[0], q); assert.deepEqual(outs[2], [MOD]); assert.equal(r.sent.length, n, "⚡ 기록을 덮지 않는다"); }
    r.cur.message.push(U(51)); await new Promise((x) => setTimeout(x, 3100)); return (await r.go(r.main())).map((m) => m.role + m.content); };
  const [a, b] = await Promise.all([run(false), run(true)]); assert.deepEqual(b, a);
});

test("#242 표식 없고 내 말이 고쳐져 오는 본 대화: 애매가 두 번 이어지면(같은 머리·지난 대화 80%↑) 본 대화로 본다", async () => {
  const { createMainGate } = await import("../src/engine/maincall.js");
  const g = createMainGate(), sys = { role: "system", content: "월드 빌더 프리셋 머리" };
  const req = (n) => { const m = [...talk(n), U(100 + n)]; return [[sys, ...bare(talk(n)), { role: "user", content: `고쳐 쓴 말 ${n}` }], chat(m)]; };
  assert.equal(g(...req(10), "k"), "unsure", "첫 턴은 예전처럼 애매");
  assert.equal(g(...req(11), "k"), "main", "같은 머리로 또 오면 본 대화");
  assert.equal(g(...req(12), "k"), "main", "그 뒤로도 본 대화");
  const g2 = createMainGate();
  assert.equal(g2([MOD, ...bare(talk(2))], chat(talk(9)), "m"), "unsure");
  assert.equal(g2([MOD, ...bare(talk(2))], chat(talk(9)), "m"), "unsure", "지난 대화를 조금만 담은 요청은 계속 애매");
});
