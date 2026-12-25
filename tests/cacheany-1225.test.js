// 12-25 캐시: 본 적 없는 모양에서도 통하는 규칙(원문 지문 · 표식 없는 대화 · 이어쓰기 · 모르는 연결 · 같은 지침 한 번만)과, 무작위 상황에서 지켜야 할 약속
import test from "node:test";
import assert from "node:assert/strict";
import { createAutoFit, autoFit, autoFitToJSON, autoFitFromJSON, packSaved, syncSent, bareCells, printOf } from "../src/engine/autofit.js";
import { tagTalk, untag } from "../src/engine/tagtalk.js";
import { joinTalk } from "../src/engine/keepsent.js";
import { unpack, repack } from "../src/engine/unpack.js";
import { firstInRequest } from "../src/engine/historytrim.js";
import { fuzz } from "../tools/sim/fuzz-autofit.mjs";
import { run, SCENARIOS } from "../tools/sim/cache-pipeline.mjs";
import { randomScenario } from "../tools/sim/random-1225.mjs";

const sys = (c) => ({ role: "system", content: c }), u = (n, c = `내 말 ${n}`) => ({ role: "user", content: c, memo: `u${n}` }), a = (n, c = `답 ${n} ` + "본문 ".repeat(40)) => ({ role: "assistant", content: c, memo: `a${n}` });
const talk = (from, to) => { const l = []; for (let i = from; i < to; i++) l.push(u(i), a(i)); return [...l, u(to)]; }, all = (l) => l.map((m) => m.content).join("\n");
const rawOf = (data) => ({ room: 1e6, print: (id) => (data.has(id) ? printOf(data.get(id)) : null), pos: (id) => [...data.keys()].indexOf(id), added: (id, was) => { const t = data.get(id) ?? "", n = parseInt(was, 10); return id[0] !== "u" && t.length > n && printOf(t.slice(0, n)) === was ? t.slice(n) : ""; }, alive: (id, was) => data.has(id) && printOf(data.get(id)) === was });
const dataOf = (l) => new Map(l.filter((m) => m.memo).map((m) => [m.memo, m.content])), starts = (r, p) => assert.deepEqual(r.slice(0, p.length).map((m) => m.content), p.map((m) => m.content));

test("정규식이 지난 말의 겉모양만 바꾸면 보낸 모양을 지킨다. 원문을 고쳤으면 지키지 않는다", () => {
  const S = createAutoFit(), ago = (l) => l.map((m, i) => (m.memo && i < l.length - 1 ? { ...m, content: `(${l.length - i}개 전) ${m.content}` } : m)), l1 = [sys("지침"), ...talk(1, 5)], p = autoFit(S, ago(l1), { whole: true, talk: rawOf(dataOf(l1)) }).messages;
  const l2 = [sys("지침"), ...talk(1, 6)], r = autoFit(S, ago(l2), { whole: true, talk: rawOf(dataOf(l2)) }); starts(r.messages, p.slice(0, -1));
  const l3 = [sys("지침"), ...talk(1, 7)]; l3[4] = { ...l3[4], content: "고친 답" }; const q = all(autoFit(S, ago(l3), { whole: true, talk: rawOf(dataOf(l3)) }).messages); assert.ok(q.includes("고친 답")); assert.equal(q.includes("답 2 본문"), false);
});
test("요청에서 빠졌어도 채팅에 살아 있는 말은 남기되, 한도를 넘으면 한꺼번에 놓는다", () => {
  const go = (room) => { const S = createAutoFit(); let r; for (let n = 4; n < 12; n++) { const l = [sys("지침"), ...talk(1, n)], o = { whole: true, talk: { ...rawOf(dataOf(l)), room } }; r = autoFit(S, [l[0], l[1], ...l.slice(-5)], o).messages; } return r.filter((m) => m.memo).length; };
  assert.equal(go(0), 6, "한도 0: 프리셋이 보낸 만큼만"); assert.ok(go(1e6) > 15); assert.ok(go(300) < 14);
});
test("이어쓰기: 나눠 보낸 답변이 다음 턴에도 앞부분까지 다 간다", () => {
  const S = createAutoFit(), l1 = [sys("지침"), u(1), a(1)], more = " 이어서 쓴 글입니다".repeat(5); autoFit(S, [...l1.slice(0, 2)], { whole: true, talk: rawOf(dataOf(l1)) }); autoFit(S, [...l1, u(2)], { whole: true, talk: rawOf(dataOf([...l1, u(2)])) });
  const l2 = [sys("지침"), u(1), a(1), u(2), a(2)]; autoFit(S, l2, { whole: true, talk: rawOf(dataOf(l2)) }); const grown = a(2, a(2).content + more), l3 = [sys("지침"), u(1), a(1), u(2), grown, u(3)];
  const r3 = autoFit(S, l3, { whole: true, talk: rawOf(dataOf(l3)) }).messages; assert.ok(joinTalk(r3).some((m) => m.memo === "a2" && m.content === grown.content));
  const l4 = [...l3, a(3), u(4)], r4 = autoFit(S, l4, { whole: true, talk: rawOf(dataOf(l4)) }).messages; assert.equal(joinTalk(r4).find((m) => m.memo === "a2").content, grown.content); starts(r4, r3);
});
test("표식이 지워진 대화도 채팅 원문으로 알아보고, 보낼 때는 받은 그대로 돌려놓는다", () => {
  const l = [sys("지침"), ...talk(1, 5)], bare = l.map(({ memo, ...m }) => m), chat = { message: l.filter((m) => m.memo).map((m) => ({ chatId: m.memo, role: m.role === "user" ? "user" : "char", data: m.content })) }, t = tagTalk(bare, chat);
  assert.equal(t.n, 9); assert.deepEqual(t.messages.slice(1).map((m) => m.memo), l.slice(1).map((m) => m.memo)); assert.deepEqual(untag(t.messages), bare); assert.equal(bare.some((m) => "memo" in m), false);
});
test("합친 대화: 말 앞에 '(30개 전) ' 같은 꾸밈이 붙어도 말을 찾고, 나누었다 합치면 글자까지 같다", () => {
  const l = talk(1, 6), chat = { message: l.map((m) => ({ chatId: m.memo, role: m.role === "user" ? "user" : "char", data: m.content })) }, text = l.slice(0, -1).map((m, i) => `${m.role === "user" ? "User" : "Char"}: (${l.length - i}개 전) ${m.content.trim()}`).join("\n\n");
  const req = [sys("지침"), { role: "user", content: text }, l.at(-1)], r = unpack(req, chat); assert.ok(r.n >= 10, `찾은 말 ${r.n}`); assert.deepEqual(untag(repack(r.messages)).map((m) => m.content), req.map((m) => m.content));
});
test("정규식이 옛 답변만 바꾼 것을 '리스가 앞을 잘랐다'로 보지 않는다. 진짜 자른 것은 그대로 알아본다", () => {
  const l = talk(1, 12).map((m) => (m.role === "assistant" ? { ...m, content: `${m.memo}번 장면 ` + `고개를 끄덕인 ${m.memo} `.repeat(20) } : { ...m, content: `${m.memo}번 내 말이에요` })), chat = l.map((m) => ({ chatId: m.memo, role: m.role === "user" ? "user" : "char", data: m.content.trim() }));
  const seen = l.map(({ memo, ...m }, i) => (m.role === "assistant" && i < l.length - 8 ? { ...m, content: m.content.replaceAll("고개를", "머리를").replaceAll("번 장면", "번째 장면") } : m)); assert.equal(firstInRequest([sys("지침"), ...seen], chat, 0), 0);
  assert.equal(firstInRequest([sys("지침"), ...l.slice(9).map(({ memo, ...m }) => m)], chat, 0), 9);
});
test("나가는 칸에 기록용 표시가 남지 않는다(기록은 그대로)", () => {
  const S = createAutoFit(), l = [sys("지침"), ...talk(1, 3)], o = { whole: true, talk: rawOf(dataOf(l)) }; autoFit(S, l, o); const r = autoFit(S, l, o).messages, b = bareCells(r);
  assert.ok(S.prev.some((m) => m.raw)); assert.deepEqual([...new Set(b.flatMap((m) => Object.keys(m)))].sort(), ["content", "memo", "role"]); assert.ok(S.prev.some((m) => m.raw), "기록은 남는다");
});
test("붙들어 둔 뒤 지침은 몇 턴 뒤에 꺼져도 알린다", () => {
  const post = sys("뒤 지침 " + "규칙 ".repeat(1500)), S = createAutoFit(); for (let i = 3; i < 7; i++) autoFit(S, [sys("지침"), ...talk(1, i), post], { whole: true }); autoFit(S, [sys("지침"), ...talk(1, 7)], { whole: true });
  const r = autoFit(S, [sys("지침"), ...talk(1, 8)], { whole: true }).messages, t = all(r); assert.ok(t.lastIndexOf("No longer applies") > t.lastIndexOf(post.content.slice(0, 200))); assert.equal(t.split("### No longer applies").length, 2, "한 번만 알린다");
  const on = all(autoFit(S, [sys("지침"), ...talk(1, 9), post], { whole: true }).messages); assert.ok(on.lastIndexOf(post.content) > on.lastIndexOf("No longer applies"), "다시 켜면 다시 보낸다");
});
test("깊이 지침이 이미 앞에 똑같이 있으면 턴마다 또 붙이지 않는다. 끄면(once 없음) 예전대로", () => {
  const deep = sys("깊이 지침 " + "설정 ".repeat(300)), at = (n) => { const l = [sys("지침"), ...talk(1, n)]; l.splice(-1, 0, deep); return l; }, count = (once) => { const S = createAutoFit(); let r; for (let i = 1; i < 9; i++) r = autoFit(S, at(i), { whole: true, once }).messages; return r.filter((m) => m.content === deep.content).length; };
  assert.equal(count(true), 1); assert.ok(count(false) > 5);
});
test("모으는 연결인지 모를 때: 이미 보낸 system 칸은 그대로, 새 system 칸은 user로", () => {
  const S = createAutoFit(), o = { whole: true, sysMaybe: true }, p = autoFit(S, [sys("지침"), ...talk(1, 3), sys("뒤 칸 하나")], o).messages, r = autoFit(S, [sys("지침"), ...talk(1, 4), sys("새 뒤 칸 둘")], o).messages;
  assert.deepEqual(r.filter((m) => m.role === "system").map((m) => m.content), p.filter((m) => m.role === "system").map((m) => m.content), "앞으로 모아도 직전과 같다"); assert.ok(all(r).includes("새 뒤 칸 둘"));
});
test("모으는 연결인지 모를 때: 맨 뒤 작은 system 지침이 턴마다 system 칸으로 쌓이지 않는다", () => {
  const S = createAutoFit(), post = sys("뒤의 짧은 지침 " + "규칙 ".repeat(20)), n = []; for (let i = 3; i < 9; i++) n.push(autoFit(S, [sys("지침"), ...talk(1, i), post], { whole: true, sysMaybe: true }).messages.filter((m) => m.role === "system").map((m) => m.content).join("|"));
  assert.equal(new Set(n).size, 1, "앞으로 모은 system 글이 턴마다 같다");
});
test("나간 요청에 맞추기: 끝에 더 붙은 글도 적고, system으로 되돌려 보낸 대화는 같은 말로 본다", () => {
  const S = createAutoFit(), l = [sys("지침"), ...talk(1, 4)], r = autoFit(S, l, { whole: true }).messages, end = { role: "user", content: "끝 글" }; assert.equal(syncSent(S, [...r, end]), true); assert.equal(S.prev.at(-1).content, "끝 글");
  const T = createAutoFit(), q = autoFit(T, l, { whole: true }).messages, was = T.prev.map((m) => m.content); syncSent(T, q.map((m) => (m.memo && m.memo !== "u4" ? { role: "system", content: `${m.role}: ${m.content}` } : m))); assert.deepEqual(T.prev.map((m) => m.content), was); assert.ok(T.prev.some((m) => m.memo === "a2"));
});
test("저장: 알린 글을 두 벌 적지 않아도 되읽으면 같다. 저장 뒤 이어 쓴 답도 살아 있다", () => {
  const lore = (k) => sys("같은 제목의 로어북 항목 ".repeat(5) + `\n값 ${k} ` + `설정${k} `.repeat(800)), S = createAutoFit(), l = (n, k) => [sys("지침"), sys("큰 설정 " + "인물 ".repeat(9000)), lore(k), ...talk(1, n)]; for (let i = 2; i < 8; i++) autoFit(S, l(i, i), { whole: true, talk: rawOf(dataOf(l(i, i))) });
  const d = dataOf(l(7, 7)), text = (id) => d.get(id) ?? null, j = autoFitToJSON(S, text), k = packSaved(j); assert.ok(S.repl.size); assert.ok(JSON.stringify(k).length < JSON.stringify(j).length - 10000, `${JSON.stringify(j).length} → ${JSON.stringify(k).length}`);
  const R = autoFitFromJSON(JSON.parse(JSON.stringify(k)), text); assert.deepEqual(R.prev.map((m) => m.content), S.prev.map((m) => m.content)); assert.deepEqual([...R.sent].sort(), [...S.sent].sort()); assert.deepEqual([...R.repl], [...S.repl]);
  const grown = new Map(d); grown.set("a6", d.get("a6") + " 더 쓴 글"); assert.equal(autoFitFromJSON(JSON.parse(JSON.stringify(k)), (id) => grown.get(id) ?? null).prev.find((m) => m.memo === "a6").content, d.get("a6"));
});
test("무작위 안전: 고치거나 지우거나 숨긴 말이 안 남고, 켜진 지침·꺼진 지침을 모델이 제대로 안다", () => { for (const s of [7, 77, 777]) { const r = fuzz(s, 250); assert.deepEqual(r.cnt, {}, JSON.stringify(r.bad).slice(0, 900)); } });
test("무작위 상황: 처음 보는 모양 8가지에서 빠진 글·뒤바뀐 순서·모르는 속성이 없다", async () => {
  const keys = new Set(), log = console.log; globalThis.__simOut = (o) => { for (const m of o) for (const k of Object.keys(m)) keys.add(k); }; console.log = () => {};
  try { for (const s of [5, 18, 23, 53, 122, 229, 1044, 1258]) { const sc = randomScenario(s); sc.turns = 8; const r = await run(sc); assert.equal(r.lost?.length ?? 0, 0, `빠진 글 ${s}`); assert.equal(r.orderBad?.length ?? 0, 0, `순서 ${s}`); } } finally { console.log = log; delete globalThis.__simOut; }
  assert.deepEqual([...keys].filter((k) => !["role", "content", "memo", "multimodals", "cachePoint"].includes(k)), []);
});
