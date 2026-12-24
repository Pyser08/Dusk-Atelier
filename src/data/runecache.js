// 12-07 ⚡ 상자 '루네에게 이유 묻기' 런타임: 보조 모델(루네 설정과 같은 모델)로 이유를 정리하고,
import { dropReasoningKeep } from "../engine/cleantext.js";
// 사용자 설정으로 못 고치는 경우(판정 '버그')만 Dusk 허브에 버그 신고를 자동으로 보낸다(12시간에 한 번, 같은 응답 한 번, 대화 글 없이).
import { cacheFacts, runeCacheMessages, parseRuneCache, reportBody, canAutoReport } from "../engine/runecache.js";
import { runAITask } from "../engine/runai.js";
import { pickForDusk, runeDefaultPick } from "./modelhub.js";
const LAST_KEY = "dusk.rune.cacheReport";
export function createRuneCacheDiag(api, { getHub = () => null, log = () => {}, now = () => Date.now(), run = runAITask } = {}) {
  async function pick() {
    let m = ""; try { const v = await api.pluginStorage?.getItem?.("dusk.rune.model"); if (["submodel", "model", "dusk"].includes(v)) m = v; } catch { /* 기본 */ }
    if (!m) return runeDefaultPick("캐시 진단");   // 12-18 신고 #267: 고르지 않았으면 장기기억 분석 모델 칸을 따른다
    return m === "dusk" ? pickForDusk(api, "director") : { mode: m, stage: "캐시 진단" };
  }
  async function autoReport(rec, diff, res) {
    const hub = getHub(); if (!hub?.sendReport || !(await hub.configured?.().catch?.(() => false))) return { note: "설정으로 못 고치는 문제 같아요. 버그 신고 서버에 닿지 않아 신고는 못 보냈어요. 설정 → 버그 신고로 알려 주세요." };
    let last = null; try { last = JSON.parse((await api.pluginStorage?.getItem?.(LAST_KEY)) || "null"); } catch { /* 처음 */ }
    if (!canAutoReport(last, rec.id, now())) return { note: last?.id === rec.id ? "이 응답은 이미 신고했어요." : "자동 신고는 12시간에 한 번만 보내요. 더 알려 주고 싶으면 설정 → 버그 신고로 보내 주세요." };
    const text = [`[자동 신고 · 캐시 끊김] ${res.title || "캐시가 이어지지 않음"}`, "", "루네 정리:", res.text, "", "⚡ 상자(대화 글 없음):", reportBody(rec, diff, { hub: true })].join("\n");
    const no = await hub.sendReport(await hub.buildReport({ text, contact: "", withLogs: true }));
    try { await api.pluginStorage?.setItem?.(LAST_KEY, JSON.stringify({ id: rec.id, at: now(), no })); } catch { /* 기록만 실패 */ }
    return no ? { sent: no } : { note: "신고를 보냈지만 번호를 받지 못했어요." };
  }
  return async function diagnose(rec, diff) {
    const facts = cacheFacts(rec, diff);
    const raw = await run("캐시 이유 묻기", api, runeCacheMessages(rec, diff, facts), await pick());
    const res = parseRuneCache(dropReasoningKeep(raw), facts);
    if (!res.text) throw new Error("루네가 빈 답을 보냈어요");
    if (res.verdict === "bug") { try { Object.assign(res, await autoReport(rec, diff, res)); } catch (e) { log("캐시 자동 신고 실패", e?.message ?? e); res.note = `자동 신고를 못 보냈어요(${String(e?.message ?? e).slice(0, 80)}). 설정 → 버그 신고로 알려 주세요.`; } }
    return res;
  };
}
