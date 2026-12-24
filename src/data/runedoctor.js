// 12-10 루네 점검 런타임: 플러그인이 볼 수 있는 리스 상태를 넓게 모으고(장기기억이 있으면 기억·캐시 기록도), 루네에게 묻고,
// 제안한 동작을 '적용'·'되돌리기'한다. 리스 데이터는 적용 직전에 다시 읽어 점검 때와 같은 항목인지 확인하고 쓴다(그사이 바뀌었으면 안 씀).
import { buildSnapshot, doctorMessages, parseDoctor, describeAction, loreApply, regexToggle, fingerprint, redact, DUSK_SETTINGS, RISU_SETTINGS } from "../engine/runedoctor.js";
import { runAITask } from "../engine/runai.js";
import { pickForDusk, runeDefaultPick } from "./modelhub.js";
import { logModel, usageIn } from "../engine/gemtail.js";
import { dropPingLogs } from "../engine/keepalive.js";
// memlog.js를 가져오면 공유 모듈이 되어 옛 본체에서 장기기억이 깨진다 → 전역 기록 통로를 직접 쓴다(장기기억이 없으면 조용히 넘어감)
const logEvent = (e) => { try { return globalThis.__duskMemLogAll?.instance?.add?.(e) ?? null; } catch { return null; } };

const UNDO_KEY = "dusk.rune.doctorUndo", UNDO_MAX = 30;
const DB_KEYS = ["modules", "enabledModules", "personas", "plugins", "temperature", "maxContext", "maxResponse", "frequencyPenalty", "PresensePenalty", "seperateModelsForAxModels", "seperateModels", "selectedPersona"];
const textOf = (c) => (typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => (typeof p === "string" ? p : p?.text ?? "")).join("") : "");
const hostOf = (u) => String(u ?? "").match(/^https?:\/\/([^/:?]+)/)?.[1] ?? (String(u ?? "").startsWith("plugin://") ? String(u).slice(0, 40) : "?");

// 신고 #333: Cellar(선택 저장 서버)가 있는지 찾는 신호는 안 쓰는 사람에겐 늘 실패(127.0.0.1 · 500)라, 루네가 보조 모델이 끊긴 줄 알았다 → 뺀다
export const dropCellarProbe = (logs) => (Array.isArray(logs) ? logs.filter((l) => !/\/cellar\/health(?:[?#]|$)/.test(String(l?.url ?? ""))) : logs);
// 요청 본문 → 칸 목록(OpenAI messages · Gemini contents · Anthropic system+messages)
export function requestCells(body) {
  let b = null; try { b = typeof body === "string" ? JSON.parse(body) : body; } catch { return []; }
  if (!b || typeof b !== "object") return [];
  const out = [];
  if (b.systemInstruction) out.push({ role: "system(지시)", text: textOf(b.systemInstruction?.parts?.map?.((p) => p?.text ?? "") ?? "") });
  if (typeof b.system === "string" || Array.isArray(b.system)) out.push({ role: "system", text: Array.isArray(b.system) ? b.system.map((x) => x?.text ?? "").join("") : b.system });
  for (const m of Array.isArray(b.messages) ? b.messages : []) out.push({ role: m?.role ?? "?", text: textOf(m?.content) });
  for (const m of Array.isArray(b.contents) ? b.contents : []) out.push({ role: m?.role ?? "?", text: (m?.parts ?? []).map((p) => p?.text ?? (p?.inlineData ? `[첨부 ${p.inlineData.mimeType}]` : "")).join("") });
  return out;
}

export function createRuneDoctor(api, { env = () => ({}), log = () => {}, run = runAITask } = {}) {
  let refs = {}, labels = {}, ctxIds = null;
  async function pick() {
    let m = ""; try { const v = await api.pluginStorage?.getItem?.("dusk.rune.model"); if (["submodel", "model", "dusk"].includes(v)) m = v; } catch { /* 기본 */ }
    if (!m) return runeDefaultPick("루네 점검");   // 12-18 신고 #267: 고르지 않았으면 장기기억 분석 모델 칸을 따른다
    return m === "dusk" ? pickForDusk(api, "director") : { mode: m, stage: "루네 점검" };
  }
  // ── 모으기(볼 수 있는 만큼 넓게, 실패한 칸은 빼고 계속) ──
  async function collect({ focus = "general" } = {}) {
    let envv = {}; try { envv = (await env()) ?? {}; } catch { envv = {}; }
    const raw = { env: envv, focus };
    let ci = -1, ti = -1;
    try { ci = await api.getCurrentCharacterIndex(); ti = await api.getCurrentChatIndex(); } catch { /* 채팅 밖 */ }
    try { if (ci >= 0) raw.char = await api.getCharacterFromIndex(ci); } catch (e) { log("캐릭터 읽기 실패", e?.message ?? e); }
    try { if (ci >= 0 && ti >= 0) raw.chat = await api.getChatFromIndex(ci, ti); } catch (e) { log("채팅 읽기 실패", e?.message ?? e); }
    ctxIds = { ci, ti, chaId: raw.char?.chaId ?? null, chatId: raw.chat?.id ?? null };
    let db = null; try { db = await api.getDatabase?.(DB_KEYS); } catch (e) { log("리스 설정 읽기 실패", e?.message ?? e); }
    if (db) {
      raw.db = db; raw.modules = db.modules ?? []; raw.enabledModules = db.enabledModules ?? []; raw.charModules = raw.char?.modules ?? [];
      raw.plugins = (db.plugins ?? []).map((p) => ({ name: p?.displayName || p?.name, enabled: p?.enabled, version: p?.version, args: p?.realArg && Object.keys(p.realArg).length ? Object.fromEntries(Object.entries(p.realArg).filter(([k]) => !/key|token|secret|password|auth/i.test(k)).slice(0, 12)) : null }));
      const ps = db.personas ?? [], sel = ps[db.selectedPersona] ?? null; raw.personas = { selected: sel?.name ?? "", descLen: String(sel?.personaPrompt ?? "").length, count: ps.length };
    }
    raw.gen = (raw.chat?.message ?? []).map((m, i) => (m?.generationInfo ? { at: i, ...m.generationInfo } : null)).filter(Boolean).slice(-6).map(({ at, model, inputTokens, outputTokens, maxContext }) => ({ at, model, inputTokens, outputTokens, maxContext }));
    try {
      // 12-18 캐시 유지 핑은 직전 본 요청과 같은 본문이라 '메인(기억 있음)'으로 잘못 세인다 → 빼고 본다
      const logs = dropCellarProbe(dropPingLogs(await api.getFetchLogs?.()));
      if (Array.isArray(logs)) {
        raw.fetch = logs.slice(0, 10).map((l) => { const body = typeof l?.body === "string" ? l.body : JSON.stringify(l?.body ?? l?.requestBody ?? ""), u = usageIn(String(l?.response ?? "")), st = Number(l?.status) || null;
          return { kind: /\/cellar\//.test(String(l?.url ?? "")) ? "Cellar 저장(모델 아님)" : body.includes("[Dusk Memory") ? "메인(기억 있음)" : body.includes("Return one JSON object only") ? "Dusk 보조" : "기타", host: hostOf(l?.url), model: logModel(l), status: st, bytes: body.length, usage: u.input != null ? u : null, err: st >= 400 ? String(l?.response ?? "").slice(0, 300) : "" }; });
        const main = logs.find((l) => String(l?.body ?? "").includes("[Dusk Memory")) ?? logs.find((l) => /"(messages|contents)"\s*:/.test(String(l?.body ?? "")));
        if (main) { const cells = requestCells(main.body), keep = cells.length > 50 ? [...cells.slice(0, 25), { role: "…", text: `(가운데 ${cells.length - 45}칸 생략)` }, ...cells.slice(-20)] : cells;
          const chatTexts = new Set((raw.chat?.message ?? []).slice(-80).map((m) => String(m?.data ?? "").replace(/\s+/g, "").slice(0, 40)).filter((t) => t.length >= 10));
          raw.lastMain = keep.map((c) => { const isChat = chatTexts.has(String(c.text ?? "").replace(/\s+/g, "").slice(0, 40)); return { role: c.role, chars: String(c.text ?? "").length, chat: isChat, head: isChat ? "" : String(c.text ?? "").slice(0, 120) }; }); }
      }
    } catch (e) { log("요청 기록 읽기 실패", e?.message ?? e); }
    try { const x = await globalThis.__duskDoctorExtra?.get?.(); if (x) { raw.dusk = { settings: x.settings ?? {}, fails: x.fails ?? [], events: x.events ?? [], other: x.other ?? null }; raw.extra = x.extra ?? null; } } catch (e) { log("장기기억 정보 읽기 실패", e?.message ?? e); }
    raw.dusk ??= { settings: {}, fails: (globalThis.__duskMemLog?.items ?? []).slice(-12), events: (globalThis.__duskMemLogAll?.items ?? []).slice(-25) };
    return raw;
  }
  // ── 점검 ──
  async function diagnose({ question = "", focus = "general", context = "", budget = 26000 } = {}) {
    const raw = await collect({ focus });
    const snap = buildSnapshot(raw, { budget }); refs = snap.refs; labels = labelsOf(raw, refs);
    const text = await run("루네 점검", api, doctorMessages(snap.text, { question, focus, context }), await pick());
    const res = parseDoctor(text, refs);
    return { ...res, cards: res.actions.map((a) => ({ action: a, text: describeAction(a, refs, labels), why: a.why })), snapshotChars: snap.text.length, snapshot: snap.text };
  }
  function labelsOf(raw, rf) {
    const out = {};
    for (const [id, r] of Object.entries(rf)) {
      if (r.kind === "module") { out[id] = `'${(raw.modules ?? []).find((m) => m.id === r.moduleId)?.name ?? r.moduleId}'`; continue; }
      const list = r.owner === "char" ? (r.kind === "lore" ? raw.char?.globalLore : raw.char?.customscript) : r.owner === "chat" ? raw.chat?.localLore : (() => { const m = (raw.modules ?? []).find((x) => x.id === r.owner); return r.kind === "lore" ? m?.lorebook : m?.regex; })();
      out[id] = `'${String(list?.[r.index]?.comment ?? "").slice(0, 30) || id}'(${r.where})`;
    }
    return out;
  }
  // ── 적용 · 되돌리기 ──
  async function loadUndo() { try { const v = JSON.parse((await api.pluginStorage?.getItem?.(UNDO_KEY)) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } }
  async function pushUndo(rec) { const l = await loadUndo(); l.push(rec); while (l.length > UNDO_MAX) l.shift(); await api.pluginStorage?.setItem?.(UNDO_KEY, JSON.stringify(l)); }
  const sameChat = async () => { const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex(); return ctxIds && ci === ctxIds.ci && ti === ctxIds.ti; };
  // 대상 위치 → { read(), write(next) } (매번 새로 읽음)
  async function slotOf(r) {
    if (r.owner === "char") { const ch = await api.getCharacterFromIndex(ctxIds.ci); if (!ch || ch.chaId !== ctxIds.chaId) throw new Error("캐릭터가 바뀌었어요. 다시 점검해 주세요.");
      const key = r.kind === "lore" ? "globalLore" : "customscript"; return { item: ch[key]?.[r.index], write: async (next) => { const list = [...(ch[key] ?? [])]; list[r.index] = next; await api.setCharacterToIndex(ctxIds.ci, { ...ch, [key]: list }); } }; }
    if (r.owner === "chat") { const chat = await api.getChatFromIndex(ctxIds.ci, ctxIds.ti); if (!chat || (ctxIds.chatId && chat.id !== ctxIds.chatId)) throw new Error("채팅이 바뀌었어요. 다시 점검해 주세요.");
      return { item: chat.localLore?.[r.index], write: async (next) => { const list = [...(chat.localLore ?? [])]; list[r.index] = next; await api.setChatToIndex(ctxIds.ci, ctxIds.ti, { ...chat, localLore: list }); } }; }
    const db = await api.getDatabase(["modules"]); const mods = db?.modules ?? [], mi = mods.findIndex((m) => m.id === r.owner); if (mi < 0) throw new Error("모듈을 찾지 못했어요.");
    const key = r.kind === "lore" ? "lorebook" : "regex";
    return { item: mods[mi]?.[key]?.[r.index], write: async (next) => { const fresh = (await api.getDatabase(["modules"]))?.modules ?? mods, j = fresh.findIndex((m) => m.id === r.owner); const m = { ...fresh[j] }; m[key] = [...(m[key] ?? [])]; m[key][r.index] = next; const all = [...fresh]; all[j] = m; await api.setDatabaseLite({ modules: all }); } };
  }
  const sigOf = (r, item) => (r.kind === "lore" ? fingerprint([item?.comment, item?.content]) : fingerprint([item?.comment, item?.in, item?.out]));
  async function apply(card) { const res = await applyRaw(card); logEvent({ area: "루네 점검", title: `적용: ${res.desc}`.slice(0, 160) }); return res; }
  async function applyRaw(card) {
    const a = card.action, desc = card.text ?? describeAction(a, refs, labels), at = Date.now();
    if (a.type === "dusk") {
      const ex = globalThis.__duskDoctorExtra; if (!ex?.setSetting) throw new Error("장기기억 애드온이 켜져 있어야 Dusk 설정을 고칠 수 있어요.");
      const before = await ex.setSetting(a.path, a.value); await pushUndo({ at, desc, type: "dusk", path: a.path, before, after: a.value }); return { ok: true, desc };
    }
    if (a.type === "risu") {
      const before = (await api.getDatabase([a.key]))?.[a.key]; await api.setDatabaseLite({ [a.key]: a.value }); await pushUndo({ at, desc, type: "risu", key: a.key, before, after: a.value }); return { ok: true, desc };
    }
    if (!(await sameChat())) throw new Error("점검한 뒤 다른 채팅으로 옮겼어요. 그 채팅에서 다시 점검해 주세요.");
    const r = refs[a.id]; if (!r) throw new Error("대상을 찾지 못했어요. 다시 점검해 주세요.");
    if (a.type === "module") {
      const mid = r.moduleId;
      if (a.scope === "global") { const cur = (await api.getDatabase(["enabledModules"]))?.enabledModules ?? []; const next = a.op === "on" ? [...new Set([...cur, mid])] : cur.filter((x) => x !== mid); await api.setDatabaseLite({ enabledModules: next }); await pushUndo({ at, desc, type: "modules", scope: "global", before: cur, after: next }); return { ok: true, desc }; }
      if (a.scope === "character") { const ch = await api.getCharacterFromIndex(ctxIds.ci), cur = ch.modules ?? [], next = a.op === "on" ? [...new Set([...cur, mid])] : cur.filter((x) => x !== mid); await api.setCharacterToIndex(ctxIds.ci, { ...ch, modules: next }); await pushUndo({ at, desc, type: "modules", scope: "character", ctx: ctxIds, before: cur, after: next }); return { ok: true, desc }; }
      const chat = await api.getChatFromIndex(ctxIds.ci, ctxIds.ti), cur = chat.modules ?? [], next = a.op === "on" ? [...new Set([...cur, mid])] : cur.filter((x) => x !== mid); await api.setChatToIndex(ctxIds.ci, ctxIds.ti, { ...chat, modules: next }); await pushUndo({ at, desc, type: "modules", scope: "chat", ctx: ctxIds, before: cur, after: next }); return { ok: true, desc };
    }
    const slot = await slotOf(r);
    if (!slot.item || sigOf(r, slot.item) !== r.sig) throw new Error("점검한 뒤 그 항목이 바뀌었어요. 다시 점검해 주세요.");
    const next = a.type === "lore" ? loreApply(slot.item, a) : regexToggle(slot.item, a.op === "on");
    await slot.write(next); await pushUndo({ at, desc, type: a.type, ref: r, ctx: ctxIds, before: slot.item, after: next });
    return { ok: true, desc };
  }
  // 가장 최근 적용부터 되돌린다(지금 값이 적용한 값 그대로일 때만)
  async function undo(index = -1) { const res = await undoRaw(index); logEvent({ area: "루네 점검", title: `되돌림: ${res.desc}`.slice(0, 160) }); return res; }
  async function undoRaw(index = -1) {
    const l = await loadUndo(); if (!l.length) throw new Error("되돌릴 게 없어요.");
    const k = index < 0 ? l.length - 1 : index, u = l[k]; if (!u) throw new Error("되돌릴 게 없어요.");
    if (u.type === "dusk") await globalThis.__duskDoctorExtra?.setSetting?.(u.path, u.before);
    else if (u.type === "risu") await api.setDatabaseLite({ [u.key]: u.before });
    else if (u.type === "modules") {
      if (u.scope === "global") await api.setDatabaseLite({ enabledModules: u.before });
      else if (u.scope === "character") { const ch = await api.getCharacterFromIndex(u.ctx.ci); if (ch?.chaId !== u.ctx.chaId) throw new Error("그 캐릭터를 찾지 못했어요."); await api.setCharacterToIndex(u.ctx.ci, { ...ch, modules: u.before }); }
      else { const chat = await api.getChatFromIndex(u.ctx.ci, u.ctx.ti); if (u.ctx.chatId && chat?.id !== u.ctx.chatId) throw new Error("그 채팅을 찾지 못했어요."); await api.setChatToIndex(u.ctx.ci, u.ctx.ti, { ...chat, modules: u.before }); }
    } else {
      const keep = ctxIds; ctxIds = u.ctx;
      try { const slot = await slotOf(u.ref); if (fingerprint(slot.item) !== fingerprint(u.after)) throw new Error("적용한 뒤 그 항목이 또 바뀌어서 되돌리지 않았어요."); await slot.write(u.before); } finally { ctxIds = keep; }
    }
    l.splice(k, 1); await api.pluginStorage?.setItem?.(UNDO_KEY, JSON.stringify(l));
    return { ok: true, desc: u.desc };
  }
  return { collect, diagnose, apply, undo, history: loadUndo, labels: () => ({ ...labels }), settings: () => ({ DUSK_SETTINGS, RISU_SETTINGS }), redact };
}
