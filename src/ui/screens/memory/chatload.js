// 봇의 채팅 목록. 이름·개수는 이미 읽은 캐릭터 정보에서 바로 만들고, 본문은 '지금 볼 채팅 하나'만 읽는다(v1.8.1 속도).
// 예전에는 채팅 전부를 getChatFromIndex로 다시 읽어 채팅이 많은 봇에서 탭 진입이 느렸다.
import { readChat } from "../../../data/apiread.js";
import { chatKeyOf, legacyChatKeyOf, SCOPE_FIELD } from "../../../engine/chatkey.js";
import { maybeCopy } from "../../../data/forksplit.js";
const metaItem = (bot, index) => {
  const meta = bot.character.chats?.[index];
  return { index, chat: null, loaded: false, id: chatKeyOf(meta, index), name: String(meta?.name ?? `채팅 ${index + 1}`), count: Array.isArray(meta?.message) ? meta.message.length : null };
};
// 12-22 튕김: 화면이 들고 있는 봇 정보에서 채팅 본문을 뺀다. 목록에 필요한 것은 이름·키·개수뿐인데, 모든 봇의 모든 채팅을 창을 닫은 뒤에도 붙잡고 있었다.
// 길이만 같은 빈 배열을 넣어 개수는 그대로 나온다. 본문은 loadChats가 볼 채팅 하나만 따로 읽는다. 원본은 고치지 않는다.
export const slimBot = (c) => (Array.isArray(c?.chats) ? { ...c, chats: c.chats.map((x) => (x && typeof x === "object"
  ? { id: x.id, name: x.name, [SCOPE_FIELD]: x[SCOPE_FIELD], message: Array.isArray(x.message) ? new Array(x.message.length) : undefined } : x)) } : c);
export const countOf = (c) => (c.count == null ? "" : ` (${c.count})`);

export async function loadChats(ctx, bot, force = false, want = null) {
  const cache = (ctx.state.chatCache ??= {}), n = bot.character.chats?.length ?? 0;
  let w = Math.max(0, Number(want ?? ctx.state.mem?.chatIndex ?? 0) || 0); if (w >= n) w = 0;   // 범위 밖이면 호출 쪽이 0으로 돌리므로 0을 읽는다
  let hit = cache[bot.id];
  if (force || !hit || Date.now() - hit.t >= 20000 || hit.n !== n) hit = cache[bot.id] = { t: Date.now(), n, v: Array.from({ length: n }, (_, i) => metaItem(bot, i)) };
  const it = hit.v[w];
  if (it && !it.loaded) {
    let chat = null; try { chat = await readChat(ctx.api, bot.index, w); } catch { /* 목록 정보로 대신 */ }
    // 신고 #378·#379: 분기한 채팅을 골랐으면 원본의 기억이 아니라 제 기억을 보여 준다
    if (chat && maybeCopy(bot.character, chat, w)) { try { const r = await ctx.memory?.fork?.ensure?.(bot.index, w); if (r?.split) chat = { ...chat, [SCOPE_FIELD]: r.key }; } catch { /* 지우기 쪽에서 막는다 */ } }
    it.chat = chat; it.loaded = true;
    if (chat) {
      it.id = chatKeyOf(chat, it.index); it.name = String(chat.name ?? it.name); it.count = (chat.message ?? []).length;
      // 예전 키(chat.id) 폴더의 기억을 범위 키 폴더로(한 번만) — 고른 채팅 화면이 비어 보이지 않게
      const old = legacyChatKeyOf(chat, it.index);
      if (old !== it.id) { try { await ctx.memory?.store?.adoptFolder?.(bot.id, old, it.id); } catch { /* 옮기기 실패는 막지 않음 */ } }
    }
  }
  return hit.v;
}
