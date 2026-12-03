import test from "node:test";
import assert from "node:assert/strict";
import { hiddenNames, loreAndLabels } from "../src/engine/altnames.js";
import { autoPortrait } from "../src/data/charimg.js";

const ch = { name: "아비도스", globalLore: [{ key: "시로코, Shiroko, 스나오카미", content: "..." }, { key: "Hoshino", content: "" }],
  additionalAssets: [["Shiroko_school_default", "a1", "png"], ["Shiroko_default", "a2", "png"], ["Hoshino_default", "a3", "png"], ["Alisa_Mikhailovna_Kujou.default", "a4", "png"]] };

test("로어북 같은 항목의 영어 키 · 한글 읽기가 같은 영어 이름", () => {
  const src = loreAndLabels(ch);
  assert.ok(hiddenNames(["시로코"], src).includes("Shiroko"));
  assert.ok(hiddenNames(["호시노"], src).includes("Hoshino"));
  assert.ok(hiddenNames(["아리사"], src).includes("Alisa_Mikhailovna_Kujou"));
  assert.deepEqual(hiddenNames(["세리카"], src), []);
});
test("한글 위키 이름으로도 초상 자동 선택이 영어 에셋을 찾는다", () => {
  const names = ["시로코"], all = [...names, ...hiddenNames(names, loreAndLabels(ch))];
  assert.equal(autoPortrait(ch, names), null);
  assert.equal(autoPortrait(ch, all).p, "a2");
});
