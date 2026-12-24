// 신고 #335 · #334-2: 새 화면(달)에서 인물 일기 쓰기, 기억 화면에 {{user}} 대신 이름 보이기
// 쓰는 법: node tests/e2e/run-report-335.mjs [사진 폴더]
import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), port = "5237", out = process.argv[2]; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const ok = (v, t) => { if (!v) bad++; console.log(v ? "ok  " : "틀림", t); };
const srv = spawn("node", ["tools/preview.mjs", port], { stdio: "ignore" }), b = await chromium.launch();
try { let up = false; for (let i = 0; i < 60 && !up; i++) { await new Promise((r) => setTimeout(r, 300)); up = await fetch(`http://localhost:${port}/app.js`).then((r) => r.ok, () => false); }
  const p = await b.newPage({ viewport: { width: 384, height: 832 } }), errs = []; p.setDefaultTimeout(8000); p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await p.goto(`http://localhost:${port}/?wiki=1`); await p.waitForTimeout(4000);
  await p.evaluate(async () => { const c = window.__app.ctx; window.__asked = []; c.api.runLLMModel = async (o) => { window.__asked.push(JSON.stringify(o).slice(0, 200)); return { type: "success", result: "오늘은 비가 와서 다행이라고 생각했다. 이유는 적지 않겠다." }; };
    await c.memory.store.updateFolder("c1", "t1", (f) => { const d = Object.values(f.wiki.documents).find((x) => x.title === "수아"); f.extra = { ...(f.extra ?? {}), diary: [{ name: "수아", docId: d.id, text: "{{user}}와 저녁을 먹었다. {{user}}는 웃었다.", at: 0, snip: "", ts: Date.now() - 9e6 }] }; }); });
  const act = (html) => p.evaluate((h) => { const d = document.createElement("div"); d.innerHTML = h; const e = d.firstChild; document.querySelector("#dkm .scr.on").append(e); e.click(); e.remove(); }, html);
  await act('<button data-go="memory"></button>'); await p.waitForTimeout(1500);
  const id = await p.evaluate(() => document.querySelector('#dkm .scr.on [data-who]') && [...document.querySelectorAll('#dkm .scr.on [data-who]')].find((e) => /수아/.test(e.innerText))?.dataset.who); ok(!!id, `수아를 찾음 ${id}`);
  await p.locator(`#dkm .scr.on [data-who="${id}"]`).first().click(); await p.waitForTimeout(1500);
  for (const t of await p.locator('#dkm .scr.on [role="tab"]').all()) if (/기억/.test(await t.innerText())) { await t.click(); break; } await p.waitForTimeout(900);
  const dia = () => p.evaluate(() => document.querySelector("#dkm .scr.on .dia")?.innerText ?? ""); let t = await dia(); console.log("    ", t.replace(/\n/g, " / ")); ok(/저녁을 먹었다/.test(t) && !t.includes("{{"), "저장된 {{user}}가 이름으로 보임");
  if (out) await p.screenshot({ path: `${out}/일기-전.png` });
  await p.evaluate(() => { window.__says = []; const e = document.querySelector("#dkm .toast"); new MutationObserver(() => window.__says.push(e.innerText)).observe(e, { childList: true, subtree: true, characterData: true }); });
  await p.locator('#dkm .scr.on [data-wm="diary"]').first().click(); await p.waitForTimeout(3500); t = await dia(); const says = await p.evaluate(() => window.__says);
  ok(/비가 와서 다행/.test(t), `일기를 새로 썼음 (알림: ${says.join(" | ") || "없음"})`); ok(!says.some((x) => /다시 켜지는 중/.test(x)), "‘다시 켜지는 중’으로 막히지 않음");
  const raw = await p.evaluate(async () => (await window.__app.ctx.memory.store.getFolder("c1", "t1")).extra.diary.map((d) => d.text)); ok(raw.some((x) => x.includes("{{user}}와")) && raw.length === 2, "저장된 글의 {{user}}는 그대로");
  if (out) await p.screenshot({ path: `${out}/일기-뒤.png` }); ok(!errs.length, `오류 없음 ${errs.join(" / ")}`);
} finally { await b.close(); srv.kill(); console.log("틀린 것", bad); }
process.exit(bad ? 1 : 0);
