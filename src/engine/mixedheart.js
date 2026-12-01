// 마음 충돌 엔진(H4·H11·섞인 감정): 쌓인 값에서 서로 반대인 마음 둘을 찾고, 성격·장면으로 겉을 정해 행동 한 줄로.
// 순수 함수, 호출 없음. 값 범위: 감정 태그·친밀도 0~10, 성격 축 0~100. 설계: addons/memory/FEATURES.md '마음 충돌 엔진 설계'.
export const HEART_MIN = 4, HEART_REST = 3, HEART_LINE = 200;
export const HEART_TITLE = "[Mixed feelings — show through behavior, never name the emotions]";
const GRUDGE = { none: 0, some: 4, deep: 7 };
const RIFT_HURT = { open: 7, apologized: 4, resolved: 0 };
const n = (v) => (Number.isFinite(v) ? v : 0);

// s: { tags, intim, rifts:[{state,grudge}], belief, crowd } → { k, s } | null (가장 센 충돌 하나)
export function findClash(s = {}) {
  const t = s.tags ?? {}, rifts = s.rifts ?? [], out = [];
  const pull = Math.max(n(t.affection), n(t.attraction), n(t.dependence));
  const push = Math.max(n(t.hostility), n(t.fear), ...rifts.map((r) => GRUDGE[r?.grudge] ?? 0));
  out.push({ k: "pull-push", s: Math.min(pull, push) });
  out.push({ k: "hope-hurt", s: Math.min(n(s.intim), Math.max(0, ...rifts.map((r) => RIFT_HURT[r?.state] ?? 0), s.expGap ? 5 : 0)) });
  if (s.crowd) out.push({ k: "own-face", s: Math.min(Math.max(n(t.possess), n(t.exclusive)), 7) });
  if (Number.isFinite(t.trust)) out.push({ k: "lean-doubt", s: Math.min(n(t.dependence), 10 - t.trust) });
  if (s.belief) out.push({ k: "misread", s: 5 });
  const best = out.filter((c) => c.s >= HEART_MIN).sort((a, b) => b.s - a.s)[0];
  return best ?? null;
}

// 겉: plain(그대로)·press(누름)·joke(농담)·flip(뒤집기)·dodge(회피). 숨기는 정도 0~2.
export const MASK_LEVEL = { plain: 0, press: 1, joke: 1, flip: 2, dodge: 2 };
export function maskOf(s = {}) {
  if (s.trigger) return "dodge";   // 민감한 주제·트라우마가 최근 글에 걸림(H11)
  const d = s.axes?.directness ?? 50, intim = s.intim ?? 5;
  let lv = d >= 70 && intim >= 6 ? 0 : d <= 30 ? 2 : 1;
  if (s.crowd) lv++;
  if (s.cond?.tired || s.cond?.hungry) lv--;   // 지치면 누르는 힘이 약해져 새어 나온다(H2)
  lv = Math.max(0, Math.min(2, lv));
  return lv === 0 ? "plain" : lv === 2 ? "flip" : s.humor ? "joke" : "press";
}

// prev: 직전 {k,m}. 같은 충돌이 이어지는데 사건(event)이 없으면 한 번에 한 단계만 드러낸다.
export function heartOf(s = {}, { prev = null } = {}) {
  const c = findClash(s); if (!c) return null;
  let m = maskOf(s);
  if (prev?.k === c.k && !s.event && m !== "dodge") {
    const was = MASK_LEVEL[prev.m] ?? 1;
    if (MASK_LEVEL[m] < was - 1) m = "press";
  }
  return { k: c.k, s: c.s, m };
}

const hash = (str) => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
// lib: { 충돌: { 겉: [문장] } }. used: Map(문장 → 쓴 턴). 같은 seed면 같은 결과(리롤).
export function pickHeartLine(lib, h, { seed = "", used = null, turn = 0, rest = HEART_REST } = {}) {
  const list = lib?.[h?.k]?.[h?.m] ?? lib?.[h?.k]?.press ?? [];
  if (!list.length) return "";
  const free = list.filter((x) => !used || !used.has(x) || turn - used.get(x) >= rest);
  if (!free.length) return [...list].sort((a, b) => used.get(a) - used.get(b))[0];
  return free[hash(seed) % free.length];
}

export const heartLine = (who, to, line) => `- ${who}→${to}: ${line}`.slice(0, HEART_LINE);
