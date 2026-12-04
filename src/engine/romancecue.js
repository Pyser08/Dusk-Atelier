// 2.2.6 썸 행동 지침(순수): 이성적 호감(attraction 0~10) 단계와 그 인물의 성격(위키 기본 성격 6축)에 맞춰
// 응답 모델이 끌림을 ‘자연스럽게, 천천히’ 보여 주게 하는 줄을 만든다. 기억 블록(memoryinject)에 들어간다.
import { isLover, strayRisk, loverPairs } from "./lover.js";
import { unrequited, triangles, isSecret, awkwardLeft, exPairs } from "./romance.js";
import { stage10, pairState, personaStyle, towardAxes, detailLines, FAST_RULE, ADULT_RULE, CONTRA_RULE } from "./romancestyle.js";

const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
// 2.2.6 애인·끌림이 있어도 갑자기 성적으로 굴지 않게: 성적인 행동은 {{user}}의 입력이나 이야기가 분명히 그쪽으로 갈 때만
export const NO_SUDDEN_LUST = "Attraction and being lovers are NOT a reason for sexual behaviour. Most moments are ordinary life — talking, teasing, small touches, care. Never start sexual or lewd acts on your own; only when {{user}}'s input asks for it or the scene has clearly and gradually led there.";
export const ROMANCE_RULE = "Slow burn: show attraction only through small, natural behaviour that fits the stage and the character's personality. Never skip a stage or confess early; keep ambiguity, mixed signals and plausible deniability; one-sided pull stays one-sided. Low or no attraction toward {{user}} means no romantic behaviour toward {{user}}.";

// 단계: [최소값, 이름, 행동]
export const STAGES = Object.freeze([
  [9, "on the verge", "can barely hold it in; lingering looks, protective, a confession or decisive move may come only if the moment truly allows"],
  [7, "charged ambiguity (some)", "push and pull, testing the other's reaction, touches with an excuse, teasing that hides real feelings, small jealousy, still no clear words"],
  [5, "flustered", "self-conscious near them, plays it off, notices where they are, finds reasons to be close, reacts to their name"],
  [3, "curious", "small excuses to talk, remembers little details, light teasing, a glance that stays a beat too long"],
  [1, "faint interest", "only notices them a little more than others; nothing overt"]
]);

const axisVal = (v) => (typeof v === "number" ? v : Number.isFinite(v?.value) ? v.value : Number.isFinite(v?.score) ? v.score : null);
// 성격 6축 → 끌림을 드러내는 방식
export function styleOf(axes) {
  const a = (k) => axisVal(axes?.[k]);
  const out = [];
  if (a("guardedness") >= 65) out.push("hides it behind denial, sarcasm or coldness while small slips leak");
  if (a("emotionalExpressiveness") >= 65) out.push("readable at once: blushes, bright reactions");
  else if (a("emotionalExpressiveness") != null && a("emotionalExpressiveness") <= 35) out.push("shows almost nothing on the face; it comes out in actions");
  if (a("expressionDirectness") >= 65) out.push("bold, blunt teasing");
  if (a("relationalInitiative") >= 65) out.push("creates chances and makes the first small move");
  else if (a("relationalInitiative") != null && a("relationalInitiative") <= 35) out.push("waits for the other to move and reacts instead");
  if (a("impulsivity") >= 65) out.push("acts on sudden urges, then regrets or doubles down");
  if (a("relationshipPersistence") >= 65) out.push("keeps coming back even after a rebuff");
  return out.slice(0, 3).join("; ");
}

// 이름 → 위키 성격 프로필(축·빈 축·고친 한 줄)
function profByName(folder) {
  const w = folder?.wiki, map = new Map();
  for (const [id, p] of Object.entries(w?.people?.profiles ?? {})) {
    const d = w?.documents?.[id];
    for (const n of [d?.title, p?.name, ...(d?.aliases ?? [])]) if (n) map.set(key(n), p ?? null);
  }
  return map;
}
const axesByName = (folder) => new Map([...profByName(folder)].map(([k, p]) => [k, p?.axes ?? null]));

// relevant: 지금 장면 인물 이름 키 집합(없으면 전부). eff(pair, now): 식은 값을 계산하는 함수(없으면 저장값).
// allow(a, b): 연애 범위(romancescope.pairAllowed) — false인 쌍은 끌림·연애 사건 줄을 넣지 않는다
export function romanceLines(folder, { relevant = null, now = null, eff = null, limit = 5, allow = null, contra = null, messageCount = null } = {}) {
  const ok = (a, b) => !allow || allow(a, b), on = contra?.on !== false;
  const ax = axesByName(folder), prof = profByName(folder), rows = [];
  for (const p of Object.values(folder?.emo ?? {})) {
    if (relevant && !relevant.has(key(p.from)) && !relevant.has(key(p.to))) continue;
    const t = eff && now != null ? eff(p, now) : p.tags ?? {};
    const v = Math.round(t?.attraction ?? 0);
    if (v < 1 || !ok(p.from, p.to)) continue;
    rows.push({ p, v, lover: isLover(folder, p.from, p.to) });
  }
  // 2.2.6 애인에게 끌림이 식은 쌍(0도 포함)은 바람 가능성 줄로 따로
  const strayed = new Map();
  for (const n of new Set(Object.values(folder?.emo ?? {}).map((p) => p.from))) {
    if (relevant && !relevant.has(key(n))) continue;
    const sr = strayRisk(folder, n); if (sr && ok(n, sr.partner)) strayed.set(key(n), { name: n, ...sr });
  }
  rows.sort((a, b) => b.v - a.v);
  const scene = (folder?.scenes ?? []).filter((x) => !x.orphan).at(-1) ?? null, isUser = (n) => /^\{\{user\}\}$/i.test(String(n ?? "").trim());
  // 12-04 연애·모순이 켜져 있으면 {{user}}의 마음 줄은 넣지 않는다(유저 행동·감정은 정하지 않는다 — 둘 사이 상태 계산에는 쓴다)
  const lines = rows.filter(({ p, lover }) => !(lover && strayed.has(key(p.from))) && !(on && isUser(p.from))).slice(0, limit).flatMap(({ p, v, lover }) => {
    const style = styleOf(ax.get(key(p.from)));
    const sr = strayed.get(key(p.from));
    if (sr && key(sr.partner) !== key(p.to)) {   // 애인이 있는데 다른 사람에게 끌림
      const [, name, act] = STAGES.find(([min]) => v >= min);
      return `- ${p.from} → ${p.to}: ${name} (attraction ${v}) while still with ${sr.partner}: tempted, guilty, hides it; ${act}${style ? ` — as this person: ${style}` : ""}`;
    }
    if (!on) {   // 12-04 연애·모순을 끄면 예전 지침 그대로
      if (lover) return `- ${p.from} → ${p.to}: lovers (attraction ${v}); shows love in their own way, mostly in everyday non-sexual moments${style ? ` — ${style}` : ""}`;
      const [, name, act] = STAGES.find(([min]) => v >= min);
      return `- ${p.from} → ${p.to}: ${name} (attraction ${v}): ${act}${style ? ` — as this person: ${style}` : ""}`;
    }
    // 12-04 겹쳐 만들기: 단계(10칸) × 둘 사이 상태 × 성격(손으로 쓴 유형 문구, 없으면 뚜렷한 축 문구). 관계 보정(이 사람 앞에서의 성격)을 먼저 적용
    const pr = prof.get(key(p.from)), toward = towardAxes(folder, pr, p.from, p.to, now);
    const st = pairState(folder, p.from, p.to, { now: now ?? messageCount, axes: toward, eff }), how = personaStyle(pr, toward, v);
    const [sn, act] = stage10(v);
    const head = lover ? `- ${p.from} → ${p.to}: ${st.text} (attraction ${v}); shows love in their own way, mostly in everyday non-sexual moments` : `- ${p.from} → ${p.to}: stage ${v}/10 "${sn}" — ${act}. Between them: ${st.text}`;
    // 12-04 모순 엔진 세부 줄(모순 단계·너한테만·착각·몸의 신호·삼킨 말·처음들·기억해 둔 것·농담·다음 날 어색함·장면의 긴장·하필 그때)은 그 쌍 바로 아래
    return [`${head}${how ? `. As ${p.from}${how.type ? ` (${how.type})` : ""}: ${how.text}` : ""}`,
      ...detailLines(folder, p.from, p.to, { v, now, eff, messageCount, contra, scene, axesOf: (n) => prof.get(key(n))?.axes ?? null })];
  });
  // 2.2.6 연애 흐름 줄: 짝사랑 · 고백 거절 뒤 어색함 · 질투 · 연적 · 헤어진 뒤 미련 · 비밀 연애
  const at = folder?.cursor?.at ?? 0, rel = (n) => !relevant || relevant.has(key(n)), R = folder?.romance ?? {};
  for (const u of unrequited(folder)) if ((rel(u.from) || rel(u.to)) && ok(u.from, u.to) && !(on && isUser(u.from))) {
    const i = lines.findIndex((l) => l.startsWith(`- ${u.from} → ${u.to}:`));
    const note = ` [one-sided: ${u.to} does not return it (attraction ${u.back}) — ${u.to} may not notice, or notices and keeps a polite distance]`;
    if (i >= 0) lines[i] += note; else if (lines.length < limit + 2) lines.push(`- ${u.from} → ${u.to}: unrequited (attraction ${u.v})${note}`);
  }
  for (const e of (R.events ?? []).filter((x) => x.kind === "reject")) { const left = awkwardLeft(folder, e.a, e.b, at); if (left > 0 && (rel(e.a) || rel(e.b)) && ok(e.a, e.b)) lines.push(`- ${e.a} & ${e.b}: awkward after ${e.by} turned down ${e.a}'s confession: avoid eye contact, overly polite, short talks; feelings have not simply vanished`); }   // 12-04 캐시: 남은 턴 수를 적지 않는다(턴마다 글이 바뀌었음)
  for (const j of Object.values(R.jealous ?? {})) if (at - (j.at ?? -99) <= 6 && (rel(j.a) || rel(j.b)) && ok(j.a, j.b)) lines.push(`- ${j.a}: jealous that ${j.b} grew close to ${j.c} — shows it in their own way (sulking, teasing, clinging or pretending not to care)`);
  for (const t of triangles(folder).filter((t) => ok(t.a, t.over) && ok(t.c, t.over)).slice(0, 2)) if (rel(t.a) || rel(t.c)) lines.push(`- ${t.a} vs ${t.c}: rivals in love over ${t.over} — wary of each other, competing for attention, may clash`);
  for (const x of exPairs(folder).filter((x) => ok(x.a, x.b)).slice(-2)) {
    for (const [p, q] of [[x.a, x.b], [x.b, x.a]]) { const t = folder?.emo?.[key(p) + ">" + key(q)]?.tags ?? {}; if ((t.possess ?? 0) + (t.exclusive ?? 0) > 0 && rel(p)) lines.push(`- ${p} → ${q}: ex — lingering attachment (possessive ${t.possess ?? 0}, exclusive ${t.exclusive ?? 0}) mixed with hurt; it fades slowly`); }
  }
  for (const lp of loverPairs(folder)) if (isSecret(folder, lp.a, lp.b) && (rel(lp.a) || rel(lp.b)) && ok(lp.a, lp.b)) lines.push(`- ${lp.a} & ${lp.b}: secret relationship — act like ordinary acquaintances in front of others; affection only when alone; fear of being found out`);
  for (const sr of strayed.values()) lines.push(`- ${sr.name} → ${sr.partner}: lovers, but the spark has ${sr.why === "faded" ? "faded" : "soured into resentment"}${sr.attraction != null ? ` (attraction ${sr.attraction})` : ""}: may be drawn to someone else — wandering eyes, comparing, excuses to be away; strays only if a real chance comes and it fits their personality, never suddenly`);
  if (!lines.length) return [];
  return on ? [contra?.pace === "fast" ? FAST_RULE : ROMANCE_RULE, NO_SUDDEN_LUST, CONTRA_RULE, ...(contra?.adultOn ? [ADULT_RULE] : []), ...lines] : [ROMANCE_RULE, NO_SUDDEN_LUST, ...lines];
}
