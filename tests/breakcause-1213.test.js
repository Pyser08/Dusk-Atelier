// 12-13 캐시를 깬 원인: 원인을 일부러 넣은 모의 채팅에서 맞는 이름이 나오는지, 밖으로 나가는 값에 글·이름이 없는지, 허브가 정해진 이름만 받는지
import test from "node:test";
import assert from "node:assert/strict";
import { CASES, runCase, ok } from "../tools/sim/break-cause.mjs";
import { causeKey, causeRows, causeOf, cfgChange, inSource, ruleTouches, memState, causeLine } from "../src/engine/breakcause.js";
for (const [name, sc] of Object.entries(CASES)) test(`원인: ${name}`, async () => {
  const { found, rows } = await runCase(sc); assert.ok(found.length > 0, "깨진 턴이 있어야 한다");
  for (const f of found) assert.ok(ok(sc, f), `${f.turn}턴 바랐던 ${sc.want} / 나온 ${f.cause ? `${f.cause.o}.${f.cause.h}.${f.cause.a}.${f.cause.t}` : f.vd}`);
  for (const r of rows) { assert.deepEqual(Object.keys(r).sort(), ["k", "model", "mv", "n", "route"]); assert.match(r.k, /^[a-z0-9]+(\.[a-z0-9]+){5}$/); }
  assert.ok(!/[가-힣]/.test(JSON.stringify(rows)), "로어북·모듈·봇 이름과 글은 안 나간다");
});
test("글이 그대로인 깨짐은 판정 종류로", () => {
  const go = (vd, info) => causeKey({ ...causeOf({ vd, info }) });
  assert.equal(go("explicit"), "explicit.none.once.none.none.none"); assert.equal(go("provider"), "prov.none.once.none.none.none");
  assert.equal(go("model", { hasCacheField: false }), "nofield.none.once.none.none.none"); assert.equal(go("model", { geminiUsage: true }), "server.none.once.none.none.none");
  assert.equal(causeOf({ vd: "text", a: null, b: null, P: null, N: null }), null, "비교할 재료가 없으면 원인을 지어내지 않는다");
  assert.equal(cfgChange('{"generationConfig":{"topP":1}}', '{"generationConfig":{"topP":0.9}}'), "sample"); assert.equal(cfgChange("{}", '{"zzz":1}'), "other");
});
test("정해진 이름이 아니면 버린다 · 연속이면 cont", () => {
  assert.equal(causeKey({ o: "비밀", h: "on" }), ""); assert.deepEqual(causeRows([{ cause: { o: "toString" } }, {}]), []);
  assert.equal(causeRows([{ mv: "1.4.5+0.1.3", model: "gemini-4-pro", route: "vertex", cause: { o: "cut", h: "off", r: "cont", p: "front", a: "late", t: "on", name: "비밀" } }])[0].k, "cut.off.cont.front.late.on");
  assert.deepEqual(memState({ msgs: 40, covered: 10, on: 1 }), { a: "late", t: "on" }); assert.deepEqual(memState({ msgs: 40, covered: 37, on: 0 }), { a: "ok", t: "off" });
  assert.match(causeLine({ o: "cut", h: "off", a: "late", t: "on" }), /지난 대화 분석/); assert.match(causeLine({ o: "cut", h: "off", a: "ok", t: "off" }), /옛 대화 자르기/);
});
test("정규식·원본 맞춤: 잘못된 식이나 조건이 든 식은 조용히 넘어간다", () => {
  assert.equal(ruleTouches({ type: "editprocess", in: "([", out: "" }, "글", { gone: "글" }), false); assert.equal(ruleTouches({ type: "editprocess", in: "{{getvar::a}}", out: "" }, "글", { gone: "글" }), false);
  assert.ok(inSource("체력은 {{getvar::hp}}이고 힘은 {{getvar::str}}이다", "체력은 30이고 힘은 5이다")); assert.ok(!inSource("{{getvar::hp}}", "아무 글이나"), "고정된 글이 없으면 맞았다고 하지 않는다");
});
test("루네 자동 신고와 글 없는 진단에는 로어북 이름이 안 들어간다", async () => {
  const { diffLines } = await import("../src/engine/cacheview.js"), { reportBody } = await import("../src/engine/runecache.js"), { cacheDiagOf } = await import("../src/data/cacheview.js");
  const r = { at: 1, n: 5, gap: 6e4, input: 9000, cached: 0, model: "gemini-4-pro", cause: { o: "loremod", h: "on", r: "once", p: "front", a: "ok", t: "on", name: "비밀로어" } };
  assert.match(diffLines(r, null).join("\n"), /모듈 로어북 ‘비밀로어’/); for (const t of [reportBody(r, null), diffLines(r, null, { withText: false }).join("\n"), JSON.stringify(cacheDiagOf(r, null))]) assert.ok(!t.includes("비밀로어"));
  assert.match(reportBody(r, null), /모듈 로어북/); assert.equal(cacheDiagOf(r, null).cause, "loremod.on.once.front.ok.on");
});
