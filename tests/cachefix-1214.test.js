// 12-14 깨진 기록 분석에서 나온 네 가지: ① 말 번호로 옛 대화 자르기 ② 모듈 안내의 개수 ③ 첫 턴 기억 ④ 원인 표시(Dusk만 켜짐)
import test from "node:test";
import assert from "node:assert/strict";
import { firstInRequest, trimCovered, storyIndex } from "../src/engine/historytrim.js";
import { appendLedger, createLedger, ledgerToJSON, ledgerFromJSON } from "../src/engine/appendledger.js";
import { TAIL_MARK } from "../src/engine/gemtail.js";
import { causeOf, stageOf } from "../src/engine/breakcause.js";
import { buildContext } from "../src/engine/modcompat.js";
import { buildBlock } from "../src/engine/modcompatprompt.js";
import { hunterBot, hunterExtra } from "./fixtures/modcompat.js";
import { parseRequest } from "../src/engine/reqdiff.js";

const body = (i) => `${i}번 이야기에서 그는 바다를 보며 오래 걸었다 그리고 ${i * 7}번째 파도를 세었다`;
const chat = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? "char" : "user", chatId: "m" + i, data: body(i) }));
const other = (i) => `turn ${i}: he walked along the OCEAN and counted wave ${i * 7}`;   // 원문과 전혀 다른 요청 글(번역 등)
const req = (from, f = other) => [{ role: "system", content: "프리셋" }, ...chat.slice(from).map((m, k) => ({ role: m.role === "char" ? "assistant" : "user", content: f(from + k), memo: m.chatId }))];

test("① 요청 글이 원문과 달라도 말 번호로 리스가 자른 자리를 찾고 옛 대화를 뺀다", () => {
  assert.equal(firstInRequest(req(10), chat, 0), 10);
  assert.equal(firstInRequest(req(0), chat, 0), 0);
  assert.equal(firstInRequest(req(1), chat, 0), 0, "말 하나만 빠진 건 자른 게 아닐 수 있다");
  const off = chat.map((m, i) => (i < 3 ? { ...m, disabled: true } : m));
  assert.equal(firstInRequest(req(3), off, 0), 0, "꺼 둔 말은 빠진 것으로 세지 않는다");
  const r = trimCovered(req(0), chat, { keepTurns: 5, coveredAt: 38, until: 29 });
  assert.equal(r.dropped, 30); assert.deepEqual(r.messages.filter((m) => m.memo).map((m) => m.memo), chat.slice(30).map((m) => m.chatId));
  assert.equal(r.messages[storyIndex(r.messages, chat, 29)].memo, "m30", "줄거리는 남긴 첫 대화 앞");
});
test("① 최근 말과 합쳐진 칸·번호가 겹치는 말은 번호로 빼지 않는다", () => {
  const q = req(0); q[30] = { ...q[30], content: other(29) + "\n" + chat[30].data };   // 29번 칸에 30번(남길 말)이 합쳐짐
  assert.ok(trimCovered(q, chat, { keepTurns: 5, coveredAt: 38, until: 29 }).messages.some((m) => m.memo === "m29"));
  const dup = chat.map((m, i) => (i === 35 ? { ...m, chatId: "m4" } : m));
  assert.ok(trimCovered(req(0), dup, { keepTurns: 5, coveredAt: 38, until: 29 }).messages.some((m) => m.memo === "m4"));
});

const tail = (t) => ({ role: "user", content: `${TAIL_MARK}\n[Dusk Memory — notes]\n- ${t}번째 기억` }), tail2 = (t) => ({ role: "user", content: `${TAIL_MARK}\n[Dusk Wiki — notes]\n- 위키 ${t}` });
const u = (n) => ({ role: "user", content: `내 말 ${n}`, memo: "u" + n }), a = (n) => ({ role: "assistant", content: `답 ${n}`, memo: "a" + n }), sys = { role: "system", content: "프리셋" };
const flat = (l) => l.map((m) => `${m.role}:${m.content}`), isPrefix = (p, n) => flat(p).every((x, i) => x === flat(n)[i]);
const post = (t) => ({ role: "user", content: `상태 ${t}\n` + "지침 글이다 ".repeat(400) });
test("③ 첫 턴에 보낸 Dusk 글(여러 칸)과 뒤 지침이 둘째 턴에도 그대로 이어진다(리롤·새로고침 포함)", () => {
  let L = createLedger();
  appendLedger([sys, tail(0), tail2(0), u(1), post(0)], L);
  const one = appendLedger([sys, tail(1), tail2(1), u(1), post(1)], L).messages;   // 리롤
  L = ledgerFromJSON(JSON.parse(JSON.stringify(ledgerToJSON(L))));
  const two = appendLedger([sys, u(1), a(1), tail(2), tail2(2), u(2), post(2)], L).messages;
  assert.ok(isPrefix(one, two)); assert.ok(flat(two).some((x) => x.includes("2번째 기억")));
  const three = appendLedger([sys, u(1), a(1), u(2), a(2), tail(3), u(3), post(3)], L).messages; assert.ok(isPrefix(two, three));
});
test("③ 실패 뒤 같은 요청이 다시 들어와도 같은 글이 나가고, 감싸개 태그·Gemini 3(cells 끔)에서는 받은 그대로다", () => {
  const L = createLedger(), one = appendLedger([sys, tail(1), u(1)], L).messages;
  assert.deepEqual(flat(appendLedger([...one.slice(0, -1), tail(1), one.at(-1)], L).messages), flat(one));
  const w = [sys, { role: "user", content: "<Current Input>" }, tail(1), u(1)], L2 = createLedger();
  assert.equal(appendLedger(w, L2).messages, w); assert.equal(L2.order.length, 0);
  const g = [sys, tail(1), u(1)], L3 = createLedger(); assert.equal(appendLedger(g, L3, { cells: false }).messages, g);
});

test("③ 내 말 앞의 다른 Dusk 칸은 블럭 뒤에서 이어지고, 기억 못 하는 큰 system 지침이 뒤에 있으면 뒤 칸을 쌓지 않는다", () => {
  const L = createLedger(), len = { role: "user", content: "[Dusk · output length] 길게" };
  const one = appendLedger([sys, len, tail(1), u(1)], L).messages; assert.ok(isPrefix(one, appendLedger([sys, u(1), a(1), len, tail(2), u(2)], L).messages));
  const L2 = createLedger(); appendLedger([sys, tail(1), u(1), post(1), { role: "system", content: "규칙 글 ".repeat(900) }], L2); assert.equal(L2.post.size, 0); assert.equal(L2.postSig, null);
});

test("④ 켜진 플러그인이 Dusk뿐이면 '다른 플러그인'으로 찍지 않는다", () => {
  const A = [{ role: "system", content: "고정된 앞부분 글입니다" }, { role: "user", content: "마지막으로 보낸 말입니다" }], B = [{ role: "system", content: "고정된 앞부분 글입니다" }, { role: "system", content: "표식 없이 붙은 새로운 안내 줄" }, A[1]];
  const S = (raw, src) => stageOf({ raw, mid: raw, src, out: src }), p = (m) => parseRequest(JSON.stringify({ model: "x", messages: m }));
  const go = (alone) => causeOf({ vd: "text", a: p(A), b: p(B), P: S(A, A), N: S(A, B), keep: 0.5, brk: 1, alone }).o;
  assert.equal(go(false), "plug"); assert.equal(go(true), "dusk");
});

test("② 모듈 안내: 이미지가 늘어도 못 적은 개수 때문에 글이 바뀌지 않는다", () => {
  const ctx = (n) => buildContext({ botAssets: hunterBot.additionalAssets, botScripts: hunterBot.customscript, modules: [{ ...hunterExtra, assets: [...(hunterExtra.assets ?? []), ...Array.from({ length: n }, (_, i) => [`Person${String.fromCharCode(97 + i % 26)}${i}x smile`, `a${i}`, "png"])] }] });
  const x = buildBlock(ctx(560), { maxChars: 1200 }), y = buildBlock(ctx(561), { maxChars: 1200 });
  assert.match(x, /more exist but are not listed/); assert.doesNotMatch(x, /\d+ more/); assert.equal(x, y);
});
