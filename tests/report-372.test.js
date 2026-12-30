// 신고 #372·#373: 직접 만든 애드온이 'Failed to fetch'로 꺼지고, 새 화면의 스위치로 다시 켤 수도 없었다
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createAddons, CUSTOM_INDEX_KEY } from "../src/data/addons.js";

const importer = (code) => import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
const mem = () => { const kv = new Map(); return { kv, getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } }; };
const src = (id, body = "") => `export const meta = { id: "${id}", name: "시험 ${id}", version: "1.0.0", desc: "설명", author: "나" };\nexport async function activate() { ${body} globalThis.__on372.push("${id}"); return {}; }`;
// 서버(pluginStorage)와 기기 저장소를 따로 둔다. down이면 서버 읽기·쓰기가 모두 실패한다
function world(server = mem(), local = mem()) {
  const net = { down: false, nul: false }, timers = [], S = { getItem: async (k) => { if (net.down) throw new TypeError("Failed to fetch"); return net.nul ? null : server.getItem(k); }, setItem: async (k, v) => { if (net.down) throw new TypeError("Failed to fetch"); return server.setItem(k, v); }, removeItem: server.removeItem };
  globalThis.__on372 = [];
  const A = createAddons({ getLocalPluginStorage: () => local, pluginStorage: S }, { core: "2.8.7", importer, fetcher: async () => null, moduleText: async () => null, ctx: { ext: { add: () => () => {}, get: () => null }, app: { toast: () => {} } }, log: () => {}, timers: { setTimeout: (f, ms) => { timers.push([f, ms]); return 0; }, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {} } });
  const index = () => JSON.parse(server.kv.get(CUSTOM_INDEX_KEY));
  return { A, net, server, local, timers, index, retry: async () => { const L = timers.splice(0).filter(([, ms]) => [5000, 20000, 60000].includes(ms)); for (const [f] of L) f(); await new Promise((r) => setTimeout(r, 40)); return L.length; } };
}
const two = async () => { const w = world(); await w.A.importCustom(src("outfit")); await w.A.importCustom(src("story")); return w; };

test("시작할 때 서버가 끊겨 있으면 꺼 버리지 않고, 이어지면 스스로 켠다", async () => {
  const old = await two(), w = world(old.server, old.local);
  w.net.down = true; await w.A.boot(); assert.deepEqual(globalThis.__on372, []);
  assert.equal(w.index().outfit.on, true); assert.equal(w.index().story.on, true);
  assert.equal(await w.retry(), 1); assert.deepEqual(globalThis.__on372, []);
  w.net.down = false; assert.equal(await w.retry(), 1);
  assert.deepEqual(globalThis.__on372.sort(), ["outfit", "story"]); assert.ok(w.A.runningCustom("outfit"));
  await w.A.dispose();
});
test("목록은 읽었는데 코드만 못 읽어도 켜 둔 채로 남고 까닭을 알려 준다", async () => {
  const old = await two(), code = [...old.server.kv].filter(([k]) => /custom\.code/.test(k)); for (const [k] of code) old.server.kv.delete(k);
  const w = world(old.server, mem()); await w.A.boot();
  assert.equal(w.index().outfit.on, true); assert.match(w.index().outfit.error, /읽지 못했어요/);
  for (const [k, v] of code) old.server.kv.set(k, v);
  await w.retry(); assert.deepEqual(globalThis.__on372.sort(), ["outfit", "story"]); assert.equal(w.index().outfit.error, undefined);
  await w.A.dispose();
});
test("예전 판이 연결 실패로 꺼 둔 것은 다시 켜고, 사람이 끈 것과 애드온 자체 오류는 그대로 둔다", async () => {
  const old = await two(); await old.A.importCustom(src("bad", "if (globalThis.__on372bad) throw new TypeError('Failed to fetch');"));
  const i = old.index(); i.outfit = { ...i.outfit, on: false, error: "Failed to fetch" }; i.story = { ...i.story, on: false }; i.bad = { ...i.bad, on: false, error: "Failed to fetch" }; old.server.kv.set(CUSTOM_INDEX_KEY, JSON.stringify(i));
  globalThis.__on372bad = true;
  let w = world(old.server, old.local); await w.A.boot();
  assert.deepEqual(globalThis.__on372, ["outfit"]); assert.equal(w.index().outfit.on, true); assert.equal(w.index().outfit.error, undefined); assert.equal(w.index().story.on, false);
  assert.equal(w.index().bad.on, false); assert.equal(w.index().bad.why, "start"); await w.A.dispose();
  globalThis.__on372bad = false; w = world(old.server, old.local); await w.A.boot(); assert.ok(!globalThis.__on372.includes("bad"), "애드온 자체 오류는 시작 때마다 되풀이하지 않는다"); await w.A.dispose();
});
test("목록 읽기가 실패하면(오류·빈 값) 그 위에 덮어쓰지 않는다", async () => {
  const w = await two();
  w.net.nul = true; await assert.rejects(w.A.setCustomOn("outfit", false), /읽지 못했어요/); w.net.nul = false;
  assert.deepEqual(Object.keys(w.index()).sort(), ["outfit", "story"]);
  w.net.down = true; await assert.rejects(w.A.setCustomOn("outfit", true)); w.net.down = false; assert.equal(w.index().outfit.on, true);
  await w.A.dispose();
});

test("새 화면 스위치: ‘c:이름’ 번호가 잘리지 않고, 끄고 켜기가 그 애드온에 간다", () => {
  const rd = (f) => readFileSync(new URL(`../src/ui/moonui/parts/${f}`, import.meta.url), "utf8"), cut = (s, name) => { const i = s.indexOf(`function ${name}(`); let n = 0; for (let j = s.indexOf("{", i); j < s.length; j++) { if (s[j] === "{") n++; if (s[j] === "}" && !--n) return s.slice(i, j + 1); } };
  const ads = new Map([["c:outfit", { id: "c:outfit", on: false }], ["memory", { id: "memory", on: true }]]), sent = [];
  const env = { ads, H: { addOn: (id, v) => sent.push([id, v]) }, $$: () => [], $: () => null, st: { tab: "addons" }, syncAdd: () => {}, kick: () => {}, burst: () => {}, toast: () => {} };
  const toggle = new Function(...Object.keys(env), `${cut(rd("set.js"), "setAdd")}\n${cut(rd("src.js"), "toggle")}\nreturn toggle;`)(...Object.values(env));
  const press = (sw, on) => toggle({ dataset: { sw }, getAttribute: () => String(on), setAttribute: () => {}, matches: () => true });
  press("add:c:outfit", false); press("add:memory", true); press("add:c:gone", false);
  assert.deepEqual(sent, [["c:outfit", true], ["memory", false]]); assert.equal(ads.get("c:outfit").on, true);
});
