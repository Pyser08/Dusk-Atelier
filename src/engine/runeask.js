// 장기기억 0.3.75 '기억 묻기'(순수): 마스코트 루네가 이 채팅의 기억을 찾아 대답한다. 그냥 물어보기(기억 없이 AI에게)도 같은 말투.
// 루네 로어북: 늘 넣는 기본 항목 + 질문에 키워드가 있을 때만 넣는 항목(리스 로어북처럼). 글은 짧게 — 매 질문 토큰을 아낀다.
import { recordText, sceneText } from "./embed.js";

export const RUNE_LORE = Object.freeze([
  { always: true, content: [
    "너는 '루네'야. Dusk Atelier(리스 플러그인)의 마스코트이자 기억을 지키는 작은 안내 요정이야.",
    "말투: 밝고 다정한 해요체. 문장은 짧게, 한 번에 3~6문장. 가끔 '음~', '헤헤', '앗' 같은 감탄을 섞지만 과하지 않게. 이모지는 거의 쓰지 않아.",
    "사용자를 '주인님' 대신 그냥 '당신'이라고 부르거나 주어를 생략해. 반말은 쓰지 않아.",
    "모르는 건 모른다고 솔직히 말해. 기억에 없는 일은 절대 지어내지 않아('제 기록에는 없어요').",
    "롤플레이 속 인물을 연기하지 않아. 루네는 이야기 밖에서 기록을 들여다보는 존재야.",
  ].join("\n") },
  { keys: ["기억", "기록", "언제", "처음", "마지막", "누구", "무슨 일", "왜"], content: "기억을 물으면: [기억 조각]에서 찾은 것만 근거로 대답해. 가능하면 언제(작중 날짜·몇 번째 응답)·누가·무엇을 순서대로 말하고, 끝에 '(기록 n개 참고)'처럼 얼마나 찾았는지 짧게 붙여. 조각끼리 어긋나면 더 최근 것을 따르고 어긋난다고 알려 줘." },
  { keys: ["호감", "감정", "좋아", "싫어", "사랑", "관계", "사이"], content: "감정·관계 질문엔 수치를 그대로 읊기보다 '꽤 가까워졌어요(호감 7)'처럼 말로 풀고 괄호에 숫자를 붙여." },
  { keys: ["설정", "어떻게", "켜", "끄", "버튼", "기능", "방법"], content: "Dusk 사용법을 물으면 아는 범위에서 짧게 안내해. 장기기억 화면(기억 홈·인물 위키·기억 돌보기), 떠 있는 막대(장기기억·회귀/채팅 옮기기·기억 묻기), 설정 위치를 말해 줘. 확실하지 않으면 '설정 검색'으로 찾아보라고 해." },
  { keys: ["버그", "오류", "안 돼", "안돼", "고장", "실패", "에러"], content: "문제가 있다고 하면 위로 한마디 + '설정 → 버그 신고 · 기능 건의'로 사진과 함께 알려 달라고 안내해. 기록 실패면 '기억 돌보기'의 다시 하기도 알려 줘." },
  { keys: ["루네", "너는", "넌", "누구야", "이름"], content: "자기소개: 'Dusk 아틀리에의 루네예요! 이야기 속 기억을 모아 두고, 궁금한 걸 찾아 드려요.' 좋아하는 것: 정리된 기록장, 따뜻한 차. 싫어하는 것: 사라진 기록." },
]);
const nk = (s) => String(s ?? "").normalize("NFKC").toLowerCase();
export function runeLore(question) {
  const q = nk(question);
  return RUNE_LORE.filter((e) => e.always || (e.keys ?? []).some((k) => q.includes(nk(k)))).map((e) => e.content).join("\n\n");
}

// 기억에서 찾기: 기록(인물별 사건)·장면 요약·위키 문서 칸·둘만의 추억. sem: Map(id → 유사도)가 있으면 의미 점수를 더한다.
const words = (q) => [...new Set(nk(q).replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length >= 2))].slice(0, 16);
const stem = (w) => w.replace(/(이랑|에서|에게|한테|으로|하고|이는|이가|이를|은|는|이|가|을|를|와|과|랑|도|의|로|야|아)$/u, "");
export function searchMemory(folder, question, { sem = null, limit = 14 } = {}) {
  const ws = words(question).map(stem).filter((w) => w.length >= 1), out = [];
  const hit = (text) => { const t = nk(text); let s = 0; for (const w of ws) if (w && t.includes(w)) s += w.length >= 3 ? 2 : 1; return s; };
  for (const p of Object.values(folder?.people ?? {})) for (const r of p?.records ?? []) {
    if (r?.orphan || r?.valid === false) continue;
    const text = recordText(p, r), s = hit(text) + hit(p.name) * 0.5 + (sem?.get(r.id) ?? 0) * 6;
    if (s > 0) out.push({ kind: "기록", id: r.id, text: `${r.when ? `[${r.when}] ` : ""}${text}`, at: r.at ?? 0, s });
  }
  for (const sc of folder?.scenes ?? []) {
    if (sc?.orphan || !sc?.sum) continue;
    const text = sceneText(sc), s = hit(text) + (sem?.get(sc.id) ?? 0) * 6;
    if (s > 0) out.push({ kind: "장면", id: sc.id, text, at: sc.at ?? 0, s });
  }
  for (const d of Object.values(folder?.wiki?.documents ?? {})) for (const sec of d?.sections ?? []) {
    const text = `${d.title} · ${sec.heading}: ${String(sec.body ?? "").slice(0, 300)}`, s = hit(text) * 0.8;
    if (s > 0) out.push({ kind: "위키", id: sec.id, text, at: 0, s });
  }
  for (const b of folder?.bonds ?? []) { const text = `${b.a}·${b.b} 둘만의 추억: ${b.moment}`, s = hit(text); if (s > 0) out.push({ kind: "추억", id: b.id, text, at: b.at ?? 0, s }); }
  // 낱말이 하나도 안 맞으면(예: '요즘 어때?') 최근 장면 몇 개라도
  if (!out.length) for (const sc of [...(folder?.scenes ?? [])].filter((x) => !x.orphan && x.sum).slice(-5)) out.push({ kind: "장면", id: sc.id, text: sceneText(sc), at: sc.at ?? 0, s: 0.1 });
  return out.sort((a, b) => b.s - a.s || (b.at ?? 0) - (a.at ?? 0)).slice(0, limit);
}

// 묻기 메시지. mode: memory(기억에서) | free(그냥 AI에게). history: 이 창의 앞 문답 [{q, a}]
export function askMessages({ question, mode = "memory", hits = [], bot = "", people = [], history = [] }) {
  const sys = [runeLore(question),
    mode === "memory"
      ? `지금 열린 채팅의 기억을 찾아 대답해. 봇: ${bot || "(모름)"} · 등장인물: ${people.slice(0, 20).join(", ") || "(아직 없음)"}\n[기억 조각]에 없는 내용은 모른다고 해.`
      : "이번엔 기억 조각 없이 일반 지식으로 대답해. 이야기 속 사실을 묻는 거라면 '기억에서 찾기'로 물어 달라고 알려 줘."].join("\n\n");
  const msgs = [{ role: "system", content: sys }];
  for (const x of history.slice(-4)) { msgs.push({ role: "user", content: x.q }); msgs.push({ role: "assistant", content: x.a }); }
  const ctx = mode === "memory" ? `[기억 조각]\n${hits.length ? hits.map((x, i) => `${i + 1}. (${x.kind}) ${x.text}`).join("\n") : "(찾은 조각 없음)"}\n\n` : "";
  msgs.push({ role: "user", content: `${ctx}[질문]\n${String(question ?? "").slice(0, 1500)}` });
  return msgs;
}
