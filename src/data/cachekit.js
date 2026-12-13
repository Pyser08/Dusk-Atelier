// 12-13 캐시 엔진 묶음(사용자 결정: 캐싱을 따로 애드온으로). 장기기억에 든 것(예비)과 캐싱 애드온(addons/cache)이 같은 모양으로 쓴다.
// 장기기억은 이 네 함수로만 캐시 엔진을 만든다 → 이름·인자를 바꾸면 KIT_API를 올린다(다르면 장기기억이 거절하고 예비 엔진을 계속 쓴다).
import { createGemTail } from "./gemtail.js";
import { createCacheView } from "./cacheview.js";
import { createRuneCacheDiag } from "./runecache.js";
import { createPrices } from "./prices.js";
export const KIT_API = 1;
// engine: 장기기억에 든 예비 묶음만 — 같이 빌드된 캐싱 애드온 버전(더 낡은 애드온이 새 예비 엔진을 덮지 않게)
export const cacheKit = (version = "", engine = "") => ({ api: KIT_API, version, engine, createGemTail, createCacheView, createRuneCacheDiag, createPrices });
