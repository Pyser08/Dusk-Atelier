// 2.2.2 원문 회상(순수 함수): 지난 대화 원문을 조각내고, 의미 순위와 글자 순위를 합쳐(RRF) 지금 글과 관련 있는 원문 조각을 고른다.
// 요약 기억이 빠뜨리거나 날짜를 틀린 사실을 원문이 받친다. 네트워크(임베딩·재정렬)는 data 쪽에서 한다.
import { estimateTokens } from "./provider/tokens.js";
import { hashText } from "./chattext.js";

const SENT = /(?<=[.!?。！？…~]|[다요죠네까]\.?)\s+/u;
// 12-31 일본어: 문장 끝(。！？) 뒤에 띄어쓰기가 없어 한 문장도 못 나누고 글자 수로 잘렸다 → 가나가 있는 글만 문장 끝에서 바로 나눈다(닫는 괄호는 앞 문장에 붙이고, 「…？」と처럼 말이 이어지면 안 나눈다).
// 가나가 없는 글(한국어·영어)의 조각은 한 글자도 바뀌지 않는다 — 조각이 바뀌면 저장된 벡터를 다시 만들어야 한다
const KANA = /[\u3041-\u3096\u30a1-\u30fa]/, SENT_JA = /(?:(?<=[。！？!?…])|(?<=[。！？!?…][」』）)】]+)(?![\u3041-\u3096]))(?![。！？!?…」』）)】])\s*/u;
// 메시지 하나를 maxChars 이하 조각으로(문장 경계 우선)
export function splitText(text, { maxChars = 360, minChars = 80 } = {}) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return [];
  if (t.length <= maxChars) return [t];
  const ja = KANA.test(t), gap = ja ? "" : " ", parts = t.split(ja ? SENT_JA : SENT).filter((p) => !ja || p), out = []; let cur = "";
  for (const p of parts) {
    if (cur && cur.length + p.length + gap.length > maxChars && cur.length >= minChars) { out.push(cur); cur = ""; }
    cur = cur ? cur + gap + p : p;
    // 12-10 신고 #143: 글자 수로 자르면 이모지(UTF-16 두 반쪽)가 두 조각으로 갈라져 Voyage가 400(짝 없는 반쪽) → 반쪽 사이는 피한다
    while (cur.length > maxChars * 1.5) { const k = /[\uD800-\uDBFF]/.test(cur[maxChars - 1]) ? maxChars - 1 : maxChars; out.push(cur.slice(0, k)); cur = cur.slice(k); }
  }
  if (cur) { if (out.length && cur.length < minChars) out[out.length - 1] += gap + cur; else out.push(cur); }
  return out;
}

// addon-rebuild: 지난 메시지의 상태 줄([Status:date=…])은 그때 값이라 지금 날짜와 섞이지 않게 뺀다
export const stripStatus = (t) => String(t ?? "").replace(/\[Status:[^\]]*\]/gi, " ");
// messages: [{text, who, mi}] (mi = 채팅 안 번호). dateOf(mi) → 그 메시지의 이야기 날짜(없으면 "")
export function buildChunks(messages, dateOf = () => "", opts = {}) {
  const out = [];
  for (const m of messages) {
    const pieces = splitText(stripStatus(m.text), opts), name = m.who === "{{user}}" ? String(opts.userName ?? "").trim() : "";
    // find: 찾기(임베딩·글자)용 글. 유저 이름을 알면 {{user}} 대신 이름 — 글에서 이름으로 부르는 사람의 말을 찾을 수 있다. 보여 주는 글(t)은 그대로
    pieces.forEach((p, k) => { const t = `${m.who}: ${p}`, find = name ? `${name}: ${p}` : ""; out.push({ id: out.length, mi: m.mi, k, t, ...(find ? { find, h0: hashText(t, 400) } : {}), h: hashText(find || t, 400), date: dateOf(m.mi) || "" }); });
  }
  return out;
}

// 메시지의 이야기 날짜: 그 메시지까지의 마지막 장면 날짜(앞 장면이 없으면 첫 장면). 다음 장면 날짜를 쓰면 새 장면이 안 생긴 대화에 며칠 뒤 날짜가 붙는다.
// texts: [{mi, text}] 시간순. 글에 적힌 날짜가 앞 장면보다 늦고 다음 장면보다 늦지 않으면 그 뒤로는 그 날짜(다음 장면보다 늦은 건 약속 같은 미래라 안 쓴다)
export function sceneDates(scenes, texts = [], { isoOf = () => "", textDate = () => "" } = {}) {
  const sc = scenes.filter((x) => Number.isInteger(x.at)).sort((a, b) => a.at - b.at), out = new Map();
  let i = -1, cur = "";
  for (const { mi, text } of texts) {
    while (i + 1 < sc.length && sc[i + 1].at <= mi) i++;
    const prev = sc[Math.max(0, i)], next = sc[i + 1], pIso = prev ? isoOf(prev.when) : "", nIso = next ? isoOf(next.when) : "";
    const d = pIso && nIso ? textDate(text, pIso) : "";
    if (d && d <= nIso) cur = d;
    out.set(mi, cur && pIso && cur > pIso && nIso && cur <= nIso ? cur : String(prev?.when ?? "").replace(/\s+/g, " ").slice(0, 40));
  }
  return out;
}
// 글자 조각(2글자) 색인으로 BM25 비슷한 점수. 한국어처럼 띄어쓰기가 흔들리는 글에서도 이름·물건·장소를 잘 잡는다.
const grams = (s) => { const t = String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " "); const g = new Set(); for (const w of t.split(" ")) { if (w.length === 1) continue; if (w.length === 2) g.add(w); for (let i = 0; i + 2 <= w.length; i++) g.add(w.slice(i, i + 2)); } return g; };
export function lexScores(chunks, query) {
  const q = grams(query); if (!q.size) return new Map();
  const df = new Map(), cg = chunks.map((c) => grams(c.find ?? c.t));
  for (const g of cg) for (const x of g) if (q.has(x)) df.set(x, (df.get(x) ?? 0) + 1);
  const N = chunks.length || 1, out = new Map();
  cg.forEach((g, i) => { let s = 0; for (const x of q) if (g.has(x)) s += Math.log(1 + N / (df.get(x) ?? 1)); if (s > 0) out.set(chunks[i].id, s / Math.sqrt(1 + g.size / 40)); });
  return out;
}
// 순위 합치기(Reciprocal Rank Fusion)
export function rrf(lists, { k = 60, top = 80, weights = null } = {}) {   // weights[i]: 목록별 무게(없으면 1)
  const acc = new Map();
  lists.forEach((m, i) => { if (!m) return; const w = weights?.[i] ?? 1; [...m].sort((a, b) => b[1] - a[1]).slice(0, top).forEach(([id], r) => acc.set(id, (acc.get(id) ?? 0) + w / (k + r))); });
  return acc;
}
// 때를 묻는 글이면 시간 표현(어제·지난주·3년 전…)이 든 조각의 점수를 올린다(w 0 = 끔). 순위 목록은 새로 만들지 않고 합친 점수에 곱한다
const ASKS_TIME = /언제(?!나|든|라도|까지나)|며칠|몇 ?(?:년|월|일|달|개월|주|시)|날짜|무슨 요일|얼마 ?전|얼마나 (?:오래|됐|되)|\bwhen (?:did|was|were|is|are|do|does|will|have|has)\b|\bwhat (?:date|day|month|year)\b|\bhow long\b|いつ(?!も|か(?!ら)|でも|の間|[きくつ])|何(?:日|月|年|曜日|時|週間|[かヶカ]月)(?:前|間|頃|ごろ|だ|に|で|の|か(?:な|しら|[？?]|$)|[？?])|どのくらい(?:前|経)|どれくらい(?:前|経)/i;
const HAS_TIME = /어제|그저께|엊그제|오늘|내일|모레|지난|저번|이번 ?(?:주|달|해|주말)|다음 ?(?:주|달|해)|작년|올해|내년|재작년|주말|요일|며칠|[\d한두세네몇]+ ?(?:년|월|주|달|개월|일) ?(?:전|뒤|후|만에|동안)?|\byesterday\b|\btoday\b|\btomorrow\b|\b(?:last|next) (?:week|month|year|night|weekend|\w+day)\b|\bago\b|昨日|一昨日|おととい|今日|明日|明後日|あさって|先週|今週|来週|先月|来月|去年|昨年|来年|週末|曜日|\d+ ?(?:日|週間|[かヶカ]月|年)(?:前|後)/i;
export const asksTime = (q) => ASKS_TIME.test(String(q ?? "")), hasTime = (t) => HAS_TIME.test(String(t ?? ""));
export function timeBoost(scores, chunks, query, w = 0) {
  if (!(w > 0) || !asksTime(query)) return scores;
  const byId = new Map(chunks.map((c) => [c.id, c]));
  return new Map([...scores].map(([id, v]) => [id, hasTime(byId.get(id)?.t) ? v * (1 + w) : v]));
}
// 고르기 모델(Jev) 점수와 원래 순위를 섞는다. 점수 낮은 것도 버리지 않고 뒤로 — 기준 미달을 버리면 필요한 조각까지 빠진다(시뮬레이션 84.4 → 79.9%)
export function mixRank(ranked, scores, mix = 0.5, k = 20) {
  const pos = new Map(ranked.map((id, i) => [id, i])), byScore = ranked.filter((id) => scores.has(id)).sort((a, b) => scores.get(b) - scores.get(a) || pos.get(a) - pos.get(b));
  const acc = new Map(byScore.map((id, i) => [id, 1 / (k + i)]));
  ranked.forEach((id, i) => acc.set(id, (acc.get(id) ?? 0) + mix / (k + i)));
  return [...ranked].sort((a, b) => acc.get(b) - acc.get(a) || pos.get(a) - pos.get(b));
}
// 고른 조각(순위순) + 앞뒤 이웃을 예산 안에서 모아 시간순 줄로. 같은 날짜가 이어지면 날짜는 한 번만 쓴다.
export function assemble(chunks, rankedIds, { tokens = 1000, neighbor = 1, maxPicks = 8, neighborTop = Infinity, show = (c) => c.t } = {}) {   // neighborTop: 앞의 몇 개만 이웃까지(나머지는 조각만 — 여러 세션에 흩어진 사실을 더 넓게)
  const byId = new Map(chunks.map((c) => [c.id, c])), take = new Set(); let used = 0, picks = 0;
  const cost = (id) => (byId.has(id) ? estimateTokens(show(byId.get(id))) : 0) + 4;
  for (const id of rankedIds) {
    if (picks >= maxPicks) break;
    const group = [id]; for (let d = 1; d <= (picks < neighborTop ? neighbor : 0); d++) group.push(id - d, id + d);
    const add = group.filter((x) => byId.has(x) && !take.has(x)), need = add.reduce((s, x) => s + cost(x), 0);
    if (!add.includes(id) && take.has(id)) continue;
    if (used + need > tokens) { if (!take.has(id) && used + cost(id) <= tokens) { take.add(id); used += cost(id); picks++; } continue; }
    for (const x of add) take.add(x); used += need; picks++;
  }
  const ids = [...take].sort((a, b) => a - b), lines = []; let lastDate = null, lastId = -9;
  for (const id of ids) { const c = byId.get(id); const head = c.date && c.date !== lastDate ? `[${c.date}] ` : (id !== lastId + 1 ? "… " : ""); lines.push(`- ${head}${show(c)}`); lastDate = c.date || lastDate; lastId = id; }
  return { lines, tokens: used, ids };
}
export const RAW_TITLE = "Original excerpts (verbatim, oldest first; later lines may update earlier ones):";
