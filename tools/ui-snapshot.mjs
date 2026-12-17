// UI 리뉴얼 0단계: 지금 화면을 전부 찍고, 화면마다 입력 칸(설정) 목록을 뽑는다.
// 가짜 리스(tests/e2e/app.entry.js) 위에 진짜 Dusk를 띄운다. 모델 호출 없음.
// 실행: node tools/ui-snapshot.mjs [출력폴더=HandOff/ui-baseline]
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");

const OUT = process.argv[2] ?? "HandOff/ui-baseline";
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"snapshot"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const SIZES = { pc: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
const browser = await chromium.launch();
const inventory = [], errors = [];

for (const [sizeName, viewport] of Object.entries(SIZES)) {
  mkdirSync(`${OUT}/${sizeName}`, { recursive: true });
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 1 })).newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => errors.push(`${sizeName}: ${e.message}`));
  await page.setContent("<!doctype html><body style='margin:0;background:#111'></body>");
  await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp(
    { "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99, onboardDone: true, uiMode: "advanced", devMode: true, experimental: true }) },
    { memory: true, story: true, mods: true, cards: true, host: true, erosync: true, provider: true, protlink: true, stealth: true, modcompat: true, easylore: true, innerthought: true, widgetHome: true, skills: true }));
  await page.waitForTimeout(800);
  const tabs = await page.evaluate(() => (__app.ctx.tabs ?? []).map((t) => ({ id: t.id, label: t.label, section: t.section ?? "" })));

  for (const t of tabs) {
    try {
      await page.evaluate((id) => __app.ctx.go(id), t.id);
      await page.waitForTimeout(700);
      // 화면 안의 작은 탭(하위 탭)도 하나씩 누른다
      const subs = await page.evaluate(() => [...document.querySelectorAll("[role=tab], .rb-prov > .rb-seg button")].filter((b) => b.offsetParent).map((b, i) => ({ i, label: (b.textContent || "").trim().slice(0, 30) })));
      const views = subs.length ? subs : [{ i: -1, label: "" }];
      for (const v of views) {
        if (v.i >= 0) { await page.evaluate((i) => [...document.querySelectorAll("[role=tab], .rb-prov > .rb-seg button")].filter((b) => b.offsetParent)[i]?.click(), v.i); await page.waitForTimeout(500); }
        const name = `${t.section || "base"}-${t.id}${v.label ? "-" + v.label.replace(/[^\p{L}\p{N}]+/gu, "_") : ""}`;
        // 접이식은 모두 펼쳐서 숨은 설정까지 보이게
        await page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
        await page.waitForTimeout(250);
        // Dusk 창은 크기가 정해져 있고 안쪽에서 스크롤한다 → 찍는 동안만 스크롤을 풀어 아래까지 한 장에 담는다
        await page.evaluate(() => {
          const st = document.createElement("style"); st.id = "snap-unroll";
          st.textContent = "*{max-height:none!important}";
          document.head.appendChild(st);
          for (const el of document.querySelectorAll("*")) { const cs = getComputedStyle(el); if (/(auto|scroll|hidden)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 4) { el.dataset.snapOv = el.getAttribute("style") ?? ""; el.style.setProperty("overflow", "visible", "important"); el.style.setProperty("height", "auto", "important"); } }
          for (const el of document.querySelectorAll("*")) { const cs = getComputedStyle(el); if (cs.position === "fixed" && el.getBoundingClientRect().height > innerHeight * 0.6) { el.dataset.snapPos = el.getAttribute("style") ?? ""; el.style.setProperty("position", "absolute", "important"); el.style.setProperty("bottom", "auto", "important"); el.style.setProperty("height", "auto", "important"); } }
        });
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${OUT}/${sizeName}/${name}.png`, fullPage: true });
        await page.evaluate(() => {
          document.getElementById("snap-unroll")?.remove();
          for (const el of document.querySelectorAll("[data-snap-ov],[data-snap-pos]")) { const v = el.dataset.snapOv ?? el.dataset.snapPos; v ? el.setAttribute("style", v) : el.removeAttribute("style"); delete el.dataset.snapOv; delete el.dataset.snapPos; }
        });
        if (sizeName !== "pc") continue;
        const fields = await page.evaluate(() => {
          const seen = new Set(), list = [];
          const labelOf = (el) => {
            const a = el.getAttribute("aria-label"); if (a) return a;
            if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) return l.textContent.trim(); }
            const wrap = el.closest("label, .rb-mem-field, .rb-row, li, div");
            return (wrap?.querySelector("span, b, strong")?.textContent || wrap?.textContent || el.placeholder || "").trim().replace(/\s+/g, " ").slice(0, 60);
          };
          for (const el of document.querySelectorAll("input, select, textarea, [role=switch]")) {
            if (!el.offsetParent || el.type === "hidden" || seen.has(el)) continue; seen.add(el);
            const kind = el.getAttribute("role") === "switch" ? "switch" : el.tagName === "SELECT" ? "select" : el.tagName === "TEXTAREA" ? "textarea" : el.type || "input";
            const section = el.closest("details")?.querySelector("summary")?.textContent.trim().slice(0, 40) ?? "";
            list.push({ kind, label: labelOf(el), section });
          }
          return list;
        });
        inventory.push({ screen: name, tab: t.label, sub: v.label, count: fields.length, fields });
      }
    } catch (e) { errors.push(`${sizeName} ${t.id}: ${e.message}`); }
  }
  await page.close();
}
await browser.close();

writeFileSync(`${OUT}/settings-inventory.json`, JSON.stringify(inventory, null, 1));
const total = inventory.reduce((n, s) => n + s.count, 0);
const md = [`# 지금 화면의 입력 칸 목록 (${new Date().toISOString().slice(0, 10)})`, "", `화면 ${inventory.length}개 · 칸 ${total}개 (접이식 모두 펼친 상태, 같은 칸이 여러 화면에 나오면 중복으로 셈)`, "",
  ...inventory.flatMap((s) => [`## ${s.screen} (${s.count})`, ...s.fields.map((f) => `- [${f.kind}] ${f.label || "(이름 없음)"}${f.section ? ` — ${f.section}` : ""}`), ""]),
  errors.length ? `## 오류\n${errors.map((e) => "- " + e).join("\n")}` : ""].join("\n");
writeFileSync(`${OUT}/settings-inventory.md`, md);
console.log(`화면 ${inventory.length}개, 칸 ${total}개, 오류 ${errors.length}개 → ${OUT}`);
