// 12-23 자체 학습기(사용자 승인): 쌓인 글을 언제 비우고 새로 시작할지를 이 채팅에서 잰 값으로 정한다. 외부 모델·글 내용은 쓰지 않고 숫자만 센다.
// 옛 한도(기억 글 9만 자·바뀐 글 3만 자 또는 요청의 25%)는 대화 크기와 상관없이 같아서, 대화가 30만 토큰인 채팅도 14턴마다 통째로 다시 냈다(허브 #460c·#b518·#9d9c, 깨짐 278건 중 38건).
// 12-15에 한도를 요청 크기의 3배까지 넓혔다가 되돌린 까닭: 서버가 캐시를 못 쓰는 턴(약 30%)엔 쌓인 글까지 제값이라 더 비쌌다 → 그 비율을 채팅마다 직접 재서, 잘 이어지는 채팅만 넓힌다.
//   쌓인 채 n턴을 가면 한 턴에 드는 값 = 늘어난 글 g·n/2 × (읽기값 + 못 쓴 비율 p의 제값) + 새로 시작 한 번 C / n → 가장 싼 n = √(2·(1−읽기값)·C·(1−p) / (g·(읽기값 + (1−읽기값)·p)))
import { keepOf, SLACK, WARM_MS } from "./cachescore.js";
const READ = 0.1, SAVE = 1 - READ, P0 = 0.3, W0 = 4, KEEP_N = 60;   // P0·W0: 처음엔 12-15에 잰 30%로 보고(옛 한도와 비슷), 잰 턴이 쌓이면 그 값으로
export const GOAL_TURNS = 24, STRETCH = 2.5, BASE_X = 2, MAX_X = 4;        // 사용자 목표 95%: 24턴(약 96%)까지 버틴다 — 가장 싼 길이의 2.5배까지만(쌓인 글과 새로 시작에 드는 몫만 45% 는다). 2배는 서버가 셋 중 한 번 못 쓰는 큰 채팅이 93.8%였다(시뮬 fatMm3)
export const createLearn = () => ({ ok: 0, bad: 0, at: 0 });
// 우리가 보낸 글은 이어졌고(own.rest가 봐주는 끝 안) 5분 안에 이어진 턴만 센다 — 그때 캐시가 절반도 안 되면 서버 쪽 사정이다
export function observe(L, r, { prevIn, gap, own, at }) {
  if (!L || !r || L.at === at || !own || own.rest > SLACK || !(gap > 0) || gap > WARM_MS || r.info?.hasCacheField === false) return false;
  const k = keepOf({ prevIn, input: r.input, cached: r.cached, hook: r.hook, sentTok: r.sentTok }); if (!k) return false;
  L.at = at; if (k.pct >= 0.5) L.ok++; else L.bad++;
  if (L.ok + L.bad > KEEP_N) { const f = KEEP_N / (L.ok + L.bad); L.ok *= f; L.bad *= f; }   // 오래된 값은 옅어지게
  return true;
}
// 못 쓴 비율: 이 채팅의 값에, 다른 채팅에서 배운 값(all)을 시작점으로 섞는다
export function missRate(L, all = null) {
  const base = all && all.ok + all.bad > 0 ? (all.bad + P0 * W0) / (all.ok + all.bad + W0) : P0;
  return ((L?.bad ?? 0) + base * W0) / ((L?.ok ?? 0) + (L?.bad ?? 0) + W0);
}
// 12-25 버티는 길이를 잰 값에 맞춘다: 서버가 캐시를 거의 안 놓치는 채팅은 60턴까지 — 읽기값이 5%(Gemini 4)라 새로 시작을 줄이는 쪽이 깨짐도 적고 값도 비슷하거나 싸다.
//   자주 놓치는 채팅은 쌓인 글까지 제값이 되니 예전 그대로(시뮬 led·fat 15가지: 안 놓치면 깨짐 1/3·비용 −1%, 열 번에 한 번 놓치는데 60턴까지 버티면 비용 +21%)
const reach = (p) => (p < 0.08 ? [60, 5, MAX_X] : p < 0.15 ? [40, 3.5, 3] : [GOAL_TURNS, STRETCH, BASE_X]);
// 쌓아도 되는 글자 수. base 쌓인 글을 뺀 요청 글자 수 · grown 지금까지 쌓인 글자 · turns 쌓은 턴 수 · p 못 쓴 비율 · min 옛 한도 · room 더 커지면 안 되는 자리(글자, 없으면 null)
export function capFor({ base, grown, turns, p = P0, min = 90000, room = null, soft = false }) {   // soft(12-26): 되감을 수 있어 비워도 깨지지 않으면 더 버티지 않고 가장 싼 길이로
  const g = grown / Math.max(1, turns); if (!(g > 0) || !(base > 0)) return min;
  const [goal, stretch, maxX] = reach(p), best = Math.sqrt((2 * SAVE * base * (1 - p)) / (g * (READ + SAVE * p))), n = soft ? best : Math.max(best, Math.min(goal, best * stretch));
  const cap = Math.max(min, Math.min(g * n, base * maxX));   // 아무리 커도 원래 요청의 두 배까지(잘 이어지는 채팅은 네 배)
  return Math.round(room != null && room > 0 ? Math.max(min, Math.min(cap, room)) : cap);
}
export const learnToJSON = (L) => (L && L.ok + L.bad > 0 ? { ok: Math.round(L.ok * 10) / 10, bad: Math.round(L.bad * 10) / 10 } : null);
export const learnFromJSON = (j) => (j && Number.isFinite(j.ok) && Number.isFinite(j.bad) && j.ok >= 0 && j.bad >= 0 ? { ok: Math.min(KEEP_N, j.ok), bad: Math.min(KEEP_N, j.bad), at: 0 } : createLearn());
// 12-26 되감은 턴(engine/rewind.js)에 앞 요청의 캐시가 정말 걸렸는지 센 값 → 다음에도 걸릴 확률. 처음엔 0.875로 보고(허브: 5분 넘게 쉰 턴도 이어진 턴의 89%만큼 걸렸다), 다른 채팅에서 배운 값을 여덟 번까지 섞는다
export function backRate(B, all = null) { const n = (all?.ok ?? 0) + (all?.bad ?? 0), w = n > 8 ? 8 / n : 1, ok = (B?.ok ?? 0) + (all?.ok ?? 0) * w, bad = (B?.bad ?? 0) + (all?.bad ?? 0) * w; return { p: (ok + 3.5) / (ok + bad + 4), sure: ok >= 2 && ok >= bad * 4, dead: bad >= 3 && !(ok > 0) }; }
export function countBack(B, { cached, tok }) { if (!(tok > 0) || !(cached >= 0)) return B; const o = B ?? { ok: 0, bad: 0 }; if (cached >= tok * 0.6) o.ok++; else if (cached < tok * 0.25) o.bad++; if (o.ok + o.bad > 20) { o.ok *= 0.8; o.bad *= 0.8; } return o; }
// 12-26 오래(60분 넘게) 쉰 뒤에도 앞 요청의 캐시가 남아 있을 확률. 예전엔 60분이 넘으면 '사라졌다'고 보고 통째로 새로 시작했다(허브 1.7.8 이상: 그렇게 비운 371턴의 98%가 0%).
//   근거: 구글 문서(Gemini 4 메모리 최대 24시간, 밀려나면 SSD에 최대 12시간 · Gemini 3은 메모리만, 모두 보장 없음) · 신고 기록 27시간 뒤 99%(#352), 14.4시간 뒤 61%(#293) · 5~60분 쉬고 이어 보낸 약 1,690턴의 놓침 23%(5분 안은 27%)로 줄어드는 기미가 없다
//   시작값은 어림이다 → 이어 보내 본 결과를 [쉰 분, 걸렸나]로 적어 이 사람·이 연결의 값으로 옮겨 간다. 5시간에 사라졌으면 10시간도 사라졌고, 10시간에 남았으면 5시간도 남았다고 본다(몇 번이면 그 연결의 수명을 안다)
export const COLD_MOST = 30 * 3600e3, COLD_TRIES = 12;
const coldStart = (gap) => (gap <= 3 * 3600e3 ? 0.7 : gap <= 12 * 3600e3 ? 0.55 : gap <= 24 * 3600e3 ? 0.4 : 0.2);
export function coldOdds(gap, tries = []) {
  if (!(gap <= COLD_MOST)) return 0; const W = 2, m = gap / 60e3; let ok = 0, bad = 0;
  for (const [t, hit] of tries) { if (hit ? t >= m * 0.9 : t <= m * 1.1) hit ? ok++ : bad++; }
  return (ok + coldStart(gap) * W) / (ok + bad + W);
}
/** 오래 쉬고 이어 보낸 턴의 결과를 적는다. 어중간하게 걸린 턴은 세지 않는다 */
export function coldNote(tries, { gap, cached, tok }) { const l = Array.isArray(tries) ? tries : []; if (!(tok > 0) || !(cached >= 0) || !(gap > 0)) return l; const hit = cached >= tok * 0.6 ? 1 : cached < tok * 0.25 ? 0 : null; return hit == null ? l : [...l, [Math.round(gap / 60e3), hit]].slice(-COLD_TRIES); }
export const coldFromJSON = (j) => (Array.isArray(j) ? j.filter((e) => Array.isArray(e) && Number.isFinite(e[0]) && (e[1] === 0 || e[1] === 1)).map((e) => [e[0], e[1]]).slice(-COLD_TRIES) : []);
