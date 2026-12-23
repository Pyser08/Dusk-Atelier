// 회귀 (v1.9.2): 고른 인물의 기억만 들고 같은 봇에 새 채팅을 만든다. 원래 채팅과 그 기억은 건드리지 않는다.
import { newId } from "../engine/util.js";
import { regressSlice, continueSlice } from "../engine/regress.js";
import { normalizeWikiScope } from "../engine/pot/wiki-schema.js";
import { CHAT_SCOPE_FIELD } from "../engine/pot/chat-scope.js";
import { isUserMessage, messageIdentity, messageIdOf } from "../engine/chattext.js";
import { chatKeyOf } from "../engine/chatkey.js";
import { stripVirtualContext } from "../engine/bardwikiadapt.js";

// opts: { store, folder, who, name, mode, carryLast, copyVars, isGenerating(ch), Busy }
export async function createRegressChat(api, charIndex, opts) {
  const { store, folder, who, isGenerating = () => false, Busy = Error } = opts;
  const ch = await api.getCharacterFromIndex(charIndex);
  if (!ch) throw new Error("캐릭터를 찾지 못했어요.");
  if (String(ch.chaId) !== String(folder.chaId)) throw new Error("기억과 캐릭터가 맞지 않아요. 다시 열어 주세요.");
  if (isGenerating(ch)) throw new Busy();
  const id = newId();
  // mode "continue": 기억 전체를 들고 이어서 하기 · 그 밖: 고른 인물만 회귀
  const cont = opts.mode === "continue";
  const probe = cont ? continueSlice(folder) : regressSlice(folder, who);
  if (!probe) throw new Error("그 인물의 기억을 찾지 못했어요.");
  const label = (opts.name || (cont ? `이어서 · ${folder.chatName || ch.name || "기억"}` : `회귀 · ${probe.person}`)).slice(0, 120);
  const scope = { characterId: ch.chaId, chatKey: id, characterName: ch.name ?? "", chatName: label };
  const plan = cont ? { ...continueSlice(folder, { scope }), person: "모두" } : regressSlice(folder, who, { scope, fromChat: folder.chatName ?? "" });
  let wikiOk = !!plan.slice.wiki;
  // 12-10: 기록 고치기 흔적(lock·edited_ms) 때문에 위키가 통째로 빠지지 않게 먼저 뗀다
  if (wikiOk) { try { for (const d of Object.values(plan.slice.wiki?.documents ?? {})) if (d && typeof d === "object") { delete d.lock; delete d.edited_ms; } plan.slice.wiki = normalizeWikiScope(plan.slice.wiki); } catch { delete plan.slice.wiki; wikiOk = false; } }
  // 새 채팅: 메시지 없이 시작 → 봇의 첫 메시지가 나온다. 위키 범위 ID를 채팅 ID로 고정해 이 위키가 이 채팅에 붙게 한다.
  // 이어서 하기: 원래 채팅의 마지막 봇 응답을 새 채팅 첫 메시지로 옮겨, 방금 출력된 것처럼 이어 간다.
  // 이미 기억에 반영된 응답이므로 분석 위치(cursor)를 그 메시지로 맞춰 다시 분석하지 않게 한다.
  let carryMsg = null;
  const srcChat = (ch.chats ?? []).find((c, i) => chatKeyOf(c, i) === String(folder.chatId)) ?? (ch.chats ?? []).find((c) => String(c?.id) === String(folder.chatId));   // 신고 #323-9: 갈라졌거나 id가 겹쳐 기억 열쇠가 따로인 채팅은 id로 못 찾았다
  // 12-18 원래 채팅 변수 가져오기(기본 꺼짐): 같은 봇 안의 새 채팅이라 변수 이름이 그대로 맞는다. 리스 채팅 변수는 scriptstate('$이름')에 있다.
  // 장면·진행도 같은 값을 든 변수면 옛 진행이 새 채팅에 따라온다(화면 안내 문구).
  let vars = null;
  if (opts.copyVars) {
    if (!srcChat) throw new Error("원래 채팅을 찾지 못해 변수를 가져올 수 없어요. 변수 가져오기를 끄거나 원래 채팅이 있는지 확인해 주세요.");
    const st = srcChat.scriptstate;
    vars = st && typeof st === "object" ? structuredClone(st) : {};
  }
  if (cont && opts.carryLast !== false) {
    const msgs = srcChat ? stripVirtualContext({ message: srcChat.message ?? [] }).message ?? [] : [];
    for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i] && !isUserMessage(msgs[i]) && String(msgs[i].data ?? "").trim()) { carryMsg = structuredClone(msgs[i]); break; }
    if (carryMsg) { carryMsg.time = Date.now(); delete carryMsg.generationInfo; }
  }
  const chat = { id, message: carryMsg ? [carryMsg] : [], note: "", name: label, localLore: [], supaMemory: false, fmIndex: -1, [CHAT_SCOPE_FIELD]: id };
  if (vars) chat.scriptstate = vars;
  const fresh = await api.getCharacterFromIndex(charIndex);
  if (!fresh || fresh.chaId !== ch.chaId) throw new Error("캐릭터가 그 사이 바뀌었어요. 다시 시도해 주세요.");
  if (isGenerating(fresh)) throw new Busy();
  // 기억을 먼저 써 둔다(채팅이 생기자마자 열려도 기억이 있게). 채팅 추가에 실패하면 지운다.
  await store.updateFolder(String(ch.chaId), id, (f) => { Object.assign(f, plan.slice, { botName: ch.name ?? "", chatName: label, chatIndex: 0, cursor: carryMsg ? { at: 0, mid: messageIdOf(carryMsg) ?? null, h: messageIdentity(carryMsg) } : null }); });
  try {
    // 리스가 새 채팅을 만들 때처럼 목록 맨 위(0번)에 넣고 그 채팅으로 이동한다
    await api.setCharacterToIndex(charIndex, { ...fresh, chats: [chat, ...(fresh.chats ?? [])], chatPage: 0 });
    const check = await api.getCharacterFromIndex(charIndex);
    if (check?.chaId !== ch.chaId || !(check.chats ?? []).some((c) => c?.id === id)) throw new Error("새 채팅을 추가한 뒤 확인에서 보이지 않아요. 채팅 목록을 확인해 주세요.");
  } catch (e) { await store.deleteFolder?.(String(ch.chaId), id).catch(() => {}); throw e; }
  return { chat, chatIndex: 0, carried: !!carryMsg, person: plan.person, counts: { ...plan.counts, wiki: wikiOk, vars: vars ? Object.keys(vars).length : null } };
}
