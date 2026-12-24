// 12-13 캐싱 애드온: 설치·교체·끄기·오류 복귀·업데이트 전 장기기억·가운데 설치 창(PC·모바일). SHOTS=사진 폴더
import { createRequire } from "node:module"; import { execFileSync } from "node:child_process"; import crypto from "node:crypto"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), shots = process.env.SHOTS || os.tmpdir();
const js = (await build({ entryPoints: ["tests/e2e/cacheaddon.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", loader: { ".json": "json" }, define: { __VERSION__: JSON.stringify(JSON.parse(fs.readFileSync("package.json", "utf8")).version), __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" } })).outputFiles[0].text;
const all = JSON.parse(fs.readFileSync("addons/addons.json", "utf8")), pick = all.addons.filter((a) => ["memory", "cache"].includes(a.id)), manifest = JSON.stringify({ format: 1, addons: pick });
const files = Object.fromEntries(pick.map((a) => [a.url, fs.readFileSync(`addons/dist/${a.id}.js`, "utf8")]));
// 옛 장기기억(1.4.1, 자리 없음)
const oldCode = execFileSync("git", ["show", "v2.4.30:addons/dist/memory.js"], { encoding: "utf8", maxBuffer: 1e8 }), om = pick.find((a) => a.id === "memory"), oldUrl = "https://old.test/memory.js"; files[oldUrl] = oldCode;
const oldMemory = { manifest: JSON.stringify({ format: 1, addons: [{ ...om, version: "1.4.1", url: oldUrl, size: Buffer.byteLength(oldCode), sha256: crypto.createHash("sha256").update(oldCode, "utf8").digest("hex") }, pick.find((a) => a.id === "cache")] }) };
const out = [], ok = (n, c, x = "") => { out.push(!!c); console.log((c ? "✔ " : "✘ ") + n + (c ? "" : "  → " + x)); };
const browser = await chromium.launch(), open = async (opts = {}, viewport = { width: 1280, height: 800 }) => { const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 }), p = await ctx.newPage(); p.setDefaultTimeout(60000); await p.route("**/*", (r) => r.abort()); await p.route("https://app.test/", (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><body style='margin:0;background:#f4f1ea;height:100vh'></body>" })); await p.goto("https://app.test/"); await p.addScriptTag({ content: js }); await p.evaluate((o) => boot(o), { files, manifest, ...opts }); return p; };
{
  const p = await open();
  const r = await p.evaluate(async () => { const o = {}, go = async (n) => { const a = []; for (let i = 0; i < n; i++) a.push(await X.turn()); return a; };
    await X.A.install("memory"); await X.sleep(300); o.v0 = X.mem()?.cacheSlot?.version(); await go(12); o.built = await go(6);
    const t0 = X.mem().injector.gemTail; await X.sleep(1200); await X.A.install("cache"); o.v1 = X.mem().cacheSlot.version(); o.swapped = X.mem().injector.gemTail !== t0; o.tags = [X.tag("output"), X.tag("display")]; o.first = await go(1); o.after = await go(6); for (let i = 0; i < 130 && !globalThis.__duskCacheStats().some((x) => x.mv.includes("+")); i++) await X.sleep(500); o.stat = globalThis.__duskCacheStats().map((x) => x.mv);
    await X.mem().cacheView.setFit(false); await X.A.setOn("cache", false); o.v2 = X.mem().cacheSlot.version(); o.keepFit = X.mem().cacheView.fitOn() === false; o.tags2 = [X.tag("output"), X.tag("display")]; o.ctrl = await go(4); await X.mem().cacheView.setFit(true); await go(3); o.off = await go(4);
    await X.A.setOn("cache", true); o.v3 = X.mem().cacheSlot.version(); await go(2);
    const tail = X.mem().injector.gemTail; tail.apply = tail.track = async () => { throw new Error("일부러"); }; const n = X.chat.message.length; await go(1); o.sent = X.chat.message.length === n + 2; await X.sleep(100); o.v4 = X.mem().cacheSlot.version(); await go(2); o.rec = await go(4);
    await X.A.setOn("cache", false); await X.A.setOn("cache", true); await X.A.setOn("memory", false); o.both = [X.A.running("cache"), X.A.running("memory"), X.tag("output"), X.hooks.beforeRequest.length];
    o.logs = X.logs.filter((l) => /실패|오류|Error/.test(l)).slice(0, 8); return o; });
  const fine = (a) => a.every((x) => x <= 2050);
  ok("장기기억만: 든 엔진으로 이어짐", r.v0 === "" && fine(r.built), JSON.stringify(r)); ok("대조: 맞춤을 끄면 깨짐", r.ctrl.slice(1).every((x) => x > 2050), JSON.stringify(r.ctrl)); ok("설치하면 바로 캐싱 애드온 엔진", r.v1 === pick.find((a) => a.id === "cache").version && r.swapped, JSON.stringify([r.v1, r.swapped]));
  ok("갈아 끼운 첫 턴부터 이어짐(블록 20개가 모인 23번째 턴만 한 번 적용)", fine(r.first) && r.after.every((x, i) => (i === 3 ? x > 2050 : x <= 2050)), JSON.stringify([r.first, r.after])); ok("⚡ 상자 훅이 겹치지 않음", r.tags.join() === "1,1" && r.tags2.join() === "1,1", JSON.stringify([r.tags, r.tags2]));
  ok("통계에 두 버전", r.stat.some((x) => /^\d+\.\d+\.\d+\+0\.\d+\.\d+$/.test(x)), JSON.stringify(r.stat)); ok("끄면 장기기억 엔진으로, 맞춤 설정 유지", r.v2 === "" && r.keepFit && fine(r.off), JSON.stringify([r.v2, r.keepFit, r.off]));
  ok("애드온이 오류를 내도 요청은 나가고 든 엔진으로 돌아감", r.v3 && r.sent && r.v4 === "" && fine(r.rec), JSON.stringify([r.v3, r.sent, r.v4, r.rec])); ok("장기기억을 끄면 캐싱도 꺼지고 훅이 안 남음", r.both.join() === "false,false,0,0", JSON.stringify(r.both)); console.log("  기록:", r.logs.join(" / ") || "오류 없음"); await p.close();
}
{
  const p = await open({ oldMemory }); const r = await p.evaluate(async () => { const o = {}; await X.A.install("memory"); await X.A.install("cache"); const i = await X.A.getIndex(); o.idle = X.A.running("cache") && !X.mem().cacheSlot && i.cache.on !== false; X.upgrade(); await X.A.check({ force: true, fresh: true }); o.v = X.mem()?.cacheSlot?.version?.(); return o; });
  ok("장기기억이 옛 버전이면 기다렸다가 업데이트되면 켜짐", r.idle && !!r.v, JSON.stringify(r)); await p.close();
}
{
  // 리스를 다시 켠 것처럼: 저장된 애드온으로 부팅. 캐싱 애드온이 있으면 예비가 한 번도 켜지지 않아야 한다
  const p = await open(), seed = await p.evaluate(async () => { await X.A.install("memory"); await X.A.install("cache"); await X.sleep(800); return [...X.kv]; }); await p.close();
  const run = (sd) => open({ seed: sd }).then(async (q) => { const r = await q.evaluate(async () => { const seen = new Set(); let on = true; const w = (async () => { while (on) { const s = X.mem()?.cacheSlot; if (s) seen.add(s.running()); await new Promise((r) => setTimeout(r, 0)); } })(); const add = X.api.addRisuScriptHandler; let n = 0; X.api.addRisuScriptHandler = async (a, f) => { if (f.duskTag === "cacheview") n++; return add(a, f); }; await X.A.boot(); await X.sleep(6000); on = false; await w; return { seen: [...seen], n, tags: [X.tag("output"), X.tag("display")], now: X.mem().cacheSlot.running() }; }); await q.close(); return r; });
  const r = await run(seed); ok("다시 켜기: 캐싱 애드온이 있으면 예비가 한 번도 안 켜짐", r.now === "addon" && !r.seen.includes("builtin") && r.n === 2 && r.tags.join() === "1,1", JSON.stringify(r));
  const off = seed.map(([k, v]) => (k === "dusk.addon.index" ? [k, (() => { const o = typeof v === "string" ? JSON.parse(v) : structuredClone(v); o.cache.on = false; return typeof v === "string" ? JSON.stringify(o) : o; })()] : [k, v])); const r2 = await run(off); ok("다시 켜기: 캐싱을 꺼 뒀으면 예비가 켜짐", r2.now === "builtin" && r2.tags.join() === "1,1", JSON.stringify(r2));
}
for (const [tag, vp] of [["PC", { width: 1280, height: 800 }], ["모바일", { width: 390, height: 844 }]]) {
  const p = await open({ oldMemory }, vp);
  ok(`[${tag}] 장기기억이 없으면 안 띄움`, (await p.evaluate(() => X.need())) === false); await p.evaluate(() => X.A.install("memory")); ok(`[${tag}] 장기기억이 있으면 띄움`, (await p.evaluate(async () => (await X.need()) && (await X.show()))) === true);
  const box = await p.locator('[x-dusk="cachepopup"] > div').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2; ok(`[${tag}] 화면 한가운데`, Math.abs(cx - vp.width / 2) < 2 && Math.abs(cy - vp.height / 2) < 2 && box.x >= 12, JSON.stringify(box)); await p.screenshot({ path: path.join(shots, `cachepopup-${tag}.png`) });
  if (tag === "PC") { await p.evaluate(() => X.upgrade()); await p.getByText("설치하기").click(); await p.waitForFunction(() => !document.querySelector('[x-dusk="cachepopup"]')); ok("설치하기 → 장기기억까지 올리고 바로 작동", !!(await p.evaluate(() => X.mem()?.cacheSlot?.version?.()))); }
  else { await p.getByRole("button", { name: "나중에" }).click(); await p.waitForFunction(() => !document.querySelector('[x-dusk="cachepopup"]')); ok("나중에 → 닫힘, 설치 안 함", (await p.evaluate(async () => !(await X.A.getIndex()).cache))); }
  ok(`[${tag}] 답한 뒤엔 다시 안 뜸`, (await p.evaluate(() => X.need())) === false); await p.close();
}
{
  const p = await open({ perm: false }); ok("리스 화면 권한이 없으면 false(다른 알림으로)", (await p.evaluate(async () => X.show())) === false); await p.close();
  const q = await open({ files: Object.fromEntries(Object.entries(files).filter(([u]) => !/cache\.js/.test(u))) }); await q.evaluate(async () => { await X.A.install("memory"); await X.show(); }); await q.getByText("설치하기").click(); await q.getByText("다시 시도").waitFor(); ok("설치 실패: 이유를 보여 주고 다시 시도", /설치하지 못했어요/.test(await q.locator('[x-dusk="cachepopup"]').innerText()) && (await q.evaluate(() => X.need()))); await q.close();
}
await browser.close(); console.log(`${out.filter(Boolean).length}/${out.length}`); process.exit(out.every(Boolean) ? 0 : 1);
