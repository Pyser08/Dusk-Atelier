// 12-11 '더 정확하게' 한 호출: 정리 노트 호출이 관련 인물 찾기(pick)까지
import test from "node:test";
import assert from "node:assert/strict";
import { directionMessages, parseDirection, renderDirection, pickCatalog, pickedSheet, PICK_MAX } from "../src/engine/director.js";

const run = { docs: [{ title: "유우카", aliases: ["하야세"] }], recent: [{ role: "user", text: "안녕" }], currentUser: "노아는 어디 갔어?" };

test("catalog: 정리표 인물·{{user}}는 빼고, 목록이 있을 때만 pick 줄을 묻는다", () => {
  const cat = pickCatalog([{ title: "유우카" }, { title: "노아", summary: "세미나 서기" }, { title: "{{user}}" }, { title: "선생", aliases: ["{{user}}"] }], run);
  assert.deepEqual(cat.map((x) => x.name), ["노아"]);
  assert.match(directionMessages(run, "sheet", { catalog: cat })[0].content, /pick\|Name/);
  assert.doesNotMatch(directionMessages(run, "sheet")[0].content, /pick\|Name/, "목록이 없으면 예전 지침 그대로");
});

test("pick 줄은 최대 개수까지 읽고, 방향 글에는 나오지 않는다", () => {
  const rows = parseDirection(["pick|노아", "pick|코유키", "pick|리오", "pick|히마리", "focus|유우카|장부를 숨긴다"].join("\n"));
  assert.equal(rows.filter((r) => r.tag === "pick").length, PICK_MAX);
  const txt = renderDirection(rows);
  assert.match(txt, /유우카/); assert.doesNotMatch(txt, /노아/);
});

test("고른 인물 정리는 같은 입력이면 같은 글", () => {
  const d = [{ title: "노아", state: "", affinity: 30, summary: "세미나 서기" }];
  assert.equal(pickedSheet(d), pickedSheet(d));
  assert.match(pickedSheet(d), /노아 — 호감도 30: 세미나 서기/);
  assert.equal(pickedSheet([]), "");
});
