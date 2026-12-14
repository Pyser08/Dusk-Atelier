// 12-15 위키 입력 예산: 인물 항목·수치 AI 작성, 구역별 다시 쓰기, JSON 복구는 참고 자료가 예산(기본 4.8만 토큰 추정)을 넘으면 바로 실패했다
// ("선택한 AI 참고 자료가 입력 예산을 넘습니다") → 자동 기록(writer-batch trimWriterInput)처럼 줄일 수 있는 참고 자료부터 줄여 맞춘다.
// 줄이는 순서: 하이파 기억 → 관련 로어·설정 → 옛 대화(가장 오래된 것부터 빼기) → 최근 대화 앞부분. 인물 기록·현재 항목은 줄이지 않는다(기록 품질).
// 참고 자료 객체를 그 자리에서 고친다 — 검증(근거 인용 확인)도 모델이 본 것과 같은 글을 쓰게.
const MARK = "\n…(입력 예산에 맞춰 줄임)", FRONT = "…(입력 예산에 맞춰 앞부분 줄임)\n";
const PROTECT = new Set(["source:person", "source:current_field"]);
const MIN = { memory: 600, lore: 900, chat: 1500, rp: 6000 };
const chatNo = (ref) => { const m = /^source:chat(?:_user)?_(\d+)$/.exec(ref); return m ? Number(m[1]) : ref === "source:user" || ref === "source:rp" ? 1 : 0; };
const kindOf = (ref, item) => {
  if (PROTECT.has(ref)) return "keep";
  if (item?.kind === "memory_context" && ref !== "source:recent_context") return "memory";
  if (ref === "source:rp" || ref === "source:user") return "rp";
  if (ref === "source:recent_context" || item?.kind === "confirmed_chat" || item?.kind === "user_context") return "chat";
  return "lore";
};

// need글자만큼 줄인다. 줄인 글자 수를 돌려준다(0이면 더 줄일 게 없음)
export function shrinkReferences(refs, need) {
  if (!refs || typeof refs !== "object" || !(need > 0)) return 0;
  let left = Math.ceil(need);
  const entries = () => Object.entries(refs).filter(([, v]) => v && typeof v.content === "string");
  const cut = (ref, min, front) => {
    const v = refs[ref], room = v.content.length - min; if (room <= 0 || left <= 0) return;
    const n = Math.min(room, left + MARK.length); refs[ref] = { ...v, content: front ? FRONT + v.content.slice(n) : v.content.slice(0, v.content.length - n) + MARK }; left -= n;
  };
  const by = (k) => entries().filter(([r, v]) => kindOf(r, v) === k).sort((a, b) => b[1].content.length - a[1].content.length).map(([r]) => r);
  const start = left;
  for (const r of by("memory")) cut(r, MIN.memory, false);
  for (const r of by("lore")) cut(r, MIN.lore, false);
  // 옛 대화: 가장 오래된 쌍부터 통째로 뺀다, 그다음 이전 대화 요약 앞부분
  for (const r of by("chat").filter((r) => chatNo(r) > 1).sort((a, b) => chatNo(b) - chatNo(a))) { if (left <= 0) break; left -= refs[r].content.length; delete refs[r]; }
  for (const r of by("chat")) cut(r, MIN.chat, true);
  for (const r of by("rp")) cut(r, MIN.rp, true);
  for (const r of by("memory")) { if (left <= 0) break; left -= refs[r].content.length; delete refs[r]; }
  for (const r of by("lore")) { if (left <= 0) break; left -= refs[r].content.length; delete refs[r]; }
  return Math.max(0, start - left);
}

// 프롬프트 안의 JSON.stringify(refs)를 줄인 것으로 바꿔 예산(추정 토큰 = 글자/4)에 맞춘다. 못 맞추면 null(원래 오류 그대로)
export function fitReferencePrompt(prompt, refs, budget, { estimate = (p) => Math.ceil(String(p).length / 4) } = {}) {
  let p = String(prompt ?? "");
  for (let i = 0; i < 8; i++) {
    const over = estimate(p) - budget; if (over <= 0) return p;
    const before = JSON.stringify(refs), at = p.indexOf(before); if (at < 0) return null;
    if (!shrinkReferences(refs, over * 4 * 1.1 + 400)) return null;
    const after = JSON.stringify(refs); if (after === before) return null;
    p = p.slice(0, at) + after + p.slice(at + before.length);
  }
  return estimate(p) <= budget ? p : null;
}
