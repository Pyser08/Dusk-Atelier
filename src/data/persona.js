import { readCharNow } from "./apiread.js";
var PERSONA_KEY = "rbm:persona:v1";
var isBlocked = (e) => !!e?.hostBlocked || /still loading|not loaded/i.test(String(e?.message ?? e));
export var INJECTED_KEY = "rbm:personaInjected:v1";
export async function loadPersonaMap(api) {
  try {
    const raw = await api.pluginStorage.getItem(PERSONA_KEY);
    const v = raw ? typeof raw === "string" ? JSON.parse(raw) : raw : null;
    if (v && typeof v === "object") return { map: v.map ?? {}, injectedIndex: v.injectedIndex ?? {}, chatInjected: v.chatInjected ?? {} };
  } catch {
  }
  return { map: {}, injectedIndex: {} };
}
export async function savePersonaMap(api, data) {
  await api.pluginStorage.setItem(PERSONA_KEY, JSON.stringify(data));
  return data;
}
export async function setPersonaLink(api, personaId, moduleId, on, orderIds) {
  const data = await loadPersonaMap(api);
  const cur = data.map[personaId] ?? [];
  let next = on ? cur.includes(moduleId) ? cur : [...cur, moduleId] : cur.filter((x) => x !== moduleId);
  if (orderIds) {
    const pos = new Map(orderIds.map((x, i) => [x, i]));
    next = [...next].sort((a, b) => (pos.get(a) ?? 1e9) - (pos.get(b) ?? 1e9));
  }
  if (next.length) data.map[personaId] = next;
  else delete data.map[personaId];
  await savePersonaMap(api, data);
  return data;
}
export var hasPersonaLinks = (data) => Object.keys(data?.map ?? {}).length > 0;
var last = "", lastPre = "";
export async function syncPersonaModules(api, { force = false } = {}) {
  const data = await loadPersonaMap(api);
  let inj = await api.pluginStorage.getItem(INJECTED_KEY);
  if (typeof inj === "string") {
    try {
      inj = JSON.parse(inj);
    } catch {
      inj = null;
    }
  }
  const injected = { ...inj && typeof inj === "object" ? inj : {} };
  if (!hasPersonaLinks(data) && !Object.keys(injected).length && !Object.keys(data.chatInjected ?? {}).length) return { changed: false };
  const db = await api.getDatabase(["personas", "selectedPersona"]);
  if (!db) return { changed: false };
  const persona = db.personas?.[db.selectedPersona ?? 0];
  const want = persona?.id ? data.map[persona.id] ?? [] : [];
  const ci = await api.getCurrentCharacterIndex();
  // 봇 데이터(채팅 포함)는 무겁다: 페르소나·봇 번호·채팅이 그대로면 읽지 않고 끝낸다
  const pre = JSON.stringify([persona?.id, ci, [...want].sort(), Object.keys(data.chatInjected ?? {}).length ? await api.getCurrentChatIndex() : 0]);
  if (!force && pre === lastPre && last) return { changed: false };
  const ch = ci >= 0 ? await readCharNow(api, ci) : null;
  if (!ch?.chaId) return { changed: false };
  const key = JSON.stringify([persona?.id, ch.chaId, [...want].sort(), Object.keys(data.chatInjected ?? {}).length ? await api.getCurrentChatIndex() : 0]);
  if (!force && key === last) {
    lastPre = pre;
    return { changed: false };
  }
  let changed = false;
  data.chatInjected ??= {};
  const dropFromChat = async (chaId) => {
    const rec = data.chatInjected[chaId];
    if (!rec) return;
    try {
      const chat = await api.getChatFromIndex(rec.idx, rec.chatIdx);
      if (chat && (rec.chatId === void 0 || chat.id === rec.chatId) && Array.isArray(chat.modules)) {
        const n = chat.modules.filter((x) => !rec.ids.includes(x));
        if (n.length !== chat.modules.length) {
          chat.modules = n;
          await api.setChatToIndex(rec.idx, rec.chatIdx, chat);
        }
      }
    } catch (e) {
      console.warn("[Dusk Atelier] 채팅에서 페르소나 모듈 빼기 실패", e);
    }
    delete data.chatInjected[chaId];
    changed = true;
  };
  for (const [chaId, ids] of Object.entries(injected)) {
    if (chaId === ch.chaId) continue;
    const idx = data.injectedIndex[chaId];
    const other = typeof idx === "number" ? await api.getCharacterFromIndex(idx) : null;
    if (other && other.chaId !== chaId) continue;   // 신고 #211 3-8: 봇 순서가 바뀌었으면 기록을 남겨 다음에 다시 시도(엉뚱한 봇을 건드리지 않음)
    if (other?.chaId === chaId && Array.isArray(other.modules)) {
      const before = other.modules.length;
      other.modules = other.modules.filter((x) => !ids.includes(x));
      if (other.modules.length !== before) {
        try {
          await api.setCharacterToIndex(idx, other);
        } catch (e) {
          console.warn("[Dusk Atelier] 페르소나 모듈 빼기 실패", e);
          continue;   // 빼지 못했으면 추적 기록을 지우지 않는다
        }
      }
    }
    delete injected[chaId];
    delete data.injectedIndex[chaId];
    changed = true;
  }
  for (const chaId of Object.keys(data.chatInjected)) if (chaId !== ch.chaId) await dropFromChat(chaId);
  const prev = injected[ch.chaId] ?? [];
  let mods = Array.isArray(ch.modules) ? [...ch.modules] : [];
  const drop = prev.filter((x) => !want.includes(x));
  const nextOf = (l) => { const n = l.filter((x) => !drop.includes(x)); for (const id of want) if (!n.includes(id)) n.push(id); return n; };
  let viaChat = false;
  if (JSON.stringify(nextOf(mods)) !== JSON.stringify(mods)) {
    try {
      // 신고 #323-0: ch는 다른 채팅의 글을 뺀 얇은 사본이라 그대로 저장하면 그 채팅들이 비워진다 → 저장 직전에 봇을 통째로 새로 읽어 모듈만 바꾼다
      const full = await api.getCharacterFromIndex(ci);
      if (full?.chaId !== ch.chaId) return { changed };   // 그 사이 봇 순서가 바뀜 — 다음에 다시 한다
      mods = Array.isArray(full.modules) ? [...full.modules] : [];
      full.modules = nextOf(mods);
      await api.setCharacterToIndex(ci, full);
      changed = true;
    } catch (e) {
      if (!isBlocked(e)) throw e;
      viaChat = true;
    }
  }
  if (viaChat || data.chatInjected[ch.chaId]) {
    const chatIdx = await api.getCurrentChatIndex();
    const rec = data.chatInjected[ch.chaId];
    if (rec && (rec.chatIdx !== chatIdx || !want.length)) await dropFromChat(ch.chaId);
    if (viaChat && want.length && chatIdx >= 0) {
      const chat = await api.getChatFromIndex(ci, chatIdx);
      if (chat) {
        const cm = Array.isArray(chat.modules) ? [...chat.modules] : [];
        const old = data.chatInjected[ch.chaId]?.ids ?? [];
        let n = cm.filter((x) => !old.includes(x) || want.includes(x));
        for (const id of want) if (!n.includes(id) && !mods.includes(id)) n.push(id);
        if (JSON.stringify(n) !== JSON.stringify(cm)) {
          chat.modules = n;
          await api.setChatToIndex(ci, chatIdx, chat);
          changed = true;
        }
        data.chatInjected[ch.chaId] = { idx: ci, chatIdx, chatId: chat.id, ids: want.filter((id) => !mods.includes(id)) };
      }
    }
  }
  if (want.length && !viaChat) {
    injected[ch.chaId] = [...want];
    data.injectedIndex[ch.chaId] = ci;
  } else {
    delete injected[ch.chaId];
    delete data.injectedIndex[ch.chaId];
  }
  await api.setDatabaseLite({ [INJECTED_KEY]: injected });
  await savePersonaMap(api, data);
  last = key;
  lastPre = pre;
  return { changed, persona: persona?.name, count: want.length };
}
export var resetPersonaSyncCache = () => {
  last = "";
  lastPre = "";
};
