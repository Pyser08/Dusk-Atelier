// 장기기억 '버릇 교정' 1단계: 감지기(순수, AI 호출 없음).
// 실제로 반복된 것만 걸러 다음 턴 대체 지시를 고른다. 금지어를 미리 나열하지 않는다.

export const WINDOW = 6;        // 최근 응답 몇 개를 볼지
export const MIN_HITS = 3;      // 낱말 버릇: 창 안 총 횟수
export const MIN_SPREAD = 2;    // 낱말 버릇: 서로 다른 응답 수
export const ECHO_LEN = 18;     // 메아리: 공백 뺀 연속 겹침 글자 수
export const ECHO_COVER = 0.3;  // 메아리(말 바꿔 되풀이): 내 입력 4글자 조각 중 응답에 있는 비율
export const ECHO_MIN_INPUT = 15;
export const ORDER_RUN = 3;     // 순서 고정: 같은 모양이 연속 몇 응답
export const REST_TURNS = 4;    // 한 번 지시한 버릇은 몇 턴 쉼
export const MAX_LINES = 3;

export const DEFAULT_QUIRKS = [
  { id: "glasses", name: "안경 올리기", pattern: "안경을?\\s*(치켜|밀어|고쳐|추켜)", hint: "Show intelligence through what the character says or notices, not glasses or gadgets." },
  { id: "tablet", name: "태블릿·데이터 분석", pattern: "태블릿|데이터를?\\s*분석|분석\\s*결과", hint: "Skip tablets and data analysis; let the character reason in plain speech." },
  { id: "tail", name: "꼬리 과장", pattern: "꼬리.{0,12}?(프로펠러|붕붕|살랑|흔들)|꼬리가\\s*있었다면", hint: "Express excitement with a different, concrete action instead of tail motions." },
  { id: "sofa", name: "옆자리 팡팡", pattern: "(소파|옆자리|침대)[를을]?\\s*(팡팡|톡톡|두드)", hint: "Invite closeness some other way than patting the seat." },
  { id: "dizzy", name: "현기증 밈", pattern: "현기증\\s*(난다|나요|이)", meme: true, hint: "Avoid modern internet memes; keep the voice inside the setting." }
];

const MODERN = /스마트폰|휴대폰|인터넷|SNS|유튜브|편의점|지하철|현대|컴퓨터|smartphone|internet|modern/i;

const compile = (q) => { try { return new RegExp(q.pattern, "gi"); } catch { return null; } };
const squash = (s) => String(s || "").replace(/\s+/g, "");

// 낱말 버릇: 창 안에서 MIN_HITS번 이상, MIN_SPREAD개 응답 이상.
export function lexicalHits(responses, dict = DEFAULT_QUIRKS, lore = "") {
  const modern = MODERN.test(lore || "");
  const out = [];
  for (const q of dict) {
    if (q.meme && modern) continue;
    const re = compile(q); if (!re) continue;
    let total = 0, spread = 0;
    for (const r of responses) { const n = (String(r || "").match(re) || []).length; total += n; if (n) spread++; }
    if (total >= MIN_HITS && spread >= MIN_SPREAD) out.push({ id: q.id, kind: "word", name: q.name, count: total, hint: q.hint });
  }
  return out.sort((a, b) => b.count - a.count);
}

// 메아리: 최근 응답과 마지막 내 입력의 가장 긴 공통 연속 문자열(공백 무시).
export function longestOverlap(a, b) {
  const x = squash(a), y = squash(b);
  if (!x || !y) return "";
  let best = 0, end = 0, prev = new Array(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    const cur = new Array(y.length + 1).fill(0);
    for (let j = 1; j <= y.length; j++) if (x[i - 1] === y[j - 1]) { cur[j] = prev[j - 1] + 1; if (cur[j] > best) { best = cur[j]; end = i; } }
    prev = cur;
  }
  return x.slice(end - best, end);
}

// 내 입력의 4글자 조각 중 응답에도 있는 비율(공백·따옴표 무시)
export function echoCover(response, input) {
  const clean = (t) => squash(t).replace(/["“”'‘’「」『』.,!?…~]/g, "");
  const x = clean(input), y = clean(response);
  if (x.length < ECHO_MIN_INPUT || !y) return 0;
  const grams = new Set(); for (let i = 0; i + 4 <= x.length; i++) grams.add(x.slice(i, i + 4));
  let hit = 0; for (const g of grams) if (y.includes(g)) hit++;
  return grams.size ? hit / grams.size : 0;
}

// 점검 보고(#83) 2-5: 표 계산(응답×입력 글자 수, 6천×2천이면 1,200만 번)은 요청 전에 돌기엔 무겁다.
// 알고 싶은 건 'ECHO_LEN자 이상 겹치는가'뿐 → 입력의 ECHO_LEN자 조각 집합으로 찾고, 찾았을 때만 늘려 본다.
export function overlapAtLeast(a, b, L) {
  const x = squash(a), y = squash(b);
  if (!x || !y || y.length < L || x.length < L) return "";
  const grams = new Set(); for (let j = 0; j + L <= y.length; j++) grams.add(y.slice(j, j + L));
  let best = "";
  for (let i = 0; i + L <= x.length; i++) {
    if (!grams.has(x.slice(i, i + L))) continue;
    let n = L; while (i + n < x.length && y.includes(x.slice(i, i + n + 1))) n++;
    if (n > best.length) best = x.slice(i, i + n);
    i += n - 1;
  }
  return best;
}
export function echoHit(response, input) {
  const s = overlapAtLeast(response, input, ECHO_LEN);
  return s.length >= ECHO_LEN || echoCover(response, input) >= ECHO_COVER ? { id: "echo", kind: "echo", name: "입력 메아리", count: s.length, hint: "Do not restate the user's lines or narration; respond to them with new content." } : null;
}

// 응답 모양: 문단마다 대사(D)/지문(N). 같은 모양이 ORDER_RUN번 연속이면 순서 고정.
export function shapeOf(text) {
  return String(text || "").split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean)
    .map((p) => (/^["“「『]/.test(p) ? "D" : "N")).join("");
}

export function orderHit(responses) {
  const tail = responses.slice(-ORDER_RUN);
  if (tail.length < ORDER_RUN) return null;
  const shapes = tail.map(shapeOf);
  if (shapes[0].length < 3 || !shapes.every((s) => s === shapes[0])) return null;
  return { id: "order", kind: "order", name: "순서 고정", count: ORDER_RUN, hint: "Vary the structure this turn: change who acts first and how dialogue and narration alternate." };
}

// 전체: 쉬는 턴을 지난 것만 최대 MAX_LINES개.
// state.rested = { [id]: 마지막으로 지시한 턴 }
export function detectQuirks({ responses = [], lastInput = "", lore = "", dict = DEFAULT_QUIRKS, turn = 0, rested = {} } = {}) {
  const win = responses.slice(-WINDOW);
  const all = [
    ...lexicalHits(win, dict, lore),
    echoHit(win[win.length - 1], lastInput),
    orderHit(win)
  ].filter(Boolean);
  return all.filter((h) => !(h.id in rested) || turn - rested[h.id] >= REST_TURNS).slice(0, MAX_LINES);
}

// 2단계: 다음 턴 지시 블럭. 쉬는 턴 상태는 채팅 key별 메모리에만(heartinject와 같은 방식, 저장소 영향 없음).
export const QUIRK_TITLE = "[Dusk · style check] Recent replies repeated these habits. For this reply only:";
const rest = new Map();   // key → { [id]: 턴 }
// msgs: [{ user: bool, text }] 오래된 것 먼저. 마지막 내 입력(이번 턴)은 빼고, 직전 응답과 그 앞 내 입력을 비교한다.
export function quirkInject(msgs, { key = "", turn = 0, lore = "", dict = DEFAULT_QUIRKS, on = true } = {}) {
  if (!on || !Array.isArray(msgs)) return "";
  let end = msgs.length; while (end > 0 && msgs[end - 1].user) end--;
  const past = msgs.slice(0, end), responses = past.filter((m) => !m.user).map((m) => m.text);
  if (!responses.length) return "";
  let lastInput = ""; for (let i = past.length - 1; i >= 0; i--) if (past[i].user) { lastInput = past[i].text; break; }
  const st = (key && rest.get(key)) || {};
  const rested = Object.fromEntries(Object.entries(st).filter(([, t]) => t !== turn));   // 같은 턴(리롤)은 쉬게 하지 않음
  const hits = detectQuirks({ responses, lastInput, lore, dict, turn, rested });
  if (!hits.length) return "";
  for (const h of hits) st[h.id] = turn;
  if (key) { rest.set(key, st); if (rest.size > 50) rest.delete(rest.keys().next().value); }
  return [QUIRK_TITLE, ...hits.map((h) => `- ${h.hint}`)].join("\n");
}
