// 12-25: 기억 스위치가 저장되는지, 인물 문서를 직접 만들 수 있는지(기억이 없는 채팅·기록만 있는 인물·이미 있는 이름)
// 쓰는 법: node tests/e2e/run-wikinew.mjs [사진 폴더]
import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), port = "5247", out = process.argv[2]; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const ok = (v, t) => { if (!v) bad++; console.log(v ? "ok  " : "틀림", t); };
const srv = spawn("node", ["tools/preview.mjs", port], { stdio: "ignore" }), b = await chromium.launch();
try {
  for (let i = 0, up = false; i < 60 && !up; i++) { await new Promise((r) => setTimeout(r, 300)); up = await fetch(`http://localhost:${port}/app.js`).then((r) => r.ok, () => false); }
  const open = async (w, h, q = "") => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600 }), p = await c.newPage(); p.errs = []; p.on("console", (m) => /달\]/.test(m.text()) && console.log("   ", m.text().slice(0, 300))); p.setDefaultTimeout(6000); p.on("pageerror", (e) => p.errs.push(String(e).slice(0, 200)));
    await p.goto(`http://localhost:${port}/${q}`); await p.waitForFunction(() => window.__app?.ctx && document.querySelector("#dkm .scr.on"), null, { timeout: 20000 }); await p.waitForTimeout(1500); p.shot = (n) => out && p.screenshot({ path: `${out}/${n}-${w}.png` });
    p.tap = async (s) => { const e = p.locator(s).filter({ visible: true }).first(); await e.scrollIntoViewIfNeeded(); await (w < 600 ? e.tap() : e.click()); await p.waitForTimeout(700); }; p.on1 = () => p.evaluate(async () => (await window.__app.ctx.memory.store.getIndex()).settings.inject.on !== false);
    p.docs = () => p.evaluate(async () => Object.values((await window.__app.ctx.memory.store.getFolder("c1", "t1"))?.wiki?.documents ?? {}).filter((d) => d.type === "Character").map((d) => d.title)); p.go = async (t, x = "") => { await p.evaluate(([t, x]) => { const d = document.createElement("button"); d.dataset.go = t; if (x) d.dataset.x = x; document.querySelector("#dkm .scr.on").append(d); d.click(); d.remove(); }, [t, x]); await p.waitForTimeout(1200); };
    p.toast = () => p.evaluate(() => document.querySelector("#dkm .toast")?.innerText ?? ""); return p;
  };
  const mem = async (w, h) => {
    const p = await open(w, h), n = `[스위치 ${w}]`, was = await p.on1(), S = '#dkm .scr.on [data-sw="mem"]', shown = () => p.locator(S).filter({ visible: true }).first().getAttribute("aria-checked");
    ok(was === true && (await shown()) === "true", `${n} 처음엔 켜짐`); await p.tap(S); ok((await p.on1()) === false, `${n} 끄면 저장됨`);
    await p.go("manage"); await p.go("home"); ok((await shown()) === "false" && (await p.on1()) === false, `${n} 다른 화면에 다녀와도 꺼져 있음`); await p.tap(S); ok((await p.on1()) === true, `${n} 다시 켜면 저장됨`);
    await p.evaluate(() => { const s = window.__app.ctx.memory.switches; s.setMemoryEverywhere = async () => { throw new Error("시험 오류"); }; }); await p.tap(S); await p.waitForTimeout(500); ok((await shown()) === "true", `${n} 저장하지 못하면 화면도 되돌림`); ok(!p.errs.length, `${n} 오류 없음 ${p.errs}`);
  };
  const make = async (w, h) => {
    const p = await open(w, h), n = `[새 인물 ${w}]`; await p.evaluate(() => window.__app.ctx.memory.store.deleteFolder("c1", "t1")); ok(!(await p.docs()).length, `${n} 처음엔 문서 없음`); await p.go("memory"); await p.shot("1-빈기억");
    await p.tap('[data-fx="wnew"]'); await p.shot("2-고르기"); await p.tap('.pan [data-wm="addp"]'); await p.shot("3-적기");
    const f = p.locator(".gv.ev :is(input,textarea,[contenteditable])").filter({ visible: true }); await f.first().fill("도윤"); if (await f.count() > 1) await f.nth(1).fill("역 앞 꽃집 주인"); await p.shot("4-적음");
    await p.tap(".gv.ev .btn[data-ex]"); await p.waitForTimeout(1500); ok((await p.docs()).includes("도윤"), `${n} 기억이 없는 채팅에서도 문서가 생김 ${JSON.stringify(await p.docs())} ${await p.toast()}`); ok((await p.evaluate(() => document.querySelector("#wn")?.textContent)) === "도윤", `${n} 만든 사람이 바로 열림`); await p.shot("5-만든뒤");
    await p.evaluate(() => window.__app.ctx.memory.store.updateFolder("c1", "t1", (f) => { f.people["세라"] = { name: "세라", records: [{ id: "r1", act: "창가에 앉았다", g: "B", at: 1, at_ms: 1700000000000, orphan: false, user: false, pin: false }] }; }));
    await p.go("memory"); await p.waitForTimeout(800); ok(await p.locator('[data-fx="wnew"]').filter({ visible: true }).count() === 1, `${n} 사람이 있어도 버튼이 하나 보임`); await p.shot("6-기억"); const sera = await p.evaluate(() => [...document.querySelectorAll("#dkm .pps [data-who]")].find((e) => /세라/.test(e.textContent))?.dataset.who); await p.tap(`.pps [data-who="${sera}"]`); await p.waitForTimeout(900); await p.shot("7-문서없음");
    await p.tap('[data-fx="mkdoc"]'); await p.waitForTimeout(1200); ok((await p.docs()).includes("세라"), `${n} 기록만 있던 인물의 문서가 생김`); ok((await p.evaluate(() => document.querySelector("#wn")?.textContent)) === "세라" && !(await p.locator('[data-fx="mkdoc"]').filter({ visible: true }).count()), `${n} 그 자리에 그대로, 버튼은 사라짐`); await p.shot("8-문서만듦"); ok(!p.errs.length, `${n} 오류 없음 ${p.errs}`);
  };
  const had = async (w, h, by) => {   // 이미 인물이 있는 채팅에서: 버튼으로 닫든 ×로 닫든, 같은 이름이면 알린다
    const p = await open(w, h), n = `[있던 채팅 ${w} ${by}]`; await p.go("memory"); const add = async (name) => { await p.tap('[data-fx="wnew"]'); await p.tap('.pan [data-wm="addp"]'); await p.locator(".gv.ev textarea").first().fill(name); if (by === "x") await p.evaluate(() => document.querySelector(".gv.ev .x").click()); else await p.tap(".gv.ev .btn[data-ex]"); await p.waitForTimeout(1500); };
    const was = await p.docs(); await add("도윤"); ok(JSON.stringify((await p.docs()).sort()) === JSON.stringify([...was, "도윤"].sort()), `${n} 문서가 하나 늘어남 ${JSON.stringify(was)} → ${JSON.stringify(await p.docs())} ${await p.toast()}`); ok((await p.evaluate(() => document.querySelector("#wn")?.textContent)) === "도윤", `${n} 바로 열림`);
    await p.go("memory"); await add("도윤"); ok((await p.docs()).filter((x) => x === "도윤").length === 1 && /이미 있어요/.test(await p.toast()), `${n} 같은 이름이면 알림: ${await p.toast()}`); await p.go("memory"); ok((await p.evaluate(() => [...document.querySelectorAll("#dkm .scr.on .pps .pp > b")].filter((e) => e.textContent === "도윤").length)) === 1, `${n} 화면에도 하나만`); ok(!p.errs.length, `${n} 오류 없음 ${p.errs}`);
  };
  const nochat = async () => { const p = await open(390, 844, "?chat=0"), n = "[열린 채팅 없음]"; await p.go("memory"); await p.tap('[data-fx="wnew"]'); await p.tap('.pan [data-wm="addp"]'); ok(/채팅을 먼저/.test(await p.toast()), `${n} 채팅을 열라고 알림: ${await p.toast()}`); ok(!p.errs.length, `${n} 오류 없음 ${p.errs}`); };
  const run = (f, t) => f().catch((e) => ok(false, `${t} 끝까지 돌기: ${String(e?.message ?? e).split("\n").slice(0, 3).join(" ")}`));
  await Promise.all([run(() => mem(390, 844), "스위치 폰"), run(() => mem(1280, 820), "스위치 pc"), run(() => make(360, 780), "새 인물 폰"), run(() => make(1280, 820), "새 인물 pc"), run(nochat, "채팅 없음"), run(() => had(1280, 820, "x"), "있던 채팅 pc"), run(() => had(390, 844, "버튼"), "있던 채팅 폰")]);
} finally { await b.close(); srv.kill(); console.log("틀린 것", bad); }
process.exit(bad ? 1 : 0);
