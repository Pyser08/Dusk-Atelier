// 12-14 사용자 요청: 성욕이 가득 찼을 때 끄기 · 간접 전달 · 이벤트 발생
import test from "node:test";
import assert from "node:assert/strict";
import { lifeSection, ensureHotGoals, lustMode, driveFor, LUST_HINT } from "../src/engine/nsfwlife.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";
const fill = (lust) => (f) => { f.cursor = { at: 10 }; f.wiki = { documents: { a: { id: "a", type: "Character", title: "유나", aliases: [] } }, people: { profiles: {} } }; f.nsfw = { a: { sexual: { eroticInterest: 50 } } };
  f.life = { turn: 10, p: { a: { lust, refr: -1, fat: 0, sex: { n: 1, last: -50, by: {} }, uses: {}, met: {}, lover: {}, temp: {} } } }; f.emo = { x: { from: "유나", to: "{{user}}", tags: { attraction: 6 }, log: [] } };
  f.people = { 유나: { name: "유나", ctx: "always", records: [{ id: "r", at: 0, g: "B", act: "창가에 앉음" }] } }; f.scenes = [{ id: "s", at: 0, sum: "카페", facts: [], who: ["유나"] }]; return f; };
test("설정 값이 없거나 모르는 값이면 간접적으로 전달(기본)", () => { assert.equal(lustMode(undefined), "hint"); assert.equal(lustMode("x"), "hint"); assert.equal(lustMode("off"), "off"); });
test("계획 저장: 이벤트만 새로 잡고, 바꾸면 성욕 때문에 잡은 계획만 지운다", () => {
  const f = fill(95)({}); ensureHotGoals(f); assert.equal(Object.values(f.drive.goals).filter((g) => g.hot).length, 1);
  f.drive.goals.own = { actor: "유나", target: "민호", kind: "romance", move: "편지를 씀" }; assert.deepEqual(Object.keys(driveFor(f.drive, "hint").goals), ["own"]); assert.equal(driveFor(f.drive, "event"), f.drive);
  ensureHotGoals(f, 90, "hint"); assert.deepEqual(Object.keys(f.drive.goals), ["own"]); const g = fill(95)({}); assert.deepEqual(ensureHotGoals(g, 90, "off"), []); assert.ok(!g.drive);
});
test("상태 줄: 간접 전달는 신호만, 끄기는 성욕을 안 알린다. 90 아래는 간접 전달도 예전 그대로", () => {
  const f = fill(95)({}), s = (m) => lifeSection(f, ["유나"], 10, 4, m);
  assert.match(s("event"), /욕구가 행동으로 드러남/); assert.ok(s("hint").includes(LUST_HINT)); assert.doesNotMatch(s("hint"), /행동으로 드러남|참기 힘들/); assert.doesNotMatch(s("off"), /달아오|욕구|오래 못 함/);
  const l = fill(70)({}); assert.equal(lifeSection(l, ["유나"], 10, 4, "hint"), lifeSection(l, ["유나"], 10)); assert.equal(f.life.p.a.lust, 95, "게이지는 그대로");
});
test("실제 요청: 이벤트만 장면 계획이 들어간다", async () => {
  for (const [mode, plan] of [[undefined, false], ["event", true], ["hint", false], ["off", false]]) {
    const m = new Map(), chat = { id: "t", message: [{ role: "user", data: "유나에게 인사한다", chatId: "u" }] }, character = { chaId: "c", name: "유나", chats: [chat] };
    const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } } }, store = createMemoryStore(api);
    await store.updateFolder("c", "t", (f) => { fill(95)(f); ensureHotGoals(f); }); if (mode) await store.updateIndex((i) => { i.settings.inject.lustMax = mode; });
    const { text } = await createMemoryInjector(api, { store }).compose({ character, chat }); assert.equal(/참아 온 성욕/.test(text), plan, String(mode)); assert.equal(text.includes(LUST_HINT), mode === "hint" || !mode, String(mode));
  }
});
