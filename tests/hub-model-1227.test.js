// 허브 캐시 화면의 모델 고르기(12-27): 전체 · Gemini 4 · Gemini 3 · 그 밖
import { test } from "node:test"; import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module";
import { modelKind } from "../src/engine/cachestats.js";
const { createHub } = createRequire(import.meta.url)("../server/dusk-hub/hub.cjs");
const K1 = "loremod.on.cont.front.ok.on", K2 = "cut.off.once.early.late.on";
const open = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubm-")), hub = createHub({ port: 0, host: "127.0.0.1", adminToken: "test-token-1234567890", readToken: "", dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: "", publicUrl: "", trustProxy: false, pollMinutes: 0 });
  t.after(() => { hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); }); return hub; };
const row = (mv, model, t = 10, c = 60000) => ({ mv, model, route: "google", t, i: t * 10000, c, w: { t, i: t * 10000, c, m: 2 }, r: { t: 0, i: 0, c: 0 }, v: {}, d: 0, u: 0 });
const cause = (mv, model, k, n = 1) => ({ mv, model, route: "google", k, n });
const send = (hub, id, rows, causes = []) => assert.equal(hub.onCacheStats({ s: 1, id, to: Date.now(), rows, causes }).ok, true);

test("모델 묶음마다 사람 수와 원인을 따로 센다", (t) => {
  const hub = open(t);
  send(hub, "cache-id-0001", [row("1.7.10+0.3.7", "gemini-4"), row("1.7.10+0.3.7", "gemini-3")], [cause("1.7.10+0.3.7", "gemini-4", K1, 3), cause("1.7.10+0.3.7", "gemini-3", K2, 2)]);
  send(hub, "cache-id-0002", [row("1.7.10+0.3.7", "gemini-4")], [cause("1.7.10+0.3.7", "gemini-4", K1, 1)]); send(hub, "cache-id-0003", [row("1.7.10+0.3.7", "claude"), row("1.7.10+0.3.7", "unknown")]);
  const s = hub.cacheSummary(14), g = s.groups; assert.equal(s.users, 3); assert.deepEqual([g["gemini-4"].users, g["gemini-3"].users, g.etc.users], [2, 1, 1]);
  assert.deepEqual(g["gemini-4"].causeSum.map((x) => [x.o, x.n, x.users]), [["loremod", 4, 2]]); assert.deepEqual(g["gemini-3"].causeSum.map((x) => [x.o, x.n]), [["cut", 2]]); assert.deepEqual(g.etc.causeSum, []);
  assert.equal(s.causeSum.reduce((a, x) => a + x.n, 0), 6, "전체는 그대로"); assert.ok(!/cache-id/.test(JSON.stringify(s)), "아이디는 내보내지 않는다");
});
test("장기기억 1.6.5까지의 ‘gemini’는 Gemini 4(helium)로 합치고, 그 뒤 버전은 그대로 둔다", (t) => {
  const hub = open(t); send(hub, "cache-id-0001", [row("1.6.5+0.2.22", "gemini"), row("1.6.5+0.2.22", "gemini-4"), row("1.7.0+0.3.0", "gemini"), row("?", "gemini")], [cause("1.6.5+0.2.22", "gemini", K1, 2), cause("1.6.5+0.2.22", "gemini-4", K1, 1)]);
  const s = hub.cacheSummary(14), at = (mv) => s.rows.filter((r) => r.mv === mv).map((r) => [r.model, r.w.t, r.users]);
  assert.deepEqual(at("1.6.5+0.2.22"), [["gemini-4", 20, 1]], "한 줄로 합치고 사람을 두 번 세지 않는다"); assert.deepEqual(at("1.7.0+0.3.0"), [["gemini", 10, 1]]); assert.deepEqual(at("?"), [["gemini", 10, 1]]);
  assert.deepEqual(s.causes.map((x) => [x.model, x.n, x.users]), [["gemini-4", 3, 1]]); assert.ok(Object.keys(Object.values(hub.store.data.cache.days)[0]).includes("1.6.5+0.2.22|gemini|google"), "저장된 값은 바꾸지 않는다");
});
test("원인이 많아도 적게 쓰는 모델의 원인이 목록에서 밀려나지 않는다", (t) => {
  const hub = open(t), how = ["on", "off", "edit", "move"], pos = ["front", "early", "mid", "tail"], own = ["lorebot", "lorechat", "loremod", "rxbot", "rxmod", "preset", "card", "hypa", "cut", "chat", "dusk", "plug"]; let n = 0;
  const ks = own.flatMap((o) => how.flatMap((h) => pos.flatMap((p) => ["once", "cont"].map((r) => `${o}.${h}.${r}.${p}.ok.on`))));
  for (let i = 0; i < ks.length; i += 40) send(hub, `cache-big-${1000 + n++}`, [row("1.7.10+0.3.7", "gemini-4")], ks.slice(i, i + 40).map((k) => cause("1.7.10+0.3.7", "gemini-4", k, 3)));
  send(hub, "cache-small-1", [row("1.7.10+0.3.7", "gemini-3")], [cause("1.7.10+0.3.7", "gemini-3", K2, 1)]);
  const s = hub.cacheSummary(14); assert.ok(ks.length > 300); assert.equal(s.causes.filter((x) => x.model === "gemini-4").length, 300); assert.equal(s.causes.filter((x) => x.model === "gemini-3").length, 1);
});
test("깨진 순간의 모델 이름을 기기와 같은 규칙으로 묶는다", (t) => {
  const names = ["gemini-helium", "google/gemini-4-carbon", "@preset/gemini-neon", "[次]gemini-4-neon", "gemini-flash-latest", "gemini-3.8-flash", "google/gemini-3.8-flash@preset/ssg", "gemini-3-flash-preview", "gemini-2.5-pro", "deepseek/deepseek-v4-pro", "claude-opus-5-5", "openai/gpt-6-luna", "z-ai/glm-5.3:free", "orca/orcacyber-glm-5.3-flash", ""];
  const hub = open(t), grp = (k) => (k === "gemini-4" || k === "gemini-3" ? k : "etc");
  names.forEach((model, i) => hub.onCacheBreaks({ s: 1, id: `user-000${100 + i}`, items: [{ at: i + 1, mv: "1.7.10+0.3.7", core: "2.7.6", route: "google", diag: { model, pct: 0 }, shape: {}, names: {} }] }));
  const got = Object.fromEntries(hub.breakList(14).map((x) => [x.diag.model, x.kind])); assert.equal(Object.keys(got).length, names.length);
  for (const m of names) assert.equal(got[m], grp(modelKind(m)), m || "(이름 없음)");
});
