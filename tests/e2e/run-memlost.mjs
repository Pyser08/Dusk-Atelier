// 신고 #362: 저장된 기억을 못 읽을 때 '0개를 기억했어요'·'나머지도 기억하기' 대신 못 읽었다고 말하고, 다시 읽기로 돌아온다. 그동안 저장된 글은 그대로여야 한다
// 쓰는 법: node tests/e2e/run-memlost.mjs [사진 폴더]
import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), port = "5291", out = process.argv[2]; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const ok = (v, t, x = "") => { if (!v) bad++; console.log(v ? "ok  " : "틀림", t, v ? "" : x); };
const srv = spawn("node", ["tools/preview.mjs", port], { stdio: "ignore" }), b = await chromium.launch();
try { for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 300)); if (await fetch(`http://localhost:${port}/app.js`).then((r) => r.ok, () => false)) break; }
  await Promise.all([[360, 780, "폰"], [1280, 820, "pc"]].map(async ([w, h, n]) => { try {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600 }), p = await c.newPage(), errs = []; p.setDefaultTimeout(6000); p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
    await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(4500);
    const shot = async (t) => { if (out) await p.screenshot({ path: `${out}/${t}-${n}.png` }); }, hero = () => p.evaluate(() => document.querySelector("#dkm .scr.on .hero")?.innerText ?? "");
    const go = async (tab) => { await p.evaluate((t) => { const e = document.createElement("button"); e.dataset.go = t; document.querySelector("#dkm .scr.on").append(e); e.click(); e.remove(); }, tab); await p.waitForTimeout(2600); };
    // 지금 채팅에 기억을 넣고, 그 폴더만 null로 읽히게 한다(본가 리스가 큰 값을 읽다 실패했을 때와 같음)
    const s = await p.evaluate(async () => { const { memory: M, api } = __app.ctx, cur = await M.switches.currentChat(); await M.store.updateFolder(cur.chaId, cur.chatId, (f) => { f.people.kim = { name: "김", aliases: [], pinned: false, records: Array.from({ length: 9 }, (_, i) => ({ id: "z" + i, at: i, h: "z" + i, act: "일 " + i, g: "B", at_ms: 1 })) }; }); await M.store.flush();
      const ps = api.pluginStorage, get = ps.getItem, keys = await ps.keys(); let k = ""; for (const x of keys) if (x.startsWith("dusk.mem.v3.f.") && String(await get.call(ps, x)).includes('"z8"')) k = x;
      window.__lost = { k, get: () => get.call(ps, k), on: (v) => { ps.getItem = v ? async (x) => (x === k ? null : get.call(ps, x)) : get; M.store.dropCache(); } }; window.__was = await __lost.get(); return k ? "ok" : "폴더 키 없음"; });
    ok(s === "ok", `${n} 기억을 넣었다`, s); await go("memory"); const A = await hero(); ok(!/읽지 못했어요/.test(A), `${n} 평소에는 그대로`, A);
    await p.evaluate(() => __lost.on(true)); await go("home"); await p.waitForTimeout(1500); const H = await p.evaluate(() => document.querySelector("#dkm .scr.on")?.innerText ?? ""); await shot("홈"); ok(/지금 읽지 못했어요/.test(H), `${n} 홈도 못 읽었다고 말한다`, H.slice(0, 300));
    await go("memory"); const B = await hero(); await shot("못읽음"); ok(/지금 읽지 못했어요/.test(B) && /다시 읽기/.test(B) && !/기억하기/.test(B), `${n} 못 읽었다고 말하고 다시 읽기를 준다`, B);
    const fit = await p.evaluate(() => { const b = document.querySelector("#mbtn button").getBoundingClientRect(); return { h: Math.round(b.height), wide: document.documentElement.scrollWidth <= innerWidth }; }); ok(fit.h >= 44 && fit.wide, `${n} 버튼 크기와 폭`, JSON.stringify(fit));
    await p.locator("#mbtn button").click(); await p.waitForTimeout(150); const mid = await hero(); await shot("읽는중"); ok(/읽고 있어요/.test(mid), `${n} 누르면 바로 반응한다`, mid);
    await p.waitForTimeout(1600); await shot("또실패"); const cut = await p.evaluate(() => { const e = document.querySelector("#dkm .toast"), s = e.querySelector("span"), r = s.getBoundingClientRect(), q = e.getBoundingClientRect(); return { in: r.left >= q.left && r.right <= q.right + 1 && q.left >= 0 && q.right <= innerWidth && s.scrollWidth <= s.clientWidth + 1 }; }); ok(cut.in, `${n} 알림 글이 잘리지 않는다`, JSON.stringify(cut)); const T = await p.evaluate(() => document.querySelector("#dkm").innerText); ok(/새로고침해 주세요/.test(T) && /다시 읽기/.test(await hero()), `${n} 또 실패하면 할 일을 알려 준다`, T.slice(-300));
    const wr = await p.evaluate(async () => { const M = __app.ctx.memory, cur = await M.switches.currentChat(); let e = ""; try { await M.store.updateFolder(cur.chaId, cur.chatId, (f) => { f.people = {}; }); } catch (x) { e = x.code; } await M.store.flush(); return { e, same: await __lost.get() === __was }; }); ok(wr.e === "unreadable" && wr.same, `${n} 못 읽는 동안 저장된 글은 그대로`, JSON.stringify(wr));
    await p.evaluate(() => __lost.on(false)); await p.locator("#mbtn button").click(); await p.waitForTimeout(2500); const C = await hero(); await shot("돌아옴"); ok(!/읽지 못했어요/.test(C), `${n} 다시 읽히면 돌아온다`, C); ok(!errs.length, `${n} 오류 없음`, errs.join(" | "));
  } catch (e) { ok(false, `${n} 도중 멈춤`, String(e).slice(0, 300)); } }));
} finally { await b.close(); srv.kill(); }
console.log("틀린 것", bad); process.exit(bad ? 1 : 0);
