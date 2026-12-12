import test from "node:test";
import assert from "node:assert/strict";
import { extraFrom, applyExtra, extraOf } from "../src/engine/memextra.js";
import { reactionOf, arcSection, offscreenPlan, changeOf, stageOf, holdDrop, entryOf } from "../src/engine/arc.js";
import { coreSection, CORE_TITLE, CORE_CHANGED } from "../src/engine/coresection.js";
import { saveBody, restoreBody } from "../src/engine/bodysnap.js";
import { makeGrain, grainSection, grainPicks } from "../src/engine/grain.js";
import { ensureGrain } from "../src/data/grain.js";

const rep = (raw, o = {}) => extraFrom(raw, (n) => n, { world: false, goals: true, arc: true, ...o });
const SET = "setback|칼릭스|{{user}}|음모가 들통남|3|hiding|칼릭스는 이를 갈며 물러났다";
const folder = (axes = {}) => ({ wiki: { documents: { d1: { id: "d1", type: "Character", title: "칼릭스", aliases: ["재상"] } }, people: { profiles: { d1: { summary: "치밀한 야심가", coreTraits: ["냉정"], values: [], axes } } } } });

test("좌절: 유저는 빼고 저장, 꺼져 있으면 줄을 버림", () => {
  const f = folder(); applyExtra(f, rep(SET + "\nsetback|{{user}}|칼릭스|짐|2|hiding|x"), { turn: 10 });
  assert.equal(entryOf(f, "재상").set.length, 1); assert.equal(Object.keys(f.arc.p).length, 1);
  assert.equal(rep(SET, { arc: false }).length, 0);
});
test("대응: 같은 씨앗이면 같은 결과, 꺾임은 본문이 보여 줄 때만, 성격에 따라 갈림", () => {
  assert.equal(reactionOf({}, "a"), reactionOf({}, "a"));
  const many = (s) => { const c = {}; for (let i = 0; i < 400; i++) { const r = reactionOf(s, `s${i}`); c[r] = (c[r] ?? 0) + 1; } return c; };
  const hot = many({ axes: { impulsivity: 90, expressionDirectness: 90, selfAssurance: 85 }, hostility: 8 }), cold = many({ axes: { impulsivity: 10, guardedness: 90, relationshipPersistence: 85, expressionDirectness: 20, selfAssurance: 60 }, hostility: 6 });
  assert.ok(hot.revenge > 250, JSON.stringify(hot)); assert.ok((cold.replan ?? 0) > (cold.revenge ?? 0) * 3, JSON.stringify(cold));
  assert.ok(!many({ fear: 10, lv: 3 }).broken); assert.equal(reactionOf({ shown: "broken" }, "x"), "broken");
  assert.ok(Object.keys(many({})).length >= 4, "평범한 인물은 판마다 다르게");
});
test("진 직후 목표 포기는 보류, 한참 뒤에도 포기면 받아들임", () => {
  const f = folder(); applyExtra(f, rep("goal|칼릭스|왕위 찬탈|60|active"), { turn: 5 });
  applyExtra(f, rep(SET + "\ngoal|칼릭스|왕위 찬탈|10|dropped"), { turn: 10 });
  assert.equal(extraOf(f).goals["칼릭스"].list[0].status, "active");
  applyExtra(f, rep("goal|칼릭스|왕위 찬탈|10|dropped"), { turn: 14 }); assert.equal(extraOf(f).goals["칼릭스"].list[0].status, "active");
  applyExtra(f, rep("goal|칼릭스|왕위 찬탈|10|dropped"), { turn: 20 }); assert.equal(extraOf(f).goals["칼릭스"].list[0].status, "dropped");
  const b = folder(); applyExtra(b, rep(SET.replace("hiding", "broken") + "\ngoal|칼릭스|왕위 찬탈|0|dropped"), { turn: 1 }); assert.equal(holdDrop(b, "칼릭스", {}, 2), false);
  const n = folder(); applyExtra(n, rep("goal|칼릭스|왕위 찬탈|60|active"), { turn: 1 }); applyExtra(n, rep("goal|칼릭스|왕위 찬탈|0|dropped"), { turn: 2 });
  assert.equal(extraOf(n).goals["칼릭스"].list[0].status, "dropped", "좌절이 없으면 예전 그대로");
});
test("꺾임: 한 줄만으로는 안 되고, 함께 기록된 변화나 다음 확인이 있어야", () => {
  const B = SET.replace("hiding", "broken"), re = (f) => entryOf(f, "칼릭스").set.at(-1).react;
  const f = folder(); applyExtra(f, rep(B), { turn: 10 }); assert.notEqual(re(f), "broken"); applyExtra(f, rep(B), { turn: 12 }); assert.equal(re(f), "broken");
  const g = folder(); applyExtra(g, rep(B + "\nturning|칼릭스|몰락|야심가|모든 걸 내려놓음|말버릇|now|인용"), { turn: 10 }); assert.equal(re(g), "broken");
  const h = folder(); applyExtra(h, rep(B), { turn: 10 }); applyExtra(h, rep(B), { turn: 30 }); assert.equal(re(h), "broken", "한참 뒤 다시 확인돼도");
});
test("전환점: 여러 장면에 걸쳐 굳고, now는 바로. 성격 줄에 붙고 제목이 바뀜", () => {
  const T = (m = "slow") => `turning|칼릭스|동생의 죽음|냉정함|자책하며 사람을 지키려 함|계산하는 버릇|${m}|인용문`;
  const f = folder(); assert.ok(coreSection(f, ["칼릭스"]).startsWith(CORE_TITLE));
  applyExtra(f, rep(T()), { turn: 10 }); const t = () => entryOf(f, "칼릭스").turn[0];
  assert.equal(stageOf(t()), "crack"); applyExtra(f, rep(T()), { turn: 11 }); assert.equal(stageOf(t()), "crack", "바로 다음 턴 반복은 세지 않음");
  applyExtra(f, rep(T()), { turn: 16 }); assert.equal(stageOf(t()), "shift"); applyExtra(f, rep(T()), { turn: 22 }); assert.equal(stageOf(t()), "settled");
  const c = coreSection(f, ["재상", "칼릭스"]); assert.ok(c.startsWith(CORE_CHANGED)); assert.match(c, /CHANGED \(동생의 죽음\): 냉정함 → 자책하며/); assert.match(c, /계산하는 버릇/);
  assert.ok(coreSection(f, ["칼릭스"], { arc: false }).startsWith(CORE_TITLE));
  const g = folder(); applyExtra(g, rep(T("now")), { turn: 3 }); assert.match(changeOf(g, "칼릭스"), /^CHANGED/);
});
test("화면 밖 계획: 없을 때만, 단계마다 잠깐, 죽은·꺾인 인물은 제외", () => {
  const f = folder(); applyExtra(f, rep("goal|칼릭스|왕위 찬탈|60|active\n" + SET), { turn: 10 });
  assert.equal(offscreenPlan(f, ["칼릭스"], 30), null); assert.equal(offscreenPlan(f, [], 30, { recent: "재상이 웃었다" }), null); assert.equal(offscreenPlan(f, [], 12), null);
  let shown = 0; for (let t = 10; t < 50; t++) if (arcSection(f, { turn: t }).includes("Offscreen")) shown++;
  assert.equal(shown, 8); assert.equal(offscreenPlan(f, [], 80).step, 4);
  assert.equal(arcSection(f, { turn: 18, off: false }), "");
  f.people = { k: { name: "칼릭스", records: [{ id: "r", act: "처형당함", g: "A", at: 12, attr: { c: "status", k: "생사", v: "사망" } }] } };
  assert.equal(offscreenPlan(f, [], 80), null);
});
test("리롤: 지운 응답의 좌절은 되돌리고, 새 칸이 없는 옛 기록은 건드리지 않음", () => {
  const f = folder(); f.cursor = { h: "h1", at: 10 }; saveBody(f, f.cursor); applyExtra(f, rep(SET), { turn: 10 });
  assert.equal(restoreBody(f, () => false), 1); assert.equal(f.arc, undefined);
  applyExtra(f, rep(SET), { turn: 10 }); f.bodySnaps = [{ src: { hash: "x" }, state: { life: null, nsfw: null, drive: null } }]; restoreBody(f, () => false); assert.ok(f.arc);
});
test("이번 판의 결: 채팅 안에서는 고정, 최근 조합은 피함, 하던 채팅엔 안 넣음", async () => {
  const box = {}, api = { pluginStorage: { getItem: async (k) => box[k] ?? null, setItem: async (k, v) => { box[k] = v; } } }, marks = [];
  for (let i = 0; i < 6; i++) {
    const f = folder(), store = { updateFolder: async (_a, _b, fn) => fn(f) }, o = { chaId: "c", chatId: `t${i}`, name: "칼릭스", level: "normal", userTurns: 1 };
    const g = await ensureGrain(api, store, f, o), again = await ensureGrain(api, store, f, o); assert.equal(g.seed, again.seed);
    const a = grainSection(f, { present: ["칼릭스"], turn: 2 }); assert.equal(a, grainSection(f, { present: ["칼릭스"], turn: 5 })); assert.ok(!grainSection(f, { present: ["칼릭스"], turn: 60 }).includes("early on"));
    const p = grainPicks(g.seed, "칼릭스"); marks.push(`${p.lean[0]}|${p.worry[0]}`);
  }
  assert.equal(new Set(marks).size, 6);
  const old = {}; assert.equal(await ensureGrain(api, { updateFolder: async () => assert.fail() }, old, { chaId: "c", chatId: "z", name: "칼릭스", level: "normal", userTurns: 30 }), null);
  assert.ok(!grainSection({ ...folder(), grain: makeGrain("a", "b").grain }, { present: ["무림 속으로"], turn: 60 }), "봇 이름은 인물이 아니다");
  assert.equal(grainSection({ ...folder(), grain: { ...makeGrain("a", "b").grain, off: true } }, { present: ["칼릭스"] }), "");
});
