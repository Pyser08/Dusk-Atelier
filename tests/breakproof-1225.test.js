// 12-25 깨진 까닭을 확정할 근거: 상황을 일부러 만들어 확정이 맞는지, 글·주소·키가 안 섞이는지, 동의한 만큼만 나가는지, 허브가 정해진 것만 받는지
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { SURE, CHG, urlKey, usageKeys, changeKind, promptDiff, sureOf, logTrail } from "../src/engine/breakproof.js";
import { createHub as createClient } from "../src/data/hub.js";
import { runCase, CASES } from "../tools/sim/break-cause.mjs";
const { createHub } = createRequire(import.meta.url)("../server/dusk-hub/hub.cjs");

const para = (tag, t, n = 12) => Array.from({ length: n }, (_, k) => `${tag} ${t}번 글의 ${k + 1}번째 문장이다. 그녀는 ${t * 7 + k}번 길을 따라 ${k * 3 + t}걸음을 걸었다.`).join("\n");
const base = { turns: 9, at: 8 }, I = (o = {}) => ({ promptName: "비밀 프리셋", promptToggles: [{ key: "비밀토글", value: "1" }], promptText: [{ role: "system", content: "비밀 지침" }], ...o });
const run = async (sc) => { const L = console.log; console.log = () => {}; try { return (await runCase(sc)).proofs[0]; } finally { console.log = L; delete globalThis.__duskCacheBreaks; } };
const url = (loc) => `https://aiplatform.googleapis.com/v1/projects/my-secret-project/locations/${loc}/models/gemini-4-pro:streamGenerateContent?key=AIzaSECRETSECRETSECRET`;

test("보낸 글이 그대로인데 깨지면 주소·모델 버전·제공자를 견줘 가른다", async () => {
  const same = await run({ ...base, max: 200000 }), loc = await run({ ...base, log: (l, t) => { l[0].url = url(t >= 8 ? "us-west1" : "global"); } }), ver = await run({ ...base, log: (l, t) => { if (t >= 8) l[0].response = l[0].response.replace('"modelVersion":"gemini-4-pro"', '"modelVersion":"gemini-4-pro-002"'); } });
  assert.deepEqual([same, loc, ver].map((x) => x.proof.sure), ["same", "path", "mver"]); assert.ok(same.proof.whole && same.proof.path === "same" && same.proof.max === 200000);
  assert.ok(!/secret|us-west1|AIza|googleapis/i.test(JSON.stringify(loc.proof)), "주소와 키는 담지 않는다");
});
test("다시 보낸 턴도 읽고, 다시 보낸 횟수와 사이에 낀 요청을 센다", async () => {
  const x = await run({ ...base, log: (l, t) => { if (t !== 8) return; l.push({ ...l[0], timestamp: l[0].timestamp - 10, status: 503, response: "" }); l.unshift({ url: "https://aiplatform.googleapis.com/v1/models/gemini-4-pro:generateContent", timestamp: l[0].timestamp - 500, body: '{"contents":[]}', response: "{}" }); } });
  assert.deepEqual([x.proof.tries, x.proof.mid, x.proof.midSame, x.proof.status], [2, 1, 1, 200]);
  assert.deepEqual(logTrail([{ body: "a", url: "x" }], { from: 1, at: 5, body: "a" }), { tries: 1 }, "시각이 없는 기록이면 사이 수는 모름");
});
test("리스가 적어 둔 프롬프트 정보로 프리셋·토글·프리셋 글을 가르고, 이름과 글은 담지 않는다", async () => {
  const pre = (t) => para(t >= 8 ? "다른" : "프리셋", 1, 60), L = [];
  L.push(await run({ ...base, fitOff: true, preset: pre, info: (t) => I(t >= 8 ? { promptName: "비밀 둘째" } : {}) }), await run({ ...base, fitOff: true, preset: pre, info: (t) => I({ promptToggles: [{ key: "비밀토글", value: t >= 8 ? "0" : "1" }] }) }), await run({ ...base, fitOff: true, preset: pre, info: (t) => I({ promptText: [{ content: `비밀 ${t >= 8}` }] }) }), await run({ ...base, fitOff: true, preset: pre }));
  assert.deepEqual(L.map((x) => x.proof.sure), ["preset", "toggle", "ptext", "none"]); assert.equal(L[1].proof.togN, 1); assert.ok(!/비밀/.test(JSON.stringify(L.map((x) => x.proof)))); assert.ok(!/[가-힣]/.test(JSON.stringify(L.map((x) => x.proof))), "글자 없이 이름과 숫자만");
});
test("원인이 이미 확실하면 그대로, 프리셋 정규식은 끝에서 몇 번째 말인지까지", async () => {
  assert.equal((await run(CASES["봇 로어북 켜짐"])).proof.sure, "cause"); const x = (await run(CASES["프리셋 정규식"])).proof; assert.equal(x.sure, "none", "다른 플러그인이 있을 수 있으면 확정하지 않는다"); assert.deepEqual([x.look.n, x.look.how, x.chg], [1, "cut", "shrink"]); assert.ok(x.look.near >= 3);
  assert.equal(sureOf({ ...x, alone: true }, "rxpreset"), "look"); assert.equal(sureOf({ alone: true, look: { val: true } }, "rxpreset"), "none", "바뀌는 값이 든 말은 정규식 탓이라 못 한다"); assert.equal(sureOf({ alone: true }, "preset"), "left"); assert.equal(sureOf({ whole: true, seen: "wire", path: "same", cfg: "same" }, "ttl", 2e5), "rest");
});
test("프로바이더 플러그인으로 보낸 턴도 Dusk가 낸 글끼리 견줘 남긴다. 새 동의가 없으면 나오지 않는다", async () => {
  const L = console.log; console.log = () => {}; let a, b, old; try { a = await runCase({ ...base, hook: true }); old = globalThis.__duskCacheBreaks(); b = await runCase({ ...base, hook: true, fitOff: true, preset: (t) => para(t >= 8 ? "다른" : "프리셋", 1, 60) }); } finally { console.log = L; delete globalThis.__duskCacheBreaks; delete globalThis.__duskProviderUsage; }
  assert.deepEqual([a, b].map((x) => [x.proofs.length, x.proofs[0].proof.seen, x.proofs[0].proof.sure]), [[1, "dusk", "below"], [1, "dusk", "none"]]); assert.match(b.proofs[0].proof.cause, /^preset\./); assert.ok(!("cause" in a.proofs[0].proof)); assert.equal(old.length, 0, "예전 본체가 청하면 이 기록은 안 나간다");
});
test("작은 함수들", () => {
  assert.equal(urlKey(url("global")), "https://aiplatform.googleapis.com/v1/projects/my-secret-project/locations/global/models/*"); assert.deepEqual(usageKeys('data: {"usage":{"a_b":1}}\ndata: {"usage":{"prompt_tokens":3,"details":{"cached_tokens":2}}}'), ["prompt_tokens", "details", "cached_tokens"]); assert.deepEqual(usageKeys("글"), []);
  const K = [["10:30 맑음", "10:31 맑음"], ["체력 10", "체력 9"], ["가 나", "가  나"], ["가나", "가나다"], ["가나다", "가"], ["그녀는 웃었다", "그녀는 울었다"], ["완전히 다른 글", "xyz"], ["", "새 줄"], ["옛 줄", ""], ["", ""]].map(([a, b]) => changeKind(a, b)); assert.deepEqual(K, ["time", "num", "space", "grow", "shrink", "word", "swap", "add", "del", "none"]);
  assert.equal(promptDiff({ message: [{ role: "char", promptInfo: I() }, { role: "user" }] }).wait, true, "답변이 아직 안 적혔으면 기다린다"); assert.equal(promptDiff({ message: [{ role: "char" }, { role: "user" }] }).wait, false, "프롬프트 정보를 안 적는 사람은 기다리지 않는다"); assert.equal(promptDiff(null).preset, "unk");
});

function client(have = {}) {
  const mem = new Map([["dusk.hub.url", "https://hub.test"], ["dusk.hub.cacheStats", "on"], ...Object.entries(have).map(([k, v]) => ["dusk.hub." + k, v])]), sent = [];
  const api = { pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) }, nativeFetch: async (u, o) => { sent.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ ok: true }) }; } };
  return { mem, sent, hub: createClient(api, { version: "2.7.3" }) };
}
const wait = () => new Promise((r) => setTimeout(r, 25)), row = (at, o = {}) => ({ at, mv: "1.7.8+0.3.5", route: "other", shape: {}, names: {}, text: { was: "옛 글", now: "새 글", same: "" }, proof: { sure: "same" }, ...o });
const feed = (t, list) => { const f = (after, opt) => list.filter((b) => b.at > after && (opt?.proof || !b.hook)).map(({ proof, hook, ...b }) => (opt?.proof ? { ...b, proof } : b)); f.proof = 1; globalThis.__duskCacheBreaks = f; t.after(() => delete globalThis.__duskCacheBreaks); };
test("처음 묻는 사람: 한 번에 다 묻고, 글은 따로. 글 답을 듣고 나서 보낸다", async (t) => {
  feed(t, [row(10), row(11, { hook: 1 })]); const a = client(); assert.equal(await a.hub.breakAsk(), "all"); assert.equal(await a.hub.sendBreaks(), 0);
  { const p = await a.hub.previewBreaks({ text: false, proof: true }); assert.ok(p[0].proof && !p[0].text); }
  await a.hub.answerBreaks(true); await wait(); assert.equal(a.sent.length, 0, "글을 묻기 전에는 아직 안 보냄"); assert.equal(await a.hub.breakAsk(), "text"); await a.hub.answerText(true); await wait();
  assert.equal(await a.hub.breakAsk(), ""); assert.equal(a.sent[0].items.length, 2); assert.ok(a.sent[0].items.every((x) => x.proof && x.text)); assert.equal(await a.hub.breakMode(), "on");
  const b = client(); await b.hub.answerBreaks(true); await b.hub.answerText(false); await wait(); assert.ok(b.sent[0].items.every((x) => x.proof && !x.text)); assert.equal(await b.hub.breakAsk(), "");
  const c = client(); await c.hub.answerBreaks(true); assert.equal(await c.hub.sendBreaks(), 2, "글 물음에 답하지 않아도 다음에 깨지면 글 없이 보낸다"); assert.ok(c.sent[0].items.every((x) => !x.text));
  const d = client(); await d.hub.answerBreaks(false); await wait(); assert.equal(await d.hub.breakAsk(), ""); assert.equal(d.sent.length, 0);
});
test("예전에 답한 사람: 새 항목만 묻고 그전에는 안 보낸다. 거절한 사람에게는 다시 묻지 않는다", async (t) => {
  feed(t, [row(10), row(11, { hook: 1 })]);
  for (const v of ["all", "notext"]) {
    const a = client({ cacheBreak: v, cacheBreakId: "break-id-0001", cacheBreakLast: "1" }); assert.equal(await a.hub.breakAsk(), "proof"); assert.equal(await a.hub.breakMode(), "basic"); await a.hub.sendBreaks(); assert.equal(a.sent[0].items.length, 1); assert.ok(!("proof" in a.sent[0].items[0])); assert.equal("text" in a.sent[0].items[0], v === "all");
    await a.hub.setProof(true); assert.equal(await a.hub.breakAsk(), ""); assert.equal(await a.hub.breakAnswer(), v, "글 답은 그대로"); assert.equal(await a.hub.breakMode(), "on");
    await a.hub.setBreakMode("basic"); assert.deepEqual(a.sent.at(-1), { s: 1, id: "break-id-0001", forget: "proof" }); await a.hub.setBreakMode("off"); assert.deepEqual(a.sent.at(-1), { s: 1, id: "break-id-0001", forget: "all" }); assert.equal(await a.hub.breakAsk(), "");
  }
  const off = client({ cacheBreak: "off" }); assert.equal(await off.hub.breakAsk(), ""); await off.hub.setBreakMode("on"); assert.equal(await off.hub.breakAnswer(), "notext"); assert.equal(await off.hub.breakAsk(), "", "설정에서 켠 사람은 글도 설정에서 고른다");
  const f = () => []; globalThis.__duskCacheBreaks = f; assert.equal(await client().hub.breakAsk(), "", "예전 애드온이면 묻지 않는다");
});
test("허브: 정해진 이름과 숫자만 받고, 새 항목만 지울 수 있다", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dusk-proof-")), hub = createHub({ dataDir: dir, adminToken: "x".repeat(30), publicUrl: "", githubToken: "", repo: "a/b" }); t.after(() => { hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); });
  const send = (id, items) => hub.onCacheBreaks({ s: 1, id, items }), it = (at, proof, o = {}) => ({ at, mv: "1.7.8+0.3.5", route: "other", diag: {}, shape: {}, names: {}, proof, ...o });
  send("user-0001", [it(1, { seen: "wire", path: "same", prov: "https://a.b/?key=1", sure: "same", chg: "time", tries: 2, mid: -1, max: "글", whole: true, look: { n: 1, near: 3, far: 9, how: "cut", 글: "비밀" }, own: { at: 1, same: 2, rest: 3, head: "비밀" }, use: ["prompt_tokens", "<b>", "비밀"], cause: "preset.edit.once.front.none.none", 글: "비밀", evil: "x" }), it(2, { seen: "dusk", sure: "__proto__", chg: "constructor", cause: "x" }), it(3, "글"), it(4, null)]);
  const L = hub.breakList().sort((a, b) => a.at - b.at); assert.deepEqual(L[0].proof, { seen: "wire", path: "same", tries: 2, whole: true, chg: "time", sure: "same", look: { n: 1, near: 3, far: 9, how: "cut" }, own: { at: 1, same: 2, rest: 3 }, cause: "preset.edit.once.front.none.none", use: ["prompt_tokens"] }); assert.equal(L[0].sure, SURE.same); assert.equal(L[0].chg, CHG.time); assert.match(L[0].cause, /프리셋/);
  assert.deepEqual(L[1].proof, { seen: "dusk", sure: "none" }); assert.ok(!L[2].proof && !L[3].proof); send("user-0002", [it(1, { sure: "same" })]);
  assert.equal(hub.onCacheBreaks({ s: 1, id: "user-0001", forget: "proof" }).n, 2); assert.equal(hub.breakList().length, 4, "프로바이더 경로 기록은 통째로"); assert.equal(hub.breakList().filter((x) => x.proof).length, 1);
  const src = fs.readFileSync(new URL("../server/dusk-hub/hub.cjs", import.meta.url), "utf8"); for (const [k, v] of [...Object.entries(SURE), ...Object.entries(CHG)]) assert.ok(src.includes(`${k}: "${v}"`), `허브 이름표 ${k}`);
});
