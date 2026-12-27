// 본체 자동 업데이트(2.8.0)를 진짜 리스의 플러그인 창(샌드박스 iframe·CSP·메시지 다리)에서 돌린다.
//   node tests/e2e/run-coreupdate.mjs                     크로미움, 옆 폴더에 있는 리스 셋(../RisuAI ../PocketRisu ../RisuBard의 origin/main)
//   BROWSER=firefox node tests/e2e/run-coreupdate.mjs     설치된 파이어폭스(빈 프로필, 화면 없이)
//   BROWSER=serve HOST=RisuAI node …                      주소만 띄우고 기다린다(아이폰 사파리에서 직접 연다)
// SHOTS=폴더 를 주면 크로미움에서 Dusk 창을 찍는다. 리스 소스가 옆에 없으면 건너뛴다(라이선스가 달라 저장소에 넣지 않는다).
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createHash, generateKeyPairSync } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { coreMark, coreOf, coreSigner, publicHex } from "../../tools/corefile.mjs";
import { CORE_KEYS } from "../../src/boot/sign.js";
import { packCore } from "../../tools/publish-core.mjs";
import { CORE_BASE } from "../../src/boot/coreupdate.js";

const root = path.resolve(import.meta.dirname, "../.."), dev = process.env.RISU_DIR ?? path.resolve(root, ".."), BROWSER = process.env.BROWSER ?? "chromium";
const HOSTS = (process.env.HOST?.split(",") ?? ["RisuAI", "PocketRisu", "RisuBard"]).filter((h) => fs.existsSync(path.join(dev, h, ".git")));
if (!HOSTS.length) { console.log("건너뜀: 옆 폴더에 리스 소스가 없어요"); process.exit(0); }
// 진짜 열쇠는 쓰지 않는다: 시작점에 적힌 공개 열쇠를 시험용으로 바꿔 끼운다
const newKey = () => { const k = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey, pub = publicHex(k); return { pub, sign: coreSigner({ pem: k.export({ type: "pkcs8", format: "pem" }), keys: [pub] }) }; }, KEY = newKey(), FAKE = newKey();
const V0 = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version, file = fs.readFileSync(path.join(root, "dusk_atelier.js"), "utf8").replaceAll(V0, "2.8.0").replace(CORE_KEYS[0], KEY.pub), base = coreOf(file, "2.8.0");
// 시험용 본체: 같은 본체의 버전만 바꾸거나 일부러 고장 낸 것
const core = (v, head = "") => { const c = base.replaceAll("2.8.0", v); return `${coreMark(v)}globalThis.__probeCore=${JSON.stringify(v)};${head}${c.slice(coreMark(v).length)}`; };
const KINDS = { "2.8.1": () => core("2.8.1"), "2.8.2": () => `${coreMark("2.8.2")}(()=>{ this is broken`, "2.8.3": () => core("2.8.3", "throw new Error('고장');").replace(/[^\x00-\x7f]/g, "?"), "2.8.4": () => core("2.8.4"), "2.8.5": () => core("2.8.5", 'Object.defineProperty(globalThis,"__duskLib",{configurable:true,set(){throw new Error("x")}});'), "2.8.6": () => core("2.8.6"), "2.8.7": () => core("2.8.7") };
if (!file.includes(KEY.pub) || CORE_KEYS.some((k) => file.includes(k))) throw new Error("빌드 파일에서 공개 열쇠를 찾지 못했어요");
const wrap = (code, v) => packCore(`x${code}\n/*dusk-core-end*/\n`, v, v === "2.8.7" ? FAKE.sign : KEY.sign);   // 2.8.7은 남의 열쇠로 서명한 가짜
const entry = async (h) => {
  const src = execFileSync("git", ["-C", path.join(dev, h), "show", "origin/main:src/ts/plugins/apiV3/factory.ts"], { encoding: "utf8", maxBuffer: 1e8 });
  const r = await build({ entryPoints: [path.join(root, "tests/e2e/coreupdate.page.js")], bundle: true, write: false, format: "iife", logLevel: "error", define: { "console.log": "Boolean" }, plugins: [{ name: "risu", setup(b) {
    b.onResolve({ filter: /^risu-factory$/ }, () => ({ path: "f", namespace: "risu" })); b.onLoad({ filter: /.*/, namespace: "risu" }, () => ({ contents: src, loader: "ts" }));
    b.onResolve({ filter: /^uuid$|fastSnapshot/ }, (a) => ({ path: a.path, namespace: "stub" })); b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const v4 = () => crypto.randomUUID(); export const NO_TRANSFERABLES_SYMBOL = Symbol('x');" })); } }] });
  return r.outputFiles[0].text;
};
let page = "", net = {}, done = null;
const cache = {}, publish = (v) => { const { gz, manifest } = (cache[v] ??= wrap(KINDS[v](), v)); net = { ...net, "core.json": Buffer.from(JSON.stringify(manifest)), [manifest.file]: gz }; };
const reset = () => { const { gz, manifest } = (cache["2.8.0"] ??= wrap(base, "2.8.0")); net = { "core.json": Buffer.from(JSON.stringify(manifest)), [manifest.file]: gz }; };
const body = (q) => new Promise((r) => { const b = []; q.on("data", (c) => b.push(c)); q.on("end", () => r(Buffer.concat(b).toString())); });
const server = http.createServer(async (q, s) => {
  const [p, a] = q.url.split("?");
  if (p === "/dusk_atelier.js") { s.setHeader("content-type", "text/javascript"); return s.end(file); }
  if (p === "/page.js") { s.setHeader("content-type", "text/javascript; charset=utf-8"); return s.end(page); }
  if (p === "/publish") { publish(a); return s.end("ok"); }
  if (p === "/result") { const r = JSON.parse(await body(q)); s.end("ok"); return done?.(r); }
  // 허브 대신: 진짜 허브처럼 한 번에 4MB까지, Range를 알아듣는다
  if (p === "/relay") { const { url, range } = JSON.parse(await body(q)), f = url.startsWith(CORE_BASE) ? net[url.slice(CORE_BASE.length).split("?")[0]] : null; if (!f) { s.statusCode = 404; return s.end(); } const m = /bytes=(\d+)-(\d+)/.exec(range ?? ""), b = m ? f.subarray(+m[1], +m[2] + 1) : f; s.statusCode = b.length > 4e6 ? 413 : m ? 206 : 200; s.setHeader("content-type", "application/octet-stream"); return s.end(b.length > 4e6 ? "" : b); }
  reset(); s.setHeader("content-type", "text/html; charset=utf-8"); s.end(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>core</title><body><script src="/page.js"></script>`);
});
await new Promise((r) => server.listen(0, BROWSER === "serve" ? undefined : "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;
let bad = 0;
const wait = (ms) => new Promise((r, no) => { done = r; setTimeout(() => no(new Error("시간 안에 끝나지 않았어요")), ms); });
const say = (h, r) => { console.log(`\n── ${h} · ${/Firefox\/[\d.]+|Version\/[\d.]+ .*Safari|Chrome\/[\d.]+/.exec(r.ua)?.[0] ?? r.ua}`); for (const t of r.T) { if (!t.ok) bad++; console.log(`${t.ok ? "✔" : "✘"} ${t.n}${t.ok ? "" : `  → ${t.x}`}`); } console.log(`  시간(ms): ${JSON.stringify(r.ms)}`); };
for (const h of HOSTS) {
  page = await entry(h);
  if (BROWSER === "serve") { console.log(`${h}: ${url}`); try { say(h, await wait(600e3)); } catch (e) { bad++; console.log(`✘ ${h} ${e.message}`); } continue; }
  if (BROWSER === "firefox") {
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), "dusk-ff-")), p = spawn(process.env.FIREFOX ?? "/Applications/Firefox.app/Contents/MacOS/firefox", ["--headless", "--no-remote", "--profile", prof, url], { stdio: "ignore" });
    try { say(h, await wait(240e3)); } catch (e) { bad++; console.log(`✘ ${h} ${e.message}`); } finally { p.kill(); await new Promise((r) => setTimeout(r, 800)); fs.rmSync(prof, { recursive: true, force: true }); }
    continue;
  }
  const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"), b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1280, height: 860 } }), logs = [];
  pg.on("console", (m) => { if (/본체 업데이트|Refused|violates/.test(m.text())) logs.push(m.text().slice(0, 200)); }); pg.on("pageerror", (e) => logs.push(`오류 ${e.message}`));
  try {
    const w = wait(240e3); await pg.goto(url); say(h, await w); if (process.env.LOGS) console.log(logs.join("\n"));
    // 받아 둔 본체로 켜진 진짜 창에서 업데이트 설정을 열어 본다
    await pg.evaluate(() => window.__open()); const fr = await (await pg.$("iframe")).contentFrame(); await fr.waitForSelector("#dkm", { timeout: 10000 }); await pg.waitForTimeout(1500);
    await fr.evaluate(() => { [...document.querySelectorAll("button")].find((x) => /바로 시작하기/.test(x.textContent) && x.offsetParent)?.click(); }); await pg.waitForTimeout(1800);
    const seen = await fr.evaluate(async () => { const d = document.createElement("button"); d.dataset.fx = "updset"; (document.querySelector("#dkm .scr.on") ?? document.querySelector("#dkm")).append(d); d.click(); d.remove(); await new Promise((r) => setTimeout(r, 1200)); return document.querySelector("#upc")?.innerText.replace(/\s+/g, " ") ?? ""; });
    const good = /^2\.8\.6 /.test(seen) && /최신|확인/.test(seen); if (!good) bad++; console.log(`${good ? "✔" : "✘"} 진짜 창의 업데이트 설정: ${seen}`);
    if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(process.env.SHOTS, `core-${h}.png`) }); }
  } catch (e) { bad++; console.log(`✘ ${h} ${e.message}\n${logs.join("\n")}`); } finally { await b.close(); }
}
server.close(); console.log(bad ? `\n실패 ${bad}` : "\n모두 통과"); process.exit(bad ? 1 : 0);
