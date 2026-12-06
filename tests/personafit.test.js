import test from "node:test";
import assert from "node:assert/strict";
import { swapPersona, personaVariants, planFit, readSamples, readOne, fitPrompt, botBrief, textHash, nameNote, FIT_MARK } from "../src/engine/personafit.js";
import { injectBlock, MARK } from "../src/data/personabotdef.js";

const P = [
  { id: "a", name: "한결", personaPrompt: "{{user}}는 서울의 대학생. 조용하고 관찰력이 좋다. {{char}}와는 처음 만난다." },
  { id: "b", name: "Mina", personaPrompt: "Mina is a barista with a sharp tongue." }
];

test("리스가 CBS를 푼 글을 찾아 그 부분만 바꾼다(앞뒤 양식 글은 그대로)", () => {
  const sys = { role: "system", content: "<persona>한결는 서울의 대학생. 조용하고 관찰력이 좋다. 아리아와는 처음 만난다.</persona>" };
  const msgs = [{ role: "system", content: "main" }, sys, { role: "user", content: "hi", memo: "u1" }];
  const from = personaVariants(P[0].personaPrompt, { user: "한결", char: "아리아" });
  const r = swapPersona(msgs, { from, to: "한결는 마탑의 견습 마법사. 조용하고 관찰력이 좋다." });
  assert.equal(r.how, "swap");
  assert.equal(r.messages[1].content, "<persona>한결는 마탑의 견습 마법사. 조용하고 관찰력이 좋다.</persona>");
  assert.equal(msgs[1].content, sys.content, "원래 배열은 그대로");
});

test("못 찾으면 채팅 기록 앞에 블록으로, 다시 돌리면 예전 블록을 지운다", () => {
  const msgs = [{ role: "system", content: "main" }, { role: "user", content: "hi", memo: "u1" }];
  const r = swapPersona(msgs, { from: ["없는 글입니다 정말로"], to: "새 설명 $& $1" });
  assert.equal(r.how, "inject");
  assert.equal(r.messages.length, 3);
  assert.ok(r.messages[1].content.startsWith(FIT_MARK) && r.messages[1].content.endsWith("새 설명 $& $1"));
  const again = swapPersona(r.messages, {});
  assert.equal(again.how, "none");
  assert.equal(again.messages.length, 2);
});

test("$ 같은 특수 문자도 그대로 들어간다", () => {
  const r = swapPersona([{ role: "system", content: "x Mina is a barista with a sharp tongue. y" }], { from: personaVariants(P[1].personaPrompt), to: "costs $5 $&" });
  assert.equal(r.messages[0].content, "x costs $5 $& y");
});

test("parseRisuChat 결과(다른 CBS까지 푼 글)가 있으면 먼저 쓴다", () => {
  const v = personaVariants("{{user}} {{random::a,b}} 학생입니다", { user: "한결", parsed: "한결 b 학생입니다" });
  assert.ok(v.includes("한결 b 학생입니다"));
});

test("planFit: 연결된 페르소나 > 봇 할당 > 리스에서 고른 것, 맞춤이 꺼져 있으면 원래 설명", () => {
  const fits = { a: { text: "맞춤 A", on: true }, b: { text: "맞춤 B", on: false } };
  let p = planFit({ personas: P, selected: 0, fits });
  assert.equal(p.source, "global"); assert.equal(p.text, "맞춤 A");
  p = planFit({ personas: P, selected: 0, assigned: "b", fits });
  assert.equal(p.source, "bot"); assert.equal(p.wanted.id, "b"); assert.equal(p.text, P[1].personaPrompt, "맞춤 꺼짐 → 할당한 페르소나 원래 설명");
  p = planFit({ personas: P, selected: 1, bound: "a", assigned: "b", fits: {} });
  assert.equal(p.source, "bound"); assert.equal(p.text, "", "연결된 페르소나 그대로면 바꿀 것 없음");
  p = planFit({ personas: P, selected: 1, fits: {} });
  assert.equal(p.text, "");
});

test("견본 읽기: 머리줄·코드 블록, 머리줄이 없으면 하나", () => {
  const raw = "```\n=== SAMPLE 1 | 용어만 바꿈 ===\n가 설명\n=== SAMPLE 2 | 이 세계 토박이 ===\n나 설명\n줄2\n=== SAMPLE 3 ===\n다\n```";
  const s = readSamples(raw);
  assert.deepEqual(s.map((x) => x.title), ["용어만 바꿈", "이 세계 토박이", ""]);
  assert.equal(s[1].text, "나 설명\n줄2");
  assert.deepEqual(readSamples("그냥 설명 하나"), [{ title: "", text: "그냥 설명 하나" }]);
  assert.equal(readOne("=== SAMPLE 1 | x ===\n첫째\n=== SAMPLE 2 ===\n둘째"), "첫째");
});

test("프롬프트: 물어보기는 견본 형식, 시키기는 지시 포함, 봇 요약에 로어북", () => {
  const bot = botBrief({ name: "무림", desc: "무협 세계", globalLore: [{ key: "표국", content: "물건을 지키는 곳" }, { key: "빈칸", content: "" }] });
  assert.ok(bot.includes("표국: 물건을 지키는 곳") && !bot.includes("빈칸"));
  const ask = fitPrompt({ persona: { name: "한결", text: "대학생" }, bot, mode: "ask" });
  assert.ok(ask[0].content.includes("=== SAMPLE 1"));
  assert.ok(!ask[1].content.includes("## Request"));
  const order = fitPrompt({ persona: { name: "한결", text: "대학생" }, bot, mode: "order", instruction: "호위무사로", base: "예전 맞춤" });
  assert.ok(order[1].content.includes("## Request\n호위무사로") && order[1].content.includes("예전 맞춤"));
});

test("지문은 공백 차이를 무시하고 내용이 바뀌면 달라진다", () => {
  assert.equal(textHash("a  b\n"), textHash("a b"));
  assert.notEqual(textHash("a b"), textHash("a c"));
  assert.ok(nameNote("Mina").includes('"Mina"'));
});

test("코어 훅이 켜져 있으면 봇 기본 페르소나(애드온)는 물러난다", async () => {
  const { createBotDefaults } = await import("../src/data/personabotdef.js");
  const store = { "dusk.personaBotDefaults": JSON.stringify({ bot1: { pid: "b" } }) };
  const api = { pluginStorage: { getItem: async (k) => store[k], setItem: async (k, v) => { store[k] = v; } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getChatFromIndex: async () => ({}),
    getCharacterFromIndex: async () => ({ chaId: "bot1", name: "봇" }), getDatabase: async () => ({ personas: P, selectedPersona: 0 }) };
  const bd = createBotDefaults(api); await bd.start();
  const msgs = [{ role: "user", content: "hi", memo: "m" }];
  assert.ok((await bd.beforeRequest(msgs, "model")).some((m) => String(m.content).startsWith(MARK)));
  globalThis.__duskPersonaFit = { isHooked: () => true };
  try { assert.deepEqual(await bd.beforeRequest(msgs, "model"), injectBlock(msgs, "")); }
  finally { delete globalThis.__duskPersonaFit; }
});

test("실행부: 봇 맞춤 저장 → 요청 사본에서 설명만 바뀌고, 할당한 다른 페르소나는 이름 줄과 함께", async () => {
  const { createPersonaFit } = await import("../src/data/personafit.js");
  const store = {}; let hooks = 0;
  const api = { pluginStorage: { getItem: async (k) => store[k], setItem: async (k, v) => { store[k] = v; } },
    addRisuReplacer: async () => { hooks++; },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getChatFromIndex: async () => ({}),
    getCharacterFromIndex: async () => ({ chaId: "bot1", name: "아리아" }), getDatabase: async () => ({ personas: P, selectedPersona: 1 }) };
  const fit = createPersonaFit(api, { log: () => {} });
  assert.equal(await fit.start(), false, "저장된 게 없으면 훅을 걸지 않는다");
  const msgs = [{ role: "system", content: "Mina is a barista with a sharp tongue." }, { role: "user", content: "hi", memo: "m" }];
  assert.deepEqual(await fit.beforeRequest(msgs, "model"), msgs);
  await fit.saveFit("bot1", "b", { text: "Mina is a tavern keeper with a sharp tongue.", base: fit.baseOf(P[1]) });
  assert.equal(hooks, 1);
  let out = await fit.beforeRequest(msgs, "model");
  assert.equal(out[0].content, "Mina is a tavern keeper with a sharp tongue.");
  assert.equal((await fit.beforeRequest(msgs, "submodel")), msgs, "보조 모델 요청은 그대로");
  await fit.assign("bot1", "a", "아리아");
  out = await fit.beforeRequest(msgs, "model");
  assert.ok(out[0].content.startsWith(`(The user's character in this chat is named "한결"`));
  assert.ok(out[0].content.includes("서울의 대학생"));
  const info = await fit.info();
  assert.equal(info.plan.source, "bot"); assert.equal(info.stale("b"), false);
  await fit.removeFit("bot1", "b"); await fit.assign("bot1", "", "");
  assert.deepEqual(await fit.beforeRequest(msgs, "model"), msgs);
});
