// 12-27 사용자 제보: 최근·아주 오래된 대화의 기억은 남는데 중간 것이 저절로 사라지고, 분석하기로 되살려도 진행하면 또 사라진다
import test from "node:test";
import assert from "node:assert/strict";
import { pruneRecords, findDuplicate, SIDE_CAP } from "../src/engine/memorygrade.js";
import { createMemoryStoreV3 } from "../src/data/memorystore3.js";
import { applyAnalysis } from "../src/engine/memoryapply.js";
import { messageIdentity } from "../src/engine/chattext.js";
import { followDefaults, DUSK_FOLLOW } from "../src/engine/defaultfollow.js";
import { DEFAULT_SETTINGS } from "../src/data/memorystore.js";

const rec = (at, g, o = {}) => ({ id: `r${at}-${g}-${o.k ?? 0}`, at, g, act: `일 ${at}`, ...o });
const kvStore = (opts) => { const m = new Map(); return createMemoryStoreV3({ pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } } }, opts); };

test("상한을 넘으면 한 구간을 비우지 않고 이야기 전체에서 고르게 솎는다", () => {
  const all = Array.from({ length: 600 }, (_, i) => rec(i, i % 3 ? "C" : "D"));
  const out = pruneRecords(all, 300), per = Array(6).fill(0); for (const r of out) per[Math.floor(r.at / 100)]++;
  assert.equal(out.length, 300); assert.ok(Math.min(...per) >= 30, per.join()); assert.deepEqual(out.map((r) => r.at), [...out.map((r) => r.at)].sort((a, b) => a - b), "순서는 그대로");
});
test("중요한 기록만으로 상한이 차도 방금 기록한 것은 저장하자마자 지우지 않는다", () => {
  const all = [...Array.from({ length: 320 }, (_, i) => rec(i, "B")), rec(320, "C"), rec(321, "D")];
  assert.ok(pruneRecords(all, 300).some((r) => r.at === 321)); assert.equal(pruneRecords(all, 300).filter((r) => r.g === "B").length, 320);
});
test("요약에 담긴 기록부터 솎고, 사라진 응답의 기록은 상한에 세지 않는다", () => {
  const all = Array.from({ length: 310 }, (_, i) => rec(i, "C", i >= 100 && i < 120 ? { digested: true } : {}));
  const gone = all.filter((r) => !pruneRecords(all, 300).includes(r)); assert.equal(gone.length, 10); assert.ok(gone.every((r) => r.digested));
  const mixed = [...Array.from({ length: 300 }, (_, i) => rec(i, "C")), ...Array.from({ length: 200 }, (_, i) => rec(i, "C", { orphan: true, k: 1 }))];
  assert.equal(pruneRecords(mixed, 300), mixed);
});
test("고정·직접 고친 기록은 남고 속성 기록 상한은 그대로", () => {
  const all = [rec(0, "D", { pin: true }), rec(1, "D", { user: true }), ...Array.from({ length: 200 }, (_, i) => rec(i + 2, "D")), ...Array.from({ length: SIDE_CAP + 5 }, (_, i) => rec(i, "D", { side: true, k: 2 }))];
  const out = pruneRecords(all, 100); assert.ok(out.includes(all[0]) && out.includes(all[1])); assert.equal(out.filter((r) => r.side).length, SIDE_CAP); assert.equal(out.filter((r) => !r.side).length, 100);
});
test("다시 분석하면 그 자리의 기록과 비교해 두 벌로 쌓지 않는다", () => {
  const recs = Array.from({ length: 50 }, (_, i) => ({ ...rec(i, "B"), act: i === 20 ? "도서관에서 우산을 건넸다" : `서로 다른 일 ${"가나다라마바사"[i % 7]}${i * 7919}` }));
  assert.equal(findDuplicate(recs, "도서관에서 우산을 건넸다", "B"), null); assert.equal(findDuplicate(recs, "도서관에서 우산을 건넸다", "B", 10, 0.8, 21).dup, recs[20]); assert.equal(findDuplicate(recs, "도서관에서 우산을 건넸다", "B", 10, 0.8, 40), null);
});
test("긴 채팅: 가운데를 다시 분석하고 더 진행해도 그 구간이 남는다(기본 설정)", async () => {
  const told = [], store = kvStore({ onPrune: (x) => told.push(x) }); await store.migrate();
  let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, S = [..."가나다라마바사아자차카타파하고노도로모보소오조초코토포호"], w = () => Array.from({ length: 4 }, () => S[Math.floor(rnd() * S.length)]).join("");
  const PSR = [[1, 1, 0], [2, 1, 1], [2, 1, 1], [2, 2, 1], [3, 2, 1]], said = Array.from({ length: 420 }, (_, i) => [0, 1].map((k) => { const [p, s, r] = PSR[Math.floor(rnd() * 5)]; return { name: "리나", act: `${w()} ${w()} ${w()} ${i}-${k}`, p, s, r }; }));
  const turn = (i) => store.updateFolder("c", "t", (f) => { const m = { role: "char", data: `응답 ${i}`, chatId: "m" + i }; applyAnalysis(f, { people: said[i], scene: { changed: false, sum: "장면", facts: [] } }, { at: i, mid: "m" + i, h: messageIdentity(m) }); });
  const mid = async () => Object.values((await store.getFolder("c", "t")).people)[0].records.filter((r) => r.at >= 150 && r.at < 250).length;
  for (let i = 0; i < 400; i++) await turn(i); assert.equal(await mid(), 200);
  for (let i = 150; i < 250; i++) await turn(i); assert.equal(await mid(), 200, "두 벌이 되지 않는다");
  for (let i = 400; i < 420; i++) await turn(i); assert.equal(await mid(), 200); assert.equal(told.length, 0);
  await store.updateIndex((x) => { x.settings.personCap = 300; x.settings.edited = ["personCap"]; }); await turn(419); assert.equal(told[0].name, "리나"); assert.equal(told[0].gone, 540);
});
test("상한 기본값: 손대지 않은 300은 1000을 따라가고, 직접 고른 값은 지킨다", () => {
  const run = (v, edited) => { const s = { ...structuredClone(DEFAULT_SETTINGS), personCap: v }, e = followDefaults(s, DEFAULT_SETTINGS, edited, DUSK_FOLLOW); return [s.personCap, e.includes("personCap")]; };
  assert.deepEqual(run(300, []), [1000, false]); assert.deepEqual(run(300, undefined), [1000, false]); assert.deepEqual(run(500, []), [500, true]); assert.deepEqual(run(80, undefined), [80, true]); assert.deepEqual(run(300, ["personCap"]), [300, true]);
});
