// 애드온 로더(2.0.0 시험): 우리 저장소 목록(addons.json)의 애드온 ESM을 nativeFetch로 받아 저장해 두고,
// 시작할 때 같은 iframe 안에서 import(blob:)로 불러 activate(api, ctx)를 부른다. 리스 플러그인 목록에는 안 뜬다.
// - 받은 코드는 sha256을 맞춰 본 뒤에만 저장·실행한다(목록에 적힌 값과 다르면 버림).
// - 업데이트: 켜진 뒤 뒤에서 목록을 확인 → 바뀐 애드온만 받기. 훅이 없는 애드온은 바로 껐다 켜고, 훅이 있으면 다음 시작부터.
// - 새 버전이 켜지다 실패하면 바로 전 버전으로 되돌린다. 확인 실패는 조용히 넘어간다(지금 버전 그대로).
// - 코어 애드온(2.8.2)은 여기서 다루지 않는다: 이 코드가 코어 안에 있어서, 코어를 받고 켜고 되돌리는 일은 시작점(src/boot/coreaddon.js)이 한다.
// - 저장: getLocalPluginStorage(RisuAI=콜드스토리지·동기화, Bard/Pocket=서버 KV) → 없으면 pluginStorage.
import { sha256 } from "../engine/hash.js";
import { safeGet } from "./safeget.js";
import { parseManifest, pickUpdates, fitsCore, installOrder, parseCustomMeta, customFileName, cmpVer, notesBetween } from "../engine/addons.js";
import { scopeApi, createProviderRelay } from "./addonscope.js";
import { createAddonSdk } from "./addonsdk.js";

// 애드온 목록은 배포 전용 브랜치 addons에서 읽는다(작업 브랜치에 푸시해도 사용자에게 바로 퍼지지 않게). 올리기: node tools/publish-addons.mjs
export const ADDON_MANIFEST_URL = "https://raw.githubusercontent.com/Pyser08/Dusk-Atelier/addons/addons/addons.json";
export const ADDON_URL_KEY = "dusk.addon.manifestUrl";
// 12-20 애드온 시험판(개발자 설정 '애드온 시험판 받기'): 리뉴얼 브랜치에서 빌드한 애드온 목록. 버전이 같아도 확인값이 다르면 받는다
export const ADDON_TEST_URL = "https://raw.githubusercontent.com/Pyser08/Dusk-Atelier/feat/ui-renewal/addons/test.json";
export const ADOPT_KEY = "dusk.addon.adopted.v2";
// 11-24: 기능마다 따로 이전 표시(나중에 애드온으로 옮기는 기능은 기존 사용자에게도 자동 설치 검사가 돈다).
// 옛 전체 표시(ADOPT_KEY)가 있으면 그때 목록에 있던 기능만 끝난 것으로 본다.
export const ADOPT_ID_PREFIX = "dusk.addon.adopted.v2.";
export const LEGACY_ADOPTED = ["manage", "memory", "cards", "widgets", "provider", "protlink"];
export const NOTES_KEY = "dusk.addon.notes.v1";   // 2.2.10 업데이트된 애드온의 아직 안 보여 준 패치노트
export const SEEN_KEY = "dusk.addon.seen.v1";   // 목록에서 본 적 있는 애드온 id(새로 생긴 애드온 알림용)
// 지원을 끝낸 공식 애드온: 시작할 때 코드만 지운다(저장 값은 남김). 직접 불러온 커스텀 애드온은 따로라 건드리지 않는다
const RETIRED = ["erosync"];
const INDEX_KEY = "dusk.addon.index", CODE = (id) => `dusk.addon.code.${id}`, PREV = (id) => `dusk.addon.prev.${id}`;
// 커스텀 애드온(2.1.0): 사용자가 파일로 불러온 것. 공식 목록과 따로 저장하고, 실행 표에서는 "custom:<id>"로 구분한다.
export const CUSTOM_INDEX_KEY = "dusk.addon.custom.index";
const CCODE = (id) => `dusk.addon.custom.code.${id}`, RUN = (id) => `custom:${id}`;
// 업데이트 확인: 켜질 때 한 번 + 실행 중 1시간마다 + Dusk 창을 열 때(마지막 확인이 10분 넘었으면).
// 예전엔 켜질 때 한 번뿐이라 리스를 켜 둔 채로는 새 애드온을 못 받았다.
const CHECK_EVERY = 3600e3, SOON_EVERY = 60e3;   // 창을 열 때는 1분만 지나도 다시 본다(애드온을 올리고 바로 확인할 수 있게)
// GitHub raw는 몇 분 동안 옛 파일을 돌려주므로 주소에 값을 붙여 캐시를 건너뛴다(파일은 sha256으로 따로 확인)
const bust = (u, v) => u + (u.includes("?") ? "&" : "?") + v;

// v3 api는 다리(postMessage)를 건너 오므로 getLocalPluginStorage()가 Promise로 온다 → await 후 메서드가 있는지 확인, 없으면 pluginStorage.
const usable = (s) => s && typeof s.getItem === "function" && typeof s.setItem === "function";
async function storeOf(api) {
  try { const s = await api.getLocalPluginStorage?.(); if (usable(s)) return s; } catch { /* 아래로 */ }
  return api.pluginStorage;
}

async function readText(res) {
  if (res == null) return null;
  if (typeof res === "string") return res;
  if (res.ok === false || (res.status && res.status >= 400)) return null;
  try { if (typeof res.text === "function") return await res.text(); } catch { /* 아래로 */ }
  const b = res.body ?? res.data;
  if (typeof b === "string") return b;
  if (b instanceof Uint8Array || b instanceof ArrayBuffer) return new TextDecoder().decode(b);
  return null;
}
// raw.githubusercontent.com/<o>/<r>/<ref>/<path> → cdn.jsdelivr.net/gh/<o>/<r>@<ref>/<path>
export function toJsdelivr(u) {
  const m = String(u).match(/^https:\/\/raw\.githubusercontent\.com\/([\w.-]+)\/([\w.-]+)\/([\w.-]+)\/([^?#]+)/);
  return m ? `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}` : null;
}
// 호스트 요청 통로가 주소와 상관없이 같은 응답을 주는 환경(웹리스) 대비: 글이 아니라 모듈(export default 문자열)로 불러온다.
// 파일은 publish-addons가 `dist/<id>.<sha12>.mjs`(내용 주소)와 `addons.json.mjs`로 함께 올린다. 받은 문자열은 그대로 sha256을 확인한다.
export const moduleUrls = {
  manifest: (u) => { const m = toJsdelivr(String(u).replace(/addons\.json(\?.*)?$/, "addons.json.mjs")); return m; },
  file: (a) => toJsdelivr(String(a.url).replace(/\/([\w-]+)\.js(\?.*)?$/, (_, id) => `/${id}.${a.sha256.slice(0, 12)}.mjs`))
};
// 2.8.0: 시작점이 있으면 import를 맡긴다(코어 애드온은 blob 모듈이라 직접 부르면 브라우저에 따라 막힐 수 있다)
const importUrl = (url) => (typeof globalThis.__duskCore?.load === "function" ? globalThis.__duskCore.load(url) : import(/* webpackIgnore: true */ url));
export async function importModuleText(url) {
  const m = await importUrl(url);
  return typeof m?.default === "string" ? m.default : null;
}
// UTF-8 바이트가 한 글자씩(latin1) 풀린 문자열을 되돌린다. 그런 문자열이 아니면 null.
export function latin1ToUtf8(t) {
  if (typeof t !== "string" || !/[\u0080-\u00ff]/.test(t) || /[^\u0000-\u00ff]/.test(t)) return null;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(t, (c) => c.charCodeAt(0))); } catch { return null; }
}
// 2.4.1: nativeFetch GET을 쓰지 않는다. 리스 웹은 GET을 늘 같은 주소(/proxy2)로 보내 브라우저가 GitHub 응답을 5분 캐시하고,
// 그동안 다른 플러그인의 GET도 이 목록을 받았다(예전에 '다른 요청의 응답을 돌려준다'고 본 증상의 진짜 원인). → safeget.js
export async function fetchText(api, url) {
  return readText(await safeGet(api, url));
}

// 같은 iframe에서 ESM 코드 불러오기. 플러그인 iframe의 CSP는 eval을 막지만 nonce 붙은 스크립트의 동적 import는 허용한다(표준).
export async function importCode(code, id = "addon") {
  const src = `${code}\n//# sourceURL=dusk-addon-${id}.js`;
  const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
  try { return await importUrl(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}


export function createAddons(api, { core, ctx = {}, onPendingRestart = null, onNewAddons = null, onPulled = null, onChosen = null, timers = globalThis, fetcher = fetchText, importer = importCode, moduleText = importModuleText, hasher = sha256, now = () => Date.now(), log = (m) => console.log(`[Dusk Atelier] 애드온: ${m}`) } = {}) {
  let storeP = null;
  const S = () => (storeP ??= storeOf(api));
  // 값은 문자열로만 저장한다(호스트마다 객체 저장 방식이 달라서)
  const store = {
    getItem: async (k) => (await S()).getItem(k),
    setItem: async (k, v) => (await S()).setItem(k, typeof v === "string" ? v : JSON.stringify(v)),
    removeItem: async (k) => { const s = await S(); return typeof s.removeItem === "function" ? s.removeItem(k) : s.setItem(k, ""); }
  };
  const running = new Map();   // id → { mod, handle, version }
  const listeners = new Set();
  let manifest = null, lastCheck = 0, lastError = "";
  const emit = () => listeners.forEach((l) => { try { l(); } catch { /* 화면 오류는 무시 */ } });

  const getIndex = async () => { try { const v = await store.getItem(INDEX_KEY); return v && typeof v === "object" ? v : typeof v === "string" ? JSON.parse(v) : {}; } catch { return {}; } };
  // 목록 저장은 줄을 세워 하나씩, 그리고 바꾼 애드온 줄만 최신 목록에 합친다 —
  // 여러 개를 동시에 받을 때 서로의 기록을 덮어써 '받는 중'에서 멈추던 문제(2.0.0)
  let saving = Promise.resolve();
  const setIndex = (v, ids = null) => {
    const run = saving.then(async () => {
      if (!ids) return store.setItem(INDEX_KEY, v);
      // 12-11 #154: 읽기가 실패했을 때 빈 목록으로 보고 합쳐 쓰면 다른 애드온 줄이 모두 지워졌다 → 읽기 실패면 쓰지 않는다
      const raw = await store.getItem(INDEX_KEY), fresh = raw && typeof raw === "object" ? raw : typeof raw === "string" && raw ? JSON.parse(raw) : {};
      for (const id of ids) { if (v[id] === undefined) delete fresh[id]; else fresh[id] = v[id]; }
      return store.setItem(INDEX_KEY, fresh);
    });
    saving = run.catch(() => {});
    return run;
  };
  const manifestUrl = async () => { try { const v = await api.pluginStorage?.getItem(ADDON_URL_KEY); return typeof v === "string" && /^https:\/\//.test(v) ? v : ADDON_MANIFEST_URL; } catch { return ADDON_MANIFEST_URL; } };

  // 애드온마다 따로 쓰는 api(addonscope.js): 끌 때 그 애드온이 단 훅을 모두 떼서, 훅 애드온도 새로고침 없이 갈아 끼운다
  const relay = createProviderRelay(api);
  async function start(id, code, version, { custom = false, name, mod: preMod } = {}) {
    const key = custom ? RUN(id) : id;
    const mod = preMod ?? await importer(code, custom ? `custom-${id}` : id);
    if (typeof mod?.activate !== "function") throw new Error("activate 함수가 없어요");
    const scope = scopeApi(api, relay);
    // ctx.dusk: 쉬운 도구 모음(addonsdk.js). 끌 때 여기서 단 화면도 함께 뗀다.
    const kit = createAddonSdk(scope.api, { ...ctx, coreVersion: core }, { id, name: name ?? mod.meta?.name ?? id, version, custom });
    let handle;
    try { handle = (await mod.activate(scope.api, { ...ctx, addonId: id, version, custom, dusk: kit.sdk })) ?? {}; }
    catch (e) { kit.cleanup(); await scope.cleanup(); throw e; }
    running.set(key, { mod, handle, version, scope, kit });
  }
  async function stop(id) {
    const r = running.get(id);
    if (!r) return;
    running.delete(id);
    try { await (r.handle.deactivate ?? r.mod.deactivate)?.(); } catch (e) { log(`${id} 끄기 실패 ${e?.message ?? e}`); }
    try { r.kit?.cleanup(); } catch { /* 이미 없음 */ }
    await r.scope?.cleanup();
  }
  // 이 애드온을 필요로 하며 켜져 있는 애드온들(다시 켤 때 새 버전을 보게 함께 다시 켠다)
  const dependents = (idx, id) => Object.entries(idx).filter(([o, v]) => o !== id && running.has(o) && (v.requires ?? []).includes(id)).map(([o]) => o);

  // 저장된 코드 읽기. 기기 저장소 용량이 작은 환경(PocketRisu 등)에선 큰 애드온이 늘면 코드 저장이 조용히 실패해
  // 빈 값이 돌아온다 → 'activate 함수가 없어요'로 꺼지던 문제(2.2.4). 비었으면 목록에서 다시 받아 그대로 쓴다.
  const okCode = (c) => typeof c === "string" && c.trim().length > 0;
  async function saveCode(id, code) {
    try { await store.setItem(CODE(id), code); if (okCode(await store.getItem(CODE(id)))) return true; } catch { /* 아래로 */ }
    // 공간 확보: 되돌리기용 예전 코드부터 지우고 한 번 더
    try { const idx = await getIndex(); for (const k of Object.keys(idx)) await store.removeItem(PREV(k)).catch(() => {}); await store.setItem(CODE(id), code); return okCode(await store.getItem(CODE(id))); } catch { return false; }
  }
  async function codeOf(id, stored) {
    const c = stored !== undefined ? stored : await store.getItem(CODE(id)).catch(() => null);
    if (okCode(c)) return c;
    let code;
    try {
      const a = (manifest ?? await loadManifest()).find((x) => x.id === id);
      if (!a) return c;
      code = await download(a);
    } catch (e) { log(`${id}: 저장된 코드가 없고 다시 받지도 못했어요 ${e?.message ?? e}`); return c; }
    log(`${id}: 저장된 코드가 없어서 다시 받았어요`);
    if (!await saveCode(id, code)) log(`${id}: 기기 저장 공간이 부족해 코드를 저장하지 못했어요(다음 시작 때 다시 받아요)`);
    return code;
  }
  // 시작: 저장해 둔 코드로 바로 켠다(네트워크 기다리지 않음). 실패하면 전 버전으로.
  // onSettled(id, ok): 켜 둔 애드온이 켜졌거나 실패했을 때, onIndex(ids): 켤 목록을 알았을 때
  async function boot({ onIndex, onSettled } = {}) {
    const idx = await getIndex();
    for (const id of RETIRED.filter((x) => idx[x])) {
      try { const gone = { ...idx }; delete gone[id]; delete idx[id]; await setIndex(gone, [id]); await store.removeItem(CODE(id)); await store.removeItem(PREV(id)); log(`${id}: 지원이 끝난 애드온이라 지웠어요(저장 값은 남아요)`); }
      catch (e) { log(`${id} 정리 실패(다음 시작에 다시) ${e?.message ?? e}`); }
    }
    // 다시 시작했으니 저장된(새) 버전으로 켜진다 → '새로고침하면 적용' 표시를 지운다
    if (Object.values(idx).some((v) => v?.pendingRestart)) { for (const v of Object.values(idx)) if (v) delete v.pendingRestart; await setIndex(idx); }
    // 동시에 켠다: 저장된 코드는 한꺼번에 읽고, 각 애드온은 자기 필요 애드온(requires)이 켜지기만 기다린다.
    // (예전: 전부 차례로 → 애드온이 늘수록 늦게 켜져서 장기기억 훅이 첫 요청을 놓칠 수 있었다)
    const ids = Object.entries(idx).filter(([, v]) => v.on !== false).map(([id]) => id);
    onIndex?.(ids);
    const codes = new Map(await Promise.all(ids.map(async (id) => [id, await store.getItem(CODE(id)).catch(() => null)])));
    const started = new Map();
    const launch = (id, stack = new Set()) => {
      if (started.has(id)) return started.get(id);
      const v = idx[id];
      const p = (async () => {
        const req = (v.requires ?? []).filter((r) => r !== id && !stack.has(r));
        const ok = await Promise.all(req.map((r) => (idx[r] && idx[r].on !== false && ids.includes(r) ? launch(r, new Set([...stack, id])) : Promise.resolve(false))));
        if (ok.some((x) => !x) || req.some((r) => !running.has(r))) { log(`${id}: 필요한 애드온(${v.requires.join(", ")})이 켜져 있지 않아 시작하지 않았어요`); return false; }
        // 2.8.0: 본체가 앞 버전으로 물러나면 더 새 본체가 필요한 애드온은 켤 수 없다. 앞 버전이 맞으면 그것으로, 아니면 끄지 않고 이번만 건너뛴다(본체가 다시 올라가면 켜진다)
        if (v.min && cmpVer(v.min, core) > 0) {
          codes.delete(id);
          if (v.prev && !(v.prev.min && cmpVer(v.prev.min, core) > 0) && await rollback(id, idx, false)) return running.has(id);
          log(`${id} v${v.version}: Dusk v${v.min} 이상이 필요해서 이번에는 켜지 않았어요`); return false;
        }
        // 코드 글은 넘기고 바로 놓는다: 아래 autoTimer가 이 자리를 계속 쥐고 있어서, 다 켠 뒤에도 애드온 코드 글(합쳐 8MB쯤)이 남아 있었다
        const code = codes.get(id); codes.delete(id);
        try { await start(id, await codeOf(id, code), v.version); return true; }
        catch (e) {
          log(`${id} v${v.version} 시작 실패 ${e?.message ?? e}`);
          if (v.prev && await rollback(id, idx)) return running.has(id);
          idx[id] = { ...v, on: false, error: String(e?.message ?? e) }; await setIndex(idx, [id]);
          return false;
        }
      })();
      started.set(id, p);
      if (onSettled) p.then((ok) => onSettled(id, ok), () => onSettled(id, false));
      return p;
    };
    await Promise.all(ids.map((id) => launch(id)));
    await bootCustom();
    emit();
    timers.setTimeout(() => { check().catch(() => {}); }, 3000);
    // 신고 #31(2.2.68): 화면이 숨겨진 동안에는 건너뛴다(다음 주기·창을 열 때 확인)
    startAuto();
  }
  let autoTimer = null;
  function startAuto() { if (autoTimer) return; autoTimer = timers.setInterval(() => { if (typeof document !== "undefined" && document.hidden) return; return check().catch(() => {}); }, CHECK_EVERY); autoTimer?.unref?.(); }
  // Dusk 창을 열 때 부른다: 마지막 확인이 10분 넘었으면 확인
  const checkSoon = () => (now() - lastCheck >= SOON_EVERY ? check({ force: true }) : Promise.resolve({ updates: [], held: [] }));

  async function rollback(id, idx, failed = true) {
    const v = idx[id], code = await store.getItem(PREV(id)).catch(() => null);
    if (!v?.prev || typeof code !== "string") return false;
    try { await start(id, code, v.prev.version); } catch { return false; }
    await store.setItem(CODE(id), code);
    idx[id] = { version: v.prev.version, sha256: v.prev.sha256, min: v.prev.min, requires: v.requires, on: true, at: now(), rolledBack: failed ? v.version : undefined };
    await setIndex(idx, [id]);
    log(`${id} v${v.version} 대신 v${v.prev.version}로 되돌렸어요`);
    return true;
  }

  // raw.githubusercontent는 ?t= 값을 붙여도 최대 5분 예전 사본을 줄 때가 있다 → '업데이트 확인' 버튼(fresh)일 때만
  // GitHub API로 브랜치 최신 커밋을 받아 그 커밋으로 고정한 주소를 쓴다(고정 주소는 내용이 바뀌지 않으니 캐시돼도 최신). 실패하면 예전 길.
  let pin = null;   // { from: ".../<브랜치>/", to: ".../<커밋>/" } — 받은 목록 안 애드온 주소도 같이 바꾼다
  const RAW = /^https:\/\/raw\.githubusercontent\.com\/([\w.-]+)\/([\w.-]+)\/([\w.-]+)\//;
  async function pinFresh(url) {
    const m = url.match(RAW); if (!m) return null;
    try {
      const t = await fetcher(api, `https://api.github.com/repos/${m[1]}/${m[2]}/git/ref/heads/${m[3]}`);
      const sha = JSON.parse(t ?? "null")?.object?.sha;
      return /^[0-9a-f]{40}$/.test(sha ?? "") ? { from: m[0], to: `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${sha}/` } : null;
    } catch { return null; }
  }
  const pinned = (u) => (pin && u.startsWith(pin.from) ? pin.to + u.slice(pin.from.length) : u);
  let testCh = false;
  async function loadManifest(fresh = false) {
    const url0 = await manifestUrl();
    testCh = url0 === ADDON_TEST_URL;
    pin = fresh ? await pinFresh(url0) : null;
    let text = await fetcher(api, pin ? pinned(url0) : bust(url0, `t=${now()}`));
    let m = text == null ? { addons: [], errors: ["목록을 받지 못했어요"] } : parseManifest(text);
    if (m.errors.length && !m.addons.length) {   // 엉뚱한 응답(웹리스의 통로 문제) → 모듈로 불러와 본다
      const mu = moduleUrls.manifest(url0);
      const t2 = mu ? await moduleText(`${mu}?t=${now()}`).catch(() => null) : null;
      if (t2) { const m2 = parseManifest(t2); if (m2.addons.length) m = m2; }
    }
    if (text == null && !m.addons.length) throw new Error("목록을 받지 못했어요");
    if (m.errors.length) log(`목록 오류 ${m.errors.join(", ")}`);
    manifest = m.addons;
    return manifest;
  }

  async function download(a) {
    const url = pin && a.url.startsWith(pin.from) ? pinned(a.url) : bust(a.url, `v=${a.sha256.slice(0, 12)}`);
    const code = await fetcher(api, url);
    if (typeof code !== "string") throw new Error("파일을 받지 못했어요");
    const ok = async (t) => typeof t === "string" && (await hasher(new TextEncoder().encode(t))) === a.sha256;
    if (await ok(code)) return code;
    // 먼저 모듈로 불러와 본다: 호스트 요청 통로가 주소와 상관없이 같은 응답을 주는 환경(웹리스)에서도 되는 길
    const mu = moduleUrls.file(a);
    if (mu) { const t = await moduleText(mu).catch(() => null); if (await ok(t)) return t; }
    // 엉뚱한 응답(다른 요청의 응답·캐시)이면 주소를 바꿔 몇 번 더
    for (let i = 1; i <= 2; i++) {
      await new Promise((r) => timers.setTimeout(r, 400 * i));
      const t = await fetcher(api, bust(url, `n=${now()}${i}`)).catch(() => null);
      if (await ok(t)) return t;
    }
    // 호스트 nativeFetch가 UTF-8을 다른 글자로 풀어 주면(한글 깨짐) 확인값이 어긋난다 → 되살려 보고, 브라우저 fetch로도 받아 본다
    const fixed = latin1ToUtf8(code);
    if (fixed && await ok(fixed)) return fixed;
    if (fetcher === fetchText && typeof fetch === "function") {
      const t = await readText(await fetch(url, { cache: "no-store" }).catch(() => null));
      if (await ok(t)) return t;
    }
    // 리스 웹·포켓리스는 공용 프록시로 받아 raw.githubusercontent가 IP 제한(429) 안내를 줄 수 있다 → jsDelivr 사본으로
    const mirror = toJsdelivr(pin && a.url.startsWith(pin.from) ? pinned(a.url) : a.url);
    if (mirror) {
      const m = await fetcher(api, mirror).catch(() => null);
      if (await ok(m)) return m;
      const f = latin1ToUtf8(m);
      if (f && await ok(f)) return f;
    }
    const got = await hasher(new TextEncoder().encode(code));
    const head = code.slice(0, 120).replace(/\s+/g, " ");
    throw new Error(`파일 확인값이 목록과 달라요 (받은 ${code.length}자 ${got.slice(0, 8)} / 목록 ${a.sha256.slice(0, 8)} · 받은 내용: ${head})`);
  }

  // 2.2.10 애드온 패치노트: 업데이트 때 쌓고, Dusk를 열 때 한 번 보여 주고 비운다
  const readNotes = async () => { try { const v = await store.getItem(NOTES_KEY); const x = typeof v === "string" ? JSON.parse(v) : v; return Array.isArray(x) ? x : []; } catch { return []; } };
  async function addNotes(item) {
    const list = (await readNotes()).filter((x) => x.id !== item.id), prev = (await readNotes()).find((x) => x.id === item.id);
    const merged = prev ? { ...item, from: prev.from, notes: [...item.notes, ...prev.notes.filter((n) => !item.notes.some((m) => m.v === n.v))] } : item;
    await store.setItem(NOTES_KEY, JSON.stringify([...list, merged].slice(-12)));
  }
  async function takeNotes() { const list = await readNotes(); if (list.length) await store.setItem(NOTES_KEY, "[]").catch(() => {}); return list; }

  // 받기·업데이트 한 개. 훅이 있는 애드온 업데이트는 다음 시작부터(applyNow:false).
  // 12-14 onPulled(id, by): 사용자가 고르지 않았는데 by가 필요해서 켜진 애드온. onChosen(id): 사용자가 직접 켠 애드온
  const tell = async (f, ...a) => { try { await f?.(...a); } catch (e) { log(`켜짐 알림 실패 ${e?.message ?? e}`); } };
  async function install(id, { applyNow, withRequires = true, chosen = [id] } = {}) {
    const list = manifest ?? await loadManifest();
    let a = list.find((x) => x.id === id);
    if (!a) throw new Error("목록에 없는 애드온이에요");
    if (a.retired && !(await getIndex())[id]) throw new Error("개발이 중단된 애드온이라 새로 받을 수 없어요");   // 12-06 개발 중단
    // 필요 애드온을 먼저 받는다(이미 있으면 켜기만)
    // 12-25: 꺼 둔 애드온을 업데이트할 때는 켜지 않는다. 장기기억을 꺼도(캐싱·기억카드도 같이 꺼짐) 캐싱이 업데이트될 때마다 장기기억이 도로 켜졌다. 필요한 것은 그 애드온을 켤 때(setOn) 켠다
    if (withRequires && a.requires?.length && (await getIndex())[id]?.on !== false) {
      const { order, missing } = installOrder(id, list);
      if (missing.length) throw new Error(`필요한 애드온(${missing.join(", ")})이 목록에 없어요`);
      const have = await getIndex();
      for (const r of order.filter((x) => x !== id)) {
        if (have[r] && have[r].on !== false) continue;
        if (!have[r]) await installOne(r, { withRequires: false }); else await setOn(r, true, { quiet: true });
        if (!chosen.includes(r)) await tell(onPulled, r, id);
      }
    }
    if (!fitsCore(a, core)) throw new Error(`Dusk v${a.minCore} 이상이 필요해요`);
    let code;
    try { code = await download(a); }
    catch (e) {
      // 목록과 파일이 서로 다른 때의 사본을 받으면 확인값이 어긋난다(raw 캐시가 목록만/파일만 옛것을 줄 때) → 커밋 고정 주소로 목록을 다시 받아 한 번 더
      if (!/확인값/.test(String(e?.message))) throw e;
      const again = (await loadManifest(true)).find((x) => x.id === id);
      if (!again) throw e;
      a = again; code = await download(a);
    }
    const idx = await getIndex(), cur = idx[id];
    if (cur) { const old = await store.getItem(CODE(id)).catch(() => null); if (typeof old === "string") { await store.setItem(PREV(id), old).catch(() => {}); } }
    if (!await saveCode(id, code)) log(`${id}: 기기 저장 공간이 부족해 코드를 저장하지 못했어요(다음 시작 때 다시 받아요)`);
    idx[id] = { version: a.version, sha256: a.sha256, on: cur?.on ?? true, at: now(), min: a.minCore !== "0.0.0" ? a.minCore : undefined, prev: cur ? { version: cur.version, sha256: cur.sha256, min: cur.min } : undefined, requires: a.requires?.length ? a.requires : undefined, ch: testCh ? "test" : undefined };
    await setIndex(idx, [id]);
    if (cur?.version && cmpVer(a.version, cur.version) > 0) { const notes = notesBetween(a.notes, cur.version, a.version); if (notes.length) await addNotes({ id, name: a.name, from: cur.version, to: a.version, notes }).catch(() => {}); }
    const now_ = applyNow ?? true;   // 훅 애드온도 바로(addonscope가 예전 훅을 떼 준다)
    if (idx[id].on && now_) {
      const deps = dependents(idx, id);
      for (const d of deps) await stop(d);
      await stop(id);
      try { await start(id, code, a.version); }
      catch (e) { if (!(await rollback(id, idx))) { idx[id].on = false; idx[id].error = String(e?.message ?? e); await setIndex(idx, [id]); } throw e; }
      finally { for (const d of deps) { try { await start(d, await codeOf(d), idx[d]?.version); } catch (e) { log(`${d} 다시 켜기 실패 ${e?.message ?? e}`); } } }
    } else if (idx[id].on) {
      idx[id].pendingRestart = true; await setIndex(idx, [id]);
      // 훅이 있는 애드온은 다음 시작부터 새 버전 → 새로고침을 부탁하는 안내(main.js)
      try { onPendingRestart?.({ id, name: a.name, version: a.version }); } catch { /* 안내 실패는 무시 */ }
    }
    emit();
    return idx[id];
  }

  // 여러 개 한꺼번에(동시에 받되 같은 애드온은 한 번만). 결과: [{ id, ok, error }]
  const inflight = new Map();
  function installOne(id, opts) {
    if (!inflight.has(id)) inflight.set(id, install(id, opts).finally(() => inflight.delete(id)));
    return inflight.get(id);
  }
  async function installMany(ids) {
    return Promise.all([...new Set(ids)].map((id) => installOne(id, { chosen: ids }).then(() => ({ id, ok: true }), (e) => ({ id, ok: false, error: String(e?.message ?? e) }))));
  }

  async function setOn(id, on, { quiet = false } = {}) {
    const idx = await getIndex();
    if (!idx[id]) return;
    // 켜기: 필요 애드온도 켠다 / 끄기: 이 애드온이 필요한 애드온도 끈다
    if (on) for (const r of idx[id].requires ?? []) if (idx[r] && idx[r].on === false) { await setOn(r, true, { quiet: true }); await tell(onPulled, r, id); }
    if (!on) for (const [other, v] of Object.entries(idx)) if (other !== id && v.on !== false && (v.requires ?? []).includes(id)) await setOn(other, false);
    idx[id] = { ...idx[id], on, error: undefined };
    await setIndex(idx, [id]);
    if (on) await start(id, await codeOf(id), idx[id].version); else await stop(id);
    if (on && !quiet) await tell(onChosen, id);
    emit();
  }

  async function remove(id) {
    for (const [other, v] of Object.entries(await getIndex())) if (other !== id && (v.requires ?? []).includes(id)) await remove(other);   // 이 애드온이 필요한 것도 함께
    await stop(id);
    const idx = await getIndex(); delete idx[id]; await setIndex(idx, [id]);
    await store.removeItem(CODE(id)); await store.removeItem(PREV(id));
    emit();
  }

  // 업데이트 확인(뒤에서). force가 아니면 1시간에 한 번.
  // 받지 않은 새 애드온이 목록에 생기면 알린다. 처음엔 기준만 잡고(지금 목록 전부를 본 것으로), 버전만 오른 것은 알리지 않는다.
  async function noticeNew(list) {
    const raw = await store.getItem(SEEN_KEY).catch(() => null);
    let seen = null; try { seen = raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : null; } catch { seen = null; }
    const ids = list.map((a) => a.id);
    if (!Array.isArray(seen)) { await store.setItem(SEEN_KEY, ids); return []; }
    const idx = await getIndex();
    const fresh = list.filter((a) => !seen.includes(a.id) && !idx[a.id] && fitsCore(a, core));
    if (fresh.length) { await store.setItem(SEEN_KEY, [...new Set([...seen, ...ids])]); try { onNewAddons?.(fresh.map((a) => ({ id: a.id, name: a.name, desc: a.desc }))); } catch { /* 알림 실패는 무시 */ } }
    return fresh;
  }
  async function check({ force = false, fresh = false } = {}) {
    if (!force && now() - lastCheck < CHECK_EVERY - 60e3) return { updates: [], held: [] };
    lastCheck = now();
    try {
      const list = await loadManifest(fresh);
      const idx0 = await getIndex(), res = pickUpdates(idx0, list, core);
      // 시험판: 같은 버전이라도 확인값이 다르면 받는다. 시험판을 끄면 시험판으로 받은 것을 배포판으로 되돌린다
      for (const a of list) {
        const cur = idx0[a.id]; if (!cur || res.updates.some((x) => x.id === a.id) || !fitsCore(a, core)) continue;
        if ((testCh && cur.sha256 !== a.sha256) || (!testCh && cur.ch === "test" && cur.sha256 !== a.sha256)) res.updates.push(a);
      }
      await noticeNew(list).catch(() => {});
      for (const r of await installMany(res.updates.map((a) => a.id))) log(r.ok ? `${r.id} 업데이트했어요` : `${r.id} 업데이트 실패 ${r.error}`);   // 동시에 받는다
      lastError = ""; emit();
      return res;
    } catch (e) { lastError = String(e?.message ?? e); emit(); return { updates: [], held: [], error: lastError }; }
  }

  // 2.0.0 첫 실행: 코어에서 빠진 기능 중 쓰던 것(켜 두었거나 데이터가 있는 것)의 애드온을 자동으로 받는다.
  // probes: [[id, async () => bool], …]. 다 받으면 표시를 남겨 다시 하지 않고, 하나라도 실패하면 다음 시작에 다시 시도한다.
  async function adopt(probes) {
    let legacy = false; try { legacy = !!(await store.getItem(ADOPT_KEY)); } catch { /* 처음 */ }
    const idx = await getIndex(), got = [], failed = [];
    const done = async (id) => { try { return !!(await store.getItem(ADOPT_ID_PREFIX + id)); } catch { return false; } };
    const mark = async (id) => { try { await store.setItem(ADOPT_ID_PREFIX + id, "1"); } catch { /* 다음 시작에 다시 검사 */ } };
    for (const [id, probe] of probes) {
      if (legacy && LEGACY_ADOPTED.includes(id)) continue;
      if (await done(id)) continue;
      if (idx[id]) { await mark(id); continue; }
      let used = false; try { used = !!(await probe()); } catch { used = false; }
      if (!used) { await mark(id); continue; }
      try { await install(id); got.push(id); await mark(id); } catch (e) { failed.push(id); log(`${id} 자동 받기 실패 ${e?.message ?? e}`); }
    }
    if (!failed.length && !legacy) { try { await store.setItem(ADOPT_KEY, "1"); } catch { /* 무시 */ } }
    return { done: !failed.length, got, failed };
  }

  // ── 커스텀 애드온(2.1.0) ──
  // 12-09 신고 #129: 커스텀 애드온이 기기 저장소(getLocalPluginStorage)에만 있어 PC에서 만든 건 PC에서만, 모바일에서 만든 건 모바일에서만 보였다.
  // → 목록·코드를 리스 저장 데이터(pluginStorage, 동기화·백업됨)에 둔다. 예전 기기 저장소의 것은 처음 읽을 때 옮긴다(기기 쪽은 지우지 않음).
  const synced = () => (usable(api.pluginStorage) ? api.pluginStorage : null);
  const cstore = {
    getItem: async (k) => { const s = synced(); return s ? s.getItem(k) : store.getItem(k); },
    setItem: async (k, v) => { const s = synced(), t = typeof v === "string" ? v : JSON.stringify(v); return s ? s.setItem(k, t) : store.setItem(k, t); }
  };
  const ccode = async (k) => { const v = await cstore.getItem(k); return v || store.getItem(k); };
  const cremove = async (k) => { const s = synced(); try { if (s) await (typeof s.removeItem === "function" ? s.removeItem(k) : s.setItem(k, "")); } catch { /* 없으면 그만 */ } try { await store.removeItem(k); } catch { /* 없으면 그만 */ } };
  let cmigrated = null;
  const migrateCustom = () => (cmigrated ??= (async () => {
    if (!synced()) return;
    let local = {}; try { const v = await store.getItem(CUSTOM_INDEX_KEY); local = v && typeof v === "object" ? v : typeof v === "string" && v ? JSON.parse(v) : {}; } catch { local = {}; }
    const ids = Object.keys(local); if (!ids.length) return;
    let cur = {}; try { const v = await cstore.getItem(CUSTOM_INDEX_KEY); cur = v && typeof v === "object" ? v : typeof v === "string" && v ? JSON.parse(v) : {}; } catch { cur = {}; }
    let moved = 0;
    for (const id of ids) {
      if (cur[id] && cmpVer(String(cur[id].version ?? "0"), String(local[id].version ?? "0")) >= 0) continue;
      const code = await store.getItem(CCODE(id)); if (!code) continue;
      await cstore.setItem(CCODE(id), code); cur[id] = { ...local[id] }; moved++;
    }
    if (moved) { await cstore.setItem(CUSTOM_INDEX_KEY, cur); log(`커스텀 애드온 ${moved}개를 동기화 저장소로 옮겼어요`); }
  })().catch((e) => log(`커스텀 애드온 옮기기 실패 ${e?.message ?? e}`)));
  // 읽기 실패(오류, 또는 조금 전까지 있던 목록이 빈 값으로 옴 — 리스 웹은 실패를 null로 준다 #362)는 null. 빈 목록으로 보고 그 위에 쓰면 다른 커스텀 애드온 줄이 모두 지워진다
  let lastCustom = null;
  const readCustomIndex = async () => {
    await migrateCustom();
    let v; try { v = await cstore.getItem(CUSTOM_INDEX_KEY); v = v && typeof v === "object" ? v : typeof v === "string" && v ? JSON.parse(v) : null; } catch { return null; }
    if (!v) return lastCustom && Object.keys(lastCustom).length ? null : {};
    return (lastCustom = structuredClone(v), v);
  };
  const getCustomIndex = async () => (await readCustomIndex()) ?? structuredClone(lastCustom ?? {});
  let csaving = Promise.resolve();
  const setCustomIndex = (fn) => { const run = csaving.then(async () => { const idx = await readCustomIndex(); if (!idx) throw new Error("저장소에서 애드온 목록을 읽지 못했어요. 잠시 뒤 다시 해 주세요"); fn(idx); await cstore.setItem(CUSTOM_INDEX_KEY, idx); lastCustom = structuredClone(idx); return idx; }); csaving = run.catch(() => {}); return run; };
  // 코드를 불러와 meta를 읽어 본다(activate는 부르지 않는다). 결과: { meta, mod, code, exists? }
  async function inspectCustom(code) {
    if (typeof code !== "string" || !code.trim()) throw new Error("빈 파일이에요");
    let mod;
    try { mod = await importer(code, "custom-inspect"); } catch (e) { throw new Error(`코드를 읽지 못했어요: ${e?.message ?? e}`); }
    const { meta, error } = parseCustomMeta(mod?.meta);
    if (error) throw new Error(error);
    if (typeof mod.activate !== "function") throw new Error("export async function activate(api, ctx)가 없어요");
    if (!fitsCore(meta, core)) throw new Error(`Dusk v${meta.minCore} 이상이 필요해요`);
    const cur = (await getCustomIndex())[meta.id];
    return { meta, mod, code, exists: cur ? { version: cur.version, newer: cmpVer(meta.version, cur.version) } : null };
  }
  // 불러오기: 같은 id가 있으면 바꿔 끼운다(켜짐 상태 유지). 바로 켠다.
  async function importCustom(code) {
    const { meta, mod } = await inspectCustom(code);
    const had = (await getCustomIndex())[meta.id];
    if (running.has(RUN(meta.id))) await stop(RUN(meta.id));
    await cstore.setItem(CCODE(meta.id), code);
    const on = had ? had.on !== false : true;
    await setCustomIndex((idx) => { idx[meta.id] = { ...meta, on, at: now(), size: code.length }; });
    if (on) {
      try { await start(meta.id, code, meta.version, { custom: true, name: meta.name, mod }); }
      catch (e) { await customFail(meta.id, { on: false, error: String(e?.message ?? e), why: "start" }); emit(); throw new Error(`불러왔지만 켜지 못했어요: ${e?.message ?? e}`); }
    }
    emit();
    return meta;
  }
  // 신고 #372·#373: 커스텀 애드온의 코드는 리스 저장 데이터(서버)에 있다. 서버가 잠깐 끊기면 직접 만든 것만 'Failed to fetch'로 실패했고,
  // 그 한 번 때문에 꺼진 채 저장됐다 → 읽기 실패와 애드온 자체의 오류를 나눈다. 읽기 실패면 켜 둔 상태를 바꾸지 않고 다시 읽어 본다.
  const READ_WAIT = "저장소에서 코드를 읽지 못했어요. 연결되면 다시 켜 볼게요", NET = /failed to fetch|load failed|networkerror|network request failed/i;
  const customFail = (id, patch) => setCustomIndex((x) => { if (x[id]) x[id] = { ...x[id], ...patch }; }).catch(() => {});
  async function readCustom(id) {
    let code; try { code = await ccode(CCODE(id)); } catch (e) { throw Object.assign(new Error(`저장소에서 코드를 읽지 못했어요. 잠시 뒤 다시 켜 주세요(${e?.message ?? e})`), { read: true }); }
    if (typeof code !== "string" || !code.trim()) throw Object.assign(new Error("저장된 코드를 읽지 못했어요. 계속 안 되면 파일을 다시 불러와 주세요"), { read: true });
    return code;
  }
  async function setCustomOn(id, on) {
    const cur = (await getCustomIndex())[id];
    if (!cur) return;
    // 켤 때는 코드를 먼저 읽는다: 못 읽으면 저장된 상태를 건드리지 않는다
    const code = on ? await readCustom(id) : null;
    await setCustomIndex((idx) => { idx[id] = { ...idx[id], on, error: undefined, why: undefined }; });
    if (on) {
      if (running.has(RUN(id))) await stop(RUN(id));
      try { await start(id, code, cur.version, { custom: true, name: cur.name }); }
      catch (e) { await customFail(id, { on: false, error: String(e?.message ?? e), why: "start" }); emit(); throw e; }
    } else await stop(RUN(id));
    emit();
  }
  async function removeCustom(id) {
    await stop(RUN(id));
    await setCustomIndex((idx) => { delete idx[id]; });
    await cremove(CCODE(id));
    emit();
  }
  // 내보내기: { name: 파일 이름, code }
  async function exportCustom(id) {
    const cur = (await getCustomIndex())[id];
    const code = await ccode(CCODE(id));
    if (!cur || typeof code !== "string") throw new Error("저장된 코드가 없어요");
    return { name: customFileName(cur), code };
  }
  // 켜기: 저장소를 못 읽은 것은 5초·20초·1분 뒤에 다시 해 본다(시작을 붙잡지 않는다). 그래도 안 되면 켜 둔 채로 두어 다음 시작에 다시 켠다
  const AGAIN = [5000, 20000, 60000]; let gone = false;
  async function bootCustom(only = null, round = 0) {
    const again = (ids) => { if (round >= AGAIN.length || gone) return; const tm = timers.setTimeout(() => { if (!gone) bootCustom(ids, round + 1).then(emit).catch(() => {}); }, AGAIN[round]); tm?.unref?.(); };
    const idx = await readCustomIndex(), wait = [];
    if (!idx) { log("커스텀 애드온 목록을 읽지 못했어요. 잠시 뒤 다시 읽어요"); return again(only); }
    for (const [id, v] of Object.entries(idx)) {
      if (only && !only.includes(id)) continue;
      // 예전 판이 연결 실패로 꺼 버린 것(why가 없는 연결 오류)은 사람이 끈 게 아니므로 다시 켜 본다
      const dropped = v.on === false && !v.why && NET.test(v.error ?? "");
      if ((v.on === false && !dropped) || running.has(RUN(id))) continue;
      if ((v.requires ?? []).some((r) => !running.has(r) && !running.has(RUN(r)))) { log(`커스텀 ${id}: 필요한 애드온(${v.requires.join(", ")})이 켜져 있지 않아요`); continue; }
      try {
        await start(id, await readCustom(id), v.version, { custom: true, name: v.name });
        if (dropped || v.error) await customFail(id, { on: true, error: undefined, why: undefined });
      } catch (e) {
        log(`커스텀 ${id} 시작 실패 ${e?.message ?? e}`);
        if (e?.read) { wait.push(id); await customFail(id, { on: true, error: READ_WAIT, why: "read" }); }
        else await customFail(id, { on: false, error: String(e?.message ?? e), why: "start" });
      }
    }
    if (wait.length) again(wait);
  }

  return {
    customs: getCustomIndex, inspectCustom, importCustom, setCustomOn, removeCustom, exportCustom,
    runningCustom: (id) => running.has(RUN(id)),
    page: (id, custom = false) => ctx.ext?.get?.("svc", `addonpage:${custom ? "c:" : ""}${id}`) ?? null,
    boot, check, checkSoon, install: installOne, installMany, installing: (id) => inflight.has(id), remove, setOn, getIndex, loadManifest, adopt,
    core: () => core,
    manifest: () => manifest, takeNotes,
    running: (id) => running.has(id),
    lastError: () => lastError,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async dispose() { gone = true; for (const id of [...running.keys()]) await stop(id); }
  };
}
