// 실제 배포 파일(addons/dist/memory.js·cache.js)을 로더로 켜서 캐시 엔진 교체와 가운데 설치 창을 본다. run-cacheaddon.mjs가 쓴다.
import { LIB } from "../../src/addonlib.gen.js";
import { createAddons } from "../../src/data/addons.js";
import { needCachePopup, showCachePopup, CACHE_POPUP_KEY } from "../../src/data/cachepopup.js";
globalThis.__duskLib = LIB; globalThis.__duskVersion = __VERSION__;   // 지금 본체 버전(애드온 minCore와 맞게)
let skew = 0; const realNow = Date.now.bind(Date); Date.now = () => realNow() + skew;   // 턴 사이에 30초가 흐른 것처럼(채팅 사본은 3초 동안 다시 쓴다)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 리스 SafeElement 흉내: 이 메서드들만 있다
const safe = (e) => e && ({ __e: e, setAttribute: async (k, v) => { if (!k.startsWith("x-")) throw new Error("x- 속성만"); e.setAttribute(k, v); }, setStyleAttribute: async (v) => e.setAttribute("style", v), setTextContent: async (v) => { e.textContent = v; }, setInnerText: async (v) => { e.textContent = v; }, setInnerHTML: async (v) => { e.innerHTML = v; },
  appendChild: async (c) => void e.appendChild(c.__e), remove: async () => e.remove(), querySelector: async (q) => safe(e.querySelector(q)), querySelectorAll: async (q) => [...e.querySelectorAll(q)].map(safe), createElement: async (t) => safe(document.createElement(t)), addEventListener: async (t, f) => { e.addEventListener(t, f); return f; }, removeEventListener: async (t, f) => e.removeEventListener(t, f) });
window.boot = async ({ files, manifest, perm = true, oldMemory = null, seed = null }) => {
  const kv = new Map(seed ?? []), hooks = { beforeRequest: [], output: [], display: [] }, logs = [], chat = { id: "t1", message: [] }, char = { chaId: "c1", name: "봇", type: "character", globalLore: [], chats: [chat], chatPage: 0 };
  for (const k of ["log", "warn", "error"]) { const o = console[k]; console[k] = (...a) => { logs.push(a.map(String).join(" ")); o.apply(console, a); }; }
  const store = { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v), removeItem: async (k) => void kv.delete(k), keys: async () => [...kv.keys()] };
  const add = (n, f) => { (hooks[n] ??= []).push(f); }, del = (n, f) => { hooks[n] = (hooks[n] ?? []).filter((x) => x !== f); };
  let use = oldMemory;
  const api = { pluginStorage: store, getLocalPluginStorage: async () => store, requestPluginPermission: async () => perm, getRootDocument: async () => ({ ...safe(document.documentElement), createElement: async (t) => safe(document.createElement(t)) }), getFetchLogs: async () => [], getDatabase: async () => ({ characters: [char], modules: [], enabledModules: [], personas: [], plugins: [] }),
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => structuredClone(char), getChatFromIndex: async () => structuredClone(chat), setChatToIndex: async () => {}, setCharacterToIndex: async () => {}, registerButton: async () => ({ id: "b" }), unregisterUIPart: async () => {}, registerSetting: async () => ({ id: "s" }), onUnload: async () => {},
    addRisuReplacer: async (n, f) => add(n, f), removeRisuReplacer: async (n, f) => del(n, f), addRisuScriptHandler: async (n, f) => add(n, f), removeRisuScriptHandler: async (n, f) => del(n, f), runLLMModel: async () => ({ type: "fail", result: "" }),
    nativeFetch: async (u0) => { const u = u0.split("?")[0], b = u.endsWith("addons.json") ? (use?.manifest ?? manifest) : files[u]; return b == null ? { ok: false, status: 404, text: async () => "" } : { ok: true, status: 200, text: async () => b }; } };
  const bag = new Map(), ext = { add: (k, n, v) => { bag.set(`${k}:${n}`, v); return () => { if (bag.get(`${k}:${n}`) === v) bag.delete(`${k}:${n}`); }; }, get: (k, n) => bag.get(`${k}:${n}`) ?? null, list: () => [] };
  const A = createAddons(api, { core: __VERSION__, ctx: { ext, app: { ext, toast: () => {} }, toast: () => {}, openDusk: async () => {} }, log: (m) => logs.push("로더: " + m), moduleText: async () => null,
    fetcher: async (_api, u0) => { const u = u0.split("?")[0]; return u.endsWith("addons.json") ? (use?.manifest ?? manifest) : files[u] ?? null; } });
  const mem = () => ext.get("svc", "memory");
  let k = 0, prev = null;
  // 한 턴: 6개보다 오래된 응답의 큰 블록을 떼는 프리셋(캐시 맞춤이 없으면 매 턴 깨진다)
  const turn = async () => { k++; skew += 30e3; const add2 = (role, id, data) => chat.message.push({ role, chatId: id, data, time: 1.7e12 + k, ...(role === "char" ? { generationInfo: { model: "gemini-4-neon" } } : {}) });
    if (k === 1) add2("char", "a0", "첫 인사 장면이다. ".repeat(10));
    add2("user", "u" + k, `내 말 ${k}: 그녀에게 다가가 무슨 일이 있었는지 천천히 물어본다. 이야기 ${k}`);
    let m = [{ role: "system", content: "PRESET 시스템 프롬프트 ".repeat(200) }, ...chat.message.map((x, i, l) => ({ role: x.role === "user" ? "user" : "assistant", memo: x.chatId, content: x.data + (x.role === "char" && l.length - 1 - i <= 6 ? `<상태>${"체력 10 ".repeat(90)}</상태>` : "") }))];
    for (const f of [...hooks.beforeRequest]) m = (await f(m, "model")) ?? m;
    const v = m.map((x) => `${x.role}\u0001${x.content}`); let i = 0; if (prev) while (i < prev.length && prev[i] === v[i]) i++;
    const rest = prev ? prev.slice(i).reduce((a, s) => a + s.length, 0) : 0; prev = v;
    const r = `응답 ${k}: ` + `그녀는 ${k}번째로 대답했다. `.repeat(40); for (const f of [...hooks.output]) await f(r); add2("char", "a" + k, r); return rest; };
  const tag = (n) => hooks[n].filter((f) => f.duskTag === "cacheview" || /cacheview/.test(f.duskTag ?? "")).length;
  Object.assign(window, { X: { A, mem, kv, hooks, logs, turn, tag, api, chat, upgrade: () => { use = null; }, need: () => needCachePopup(api, A), show: () => showCachePopup(api, { addons: A, toast: (t) => logs.push("알림: " + t) }), KEY: CACHE_POPUP_KEY, sleep } });
};
