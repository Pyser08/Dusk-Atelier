// 12-12 신고 진단: 턴마다 옛 대화 자르기 상태(숫자만)를 남겨 캐시 진단 줄에 붙인다 — Gemini 4 캐시 회귀(30% 자르기) 조사용
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";
import { trimFor } from "../src/data/cacheview.js";

test("trimFor: 보낸 때 바로 앞(15초 안) 기록 중 가장 가까운 것, 'at'은 뺀다", () => {
  const l = [{ at: 1000, lim: 1 }, { at: 9000, lim: 2 }, { at: 30000, lim: 3 }];
  assert.deepEqual(trimFor(l, 10000), { lim: 2 });
  assert.equal(trimFor(l, 60000), null, "15초 넘게 떨어지면 없음");
  assert.deepEqual(trimFor(l, 29000), { lim: 3 }, "2초 안쪽 늦은 기록도 같은 턴으로");
  assert.equal(trimFor(null, 1), null); assert.equal(trimFor(l, NaN), null);
});

test("주입기가 자르기 상태를 __duskTrimDiag에 남긴다(글 없음)", async () => {
  const m = new Map([["dusk.ui.outLen", JSON.stringify({ on: true })]]), msgs = [], long = "충분히 긴 본문이에요 ".repeat(150);
  for (let i = 0; i < 24; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"}의 말 ${i}번째 — ${long}`, ...(i % 2 ? { generationInfo: { maxContext: 40000 } } : {}) });
  const chat = { id: "t", message: msgs.slice(0, 21) };
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat,
    addRisuReplacer: async (n, f) => { api.rep = f; } };
  const store = createMemoryStore(api), inj = createMemoryInjector(api, { store }); await inj.start();
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 22 }; f.scenes.push({ id: "s", at: 3, sum: "장면", facts: [], who: [] }); });
  await store.updateIndex((i) => { i.settings.inject.trimOld = true; i.settings.inject.trimLimit = 8000; });
  const req = [{ role: "system", content: "sys" }, ...chat.message.map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data }))];
  await api.rep(req, "model"); await new Promise((r) => setTimeout(r, 20)); await api.rep(req, "model");
  const ring = globalThis.__duskTrimDiag(), t = ring.at(-1);
  assert.equal(t.on, 1); assert.equal(t.lim, 8000); assert.equal(t.risuMax, 40000); assert.equal(t.risuCut, 0);
  assert.ok(t.until >= 0 && t.dropped > 0 && t.keep > 0 && t.afterTok > 0 && t.msgs === 21);
  assert.equal(ring.at(-2).moved, 1, "처음 자른 턴"); assert.equal(t.moved, 0, "다음 턴은 경계 유지");
  assert.equal(t.ol, true, "출력량 다짐 켬(30초 기억, 두 번째 턴부터)");
  assert.ok(!JSON.stringify(ring).includes("본문"), "글은 안 남긴다");
  await store.updateIndex((i) => { i.settings.inject.trimOld = false; });
  await api.rep(req, "model"); assert.deepEqual(Object.keys(globalThis.__duskTrimDiag().at(-1)).sort(), ["at", "covered", "dropped", "msgs", "ol", "on", "saved"]); assert.equal(globalThis.__duskTrimDiag().at(-1).on, 0);
});

// 12-12 #161: 캐시 맞춤은 켰는데 이어붙이기가 꺼진 턴 — 이유(설정·모델 판정)를 남긴다
import { run } from "../tools/sim/cache-pipeline.mjs";
test("이어붙이기가 꺼진 이유: 설정 꺼짐 / Gemini 4가 아닌 모델 이름", async () => {
  const a = await run({ model: "gemini-4-carbon", postCells: 4, postPlain: true, turns: 3, append: false });
  assert.equal(a.stuck.offWhy, "설정 꺼짐");
  const b = await run({ model: "gemini-3-pro-preview", turns: 3, pdf: true });
  assert.ok(!b.stuck.offWhy || /모델|PDF/.test(b.stuck.offWhy));
  const c = await run({ model: "gemini-4-carbon", postCells: 4, postPlain: true, turns: 3 });
  assert.equal(c.stuck.offWhy, undefined, "Gemini 4면 켜짐");
});

// 12-12 #161 고침: 플러그인 프로바이더 이름에 gemini가 없어도(🧁 [GPT] 메인), 기억 표식이 든 메인 요청 기록의 모델이 Gemini 4면 이어붙이기
test("이어붙이기는 모델 이름과 관계없이 토글만 따른다(12-12 사용자 결정, #161)", async () => {
  const no = await run({ model: "pluginmodel:::🧁 [GPT] 메인", g4: true, postCells: 30, turns: 8, postPlain: true });
  assert.equal(no.stuck.offWhy, undefined, "이름을 못 읽어도 켜짐");
  assert.ok(no.slice(-3).every((r) => r.pct >= 85), no.map((r) => r.pct).join(" "));
  const yes = await run({ model: "pluginmodel:::🧁 [GPT] 메인", logModel: "gemini-4-carbon", g4: true, postCells: 30, turns: 8, postPlain: true });
  assert.equal(yes.stuck.offWhy, undefined);
  assert.ok(yes.slice(-3).every((r) => r.pct >= 85), yes.map((r) => r.pct).join(" "));
  const off = await run({ model: "pluginmodel:::🧁 [GPT] 메인", turns: 4, append: false });
  assert.match(off.stuck.offWhy ?? "", /설정 꺼짐/, "설정을 끄면 꺼짐");
});

import { cacheDiagOf } from "../src/data/cacheview.js";
test("캐시 진단에 system을 앞으로 모은 기준 같은 토큰(hoist.tok)", () => {
  const o = cacheDiagOf({ at: 1, n: 3, input: 10000, cached: 6351 }, { hoist: { tokRatio: 0.63, where: "대화 3번째", kind: "대화" } });
  assert.deepEqual(o.hoist, { tok: 6300, where: "대화 3번째", kind: "대화" });
  assert.equal(cacheDiagOf({ at: 1, input: 0, cached: 0 }, { hoist: { tokRatio: 1 } }).hoist, undefined);
});

import { verdict } from "../src/engine/cacheview.js";
test("#161 Copilot 기록은 system을 앞으로 모은 기준으로 판정('더 전 요청 캐시'로 잘못 보지 않음)", () => {
  const r = { model: "gemini-4-carbon", input: 16710, cached: 6351, gap: 33635 };
  const x = { diff: { tokRatio: 0.14, restRatio: 0.8, ratio: 0.14, msgs: [66, 69], cfgSame: true, where: "대화 15번째(user)" }, hoist: { tokRatio: 0.38, where: "대화 15번째(user)", kind: "모은 뒤 대화 3번째", tail: [{ tok: 0.5 }] } };
  assert.equal(verdict(r, { ...x, info: { host: "openrouter.ai" } })[0], verdict(r, { ...x, info: { host: "api.individual.githubcopilot.com" } })[0]);
  assert.notEqual(verdict(r, { ...x, info: { host: "api.individual.githubcopilot.com" } })[0], "older");
  assert.equal(verdict(r, { ...x, info: { host: "generativelanguage.googleapis.com" } })[0], "older", "Google 직결은 보낸 순서 기준 그대로");
});
