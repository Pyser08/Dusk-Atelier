// 12-12 신고 #164: 큰 채팅(첫 기억 블럭 약 6만 자)에서 이어붙이기 장부가 두 턴마다 새로 시작 + 자기 자신과 비교한 진단
import test from "node:test";
import assert from "node:assert/strict";
import { createLedger, appendLedger } from "../src/engine/appendledger.js";
import { TAIL_MARK } from "../src/engine/gemtail.js";
import { createGemTail } from "../src/data/gemtail.js";
import { verdict } from "../src/engine/cacheview.js";

const U = (content, memo) => ({ role: "user", content, ...(memo ? { memo } : {}) }), A = (content, memo) => ({ role: "assistant", content, ...(memo ? { memo } : {}) });
const lines = (tag, chars) => Array.from({ length: Math.ceil(chars / 100) }, (_, k) => `- ${tag} ${k} `.padEnd(99, "가")).join("\n");
const base = lines("고정", 43000);
// 매 턴: 고정 4.3만 자 + 새로 바뀐 2만 자 (신고의 크기)
const req = (t, varLen = 20000, b = base) => { const chat = []; for (let k = 1; k < t; k++) chat.push(U(`말 ${k}`, "u" + k), A(`답 ${k}`, "a" + k));
  return [A("첫 인사", "g"), ...chat, U(`${TAIL_MARK.trim()}\n[Dusk Memory]\n${b}\n${lines(`턴${t}`, varLen)}`), U(`말 ${t}`, "u" + t)]; };
const body = (l) => l.map((m) => `${m.role}:${m.content}`);

test("첫 블럭이 커도 두 턴마다 새로 시작하지 않고, 지난 요청이 이번 요청의 앞부분이다", () => {
  const L = createLedger(), resets = []; let prev = null;
  for (let t = 1; t <= 5; t++) { const r = appendLedger(req(t), L); if (r.reset) resets.push(t);
    const now = body(r.messages); if (prev && !r.reset) assert.deepEqual(now.slice(0, prev.length - 2), prev.slice(0, -2), `턴 ${t}`); prev = now; }
  assert.deepEqual(resets, []);
});
test("늘어난 글이 한도를 넘으면 여전히 새로 시작하고, 이유를 남긴다", () => {
  const L = createLedger(); let hit = null; for (let t = 1; t <= 12 && !hit; t++) { const r = appendLedger(req(t), L); if (r.reset) hit = { t, r }; }
  assert.ok(hit && hit.t >= 5, String(hit?.t)); assert.match(hit.r.why, /한도/); assert.equal(L.order.length, 1);
  assert.ok(!appendLedger(req(hit.t + 1), L).reset, "새로 시작한 다음 턴은 이어진다");
});
test("같은 응답을 두 번 읽어도 자기 자신이 아니라 앞 요청과 비교한다", async () => {
  let logs = []; const g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => logs, pluginStorage: { getItem: async () => null, setItem: async () => {} } });
  let sent = null; g.setOnSent((x) => { sent = x; }); let last;
  for (const [i, text] of ["하나", "둘"].entries()) {
    const m = [U("앞 글 " + "가".repeat(200)), U(`${text} 마지막 말`)]; g.track(m, {}, "c"); await new Promise((r) => setTimeout(r, 5));
    logs = [{ url: "https://openrouter.ai/api/v1/chat/completions", body: JSON.stringify({ model: "google/gemini-4-carbon", messages: m }), response: JSON.stringify({ usage: { prompt_tokens: 9000 + i, prompt_tokens_details: { cached_tokens: 0 } } }), status: 200, timestamp: Date.now() + 1 }];
    await g.read("c", sent.sentAt, sent.needle); last = await g.read("c", sent.sentAt, sent.needle); await new Promise((r) => setTimeout(r, 5));
  }
  assert.ok(last?.diff, "비교 값 있음"); assert.ok(last.diff.where, "달라진 자리를 찾음"); assert.ok(last.diff.ratio < 1);
});
test("보낸 순서로 큰 글이 남으면 '서버 쪽'이라고 단정하지 않는다", () => {
  const r = { n: 16, model: "google/gemini-4-carbon", input: 109172, cached: 0, gap: 290134 };
  const x = { info: { host: "openrouter.ai", provider: "Google" }, diff: { cfgSame: true, msgs: [67, 70], tokRatio: 0.75, restRatio: 0.09, where: "대화 43번째(user)" }, hoist: { tokRatio: 0.856, where: "대화 43번째(user)", kind: "모은 뒤 대화 40번째", tail: [{ tok: 0.002 }] } };
  assert.equal(verdict(r, x)[0], "gen4sys"); assert.equal(verdict({ ...r, gap: 100e3 }, { ...x, diff: { ...x.diff, restRatio: 0.01 } })[0], "model"); assert.equal(verdict(r, { ...x, diff: { ...x.diff, restRatio: 0.01 } })[0], "time", "2.5.0: 3분 넘게 쉰 턴은 시간");
});

const SYS = [982, 937, 335, 324, 2587, 557, 16].map((n, k) => ({ role: "system", content: `지침${k} ` + "규".repeat(n) }));
const sysReq = (t, sys) => { const chat = []; for (let k = 1; k < t; k++) chat.push(U(`말 ${k}`, "u" + k), A(`답 ${k}`, "a" + k));
  return [{ role: "system", content: "맨 앞 시스템 " + "가".repeat(3000) }, A("첫 인사", "g"), ...chat, U(`${TAIL_MARK.trim()}\n[Dusk Memory]\n- 기억 ${t}`), ...sys, U(`말 ${t}`, "u" + t)]; };
const go = (n, sysOf, opt) => { const L = createLedger(); let out; for (let t = 1; t <= n; t++) out = appendLedger(sysReq(t, sysOf(t)), L, opt).messages; return out; };
test("대화 뒤 큰 고정 system 지침은 역할·순서 그대로 대화 앞으로 한 번만 가고, 맨 앞 시스템 글은 그대로다", () => {
  const out = go(5, () => SYS), g = out.findIndex((m) => m.content === "첫 인사");
  assert.match(out[0].content, /^맨 앞 시스템/); assert.deepEqual(out.slice(1, g), SYS);
  assert.equal(out.filter((m) => m.role === "system").length, SYS.length + 1); assert.equal(out.at(-1).content, "말 5");
});
test("작은 지침·바뀌는 글·Dusk 글·한쪽만 열린 태그는 제자리", () => {
  const u = (out, c) => out.findIndex((m) => m.content.startsWith(c)), chat = (out) => out.findIndex((m) => m.content === "첫 인사");
  const small = go(5, () => [SYS[2]]); assert.ok(u(small, "지침2") > chat(small));
  const mix = go(5, (t) => [...SYS, { role: "system", content: `상태 ${t}` }, { role: "system", content: "[Dusk Fairness]\n고정" }, { role: "system", content: "<설정>\n고정 글" }]);
  for (const c of ["상태 5", "[Dusk Fairness]", "<설정>"]) assert.ok(u(mix, c) > chat(mix), c);
  const off = go(5, () => SYS, { cells: false }); assert.ok(u(off, "지침0") > chat(off));
});

// 12-12 고정 지침 지문 저장
import { staticKey } from "../src/engine/appendledger.js";
const step = (L, t, sys) => { const r = appendLedger(sysReq(t, sys), L).messages; return r.findIndex((m) => m.content === SYS[0].content) < r.findIndex((m) => m.content === "첫 인사"); };
test("지문을 알면 새 채팅 첫 턴부터 옮기고, 모르면 3턴째, 진행 중인 채팅은 중간에 끼어들지 않는다", () => {
  const known = new Set(SYS.map((m) => staticKey(m.content)));
  const a = createLedger(); a.known = known; assert.ok(step(a, 1 + 1, SYS)); assert.ok(step(a, 2, SYS), "리롤도 같은 모양"); assert.ok(step(a, 3, SYS));
  const b = createLedger(); assert.ok(!step(b, 2, SYS)); b.known = known; assert.ok(!step(b, 3, SYS)); assert.ok(step(b, 4, SYS));
});
test("봇별로 저장해 새로고침 뒤 새 채팅에도 쓰고, 다른 봇엔 안 쓰고, 글은 저장하지 않는다", async () => {
  const kv = new Map(), mk = () => createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } });
  const front = async (g, key, t, sys = SYS) => { const r = await g.apply(sysReq(t, sys), {}, key); return r.findIndex((m) => m.content === SYS[0].content) < r.findIndex((m) => m.content === "첫 인사"); };
  let g = mk(); for (let t = 2; t <= 5; t++) await front(g, "봇|방1", t); await new Promise((r) => setTimeout(r, 700));
  const saved = kv.get("dusk-cache-fixed"); assert.ok(saved && !saved.includes("규규")); assert.equal(Object.keys(JSON.parse(saved)["봇"]).length, SYS.length);
  g = mk(); assert.equal(await front(g, "봇|방2", 2), true); assert.equal(await front(g, "다른봇|방1", 2), false);
});
test("설정 '학습식 유동 지침': 끄면 제자리(지문도 안 씀), 여러 번 껐다 켜도 다시 켜면 옮긴다", () => {
  const L = createLedger(); L.known = new Set(SYS.map((m) => staticKey(m.content)));
  const at = (t, fixedFront) => { const r = appendLedger(sysReq(t, SYS), L, { fixedFront }).messages; return r.findIndex((m) => m.content === SYS[0].content) < r.findIndex((m) => m.content === "첫 인사"); };
  let t = 2; assert.ok(!at(t++, false));
  for (let k = 0; k < 3; k++) { let on; for (let j = 0; j < 4; j++) on = at(t++, true); assert.ok(on, `켬 ${k}`); assert.ok(!at(t++, false), `끔 ${k}`); }
  assert.equal(L.demote, 0);
});
