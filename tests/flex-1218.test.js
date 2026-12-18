// 12-18 신고 #269: 플렉스 요금 등급 — 표준가의 절반으로 계산하고 캐시 상자에 표시
import test from "node:test";
import assert from "node:assert/strict";
import { costOf, isFlex } from "../src/engine/costcalc.js";
import { tierOf } from "../src/engine/gemtail.js";
import { usageFromPm } from "../src/engine/providerusage.js";

const P = { id: "google/gemini-x", prompt: 2e-6, completion: 12e-6, cacheRead: 0.2e-6, cacheWrite: null };
test("플렉스면 입력·출력·캐시 값이 모두 절반, 아니면 그대로", () => {
  const r = { input: 100000, cached: 60000, out: 1000 }, std = costOf(r, P), fx = costOf({ ...r, tier: "flex" }, P);
  assert.ok(Math.abs(fx.total - std.total / 2) < 1e-12); assert.ok(Math.abs(fx.saved - std.saved / 2) < 1e-12); assert.equal(fx.flex, true); assert.equal(std.flex, undefined);
  assert.equal(costOf({ ...r, tier: "flex", cost: 0.05 }, P).total, 0.05, "실제 값을 알려 주면 그것");
  assert.ok(isFlex("ON_DEMAND_FLEX") && !isFlex("ON_DEMAND") && !isFlex(""));
});
test("요금 등급은 응답 값이 먼저, 없으면 보낸 본문의 service_tier", () => {
  assert.equal(tierOf('{"usageMetadata":{"trafficType":"ON_DEMAND_FLEX"}}', ""), "ON_DEMAND_FLEX");
  assert.equal(tierOf('{"usageMetadata":{"trafficType":"ON_DEMAND"}}', '{"service_tier":"flex"}'), "flex");
  assert.equal(tierOf('{}', '{"serviceTier":"FLEX"}'), "flex");
  assert.equal(tierOf('{"service_tier":"default"}', '{}'), "default");
});
test("유미 메타데이터의 등급·실제 값 칸을 읽는다", () => {
  const ev = { requestId: "r1", kind: "main", outcome: { status: "success" }, metadata: { startedAt: 1.8e12, durationMs: 1000, model: { modelId: "gemini-x" }, usage: { inputTokens: 1000, cachedInputTokens: 600, outputTokens: 50, costUsd: 0.001 }, pricing: { serviceTier: "flex" } } };
  const u = usageFromPm(ev); assert.equal(u.tier, "flex"); assert.equal(u.cost, 0.001);
  const u2 = usageFromPm({ ...ev, metadata: { ...ev.metadata, pricing: undefined, usage: { inputTokens: 1000, cachedInputTokens: 600, pricingTier: "flex" } } }); assert.equal(u2.tier, "flex"); assert.equal(u2.cost, undefined);
});

import { dropDupDusk } from "../src/engine/gemtail.js";
test("#257 똑같은 큰 Dusk 블럭이 두 번 있으면 뒤의 것만 뺀다(대화 말·짧은 블럭은 그대로)", () => {
  const big = "[Dusk · notes for this turn]\n" + "노트 ".repeat(600), U = (c, memo) => ({ role: "user", content: c, ...(memo ? { memo } : {}) });
  const l = [U("시스템"), U(big), U("내 말", "u1"), U(big), U("내 말", "u1"), U("[Dusk Memory] 짧음"), U("[Dusk Memory] 짧음")];
  const r = dropDupDusk(l); assert.equal(r.dropped, 1); assert.equal(r.messages.length, 6); assert.equal(r.messages[1].content, big); assert.equal(r.messages.filter((m) => m.memo === "u1").length, 2);
  assert.equal(dropDupDusk([U(big)]).messages.length, 1);
});

import { createPacer } from "../src/engine/runai.js";
test("#264 보조 호출 줄: 동시에 2개까지, 출발 간격을 둔다", async () => {
  let t = 0, live = 0, peak = 0; const starts = [];
  const pace = createPacer({ max: 2, gap: 100, now: () => t, wait: async (ms) => { t += ms; } });
  const job = () => pace(async () => { starts.push(t); live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, 5)); live--; return t; });
  await Promise.all([job(), job(), job(), job()]);
  assert.equal(peak <= 2, true); for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= 100, JSON.stringify(starts));
});

import { applyEmo } from "../src/engine/memoryemo.js";
test("#256 자기 자신을 향한 감정은 기록하지 않는다", () => {
  const f = {}; applyEmo(f, [{ from: "{{user}}", to: "{{user}}", t: { affection: 3 } }, { from: "리나", to: "{{user}}", t: { affection: 3 } }], { turn: 1 });
  assert.deepEqual(Object.keys(f.emo).map((k) => k.split(">")[0] === k.split(">")[1]), [false]);
});

import { linkNames } from "../src/engine/namecard.js";
test("#262 줄 맨 앞 이름 링크는 보이지 않는 글자로 시작해 마크다운이 HTML 덩어리로 보지 않게", () => {
  const people = [{ names: ["오토기"], html: "카드", id: "p1" }];
  const out = linkNames("오토기가 붉은 케이스를 세웠다.", people); assert.ok(out.startsWith("\u200b<details"), out.slice(0, 20));
  const nl = linkNames("첫 줄\n오토기가 왔다.", people); assert.ok(nl.includes("\n\u200b<details"));
  const mid = linkNames("그때 오토기가 왔다.", people); assert.ok(/그때 <details/.test(mid));
  const ov = linkNames("오토기가 왔다.", people, { overlay: true }); assert.ok(ov.startsWith("<span"), "화면 위 창(span)은 그대로");
});

import { verdict } from "../src/engine/cacheview.js";
test("#261 앞 요청과 보낸 주소가 다르면 '보낸 주소가 바뀜'", () => {
  const r = { input: 80000, cached: 0, gap: 30000, model: "gemini-4-carbon" };
  const x = { diff: { tokRatio: 0.4, where: "대화 1번째(user)", ratio: 40 }, info: { host: "eu.proxy.rsyumi.com" }, prevHost: "aiplatform.googleapis.com" };
  assert.equal(verdict(r, x)[0], "route");
  assert.notEqual(verdict(r, { ...x, prevHost: "eu.proxy.rsyumi.com" })[0], "route");
});

import { cacheFacts, parseRuneCache } from "../src/engine/runecache.js";
test("#271 일부러 새로 시작한 턴은 루네에게 정상 사실로 넘기고, 모델이 버그라 해도 신고하지 않는다", () => {
  const r = { input: 72880, cached: 0, n: 11, gap: 200000, moved: true, append: { reset: true, why: "쌓인 기억 글이 한도를 넘음", af: "full" }, model: "gemini-4-argon" };
  const f = cacheFacts(r, { diff: { sysSame: true, where: "대화 1번째(user)" }, info: { hasCacheField: true } });
  assert.ok(f.some((x) => x.kind === "normal" && /새로 시작/.test(x.text))); assert.ok(!f.some((x) => x.kind === "bug"));
  assert.equal(parseRuneCache("[판정:버그]", f).verdict, "normal");
});

import { normalizeKnownNamesForTest } from "../src/engine/memoryapply.js";
test("#272 영문으로 적힌 같은 사람(Hana Yu·Hana)은 소리가 맞는 기존 인물이 하나면 그 사람으로, 둘이면 안 합침", () => {
  const folder = { people: { a: { name: "유하나", aliases: [] }, b: { name: "김철수", aliases: [] } } };
  assert.deepEqual(normalizeKnownNamesForTest({ people: [{ name: "Hana Yu" }, { name: "Hana" }, { name: "Mina" }] }, folder).result.people.map((p) => p.name), ["유하나", "유하나", "Mina"]);
  const two = { people: { a: { name: "유하나", aliases: [] }, b: { name: "박하나", aliases: [] } } };
  assert.equal(normalizeKnownNamesForTest({ people: [{ name: "Hana" }] }, two).result.people[0].name, "Hana");
});

test("#273 지난 대화가 바뀐 턴·키 돌려 쓰는 중계는 루네에게 버그가 아닌 사실로", () => {
  const r = { input: 83234, cached: 0, n: 14, gap: 26880, moved: true, cause: { o: "chat", h: "edit" }, model: "gemini-4-argon" };
  const x = { diff: { sysSame: true, where: "대화 34번째(model)" }, info: { host: "429killer.example.workers.dev", hasCacheField: true } };
  const f = cacheFacts(r, x); assert.ok(f.some((t) => t.kind === "normal" && /지난 대화/.test(t.text))); assert.ok(f.some((t) => t.kind === "setting" && /키를 돌려/.test(t.text))); assert.ok(!f.some((t) => t.kind === "bug"));
});

import { buildRelMap } from "../src/engine/relmap.js";
test("#274 관계도: 기록이 다 지워진 옛 이름은 안 그리고, 합쳐진 별칭은 그 인물로", () => {
  const ids = (f) => buildRelMap(f).nodes.map((n) => n.id).sort();
  const gone = { people: {}, rels: { a: { from: "하나", to: "시오", items: [{ d: "친구", dir: "+", at: 2 }] } }, emo: { e: { from: "하나", to: "{{user}}", tags: { affection: 5 }, log: [] } }, scenes: [] };
  assert.deepEqual(ids(gone), []);
  const merged = { people: { Sio: { name: "Sio", aliases: ["하나", "시오"], records: [{ id: "x", act: "x", g: "B", at: 1 }] } }, rels: gone.rels, emo: gone.emo, scenes: [{ id: "s", who: ["하나", "시오"], at: 1 }] };
  assert.deepEqual(ids(merged), ["sio"]);
});
