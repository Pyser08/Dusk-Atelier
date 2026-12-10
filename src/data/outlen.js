// 12-07 출력량 훅: 켜면 메인 요청 맨 앞에 글자 수 지침을 넣는다. 기본 꺼짐.
import { insertOutLen, normalizeOutLen } from "../engine/outlen.js";

export const OUTLEN_KEY = "dusk.ui.outLen";   // JSON {on, min, max}
export const OUTLEN_DEFAULT = { on: false, min: 1500, max: 3000 };
export async function loadOutLen(api) {
  try { const raw = await api.pluginStorage.getItem(OUTLEN_KEY); const v = typeof raw === "string" ? JSON.parse(raw) : raw; return { ...OUTLEN_DEFAULT, ...(v && typeof v === "object" ? v : {}) }; } catch { return { ...OUTLEN_DEFAULT }; }
}
export function createOutLen(api, { log = (...a) => console.log("[Dusk 출력량]", ...a) } = {}) {
  let cfg = { ...OUTLEN_DEFAULT }, hooked = false, pf = { at: -Infinity, ok: true };
  // 리스 prefillsupported와 같은 기준(메인 모델 이름이 claude로 시작). 못 읽으면 받는다고 본다(예전 동작이 아니라 새 동작 — 내 말 앞)
  async function prefillOk() {
    if (Date.now() - pf.at < 10e3) return pf.ok;
    let ok = true; try { const d = await api.getDatabase?.(["aiModel"]); const m = String(d?.aiModel ?? ""); if (m) ok = m.startsWith("claude"); } catch { ok = true; }
    pf = { at: Date.now(), ok }; return ok;
  }
  async function beforeRequest(messages, type) {
    try { if (!cfg.on || (type && type !== "model")) return messages; return insertOutLen(messages, cfg, { prefillOk: await prefillOk() }); }
    catch (e) { log("지침 삽입 실패", e?.message ?? e); return messages; }
  }
  async function hook() {
    if (hooked || typeof api.addRisuReplacer !== "function") return hooked;
    try { await api.addRisuReplacer("beforeRequest", beforeRequest); hooked = true; } catch (e) { log("훅 등록 실패", e?.message ?? e); }
    return hooked;
  }
  async function start() { cfg = await loadOutLen(api); if (cfg.on) await hook(); return cfg.on; }
  async function save(next) {
    const r = normalizeOutLen(next) ?? { min: 0, max: 0 };
    cfg = { on: !!next.on && !!normalizeOutLen(next), min: r.min, max: r.max };
    await api.pluginStorage.setItem(OUTLEN_KEY, JSON.stringify(cfg));
    if (cfg.on) await hook();
    return { ...cfg };
  }
  return { start, save, get: () => ({ ...cfg }), isOn: () => cfg.on, beforeRequest };
}
