// 12-23 사용자 제보: 아는 사이로 시작했는데 ‘오늘 처음 만남’으로 기록됨 · 서로의 관계를 잘 파악하지 못함
import test from "node:test";
import assert from "node:assert/strict";
import { setupFor, noteSetup, plainCard, greetingOf } from "../src/engine/knownsetup.js";
import { knownBefore, metProof, knewFrom, startOf } from "../src/engine/knownpair.js";
import { quoteOk } from "../src/engine/memorylines.js";
import { timeline, eventText, applyRomance, markMet } from "../src/engine/romance.js";
import { applyAnalysis } from "../src/engine/memoryapply.js";
import { stageOf, stageLines, revertHuman, pairView } from "../src/engine/memoryhuman.js";
import { anniversaries } from "../src/engine/nsfwlife.js";
import { missingTies } from "../src/engine/ties.js";
import { recordTurn, buildDusk } from "../src/engine/recorder.js";
import { analyze } from "../src/engine/memoryprompt.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryRunner } from "../src/data/memoryrunner.js";

const U = "{{user}}";
const card = { name: "민지", desc: "{{char}}는 고등학생이다.\n{{char}}와 {{user}}는 옆집에 사는 소꿉친구다.\n{{#if x}}둘은 원수다.{{/if}}\n사실 {{char}}는 {{user}}의 친동생이지만 비밀이다.", firstMessage: "<div>늦었잖아, {{user}}!</div>십 년째 똑같은 잔소리였다.", alternateGreetings: ["처음 뵙겠습니다. 오늘 전학 왔어요."] };
const lore = [{ key: "하늘", comment: "박하늘", content: "박하늘은 민지의 반 친구다. 노래를 잘한다." }, { key: "용", comment: "용", content: "용은 왕국의 원수다." }];
const folder = (o = {}) => ({ people: {}, scenes: [], emo: {}, rels: {}, open: [], ...o });
const together = (extra = {}) => { const f = folder({ scenes: [{ id: "s1", at: 1, sum: "민지가 {{user}}를 깨웠다", facts: [], who: ["민지", U] }], ...extra }); applyRomance(f, [], new Set(), { at: 1 }); return f; };

test("시작 설정: 첫 인사와 관계 줄만, 비밀·조건 묶음·이번 글과 상관없는 로어북은 빼고, 한 번 보낸 줄은 다시 안 보낸다", () => {
  const a = setupFor({ ch: card, chat: { fmIndex: -1 }, persona: "{{user}}에게는 여동생이 있다.", entries: lore, text: "민지가 웃었다" });
  assert.equal(a.greet, true); assert.match(a.text, /십 년째 똑같은 잔소리/); assert.match(a.text, /민지와 \{\{user\}\}는 옆집에 사는 소꿉친구다/); assert.match(a.text, /여동생이 있다/);
  assert.doesNotMatch(a.text, /친동생|둘은 원수|반 친구|왕국|고등학생|<div>/);
  const b = setupFor({ ch: card, chat: { fmIndex: -1 }, entries: lore, text: "하늘이 다가왔다", had: a });
  assert.equal(b.greet, false); assert.match(b.text, /\[박하늘\] 박하늘은 민지의 반 친구다/); assert.doesNotMatch(b.text, /소꿉친구|잔소리/, "이미 보낸 것은 뺀다");
  assert.equal(setupFor({ ch: card, chat: { fmIndex: -1 }, entries: lore, text: "하늘이 웃었다", had: b }).text, "");
  assert.equal(greetingOf(card, { fmIndex: 0 }), card.alternateGreetings[0]); assert.equal(setupFor({ ch: card, chat: { fmIndex: 0 }, had: b }).greet, true, "다른 첫 인사로 시작하면 다시");
  assert.equal(plainCard("{{getvar::x}}<user>와 <char>", "민지"), "{{user}}와 민지");
  const long = setupFor({ ch: { name: "민지", firstMessage: "가나다라마바사. ".repeat(900) + "둘은 어릴 때부터 알고 지냈다.", desc: "민지는 {{user}}의 친구다. ".repeat(400) }, text: "" }); assert.ok(long.text.length < 5200, String(long.text.length)); assert.match(long.text, /어릴 때부터 알고 지냈다/);
});

test("연표: 근거가 없으면 ‘처음 함께 나온 장면’, 처음 만났다는 근거가 있을 때만 ‘처음 만남’, 아는 사이면 ‘이미 아는 사이로 시작’", () => {
  assert.equal(timeline(together(), "민지", U)[0].unsure, true); assert.match(eventText(timeline(together(), "민지", U)[0]), /처음 함께 나온 장면/);
  const met = together(); met.scenes[0].sum = "민지와 {{user}}가 골목에서 처음 만났다"; assert.match(eventText(timeline(met, "민지", U)[0]), /^처음 만남/);
  const back = together(); back.scenes[0].sum = "민지가 {{user}}와의 첫 만남을 떠올렸다"; assert.equal(timeline(back, "민지", U)[0].unsure, true, "옛일을 떠올리는 글은 근거가 아님");
  const rec = together({ people: { 민지: { name: "민지", records: [{ act: "{{user}}와 처음 만났다", at: 1 }] } } }); assert.match(eventText(timeline(rec, "민지", U)[0]), /^처음 만남/, "인물 기록도 근거");
  const q = together(); markMet(q, "민지", U, "처음 뵙겠습니다", 1); assert.match(eventText(timeline(q, "민지", U)[0]), /^처음 만남/);
  const start = together({ start: { "{{user}}|민지": { a: "민지", b: U, level: "close", q: "십 년째", at: 1 } } }); assert.match(eventText(timeline(start, "민지", U)[0]), /이미 아는 사이로 시작 · “십 년째”/);
  const tie = together({ extra: { ties: { x: { a: U, b: "민지", kinds: { childhood: { up: "", at: 40 } } } } } }); assert.match(eventText(timeline(tie, "민지", U)[0]), /이미 아는 사이로 시작 · “소꿉친구”/, "소꿉친구는 나중에 밝혀져도");
  const later = together({ extra: { ties: { x: { a: U, b: "민지", kinds: { dating: { up: "", at: 40 } } } } } }); assert.equal(timeline(later, "민지", U)[0].unsure, true, "나중에 사귄 연인을 처음부터 알던 사이로 보지 않는다");
  const early = together({ extra: { ties: { x: { a: U, b: "민지", kinds: { dating: { up: "", at: 1 } } } } } }); assert.equal(timeline(early, "민지", U)[0].kind, "known");
  const crowd = together(); crowd.scenes[0].who = ["민지", U, "하늘"]; crowd.scenes[0].sum = "민지와 하늘이 처음 만났다"; assert.equal(timeline(crowd, "민지", U)[0].unsure, true, "여럿이면 두 사람이 적힌 문장만");
});

test("위키 이름이 바뀌어도(별칭) 시작 관계와 첫 장면을 찾는다", () => {
  const f = together({ start: { "{{user}}|민지": { a: "민지", b: U, level: "friendly", q: "예전부터", at: 1 } }, wiki: { documents: { d: { id: "d", type: "Character", title: "김민지", aliases: ["민지"] } } } });
  assert.equal(timeline(f, "김민지", U)[0].kind, "known"); assert.equal(stageOf(f, "김민지", U, 1).stage, "acquaintances");
  const all = (g) => ["김민지", "민지"].flatMap((n) => timeline(g, n, U)); assert.equal(new Set(all(f)).size, 1, "이름마다 불러 합쳐도 첫 줄은 하나");
  const g = together({ wiki: f.wiki }); g.romance.firsts.met["{{user}}~김민지"] = { a: "김민지", b: U, at: 9 }; assert.deepEqual([...new Set(all(g))].map((e) => e.at), [1], "가장 이른 것 하나만");
});

test("답변 AI에게 보내는 글: 근거 없이 just met이라고 하지 않고, 근거가 있으면 그대로", () => {
  const f = together(); const row = stageLines(f, ["민지", U], 1)[0];
  assert.doesNotMatch(row, /just met|gradually/); assert.match(row, /character info/); assert.equal(pairView(f, ["민지"], U, 1).stage.stage, "new");
  f.scenes[0].sum = "민지와 {{user}}가 처음 만났다"; assert.match(stageLines(f, ["민지", U], 1)[0], /just met.*gradually/);
});

test("기념일: 이미 알던 사이면 ‘처음 만남’이 없고, 모르면 조용한 이름으로", () => {
  const L = { met: { [U]: { name: U, turn: 1, date: "2026-03-01" } } };
  assert.deepEqual(anniversaries(L, 101, together({ start: { "{{user}}|민지": { a: "민지", b: U, level: "close", q: "십 년째" } } }), ["민지"]), []);
  const a = anniversaries(L, 101, together(), ["민지"]); assert.match(a[0].label, /처음 함께 나온 날/); assert.equal(a[0].quiet, true);
});

test("knew 줄: 인용이 자료에 있어야 받고, 설정에서 온 근거는 표시한다", () => {
  const got = knewFrom("knew|민지|{{user}}|close|십 년째 똑같은\nknew|하늘|{{user}}|strangers|처음 보는 얼굴\nknew|민지|하늘|close|지어낸 인용", (x) => x, { ctx: "처음 보는 얼굴이었다", setup: "십 년째 똑같은 잔소리", quoteOk });
  assert.deepEqual(got.map((x) => [x.a, x.level, x.by ?? ""]), [["민지", "close", "setup"], ["하늘", "strangers", ""]]);
  assert.deepEqual(missingTies({ x: { a: "민지", b: U, kinds: { friend: {} } } }, [U, "민지", "하늘"]), ["{{user}} ↔ 하늘", "민지 ↔ 하늘"]);
});

const reply = ["scene|민지가 {{user}}를 깨웠다|방|아침|yes", "who|민지|{{user}}를 깨우며 잔소리했다|2", "tie|민지|{{user}}|childhood", "knew|민지|{{user}}|close|십 년째 똑같은 잔소리", "@|민지", "to|{{user}}|warm|help|어서 일어나"].join("\n");
const run = (rp) => ({ rp, recent: "", user: "", userNames: ["나"], docs: [{ ref: "d1", type: "character", title: "민지", aliases: [], writable: true, entries: [], metrics: [] }], slots: new Map(), policies: {}, allowCreate: true });
test("기록기: 첫 응답에 시작 설정을 주고, 답을 시작 관계로 남기고, 다음엔 설정을 다시 보내지 않는다", async () => {
  const setup = setupFor({ ch: card, chat: { fmIndex: -1 }, entries: lore, text: "민지" }), seen = [];
  const rp = "민지가 이불을 걷어 냈다. \"어서 일어나! 학교 늦겠다.\" 창밖으로 아침 햇살이 들어왔다. 민지는 한숨을 쉬었다.";
  const rec = await recordTurn(async (m) => { seen.push(m); return reply; }, run(rp), { dusk: { bot: "민지", known: [], recent: [], setup }, group: true, single: true, noTie: ["{{user}} ↔ 민지"] });
  const sys = seen[0][0].content, usr = JSON.parse(seen[0][1].content);
  assert.match(sys, /knew\|Name\|Other/); assert.match(sys, /Never write that two people just met/); assert.match(usr.setup, /소꿉친구/); assert.deepEqual(usr.noTie, ["{{user}} ↔ 민지"]);
  const out = buildDusk(rec); assert.deepEqual(out.human.start, [{ a: "민지", b: U, level: "close", q: "십 년째 똑같은 잔소리", by: "setup" }]); assert.equal(out.setup.g, setup.g);
  const f = folder(); applyAnalysis(f, out, { at: 1, h: "h1", mid: "m1" }, {});
  assert.equal(startOf(f, "민지", U).level, "close"); assert.equal(timeline(f, "민지", U)[0].kind, "known"); assert.equal(f.emo["민지>{{user}}"].tags.affection >= 6, true, "처음부터 친한 사이의 감정값"); assert.ok(!JSON.stringify(f.setup).includes("소꿉"), "설정 글은 저장하지 않는다");
  assert.equal(setupFor({ ch: card, chat: { fmIndex: -1 }, entries: lore, text: "민지", had: f.setup }).text, "");
  const plain = []; await recordTurn(async (m) => { plain.push(m); return reply; }, run(rp + " 다시."), { dusk: { bot: "민지", known: [], recent: [] }, group: true, single: true });
  assert.doesNotMatch(plain[0][0].content, /knew\|Name/); assert.ok(!("setup" in JSON.parse(plain[0][1].content)));
});

test("위키 없이 기억만 쓰는 길도 시작 설정을 읽는다", async () => {
  const setup = setupFor({ ch: card, chat: { fmIndex: -1 }, text: "민지" }), seen = [];
  const out = await analyze(async (m) => { seen.push(m); return reply.split("@|")[0]; }, { bot: "민지", known: [], recent: [], newest: { index: 1, text: "민지가 {{user}}를 깨웠다." }, setup }, { staged: true });
  assert.match(seen[0][0].content, /knew\|Name/); assert.match(JSON.parse(seen[0][1].content).setup, /소꿉친구/); assert.equal(out.human.start[0].level, "close");
});

test("리롤·다른 첫 인사: 버린 응답에서 온 시작 관계는 되돌리고, 설정에서 온 것은 남기되 첫 인사가 바뀌면 지운다", () => {
  const f = folder({ setup: { g: "a", sent: ["1"] }, start: { x: { a: "민지", b: U, level: "close", q: "q", src: { hash: "dead" } }, y: { a: "하늘", b: U, level: "close", q: "q", by: "setup" } } });
  markMet(f, "유나", U, "처음 봤다", 1, { hash: "dead" }); markMet(f, "하늘", U, "초면", 1);
  revertHuman(f, () => false); assert.deepEqual(Object.keys(f.start), ["y"]);
  assert.deepEqual(Object.values(f.romance.firsts.met).map((x) => [x.a, x.q ?? "", x.qsrc ?? ""]), [["유나", "", ""], ["하늘", "초면", ""]]);
  noteSetup(f, { g: "a", sent: ["2"] }); assert.deepEqual(f.setup.sent, ["1", "2"]); noteSetup(f, { g: "b", sent: ["3"] }); assert.deepEqual([Object.keys(f.start), f.setup.sent], [[], ["3"]]);
});

test("이미 한참 진행된 채팅: 시작 관계를 알게 돼도 그동안 쌓인 감정은 덮어 올리지 않고, 더 가까운 단계로만 고친다", () => {
  const f = folder({ scenes: [1, 3, 5, 7, 9].map((at) => ({ id: "s" + at, at, sum: "x", who: ["민지", U] })), emo: { "민지>{{user}}": { from: "민지", to: U, tags: { affection: 1, hostility: 6 }, log: [] } }, start: { "{{user}}|민지": { a: "민지", b: U, level: "friendly", q: "q", at: 1, late: true } } });
  const result = { people: [], scene: null, human: { start: [{ a: "민지", b: U, level: "close", q: "십 년째", by: "setup" }] } };
  applyAnalysis(f, result, { at: 11, h: "h", mid: "m" }, {});
  assert.equal(startOf(f, "민지", U).level, "close"); assert.equal(startOf(f, "민지", U).at, 1); assert.equal(f.emo["민지>{{user}}"].tags.affection, 1); assert.equal(stageOf(f, "민지", U, 11).stage, "acquaintances", "지금 미워하면 친한 사이로 올리지 않는다");
});

test("기록 끝까지: 응답 글이 초면이라고 하면 ‘처음 만남’으로 남고, 그 응답을 버리면 근거도 사라진다", () => {
  const f = folder(), out = { people: [], scene: { sum: "둘이 이야기했다", facts: [], who: ["유나", U], changed: false }, human: { start: [{ a: "유나", b: U, level: "strangers", q: "처음 뵙겠습니다" }] } };
  applyAnalysis(f, out, { at: 1, h: "h1", mid: "m1" }, {});
  assert.equal(startOf(f, "유나", U), null); assert.equal(eventText(timeline(f, "유나", U)[0]).startsWith("처음 만남"), true);
  revertHuman(f, () => false); assert.equal(timeline(f, "유나", U)[0].unsure, true);
});

test("실행기: 첫 인사·봇 설명을 채팅에서 한 번만 보조 모델에 보내고, 받은 시작 관계를 저장한다", async () => {
  const m = new Map(), seen = [];
  const chat = { id: "t1", name: "채팅1", fmIndex: -1, localLore: [], message: [{ role: "user", data: "안녕" }, { role: "char", data: "민지가 {{user}}의 이불을 걷어 냈다. \"어서 일어나! 학교 늦겠다.\" 창밖으로 아침 햇살이 들어왔다. 민지는 한숨을 쉬고 커튼을 열었다.", chatId: "m1" }] };
  const character = { ...card, chaId: "c1", globalLore: lore, chats: [chat] };
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => character, getChatFromIndex: async () => chat, addRisuScriptHandler: async () => {} };
  const store = createMemoryStore(api), runner = createMemoryRunner(api, { store, call: async (x) => { seen.push(x); return reply.split("@|")[0]; }, notify: () => {} });
  await store.updateIndex((i) => { i.settings.confirm = "now"; i.settings.debounceSec = 0.02; });
  await runner.analyzeLatest(0, 0);
  const pays = () => seen.map((x) => { try { return JSON.parse(x.at(-1).content); } catch { return {}; } });
  assert.match(pays()[0].setup, /십 년째 똑같은 잔소리/); assert.match(pays()[0].setup, /옆집에 사는 소꿉친구/); assert.doesNotMatch(pays()[0].setup, /친동생|왕국/);
  const f = await store.getFolder("c1", "t1"); assert.equal(startOf(f, "민지", U).level, "close"); assert.match(eventText(timeline(f, "민지", U)[0]), /이미 아는 사이로 시작/); assert.ok(f.setup.sent.length > 0);
  const before = seen.length; chat.message.push({ role: "user", data: "응" }, { role: "char", data: "민지는 가방을 챙겨 {{user}}와 함께 현관을 나섰다. 골목에는 벚꽃이 흩날리고 있었고 두 사람은 나란히 걸었다. 민지가 웃었다.", chatId: "m2" });
  await runner.analyzeLatest(0, 0); assert.ok(seen.length > before); assert.ok(pays().slice(before).every((p) => !p.setup), "두 번째부터는 보내지 않는다");
});
