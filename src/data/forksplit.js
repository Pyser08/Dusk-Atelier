// 신고 #378·#379: 분기·복사한 채팅은 원본의 기억 번호(risupotWikiScopeId)를 그대로 들고 온다. 첫 기록이 될 때까지 원본과 한 폴더를 봐서
//   · 분기에서 기억을 지우거나 고치면 원본 채팅의 기억이 지워지거나 고쳐졌고
//   · 분기 뒤의 일이 새 분기에 섞였다.
// 화면·기록이 분기 채팅을 처음 볼 때 여기서 제 번호를 주고, 기억은 분기한 시점까지만 옮겨 담는다(memorystore3.adoptFolder).
import { ChatScopeManager } from "../engine/pot/chat-scope.js";
import { SCOPE_FIELD } from "../engine/chatkey.js";
import { isChatGenerating } from "../engine/chattext.js";

const text = (v) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
// 같은 번호를 쓰는 다른 채팅이 있고 그 번호가 제 id가 아니면 분기일 수 있다(글을 안 읽고 이름표만으로 보는 값싼 확인)
export function maybeCopy(character, chat, ti) {
  const key = text(chat?.[SCOPE_FIELD]); if (!key || key === text(chat?.id)) return false;
  return (character?.chats ?? []).some((c, i) => i !== ti && text(c?.[SCOPE_FIELD]) === key);
}

export function createForkSplit(api, { store, wiki = () => null, log = () => {} } = {}) {
  const mgr = new ChatScopeManager(api), notCopy = new Set(), stuck = new Set(), running = new Map();
  const at = (chaId, key) => `${chaId}|${key}`;
  async function run(ci, ti, given) {
    const character = given?.character ?? await api.getCharacterFromIndex(ci), chat = given?.chat ?? await api.getChatFromIndex(ci, ti);
    if (!character || !chat || !maybeCopy(character, chat, ti)) return { key: null, shared: false };
    const chaId = String(character.chaId ?? ci), was = text(chat[SCOPE_FIELD]), memo = `${chaId}|${text(chat.id)}|${was}|${character.chats.filter((c) => text(c?.[SCOPE_FIELD]) === was).length}`;
    if (notCopy.has(memo)) return { key: null, shared: false };
    const r = await mgr.resolveAt(character, chat, ci, ti);
    if (!r.duplicate) { notCopy.add(memo); return { key: null, shared: false }; }
    // 답변을 쓰는 중에 채팅을 다시 저장하면 쓰던 글이 사라질 수 있다 → 끝난 뒤에 나눈다
    if (!given && (isChatGenerating(character) || isChatGenerating({ chats: [chat] }))) { stuck.add(at(chaId, was)); return { key: was, shared: true }; }
    const key = r.candidateChatKey, idx = await store.getIndex();
    if (idx.settings?.inject?.forkInherit !== false) await store.adoptFolder?.(chaId, was, key, { messages: chat.message ?? [] });
    if (!await mgr.pin(ci, ti, chat, key)) {
      // 위키 런타임이 같은 때 먼저 나눴으면 그걸로 됐다
      const now = await api.getChatFromIndex(ci, ti).catch(() => null);
      if (text(now?.[SCOPE_FIELD]) !== key) { stuck.add(at(chaId, was)); return { key: was, shared: true }; }
    }
    mgr.completeFork(chaId, ti, was); stuck.delete(at(chaId, was)); chat[SCOPE_FIELD] = key;
    // 열려 있던 위키가 아직 원본을 보고 있으면 새 번호로 다시 연다
    try { const w = wiki(); if (w && (!w.scope || (String(w.scope.characterId) === chaId && String(w.scope.chatKey) === was))) await w.refresh(); } catch (e) { log("나눈 채팅의 위키를 다시 열지 못함:", e?.message ?? e); }
    return { key, shared: false, split: true, was };
  }
  return {
    // 반환 { key: 이 채팅이 쓸 번호(바뀐 것이 없으면 null), shared: 아직 원본과 같은 번호를 쓰는가 }
    ensure(ci, ti, given = null) {
      const k = `${ci}:${ti}`; if (running.has(k)) return running.get(k);
      const p = run(ci, ti, given).finally(() => { if (running.get(k) === p) running.delete(k); }); running.set(k, p); return p;
    },
    // 아직 나누지 못한 채팅의 번호인가 — 지우기처럼 되돌릴 수 없는 일은 이때 하지 않는다
    sharedKey: (chaId, key) => stuck.has(at(chaId, key)),
  };
}
