// 보낸 글 그대로 유지 (12-01, 유저 결정): 봇 정규식이 '최근 응답에만 남기는' 블록(선택지·팁·상태창 등, 태그 종류 무관)을
// 한 턴 뒤 지우면 그 응답 글이 바뀌어 지난 대화 캐시가 깨진다. 지난번 보낸 글에서 '지워지기만 한' 모양이면 보낸 글 그대로 쓴다.
// 다시 생성·직접 고친 글(글이 더해지거나 바뀜)이나 30% 넘게 지운 글은 새 글. 최근 몇 개 채팅 메시지에만. 원본은 바꾸지 않는다.
const isChat = (m) => (m?.role === "user" || m?.role === "assistant") && typeof m.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore" && typeof m.content === "string";
// 12-25 이어쓰기: 답변 하나를 '보낸 글 + 더 쓴 글' 두 칸으로 나눠 보내기도 한다(autofit). 기록은 말마다 하나라, 합쳐서 적지 않으면 다음 턴에 앞부분이 사라진다
export function joinTalk(list) { const out = [], at = new Map(); for (const m of Array.isArray(list) ? list : []) { const k = isChat(m) ? m.memo : null, i = k == null ? null : at.get(k); if (i != null && out[i].role === m.role) { out[i] = { ...out[i], content: out[i].content + m.content }; continue; } if (k != null) at.set(k, out.length); out.push(m); } return out; }
export const DROP_MAX = 0.3, DROP_RUNS = 8;

// h가 s에서 몇 군데(최대 DROP_RUNS)를 지우기만 한 글인가
export function dropOnly(s, h, { max = DROP_MAX, runs = DROP_RUNS } = {}) {
  s = String(s ?? ""); h = String(h ?? "");
  if (s === h || !s) return false;
  // 12-16 비망록 v3: 모듈이 최신 입력 끝에 "\n</scrivenings>"를 붙였다가 다음 턴에 뺀다 — 입력이 짧으면 이 15자만으로 30%를 넘겨 매 턴 깨졌다.
  //   끝에서 닫는 태그(앞 공백 포함)만 빠진 것이면 길이와 상관없이 지운 것으로 본다
  const tail = /\s*<\/[A-Za-z][\w:.-]*\s*>\s*$/.exec(s);
  if (tail && h.trim() && h.replace(/\s+$/, "") === s.slice(0, tail.index).replace(/\s+$/, "")) return true;
  if (h.length < s.length * (1 - max)) return false;
  let i = 0, gaps = 0, inGap = false;
  for (let j = 0; j < h.length; j++) {
    while (i < s.length && s[i] !== h[j]) { i++; if (!inGap) { inGap = true; gaps++; if (gaps > runs) return false; } }
    if (i >= s.length) return false;
    i++; inGap = false;
  }
  return true;
}

// 12-16 (캐시 사용자 쪽 B): 지난 메시지 안의 숫자만 바뀐 글(봇 Lua·정규식이 옛 메시지의 표시값·시간·카운터를 매 턴 고침).
// 깨짐 기록 12-14~16에서 사용자 쪽 손실의 약 20%. 숫자 덩어리 수가 같고 숫자 아닌 글자가 모두 같으며, 바뀐 숫자 덩어리가 몇 개 안 될 때만.
export const DIGIT_RUNS = 4;
export function digitsOnly(s, h, { runs = DIGIT_RUNS } = {}) {
  s = String(s ?? ""); h = String(h ?? "");
  if (s === h || !s || !h) return false;
  const re = /\d+(?:[.,]\d+)*/g, a = s.match(re) ?? [], b = h.match(re) ?? [];
  if (a.length !== b.length || !a.length || s.replace(re, "#") !== h.replace(re, "#")) return false;
  let diff = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++diff > runs) return false;
  return diff > 0;
}

// sent: Map(memo → 보낸 글)
export function keepSent(messages, sent, { recent = Infinity, digits = true } = {}) {   // 12-01: 한 번 되살린 응답은 계속(최근 6개로 묶었더니 밀려난 턴에 다시 깨짐)
  const list = Array.isArray(messages) ? messages : [];
  if (!sent?.size) return { messages: list, kept: 0 };
  const idx = list.map((m, i) => (isChat(m) ? i : -1)).filter((i) => i >= 0).slice(-recent), pick = new Set(idx);
  let kept = 0; const keys = [];
  const out = list.map((m, i) => {
    if (!pick.has(i)) return m;
    const s = sent.get(m.memo); if (s == null || s === m.content || !(dropOnly(s, m.content) || (digits && digitsOnly(s, m.content)))) return m;
    kept++; keys.push(m.memo); return { ...m, content: s };
  });
  return { messages: kept ? out : list, kept, keys };
}

// 실제로 보낸 요청에서 채팅 메시지 글을 기억한다. 12-13 신고 #171·#175: 최근 400개만 기억했더니, 대화가 400개를 넘는 채팅은 매 턴 가장 오래된 두 개가 기록에서 빠져
// 되살리던 글이 원래 글로 돌아가고, 요청 맨 앞쪽부터 깨졌다(그 뒤 매 턴 0%) → 개수로 자르지 않는다. 지금 대화에 없는 글은 아래 prune이 뺀다
export function recordSent(messages, sent, { keep = Infinity, prune = true } = {}) {
  const chats = (Array.isArray(messages) ? messages : []).filter(isChat);
  if (prune && chats.length) { const now = new Set(chats.map((m) => m.memo)); for (const k of [...sent.keys()]) if (!now.has(k)) sent.delete(k); }   // 지금 대화에 없는 메시지(지움·옛 대화 빼기)
  for (const m of chats) { sent.delete(m.memo); sent.set(m.memo, m.content); }
  while (sent.size > keep) sent.delete(sent.keys().next().value);
  return sent;
}

// 새로고침 대비(12-01): 전부 저장하면 크다 → 한 번 되살린 메시지 + 최근 recent개(봇이 다음 턴에 지울 수 있는 것)만
export const sentToJSON = (sent, kept = new Set(), recent = 8) => { const all = [...sent], tail = new Set(all.slice(-recent).map(([k]) => k)); return all.filter(([k]) => kept.has(k) || tail.has(k)); };
export const sentFromJSON = (j) => new Map(Array.isArray(j) ? j.filter((e) => Array.isArray(e) && typeof e[0] === "string" && typeof e[1] === "string") : []);
