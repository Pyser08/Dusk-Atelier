// v1.7.0 2단계: 화면이 쓰는 '기억 · 리수폿' 스위치 묶음. 저장은 인덱스(store.updateIndex)에, 흐름 반영은 flow.apply()로.
// 화면은 지금 열린 채팅을 기본으로 쓴다(currentChat). 다른 봇은 chaId를 직접 넘기면 된다.
import { readChar, readCharNow } from "./apiread.js";
import { cacheGen } from "./dbcache.js";
import { comboOf, memoryState, potCharOn, potState, scopeKeyOf, setMemoryForBot, setMemoryForChat, setMemoryGlobal, setPotChar, setPotForBot, setPotGlobal } from "../engine/memoryswitch.js";
import { chatKeyOf, legacyChatKeyOf } from "../engine/chatkey.js";
import { maybeCopy } from "./forksplit.js";

// 지금 리스에서 열린 봇·채팅. 열린 채팅이 없으면 null.
// 12-15 성능: 봇 이름·채팅 키만 필요한데 봇을 통째로(채팅까지) 읽었다. 23곳에서 부르고 일기 표시는 3초마다 →
// 같은 봇·채팅 번호면 RAW_CUR_TTL 동안 답을 재사용한다(Dusk 쓰기가 있으면 버림). 번호가 바뀌면 바로 다시 읽는다.
const RAW_CUR_TTL = 5000;
let curMemo = null;   // { api, g, key, at, p }
export async function currentChat(api) {
  try {
    const [ci, ti] = await Promise.all([Promise.resolve().then(() => api.getCurrentCharacterIndex()), Promise.resolve().then(() => api.getCurrentChatIndex())]);   // 12-21 둘을 같이 물어 기다림 절반
    if (!(ci >= 0) || !(ti >= 0)) return null;
    const key = `${ci}:${ti}`, g = cacheGen(), m = curMemo;
    if (m && m.api === api && m.g === g && m.key === key && Date.now() - m.at < RAW_CUR_TTL) return m.p;
    const ent = { api, g, key, at: Date.now(), p: null };
    ent.p = readCur(api, ci, ti).then((v) => { if (!v && curMemo === ent) curMemo = null; return v; });
    curMemo = ent;
    return ent.p;
  } catch {
    return null;
  }
}
async function readCur(api, ci, ti) {
  try {
    let c = await readCharNow(api, ci);   // #320-19: 이름표만 필요하다 — 같은 순간의 다른 읽기와 나눈다
    if (c && !c.chats?.[ti]) c = await api.getCharacterFromIndex(ci);   // 그 사이 새로 만든 채팅이면 바로 다시
    if (!c?.chaId) return null;
    const chat = c.chats?.[ti];
    const out = { ci, ti, chaId: String(c.chaId), botName: c.name ?? "", chatId: chatKeyOf(chat, ti), chatName: chat?.name ?? "" };
    Object.defineProperty(out, "legacyId", { value: legacyChatKeyOf(chat, ti), enumerable: false });   // 예전 키(옮기기용, 비교·저장에는 안 나옴)
    Object.defineProperty(out, "copy", { value: maybeCopy(c, chat, ti), enumerable: false });   // 신고 #378·#379: 원본과 같은 번호를 쓰는 분기일 수 있음
    return out;
  } catch {
    return null;
  }
}

// 열린 채팅 정보 캐시: 봇·채팅 위치(ci:ti)가 같으면 30초 동안 캐릭터 통째 복사(getCharacterFromIndex)를 다시 하지 않는다.
// 탭을 오갈 때마다 수백 ms씩 리스 화면까지 멈추던 원인(1.8.3). 위치는 가벼운 호출로 매번 확인하고, 쓰기·창 열기 때(cacheGen) 비운다.
const CUR_TTL = 30e3;
const wake = (idx, chaId = null) => { for (const [k, b] of Object.entries(idx.bots ?? {})) if (b?.paused && (chaId == null || k === String(chaId))) { b.paused = false; b.fails = 0; } };
export function createSwitches({ api, store, flow = null, fork = null, now = () => Date.now() }) {
  let curMemo = null, curByPos = null;
  async function cachedCurrent(fresh = false) {
    let ci, ti;
    try { [ci, ti] = await Promise.all([Promise.resolve().then(() => api.getCurrentCharacterIndex()), Promise.resolve().then(() => api.getCurrentChatIndex())]); } catch { return null; }   // 12-21 같이 물음
    if (!(ci >= 0) || !(ti >= 0)) return null;
    const pos = `${ci}:${ti}`, g = cacheGen();
    if (!fresh && curByPos && curByPos.pos === pos && curByPos.g === g && now() - curByPos.t < CUR_TTL) return curByPos.v;
    const v = await currentChat({ getCurrentCharacterIndex: async () => ci, getCurrentChatIndex: async () => ti, getCharacterFromIndex: (i) => readChar(api, i, ti, { fresh }) });   // 2.2.23 같이 읽기 · 11-24 fresh도 읽는 중인 같은 요청이 있으면 같이 기다림
    // 신고 #378·#379: 분기한 채팅이면 먼저 원본에서 떼어 낸다. 전에는 첫 기록 전까지 원본의 기억을 보여 줘, 여기서 지우거나 고치면 원본이 바뀌었다
    let shared = false; if (v?.copy && fork) { try { const r = await fork.ensure(ci, ti); if (r.split) v.chatId = r.key; shared = r.shared; } catch { shared = true; } }
    // 예전 키(chat.id) 폴더에 쌓인 기억을 지금 범위 키 폴더로 옮긴다(한 번만). 화면이 빈 폴더를 보던 문제(2.0.0)
    if (v && !shared && v.legacyId && v.legacyId !== v.chatId) { try { await store.adoptFolder?.(v.chaId, v.legacyId, v.chatId); } catch { /* 옮기기 실패는 막지 않음 */ } }
    curByPos = v && !shared ? { pos, g: cacheGen(), t: now(), v } : null;   // 나누며 채팅에 번호를 적었으면 쓰기 세대가 바뀐다
    return v;
  }
  const applyFlow = async () => { try { await flow?.apply?.(); } catch { /* 흐름을 못 바꿔도 저장된 설정은 남는다 */ } };
  return {
    // 동시에 여러 곳이 부르면 하나로 합친다. 다시 읽기는 위 위치별 캐시가 막는다(1.8.3)
    currentChat: ({ fresh = false } = {}) => (fresh ? cachedCurrent(true) : curMemo ??= cachedCurrent().finally(() => { curMemo = null; })),
    // 홈 속도(1.8.3): 봇·채팅 위치가 직전과 같으면 채팅 통째 복사를 기다리지 않고 직전 값을 바로 준다(시간·세대 무시).
    // 뒤에서 새로 확인해 봇/채팅이 달라졌으면 onChange(새 값)을 부른다(순서가 바뀌어 위치가 같은 다른 봇인 경우 대비). 직전 값이 없으면 평소처럼 읽는다.
    async peekCurrent({ onChange } = {}) {
      let ci, ti;
      try { [ci, ti] = await Promise.all([Promise.resolve().then(() => api.getCurrentCharacterIndex()), Promise.resolve().then(() => api.getCurrentChatIndex())]); } catch { return null; }   // 12-21 같이 물음
      if (!(ci >= 0) || !(ti >= 0)) return null;
      const last = curByPos?.pos === `${ci}:${ti}` ? curByPos.v : null;
      if (!last) return this.currentChat();
      // 2.2.22 성능: 직전 확인이 10초 안이면 뒤에서 다시 통째로 읽지 않는다(큰 채팅은 캐릭터 한 번 읽는 데 수십 MB·수 초)
      if (now() - curByPos.t < 10e3) return last;
      cachedCurrent(true).then((v) => { if (v && (v.chaId !== last.chaId || v.chatId !== last.chatId || v.botName !== last.botName || v.chatName !== last.chatName)) onChange?.(v); }).catch(() => {});
      return last;
    },
    // 한 봇의 스위치 상태: 기억 · 리수폿 · 조합(both|memory|pot|none)
    async state(chaId, chatId = null) {
      const idx = await store.getIndex();
      return { memory: memoryState(idx, chaId, chatId), pot: potState(idx, chaId, chatId), combo: comboOf(idx, chaId, chatId) };
    },
    // 신고 #365: 연속 실패로 멈춘 자동 기록(bots[].paused)은 이전 화면의 '다시 켜기'로만 풀렸다 → 기억을 켜면 같이 푼다
    // 켜면 전체 기본도 함께 켜서 '이 채팅에서 바로 쓰이게' 한다. 끄면 이 봇만 끈다.
    // 신고 #50 건의: chatId를 주면 이 채팅만 끄고 켠다('이 채팅에서 사용')
    async setMemory(chaId, on, chatId = null) {
      await store.updateIndex((idx) => { if (chatId != null) setMemoryForChat(idx, chaId, chatId, on); else setMemoryForBot(idx, chaId, on); if (on) { setMemoryGlobal(idx, true); wake(idx, chaId); } }); await store.flush?.();
    },
    // 리수폿 켜기·끄기는 언제나 모든 채팅 일괄(2.0.0 버그 4). chaId는 예전 호출과 맞추려고 받기만 한다.
    async setPot(_chaId, on) { return this.setPotAll(on); },
    // 전체 기본(모든 봇): 화면의 고급에서만 쓴다
    async setMemoryEverywhere(on) { await store.updateIndex((idx) => { setMemoryGlobal(idx, on); if (on) wake(idx); }); await store.flush?.(); },   // 12-25: 모아 쓰기를 기다리는 사이에 새로고침하면 스위치가 되돌아가지 않게 바로 쓴다
    // 리수폿 일괄: 모든 봇·채팅을 한꺼번에 켜고 끈다(봇별로 따로 끈 것도 지운다)
    async setPotAll(on) { await store.updateIndex((idx) => { setPotGlobal(idx, on); if (!on) idx.settings.potMode = false; else idx.settings.potMode = true; idx.potBots = {}; }); await applyFlow(); },
    async potAllOn() { const idx = await store.getIndex(); return potState(idx, "").on && !Object.values(idx.potBots ?? {}).some((v) => v === false); },
    async setPotEverywhere(on) { await store.updateIndex((idx) => setPotGlobal(idx, on)); await applyFlow(); },
    // 위키 인물(캐릭터)별 켜기/끄기: 범위는 이 봇의 이 채팅
    async charOn(chaId, chatId, docId) { return potCharOn(await store.getIndex(), scopeKeyOf(chaId, chatId), docId); },
    async setChar(chaId, chatId, docId, on) { await store.updateIndex((idx) => setPotChar(idx, scopeKeyOf(chaId, chatId), docId, on)); }
  };
}
