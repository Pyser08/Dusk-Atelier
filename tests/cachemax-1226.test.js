// 12-26 캐싱 강화: Gemini 3도 통째 이어짐 · 오래 쉰 턴의 판단 · 한 대화에 한 키
import test from "node:test";
import assert from "node:assert/strict";
import { createKeyPool } from "../src/engine/provider/keypool.js";
import { wholePrefix, isGen4 } from "../src/engine/cachemodel.js";
import { worthKeeping } from "../src/engine/rewind.js";
import { coldOdds, coldNote, coldFromJSON, COLD_TRIES } from "../src/engine/cachelearn.js";

const H = 3600e3;
test("캐싱이 켜져 있으면 '무작위'도 한 대화에서는 같은 키, 다시 켜도 같은 키", () => {
  const keys = ["k-aaa", "k-bbb", "k-ccc", "k-ddd"], open = () => createKeyPool(keys, { mode: "random" }), a = open();
  const first = a.pick("bot1", { stick: true }); for (let i = 0; i < 30; i++) assert.equal(a.pick("bot1", { stick: true }), first);
  assert.equal(open().pick("bot1", { stick: true }), first);
  const used = new Set(Array.from({ length: 60 }, (_, i) => a.pick(`bot${i}`, { stick: true }))); assert.equal(used.size, keys.length);   // 대화마다 고르게
});
test("막힌 키는 넘어가고, 넘어간 뒤에는 그 키에 머문다", () => {
  let t = 0; const p = createKeyPool(["a", "b", "c"], { mode: "random", now: () => t }), one = p.pick("x", { stick: true });
  p.fail(one, { ms: 1000 }); const two = p.pick("x", { stick: true }); assert.notEqual(two, one);
  t = 5000; assert.equal(p.ready(), 3); assert.equal(p.pick("x", { stick: true }), two);
});
test("캐싱이 꺼져 있거나 '돌아가며'면 예전 그대로", () => {
  let n = 0; const p = createKeyPool(["a", "b"], { mode: "random", rand: () => (n++ % 2 ? 0.99 : 0) }); assert.deepEqual([p.pick("x"), p.pick("x"), p.pick("x")], ["a", "b", "a"]);
  const r = createKeyPool(["a", "b"], { mode: "rotate" }); assert.deepEqual([r.pick("x", { stick: true }), r.pick("x", { stick: true }), r.pick("x", { stick: true })], ["a", "b", "a"]);
});
test("Gemini 3도 통째 이어짐, 2 이하는 아님, 4세대 이름표는 그대로", () => {
  for (const m of ["gemini-3.8-flash", "gemini-3-pro", "google/gemini-3.7-flash", "gemini-4-neon", "gemini-helium"]) assert.equal(wholePrefix(m), true, m);
  for (const m of ["gemini-2.5-pro", "gemini-1.5-flash"]) assert.equal(wholePrefix(m), false, m);
  assert.equal(isGen4("gemini-3.8-flash"), false); assert.equal(isGen4("gemini-4-neon"), true);
});
test("오래 쉴수록 캐시가 남았을 확률을 낮게 보고, 실제 결과로 고친다", () => {
  const g = [2, 8, 20, 40].map((h) => coldOdds(h * H)); for (let i = 1; i < g.length; i++) assert.ok(g[i] <= g[i - 1], String(g)); assert.ok(g[0] < 1);
  const miss = (n, h) => Array.from({ length: n }).reduce((l) => coldNote(l, { gap: h * H, cached: 0, tok: 50000 }), []), hit = (n, h) => Array.from({ length: n }).reduce((l) => coldNote(l, { gap: h * H, cached: 49000, tok: 50000 }), []);
  assert.ok(coldOdds(10 * H, miss(4, 5)) < 0.25 && coldOdds(2 * H, miss(4, 5)) === coldOdds(2 * H));   // 5시간에 사라졌으면 10시간도 · 2시간은 모른다
  assert.ok(coldOdds(5 * H, hit(4, 10)) > 0.8 && coldOdds(20 * H, hit(4, 10)) === coldOdds(20 * H));   // 10시간에 남았으면 5시간도 · 20시간은 모른다
  assert.equal(coldNote([], { gap: 5 * H, cached: 20000, tok: 50000 }).length, 0);   // 어중간하면 세지 않는다
  assert.equal(miss(40, 5).length, COLD_TRIES); assert.deepEqual(coldFromJSON([[5, 1], ["x", 1], [3, 2], null]), [[5, 1]]); assert.equal(coldOdds(40 * H, hit(4, 41)), 0);
});
test("오래 쉰 턴: 비용으로 이어 갈지 정한다", () => {
  const sent = 50000;
  assert.equal(worthKeeping({ p: 0.7, pile: 2000, sent }), true, "얹힌 글이 적으면 이어 간다"); assert.equal(worthKeeping({ p: 0.7, pile: 30000, sent }), false, "많이 쌓였으면 새로 시작");
  assert.equal(worthKeeping({ p: 0.05, pile: 8000, sent }), false, "남았을 리 없으면 새로 시작"); assert.equal(worthKeeping({ p: 0, pile: 0, sent }), false);
  assert.equal(worthKeeping({ p: 0.7, pile: 30000, sent, backs: [{ p: 0.65, pile: 3000, sent: 21000 }] }), true, "덜 쌓였던 앞 요청으로 돌아갈 수 있으면 비우지 않는다");
  assert.equal(worthKeeping({ p: 0.1, pile: 30000, sent, backs: [{ p: 0.1, pile: 9000, sent: 21000 }] }), false);
});
test("껐다가 다시 켠 지침은 '다시 생성'한 턴에도 실린다 — '이제 적용 안 됨' 알림만 남지 않게", async () => {
  const { fuzz } = await import("../tools/sim/fuzz-autofit.mjs"); const r = fuzz(11, 20); assert.deepEqual(r.cnt, {}, JSON.stringify(r.bad).slice(0, 600));   // 고치기 전엔 이 20판에서 1건
});
test("새로 시작한 턴의 내 말을 고쳐 다시 보내도, 두 번째부터는 캐시가 걸린다(내 말 뒤 큰 지침)", async () => {
  const { run } = await import("../tools/sim/cache-pipeline.mjs"), post = (t) => `<Guide>\n현재 상태 ${t}\n` + Array.from({ length: 700 }, (_, k) => `규칙${k}-${t}`).join(" ") + "\n</Guide>", edit = { reroll: true, editLastUser: true };
  const sent = [], log = console.log, was = globalThis.__simOut; let rows; globalThis.__simOut = (o) => sent.push(o.map((m) => String(m.content))); console.log = () => {};
  try { rows = await run({ model: "gemini-4-carbon", liftPost: true, autoFit: true, turns: 8, at: { 4: { gapMin: 3000 }, 5: edit, 6: edit, 7: edit }, postHistory: post }); } finally { console.log = log; globalThis.__simOut = was; }
  const hit = (t) => { const x = rows.tok.find((y) => y.turn === t); return x.hit / x.all; };
  for (const t of [6, 7, 8]) assert.ok(hit(t) > 0.5, `${t}턴 ${Math.round(hit(t) * 100)}%`);   // 고치기 전엔 5·6·7턴이 모두 0%
  const last = sent[6], guide = last.findLastIndex((x) => x.includes("규칙699-7")), mine = last.findLastIndex((x) => x.includes("내 말") || x.includes("고침")); assert.ok(guide >= 0, "이번 턴 지침이 빠지지 않는다"); assert.ok(guide < mine, `지침 ${guide} · 내 말 ${mine}`);
});
