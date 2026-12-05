// 12-04 실제 같은 로맨스 지침표(순수) — 설계 HandOff/ROMANCE-CONTRA.md 2·3·4장.
// 메인 요청 글 = 단계(10칸) × 둘 사이 상태 × 성격(손으로 쓴 유형 문구 18×3, 없으면 뚜렷한 축 문구 10×2×3).
// 글은 모두 고정 표에서 고르므로 같은 상태면 같은 글이다(캐시). 확률 줄만 (채팅, 메시지 수) 시드.
import { isLover, strayRisk, loverPairs, pairKey } from "./lover.js";
import { personaLine, AXIS_META } from "./axismeta.js";
import { intimacyOf } from "./memoryhuman.js";
import { romPair, romPerson, exceptCount, CSTAGE_EN, CSTAGE_DIR, interruptFires, seedOf } from "./romancerec.js";
import { isSecret } from "./romance.js";

const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
export const FAST_RULE = "Romance may move a little faster here, but still one stage at a time: never skip a stage, never confess or kiss out of nowhere; small natural behaviour first.";
export const CONTRA_RULE = "The best moments come from contradictions: 'not like this with anyone else — only with you'. Let each character's surface and inside pull against each other; reveal it slowly, never all at once. Never decide {{user}}'s actions, words or feelings.";
export const ADULT_RULE = "In intimate or sexual scenes (only when the story goes there) the same contradictions hold: shy yet bold, clumsy firsts, feelings afterward, the morning after.";

// 단계 10칸: [이름, 행동]
export const STAGE10 = Object.freeze([
  ["noticing", "notices them a little more than others; nothing overt"],
  ["glances", "eyes drift to them without meaning to; does not realise it yet"],
  ["curious", "wants to know what they do; small excuses to talk"],
  ["fond", "comfortable together; starts conversations first"],
  ["fluttered", "small things lift or sink the mood; self-conscious near them"],
  ["drawn", "makes excuses to be near; reacts to their name"],
  ["knows it", "knows they like them and tries to hide it; small jealousy"],
  ["absorbed", "the day turns around them; hard to hide; tests their reactions"],
  ["in love", "puts them first; protective; a confession comes only if the moment truly allows"],
  ["deep love", "cannot picture a future without them"],
]);
export const stage10 = (v) => STAGE10[Math.max(1, Math.min(10, Math.round(v))) - 1];
const band = (v) => (v <= 3 ? 0 : v <= 6 ? 1 : 2);

// 둘 사이 상태 (A→B 끌림 a, B→A 끌림 b)
export const PAIR_STATES = Object.freeze({
  oneSided: "likes them far more than it is returned; keeps it to themself and reads small things too much",
  pulled: "is the one being liked more; may not notice, or notices and is unsure what to do",
  crossed: "both are drawn, but they believe the other does not feel the same — they misread the signals",
  mutual: "both are drawn and it shows a little; nothing said yet — moments of almost",
  loversNew: "newly together — shy, clumsy, everything is a first",
  loversSettle: "lovers getting used to each other — comfortable, small habits, small friction",
  loversSteady: "steady lovers — teasing, inside jokes, quiet trust",
  loversRough: "lovers in a rough patch — distance, small resentments, wanting to be understood",
});
export const PAIR_STATE_KO = Object.freeze({ oneSided: "짝사랑", pulled: "짝사랑(상대가 더)", crossed: "엇갈림", mutual: "서로", loversNew: "연인 · 설렘", loversSettle: "연인 · 익숙", loversSteady: "연인 · 안정", loversRough: "연인 · 권태" });
const tagOf = (folder, a, b, now, eff) => { const p = folder?.emo?.[`${key(a)}>${key(b)}`]; return (eff && now != null && p ? eff(p, now) : p?.tags) ?? {}; };
export function pairState(folder, a, b, { now = null, axes = null, eff = null } = {}) {
  const x = Math.round(tagOf(folder, a, b, now, eff).attraction ?? 0), y = Math.round(tagOf(folder, b, a, now, eff).attraction ?? 0);
  let k;
  if (isLover(folder, a, b)) {
    const acc = [...(folder?.romance?.events ?? [])].reverse().find((e) => e.kind === "accept" && pairKey(e.a, e.b) === pairKey(a, b));
    const rough = !!strayRisk(folder, a) || (folder?.rifts ?? []).some((r) => r.state === "open" && pairKey(r.a, r.b) === pairKey(a, b));
    const age = Number.isInteger(acc?.at) && now != null ? now - acc.at : 999;
    k = rough ? "loversRough" : age < 30 ? "loversNew" : age < 90 ? "loversSettle" : "loversSteady";
  } else if (x - y >= 3) k = "oneSided";
  else if (y - x >= 3) k = "pulled";
  else if (x >= 3 && y >= 3) {
    const doubt = romPair(folder, a, b)?.guess || (Number(axes?.selfAssurance) <= 40) || (Number(axes?.perceptiveness) <= 35);
    k = doubt ? "crossed" : "mutual";
  } else k = x >= y ? "oneSided" : "pulled";
  return { key: k, text: PAIR_STATES[k], ko: PAIR_STATE_KO[k], x, y };
}

// 성격 문구 — 축·방향마다 [낮은 단계 1~3, 중간 4~6, 높은 7~10]
export const AXIS_PHRASE = Object.freeze({
  relationalInitiative: { hi: ["starts small talk first", "makes excuses to be near and invites them out", "makes the first real move when the moment allows"], lo: ["waits to be spoken to", "lingers nearby, hoping they come over", "aches but still waits for the other to move"] },
  expressionDirectness: { hi: ["says plainly what they think of them", "blunt teasing, 'you look nice' without fuss", "might say it straight out if pushed"], lo: ["hints instead of saying", "talks around it with jokes and questions", "says everything except the actual words"] },
  emotionalExpressiveness: { hi: ["face lights up a little when they appear", "blushes, laughs too much, obvious to everyone", "cannot hide it at all"], lo: ["shows nothing", "flat face, but small actions give it away", "calm on the surface; leaks only through small tells"] },
  playfulness: { hi: ["light teasing", "teases to hide nerves", "teasing turns soft and lingers"], lo: ["polite and serious", "earnest and awkward with flirting", "sincere to a fault; no games"] },
  warmth: { hi: ["small courtesies", "remembers little things and quietly takes care of them", "puts their comfort first in small daily ways"], lo: ["mostly indifferent", "care shows only in rare clumsy moments", "awkward care, as if it costs effort"] },
  guardedness: { hi: ["keeps distance", "denies it with sharp words, then small slips", "walls cracking; panics when seen through"], lo: ["friendly and open", "trusts quickly and shows it", "opens up completely"] },
  impulsivity: { hi: ["acts on whims around them", "sudden bold moves, then embarrassment", "may blurt it out or do something rash"], lo: ["careful and measured", "thinks every move through and misses chances", "holds back even when it hurts"] },
  relationshipPersistence: { hi: ["keeps coming back", "stays close even after a brush-off", "will not let go easily"], lo: ["drifts in and out", "pulls back at the first sign of trouble", "might walk away to avoid getting hurt"] },
  selfAssurance: { hi: ["assumes they enjoy the company", "reads kindness as interest, maybe too soon", "sure it is mutual — may misjudge"], lo: ["assumes they are a bother", "reads kindness as mere politeness", "sure it could never be returned"] },
  perceptiveness: { hi: ["notices their moods", "reads their signals quickly", "sees their feelings before they say them"], lo: ["misses their moods", "misses obvious signals", "still does not see what everyone else sees"] },
});
// 손으로 쓴 유형 문구(axismeta.PERSONA_TYPES 이름) — [낮은, 중간, 높은 단계]
export const TYPE_PHRASE = Object.freeze({
  "숨기는 순정파": ["nothing shows, but quietly keeps a seat free for them", "always there, denies any interest", "would never say it, but would never leave"],
  "직진형": ["walks up and talks first", "asks them out plainly", "may confess outright if the moment allows"],
  "소심한 짝사랑형": ["watches from afar", "rehearses words, then says nothing", "sure it is hopeless, likes them anyway"],
  "장난으로 숨기는 타입": ["jokes around them", "teases whenever things get serious", "teasing slips into something softer"],
  "말 대신 챙기는 타입": ["small favours, no words", "remembers what they need and quietly provides it", "every gesture says it; the words never come"],
  "숨기는데 다 보이는 타입": ["tries to look cool, fails slightly", "denies it with a red face", "everyone can see it except them"],
  "츤데레": ["acts annoyed", "'it's not like I did it for you' — while doing it", "harsh words, gentle hands"],
  "둔감한 다정파": ["kind to everyone, them included", "takes care of them without noticing their signals", "devoted, still oblivious to what comes back"],
  "눈치 빠른 밀당형": ["reads them and plays along", "push and pull on purpose", "knows exactly where things stand and enjoys the tension"],
  "착각 많은 자신만만형": ["assumes they are interested", "acts as if it is already mutual", "very sure of it — may be in for a surprise"],
  "확 저지르는 열정파": ["big reactions near them", "bold sudden moves, feelings worn openly", "may confess in the heat of the moment"],
  "참다가 터지는 타입": ["holds it in", "pressure building under a calm face", "one more push and it all spills out"],
  "벽 높은 외톨이": ["keeps away", "lets them a little closer, then retreats", "the wall is cracking and it scares them"],
  "가볍게 머무는 자유인": ["easy flirting, nothing serious", "playful closeness without promises", "surprised to find it is serious this time"],
  "신중한 수호자": ["watches over them from a distance", "steady and reliable, slow to show it", "quietly protective; would stand by them through anything"],
  "쉽게 믿는 해바라기": ["warm and open", "openly fond, gives freely", "wears their heart on their sleeve for them"],
  "무심한 직설가": ["blunt and unbothered", "odd honest remarks that land as care", "a blunt confession, no ceremony"],
  "진지한 둔감파": ["serious, misses hints", "earnest, takes flirting literally", "sincere and slow; realises late"],
});
const strongOf = (axes, empty) => AXIS_META.map((a) => a.key).filter((k) => !empty.has(k) && Number.isFinite(Number(axes?.[k])) && (axes[k] >= 70 || axes[k] <= 30))
  .sort((x, y) => Math.abs(axes[y] - 50) - Math.abs(axes[x] - 50));
// pr: 위키 프로필, axes: 이 상대 앞 보정 축, v: 끌림 → { type?, text }
export function personaStyle(pr, axes, v) {
  if (!pr || !axes) return null;
  const empty = new Set(pr.axesEmpty ?? []), b = band(v);
  const line = personaLine(pr.axes ?? axes, [...empty]), T = TYPE_PHRASE[line.name];
  const used = T ? (line.keys ?? []).slice(0, 2) : [], st = strongOf(axes, empty).filter((k) => !used.includes(k));
  const extra = st.slice(0, T ? 1 : 2).map((k) => AXIS_PHRASE[k][axes[k] >= 70 ? "hi" : "lo"][b]);
  const parts = [T?.[b], ...extra].filter(Boolean);
  return parts.length ? { type: T ? line.name : "", text: parts.join("; ") } : null;
}

// 이 사람 앞에서의 성격: 기본 축 + 관계 보정(친밀도·너한테만 횟수·우리끼리 농담). 인물 자체 성격은 그대로 둔다.
export function towardMods(folder, pr, a, b, now = null) {
  const base = pr?.axes; if (!base) return [];
  const empty = new Set(pr.axesEmpty ?? []);
  let intim = 0; try { intim = intimacyOf(folder, a, b, now)?.v ?? 0; } catch { intim = 0; }
  const ex = exceptCount(folder, a, b), jokes = romPair(folder, a, b)?.jokes?.length ?? 0;
  const mods = [["guardedness", -Math.min(30, 6 * ex + 2 * intim), ex ? `너한테만 ${ex}번` : `친밀도 ${Math.round(intim)}`],
    ["emotionalExpressiveness", Math.min(20, Math.round(3 * ex + 1.5 * intim)), ex ? `너한테만 ${ex}번` : `친밀도 ${Math.round(intim)}`],
    ["playfulness", Math.min(15, Math.round(intim + 3 * jokes)), jokes ? `우리끼리 농담 ${jokes}` : `친밀도 ${Math.round(intim)}`],
    ["warmth", Math.min(10, 2 * ex), `너한테만 ${ex}번`]];
  return mods.filter(([k, d]) => !empty.has(k) && Math.round(d) !== 0).map(([k, d, why]) => { const from = Number(base[k] ?? 50), to = Math.max(0, Math.min(100, Math.round(from + d))); return { key: k, from, to, why }; }).filter((m) => m.from !== m.to);
}
export function towardAxes(folder, pr, a, b, now = null) {
  if (!pr?.axes) return null;
  const out = { ...pr.axes };
  for (const m of towardMods(folder, pr, a, b, now)) out[m.key] = m.to;
  return out;
}

const q = (t) => `"${String(t ?? "").replace(/"/g, "'")}"`;
// 세부 줄: A → B 한 쌍. 값이 바뀌거나 단계가 바뀔 때만 글이 바뀐다(턴 수·시각을 적지 않는다).
export function detailLines(folder, a, b, { v = 0, now = null, eff = null, messageCount = null, contra = null, scene = null, axesOf = () => null } = {}) {
  const out = [], P = romPair(folder, a, b), me = romPerson(folder, a), cs = P?.cs?.s, off = new Set(contra?.off ?? []);   // off: 설정에서 끈 세부 장치
  const who = (scene?.who ?? []).map(key), here = who.includes(key(a)) && who.includes(key(b));
  const c = me?.contra?.look ?? me?.contra?.want;
  if (c) out.push(`  ${a}'s contradiction: shows ${q(c.surf)}, hides ${q(c.deep)}${c.when ? ` (comes out when: ${c.when})` : ""}${Number.isInteger(cs) ? ` — ${CSTAGE_EN[cs]}: ${CSTAGE_DIR[cs]}${cs === 4 && P.cs.end ? ` (${P.cs.end === "accept" ? "accepted" : "it broke them"})` : ""}` : ""}`);
  if (me?.contra?.look && me?.contra?.want) out.push(`  ${a} also believes ${q(me.contra.want.surf)} yet wants ${q(me.contra.want.deep)}`);
  const ex = exceptCount(folder, a, b);
  if (ex) out.push(`  only with ${b}: ${a} has acted against their own nature ${ex} time${ex > 1 ? "s" : ""} (latest: ${P.except.at(-1)?.did ?? "?"})${ex >= 3 ? ` — ${a} has started to notice it; harder to hide` : ""}`);
  if (P?.cs?.by && !off.has("eyes")) out.push(`  ${P.cs.by} has noticed something between ${a} and ${b}`);
  if (P?.guess && !off.has("guess")) { const y = Math.round(tagOf(folder, b, a, now, eff).attraction ?? 0); out.push(`  ${a} thinks ${b} sees them as ${q(P.guess.text)} (${b}'s real pull: ${y}/10) — keep the misunderstanding until something clearly corrects it`); }
  const tells = (me?.tells ?? []).slice().sort((x, y) => (y.n ?? 1) - (x.n ?? 1)).slice(0, 2).map((t) => t.text);
  if (tells.length && (v >= 5 || cs >= 1) && !off.has("tell")) out.push(`  ${a}'s tells when flustered: ${tells.join(", ")}`);
  const un = P?.unsaid?.at(-1);
  if (un && !(cs >= 4) && !off.has("unsaid")) out.push(`  ${a} keeps swallowing: ${q(un.text)}`);
  const fs = (P?.firsts ?? []).slice(-3).map((f) => f.what);
  if (fs.length && !off.has("firsts")) out.push(`  firsts already happened (${a}→${b}): ${fs.join(", ")} — never treat these as new again; do not skip ahead`);
  const noted = (P?.noted ?? []).slice(-2).map((n) => n.text), warm = Number(axesOf(a)?.warmth);
  if (noted.length && (warm >= 60 || v >= 5) && !off.has("noted")) out.push(`  ${a} remembers about ${b}: ${noted.join("; ")} — may show care through these`);
  const jk = P?.jokes?.at(-1) ?? romPair(folder, b, a)?.jokes?.at(-1);
  if (jk && !off.has("noted")) out.push(`  their inside joke: ${q(jk.text)}`);
  if (P?.awk && scene?.id && P.awk.scene === scene.id && !off.has("unsaid")) out.push(`  first scene after ${q(P.awk.why)} — a little awkward; both act as if it is normal`);
  if (here && !off.has("world")) {   // 장면의 긴장(상황과의 모순) — 장면이 같으면 같은 글
    const others = (scene.who ?? []).filter((w) => key(w) !== key(a) && key(w) !== key(b));
    if (isLover(folder, a, b) && isSecret(folder, a, b) && others.length) out.push(`  tension now: a secret relationship with ${others.slice(0, 2).join(", ")} around — they must hide it`);
    else if (me?.contra?.want) out.push(`  tension now: ${q(me.contra.want.surf)} pulls against ${q(me.contra.want.deep)}`);
    else if (others.length && v >= 5) out.push(`  tension now: wants to be close, but ${others.slice(0, 2).join(", ")} ${others.length > 1 ? "are" : "is"} around`);
    const mode = contra?.interrupt?.mode ?? "auto";
    if (messageCount != null && interruptFires(folder, a, b, messageCount, { mode, pct: contra?.interrupt?.pct })) out.push(`  just then: if a tender moment between ${a} and ${b} builds this turn, the world interrupts at the worst time (someone walks in, a call, sudden rain) — never through {{user}}'s actions`);
  }
  return out;
}
export { seedOf, loverPairs };
