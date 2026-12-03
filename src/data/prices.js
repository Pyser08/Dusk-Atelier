// 모델 가격표(12-01, 장기기억 애드온): OpenRouter 공개 모델 목록(키 없이 GET)을 하루 한 번 받아 줄여 저장한다.
// 보내는 것은 주소뿐(채팅·키·개인 정보 없음). 못 받으면 저장해 둔 것을, 그것도 없으면 null(가격 없이 토큰만 보여 준다).
import { compactPrices } from "../engine/costcalc.js";
import { safeGet } from "./safeget.js";

export const PRICE_KEY = "dusk.prices.v1", PRICE_URL = "https://openrouter.ai/api/v1/models", PRICE_TTL = 24 * 3600e3;

export function createPrices(api, { log = () => {}, now = () => Date.now() } = {}) {
  let mem = null, job = null;
  const read = async () => { try { const raw = await api.pluginStorage.getItem(PRICE_KEY); const v = typeof raw === "string" ? JSON.parse(raw) : raw; return v?.p ? v : null; } catch { return null; } };
  async function fetchNow() {
    const res = await safeGet(api, PRICE_URL);   // 2.4.1: nativeFetch GET은 다른 플러그인 응답까지 5분 막는다
    if (!res?.ok) throw new Error(`HTTP ${res?.status ?? "?"}`);
    const p = compactPrices(await res.json());
    if (!Object.keys(p).length) throw new Error("가격 목록이 비었어요");
    const v = { at: now(), p };
    try { await api.pluginStorage.setItem(PRICE_KEY, JSON.stringify(v)); } catch (e) { log("가격표 저장 실패", e?.message ?? e); }
    return v;
  }
  // 가격표(없으면 null). 오래됐으면 새로 받되, 실패하면 옛것을 쓴다.
  async function get() {
    if (mem && now() - mem.at < PRICE_TTL) return mem.p;
    return (job ??= (async () => {
      try {
        const saved = mem ?? await read();
        if (saved && now() - saved.at < PRICE_TTL) { mem = saved; return saved.p; }
        try { mem = await fetchNow(); } catch (e) { log("가격표 받기 실패", e?.message ?? e); mem = saved ?? null; }
        return mem?.p ?? null;
      } finally { job = null; }
    })());
  }
  return { get, at: () => mem?.at ?? null };
}
