// 12-27 램·CPU 정리: 버린 값을 붙잡지 않기, 플러그인 코드 글은 캐시에 남기지 않기, 빌드 결과는 ASCII로만
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createDbCache } from "../src/data/dbcache.js";
import { toAscii } from "../tools/ascii.mjs";

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("값마다 타이머를 걸지 않는다: 여러 번 비우고 다시 읽어도 타이머는 하나", async () => {
  const real = globalThis.setTimeout; let made = 0;
  globalThis.setTimeout = (f, ms, ...a) => { made++; return real(f, ms, ...a); };
  try {
    const c = createDbCache({ getDatabase: async (k) => Object.fromEntries(k.map((x) => [x, [{ id: 1 }]])) }, { ttl: 5000 });
    for (let i = 0; i < 10; i++) { await c.get(["characters", "modules"]); c.invalidate(); }
    assert.equal(made, 1);
  } finally { globalThis.setTimeout = real; }
});
test("시간이 지나면 읽지 않아도 저절로 놓고, 그 뒤에 담은 값은 제 시간을 채운다", async () => {
  const c = createDbCache({ getDatabase: async (k) => Object.fromEntries(k.map((x) => [x, [1]])) }, { ttl: 120 });
  await c.get(["a"]); await new Promise((r) => setTimeout(r, 90)); await c.get(["b"]);
  await new Promise((r) => setTimeout(r, 110)); assert.equal(c.size(), 1, "먼저 담은 a만 놓는다"); assert.ok(c.has(["b"]) || c.size() === 1);
  await new Promise((r) => setTimeout(r, 200)); assert.equal(c.size(), 0);
});
test("옛 리스가 플러그인을 통째로 줘도 부탁한 칸만 담는다. 통째로 부탁하면 그대로 준다", async () => {
  let n = 0; const c = createDbCache({ getDatabase: async () => { n++; return { plugins: [{ name: "p", enabled: true, script: "x".repeat(1000) }] }; } });
  const r = await c.get(["plugins"], { shared: true, include: { plugins: ["name", "enabled", "displayName"] } });
  assert.deepEqual(r.plugins, [{ name: "p", enabled: true }]);
  await c.get(["plugins"], { shared: true, include: { plugins: ["name", "enabled", "displayName"] } }); assert.equal(n, 1, "같은 칸은 다시 읽지 않는다");
  assert.equal((await c.get(["plugins"])).plugins[0].script.length, 1000, "이름만 담긴 값을 통째로 부탁한 곳에 주지 않는다"); assert.equal(n, 2);
});
test("이름만 보면 되는 곳은 플러그인 코드까지 부탁하지 않는다", () => {
  for (const f of ["src/data/gemtail.js", "src/data/cacheview.js", "src/data/turninfo.js", "src/data/providerhook.js", "src/data/hypaimport.js", "src/ui/app.js", "src/ui/onboarding.js", "src/ui/moonui/startfeed.js", "src/ui/screens/memory/setup.js", "src/ui/screens/editor.js"])
    for (const m of read(f).matchAll(/(?:getDatabase\??\.?|dbRead)\((?:[\w.]+, )?\[[^\]]*"plugins"\](.{0,30})/g)) assert.match(m[1], /^, \{ (include|plugins)/, `${f}: ${m[0]}`);
});
test("toAscii: 문자열·정규식·String.raw의 뜻이 그대로다", () => {
  const src = 'const a = "\\uac00"; out = [a, /[가-힣]+/.exec("x나비y")[0], /\\가나/.test("가나"), /\\\\가/.test("\\\\가"), String.raw`한\\n글${1 + 1}“끝”`, /(?<이름>봇)/.exec("봇").groups.이름, /[😀]/u.test("😀")];'.replace(/"x나비y"|"가나"|"\\\\가"|"봇"|"😀"/g, (s) => s.replace(/[^\x00-\x7f]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))).replace("groups.이름", 'groups["\\uc774\\ub984"]');
  const code = toAscii(src); assert.doesNotMatch(code, /[^\x00-\x7f]/);
  const run = (c) => Function(`let out; ${c}; return out;`)(); assert.deepEqual(run(code), run(src)); assert.deepEqual(run(code).slice(1), ["나비", true, true, "한\\n글2“끝”", "봇", true]);
});
test("toAscii: 바꿀 수 없는 꼬리표 템플릿이 있으면 멈춘다", () => { assert.throws(() => toAscii("html`가`", { name: "x" }), /ASCII로 바꿀 수 없어요/); });
test("배포 파일은 ASCII 글자만 쓴다(한 자라도 섞이면 램을 두 배로 쓴다)", () => {
  for (const f of ["dusk_atelier.js", "addons/core.js"]) assert.doesNotMatch(read(f), /[^\x00-\x7f]/);
  for (const f of fs.readdirSync(new URL("../addons/dist/", import.meta.url)).filter((x) => x.endsWith(".js"))) if (JSON.parse(read("addons/addons.json")).addons.some((a) => `${a.id}.js` === f)) assert.doesNotMatch(read(`addons/dist/${f}`), /[^\x00-\x7f]/, f);
});
