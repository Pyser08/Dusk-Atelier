// 봇 맞춤 페르소나 실행부(코어): 저장·요청 훅·AI로 맞추기. 순수 계산은 engine/personafit.js.
// 봇 할당은 페르소나 공방의 '이 봇 기본 페르소나'(data/personabotdef.js, dusk.personaBotDefaults)와 같은 저장값을 쓴다.
// 이 훅이 켜져 있으면 personabotdef의 훅은 넣지 않고 물러난다(같은 설명이 두 번 들어가지 않게).
import { createSideCheck } from "./sidecheck.js";
import { readCharNow } from "./apiread.js";
import { loadBotDefaults, saveBotDefaults } from "./personabotdef.js";
import { planFit, personaVariants, swapPersona, nameNote, textHash, botBrief, fitPrompt, readSamples, readOne } from "../engine/personafit.js";
import { runAITask } from "../engine/runai.js";

export const FIT_KEY = "dusk.personaFit.v1";
export const FAB_PERSONA_KEY = "dusk.ui.fabPersona";   // 떠 있는 막대의 '페르소나' 칸 (기본 켜짐)

const parse = (raw) => { try { const v = typeof raw === "string" ? JSON.parse(raw) : raw; return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; } };
export async function loadFits(api) { try { return parse(await api.pluginStorage.getItem(FIT_KEY))?.bots ?? {}; } catch { return {}; } }
export async function saveFits(api, bots) { await api.pluginStorage.setItem(FIT_KEY, JSON.stringify({ v: 1, bots: bots ?? {} })); }
// 12-07 사용자 지시: 기본 꺼짐(켠 적이 있을 때만 붙인다)
export async function loadFabPersonaOn(api) { try { return (await api.pluginStorage.getItem(FAB_PERSONA_KEY)) === "on"; } catch { return false; } }

/** addonBotDef: 페르소나 공방 애드온의 botDefaults(있으면 할당을 그쪽으로 저장해 그쪽 메모리 값과 어긋나지 않게) */
export function createPersonaFit(api, { log = (...a) => console.log("[Dusk Atelier] 봇 맞춤 페르소나", ...a), addonBotDef = () => null } = {}) {
  let hooked = false, bots = {}, assigns = {}, lastHow = "";
  const bot = { ci: null, id: "", name: "", char: null };
  async function current({ withChar = false } = {}) {
    const ci = await api.getCurrentCharacterIndex?.(), chi = await api.getCurrentChatIndex?.();
    if (ci == null || ci < 0) return null;
    const chat = await api.getChatFromIndex?.(ci, chi);
    if (!chat) return null;
    if (bot.ci !== ci || (withChar && !bot.char)) {
      let c = null;
      try { c = await readCharNow(api, ci); } catch { /* 봇 정보 없이 */ }
      bot.ci = ci; bot.id = c?.chaId ? String(c.chaId) : ""; bot.name = c?.name ?? "";
      bot.char = withChar ? c : null;   // 카드 통째 복사는 크니 AI로 맞출 때만 들고 있는다
    }
    return { ci, chi, chat, botId: bot.id, botName: bot.name, char: bot.char };
  }
  async function personasNow() {
    const db = await api.getDatabase(["personas", "selectedPersona"]);
    return { personas: Array.isArray(db?.personas) ? db.personas : [], selected: Number(db?.selectedPersona) || 0 };
  }
  const anyData = () => Object.keys(bots).length > 0 || Object.keys(assigns).length > 0;
  async function reload() { [bots, assigns] = await Promise.all([loadFits(api), loadBotDefaults(api)]); return anyData(); }

  const isSide = createSideCheck(api);
  async function beforeRequest(messages, type) {
    try {
      if (type && type !== "model") return messages;
      if (await isSide(messages, type)) return messages;
      await reload();
      if (!anyData()) return swapPersona(messages, {}).messages;
      const cur = await current();
      if (!cur?.botId) return swapPersona(messages, {}).messages;
      const { personas, selected } = await personasNow();
      const plan = planFit({ personas, selected, bound: cur.chat.bindedPersona || "", assigned: assigns[cur.botId]?.pid ?? "", fits: bots[cur.botId] ?? {} });
      if (!plan.text) { lastHow = "none"; return swapPersona(messages, {}).messages; }
      const ins = plan.inserted;
      let parsed = "";
      if (ins?.personaPrompt && typeof api.parseRisuChat === "function") { try { parsed = String(await api.parseRisuChat(ins.personaPrompt) ?? ""); } catch { /* 예전 리스 */ } }
      const from = personaVariants(ins?.personaPrompt, { user: ins?.name ?? "", char: cur.botName, parsed });
      const note = plan.wanted && ins && plan.wanted.name && plan.wanted.name !== ins.name ? nameNote(plan.wanted.name) : "";
      const r = swapPersona(messages, { from, to: plan.text, note });
      lastHow = r.how;
      return r.messages;
    } catch (e) {
      log("넣지 못함", e?.message ?? e);
      return messages;
    }
  }
  async function hook() {
    if (hooked || typeof api.addRisuReplacer !== "function") return hooked;
    try { await api.addRisuReplacer("beforeRequest", beforeRequest); hooked = true; } catch (e) { log("훅 등록 실패", e?.message ?? e); }
    return hooked;
  }
  async function start() { if (await reload()) await hook(); return hooked; }
  async function stop() {
    if (hooked && typeof api.removeRisuReplacer === "function") { try { await api.removeRisuReplacer("beforeRequest", beforeRequest); } catch { /* 다음 시작에 정리 */ } }
    hooked = false;
  }

  // ── 화면용 ──
  /** 지금 채팅 기준 상태 */
  async function info() {
    await reload();
    const cur = await current();
    const { personas, selected } = await personasNow();
    if (!cur) return { cur: null, personas, selected };
    const assigned = cur.botId ? assigns[cur.botId]?.pid ?? "" : "";
    const fits = cur.botId ? bots[cur.botId] ?? {} : {};
    const plan = planFit({ personas, selected, bound: cur.chat.bindedPersona || "", assigned, fits });
    return { cur, personas, selected, bound: cur.chat.bindedPersona || "", assigned, fits, plan, hooked, lastHow,
      stale: (pid) => { const f = fits[pid], p = personas.find((x) => x?.id === pid); return !!(f?.base && p && f.base !== textHash(p.personaPrompt)); } };
  }
  async function assign(botId, pid, botName = "") {
    if (!botId) return;
    const ad = addonBotDef();
    if (ad?.set) await ad.set(botId, pid, botName);
    else {
      const map = { ...(await loadBotDefaults(api)) };
      if (pid) map[botId] = { pid, bot: botName }; else delete map[botId];
      await saveBotDefaults(api, map);
    }
    await reload(); if (anyData()) await hook();
  }
  async function saveFit(botId, pid, { text, how = "edit", base = "", bot: botName = "" }) {
    if (!botId || !pid) return;
    const all = await loadFits(api);
    const prev = all[botId]?.[pid] ?? {};
    all[botId] = { ...(all[botId] ?? {}), [pid]: { ...prev, text: String(text ?? "").trim(), on: true, how, base: base || prev.base || "", bot: botName || prev.bot || "", at: Date.now() } };
    await saveFits(api, all);
    await reload(); await hook();
  }
  async function setOn(botId, pid, on) {
    const all = await loadFits(api);
    if (!all[botId]?.[pid]) return;
    all[botId][pid] = { ...all[botId][pid], on: !!on };
    await saveFits(api, all); await reload();
  }
  async function removeFit(botId, pid) {
    const all = await loadFits(api);
    if (!all[botId]?.[pid]) return;
    delete all[botId][pid];
    if (!Object.keys(all[botId]).length) delete all[botId];
    await saveFits(api, all); await reload();
  }
  /** AI로 맞추기. mode "ask" → [{title,text}] 여러 개, "order" → [{title:"",text}] 하나 */
  async function generate({ persona, mode = "ask", instruction = "", base = "", count = 3, pick = null, signal }) {
    const cur = await current({ withChar: true });
    if (!cur) throw new Error("열린 채팅이 없어요. 봇 채팅을 연 뒤 해 주세요.");
    const msgs = fitPrompt({ persona: { name: persona?.name ?? "", text: persona?.personaPrompt ?? "" }, bot: botBrief(cur.char), mode, instruction, count, base });
    const out = await runAITask("페르소나 맞추기", api, msgs, pick ?? { mode: "submodel", label: "페르소나 맞추기" }, signal);
    const text = typeof out === "string" ? out : String(out?.content ?? out?.result ?? "");
    const list = mode === "ask" ? readSamples(text) : [{ title: "", text: readOne(text) }];
    const good = list.filter((x) => x.text && x.text.length >= 10);
    if (!good.length) throw new Error("AI 답에서 설명을 찾지 못했어요. 다시 해 주세요.");
    return good;
  }
  return { start, stop, beforeRequest, info, current, assign, saveFit, setOn, removeFit, generate, isHooked: () => hooked, baseOf: (p) => textHash(p?.personaPrompt) };
}
