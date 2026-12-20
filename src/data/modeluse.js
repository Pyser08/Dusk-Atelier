// 12-20 설정 'AI 모델'(사용자: 플러그인이 모델을 부르는 모든 곳을 각각 고르게): 부르는 곳(쓰임) 목록과 고른 값.
// 저장: pluginStorage "dusk.modeluse.v1" = { def: 값, by: { 쓰임 id: 값 } }. 값(문자열):
//   ""                     → 기본 따르기(쓰임) / 지금처럼(맨 위 기본 모델: 기능마다 원래 고르던 대로)
//   "risu:submodel|model|memory|otherAx|translate|emotion" → 리스 모델 칸
//   "static:<모델 ID>"     → 모델 ID 직접
//   "preset:<id>"          → 내 API 모델(모델 허브 프리셋)
// runAI가 부를 때마다 쓰임을 알아내(runAITask의 작업 이름·pick.stage) 고른 값이 있으면 그 모델로 바꿔 보낸다(engine/runai.js setUseResolver).
// 고른 값이 하나도 없으면 아무것도 바뀌지 않는다(예전 저장값·화면 안 모델 고르기 그대로).
import { setUseResolver } from "../engine/runai.js";

const KEY = "dusk.modeluse.v1";
export const RISU_SLOTS = [["submodel", "리스 보조 모델"], ["model", "리스 메인 모델"], ["memory", "리스 메모리 모델"], ["otherAx", "리스 기타 보조 모델"], ["translate", "리스 번역 모델"], ["emotion", "리스 감정 모델"]];

// 쓰임 목록. match: 작업 이름(runAITask 첫 인자)·pick.stage가 이것과 같거나 이것으로 시작하면 이 쓰임. note: 화면 안에 따로 고르는 칸이 있는 곳
export const USES = [
  { id: "ask", sub: "장기 기억", title: "기억 묻기", desc: "루네·채팅 메뉴에서 지난 기억을 물을 때", match: ["기억 묻기"], note: true },
  { id: "cards", sub: "장기 기억", title: "인물 카드 만들기", desc: "기억 카드의 글·태그·등급을 쓸 때", match: ["인물 카드 만들기"] },
  { id: "grade", sub: "장기 기억", title: "기억 중요도 매기기", desc: "리스바드 위키에 넣을 기억의 중요도를 매길 때", match: ["기억 중요도 매기기"] },
  { id: "rewind", sub: "장기 기억", title: "되감기 첫 메시지", desc: "회귀·채팅 옮기기의 새 첫 메시지를 쓸 때", match: ["되감기 첫 메시지"] },
  { id: "diary", sub: "장기 기억", title: "인물 일기", desc: "인물 일기를 쓸 때", match: ["인물 일기"] },
  { id: "gauge", sub: "장기 기억", title: "인물 게이지", desc: "상태창 게이지 값을 정할 때", match: ["인물 게이지"] },
  { id: "affhud", sub: "장기 기억", title: "호감도 HUD", desc: "호감도 변화를 읽을 때", match: ["호감도 HUD"] },
  { id: "fill", sub: "장기 기억", title: "새 기능 채우기", desc: "새로 켠 기능의 빈칸을 지난 대화로 채울 때", match: ["새 기능 채우기"] },
  { id: "skill", sub: "장기 기억", title: "스킬 대화", desc: "기억 스킬을 대화로 만들 때", match: ["스킬 대화"], note: true },
  { id: "persona", sub: "만들기·정리", title: "AI로 페르소나 만들기", desc: "페르소나 빌더의 질문·초안·번역", match: ["페르소나 만들기"], note: true },
  { id: "personafit", sub: "만들기·정리", title: "페르소나 맞추기", desc: "페르소나를 봇 세계관에 맞게 고칠 때", match: ["페르소나 맞추기"] },
  { id: "lore", sub: "만들기·정리", title: "로어북 정리", desc: "로어북 항목을 다듬고 나눌 때", match: ["로어북 정리"], note: true },
  { id: "genre", sub: "만들기·정리", title: "장르 로어 쓰기", desc: "장르 설명 로어를 새로 쓸 때", match: ["장르 로어 쓰기"] },
  { id: "import", sub: "만들기·정리", title: "가져오기 세계관 맞추기", desc: "가져온 봇을 세계관에 맞추거나 로어 충돌을 정리할 때", match: ["봇 세계관 맞추기", "로어 충돌 정리"], note: true },
  { id: "asset", sub: "만들기·정리", title: "에셋 태그 고치기", desc: "에셋 이름·태그를 고칠 때", match: ["에셋 태그 고치기"] },
  { id: "theme", sub: "만들기·정리", title: "채팅 테마 만들기", desc: "AI로 채팅 테마를 만들 때", match: ["테마 만들기"], note: true },
  { id: "addonmake", sub: "만들기·정리", title: "애드온 만들기", desc: "AI로 애드온 초안을 만들 때", match: ["애드온 만들기"] },
  { id: "addon", sub: "만들기·정리", title: "애드온이 부르는 AI", desc: "애드온이 Dusk를 거쳐 부를 때(예: 쉬운 로어북 인물 판별)", match: ["애드온 "] },
  { id: "rune", sub: "루네", title: "루네 점검", desc: "루네가 설정·문제를 점검할 때", match: ["루네 점검"], note: true },
  { id: "runecache", sub: "루네", title: "루네 캐시 진단", desc: "캐시가 깨진 까닭을 찾을 때", match: ["캐시 진단"], note: true },
];
// 따로 고를 수 없는 곳(까닭과 함께 화면에 보여 준다)
export const FIXED = [
  ["장기 기억 분석", "위 '분석 모델' 칸이 그 자리예요."],
  ["검열되면 다시 보낼 모델", "위 '검열되면 다시 보낼 모델' 칸이 그 자리예요."],
  ["인물 위키 단계(관련 인물 고르기·정리 노트·기록하기)", "아래 위키 단계 칸에서 내 API 모델 프리셋으로만 골라요."],
  ["캐시 유지 (Gemini)", "캐시를 데우는 일이라 늘 지금 채팅의 메인 모델로 보내야 해요."],
  ["PDF 전달 확인", "고른 모델이 PDF를 받는지 보는 시험이라 시험할 그 모델로 보내요."],
  ["봇빌더", "봇빌더 화면 안의 메인·보조 고르기를 따라요(그 화면이 리스 모델만 써요)."],
  ["성인 기능 (Erosync)", "멈춘 애드온이라 그 안의 연결을 그대로 써요."],
];

let cache = null, cacheAt = 0;
export async function loadUses(api) {
  if (cache && Date.now() - cacheAt < 3000) return cache;
  let raw = null;
  try { raw = await api.pluginStorage.getItem(KEY); raw = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { raw = null; }
  cache = { def: typeof raw?.def === "string" ? raw.def : "", by: raw?.by && typeof raw.by === "object" ? { ...raw.by } : {} };
  cacheAt = Date.now();
  return cache;
}
export async function saveUse(api, id, value) {
  const cur = await loadUses(api);
  const next = { def: cur.def, by: { ...cur.by } };
  if (id === "def") next.def = value || "";
  else if (value) next.by[id] = value; else delete next.by[id];
  await api.pluginStorage.setItem(KEY, JSON.stringify(next));
  cache = next; cacheAt = Date.now();
  return next;
}
// 값 → runAI pick 조각. 빈 값이면 null
export function specPick(spec) {
  const s = String(spec ?? "");
  if (s.startsWith("risu:")) { const m = s.slice(5); return { mode: m, ...(m === "memory" ? { explicit: true } : {}) }; }
  if (s.startsWith("static:") && s.slice(7).trim()) return { mode: "static", staticModel: s.slice(7).trim() };
  if (s.startsWith("preset:") && s.slice(7)) return { mode: "custom", presetId: s.slice(7) };
  return null;
}
export const useOfKey = (key) => {
  const k = String(key ?? "");
  if (!k) return null;
  return USES.find((u) => u.match.some((m) => k === m || (m.endsWith(" ") ? k.startsWith(m) : k.startsWith(`${m} `) || k.startsWith(`${m}·`) || k.startsWith(`${m} (`)))) ?? null;
};
// runAI가 부르는 해석기: 쓰임에 고른 값(없으면 맨 위 기본 모델) → pick 조각
export function installModelUses(getApi) {
  setUseResolver(async (key) => {
    const u = useOfKey(key); if (!u) return null;
    const api = getApi(); if (!api?.pluginStorage) return null;
    const { def, by } = await loadUses(api);
    return specPick(by[u.id] || def);
  });
}
