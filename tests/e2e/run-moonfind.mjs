import { createRequire } from "node:module"; import { spawn } from "node:child_process";
// 찾기(달 화면): 사람처럼 0.13초 눌러도 진주 달이 고른 갈래 위에 앉는지(12-24: 눌려 작아지는 동안 재서 왼쪽 끝으로 튀어 나갔다). 쓰는 법: node tests/e2e/run-moonfind.mjs
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), port = "5214"; let bad = 0;
const srv = spawn("node", ["tools/preview.mjs", port], { stdio: "ignore" }), b = await chromium.launch(); let up = false;
try { for (let i = 0; i < 40 && !up; i++) { await new Promise((r) => setTimeout(r, 300)); up = await fetch(`http://localhost:${port}/app.js`).then((r) => r.ok, () => false); }
  await Promise.all([[1280, 820], [390, 844]].map(async ([w, h]) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 })).newPage(); await p.goto(`http://localhost:${port}/?adv=1&light=0`); const f = p.locator('.nav [data-go="find"]'); await f.waitFor({ timeout: 20000 }); await p.waitForTimeout(1200); await f.click({ delay: 130 }); await p.waitForTimeout(800);
    const off = async () => { const a = await p.locator(".sp-p").boundingBox(), c = await p.locator('.sp-c [aria-pressed="true"] .ci').boundingBox(); return [Math.round(a.x - c.x), Math.round(a.y - c.y)]; };
    for (const [k, n] of [["mem", "기억"], ["set", "설정"], ["do", "할 일"], ["", "전체"], ["", "전체 또"]]) { await p.locator(`[data-spk="${k}"]`).click({ delay: 130 }); await p.waitForTimeout(700); const o = await off(); if (Math.abs(o[0]) > 1 || Math.abs(o[1]) > 1) bad++; console.log(w, n, "어긋남", JSON.stringify(o)); } await p.close(); }));
} finally { await b.close(); srv.kill(); console.log("어긋난 횟수", bad); }
process.exit(bad ? 1 : 0);
