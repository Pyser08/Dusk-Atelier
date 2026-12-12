import test from "node:test";
import assert from "node:assert/strict";
import { extraFrom, applyExtra } from "../src/engine/memextra.js";
import { routineSection, skipPart, partOf } from "../src/engine/routine.js";
import { chanceSection, chanceAt, chancePick, ANY, CHANCE_GAP } from "../src/engine/chance.js";
import { saveBody, restoreBody } from "../src/engine/bodysnap.js";
const doc = (id, title) => ({ id, type: "Character", title, aliases: [] });
const folder = () => ({ wiki: { documents: { a: doc("a", "미나"), u: doc("u", "{{user}}") } }, people: {} });
const put = (f, raw, o = { routine: true }) => applyExtra(f, extraFrom(raw, (n) => n, o), { turn: 4 });
const R = "routine|미나|morning|훈련장에서 검을 닦음|매일 아침 검을 닦았다";
test("일과: 꺼져 있으면 버리고, 시간대마다 하나, 유저는 뺌", () => {
  const f = folder(); put(f, R, {}); assert.equal(f.routine, undefined);
  put(f, `${R}\nroutine|{{user}}|morning|잠|잤다\nroutine|미나|언젠가|놀기|매일 놀았다\nroutine|미나|night|사과를 삼|오늘은 시장에서 사과를 샀다`); put(f, R.replace("검을 닦음", "달리기")); assert.deepEqual(Object.values(f.routine).map((x) => x.list.map((y) => y.what)), [["훈련장에서 달리기"]]);
});
test("일과: 새로 만날 때만, 시각을 모르면 안 넣음, 죽거나 쓰러진 인물은 뺌", () => {
  const f = folder(); put(f, R); const s = (o) => routineSection(f, { present: ["세계관 봇", "미나", "{{user}}"], clock: "08:00", day: "1", seed: "s", ...o });
  assert.match(s({}), /- 미나, when found: morning, usually 훈련장/); assert.equal(s({}), s({})); assert.equal(s({}).split("\n").length, 2);
  assert.equal(s({ before: "미나가 웃었다" }), ""); assert.notEqual(s({ before: "미나가 웃었다", sceneStart: true }), ""); assert.equal(s({ clock: "" }), "");
  assert.match(s({ before: "미나가 웃었다", userText: "다음 날 저녁, 찾아간다" }), /evening, busy with/); assert.equal(s({ userText: "며칠 뒤" }), "", "건너뛴 뒤 시간대를 모르면 안 넣음");
  for (const v of ["사망", "의식 불명"]) { f.people = { m: { name: "미나", records: [{ id: "x", kind: "A", text: v, at: 1, attr: { c: "status", v } }] } }; assert.equal(s({}), "", v); }
  assert.equal(partOf("23:10"), "night"); assert.equal(partOf("17:30"), "evening"); assert.equal(skipPart("밤하늘을 본다"), null);
});
test("우연한 일: 간격마다 한 턴, 리롤하면 같고, 긴장·성인·큰 사건엔 쉼", () => {
  for (const lv of ["weak", "normal", "strong"]) { const hits = []; for (let n = 1; n < 8 + CHANCE_GAP[lv] * 10; n += 2) { const k = chanceAt("s", n, lv); if (k >= 0) hits.push(k); } assert.deepEqual(hits, [...Array(10).keys()], lv); }
  let n = 9; while (chanceAt("s", n) < 0) n += 2; const o = { seed: "s", count: n, recent: "차를 마신다" }, t = chanceSection(o);
  assert.match(t, /Small event, this reply only/); assert.equal(t, chanceSection(o));
  for (const x of [{ hot: true }, { busy: true }, { recent: "검을 뽑아 싸움이 났다" }, { recent: "사랑해" }, { level: "off" }, { count: n + 2 }]) assert.equal(chanceSection({ ...o, ...x }), "");
  assert.equal(new Set(ANY.map((_, k) => chancePick("s", k))).size, ANY.length, "한 바퀴 안에 같은 일 없음");
  assert.notEqual([0, 1, 2, 3].map((k) => chancePick("a", k)).join(), [0, 1, 2, 3].map((k) => chancePick("b", k)).join());
});
test("일과: 지운 응답에서 적은 것은 되돌림", () => {
  const f = folder(); f.cursor = { h: "h1", at: 4 }; saveBody(f, f.cursor); put(f, R); assert.ok(f.routine); restoreBody(f, () => false); assert.equal(f.routine, undefined);
});
