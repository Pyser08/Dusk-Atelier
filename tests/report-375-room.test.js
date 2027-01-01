// 신고 #375: '옛 대화 자르는 한도'(대화만 센 토큰)와 리스 최대 컨텍스트(전체 토큰)를 어떻게 맞출지 알 수 없었다 → 마지막으로 보낸 요청으로 셈해 한 줄로 말한다
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { roomSay } from "../src/engine/historytrim.js";
const X = { set: 120000, lim: 27000, rMax: 150000, resp: 30000, fixed: 80000, mem: 10000 };

test("제보자의 경우: 실제로 자르는 양과, 정한 한도를 다 쓰려면 리스를 얼마로 올려야 하는지", () => {
  const s = roomSay(X); assert.equal(s.ok, 0); assert.match(s.t, /약 27,000토큰에서 잘라요/); assert.match(s.t, /최대 컨텍스트가 150,000이라/); assert.match(s.t, /255,000쯤으로 올려/);
  // 알려 준 값으로 올리면 정말 정한 한도까지 쓴다
  assert.equal(roomSay({ ...X, rMax: 255000, lim: 120000 }).ok, 1); assert.equal(roomSay({ ...X, rMax: 250000, lim: 117000 }).ok, 0);
});
test("한도를 낮춰 맞추면 바로 괜찮다고 말하고, 다시 올리면 모자란다고 말한다(마지막 요청은 그대로)", () => { assert.equal(roomSay(X, 20000).ok, 1); assert.match(roomSay(X, 20000).t, /이 한도까지 다 쓸 수 있어요/); assert.equal(roomSay(X, 30000).ok, 0); });
test("프롬프트가 거의 다 차지하면 대화 자리가 없다고, 리스가 먼저 줄이면 그 양을 말한다", () => {
  const s = roomSay({ ...X, rMax: 121000 }); assert.equal(s.ok, 0); assert.match(s.t, /거의 찼어요/);
  const l = roomSay({ ...X, rMax: 400000, lim: 15000 }); assert.equal(l.ok, 0); assert.match(l.t, /리스가 대화를 먼저 줄여 보내서.*15,000토큰/);
});
test("넉넉하거나 모르면 겁주지 않는다", () => { assert.equal(roomSay({ ...X, rMax: 2e6 }).ok, 1); for (const x of [null, undefined, {}, { ...X, rMax: null }, { ...X, rMax: 0 }, { ...X, set: 0 }]) assert.equal(roomSay(x), null); });
test("보낸 요청의 값으로 실제로 나오고, 옆 기능(컨텍스트 안내)도 그대로 살아 있다", () => {
  const s = readFileSync(new URL("../src/data/memoryinject.js", import.meta.url), "utf8"), line = s.split("\n").find((l) => l.includes("globalThis.__duskRoomSay =")); assert.ok(line && !line.includes("//")); assert.match(line, /__duskTrimDiag.*__duskRoomSay.*__duskCtxNeed/);
});
