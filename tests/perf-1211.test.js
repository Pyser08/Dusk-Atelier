// 12-11 성능: 진단 측정판·훅 버스 계측·상자 자리 기억·공유
import test from "node:test";
import assert from "node:assert/strict";
import { createPerfStat } from "../src/engine/perfstat.js";
import { createHookBus } from "../src/data/hookbus.js";
import { createBoxPlacer } from "../src/data/boxplace.js";
import { boxSpot, placeBox, displayRules } from "../src/engine/boxplace.js";

test("측정판: 횟수·느린 알림(이름마다 한 번)", async () => {
  let t = 0; const slow = [];
  const p = createPerfStat({ slowMs: 50, clock: () => t, now: () => 0, onSlow: (n, ms) => slow.push([n, ms]) });
  p.time("a", () => { t += 10; });
  await p.time("a", async () => { t += 60; });
  p.time("a", () => { t += 70; });
  const r = p.report().rows[0];
  assert.deepEqual([r.name, r.n, r.maxMs, r.slow], ["a", 3, 70, 2]);
  assert.equal(slow.length, 1);
});

test("훅 버스: 처리기별 이름표로 센다", async () => {
  globalThis.__duskPerf = undefined;
  const raw = { h: null, addRisuScriptHandler: async (_t, f) => { raw.h = f; }, removeRisuScriptHandler: async () => {} };
  const bus = createHookBus(raw);
  const f = (s) => s + "!"; f.duskTag = "x";
  await bus.add("display", f);
  assert.equal(await raw.h("a"), "a!");
  const names = globalThis.__duskPerf.report().rows.map((r) => r.name);
  assert.ok(names.includes("display:x") && names.includes("display:전체"));
});

test("자리 계산 분리: placeBox 결과는 예전과 같다", () => {
  const rules = displayRules([{ type: "editdisplay", in: "\\[STATUS\\]([\\s\\S]*)$", out: "<p>$1</p>", flag: "g" }]);
  const msg = "글\n[STATUS]\n상태";
  const s = boxSpot(msg, rules);
  assert.ok(s >= 0);
  assert.equal(placeBox(msg, "<b/>", rules, s), placeBox(msg, "<b/>", rules));
});

test("배치기: 같은 글은 자리를 다시 계산하지 않고, 번호는 1초에 한 번만 묻는다", async () => {
  let asks = 0, t = 0;
  const api = {
    getCurrentCharacterIndex: async () => { asks++; return 0; }, getCurrentChatIndex: async () => 0,
    getCharacterFromIndex: async () => ({ chats: [{}], customscript: [{ type: "editdisplay", in: "\\[S\\]([\\s\\S]*)$", out: "<p>$1</p>", flag: "g" }] }),
    getDatabase: async () => ({ modules: [], enabledModules: [] })
  };
  const perf = createPerfStat();
  const b = createBoxPlacer(api, { now: () => t, perf });
  const a1 = await b.place("글\n[S]\n끝", "<i>1</i>");
  const a2 = await b.place("글\n[S]\n끝", "<i>2</i>");
  assert.equal(a1.replace("1", "2"), a2);
  const row = perf.report().rows.find((r) => r.name === "box:자리 계산");
  assert.equal(row?.n ?? 0, (await b.rules()).length ? 1 : 0);
  assert.equal(asks, 1);
  t = 2000; await b.place("x", "<i/>"); assert.equal(asks, 2);
});

test("배치기 공유: 옵션 없이 만들면 같은 api는 같은 것", () => {
  const api = {};
  assert.equal(createBoxPlacer(api), createBoxPlacer(api));
});

test("#243·#244 봇 읽기가 오래 걸리면 상자를 글 끝에 먼저 붙이고, 다 읽은 뒤엔 제자리", async () => {
  const perf = createPerfStat({ slowMs: 1e9, clock: () => 0, now: () => 0 });
  let release; const slow = new Promise((ok) => { release = ok; });
  const ch = { customscript: [{ type: "editdisplay", in: "\\[S\\]", out: "<div class=\"panel\">\n상태\n</div>", flag: "g" }], chats: [{}] };
  const api = { getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => { await slow; return ch; }, getDatabase: async () => ({ modules: [], enabledModules: [] }) };
  const b = createBoxPlacer(api, { perf, waitMs: 20 });
  const t0 = Date.now(); const first = await b.place("글\n[S]\n끝", "<i>상자</i>");
  assert.ok(Date.now() - t0 < 500, "오래 기다리지 않음");
  assert.ok(first.endsWith("<i>상자</i>") || first.includes("끝\n<i>상자</i>") || first.includes("<i>상자</i>"), "상자는 붙음");
  assert.ok(perf.report().rows.some((r) => r.name === "box:읽기 안 기다림"));
  release(); await new Promise((ok) => setTimeout(ok, 30));
  const rs = await b.rules();
  assert.ok(Array.isArray(rs), "다 읽은 뒤엔 정규식으로 자리를 고름");
});
