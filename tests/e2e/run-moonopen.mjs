// 새 화면(달) 설정: 창을 여는 줄이 정말 뜨는지, 채팅 메뉴 순서를 끌어서 놓은 자리에 들어가는지 (포켓리스 댓글 신고 12-24)
// 쓰는 법: node tests/e2e/run-moonopen.mjs [사진 폴더]
import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), port = "5243", out = process.argv[2]; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const ok = (v, t) => { if (!v) bad++; console.log(v ? "ok  " : "틀림", t); };
const srv = spawn("node", ["tools/preview.mjs", port], { stdio: "ignore" }), b = await chromium.launch();
try { let up = false; for (let i = 0; i < 60 && !up; i++) { await new Promise((r) => setTimeout(r, 300)); up = await fetch(`http://localhost:${port}/app.js`).then((r) => r.ok, () => false); }
  await Promise.all([[360, 780, "폰"], [820, 1100, "태블릿"], [1280, 820, "pc"]].map(async ([w, h, n]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600 }), p = await c.newPage(), errs = []; p.setDefaultTimeout(6000); p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
    await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(4500);
    await p.evaluate(() => { const c = window.__app.ctx, subs = new Set(); let st = { order: [], hidden: [], seen: ["가", "나", "다", "라", "마", "바"] };
      c.menuOrder = { state: async () => structuredClone(st), use: async () => true, save: async (o) => { Object.assign(st, o); subs.forEach((f) => f()); return st; }, subscribe: (f) => { subs.add(f); return () => subs.delete(f); }, isDenied: () => false, retry() {}, reset: async () => { st.order = []; st.hidden = []; }, clearSeen: async () => {}, status: () => null };
      window.__order = () => (st.order.length ? st.order : st.seen).join(""); const hub = { configured: async () => true, myReports: async () => ({ list: [], unseen: 0 }), preview: async () => ({}), payload: async () => ({}) }; c.hub = new Proxy(hub, { get: (t, k) => t[k] ?? (async () => ({})) }); });
    const tap = (html) => p.evaluate((x) => { const d = document.createElement("div"); d.innerHTML = x; const e = d.firstChild; document.querySelector("#dkm .scr.on").append(e); e.click(); e.remove(); }, html);
    await tap('<button data-fx="menuo"></button>'); await p.waitForTimeout(900); if (out) await p.screenshot({ path: `${out}/메뉴순서-${n}.png` });
    const drag = async (from, to) => { const H = p.locator('.pan [data-ol="mno"] [data-dh]'), a = await H.nth(from).boundingBox(), z = await H.nth(to).boundingBox(), x = a.x + a.width / 2; await p.mouse.move(x, a.y + a.height / 2); await p.mouse.down(); const y0 = a.y + a.height / 2, y1 = z.y + z.height / 2 + (to > from ? 18 : -18); for (let i = 1; i <= 12; i++) { await p.mouse.move(x, y0 + (y1 - y0) * i / 12); await p.waitForTimeout(16); } await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(700); return p.evaluate(() => window.__order()); };
    let r = await drag(1, 3); ok(r === "가다라나마바", `${n} ‘나’를 네 번째로 → ${r}`); r = await drag(4, 2); ok(r === "가다마라나바", `${n} ‘마’를 세 번째로 → ${r}`);
    await p.locator(".pan .x").click(); await p.waitForTimeout(500);
    for (const [id, name] of [["app.bug", "버그 신고"], ["tool.embed", "임베딩"], ["app.backup", "백업 만들기"], ["tool.hypa", "HypaPlus"], ["tool.history", "설정 변경 이력"]]) {
      await tap(`<button data-open="${id}"></button>`); await p.waitForTimeout(900);
      const s = await p.evaluate(() => { const m = [...document.querySelectorAll(".rb-modal > *, .rb-dialog")].find((e) => e.getBoundingClientRect().height > 40), pan = document.querySelector(".pan.on"); if (!m) return { none: true, pan: !!pan, toast: [...document.querySelectorAll(".rb-toast,.toast.on")].map((e) => e.innerText).join("|") }; const r = m.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(r.height, innerHeight) / 2); return { seen: m.contains(t), top: t?.className?.toString().slice(0, 40), r: [r.x, r.y, r.width, r.height].map(Math.round) }; });
      ok(s.seen || s.pan, `${n} ${name} 창: ${JSON.stringify(s)}`); if (out) await p.screenshot({ path: `${out}/${name}-${n}.png` }); await p.evaluate(() => { document.querySelectorAll(".rb-modal").forEach((e) => e.remove()); document.querySelector(".pan.on .x")?.click(); }); await p.waitForTimeout(350); }
    ok(!errs.length, `${n} 오류 없음 ${errs.join(" / ")}`); await c.close(); }));
} finally { await b.close(); srv.kill(); console.log("틀린 것", bad); }
process.exit(bad ? 1 : 0);
