// 12-15 캐시 토글 연동(사용자 결정): 자동 맞춤을 켜면 캐시 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로를 같이 켜고, 그중 하나를 끄면 자동 맞춤도 끈다. '바뀐 줄만(시험)'은 없앰
// node tests/e2e/run-cache-toggles.mjs   (PW_DIR·PW_EXE·ESB로 playwright·브라우저·esbuild 위치를 바꿀 수 있음)
import { createRequire } from "node:module";
const { build } = await import(process.env.ESB ?? "/opt/npm-tools/node_modules/esbuild/lib/main.js");
const { chromium } = createRequire(process.env.PW_DIR ?? "/opt/npm-tools/node_modules/")("playwright");
const entry = `import { cacheFitRow, appendRow, fixedFrontRow, liftPostRow, autoFitRow } from "${process.cwd()}/src/ui/screens/memory/guidesui.js";
window.run = async () => {
  const idx = { settings: { inject: { appendCache: false, fixedFront: false, liftPost: false, autoFit: false } } }; let fit = false; const toasts = [];
  const ctx = { toast: (m) => toasts.push(m), memory: { cacheView: { fitOn: () => fit, setFit: async (v) => { fit = v; } }, store: { updateIndex: async (fn) => fn(idx) } } };
  const save = async (fn) => fn(idx.settings), box = document.createElement("div"); document.body.append(box);
  box.append(cacheFitRow(ctx), autoFitRow(idx, save, ctx), appendRow(idx, save, ctx), fixedFrontRow(idx, save, ctx), liftPostRow(idx, save, ctx));
  const sw = (k) => box.querySelector('[data-ckey="' + k + '"]'), ui = () => ["fit", "autoFit", "append", "fixedFront", "liftPost"].map((k) => sw(k).getAttribute("aria-checked")).join(","), wait = () => new Promise((r) => setTimeout(r, 30));
  const out = {}; sw("autoFit").click(); await wait(); out.on = { ui: ui(), s: { ...idx.settings.inject }, fit };
  sw("fixedFront").click(); await wait(); out.dep = { ui: ui(), s: { ...idx.settings.inject } };
  sw("autoFit").click(); await wait(); sw("fit").click(); await wait(); out.fitOff = { ui: ui(), s: { ...idx.settings.inject }, fit }; out.toasts = toasts; return out;
};`;
const r = await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"t"', __CHANGELOG__: '""' } });
const b = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {}), p = await b.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.setContent("<body></body>"); await p.addScriptTag({ content: r.outputFiles[0].text }); const o = await p.evaluate(() => window.run()); await b.close();
const res = [], ok = (n, c, x = "") => { res.push(c); console.log((c ? "✔ " : "✘ ") + n + (c ? "" : "  → " + x)); };
ok("자동 맞춤을 켜면 필요한 넷이 같이 켜짐(화면·저장)", o.on.ui === "true,true,true,true,true" && o.on.fit && o.on.s.appendCache && o.on.s.fixedFront && o.on.s.liftPost && o.on.s.autoFit, JSON.stringify(o.on));
ok("필요한 것 하나를 끄면 자동 맞춤도 꺼지고 알림", o.dep.ui === "true,false,true,false,true" && !o.dep.s.autoFit && o.toasts.some((t) => /같이 껐어요/.test(t)), JSON.stringify(o.dep));
ok("캐시 맞춤을 끄면 자동 맞춤도 꺼짐", o.fitOff.ui.startsWith("false,false") && !o.fitOff.fit && !o.fitOff.s.autoFit, JSON.stringify(o.fitOff));
ok("오류 없음", !errs.length, errs.join(" | "));
if (res.includes(false)) process.exit(1);
