// 12-09 신고 #123(건의): 위키 인물 순서 고르기
import test from "node:test";
import assert from "node:assert/strict";
import { sortWikiRows, WIKI_SORTS } from "../src/engine/wikisort.js";
const rows = [{ name: "다솜" }, { name: "나" }, { name: "가람" }, { name: "라온" }];
const info = { 다솜: { count: 2, last: 50, created: 3 }, 나: { me: true, count: 1, last: 1, created: 9 }, 가람: { count: 9, last: 10, created: 1, important: false }, 라온: { count: 1, last: 99, created: 2, important: true } };
const go = (m) => sortWikiRows(rows, m, (r) => info[r.name]).map((r) => r.name);
test("나는 늘 맨 앞, 기준마다 순서", () => {
  assert.deepEqual(go("default"), ["나", "다솜", "가람", "라온"]);
  assert.deepEqual(go("important"), ["나", "라온", "가람", "다솜"]);
  assert.deepEqual(go("count"), ["나", "가람", "다솜", "라온"]);
  assert.deepEqual(go("recent"), ["나", "라온", "다솜", "가람"]);
  assert.deepEqual(go("created"), ["나", "가람", "라온", "다솜"]);
  assert.deepEqual(go("name"), ["나", "가람", "다솜", "라온"]);
  assert.equal(WIKI_SORTS[0][0], "default");
});
