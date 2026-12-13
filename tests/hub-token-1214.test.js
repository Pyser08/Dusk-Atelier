// 12-14 허브 0.8.9: 읽기 토큰으로 신고의 상태·답장만 바꾸고, 나머지 바꾸기·지우기는 그대로 막힌다
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
const { createHub } = createRequire(import.meta.url)("../server/dusk-hub/hub.cjs");
test("허브 토큰: 상태·답장만 바꿀 수 있다", async () => {
  const rt = "r".repeat(30), dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubt-"));
  const hub = createHub({ adminToken: "x".repeat(30), readToken: rt, dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: "", publicUrl: "", trustProxy: false, pollMinutes: 0 });
  hub.onReport({ id: "install-0001", v: "2.4.38", text: "신고", addons: [], env: {}, logs: [] });
  const srv = http.createServer((q, s) => hub.handle(q, s)); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const base = `http://127.0.0.1:${srv.address().port}/api/admin/`;
  const call = (method, p, body, tok = rt, h = { "X-Hub": "1" }) => fetch(base + p, { method, headers: { Authorization: `Bearer ${tok}`, ...h }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const r = hub.store.data.reports[0], no = r.no;
  try {
    const ok = await call("PATCH", `reports/${no}`, { status: "done", reply: "고쳤어요", memo: "몰래", issue: 3 }); assert.equal(ok.status, 200);
    assert.equal(r.status, "done"); assert.equal(r.reply, "고쳤어요"); assert.ok(r.memo !== "몰래"); assert.ok(r.issue !== 3);
    assert.ok(!("key" in (await ok.json())), "확인 키는 안 나감");
    assert.equal((await call("PATCH", `reports/${no}`, { status: "new" }, "w".repeat(30))).status, 401);
    assert.equal((await call("PATCH", `reports/${no}`, { status: "new" }, rt, {})).status, 403);
    for (const [m, p] of [["DELETE", `reports/${no}`], ["DELETE", "breaks/1"], ["DELETE", "sessions/a"], ["POST", "update"], ["POST", "sync"], ["POST", "dedupe"], ["POST", "discord-test"], ["PATCH", "issues/1"], ["PATCH", `reports/${no}/x`]]) assert.equal((await call(m, p)).status, 401, `${m} ${p}`);
    assert.equal(hub.store.data.reports.length, 1); assert.equal(r.status, "done");
  } finally { srv.close(); hub.store.flush?.(); }
});
