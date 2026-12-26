// 12-23 허브 깨짐 기록(#3543·#3619·#3449 등): 중간에 있는 system 칸까지 모두 맨 앞 시스템 글로 모으는 연결이 있다(OpenRouter·Copilot뿐 아니라 google·vertex로 가는 일부 경로도).
// 지난 턴에 보낸 앞부분을 그대로 지키는 자동 맞춤은 그 system 칸도 지난 자리에 다시 넣는데, 나가는 길에서 전부 앞으로 모여 턴마다 한 벌씩 시스템 글에 쌓였다(+8,164자씩) → 매 턴 처음부터 깨짐.
// → ① 실제로 나간 본문을 보고 그런 연결인지 알아낸다(주소·모델 이름과 무관) ② 그런 연결이면 우리가 먼저 같은 모양으로 모은 뒤에 맞춘다. 모델이 받는 글과 순서는 그대로다.
const HEAD = 60, MIN = 30;
const norm = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
const isSys = (m) => m?.role === "system" && typeof m.content === "string" && !m.multimodals?.length && !m.cachePoint;
// 맨 앞 묶음 뒤에 나오는 system 칸의 첫머리들(메모리에만 두고 견주기용)
export function midSystems(list) {
  const l = Array.isArray(list) ? list : [], first = l.findIndex((m) => m?.role !== "system"); if (first < 0) return [];
  const lead = norm(l.slice(0, first).map((m) => (typeof m?.content === "string" ? m.content : "")).join("\n"));
  return [...new Set(l.slice(first).filter(isSys).map((m) => norm(m.content).slice(0, HEAD)).filter((t) => t.length >= MIN && !lead.includes(t)))].slice(0, 8);
}
// 나간 본문(reqdiff parseRequest)에서 그 칸들이 어디로 갔나: true 모두 시스템 글로 · false 대화 속에 남음 · null 모름
// 12-26 OpenAI 형식(중계)은 system 칸이 제자리에 system으로 보여도 모르는 것이다: Gemini에는 중간 system 자리가 없어 그 뒤 서버가 맨 앞으로 모으기도 한다. 예전엔 '안 모음'으로 보고 뒤에 system 칸을 더 붙여, 모으는 중계에선 맨 앞이 바뀌었다
const asSystem = (s) => /\((system|developer)\)$/.test(s.k);
export function judgeHoist(p, heads) {
  if (!p?.segs?.length || !heads?.length) return null;
  const text = (f) => norm(p.segs.filter(f).map((s) => s.t).join("\n")), sys = text((s) => s.k === "시스템 글"), chat = text((s) => s.k !== "시스템 글" && !asSystem(s));
  if (sys && heads.every((h) => sys.includes(h))) return true;   // 먼저 본다: 자동 맞춤이 '새 글' 칸에 같은 글을 적어 두면 대화 쪽에도 보인다
  const kept = text(asSystem); if (kept && heads.some((h) => kept.includes(h))) return null;   // 같은 글이 user 칸에도 적혀 있을 수 있어 먼저 본다
  return heads.some((h) => chat.includes(h)) ? false : null;
}
// 그 연결이 할 일을 먼저 한다: 뒤쪽 system 칸을 순서대로 맨 앞 묶음 끝으로
export function hoistNow(list) {
  const l = Array.isArray(list) ? list : [], first = l.findIndex((m) => m?.role !== "system"); if (first < 0) return list;
  const mid = l.slice(first).filter(isSys); if (!mid.length) return list;
  return [...l.slice(0, first), ...mid, ...l.slice(first).filter((m) => !isSys(m))];
}
