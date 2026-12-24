import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs";
// 비슷한 말로 찾기와 디자인 고르기(달 화면): 찾기에 있는 곳을 하나씩 실제로 열어 보고, 꾸미기 창에서 두 디자인을 바꿔 본다.
// 쓰는 법: node tests/e2e/run-moonwords.mjs [사진 폴더]
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), port = "5216", out = process.argv[2]; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const { PLACES } = await import("../../src/ui/moonui/finder.js"), srv = spawn("node", ["tools/preview.mjs", port], { stdio: "ignore" }), b = await chromium.launch(); let up = false;
const ok = (v, t) => { if (!v) bad++; console.log(v ? "ok  " : "틀림", t); };
const open = async (w, h, q = "") => { const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 }), p = await c.newPage(); p.setDefaultTimeout(6000); p.errs = []; p.on("pageerror", (e) => p.errs.push(String(e).slice(0, 160))); await p.goto(`http://localhost:${port}/?adv=1&light=${w < 600 ? 1 : 0}${q}`); await p.locator('.nav [data-go="find"]').waitFor({ timeout: 30000 }); await p.waitForTimeout(1500); return p; };
const shot = (p, n) => out && p.screenshot({ path: `${out}/${n}.png` });
const find = async (p, q) => { if (!(await p.locator("#spq").isVisible())) { await p.locator('.nav [data-go="find"]').click(); await p.waitForTimeout(450); } await p.locator("#spq").fill(q); await p.waitForTimeout(60); return p.locator("#spr .sp-t b").allTextContents(); };
try { for (let i = 0; i < 60 && !up; i++) { await new Promise((r) => setTimeout(r, 300)); up = await fetch(`http://localhost:${port}/app.js`).then((r) => r.ok, () => false); }
  await Promise.all([
    // 디자인: 꾸미기 단추 → 고르기, 설정 → 화면·앱 → 꾸미기
    ...[[1280, 820, "pc"], [360, 780, "폰"]].map(async ([w, h, n]) => {
      const p = await open(w, h), on = () => p.evaluate(() => document.querySelector("#dkm").classList.contains("cld")), saved = () => p.evaluate(() => JSON.parse(window.__api.store["rbm:ui:v1"]).moonLook?.ds ?? "");
      await p.locator('button[aria-label="꾸미기"]').click(); await p.waitForTimeout(700); await shot(p, `${n}-1-달밤`);
      await p.locator('.pan [data-fx="ds:cloud"]').click(); await p.waitForTimeout(900); await shot(p, `${n}-2-구름바다`);
      ok(await on() && await saved() === "cloud" && await p.locator('.pan [data-fx="ds:cloud"]').getAttribute("aria-checked") === "true" && await p.locator('.pan [data-fx="ds:moon"]').getAttribute("aria-checked") === "false", `${n} 꾸미기 창에서 구름바다 고르기`);
      const s = await p.locator(".pan .bd").evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]); ok(s[0] <= 0, `${n} 옆으로 넘치지 않음 (아래로 ${s[1]}px)`);
      await p.locator('.pan .x').click(); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('.nav [data-go="home"]').click()); await p.waitForTimeout(700); await shot(p, `${n}-3-홈`);
      await find(p, "화면·앱 설정"); await p.locator("#spr .sp-r").first().click(); await p.waitForTimeout(900); await p.locator(".scr.on #look2").click(); await p.waitForTimeout(700); await shot(p, `${n}-4-설정에서`);
      await p.locator('.pan [data-fx="ds:moon"]').click(); await p.waitForTimeout(700); ok(!(await on()) && await saved() === "", `${n} 설정의 꾸미기에서 달밤으로 되돌리기`);
      await p.locator('.pan [data-go="lookx"]').click(); await p.waitForTimeout(800); ok(await p.locator('.scr.on .dzp [aria-checked="true"]').getAttribute("data-fx") === "ds:moon", `${n} 더 꾸미기 화면에도 같은 것이 골라져 있음`);
      for (const [q, want] of [["구름바다", "디자인 바꾸기"], ["폰트", "글자 크기와 글꼴"], ["돈 너무 많이 나와요", "캐시·비용"], ["케싱", "캐싱 켜기"], ["불꽃", "캐시 이펙트"], ["세이브", "백업하기"]]) { const L = await find(p, q); ok(L.includes(want), `${n} ‘${q}’ → ${L.slice(0, 5).join(", ")}`); }
      await find(p, "구름바다"); await shot(p, `${n}-5-찾기`); await p.locator("#spr .sp-r").first().click(); await p.waitForTimeout(1100); await shot(p, `${n}-6-찾은 자리`); ok(await p.locator(".scr.on .dzp.hi").count() === 1, `${n} 구름바다를 찾으면 디자인 고르기로 가서 반짝임`);
      ok(!p.errs.length, `${n} 오류 없음 ${p.errs.join(" / ")}`); await p.close(); }),
    // 찾기에 있는 곳을 모두 열어 본다(넷으로 나눠서)
    ...[0, 1, 2, 3].map(async (k) => { const p = await open(1280, 820, "&wiki=1"); await p.waitForTimeout(2000);
      for (const [n, , , a] of PLACES.filter((_, i) => i % 4 === k)) { if (n === "채팅하러 가기") continue; const modal = n === "채팅 이사" || n === "봇이나 모듈 파일 넣기" || n === "문제 알려 주기", e0 = p.errs.length;
        try { const L = await find(p, n), i = L.indexOf(n); if (i < 0) { console.log("빠짐", n, "(이 환경에 없는 화면)"); continue; }
          await p.evaluate(() => { document.querySelectorAll(".hi").forEach((e) => e.classList.remove("hi")); }); await p.locator("#spr .sp-r").nth(i).click();
          const key = /spt:[^|]*\|[^|]*\|([^"]+)"/.exec(a)?.[1], go = /spt:(\w+)|data-go="(\w+)"/.exec(a), t = go?.[1] ?? go?.[2]; let hi = 0; for (let j = 0; j < (key ? 16 : 3) && !hi; j++) { await p.waitForTimeout(250); hi = await p.locator(".scr.on .hi").count(); }
          const s = await p.evaluate(() => ({ s: document.querySelector(".scr.on")?.dataset.s, pan: document.querySelector(".pan").classList.contains("on") })), at = a.includes('data-x="look"') || !t ? s.pan || n === "홈 꾸미기" || modal : s.s === t;
          if (!at || key && !hi || p.errs.length > e0) ok(false, `${n}: 화면 ${s.s}, 창 ${s.pan}, 반짝임 ${hi} ${p.errs.slice(e0).join(" / ")}`); else console.log("ok   열기", n);
        } catch (e) { ok(false, `${n}: ${String(e).split("\n")[0].slice(0, 140)}`); }
        await p.evaluate(() => { document.querySelector('.tgw:not([hidden]) [data-fx="tgz"]')?.click(); document.querySelector(".pan.on .x")?.click(); }); await p.waitForTimeout(350);
        if (modal) { await p.reload(); await p.locator('.nav [data-go="find"]').waitFor({ timeout: 30000 }); await p.waitForTimeout(3000); } }
      await p.close(); }),
  ]);
} finally { await b.close(); srv.kill(); console.log("틀린 것", bad); }
process.exit(bad ? 1 : 0);
