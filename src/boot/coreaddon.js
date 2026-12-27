// 코어 애드온을 켜는 시작점(2.8.2). 리스에 설치되는 파일에는 이것만 들어 있고, Dusk의 기능은 모두 코어 애드온(addons/core.js)에 있다.
// 코어도 다른 애드온처럼 애드온 목록(addons.json)에서 받아 플러그인 저장소에 두고 같은 iframe에서 import(blob:)로 켠다. 다른 점은 셋:
// 끌 수 없고, 우리 열쇠로 서명한 것만 켜며, 다른 애드온을 관리하는 코드가 코어 안에 있어서 코어만은 여기서 받는다.
// (2.8.0~2.8.1은 설치 파일에 본체가 통째로 들어 있고 따로 만든 통로(core 브랜치)로 갈아 끼웠다. 그 통로는 이제 설치 파일을 바꾸라고 알리는 데만 쓴다: tools/publish-bridge.mjs)
//
// 지키는 것
// - 시작점은 코어와 따로 돈다: 새 코어가 고장 나도 그다음 고친 버전을 받을 수 있어야 한다. 그래서 받기·되돌리기는 모두 여기 있고 코어는 부탁만 한다.
// - 목록은 우리 열쇠로 서명한 것만 믿고(sign.js), 받은 것은 그 목록의 sha256과 맞을 때만 켠다. 목록에서는 파일 '이름'만 읽고 주소는 여기서 만든다(목록이 다른 곳을 가리킬 수 없게).
// - 지금 켜진 코어의 자리에는 쓰지 않는다. 두 자리(a·b)를 번갈아 쓰고, 다 쓰고 다시 읽어 본 뒤에만 상태를 바꾼다.
// - 새 코어는 한 번 제대로 켜질 때까지 '시험 중'이다. 켜지지 않으면 앞 버전으로 물러나고, 물러날 곳도 없으면 되풀이해 켜지 않고 알린다(trouble.js).
//
// 이 파일은 리스의 + 버튼으로만 바뀐다. 시작점(src/boot/)이 바뀌면 SHELL_VERSION을 그때의 버전으로 올린다(그래야 + 버튼이 뜬다. release.mjs가 확인한다).
// 새 코어가 옛 시작점에서 돌 수 없을 때만 LOADER도 올린다 → 옛 시작점은 그 코어를 받지 않고 + 를 눌러 달라고 알린다.
import { sha256 } from "../engine/hash.js";
import { safeGet } from "../data/safeget.js";
import { gunzipSync } from "../vendor/fflate.js";
import { cmpVer } from "../engine/addons.js";
import { CORE_KEYS, signedBy } from "./sign.js";

export const LOADER = 2;
export const SHELL_VERSION = "2.8.2";   // 리스에 보이는 버전(//@version)
const REPO = "Pyser08/Dusk-Atelier", BRANCH = "addons";
export const LIST_URL = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/addons/addons.json`;   // 다른 애드온과 같은 목록(data/addons.js ADDON_MANIFEST_URL)
export const CORE_BASE = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/addons/dist/`;
const CDN = `https://cdn.jsdelivr.net/gh/${REPO}@${BRANCH}/addons/`;   // 허브로 받지 못할 때: 같은 내용을 글자로 담은 모듈
const FLOOR = "2.7.99";   // 이보다 옛 코어는 켜지 않는다. 2.8.0~2.8.1이 받아 둔 본체는 켤 수 있어서, 넘어온 사람은 그것으로 바로 켜고 새 코어를 받는다
export const STATE_KEY = "dusk.core.state.v1";
export const slotKey = (s) => `dusk.core.code.${s}`;
const VER = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, HEX = /^[0-9a-f]{64}$/, SIG = /^[0-9a-f]{128}$/, FILE = /^core-\d+\.\d+\.\d+-[0-9a-f]{12}\.gz$/;
const CHECK_EVERY = 3600e3, SOON_EVERY = 10 * 60e3, FIRST_CHECK = 8e3, SETTLE = 3e3;
const PIECE = 3e6;   // 허브 대신 받기는 한 번에 4MB까지 준다
const MAX_CORE = 40e6;   // 풀었을 때의 한도(잘못된 목록으로 램을 다 쓰지 않게)
const AGAIN = 1500;   // 켜다가 오류가 난 새 코어를 다시 켜 보기까지
const FIRST_WAITS = [3e3, 10e3], AGAIN_FIRST = 5 * 60e3;   // 켤 코어가 하나도 없을 때 다시 받아 보는 틈. 세 번 안 되면 알리고 5분마다
const NEW_WAIT = 15e3;   // 시작점만 새것이고 받아 둔 코어가 그보다 옛것일 때(+ 를 막 누른 뒤) 새 코어를 기다려 주는 시간
const SHOW_AFTER = 4e3;   // 처음 받는 일이 이보다 길어지면 메뉴에 '받고 있어요'를 건다(느린 인터넷에서 설치가 안 된 줄 알지 않게)
const TRIES = 3, FAILS = 2;   // 말없이 멈춘 시작 3번, 오류를 낸 시작 2번이면 그 버전을 건너뛴다(한 번은 잠깐의 저장소 오류일 수 있다)

export const coreMark = (v) => `/*dusk-core ${v}*/`;

// ── 순수한 부분(시험: tests/coreaddon.test.js) ──
/** 애드온 목록 글 → 코어 줄. 모양이 하나라도 다르면 null */
export function parseCoreEntry(text) {
  let m; try { m = JSON.parse(text)?.core; } catch { return null; }
  const int = (v, max) => Number.isInteger(v) && v > 0 && v <= max;
  if (!m || !VER.test(m.version) || !HEX.test(m.sha256) || !FILE.test(m.file) || !int(m.size, MAX_CORE) || !int(m.gz, MAX_CORE) || !int(m.loader, 1e6) || !SIG.test(m.sig)) return null;
  if (m.file !== `core-${m.version}-${m.sha256.slice(0, 12)}.gz`) return null;
  return { version: m.version, sha256: m.sha256, file: m.file, size: m.size, gz: m.gz, loader: m.loader, sig: m.sig };
}
const entry = (e) => (e && VER.test(e.version) && HEX.test(e.sha256) && (e.slot === "a" || e.slot === "b") ? { version: e.version, sha256: e.sha256, slot: e.slot, size: e.size | 0, ok: e.ok === true } : null);
export function normState(raw) {
  let s = raw; if (typeof s === "string") { try { s = JSON.parse(s); } catch { s = null; } }
  s = s && typeof s === "object" ? s : {};
  const bad = {}; for (const [v, why] of Object.entries(s.bad ?? {})) if (VER.test(v)) bad[v] = why === "user" ? "user" : "crash";
  const t = s.try && VER.test(s.try.version) ? { version: s.try.version, n: s.try.n | 0, fails: s.try.fails | 0 } : null;
  return { auto: s.auto !== false, cur: entry(s.cur), prev: entry(s.prev), bad, try: t, fell: s.fell && VER.test(s.fell.from) ? { from: s.fell.from } : null };
}
/** 켤 차례: 받아 둔 것 중 건너뛰기로 하지 않은 것. 비면 새로 받아야 한다 */
export const bootOrder = (st) => [st.cur, st.prev].filter((e) => e && cmpVer(e.version, FLOOR) > 0 && !st.bad[e.version]);
/** 시험 중인 코어가 거듭 켜지지 않았으면 건너뛰기로 적는다. 바뀌었으면 true */
export function judgeTries(st) {
  const t = st.try;
  if (!t || (t.n < TRIES && t.fails < FAILS)) return false;
  st.bad[t.version] = "crash"; st.fell = { from: t.version }; st.try = null;
  return true;
}
/** 새 코어가 켜지지 않을 때 물러날 것: 켜져 본 적 있고 건너뛰기로 하지 않은 가장 새로운 것 */
export const fallback = (st) => [st.cur, st.prev].filter((e) => e?.ok && !st.bad[e.version]).sort((a, b) => cmpVer(b.version, a.version))[0] ?? null;
/** 새로 받은 코어를 쓸 자리: 물러날 것이 있는 자리만 피한다 */
export const freeSlot = (st) => (fallback(st)?.slot === "a" ? "b" : "a");
export function placeNew(st, man, slot) {
  st.prev = fallback(st); st.cur = { version: man.version, sha256: man.sha256, slot, size: man.size, ok: false };
  st.try = null; delete st.bad[man.version];
  return st;
}

// ── 저장 모양: gzip을 base64 글자로(리스바드 저장소는 JSON이라 바이트를 그대로 못 담는다) ──
export function toB64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
export function fromB64(t) { const s = atob(t), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }
export async function gunzip(bytes) {
  if (typeof DecompressionStream === "function") {
    try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()); } catch { /* 아래로: 정말 깨졌으면 여기서도 오류가 난다 */ }
  }
  return gunzipSync(bytes);
}
async function bytesOf(res) {
  if (typeof res?.arrayBuffer === "function") return new Uint8Array(await res.arrayBuffer());
  const b = res?.body ?? res?.data;
  if (b instanceof Uint8Array) return b;
  if (b instanceof ArrayBuffer) return new Uint8Array(b);
  throw new Error("받은 파일을 읽지 못했어요");
}
// 받은 코어는 blob 모듈이라, 그 안에서 다시 import하는 것(애드온)이 브라우저에 따라 막힐 수 있다 → 불러오기는 늘 인라인 스크립트인 시작점이 한다(코어는 __duskCore.load로 부탁)
export const importUrl = (url) => import(/* webpackIgnore: true */ url);
const moduleText = async (url) => { const m = await importUrl(url); return typeof m?.default === "string" ? m.default : ""; };
export async function importCore(code, version) {
  const url = URL.createObjectURL(new Blob([code, `\n//# sourceURL=dusk-core-${version}.js`], { type: "text/javascript" }));
  try { await importUrl(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
// 플러그인 창은 바깥 접속이 모두 막혀 있다(세 리스 모두 connect-src 'none') → 직접 받기는 해 보지 않는다(콘솔에 오류만 남는다)
const viaHub = (host, url, o) => safeGet(host, url, { ...o, direct: null });
const usable = (s) => s && typeof s.getItem === "function" && typeof s.setItem === "function";
async function storeOf(host) {
  try { const s = await host.getLocalPluginStorage?.(); if (usable(s)) return s; } catch { /* 아래로 */ }
  return usable(host.pluginStorage) ? host.pluginStorage : null;
}

export function createCoreAddon(host, { importer = importCore, get = viaHub, asModule = moduleText, hasher = sha256, keys = CORE_KEYS, shell = SHELL_VERSION, trouble = null, timers = globalThis, now = () => Date.now(), hidden = () => typeof document !== "undefined" && document.hidden, log = (...m) => console.log("[Dusk Atelier] 코어 애드온:", ...m) } = {}) {
  const wait = (ms) => new Promise((r) => timers.setTimeout(r, ms));
  // 모듈 불러오기는 스스로 끝나는 시간이 없다. 답이 없으면 다음 확인까지 모두 막히므로 끊는다
  const within = (p, ms) => Promise.race([Promise.resolve(p), wait(ms).then(() => { throw new Error("응답이 없어요"); })]);
  let storeP = null, running = "", loose = null, latest = null, phase = "idle", error = "", checkedAt = 0, busy = null, view = normState(null), stored = false, fresh = false;
  const S = async () => { const s = await (storeP ??= storeOf(host)); if (!s) throw new Error("저장할 곳이 없어요"); return s; };
  // 웹·모바일 리스는 막 켰을 때 저장소 읽기가 잠깐 실패한다(신고 #200)
  const read = async (k) => { for (let i = 0; ; i++) { try { return await (await S()).getItem(k); } catch (e) { if (i >= 2) throw e; await wait(i ? 1200 : 400); } } };
  const load = async () => (view = normState(await read(STATE_KEY)));
  const save = async (st) => { await (await S()).setItem(STATE_KEY, JSON.stringify(st)); view = st; };
  // 상태 고치기는 줄을 세우고 늘 저장된 최신 값에서 시작한다(두 탭·두 기기가 한 저장소를 쓴다)
  let line = Promise.resolve();
  const edit = (fn) => { const run = line.then(async () => { const st = await load(), r = await fn(st); await save(st); return r; }); line = run.catch(() => {}); return run; };
  const listeners = new Set();
  const emit = () => { const s = status(); for (const f of [...listeners]) try { f(s); } catch { /* 화면 오류는 무시 */ } };
  const set = (p, err = "") => { phase = p; error = err; emit(); };

  const readSlot = async (e) => {
    const t = await read(slotKey(e.slot)), broken = (m) => Object.assign(new Error(m), { broken: true });
    if (typeof t !== "string" || !t) throw broken("저장된 코어가 없어요");
    let code; try { code = new TextDecoder().decode(await gunzip(fromB64(t))); } catch { throw broken("저장된 코어가 깨졌어요"); }
    // 다른 탭이 같은 자리에 다른 버전을 썼을 수 있다 → 코어 맨 앞의 버전 표시(tools/build.mjs)와 견준다
    if (code.length !== e.size || !code.startsWith(coreMark(e.version))) throw broken("저장된 코어가 달라요");
    return code;
  };

  // ── 켜기 ──
  /** 받아 둔 것을 차례로 켜 본다. 켠 버전, 하나도 못 켰으면 빈 글자 */
  async function runStored() {
    let st; try { st = await load(); } catch (e) { log(`저장소를 읽지 못했어요 ${e?.message ?? e}`); return ""; }
    if (judgeTries(st)) { log(`v${st.fell.from}이(가) 거듭 켜지지 않아 건너뛰어요`); await save(st).catch(() => {}); }
    for (const e of bootOrder(st)) {
      try {
        // 아직 켜져 본 적 없는 코어만 횟수를 적는다. 적을 수 없으면 멈춤을 알아챌 수 없으니 켜지 않는다
        if (!e.ok) { st.try = st.try?.version === e.version ? { ...st.try, n: st.try.n + 1 } : { version: e.version, n: 1, fails: 0 }; await save(st); }
        const code = await readSlot(e);
        running = e.version; stored = true; fresh = !e.ok && e === st.cur && !!st.prev;   // 처음 설치한 것은 '바뀌었어요'라고 알리지 않는다
        await importer(code, e.version);
        log(`v${e.version}로 켰어요`);
        return e.version;
      } catch (err) {
        running = ""; stored = fresh = false;
        log(`v${e.version}을(를) 켜지 못했어요 ${err?.message ?? err}`);
        // 깨진 것은 지워서 다시 받게 하고, 읽히지도 않는 코드는 바로 건너뛴다. 나머지(잠깐의 저장소 오류 등)는 다음에 다시 켜 본다
        if (err?.broken) { for (const k of ["cur", "prev"]) if (st[k] === e) st[k] = null; st.try = null; await save(st).catch(() => {}); }
        else if (err instanceof SyntaxError) { st.bad[e.version] = "crash"; st.fell = { from: e.version }; st.try = null; await save(st).catch(() => {}); }
      }
    }
    return "";
  }
  /** 저장하지 못한 코어는 이번만 그대로 켠다(다음에 켤 때 다시 받는다) */
  async function runLoose() {
    const { m, gz } = loose; loose = null;
    const code = new TextDecoder().decode(await gunzip(gz)); running = m.version; stored = fresh = false;
    try { await importer(code, m.version); log(`v${m.version}을(를) 저장하지 못해 이번만 켰어요`); return m.version; }
    catch (e) { running = ""; log(`v${m.version}을(를) 켜지 못했어요 ${e?.message ?? e}`); return ""; }
  }
  // 켤 코어가 없다(처음 설치했거나 모두 고장 남) → 받아서 켠다. 고장 난 것으로 적힌 버전은 사용자가 '다시 받기'를 누를 때만 다시 켜 본다
  async function getAndRun(want) {
    const s = await check({ want, first: true });
    return loose ? runLoose() : s.phase === "pending" ? runStored() : "";
  }
  let booting = null;
  const boot = () => (booting ??= (async () => {
    // + 를 눌러 시작점을 새로 깔았는데 받아 둔 코어가 옛것이면 새 코어부터 받아 본다(눌렀는데 그대로면 고장 난 줄 안다). 늦거나 못 받으면 있던 것으로 켠다
    const had = await load().then((st) => bootOrder(st)[0]?.version ?? "", () => "");
    if (had && cmpVer(had, shell) < 0) await Promise.race([check({ first: true }), wait(NEW_WAIT)]).catch(() => {});
    let v = await runStored(), told = false;
    if (!v) timers.setTimeout(() => { if (!told) trouble?.show({ phase: "downloading" }); }, SHOW_AFTER);
    for (let i = 0; !v; i++) {
      v = await getAndRun(false); if (v) break;
      if (i < FIRST_WAITS.length && phase === "error") { await wait(FIRST_WAITS[i]); continue; }
      told = true;
      // 알리고 기다린다: 5분이 지나거나 사용자가 '다시 받기'를 누를 때까지
      const again = await Promise.race([wait(AGAIN_FIRST), Promise.resolve(trouble?.show({ phase: phase === "pending" && view.bad[latest?.version] ? "skipped" : phase, error, version: latest?.version ?? "" })).then((x) => x || new Promise(() => {}))]);
      if (again === "retry") v = await getAndRun(true);
    }
    told = true;
    // 방금 받은 것으로 켰으면 더 바꿀 것이 없다(그대로 두면 '새 버전을 받아 뒀어요'가 남는다)
    if (phase === "pending" && !status().pending) set("latest");
    await trouble?.hide?.(); schedule(); return v;
  })());
  // 코어가 부른다: 다 켜졌다 / 켜다가 오류가 났다
  const ready = () => { if (stored) timers.setTimeout(() => { edit((st) => { const e = [st.cur, st.prev].find((x) => x?.version === running); if (e) e.ok = true; if (st.try?.version === running) st.try = null; }).catch(() => {}); }, SETTLE); };
  // 아직 시험 중인 코어가 오류를 냈으면 새로고침을 기다리지 않고 다시 켠다: 한 번은 더 해 보고, 두 번째면 앞 버전으로 돌아온다. 횟수를 적지 못했으면 하지 않는다(끝없이 되풀이하지 않게)
  const failed = () => { if (!stored) return Promise.resolve(false); return edit((st) => { if (st.try?.version !== running) return false; st.try.fails++; return true; }).then(async (again) => { if (!again) return false; await wait(AGAIN); await host.loadPlugins(); return true; }).catch(() => false); };

  // ── 받기 ──
  async function manifest() {
    const t = Math.floor(now() / 60e3), r = await Promise.resolve(get(host, `${LIST_URL}?t=${t}`)).catch(() => null), got = r && r.status >= 200 && r.status < 300;
    const m = (got ? parseCoreEntry(await r.text()) : null) ?? parseCoreEntry(await within(asModule(`${CDN}addons.json.mjs?t=${t}`), 60e3).catch(() => ""));
    if (!m) throw new Error(got ? "애드온 목록에서 코어를 찾지 못했어요" : "애드온 목록을 받지 못했어요");
    if (!(await signedBy(m, keys))) throw new Error("Dusk가 올린 파일인지 확인하지 못해서 받지 않았어요");
    return m;
  }
  async function viaPieces(m) {
    const url = CORE_BASE + m.file, parts = new Uint8Array(m.gz);
    for (let at = 0; at < m.gz; at += PIECE) {
      const end = Math.min(at + PIECE, m.gz), whole = m.gz <= PIECE;
      const r = await get(host, url, { ms: 120e3, ...(whole ? {} : { range: `bytes=${at}-${end - 1}` }) });
      if (!r || !(r.status >= 200 && r.status < 300)) throw new Error("코어를 받지 못했어요");
      let b = await bytesOf(r);
      if (!whole && b.length === m.gz) { parts.set(b); break; }   // 나눠 달라는 부탁을 모르는 곳은 통째로 준다
      if (b.length !== end - at) throw new Error("받은 파일의 크기가 달라요");
      parts.set(b, at);
    }
    return parts;
  }
  async function download(m) {
    const same = async (gz) => { const plain = await gunzip(gz); if (plain.length !== m.size || (await hasher(plain)) !== m.sha256) throw new Error("받은 파일이 목록과 달라요"); return gz; };
    try { return await same(await viaPieces(m)); }
    catch (e) { try { return await same(fromB64(await within(asModule(`${CDN}dist/${m.file.replace(/\.gz$/, ".mjs")}`), 180e3))); } catch { throw e; } }
  }
  // want: 자동으로 받기를 꺼 두었어도 받는다(사용자가 '받기'를 눌렀을 때). 건너뛰기로 한 버전도 다시 받는다
  // first: 켤 코어가 하나도 없다. 자동을 꺼 두었어도 받고, 저장하지 못해도 이번만 켤 수 있게 넘긴다
  function check({ want = false, first = false } = {}) {
    if (busy) return want ? busy.then(() => check({ want, first })) : busy;
    checkedAt = now();
    busy = (async () => {
      set("checking");
      try {
        const st = await load().catch((e) => { if (!first) throw e; return normState(null); }), m = await manifest(); latest = m;
        const have = bootOrder(st)[0]?.version;
        if (cmpVer(m.version, running) <= 0) set(have && cmpVer(have, running) > 0 ? "pending" : "latest");
        else if (m.loader > LOADER) set("reinstall");
        else if (have === m.version) set("pending");
        else if (st.bad[m.version] && !want && !(first && st.bad[m.version] === "user")) set("skipped");
        else if (!st.auto && !want && !first) set("available");
        else {
          set("downloading");
          const gz = await download(m);
          const put = edit(async (s) => {
            if (bootOrder(s)[0]?.version === m.version) return;   // 다른 탭이 먼저 받았다
            const slot = freeSlot(s);
            // 그 자리에 있던 것은 곧 덮인다 → 쓰다가 멈춰도 상태가 반쯤 쓴 것을 가리키지 않게 먼저 비운다
            if (s.cur?.slot === slot) s.cur = null; if (s.prev?.slot === slot) s.prev = null; await save(s);
            try { await (await S()).setItem(slotKey(slot), toB64(gz)); await readSlot({ version: m.version, slot, size: m.size }); }
            catch { throw new Error("기기 저장 공간이 부족해서 저장하지 못했어요"); }
            placeNew(s, m, slot);
          });
          if (first) await put.catch(() => { loose = { m, gz }; }); else await put;
          log(first ? `v${m.version}을(를) 받았어요` : `v${m.version}을(를) 받아 뒀어요. 다음에 켤 때 바뀌어요`);
          set("pending");
        }
      } catch (e) { set("error", String(e?.message ?? e)); log(error); }
      return status();
    })().finally(() => { busy = null; });
    return busy;
  }
  const quiet = () => { if (!hidden()) check().catch(() => {}); };
  const checkSoon = () => (now() - checkedAt >= SOON_EVERY ? check() : Promise.resolve(status()));
  let started = false;
  function schedule() {
    if (started) return; started = true;
    timers.setTimeout(quiet, FIRST_CHECK);
    timers.setInterval(quiet, CHECK_EVERY)?.unref?.();
    // 이제 켜지 않는 옛 코어는 쓸 일이 없다 → 자리를 비운다
    timers.setTimeout(() => {
      const old = (e) => e && cmpVer(e.version, FLOOR) <= 0;
      if (!old(view.cur) && !old(view.prev)) return;
      edit(async (st) => { const s = await S(); for (const k of ["cur", "prev"]) if (old(st[k])) { await s.removeItem?.(slotKey(st[k].slot)); st[k] = null; } }).catch(() => {});
    }, FIRST_CHECK * 2);
  }

  // 지금 켜진 코어에서 물러나면 켜질 버전. 물러날 곳이 없으면 빈 글자
  const backTo = (st = view) => (stored ? bootOrder(st).find((e) => e.version !== running && cmpVer(e.version, running) < 0)?.version ?? "" : "");
  const status = () => { const order = bootOrder(view); return { v: 1, loader: LOADER, shell, running, stored, fresh, auto: view.auto, phase, error, checkedAt, latest: latest?.version ?? "", pending: order.find((e) => cmpVer(e.version, running) > 0)?.version ?? "", back: backTo(), next: order[0]?.version ?? running, fell: view.fell?.from ?? "" }; };
  return {
    LOADER, load: importUrl, boot, ready, failed, check, checkSoon, status,
    async setAuto(on) { await edit((st) => { st.auto = !!on; }); emit(); if (on) check().catch(() => {}); },
    /** 지금 버전을 건너뛰고 앞 버전으로. 바뀌는 것은 다시 켤 때다 */
    async revert() { const to = backTo(); if (!to) return ""; await edit((st) => { for (const e of [st.cur, st.prev]) if (e && cmpVer(e.version, to) > 0) st.bad[e.version] = "user"; st.try = null; }); emit(); return to; },
    /** 새로고침 없이 바꾸기: 리스가 플러그인을 모두 다시 켠다. 할 수 없는 리스면 false */
    async apply() { await line; try { await host.loadPlugins(); return true; } catch (e) { log(`다시 켜지 못했어요 ${e?.message ?? e}`); return false; } },
    async clearFell() { if (view.fell) await edit((st) => { st.fell = null; }); },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
}
