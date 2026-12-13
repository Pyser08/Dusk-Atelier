// 12-12 신고 #168: 프리셋·플러그인이 옛 대화를 메시지 하나로 합쳐 보내면(NoAss류) 이어붙이기가 지난 턴 글을 제자리에 다시 넣을 수 없어 Gemini 4 캐시가 매 턴 0이 된다.
// 채팅에 저장된 이전 말이 요청 한 칸 안에 3개 이상 들어 있으면 합쳐진 것으로 본다(정규식이 글을 조금 바꿔도 되게 줄 몇 개로 찾는다). 반환: 한 칸에 든 말 수(아니면 0)
const sq = (t) => String(t ?? "").replace(/\s+/g, "");
export function packedChat(list, chat, { min = 3, look = 12 } = {}) {
  const msgs = (Array.isArray(chat?.message) ? chat.message : []).slice(0, -1).slice(-look); if (msgs.length < min) return 0;
  const marks = msgs.map((m) => Object.assign(String(m?.data ?? "").split("\n").map(sq).filter((l) => l.length >= 15).slice(0, 4).map((l) => l.slice(0, 40)), { id: m?.chatId })).filter((l) => l.length); if (marks.length < min) return 0;
  // 12-13 신고 #171·#173: 응답마다 되풀이되는 줄(장소·상태창 등) 때문에 칸이 따로 나간 대화도 합쳐졌다고 나왔다 → 자기 칸이 따로 있는 말은 세지 않는다
  const own = new Set((Array.isArray(list) ? list : []).map((c) => c?.memo).filter(Boolean));
  let best = 0;
  for (const c of Array.isArray(list) ? list : []) {
    if ((c?.role !== "assistant" && c?.role !== "user") || typeof c.content !== "string" || c.content.startsWith("[System · Dusk]") || c.content.startsWith("[Dusk")) continue;
    const t = sq(c.content); let n = 0; for (const ls of marks) if ((!ls.id || ls.id === c.memo || !own.has(ls.id)) && ls.some((l) => t.includes(l))) n++;
    if (n > best) best = n;
  }
  return best >= min ? best : 0;
}
