// 이야기 날짜 공유(v1.6.4): 응답 글에서 날짜를 프로그램이 한 번만 뽑고, 월경·임신 계산과 세계 시간선이 같이 쓴다.
// 규칙은 리수폿 그대로 — 날짜가 없거나, 앞 날짜보다 과거이거나 1년을 넘게 건너뛴 날짜는 무시한다(날짜 없는 턴은 아무것도 안 움직임).
import { storyDateFromText } from "./pot/cycle-tracking.js";
import { dropSaid, timeFromText } from "./storytime.js";
import { wordTime } from "./kvstatus.js";
import { addDays } from "./weather.js";

// 지금까지 기록된 가장 최근 이야기 날짜(YYYY-MM-DD). 없으면 "".
export function latestStoryIso(folder) {
  let best = "";
  // 12-25: 상태 줄이나 사용자가 앞날짜로 바로잡은 장면(isoLine)은 그때까지의 날짜를 덮는다
  for (const s of [...(folder?.scenes ?? [])].sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) if (!s.orphan && /^\d{4}-\d{2}-\d{2}$/.test(s.iso ?? "") && (s.isoLine || s.iso > best)) best = s.iso;
  return best;
}
// 날짜와 시각(요일)이 같이 적힌 상태 줄의 날짜가 기록보다 앞이면(200일 안) 그 날짜. 대사 때문에 앞질러 간 날짜를 바로잡는다
function lineBack(text, prev) {
  if (!prev || prev.startsWith("2000-")) return "";
  const L = text.split("\n").map((l) => l.trim()).filter((l) => /^[\[【].*[\]】]$|<imh-now\b/i.test(l) && (timeFromText(l) || wordTime(l) || /[월화수목금토일]요일/.test(l)));
  const d = L.length ? storyDateFromText(L.join("\n"), addDays(prev, -200)) : "";
  return d && d < prev ? d : "";
}
export function storyDateOf(text, folder) { const prev = latestStoryIso(folder), t = dropSaid(text); return lineBack(t, prev) || storyDateFromText(t, prev); }

// 모델이 적은 when과 프로그램이 뽑은 날짜를 합친다: when에 숫자(날짜)가 이미 있으면 모델 것을 쓰고, 시각만 있으면 앞에 날짜를 붙인다.
// 신고 #282: 연도 없이 ‘5월 12일’만 적힌 이야기는 계산용으로 2000년을 임시로 붙인다 → 화면·주입에는 그 2000년을 보이지 않는다.
const GUESS_YEAR = /^2000-(\d{2})-(\d{2})(?!\d)/;
const mdText = (m, d) => `${+m}월 ${+d}일`;
export const guessedYear = (iso) => GUESS_YEAR.test(String(iso ?? ""));
export const shownWhen = (when) => String(when ?? "").replace(GUESS_YEAR, (_, m, d) => mdText(m, d));
export function mergeWhen(when, iso) {
  const w = String(when ?? "").trim();
  if (!iso) return w;
  const label = shownWhen(iso);
  if (!w) return label;
  // 11-22: 숫자가 있는지가 아니라 날짜 꼴이 있는지로(‘[10:43]’처럼 시각만 있으면 날짜를 붙임)
  return /\d{3,4}\s*[-./년]\s*\d{1,2}|\d{1,2}\s*월\s*\d{1,2}\s*일?|\d{1,2}\s*[/.]\s*\d{1,2}(?!\d|:)/.test(w) ? w : `${label} ${w}`;
}
