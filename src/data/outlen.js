// 12-07 출력량 훅: 켜면 메인 요청 맨 앞에 글자 수 지침을 넣는다. 기본 꺼짐.
import { createSideCheck } from "./sidecheck.js";
import { insertOutLen, normalizeOutLen } from "../engine/outlen.js";
import { createLateLoad } from "./lateload.js";

export const OUTLEN_KEY = "dusk.ui.outLen";   // JSON {on, min, max}
export const OUTLEN_DEFAULT = { on: false, min: 1500, max: 3000 };
export async function loadOutLen(api) {
  try { return parse(await api.pluginStorage.getItem(OUTLEN_KEY)); } catch { return { ...OUTLEN_DEFAULT }; }
}
const parse = (raw) => { let v = null; try { v = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { /* 깨진 글: 기본값 */ } return { ...OUTLEN_DEFAULT, ...(v && typeof v === "object" ? v : {}) }; };
export function createOutLen(api, { log = (...a) => console.log("[Dusk 출력량]", ...a) } = {}) {
  // 읽기 전(late.ready()가 false)의 cfg는 '꺼짐'이 아니라 '모름'이다(lateload.js)
  const late = createLateLoad(api, { keys: [OUTLEN_KEY], take: (k, raw) => { cfg = parse(raw); }, after: () => (cfg.on || !late.ready() ? hook() : null), log });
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
    try { if (type && type !== "model") return messages; if (!late.ready()) await late.ensure(); if (!cfg.on || (await isSide(messages, type))) return messages; return insertOutLen(messages, cfg, { prefillOk: await prefillOk() }); }
    catch (e) { log("지침 삽입 실패", e?.message ?? e); return messages; }
  }
  async function hook() {
    if (hooked || typeof api.addRisuReplacer !== "function") return hooked;
    try { await api.addRisuReplacer("beforeRequest", beforeRequest); hooked = true; } catch (e) { log("훅 등록 실패", e?.message ?? e); }
    return hooked;
  }
  async function start() { await late.start(); return cfg.on; }
  async function save(next) {
    // 아직 못 읽었을 때 맞춘 값은 화면의 빈 막대(0~끝없이)에서 나온 것이다. 그대로 저장하면 최소만 바꿔도 저장된 최대가 지워진다
    if (!late.ready()) {
      if (!(await late.ensure(5000))) throw new Error("저장된 길이를 아직 읽지 못했어요. 잠시 뒤 다시 하거나 리스를 새로고침해 주세요.");
      if (cfg.on) throw new Error("맞춰 둔 길이를 이제 읽었어요. 나온 값을 보고 다시 맞춰 주세요.");
    }
    const r = normalizeOutLen(next) ?? { min: 0, max: 0 };
    cfg = { on: !!next.on && !!normalizeOutLen(next), min: r.min, max: r.max };
    await api.pluginStorage.setItem(OUTLEN_KEY, JSON.stringify(cfg));
    if (cfg.on) await hook();
    return { ...cfg };
  }
  return { start, save, get: () => ({ ...cfg }), isOn: () => cfg.on, beforeRequest, ready: late.ready, ensure: late.ensure, onLoaded: late.onLoaded };
}
