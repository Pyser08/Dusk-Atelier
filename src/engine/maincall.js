// 12-14 본 대화 요청인지 가린다(순수). 모듈·플러그인이 메인 모델을 직접 부르면(헌터넷 등 Lua LLM) 리스는 본 대화와 같은 종류("model")로 훅에 넘긴다 →
// Dusk가 본 대화로 알고 기억을 넣고, 이어붙이기 기록과 '리스가 자르는 한도'를 그 짧은 요청으로 덮어 다음 본 대화 캐시가 통째로 깨졌다(시뮬 93% → 16%).
// 모듈 이름 목록으로 막지 않는다: 본 대화에만 있는 것(말 표식, 지난 본 요청과 같은 머리, 채팅 글)이 있는지로 판단한다.
// 반환 "main"(본 대화) | "side"(다른 요청 — 손대지 않음) | "unsure"(애매 — 기억만 넣고 기록은 안 바꿈)
const sq = (t) => String(t ?? "").replace(/\s+/g, "");
const textOf = (m) => (typeof m?.content === "string" ? m.content : Array.isArray(m?.content) ? m.content.map((x) => x?.text ?? "").join("") : "");
const DUSK = /^\s*\[(Dusk|System · Dusk)|^\s*<!-- RISUPOT_/;
const SIDE_MARK = /<lb-process>|\[lb-routing\//;   // 위키 훅이 예전부터 쓰던 라이트보드 표식(말 표식이 없을 때만 본다)
export const headOf = (messages) => { for (const m of Array.isArray(messages) ? messages : []) { const t = textOf(m); if (t.trim() && !DUSK.test(t)) return sq(t).slice(0, 120); } return ""; };
const probe = (t) => { const s = sq(String(t ?? "").replace(/\{\{[\s\S]*?\}\}/g, "\n").split("\n").map((l) => l.trim()).sort((a, b) => b.length - a.length)[0]); return s.slice(0, 40); };
// 리스가 본 대화 말마다 붙이는 표식. 없을 때만 채팅을 새로 읽어 자세히 본다(공유 읽기 캐시는 3초라 방금 온 응답을 모른다)
export const hasMemo = (messages) => (Array.isArray(messages) ? messages : []).some((m) => typeof m?.memo === "string" && m.memo && m.memo !== "dusk-lore");
export function mainVerdict(messages, chat, prevHead = "") {
  const list = Array.isArray(messages) ? messages : [];
  if (hasMemo(list)) return "main";
  const said = (Array.isArray(chat?.message) ? chat.message : []).filter((m) => m && !m.disabled && !m.isComment && String(m.data ?? "").trim());
  if (!said.length) return "main";   // 채팅을 못 읽으면 예전처럼
  const head = headOf(list);
  if (prevHead && head && head === prevHead) return "main";
  if (list.some((m) => SIDE_MARK.test(textOf(m)))) return "side";
  const all = sq(list.map(textOf).join("\n")), has = (m) => { const p = probe(m.data); return !!p && all.includes(p); };
  const last = said.at(-1), look = said.slice(-30), cover = look.filter(has).length / look.length;
  if (last.role !== "user") return prevHead ? "side" : "unsure";   // 이미 답이 있는데 온 요청: 이어쓰기면 머리가 같았을 것
  if (!has(last)) return prevHead && cover < 0.5 ? "side" : "unsure";   // 지난 대화는 있는데 내 말만 다르면(정규식이 고쳐 보냄) 기억은 넣는다
  return !prevHead || cover >= 0.5 ? "main" : "side";   // 프리셋을 바꾼 본 대화는 지난 말이 절반 넘게 들어 있다
}
// 채팅(key)마다 마지막 본 요청의 머리를 메모리에만 기억하는 문지기. 저장하지 않는다
// 지난 대화(최근 30개) 중 요청에 들어 있는 비율
export function coverOf(messages, chat) {
  const said = (Array.isArray(chat?.message) ? chat.message : []).filter((m) => m && !m.disabled && !m.isComment && String(m.data ?? "").trim());
  const all = sq((Array.isArray(messages) ? messages : []).map(textOf).join("\n")), look = said.slice(-31, -1);
  if (!look.length) return 0;
  return look.filter((m) => { const p = probe(m.data); return !!p && all.includes(p); }).length / look.length;
}
export function createMainGate() {
  const heads = new Map(), unsure = new Map();
  return (messages, chat, key) => {
    let v = mainVerdict(messages, chat, heads.get(key) ?? "");
    // 신고 #242: 말 표식이 없고 내 말을 정규식이 고쳐 보내면 첫 턴이 '애매'가 되고, 애매한 턴은 머리를 배우지 않아 매 턴 애매로 남았다
    //   → 기억만 넣고 옛 대화 자르기를 끝내 안 해 요청이 한도를 넘어 계속 커졌다. 같은 머리로 지난 대화를 거의 다(80%↑) 담은 애매한 요청이 두 번 이어지면 본 대화로 본다
    if (v === "unsure") { const uh = headOf(messages); if (uh && unsure.get(key) === uh && coverOf(messages, chat) >= 0.8) v = "main"; else { unsure.delete(key); if (uh) unsure.set(key, uh); while (unsure.size > 30) unsure.delete(unsure.keys().next().value); } }
    else unsure.delete(key);
    const h = v === "main" ? headOf(messages) : "";
    if (h) { heads.delete(key); heads.set(key, h); while (heads.size > 30) heads.delete(heads.keys().next().value); }
    return v;
  };
}
