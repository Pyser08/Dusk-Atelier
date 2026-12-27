// 12-27 사용자 제보: ① 해결된 '곧 하려는 일'이 목표 칸에서 안 사라짐 ② 루네의 기억 요약에 {{user}}가 비중 높은 인물로 나옴
// 쓰는 법: node tests/e2e/run-moonmem.mjs [사진 폴더]
import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), port = "5288", out = process.argv[2]; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const ok = (v, t, x = "") => { if (!v) bad++; console.log(v ? "ok  " : "틀림", t, v ? "" : x); };
const srv = spawn("node", ["tools/preview.mjs", port], { stdio: "ignore" }), b = await chromium.launch();
try { for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 300)); if (await fetch(`http://localhost:${port}/app.js`).then((r) => r.ok, () => false)) break; }
  await Promise.all([[360, 780, "폰"], [1280, 820, "pc"]].map(async ([w, h, n]) => { try {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600 }), p = await c.newPage(), errs = []; p.setDefaultTimeout(6000); p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
    await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(4500);
    const shot = async (t) => { if (out) await p.screenshot({ path: `${out}/${t}-${n}.png` }); };
    // 다섯 사람: 진행 중 · 성공한 계획 · 목표가 끝난 사람 · 오래된 계획 · 내가 잠근 오래된 계획
    const seeded = await p.evaluate(async () => { const M = __app.ctx.memory, L = window.__testLib, cur = await M.switches.currentChat(); if (!cur || !L) return `chat ${!!cur} lib ${!!L}`;
      await M.store.updateFolder(cur.chaId, cur.chatId, (f) => { let s = L.createEmptyWikiScope({ characterId: cur.chaId, chatKey: cur.chatId }); for (const x of ["리나", "하루", "세라"]) s = L.createBlankPerson(s, x); f.wiki = s; f.cursor = { ...(f.cursor ?? {}), at: 100 };
        const rec = (id, act, at) => ({ id, act, g: "B", score: 6, at, at_ms: 1, orphan: false }); f.people = { "{{user}}": { name: "{{user}}", records: Array.from({ length: 9 }, (_, i) => rec("u" + i, `{{user}}가 리나를 도왔다 ${i}`, i * 10)) }, 리나: { name: "리나", records: Array.from({ length: 6 }, (_, i) => rec("r" + i, `리나가 {{user}}에게 고마워했다 ${i}`, i * 10 + 1)) } };
        f.scenes = Array.from({ length: 6 }, (_, i) => ({ id: "s" + i, at: i * 16, from: i * 16, to: i * 16 + 8, sum: `{{user}}와 리나가 ${i + 1}번째 탑을 올랐다`, who: ["{{user}}", "리나"], orphan: false }));
        f.extra = { ...(f.extra ?? {}), plus: { ...(f.extra?.plus ?? {}), plans: { 리나: { name: "리나", step: "탑 꼭대기에 오른다", diff: "normal", at: 98 }, 하루: { name: "하루", step: "낡은 약속을 묻는다", diff: "normal", at: 20 }, 세라: { name: "세라", step: "내가 잠근 할 일", diff: "hard", at: 20, user: true, lock: true } }, dice: [] } }; });
      return "ok"; });
    ok(seeded === "ok", `${n} 기억을 넣었다`, seeded);
    const go = (html) => p.evaluate((x) => { const d = document.createElement("div"); d.innerHTML = x; const e = d.firstChild; (document.querySelector("#dkm .scr.on") ?? document.querySelector("#dkm")).append(e); e.click(); e.remove(); }, html);
    await go('<button data-go="world" data-x="ppl"></button>'); await p.waitForTimeout(2500); await shot("인물");
    const goal = async (who) => { await p.locator("#dkm .scr.on").getByText(who, { exact: true }).last().click(); await p.waitForTimeout(1500); await p.locator('#dkm .scr.on .wtabs [role=tab]', { hasText: "목표" }).first().click(); await p.waitForTimeout(900);
      const t = await p.evaluate(() => document.querySelector("#dkm .scr.on")?.innerText ?? ""); await shot(`목표-${who}`); await go('<button data-go="world" data-x="ppl"></button>'); await p.waitForTimeout(1500); return t; };
    const A = await goal("리나"), B = await goal("하루"), C = await goal("세라");
    ok(/곧 하려는 일/.test(A) && /탑 꼭대기에 오른다/.test(A), `${n} 진행 중인 계획은 보인다`, A.slice(0, 300)); ok(!/낡은 약속을 묻는다/.test(B), `${n} 오래 멈춘 계획은 안 보인다`, B.slice(0, 300)); ok(/내가 잠근 할 일/.test(C), `${n} 내가 잠근 계획은 오래돼도 보인다`, C.slice(0, 300));
    // 리나의 계획이 이뤄졌다고 AI가 알리면 화면에서도 사라진다(앱과 같은 저장 길)
    const left = await p.evaluate(async () => { const M = __app.ctx.memory, cur = await M.switches.currentChat(); await M.store.updateFolder(cur.chaId, cur.chatId, (f) => { const L = window.__testLib; L.applyExtra(f, L.extraFrom("stepdone|리나|done", (n) => n, { world: false, goals: true }), { turn: 101 }); }); const f = await M.store.getFolder(cur.chaId, cur.chatId); return Object.keys(f.extra.plus.plans).join(","); });
    ok(left === "하루,세라" || left === "세라", `${n} 이뤄진 계획은 기록에서도 지워진다`, left); const D = await goal("리나"); ok(!/탑 꼭대기에 오른다/.test(D), `${n} 이뤄지면 ‘곧 하려는 일’에서 사라진다`, D.slice(0, 300));
    // 루네에게 묻기: AI에 보낸 글과 화면의 답 어디에도 {{user}}가 없고, 플레이어를 인물 비중에 넣지 않게 시킨다
    await p.evaluate(() => { window.__sent = []; __app.ctx.api.runLLMModel = async (o) => { window.__sent.push(o.messages.map((m) => m.content).join("\n")); return { type: "success", result: "{{user}}님과 리나가 탑을 여섯 번 올랐어요. 비중이 가장 높은 인물은 리나예요.\n[표정:smile]" }; }; window.__testLib.openAsk(__app.ctx); });
    await p.waitForTimeout(700); const q = p.getByLabel("루네에게 물어보기"); await q.fill("지금까지 내용 요약해 줘"); await q.press("Enter"); await p.waitForTimeout(1500); await shot("묻기");
    const S = await p.evaluate(() => ({ sent: window.__sent.join("\n====\n"), log: document.querySelector(".rb-ask-log")?.innerText ?? "", wide: document.documentElement.scrollWidth <= innerWidth, seg: [...document.querySelectorAll(".rb-ask .rb-seg button")].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 || e.clientHeight > 60).map((e) => e.textContent).join(",") }));
    ok(S.sent && !S.sent.includes("{{user}}"), `${n} AI에 보낸 글에 {{user}}가 없다`, S.sent.slice(Math.max(0, S.sent.indexOf("{{user}}") - 120), S.sent.indexOf("{{user}}") + 60)); ok((S.sent.match(/번째 탑을 올랐다/g) ?? []).length >= 6, `${n} 요약을 물으면 여섯 장면이 다 들어간다`, String((S.sent.match(/번째 탑을 올랐다/g) ?? []).length));
    ok(/리나예요/.test(S.log) && !S.log.includes("{{user}}"), `${n} 답에도 {{user}}가 안 보인다`, S.log.slice(0, 300)); ok(!S.seg, `${n} 모델 고르기 글자가 칸을 넘지 않는다`, S.seg); ok(S.wide, `${n} 가로로 넘치지 않는다`); ok(!errs.length, `${n} 화면 오류 없음`, errs.join(" | ")); await c.close();
  } catch (e) { ok(false, `${n} 도중 멈춤`, String(e).slice(0, 300)); } }));
} finally { await b.close(); srv.kill(); }
console.log("틀린 것", bad); process.exit(bad ? 1 : 0);
