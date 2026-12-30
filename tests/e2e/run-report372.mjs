// 신고 #372·#373 직접 만든 애드온 스위치 · #376 인물 합치기 창 · Deferred 표시: node tests/e2e/run-report372.mjs [사진 폴더]
import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { mkdirSync, readFileSync } from "node:fs";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), port = "5297", out = process.argv[2]; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const ok = (v, t, x = "") => { if (!v) bad++; console.log(v ? "ok  " : "틀림", t, v ? "" : x); };
const extra = (await build({ entryPoints: ["tests/e2e/report372.entry.js"], bundle: true, write: false, format: "iife", globalName: "R372", platform: "browser", logLevel: "error", loader: { ".json": "json" }, define: { __VERSION__: '"test"', __CHANGELOG__: '""' } })).outputFiles[0].text;
const srv = spawn("node", ["tools/preview.mjs", port], { stdio: "ignore" }), b = await chromium.launch();
try { for (let i = 0; i < 100; i++) { await new Promise((r) => setTimeout(r, 300)); if (await fetch(`http://localhost:${port}/app.js`).then((r) => r.ok, () => false)) break; }
  for (const [w, h, n] of [[360, 780, "폰"], [1280, 820, "pc"]]) try {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600 }), p = await c.newPage(), errs = []; p.setDefaultTimeout(6000); p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
    // 미리보기 앱에 진짜 애드온 관리자를 붙여 연다
    await p.addInitScript((m) => { window.__addonFiles = { manifest: m }; }, readFileSync("addons/addons.json", "utf8"));
    await p.route(`http://localhost:${port}/`, async (r) => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace("{ memory: true, story: true,", "{ addons: true, memory: true, story: true,") }); });
    await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(4500); await p.addScriptTag({ content: extra });
    const shot = async (t) => { if (out) await p.screenshot({ path: `${out}/${t}-${n}.png` }); };
    const go = (html) => p.evaluate((x) => { const d = document.createElement("div"); d.innerHTML = x; const e = d.firstChild; (document.querySelector("#dkm .scr.on") ?? document.querySelector("#dkm")).append(e); e.click(); e.remove(); }, html);
    // 1) 직접 만든 애드온 스위치
    const made = await p.evaluate(async () => { try { const A = __app.ctx.addons; await A.importCustom('export const meta = { id: "outfit", name: "옷차림 기록", version: "1.0.0", desc: "인물의 옷차림을 적어요", author: "나" };\nexport async function activate() { return {}; }'); return !!A.runningCustom("outfit"); } catch (e) { return String(e); } });
    ok(made === true, `${n} 직접 만든 애드온을 넣으면 켜진다`, made); await go('<button data-go="addons"></button>'); await p.waitForTimeout(1500);
    const s = p.locator('#dkm .scr.on [data-sw="add:c:outfit"]').first(), run = () => p.evaluate(() => !!__app.ctx.addons.runningCustom("outfit")); await s.scrollIntoViewIfNeeded(); await shot("애드온-켜짐");
    for (const want of [false, true]) { await s.click(); await p.waitForTimeout(900); ok((await run()) === want && (await s.getAttribute("aria-checked")) === String(want), `${n} 스위치를 누르면 실제로 ${want ? "켜진다" : "꺼진다"}`, `${await run()} ${await s.getAttribute("aria-checked")}`); if (!want) await shot("애드온-꺼짐"); }
    // 2) 인물 합치기: 같은 갈래 후보가 여러 개여도 합쳐진다 · 막히면 까닭을 알린다
    const dlg = p.locator(".rb-dialog", { hasText: "인물 합치기" }), press = () => dlg.locator(".rb-dialog-actions button", { hasText: "합치기" }).click();
    await p.evaluate(() => { window.__m = R372.merge(__app.ctx); }); await dlg.waitFor(); await press(); await p.waitForTimeout(400); await shot("합치기-미리보기"); await press(); await p.waitForTimeout(500);
    const m = await p.evaluate(() => ({ docs: Object.keys(__m.folder.wiki.documents), c: Object.values(__m.folder.wiki.people.candidates).map((x) => x.pattern + x.documentId).sort(), t: __m.toasts })); ok(m.docs.join() === "a" && m.c.length === 4 && m.c.every((x) => x.endsWith("a")) && m.t.includes("합쳤어요."), `${n} 후보가 여러 개인 두 사람이 합쳐지고 후보 넷이 남는다`, JSON.stringify(m));
    await p.evaluate(() => { window.__m = R372.merge(__app.ctx, { pins: true }); }); await dlg.waitFor(); await press(); await p.waitForTimeout(400); await press(); await p.waitForTimeout(500); await shot("합치기-막힘");
    const k = await p.evaluate(() => ({ t: __m.toasts, docs: Object.keys(__m.folder.wiki.documents).length, wide: document.documentElement.scrollWidth <= innerWidth })); ok(k.docs === 2 && /아직 합칠 수 없어요/.test(k.t.join()), `${n} 막히면 눌렀을 때 까닭을 알린다`, JSON.stringify(k)); ok(k.wide, `${n} 가로로 넘치지 않는다`); await dlg.locator("button", { hasText: "취소" }).click();
    // 3) 캐시 상자의 Deferred 표시와 절반 값
    const box = await p.evaluate(() => { const d = document.createElement("div"); d.id = "bx"; d.style.cssText = "position:fixed;inset:0;z-index:2147483647;overflow:auto;padding:16px;background:#fff;font:16px/1.5 sans-serif"; d.innerHTML = ["", "deferred", "flex"].map((t) => `<div style="max-width:520px;margin:0 auto 12px">${R372.box(t)}</div>`).join(""); (document.fullscreenElement ?? document.body).append(d); d.querySelectorAll("details").forEach((x, i) => { if (x.parentElement.parentElement === d && i) x.open = true; }); return [...d.children].map((x) => ({ t: x.innerText.replace(/\s+/g, " "), over: x.scrollWidth > x.clientWidth + 1 })); }); await p.waitForTimeout(300); await shot("캐시상자");
    ok(!/Deferred|플렉스/.test(box[0].t) && /Deferred/.test(box[1].t) && /플렉스/.test(box[2].t), `${n} 캐시 상자에 Deferred가 표시된다`, JSON.stringify(box)); { const won = (x) => Number(/\$([\d.]+)/.exec(x.t)?.[1]); ok(won(box[0]) > 0 && Math.abs(won(box[1]) / won(box[0]) - 0.5) < 0.02 && won(box[1]) === won(box[2]), `${n} Deferred 금액이 표준의 절반이다`, box.map((x) => x.t.slice(0, 80)).join(" / ")); } ok(box.every((x) => !x.over), `${n} 상자 글자가 칸을 넘지 않는다`);
    ok(!errs.length, `${n} 페이지 오류 없음`, errs.join(" | ")); await c.close();
  } catch (e) { ok(false, `${n} 도중 멈춤`, String(e).slice(0, 400)); }
} finally { await b.close(); srv.kill(); }
console.log("틀린 것", bad); process.exit(bad ? 1 : 0);
