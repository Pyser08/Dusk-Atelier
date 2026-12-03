// 2.4.0 인물별 호감도: 인물 항목은 기본으로 $aff_이름을 갖고, 내 말의 감정 낱말로 ±5. 장기기억 위키 값이 있으면 그게 우선
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { collectManaged, evaluate, applySets, applyAffinity, personAff, setTargets, affVarName } from "../src/engine/lorerules.js";
import { WARM_WORDS, COLD_WORDS } from "../src/engine/affwords.js";
import { readPotAffinityFor } from "../src/engine/affhud.js";
import { createAffHud } from "../src/data/affhud.js";

const person = (name, extra = {}) => ({ mode: "normal", key: name, comment: name, content: name, extentions: { da_rid: `r_${name}`, da_kind: "person", da_rule: { on: true, mode: "all", cond: [{ t: "keys" }], prob: 100, whole: true }, ...extra } });
const step = (es, text, ss = {}) => { const items = collectManaged(es), msgs = [{ role: "user", data: text }], vars = { ...ss }; const r = evaluate({ items, messages: msgs, turn: 1, vars }); return applyAffinity(items, msgs, vars, applySets(r.fired, vars, { turn: 1 })); };

test("감정 낱말 목록이 장기기억(affinityderive)의 WARM·COLD와 같다", () => {
  const src = fs.readFileSync(new URL("../src/engine/affinityderive.js", import.meta.url), "utf8");
  assert.deepEqual(WARM_WORDS, src.match(/^const WARM = \/(.*)\/i;/m)[1].split("|"));
  assert.deepEqual(COLD_WORDS, src.match(/^const COLD = \/(.*)\/i;/m)[1].split("|"));
});
test("personAff: 인물 종류면 기본으로, da_aff.var가 있으면 그 이름, off면 끔", () => {
  assert.deepEqual(personAff(person("히나")), { var: "aff_히나", min: -100, max: 300, start: 0, step: 5 });
  assert.equal(personAff(person("히나", { da_aff: { var: "aff" } })).var, "aff");
  assert.equal(personAff(person("히나", { da_aff: { off: true } })), null);
  assert.equal(personAff({ comment: "학교", extentions: { da_kind: "setting" } }), null);
  assert.equal(affVarName("[장소] 샬레 본관"), "aff_샬레_본관");
  assert.deepEqual(setTargets(collectManaged([person("히나")])), ["aff_히나", "aff_히나_d"]);
});
test("처음엔 시작값, 이름+따뜻한 말 +5, 차가운 말 -5, 둘 다·이름 없음은 그대로, 범위 안", () => {
  const es = [person("히나"), person("아코")];
  assert.deepEqual(step(es, "안녕"), { aff_히나: "0", aff_아코: "0" });
  assert.deepEqual(step(es, "히나 고마워", { $aff_히나: "10", $aff_아코: "3" }), { aff_히나: "15", aff_히나_d: "5" });
  assert.deepEqual(step(es, "히나 짜증나", { $aff_히나: "10", $aff_아코: "3" }), { aff_히나: "5", aff_히나_d: "-5" });
  assert.deepEqual(step(es, "히나 고마운데 짜증나", { $aff_히나: "10", $aff_아코: "3" }), { aff_히나_d: "0" });
  assert.deepEqual(step(es, "히나 좋아", { $aff_히나: "298", $aff_아코: "3" }), { aff_히나: "300", aff_히나_d: "5" });
  assert.deepEqual(step(es, "히마리 좋아", { $aff_히나: "1", $aff_아코: "3" }), {}, "이름 경계: 히마리는 히나가 아님");
});
test("규칙(set)이 같은 턴에 바꾼 값 위에 더하고, 위키가 맞추는 인물(_w=1)은 건드리지 않는다", () => {
  const es = [person("히나")]; es[0].extentions.da_rule.set = [{ name: "aff_히나", op: "+", val: "20" }];
  assert.deepEqual(step(es, "히나 고마워", { $aff_히나: "10" }), { aff_히나: "35", aff_히나_d: "5" });
  assert.deepEqual(step([person("히나")], "히나 고마워", { $aff_히나: "50", $aff_히나_w: "1" }), {});
});
test("readPotAffinityFor: 이름·별명이 정확히 맞는 문서만, 최근 값", () => {
  const wiki = { documents: [{ title: "히나", aliases: ["위원장"], metrics: [{ slotId: "affinity.score", value: 120, lastDelta: 4, updatedAt: "2" }, { slotId: "affinity.score", value: 80, updatedAt: "1" }] }, { title: "아코", metrics: [{ slotId: "affinity.score", value: 7 }] }] };
  assert.deepEqual(readPotAffinityFor(wiki, ["위원장"]), { value: 120, delta: 4, at: "2" });
  assert.equal(readPotAffinityFor(wiki, ["이오리"]), null);
});
test("플러그인: 장기기억이 켜져 있으면 인물 위키 호감도를 $aff_이름으로 옮기고 _w=1", async () => {
  const ch = { chaId: "c1", name: "봇", globalLore: [person("히나"), person("아코")] }, chat = { scriptstate: { $aff_히나: "100" }, localLore: [] };
  const api = { getCharacterFromIndex: async () => ch, getChatFromIndex: async () => chat, setChatToIndex: async (ci, ti, c) => { Object.assign(chat, c); } };
  const store = { getIndex: async () => ({ settings: { flow: { on: true } } }), getWiki: async () => ({ documents: [{ title: "히나", metrics: [{ slotId: "affinity.score", value: 130 }] }] }) };
  const hud = createAffHud(api, { store, log: () => {} });
  assert.equal(await hud.syncPeople(0, 0), "pot");
  assert.equal(chat.scriptstate.$aff_히나, "130"); assert.equal(chat.scriptstate.$aff_히나_d, "30"); assert.equal(chat.scriptstate.$aff_히나_w, "1"); assert.equal(chat.scriptstate.$aff_아코, undefined);
  assert.equal(await hud.syncPeople(0, 0), "same");
  store.getIndex = async () => ({ settings: {} }); assert.equal(await hud.syncPeople(0, 0), "off");
});
