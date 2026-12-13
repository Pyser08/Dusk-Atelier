// 12-07 출력량 훅: 켜면 메인 요청 맨 앞에 글자 수 지침을 넣는다. 기본 꺼짐.
import { createSideCheck } from "./sidecheck.js";
import { insertOutLen, normalizeOutLen } from "../engine/outlen.js";

export const OUTLEN_KEY = "dusk.ui.outLen";   // JSON {on, min, max}
export const OUTLEN_DEFAULT = { on: false, min: 1500, max: 3000 };
export async function loadOutLen(api) {
  try { const raw = await api.pluginStorage.getItem(OUTLEN_KEY); const v = typeof raw === "string" ? JSON.parse(raw) : raw; return { ...OUTLEN_DEFAULT, ...(v && typeof v === "object" ? v : {}) }; } catch { return { ...OUTLEN_DEFAULT }; }
}
export function createOutLen(api, { log = (...a) => console.log("[Dusk 출력량]", ...a) } = {}) {
  let cfg = { ...OUTLEN_DEFAULT }, hooked = false, pf = { at: -Infinity, ok: true };
  // 프리필을 받는 모델인지(리스 prefillsupported와 같은 기준: Claude). 12-10: 리스는 플러그인에 aiModel을 주지 않는다(getDatabase 허용 키 밖) →
  // 이 채팅 마지막 응답에 리스가 적은 모델 이름(generationInfo.model: 'claude-…'·'custom-…'·'openrouter-anthropic/claude-…'·'[PM] …')으로 본다. 모르면 못 받는다고(예전 동작: 다짐을 끝에)
  async function prefillOk() {
    if (Date.now() - pf.at < 10e3) return pf.ok;
    let ok = false;
    try { const ci = await api.getCurrentCharacterIndex?.(), ti = await api.getCurrentChatIndex?.(); const chat = ci >= 0 && ti >= 0 ? await api.getChatFromIndex?.(ci, ti) : null;
      const list = Array.isArray(chat?.message) ? chat.message : []; for (let i = list.length - 1; i >= 0; i--) { const m = String(list[i]?.generationInfo?.model ?? ""); if (list[i]?.role !== "user" && m) { ok = /claude/i.test(m); break; } } } catch { ok = false; }
    pf = { at: Date.now(), ok }; return ok;
  }
  const isSide = createSideCheck(api);
  async function beforeRequest(messages, type) {
    try { if (!cfg.on || (type && type !== "model") || (await isSide(messages, type))) return messages; return insertOutLen(messages, cfg, { prefillOk: await prefillOk() }); }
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
