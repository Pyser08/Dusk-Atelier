// perf/startup: 새 봇 감시가 캐릭터·모듈 전체를 자주 읽지 않는지
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// src/tide/*.ts는 확장자 없이 서로 불러서, 시험에서만 .ts/.js를 붙여 찾는다
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(s, c, next) {
  try { return await next(s, c); } catch (e) {
    if (!/^\\.\\.?\\//.test(s) || /\\.[cm]?[jt]s$/.test(s)) throw e;
    for (const x of ['.ts', '.js']) { try { return await next(s + x, c); } catch {} }
    throw e;
  }
}`));
const { createWatcher } = await import('../src/ui/watch.js');

function mockApi(nChars = 5) {
  const chars = Array.from({ length: nChars }, (_, i) => ({ chaId: "c" + i, name: "봇" + i, chats: [] }));
  const store = new Map();
  const reads = { characters: 0, modules: 0, byIndex: 0 };
  const api = {
    chars,
    reads,
    async getDatabase(keys) {
      const o = {};
      for (const k of keys) {
        if (k === "characters") { reads.characters++; o.characters = chars.map((c) => ({ ...c })); }
        if (k === "modules") { reads.modules++; o.modules = [{ id: "m1", name: "모듈" }]; }
        if (k === "characterOrder") o.characterOrder = chars.filter((c) => !c.trashTime).map((c) => c.chaId);
      }
      return o;
    },
    async getCharacterFromIndex(i) { reads.byIndex++; return chars[i] ? { ...chars[i] } : null; },
    pluginStorage: {
      async getItem(k) { return store.get(k) ?? null; },
      async setItem(k, v) { store.set(k, v); },
    },
  };
  return { api, store };
}

test("이미 본 봇 목록이 있으면 시작·강제 확인에 캐릭터 전체를 읽지 않는다", async () => {
  const { api } = mockApi();
  const w1 = createWatcher(api, { onDetected() {} });
  await w1.check(true); // 처음 설치: 기준 잡기(전체 1번은 허용)
  const base = api.reads.characters;
  const w2 = createWatcher(api, { onDetected() {} }); // 다시 켬
  await w2.check(true);
  await w2.check(true);
  await w2.check();
  assert.equal(api.reads.characters, base);
});

test("끝에 새 봇이 생기면 전체를 읽지 않고도 찾는다", async () => {
  const { api } = mockApi();
  const seen = [];
  const w = createWatcher(api, { onDetected() {}, onNew: (x) => seen.push(...x) });
  await w.check(true);
  const base = api.reads.characters;
  // 리스가 순서 목록에 늦게 넣는 경우: 순서엔 없고 배열 끝에만 생김
  api.chars.push({ chaId: "new1", name: "새 봇", chats: [], trashTime: 0 });
  const getDb = api.getDatabase;
  api.getDatabase = async (keys) => {
    const o = await getDb(keys);
    if (o.characterOrder) o.characterOrder = o.characterOrder.filter((x) => x !== "new1");
    return o;
  };
  await w.check();
  assert.deepEqual(seen.map((x) => x.copyId), ["new1"]);
  assert.equal(api.reads.characters, base + 1); // 새 봇 살펴보기(inspect)만
  await w.check();
  assert.equal(api.reads.characters, base + 1);
});

test("순서만 바뀌면 전체를 읽지 않는다", async () => {
  const { api } = mockApi();
  const w = createWatcher(api, { onDetected() {} });
  await w.check(true);
  const base = api.reads.characters;
  api.chars.reverse();
  await w.check();
  assert.equal(api.reads.characters, base);
});

test("모듈 전체 읽기는 강제 확인에서도 자주 하지 않는다", async () => {
  const { api } = mockApi();
  const w = createWatcher(api, { onDetected() {} });
  await w.check(true);
  const base = api.reads.modules;
  for (let i = 0; i < 5; i++) await w.check(true);
  w.burst();
  for (let i = 0; i < 5; i++) await w.check();
  assert.ok(api.reads.modules - base <= 0, `모듈 읽기 ${api.reads.modules - base}번`);
});

// 12-30: 켠 지 1분 뒤 모듈 전체(에셋까지)를 받아 리스가 2.4초 멈췄다 → id만 받고, 새 모듈이 있을 때만 전체를 읽는다
function modApi({ old = false } = {}) {
  const { api } = mockApi();
  const mods = [{ id: "m1", name: "도시 1.0", assets: ["큰 것"] }, { id: "m2", name: "숲", assets: ["큰 것"] }], full = { n: 0 }, lite = { n: 0 }, getDb = api.getDatabase;
  api.getDatabase = async (keys, opts) => {
    if (!keys.includes("modules")) return getDb(keys);
    const f = opts?.include?.modules;
    if (f && !old) { lite.n++; return { modules: mods.map((m) => Object.fromEntries(f.filter((k) => k in m).map((k) => [k, m[k]]))), __partialKeys: ["modules"] }; }
    full.n++; return { modules: structuredClone(mods) };
  };
  return { api, mods, full, lite };
}
// 모듈을 볼 때(5분마다)가 되게 시계를 옮긴다
async function later(t, w, ms = 6 * 6e4) { t.mock.timers.tick(ms); await w.check(); }

test("모듈이 그대로면 id만 읽는다", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1e12 });
  const { api, full, lite } = modApi();
  const w = createWatcher(api, { onDetected() {} });
  await w.check(true);
  for (let i = 0; i < 3; i++) await later(t, w);
  assert.equal(full.n, 0);
  assert.equal(lite.n, 3);
  assert.equal(w.status.mods, 2);
});

for (const old of [false, true]) test(`새 모듈은 전과 같이 알아챈다${old ? " (칸을 못 고르는 옛 리스)" : ""}`, async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1e12 });
  const { api, mods, full } = modApi({ old }), seen = []; let changed = 0;
  const w = createWatcher(api, { onDetected() {}, onModules: (x) => seen.push(...x), onModChanged: () => changed++ });
  await w.check(true); await later(t, w);
  const base = full.n;
  mods.push({ id: "m3", name: "도시 1.1", assets: ["큰 것", "새 것"] });
  await later(t, w);
  assert.deepEqual(seen.map((x) => [x.copyId, x.targets.map((y) => y.id)]), [["m3", ["m1"]]]);
  assert.equal(changed, 1);
  assert.equal(full.n, base + 1);   // 새 것이 있을 때 한 번만(옛 리스도 두 번 읽지 않는다)
  mods.shift(); await later(t, w);   // 지우기만 했으면 목록만 고친다
  assert.equal(changed, 2);
  assert.equal(seen.length, 1);
  if (!old) assert.equal(full.n, base + 1);
});
