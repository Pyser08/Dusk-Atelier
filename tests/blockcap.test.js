import test from "node:test";
import assert from "node:assert/strict";
import { capBlock } from "../src/engine/blockcap.js";
import { estimateTokens } from "../src/engine/tokens.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";

test("capBlock: 상한 안이면 모두 원래 순서로, 넘치면 덜 중요한 칸부터 뺀다", () => {
  const parts = [{ id: "race", text: "종족 ".repeat(300) }, { id: "nsfw", text: "성인 ".repeat(300) }, { id: "scope", text: "범위" }];
  const all = capBlock("기억", parts, 100000);
  assert.equal(all.text, ["기억", parts[0].text, parts[1].text, "범위"].join("\n")); assert.equal(all.dropped.length, 0);
  const small = capBlock("기억", parts, 500);
  assert.ok(small.tokens <= 500); assert.match(small.text, /성인/); assert.doesNotMatch(small.text, /종족/); assert.match(small.text, /범위$/);
  assert.deepEqual(small.dropped.map((d) => d.id), ["race"]);
  assert.equal(capBlock("", [{ id: "x", text: "a" }], 0).text, "a", "상한이 없으면 그대로");
});

test("compose: '기억 넣기 토큰' 상한이 부가 칸(기본 성격 등)까지 묶는다", async () => {
  const msgs = []; for (let i = 0; i < 10; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `미나와 이야기 ${i}` });
  const m = new Map(), chat = { id: "t", message: msgs };
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
  const store = createMemoryStore(api);
  const long = "다정하지만 고집이 세고 겉으로는 무심한 척하는 사람".repeat(5);
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 9 }; f.scenes.push({ id: "s", at: 2, sum: "옥상", facts: [], who: ["미나"] });
    f.people.미나 = { name: "미나", records: [{ id: "r1", at: 2, act: "비밀을 말함", g: "A", orphan: false }] };
    f.wiki = { documents: {}, people: { profiles: {} } };
    for (let i = 0; i < 4; i++) { const id = "d" + i, name = i ? `미나${i}` : "미나"; f.wiki.documents[id] = { id, type: "Character", title: name }; f.wiki.people.profiles[id] = { summary: long, coreTraits: ["다정", "고집", "무심", "솔직", "겁"], values: ["가족", "약속"] }; } });
  const compose = async () => createMemoryInjector(api, { store }).compose({ character: { chaId: "c", name: "봇" }, chat: { ...chat, message: [...msgs, { role: "user", data: "미나 미나1 미나2 미나3 어디 있어?" }] } }, { mark: false });
  const big = await compose();
  assert.match(big.text, /Character core/); assert.ok(big.manifest.extraTokens > 0);
  await store.updateIndex((i) => { i.settings.inject.targetTokens = 200; i.settings.inject.capTokens = 200; });
  const small = await compose();
  assert.doesNotMatch(small.text, /Character core/, "상한을 낮추면 부가 칸이 빠진다");
  assert.ok(estimateTokens(small.raw) <= 200);
  assert.equal(small.manifest.capDropped[0].name, "기본 성격");
});

// 12-11 꼬리 합계 상한
import { tailCap, wikiTailChars, cutLines, TAIL_DEFAULT_CAP } from "../src/engine/blockcap.js";
import { renderWikiReference } from "../src/engine/pot/wiki-retrieval.js";
test("꼬리 합계: 기본 상한이면 예전 그대로, 낮추면 위키 꼬리만큼 기억 블록이 줄어든다", () => {
  assert.equal(wikiTailChars(TAIL_DEFAULT_CAP), null);
  assert.equal(wikiTailChars(undefined), null);
  assert.equal(tailCap(8000, 3000), 8000, "기본은 위키와 따로");
  assert.equal(tailCap(1000, 300), 700);
  assert.equal(tailCap(1000, 5000), 0);
  assert.equal(wikiTailChars(1000), 625);
});
test("정리 노트는 줄 단위로 자르고, 첫 줄만 남으면 뺀다", () => {
  const t = "[CONTROL] 경계\n■ 지금 상태\n- 유우카: 사망\n■ 인물";
  assert.equal(cutLines(t, 1000), t);
  assert.equal(cutLines(t, 30), "[CONTROL] 경계\n■ 지금 상태");
  assert.equal(cutLines(t, 5), "");
  assert.equal(cutLines(t, 30), cutLines(t, 30), "같은 입력이면 같은 결과");
});
test("위키 참고는 글자 상한 안에서 토큰도 상한의 절반을 넘지 않는다", () => {
  const docs = Array.from({ length: 6 }, (_, i) => ({ id: "d" + i, type: "Character", title: "인물" + i, aliases: [], tags: [], sections: [{ heading: "기본정보", body: "가나다라마바사 아자차카타파하 ".repeat(40) }], metrics: [], links: [] }));
  const cap = 1000, ref = renderWikiReference(docs, {}, wikiTailChars(cap));
  assert.ok(ref.length <= wikiTailChars(cap));
  assert.ok(estimateTokens(ref) <= cap / 2, String(estimateTokens(ref)));
});
