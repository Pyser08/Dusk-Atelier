// 12-13 캐시 엔진 묶음(사용자 결정: 캐싱을 따로 애드온으로). 장기기억에 든 것(예비)과 캐싱 애드온(addons/cache)이 같은 모양으로 쓴다.
// 장기기억은 이 네 함수로만 캐시 엔진을 만든다 → 이름·인자를 바꾸면 KIT_API를 올린다(다르면 장기기억이 거절하고 예비 엔진을 계속 쓴다).
import { createGemTail as createGemTail0 } from "./gemtail.js";
import { createKeepAlive } from "./keepalive.js";
import { createCacheView } from "./cacheview.js";
import { createRuneCacheDiag } from "./runecache.js";
import { createPrices } from "./prices.js";
export const KIT_API = 1;
// 12-18 캐시 유지 핑을 캐시 엔진에 붙인다(엔진을 갈아 끼우면 핑도 같이 바뀐다). 장기기억은 tail.setKeepAlive·noteFinal이 있을 때만 부른다(옛 엔진이면 그냥 없음)
export function createGemTail(api, opts = {}) {
  let tail = null, outer = opts.onSent ?? null;
  const ka = createKeepAlive(api, { log: opts.log, viaPlugin: (k) => !!tail?.viaPlugin?.(k) });
  tail = createGemTail0(api, { ...opts, onSent: (x) => { try { ka.noteSent(x); } catch { /* 핑만 실패 */ } return outer?.(x); } });
  const retire = tail.retire, apply = tail.apply;
  return Object.assign(tail, { async apply(...a) { const out = await apply(...a), w = ka.settle?.(); if (w) try { await w; } catch { /* 되돌리기는 뒤에서 다시 */ } return out; }, setOnSent(f) { outer = f; }, retire(...a) { ka.retire(); return retire?.(...a); }, keepAlive: ka, setKeepAlive: (c) => ka.setCfg(c), noteFinal: (m) => { tail.noteOwn?.(m); return ka.noteFinal(m); } });
}
// engine: 장기기억에 든 예비 묶음만 — 같이 빌드된 캐싱 애드온 버전(더 낡은 애드온이 새 예비 엔진을 덮지 않게)
export const cacheKit = (version = "", engine = "") => ({ api: KIT_API, version, engine, createGemTail, createCacheView, createRuneCacheDiag, createPrices });
