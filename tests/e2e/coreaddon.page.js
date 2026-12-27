// run-coreaddon.mjs가 브라우저에 띄우는 시험 화면: 진짜 리스의 플러그인 창(SandboxHost)에 진짜 dusk_atelier.js를 넣고, 처음 설치부터 업데이트·되돌리기·2.8.1에서 넘어오기까지 돌려 본다.
// 결과는 서버로 보낸다(플레이라이트가 없는 브라우저 — 파이어폭스·아이폰 사파리 — 에서도 같은 시험을 돌리려고).
import { SandboxHost } from "risu-factory";
const T = [], ok = (n, c, x = "") => { T.push({ n, ok: !!c, x: c ? "" : String(x) }); document.body.insertAdjacentHTML("beforeend", `<p style="font:14px system-ui;margin:4px 8px;color:${c ? "#0a7d4f" : "#c22"}">${c ? "✔" : "✘"} ${n}${c ? "" : ` → ${x}`}</p>`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), pub = (name) => fetch(`/publish?${name}`).then((r) => r.text());
class Local { constructor(m) { this.m = m; this.__classType = "REMOTE_REQUIRED"; } async getItem(k) { return this.m.get(k) ?? null; } async setItem(k, v) { this.m.set(k, JSON.parse(JSON.stringify(v))); } async removeItem(k) { this.m.delete(k); } }
// 시험에서는 기다리는 시간을 줄인다: 1분마다 보는 것은 0.4초마다, '쓰지 않은 시간'은 __skip만큼 지난 것으로
const HURRY = `{ const si = setInterval, dn = Date.now.bind(Date); globalThis.__skip = 0; globalThis.setInterval = (f, ms, ...a) => si(f, ms === 60000 ? 400 : ms, ...a); Date.now = () => dn() + globalThis.__skip; const st = setTimeout; globalThis.setTimeout = (f, ms, ...a) => st(f, ms === 10000 ? 300 : ms, ...a); }\n`;
const PROBE = `\n;(async () => { for (;;) { const cmd = await risuai.__poll({ s: globalThis.__duskCore?.status?.() ?? null, core: globalThis.__probeCore ?? "", addon: globalThis.__probeAddon ?? "" }); if (cmd) { try { const r = cmd === "check" ? await globalThis.__duskCore.check() : cmd === "revert" ? await globalThis.__duskCore.revert() : cmd === "apply" ? await globalThis.__duskCore.apply() : cmd === "skip" ? (globalThis.__skip += 6 * 60000) : cmd === "trouble" ? document.querySelector("#dusk-trouble")?.innerText ?? "" : cmd === "press" ? document.querySelector("#dusk-trouble .go").click() : null; await risuai.__done(cmd, r); } catch (e) { await risuai.__done(cmd, "오류 " + e.message); } } await new Promise((r) => setTimeout(r, 60)); } })();`;
// 리스 화면 문서: 다른 플러그인 창(iframe)만 진짜로 찾아 주고 나머지는 없는 것으로
class Doc { constructor() { this.__classType = "REMOTE_REQUIRED"; } querySelector(q) { return /iframe/.test(q) && document.querySelector(q) ? new Doc() : null; } querySelectorAll() { return []; } createElement() { return new Proxy(new Doc(), { get: (t, k) => (k in t ? t[k] : typeof k === "string" && k !== "then" ? async () => null : undefined) }); } }
async function main() {
  let code = await (await fetch("/dusk_atelier.js")).text(); const plug = new Map(), local = new Map(), errs = [];
  // 애드온 하나: 코어 안에서도 애드온을 불러올 수 있는지 본다
  local.set("dusk.addon.index", JSON.stringify({ "probe-addon": { version: "1.0.0", sha256: "a".repeat(64), on: true } }));
  local.set("dusk.addon.code.probe-addon", `export async function activate(api, ctx) { globalThis.__probeAddon = "켜짐"; return {}; }`);
  let host = null, last = null, queue = [], waits = new Map(), booted = 0, menu = null, t0 = 0, loads = 0, parts = 0; const asked = [], menus = new Set();
  const api = {
    _getPropertiesForInitialization: () => ({ apiVersion: "3.0", apiVersionCompatibleWith: ["3.0"], list: ["apiVersion", "apiVersionCompatibleWith"] }), _getOldKeys: () => [],
    _getAliases: () => ({ pluginStorage: { getItem: "_g", setItem: "_s", removeItem: "_r", keys: "_k" } }),
    _g: async (k) => plug.get(k) ?? null, _s: async (k, v) => { plug.set(k, v); }, _r: async (k) => { plug.delete(k); }, _k: async () => [...plug.keys()],
    getLocalPluginStorage: () => new Local(local), requestPluginPermission: async (p) => { if (p === "mainDom") asked.push(performance.now()); return p === "mainDom"; }, getRootDocument: async () => new Doc(),
    getDatabase: async () => ({ characters: [], modules: [], plugins: [{ name: "dusk_atelier", displayName: "Dusk Atelier", versionOfPlugin: "2.8.0", version: 3, enabled: true, script: "x" }], personas: [], characterOrder: [] }),
    getCurrentCharacterIndex: async () => -1, getCurrentChatIndex: async () => -1, getRuntimeInfo: () => ({ apiVersion: "3.0", platform: "web", saveMethod: "local" }),
    nativeFetch: async (url, o) => (/duskhub\.duckdns\.org\/api\/get$/.test(url) ? fetch("/relay", { method: "POST", body: o.body }) : new Response("", { status: 404 })),
    registerSetting: async (n, cb) => { if (!booted) booted = performance.now() - t0; menu = cb; const id = `s${++parts}`; menus.add(id); return { id }; }, registerButton: async () => { const id = `b${++parts}`; menus.add(id); return { id }; }, unregisterUIPart: async (id) => { menus.delete(id); },
    showContainer: async () => { frame.style.display = "block"; frame.style.cssText += ";position:fixed;inset:0;width:100%;height:100%;z-index:9"; }, hideContainer: async () => { frame.style.display = "none"; },
    // 포켓리스의 다리는 목록에 있는 기능만 알려 준다 → 진짜 리스에 있는 훅들을 적어 둔다
    ...Object.fromEntries(["addRisuReplacer", "removeRisuReplacer", "addRisuScriptHandler", "removeRisuScriptHandler", "onUnload", "getColorScheme", "getCharacterFromIndex", "getChatFromIndex", "setDatabaseLite"].map((k) => [k, async () => null])),
    loadPlugins: async () => { loads++; setTimeout(run, 0); },
    __poll: async (r) => { last = r; return queue.shift() ?? null; }, __done: async (c, r) => { waits.get(c)?.(r); waits.delete(c); }
  };
  const factory = new Proxy(api, { get: (o, k) => o[k] ?? (typeof k === "string" && !["then", "__classType"].includes(k) ? async () => null : undefined) });
  let frame = null;
  const run = () => { host?.terminate(); last = null; booted = 0; menu = null; menus.clear(); queue = []; frame = document.createElement("iframe"); frame.style.display = "none"; document.body.append(frame); host = new SandboxHost(factory); t0 = performance.now(); host.run(frame, HURRY + code + PROBE); };
  const until = async (f, ms = 30000) => { for (const end = performance.now() + ms; performance.now() < end;) { try { const v = f(); if (v) return v; } catch { /* 아직 */ } await sleep(50); } return null; };
  const cmd = (c, ms = 60000) => new Promise((r) => { waits.set(c, r); queue.push(c); setTimeout(() => r("응답 없음"), ms); });
  const state = () => JSON.parse(local.get("dusk.core.state.v1") ?? "{}"), up = () => until(() => booted && last?.s && last);
  window.__open = () => menu?.(); window.__last = () => last; window.__cmd = cmd; window.__run = run;
  const ms = {};

  // 처음 설치인데 받을 수 없을 때: 메뉴에 자리를 걸고, 열면 까닭과 '다시 받기'가 있다
  run(); await until(() => menu && last?.s?.phase === "error", 30000); ok("받을 수 없으면 리스 메뉴에 안내를 건다", menu && last.s.running === "" && last.s.phase === "error" && menus.size === 2, JSON.stringify(last)); await menu(); let said = await cmd("trouble"); ok("안내에 까닭과 할 일이 있다", /받지 못했어요/.test(said) && /다시 받기/.test(said) && frame.style.display !== "none", said); await window.__shot?.("안내");
  await pub("2.8.0"); t0 = performance.now(); await cmd("press"); let r = await until(() => last?.s.running === "2.8.0" && last, 30000) || last; ok("‘다시 받기’를 누르면 받아서 켠다", r?.s.running === "2.8.0" && r.s.stored, JSON.stringify(last)); ok("코어가 켜지면 안내를 치운다", await until(() => frame.style.display === "none" && menus.size && !menus.has("s1") && !menus.has("b2"), 8000), [...menus].join());
  // 느린 인터넷: 받는 동안 메뉴에 자리가 보이고, 다 받으면 저절로 켜지며 안내가 닫힌다
  const wipe = () => { for (const k of [...local.keys()]) if (/^dusk\.core\./.test(k)) local.delete(k); };
  wipe(); await pub("slow"); run(); await until(() => menu, 9000); await menu?.(); said = await cmd("trouble"); ok("느리면 받는 중이라고 알린다", /받고 있어요/.test(said) && frame.style.display !== "none", said); await window.__shot?.("받는중");
  r = await until(() => last?.s.running === "2.8.0" && last, 20000); ok("다 받으면 저절로 켜지고 안내를 치운다", r?.s.running === "2.8.0" && await until(() => frame.style.display === "none" && !menus.has("s1"), 8000), JSON.stringify(last));
  // 처음 설치: 받아서 바로 켠다
  local.delete("dusk.core.state.v1"); local.delete("dusk.core.code.a"); local.delete("dusk.core.code.b"); run(); r = await up(); ms["처음 설치(받아서 켜기)"] = Math.round(booted);
  ok("처음 설치하면 코어 2.8.0을 받아서 켠다", r?.s.running === "2.8.0" && r.s.stored, JSON.stringify(last)); ok("코어에서 다른 애드온이 켜진다", await until(() => last?.addon === "켜짐", 8000), JSON.stringify(last)); await until(() => state().cur?.ok === true, 15000);
  let c = await cmd("check"); ok("새 버전이 없으면 최신", c?.phase === "latest", JSON.stringify(c));

  await pub("2.8.1"); let t = performance.now(); c = await cmd("check"); ms["2.8.1 받아 저장"] = Math.round(performance.now() - t);
  ok("2.8.1을 받아 두고, 쓰던 2.8.0은 그대로", c?.phase === "pending" && c.running === "2.8.0", JSON.stringify(c)); ms["저장 크기(MB)"] = +((local.get("dusk.core.code.a") ?? local.get("dusk.core.code.b") ?? "").length / 1048576).toFixed(2);
  run(); r = await up(); ms["받아 둔 코어로 켜기"] = Math.round(booted);
  r = await until(() => last?.core && last, 5000) || last;   // 시작점의 상태가 코어 표시보다 먼저 온다
  ok("다시 켜면 2.8.1", r?.s.running === "2.8.1" && r.core === "2.8.1", JSON.stringify(last));
  ok("새 코어에서도 애드온이 켜진다", await until(() => last?.addon === "켜짐", 8000), JSON.stringify(last));
  ok("잘 켜졌다고 적는다", await until(() => state().cur?.ok === true && !state().try, 15000), JSON.stringify(state()));

  await pub("2.8.2"); c = await cmd("check"); ok("고장 난 2.8.2도 받기는 한다", c?.phase === "pending", JSON.stringify(c)); run(); r = await up();
  ok("읽히지 않는 2.8.2는 건너뛰고 2.8.1로", r?.s.running === "2.8.1" && r.addon !== undefined, JSON.stringify(last)); ok("되돌린 것을 알 수 있다", await until(() => last?.s.fell === "2.8.2" || !state().fell, 3000), JSON.stringify(last));
  c = await cmd("check"); ok("고장 난 버전을 다시 받지 않는다", c?.phase === "skipped", JSON.stringify(c));

  await pub("2.8.3"); c = await cmd("check"); run(); r = await up(); ok("켜다가 멈추는 2.8.3: 그 자리에서 2.8.1로 켠다", r?.s.running === "2.8.1", JSON.stringify(last));
  await pub("2.8.4"); c = await cmd("check"); ok("고친 2.8.4를 받는다", c?.phase === "pending" && c.pending === "2.8.4", JSON.stringify(c));
  const before = loads; cmd("apply"); await until(() => loads > before); await sleep(300); r = await up(); ok("‘지금 바꾸기’로 새로고침 없이 2.8.4", loads === before + 1 && r?.s.running === "2.8.4", JSON.stringify(last)); await until(() => state().cur?.ok === true, 15000);
  c = await cmd("revert"); run(); r = await up(); ok(`되돌리면 앞 버전(${c})으로`, c === "2.8.1" && r?.s.running === "2.8.1", `${c} ${JSON.stringify(last)}`);

  await pub("2.8.5"); await cmd("check"); const l5 = loads; run(); await until(() => loads >= l5 + 2, 20000); r = await until(() => booted && last?.s?.fell === "2.8.5" && last, 15000) || last; await sleep(600); r = await up();
  ok("켜졌다가 오류가 나는 2.8.5: 새로고침 없이 스스로 앞 버전으로", loads === l5 + 2 && r?.s.running === "2.8.1", `${loads - l5} ${JSON.stringify(last)}`);
  await pub("2.8.6"); c = await cmd("check"); const l6 = loads; /* 켤 때마다 한 번 하는 확인(main.js hostSeen, 켜진 뒤 4초)이 지나간 다음부터 센다 */ await until(() => asked.some((x) => x > t0), 15000); await sleep(300); const asks = asked.length, other = document.createElement("iframe"); other.style.display = "block"; document.body.append(other);
  await sleep(1500); ok("방금 썼으면 저절로 바꾸지 않는다", loads === l6 && c?.phase === "pending", JSON.stringify(c)); await cmd("skip"); await sleep(1500); ok("다른 플러그인 창이 떠 있으면 기다린다", loads === l6, loads - l6);
  ok("쓰지 않는 틈을 볼 때 권한을 새로 묻지 않는다", asked.length === asks, asked.length - asks);
  other.style.display = "none"; await sleep(900); if (loads === l6) { cmd("skip"); await until(() => loads > l6, 8000); } other.remove(); await sleep(300); r = await up(); ok("쓰지 않는 틈에 새로고침 없이 2.8.6으로", loads === l6 + 1 && r?.s.running === "2.8.6" && r.s.fresh, `${loads - l6} ${JSON.stringify(last)}`);
  await pub("2.8.7"); t = performance.now(); c = await cmd("check"); ms["가짜 알아보기"] = Math.round(performance.now() - t);
  ok("남의 열쇠로 서명한 2.8.7은 받지 않는다", c?.phase === "error" && /확인하지 못해서/.test(c.error) && c.pending === "" && c.running === "2.8.6", JSON.stringify(c));
  await pub("2.8.6"); c = await cmd("check"); ok("진짜로 돌아오면 다시 최신", c?.phase === "latest", JSON.stringify(c));

  // 2.8.1을 쓰던 기기: + 를 누르라는 안내가 뜨고, 누르면(설치 파일이 바뀌면) 새 코어를 받아서 켠다. 받을 수 없으면 쓰던 것으로 켠다
  const old = await (await fetch("/old.js")).text();
  if (old) {
    for (const online of [false, true]) {
      for (const k of [...local.keys()]) if (/^dusk\.core\./.test(k)) local.delete(k); await pub("old"); code = old; run(); r = await up(); c = await cmd("check");
      ok(`2.8.1: 직접 받아야 한다고 알린다${online ? "" : " (한 번 더)"}`, r?.s.running === "2.8.1" && c?.phase === "reinstall" && c.latest === __V0__, JSON.stringify(c));
      // 2.8.1이 스스로 받아 둔 본체로 돌던 기기처럼: 지금 본체를 저장 자리에 넣어 둔다
      if (!online) { const src = old.slice(old.indexOf("/*dusk-core 2.8.1*/"), old.indexOf("/*dusk-core-end*/")).trimEnd(), gz = new Uint8Array(await new Response(new Blob([src]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); let t = ""; for (let i = 0; i < gz.length; i += 0x8000) t += String.fromCharCode(...gz.subarray(i, i + 0x8000)); local.set("dusk.core.code.a", btoa(t)); local.set("dusk.core.state.v1", JSON.stringify({ auto: true, cur: { version: "2.8.1", sha256: "a".repeat(64), slot: "a", size: src.length, ok: true } })); await pub("none"); }
      code = await (await fetch("/real.js")).text(); run(); r = await up();
      ok(online ? `+ 를 누르면 코어 ${__V0__}을 받아서 바로 켠다` : "+ 를 눌렀는데 받을 수 없으면 쓰던 2.8.1로 켠다", r?.s.running === (online ? __V0__ : "2.8.1") && r.s.loader === 2, JSON.stringify(last));
      ok("그대로 애드온도 켜진다", await until(() => last?.addon === "켜짐", 8000), JSON.stringify(last));
      if (!online) { await pub("old"); c = await cmd("check"); run(); r = await up(); ok(`나중에 받아지면 ${__V0__}으로 이어진다`, c?.phase === "pending" && r?.s.running === __V0__, JSON.stringify(c)); }
    }
  }
  return { T, ms, ua: navigator.userAgent, errs };
}
const fin = (r) => fetch("/result", { method: "POST", body: JSON.stringify(r) }).then(() => { window.__finished = r; });
main().then(fin, (e) => fin({ T: [...T, { n: "끝까지 돌기", ok: false, x: String(e?.stack ?? e) }], ms: {}, ua: navigator.userAgent }));
