import { test } from "node:test";
import assert from "node:assert/strict";
import { createCellarBackups } from "../src/data/cellarbackup.js";
import { isRunning, jobText } from "../src/engine/celljob.js";

const res = (status, body) => ({ status, json: async () => body });
test("목록·시작·복원 요청: POST JSON, 복원 뒤 health가 돌아올 때까지 기다린다", async () => {
  const calls = []; let down = 0;
  const api = { nativeFetch: async (u, o) => {
    calls.push([o.method, new URL(u).pathname, o.body]);
    if (u.endsWith("/cellar/health")) return down-- > 0 ? res(502, {}) : res(200, { name: "dusk-cellar", version: "0.1.0" });
    if (o.method === "GET") return res(200, { ok: true, items: [{ id: "20261103-010000", files: 3 }], job: null });
    const b = JSON.parse(o.body);
    return res(200, b.action === "restore" ? { ok: true, restarting: true } : { ok: true, job: { done: 0 } });
  } };
  const bk = createCellarBackups(api, { url: "http://c", via: "native" }, { sleep: async () => {} });
  assert.equal((await bk.list()).items.length, 1);
  await bk.create("수동");
  assert.deepEqual(JSON.parse(calls[1][2]), { action: "create", label: "수동" });
  down = 2; const waits = [];
  assert.equal(await bk.restore("20261103-010000", { onWait: (i) => waits.push(i) }), true);
  assert.deepEqual(waits, [0, 1, 2]);
  assert.deepEqual(JSON.parse(calls[2][2]), { action: "restore", id: "20261103-010000", wait: true }, "예약 복원으로 요청(옛 Cellar는 무시하고 바로 복원)");
});

test("서버가 거절하면 그 이유로 실패", async () => {
  const api = { nativeFetch: async () => res(409, { ok: false, error: "백업이 끝난 뒤에 복원해 주세요" }) };
  const bk = createCellarBackups(api, { url: "http://c" }, { sleep: async () => {} });
  await assert.rejects(bk.restore("x"), /백업이 끝난 뒤/);
});

test("서버가 복원 실패를 알리면 성공으로 보지 않고 이유와 함께 실패", async () => {
  const api = { nativeFetch: async (u, o) => {
    if (u.endsWith("/cellar/health")) return res(200, { name: "dusk-cellar", version: "0.1.0" });
    if (o.method === "GET") return res(200, { ok: true, items: [], job: null, restore: { id: "a", phase: "failed", error: "디스크가 부족해요" } });
    return res(200, { ok: true, restarting: true });
  } };
  const bk = createCellarBackups(api, { url: "http://c" }, { sleep: async () => {} });
  await assert.rejects(bk.restore("a"), /디스크가 부족/);
});

test("복원이 진행 중(running)이면 끝날 때까지 기다린다", async () => {
  let n = 0;
  const api = { nativeFetch: async (u, o) => {
    if (u.endsWith("/cellar/health")) return res(200, { name: "dusk-cellar", version: "0.1.0" });
    if (o.method === "GET") return res(200, { ok: true, items: [], job: null, restore: { id: "a", phase: ++n < 3 ? "running" : "done" } });
    return res(200, { ok: true, restarting: true });
  } };
  const bk = createCellarBackups(api, { url: "http://c" }, { sleep: async () => {} });
  assert.equal(await bk.restore("a"), true);
  assert.ok(n >= 3);
});

test("새 Cellar: 리스가 켜져 있으면 예약되고 바로 \"waiting\" · 예약 취소", async () => {
  const bodies = [];
  const api = { nativeFetch: async (u, o) => { bodies.push(JSON.parse(o.body ?? "{}")); const b = bodies.at(-1); return res(200, b.action === "restore" ? { ok: true, waiting: true } : { ok: true, cancelled: true }); } };
  const bk = createCellarBackups(api, { url: "http://c", via: "native" }, { sleep: async () => { throw new Error("기다리면 안 됨"); } });
  assert.equal(await bk.restore("a"), "waiting");
  assert.equal((await bk.cancel()).cancelled, true);
  assert.deepEqual(bodies.at(-1), { action: "cancel" });
});

// 신고 #384: DB를 담는 동안 내내 '0 / 0개'로 보였다
test("백업 진행 문구: DB를 담는 중·파일 수·아직 모를 때, 오래 그대로면 업데이트를 권한다", () => {
  const MB = 1048576, j = { done: 0, total: 0, startedAt: 1000, finishedAt: 0 };
  assert.equal(jobText({ ...j, total: 5, db: { name: "risuai.db", done: 300 * MB, total: 1200 * MB } }), "데이터베이스를 담는 중 25% (300MB / 1.2GB)");
  assert.equal(jobText({ ...j, done: 1200, total: 23456, db: null }), "1,200 / 23,456개");
  assert.equal(jobText(j, 61e3), "파일을 살펴보는 중"); assert.match(jobText(j, 1000 + 10 * 6e4), /10분째예요.*업데이트/); assert.doesNotMatch(jobText(j, 61e3), /0 \/ 0/);
  assert.equal(jobText(null), ""); assert.equal(isRunning(null), false); assert.equal(isRunning(j), true); assert.equal(isRunning({ ...j, finishedAt: 5 }), false);
});
test("달 화면 서버 백업: 끝난 작업은 도는 중으로 보지 않고(다시 백업할 수 있다), 실패한 까닭을 준다", async () => {
  // toolfeed는 .ts를 끌어오므로 esbuild로 묶어 불러온다(loremerge-update.test.js와 같은 방식)
  const { build } = await import("esbuild"), { writeFileSync, mkdtempSync } = await import("node:fs"), { tmpdir } = await import("node:os"), { join } = await import("node:path"), { fileURLToPath, pathToFileURL } = await import("node:url");
  const o = await build({ entryPoints: [fileURLToPath(new URL("../src/ui/moonui/toolfeed.js", import.meta.url))], bundle: true, write: false, format: "esm", platform: "browser", alias: { fflate: fileURLToPath(new URL("../src/vendor/fflate.js", import.meta.url)) }, loader: { ".json": "json" }, logLevel: "silent" }), f = join(mkdtempSync(join(tmpdir(), "dusk-tf-")), "t.mjs"); writeFileSync(f, o.outputFiles[0].text);
  const { createToolFeed } = await import(pathToFileURL(f).href); let job = { done: 3, total: 3, startedAt: 1, finishedAt: 2, error: "" };
  const api = { nativeFetch: async () => res(200, { ok: true, items: [{ id: "20261103-010000", at: 5, bytes: 10 }], job, restore: null }) }, ctx = { api, cellar: { peek: () => ({ url: "http://c", via: "native" }) } };
  const bk = createToolFeed(ctx, {}).celBk(); let r = await bk.list(); assert.deepEqual([r.job, r.say, r.err, r.L.length], [false, "", "", 1]);
  job = { ...job, error: "디스크 공간이 부족해요" }; r = await bk.list(); assert.deepEqual([r.job, r.say, r.err], [false, "", "디스크 공간이 부족해요"]);
  job = { done: 1, total: 9, startedAt: 1, finishedAt: 0, error: "" }; r = await bk.list(); assert.deepEqual([r.job, r.say, r.err], [true, "1 / 9개", ""]);
});
