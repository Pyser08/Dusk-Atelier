// 12-13 신고 #174: 리스 프롬프트 설정 '시스템으로 채팅 보내기'는 대화 칸을 system 역할·"user: …" 글로 바꾸고 표식(memo)을 지운다(리스·리스바드·포켓리스 systemizeChat).
// 대화 일부만 그렇게 보내는 프리셋은 경계가 턴마다 밀려 같은 말의 역할·글이 바뀌고, 이어붙이기가 지난 턴 내 말을 못 찾아 매 턴 새로 시작했다(Gemini 4 캐시 0).
// → 요청 사본에서 그런 칸이 어느 말인지 알아내 원래 역할·글·표식으로 되돌린다. 대화 전체를 system으로 보내는 프리셋(마지막 말 빼고 모두)은 경계가 없어 그대로 둔다.
// 장기기억 애드온 전용(data/): 본체 공유 모듈(engine/)에 새 export를 넣으면 옛 본체에서 애드온이 깨진다.
const PRE = /^(user|assistant): /;
const isCell = (m) => (m?.role === "user" || m?.role === "assistant") && typeof m.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore";
const sysCell = (m) => m?.role === "system" && !m.memo && typeof m.content === "string" && PRE.test(m.content);
const head = (t) => String(t ?? "").replace(/[\s\p{P}\p{S}]+/gu, "").slice(0, 40);
const like = (a, b) => { const x = head(a), y = head(b); return !!x && !!y && (x.startsWith(y.slice(0, 20)) || y.startsWith(x.slice(0, 20))); };

export function restoreRoles(messages, chat) {
  const list = Array.isArray(messages) ? messages : [], none = { messages: list, n: 0 };
  if (!list.some(sysCell)) return none;
  let all = Array.isArray(chat?.message) ? chat.message : [];
  all = all.slice(all.findLastIndex((m) => m?.disabled === "allBefore") + 1).filter((m) => m && !m.disabled && !m.isComment);
  const at = new Map(all.map((m, i) => [m.chatId, i])), known = list.map((m, i) => (isCell(m) && at.has(m.memo) ? i : -1)).filter((i) => i >= 0);
  if (known.length < 2) return none;   // 마지막 내 말만 원래 역할 = 전체를 system으로 보내는 프리셋
  const back = new Map();
  // 묶음마다 뒤쪽의 알아본 말에서 거꾸로(뒤가 없으면 앞쪽 말에서 앞으로) 하나씩 짝을 맞춘다. 역할이 어긋나거나 글이 절반 넘게 다르면 그 묶음은 건드리지 않는다
  for (let i = 0; i < list.length; i++) {
    if (!sysCell(list[i])) continue;
    const run = []; let j = i; while (j < list.length && !(isCell(list[j]) && at.has(list[j].memo))) { if (sysCell(list[j])) run.push(j); j++; }
    const prev = known.findLast((k) => k < i), lo = prev == null ? -1 : at.get(list[prev].memo), hi = j < list.length ? at.get(list[j].memo) : null;
    const pairs = []; let ok = true;
    if (hi != null && (prev == null || hi - lo - 1 === run.length)) for (let k = run.length - 1, q = hi - 1; k >= 0; k--, q--) { if (q <= lo) { ok = prev == null; break; } pairs.push([run[k], all[q]]); }
    else if (hi == null && prev != null) run.forEach((c, k) => { const m = all[lo + 1 + k]; if (m) pairs.push([c, m]); else ok = false; });
    else ok = false;
    const body = (c) => list[c].content.replace(PRE, "");
    if (ok && pairs.length && pairs.every(([c, m]) => typeof m.chatId === "string" && m.chatId && (list[c].content.startsWith("user") === (m.role === "user")))) {
      const same = pairs.filter(([c, m]) => like(body(c), m.data)).length;
      if (same * 2 >= pairs.length) for (const [c, m] of pairs) back.set(c, { ...list[c], role: m.role === "user" ? "user" : "assistant", content: body(c), memo: m.chatId });
    }
    i = j;
  }
  return back.size ? { messages: list.map((m, i) => back.get(i) ?? m), n: back.size } : none;
}
