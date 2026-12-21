// 12-21 위젯 홈 미리보기: 진짜 위젯 홈(src/widgethome)을 가짜 리스 api로 띄운다. 위 막대에서 디자인(새 'Dusk 홈'/원래 '남색')을 바꿔 본다.
// 실행: node tools/wh-preview.mjs <출력 폴더>
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { DRAFT_CSS } from "./wh-drafts.mjs";
const OUT = process.argv[2] ?? "tools/wh-preview/out";
fs.mkdirSync(OUT, { recursive: true });
const r = await build({ entryPoints: ["tests/e2e/widgethome.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", minify: true, logLevel: "error", define: { __VERSION__: '"preview"', __CHANGELOG__: '""' }, alias: { fflate: path.resolve("src/vendor/fflate.js") } });
fs.writeFileSync(path.join(OUT, "app.js"), r.outputFiles[0].text);
fs.writeFileSync(path.join(OUT, "index.html"), `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dusk 위젯 홈 미리보기</title>
<style>html,body{margin:0;background:#0f0f11}#bar{position:fixed;left:8px;right:8px;bottom:8px;flex-wrap:wrap;width:max-content;max-width:calc(100vw - 16px);box-sizing:border-box;z-index:2147483647;display:flex;gap:6px;padding:6px;border-radius:999px;background:#18181bcc;font:12px system-ui}#bar button{border:1px solid #3a3a40;background:#232328;color:#e8e8ea;border-radius:999px;padding:4px 10px;cursor:pointer}#bar button.on{background:#ff8a6b;color:#111}</style></head><body>
<div id="bar"><button data-s="home" data-l="1" class="on">새 디자인 · 밝은 테마</button><button data-s="home">새 디자인 · 어두운 테마</button><button data-s="navy">원래(남색)</button><button data-s="intro">안내 다시</button></div>
<script src="app.js"></script><script>(async () => {
  const api = makeApi({ localStorage: true });
  const chars = [{ chaId: "c1", name: "시로코", desc: "아비도스 학생", chats: [{ message: [{ role: "char", data: "오늘은 어디 가?" }], lastDate: Date.now() - 36e5 }] }, { chaId: "c2", name: "호시노", desc: "아비도스 선배", chats: [{ message: [{ role: "user", data: "선배, 일어나요" }], lastDate: Date.now() - 864e5 }] }];
  api.getDatabase = async () => ({ characters: chars });
  api.getCharacterFromIndex = async (i) => chars[i] ?? null;
  const wh = makeWH(api); await wh.set(true); await wh.open();
  const sr = () => document.querySelector("[data-dusk-widgethome]").shadowRoot;
  { const st = document.createElement("style"); st.textContent = ${JSON.stringify(DRAFT_CSS)}; sr().appendChild(st); }
  document.getElementById("bar").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.s === "intro") { localStorage.removeItem("dusk:wh-intro-done"); sr().querySelector(".wh-intro").hidden = false; return; } sr().querySelector(".app").dataset.surface = b.dataset.s; sr().querySelector(".app").classList.toggle("pv-light", b.dataset.l === "1"); for (const x of document.querySelectorAll("#bar button")) x.classList.toggle("on", x === b); };
  { const fit = () => document.querySelector("[data-dusk-widgethome]")?.style.setProperty("--pv-bar", (document.getElementById("bar").offsetHeight + 12) + "px"); fit(); addEventListener("resize", fit); }
  sr().querySelector(".app").classList.add("pv-light");
  window.__whReady = true;
})();</script></body></html>`);
console.log(`위젯 홈 미리보기: ${OUT}/index.html`);
