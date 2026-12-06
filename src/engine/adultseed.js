// 2.2.6 처음 등장한 인물의 성인 항목 무작위 기록(순수, 기억 옵션 ‘처음 등장 때 성인 항목 무작위로’ — 기본 꺼짐).
// · 성적 욕망 · 이상성향 후보: 인물 위키 후보(검토 대기)로 넣는다. 사용자가 반영·거부할 수 있다.
// · Erosync 성적 수치(성적 관심·즉흥성·개방성·추진력): Erosync 프로필의 직접 고친 값(출발점)으로 넣는다.
// · 월경 주기는 원래부터 처음 등장때 26~32일 주기·무작위 날짜로 정해진다(cycle-tracking.js).
// 같은 인물에서 늘 같은 결과가 나오도록 이름으로 시드를 만든다(다시 계산해도 맛이 바뀌지 않게). 모두 합의된 취향만 담는다.

export const SEED_KEY = "dusk.adultSeed";

// 성향 분류별 항목. id는 글 그대로(사용자가 끈 항목·직접 넣은 항목을 같은 방식으로 다루려고).
export const DESIRE_CATS = Object.freeze([
  ["lead", "주도 · 지배", ["주도권을 쥐고 상대를 이끌고 싶어 한다", "상대를 애태우며 밀고 당기는 걸 즐긴다", "상대가 흐트러지는 모습을 보고 싶어 한다"]],
  ["follow", "순응 · 헌신", ["은근히 이끌려 가는 쪽을 원한다", "상대를 만족시키는 데서 기쁨을 느낀다"]],
  ["romance", "감성 · 로맨스", ["분위기와 로맨틱한 연출을 무엇보다 중시한다", "느리고 다정한 관계를 좋아한다", "눈을 맞추는 것만으로 설렌다", "말로 하는 유혹·속삭임에 약하다"]],
  ["sense", "감각", ["스킨십에 약하고 칭찬을 들으면 쉽게 달아오른다", "목소리·향기 같은 감각에 민감하다"]],
  ["thrill", "스릴 · 강도", ["들킬 듯한 긴장감에 흥분한다", "격렬하고 거친 쪽을 좋아한다"]],
  ["bond", "관계 방식", ["질투를 느끼면 욕망이 커진다", "한번 불붙으면 오래 집착하듯 원한다", "감정 없는 가벼운 관계도 괜찮아한다", "처음엔 수줍지만 익숙해지면 대담해진다", "욕구가 낮은 편이라 마음이 먼저 열려야 한다"]],
  ["age", "끌리는 상대", ["연상에게 끌린다", "연하를 챙기며 끌린다"]]
]);
export const KINK_CATS = Object.freeze([
  ["ds", "지배 · 복종", ["지배하는 쪽이 되고 싶어 한다", "복종하는 쪽이 되고 싶어 한다", "칭찬·말로 하는 지배에 반응한다"]],
  ["fetish", "페티시", ["발·다리에 끌린다", "목덜미·손 같은 특정 부위에 집착한다", "제복·스타킹 같은 옷차림에 끌린다", "향기에 강하게 끌린다"]],
  ["expo", "노출 · 관음", ["들킬 듯한 장소에서의 노출 환상이 있다", "몰래 지켜보는 환상이 있다"]],
  ["play", "놀이", ["가벼운 구속 놀이에 호기심이 있다", "역할극을 좋아한다", "자국(키스 마크)을 남기거나 받는 걸 좋아한다"]]
]);
export const DESIRES = Object.freeze(DESIRE_CATS.flatMap(([, , xs]) => xs));
export const KINKS = Object.freeze(KINK_CATS.flatMap(([, , xs]) => xs));
export const CUSTOM_CAT = "custom";

// 설정: 켜기·켠 때, 무작위로 정할 것(월경·성적 수치·성적 욕망·이상성향), 끈 항목, 직접 넣은 항목 [{kind:"desire"|"kink", cat, text}]
export function normalizeSeedOpt(v) {
  const s = v && typeof v === "object" ? v : {};
  const bool = (x, d) => (x === undefined ? d : x === true);
  const custom = (Array.isArray(s.custom) ? s.custom : []).map((c) => ({ kind: c?.kind === "kink" ? "kink" : "desire", cat: String(c?.cat || CUSTOM_CAT).slice(0, 20), text: String(c?.text ?? "").trim().slice(0, 120) }))
    .filter((c, i, a) => c.text && a.findIndex((x) => x.kind === c.kind && x.text === c.text) === i).slice(0, 60);
  const out = { on: s.on === true, since: Number.isFinite(s.since) ? s.since : 0,
    // addon-rebuild: 성적 욕망·이상성향은 늘 함께(한 스위치). 예전 저장값은 둘 중 하나라도 켜져 있으면 둘 다 켬
    cycle: bool(s.cycle, true), sexual: bool(s.sexual, true), desires: bool(s.desires, true) || bool(s.kinks, true), kinks: bool(s.desires, true) || bool(s.kinks, true),
    lewd: bool(s.lewd, false), first: bool(s.first, false),   // 2.2.6 음란도·첫인상: 기본은 0에서 시작, 켜면 무작위
    off: [...new Set((Array.isArray(s.off) ? s.off : []).map(String))].slice(0, 200), custom, by: null };
  // 남·여 창(따로 켜고 끄기 · 나올 확률 · 쓸 항목). 기본은 켬·100%·지금 꺼 둔 항목(예전 결과 그대로)
  const pct = (x) => { const n = Math.round(Number(x)); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 100; };
  const offs = (x, d) => Array.isArray(x) ? [...new Set(x.map(String))].slice(0, 200) : [...d];
  // 12-04 항목마다 나올 확률(rate: {항목 글: 0~99}, 100은 적지 않음) — 예전엔 '성적 욕망이 붙을 확률' 하나뿐이었다
  const rates = (x) => Object.fromEntries(Object.entries(x && typeof x === "object" && !Array.isArray(x) ? x : {}).map(([k, v]) => [String(k).slice(0, 120), pct(v)]).filter(([k, v]) => k && v < 100).slice(0, 300));
  const side = (g) => { const b = s.by?.[g] ?? {}; return { on: b.on !== false, desire: b.desire === undefined ? 100 : pct(b.desire), kink: b.kink === undefined ? 100 : pct(b.kink), off: offs(b.off, out.off), rate: rates(b.rate) }; };
  out.by = { m: side("m"), f: side("f") };
  return out;
}
// 성별 g("m"|"f"|null)에 쓸 창. 모름은 둘 다 켜졌을 때만, 확률은 낮은 값, 항목은 둘 다 켜진 것만(끈 것은 합침)
export function sideOf(opt, g) {
  const o = normalizeSeedOpt(opt), m = o.by.m, f = o.by.f;
  if (g === "m" || g === "f") return o.by[g];
  const rate = {}; for (const k of new Set([...Object.keys(m.rate), ...Object.keys(f.rate)])) rate[k] = Math.min(m.rate[k] ?? 100, f.rate[k] ?? 100);
  return { on: m.on && f.on, desire: Math.min(m.desire, f.desire), kink: Math.min(m.kink, f.kink), off: [...new Set([...m.off, ...f.off])], rate };
}
// 항목 하나의 나올 확률(%) — 성별 창 기준. 모름은 둘 중 낮은 쪽
export const itemRate = (opt, g, text) => sideOf(opt, g).rate[text] ?? 100;
// 고를 수 있는 항목(끈 것 빼고 + 직접 넣은 것). 분류별로 묶어 화면에도 쓴다.
export function poolOf(opt, kind, g = undefined) {   // g를 주면 그 성별 창의 끈 항목으로
  const o0 = normalizeSeedOpt(opt), o = g === undefined ? o0 : { ...o0, off: sideOf(o0, g).off }, base = kind === "kink" ? KINK_CATS : DESIRE_CATS;
  const groups = base.map(([id, label, xs]) => ({ id, label, items: [...xs, ...o.custom.filter((c) => c.kind === kind && c.cat === id).map((c) => c.text)] }));
  const mine = o.custom.filter((c) => c.kind === kind && !base.some(([id]) => id === c.cat)).map((c) => c.text);
  if (mine.length) groups.push({ id: CUSTOM_CAT, label: "직접 넣은 항목", items: mine });
  return groups.map((g) => ({ ...g, on: g.items.filter((t) => !o.off.includes(t)) }));
}
export const pickable = (opt, kind, g = undefined) => poolOf(opt, kind, g).flatMap((x) => x.on);
export const SEX_KEYS = Object.freeze(["eroticInterest", "sexualSpontaneity", "sexualOpenness", "sexualMomentum"]);

// 이름 → 0~1 난수열(같은 이름이면 같은 결과)
export function seededRandom(seed) {
  let h = 2166136261;
  for (const c of String(seed)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (arr, r, n) => { const a = arr.slice(), out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(r() * a.length), 1)[0]); return out; };
// 성향 한 명: 욕망 1~2개, 이상성향 0~1개(약 45%는 없음), 성적 수치 4개(가운데가 두껍고 양 끝도 가끔 나오는 분포)
export function rollAdult(name, random = null, opt = null, gender = undefined) {   // gender: 남·여 창(켜기·확률·항목). 안 주면 예전처럼   // name 뒤에 #숫자를 붙이면(위키 ‘다시 뽑기’) 다른 결과
  const r = random ?? seededRandom(`dusk-adult:${name}`);
  const o = normalizeSeedOpt(opt ?? {}), side = gender === undefined ? null : sideOf(o, gender), D = pickable(o, "desire", side ? gender : undefined), K = pickable(o, "kink", side ? gender : undefined);
  const bell = () => Math.round(Math.max(3, Math.min(97, ((r() + r() + r()) / 3) * 100 + (r() - 0.5) * 30)));
  const nD = r() < 0.5 ? 1 : 2; r();   // addon-rebuild: 이상성향은 늘 1개(예전엔 약 45% 없음). 난수 순서는 그대로 두어 다른 결과가 흔들리지 않게
  // 12-04 항목별 확률: 항목마다 따로 굴려(이름+항목으로 고정 — 다른 항목을 넣고 빼도 결과가 안 흔들림) 통과한 것 중에서 고른다.
  // 모두 100%면 목록이 그대로라 예전과 같은 결과. 다 떨어지면 그 칸은 비어 있다.
  const rate = side?.rate ?? {}, pass = (t) => (rate[t] ?? 100) >= 100 || seededRandom(`dusk-adult-item:${name}:${t}`)() * 100 < rate[t];
  const Dp = D.filter(pass), Kp = K.filter(pass);
  const hasK = Kp.length > 0;
  const d0 = pick(Dp, r, nD), k0 = hasK ? pick(Kp, r, 1) : [];
  for (let i = Math.min(nD, Dp.length) + Math.min(1, Kp.length); i < Math.min(nD, D.length) + Math.min(1, K.length); i++) r();   // 떨어진 항목 때문에 덜 쓴 난수를 채워 성적 수치가 안 흔들리게
  // 나올 확률은 따로 뽑는 난수로(위 결과의 난수 순서가 그대로라 100%면 예전과 같은 항목)
  const rr = seededRandom(`dusk-adult-rate:${name}`), pD = rr() * 100, pK = rr() * 100;
  const sideOn = !side || side.on, okD = !side || pD < side.desire, okK = !side || pK < side.kink;
  const desires = o.desires && sideOn && okD ? d0 : [], kinks = o.kinks && sideOn && okK ? k0 : [];
  const sexual = Object.fromEntries(SEX_KEYS.map((k) => [k, bell()]));
  return { desires, kinks, sexual: o.sexual ? sexual : null };
}

// 위키 범위(f.wiki)에 후보로 넣기. 이미 넣은 인물(seeded)·옵션을 켜기 전부터 있던 인물(since 이전 프로필)은 건너뛴다. 반환: 넣은 문서 id들

// addon-rebuild: 무작위 성적 욕망·이상성향은 넣자마자 반영한다(검토 없이). 한 인물에 여러 개면 줄을 이어 붙이고,
// 거부(되돌리기)·삭제·다시 뽑기 때는 그 줄만 뺀다. 인물에서 그 칸을 꺼 두었으면 검토 대기로 남긴다.
const FIELD = (axis) => axis === "sexual_desire" ? "sexualDesire" : "paraphilia";
const lines = (t) => String(t ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
// 12-06 로어북·대화 근거: 미확인·추정(<추정>) 줄은 근거가 아니다. 근거 있는 줄이 있으면 무작위를 더 붙이지 않는다
const UNKNOWN_LINE = /^(미확인|확인되지 않음|unconfirmed|unknown|없음|none)(?:\b|[.\s]|$)/i;
const GUESS_LINE = /^<\s*추정\s*>/;
const isSeedId = (id, docId) => String(id ?? "").startsWith(`candidate_seed_${docId}_`);
// 그 칸에서 무작위·직접 추가가 아닌(= 로어북이나 대화에서 나온) 근거 있는 줄
export function groundedAdultLines(wiki, docId, axis) {
  const field = FIELD(axis), prof = wiki?.people?.profiles?.[docId]; if (!prof) return [];
  const mine = new Set(Object.values(wiki.people.candidates ?? {}).filter((c) => c?.documentId === docId && FIELD(c.axis) === field && c.status === "approved" && (isSeedId(c.id, docId) || String(c.id).startsWith("candidate_manual_"))).map((c) => c.appliedChange?.pattern ?? c.pattern));
  const pool = new Set([...DESIRES, ...KINKS]);   // 후보 기록이 저장 경합으로 사라져도 무작위 문구는 알아본다
  return lines(prof[field]?.text).filter((l) => !UNKNOWN_LINE.test(l) && !GUESS_LINE.test(l) && !mine.has(l) && !pool.has(l));
}
export function applySeedCandidate(wiki, c, now = new Date().toISOString()) {
  const prof = wiki?.people?.profiles?.[c?.documentId], field = FIELD(c?.axis);
  if (!prof || c.status !== "review" || prof[`${field}Enabled`] === false) return false;
  const seed = isSeedId(c.id, c.documentId);
  const before = prof[field] ? JSON.parse(JSON.stringify(prof[field])) : null, cur = lines(prof[field]?.text).filter((l) => !UNKNOWN_LINE.test(l) && !(seed && GUESS_LINE.test(l)));   // 미확인 자리표시는 빼고, 무작위면 추정 줄도 대신한다
  if (!cur.includes(c.pattern)) cur.push(c.pattern);
  prof[field] = { text: cur.join("\n").slice(0, 700), evidenceRefs: [...new Set([...(prof[field]?.evidenceRefs ?? []), "source:manual_input"])].slice(0, 24), manualEdited: false, updatedAt: now };
  c.status = "approved"; c.appliedChange = { type: "sexual", field, before, pattern: c.pattern }; c.updatedAt = now; prof.updatedAt = now;
  return true;
}
// 반영된 무작위 항목의 줄만 뺀다(다른 줄은 그대로)
export function unapplySeedCandidate(wiki, c, now = new Date().toISOString()) {
  const prof = wiki?.people?.profiles?.[c?.documentId], ch = c?.appliedChange;
  if (!prof || c.status !== "approved" || !ch?.pattern) return false;
  const rest = lines(prof[ch.field]?.text).filter((x) => x !== ch.pattern);
  prof[ch.field] = { ...(prof[ch.field] ?? {}), text: rest.join("\n"), updatedAt: now };
  prof.updatedAt = now; c.updatedAt = now;
  return true;
}
// 위키 화면: 성적 욕망·이상성향 후보 거부(반영된 것이면 그 줄을 빼고 거부로) · 삭제(줄을 빼고 후보도 지움)
export function rejectAdultCandidate(wiki, id, now = new Date().toISOString()) {
  const c = wiki?.people?.candidates?.[id]; if (!c) throw new Error("후보가 없어요.");
  if (c.status === "approved") { if (!unapplySeedCandidate(wiki, c, now)) throw new Error("이 후보는 ‘되돌리기’로 빼 주세요."); }
  else if (!["collecting", "review"].includes(c.status)) throw new Error("이미 거부한 후보예요.");
  c.status = "rejected"; c.updatedAt = now; wiki.revision = (wiki.revision ?? 0) + 1;
  return wiki;
}
export function deleteAdultCandidate(wiki, id, now = new Date().toISOString()) {
  const c = wiki?.people?.candidates?.[id]; if (!c) throw new Error("후보가 없어요.");
  if (c.status === "approved" && !unapplySeedCandidate(wiki, c, now)) throw new Error("이 후보는 ‘되돌리기’로 먼저 빼 주세요.");
  delete wiki.people.candidates[id]; wiki.revision = (wiki.revision ?? 0) + 1;
  return wiki;
}

export function seedWikiCandidates(wiki, seeded, { since = 0, now = new Date().toISOString(), random = null, opt = null, genderOf = null, ready = null } = {}) {   // genderOf(doc) → "m"|"f"|null · ready(docId) → 로어북 확인 끝났나
  const out = [];
  const people = wiki?.people;
  if (!people?.profiles || !wiki?.documents) return out;
  people.candidates ??= {};
  for (const [docId, prof] of Object.entries(people.profiles)) {
    const doc = wiki.documents[docId];
    if (!doc || doc.type !== "Character") continue;
    const born = Date.parse(prof?.createdAt ?? "");
    const before = since && !(born >= since);   // 옵션을 켜기 전에 나온 인물은 건드리지 않는다
    if (seeded.includes(`skip:${docId}`)) continue;   // 옵션 켜기 전 인물로 건너뛴 기록
    if (seeded.includes(docId)) {
      // addon-rebuild: 넣었다고 적혔는데 이 인물의 무작위 후보가 하나도 없으면(검토하면 상태만 바뀌고 남는다) 위키 저장 경합으로 덮인 것 → 다시 넣는다.
      // 예전 기록은 건너뛴 인물도 docId로 남겼으므로 옵션 전 인물(before)은 여기서도 건너뛴다.
      if (before || Object.keys(people.candidates).some((k) => k.startsWith(`candidate_seed_${docId}_`))) continue;
    } else if (before) { seeded.push(`skip:${docId}`); continue; }
    if (ready && !ready(docId)) continue;   // 12-06 로어북 확인(성인 프로필 만들기)이 끝난 뒤에 — 로어북에 있으면 무작위는 안 붙는다
    const roll = rollAdult(doc.title || prof.name || docId, random, opt, genderOf ? genderOf(doc) ?? null : undefined);
    if (groundedAdultLines(wiki, docId, "sexual_desire").length) roll.desires = [];
    if (groundedAdultLines(wiki, docId, "paraphilia").length) roll.kinks = [];
    const add = (axis, pattern, i) => {
      const id = `candidate_seed_${docId}_${axis}_${i}`;
      people.candidates[id] = { id, documentId: docId, axis, direction: "replace", pattern, origin: "manual", status: "review",
        evidence: [{ id: `${id}:0`, ref: "source:manual_input", sceneKey: "", summary: "처음 등장할 때 무작위로 정한 취향(기억 옵션)", confidence: 0, strength: 0, at: now }],
        sceneKeys: [], confidence: 0, averageStrength: 0, proposedDelta: 0, createdAt: now, updatedAt: now, appliedChange: null };
    };
    roll.desires.forEach((p, i) => add("sexual_desire", p, i));
    roll.kinks.forEach((p, i) => add("paraphilia", p, i));
    for (const c of Object.values(people.candidates)) if (c.id?.startsWith(`candidate_seed_${docId}_`)) applySeedCandidate(wiki, c, now);
    if (!seeded.includes(docId)) seeded.push(docId);
    if (roll.desires.length || roll.kinks.length) out.push(docId);
  }
  if (out.length) wiki.revision = (wiki.revision ?? 0) + 1;
  return out;
}

// 2.2.6 첫인상(-3~+3): 기본 0, 무작위 설정의 ‘첫인상’을 켜면 이름별 무작위(0 근처가 많고 양 끝은 드묾)
export function seedFirst(opt, name, salt = "") {
  if (!(opt?.on && opt?.first)) return 0;
  const r = seededRandom(`dusk-first:${name}${salt}`), v = (r() + r() + r()) / 3;   // 0~1, 가운데 두꺼움
  return Math.max(-3, Math.min(3, Math.round((v - 0.5) * 8)));
}
// 2.2.6 음란도: 무작위 설정의 ‘음란도’를 켰을 때만 이름별 무작위 값(정책 범위 안), 아니면 null(= 기본값)
export function seedLewd(opt, name, policy = null, salt = "") {
  if (!(opt?.on && opt?.lewd)) return null;
  const lo = Number.isFinite(policy?.minimum) ? policy.minimum : 0, hi = Number.isFinite(policy?.maximum) ? policy.maximum : 100;
  const v = rollAdult(`${name}${salt}`).sexual.eroticInterest / 100;
  const raw = lo + v * (hi - lo), vals = policy?.value_map ? Object.values(policy.value_map).filter(Number.isFinite) : null;
  return vals?.length ? vals.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a)) : Math.round(raw);
}

// 2.2.6 위키 ‘무작위 다시 뽑기’: 이 인물에게 넣었던 무작위 후보(아직 검토 대기인 것)를 지우고 새로 뽑는다. 반영·거부한 후보는 그대로.
// 같은 인물을 n번째로 다시 뽑으면 이름 뒤에 #n을 붙여 다른 결과가 나온다. 반환: 새로 넣은 후보 수
export function rerollWikiCandidates(wiki, docId, opt, n, now = new Date().toISOString(), locks = null, gender = undefined) {
  const locked = (id) => !!locks?.[id];   // addon-rebuild: 잠근 후보는 다시 뽑기에도 그대로
  const people = wiki?.people, doc = wiki?.documents?.[docId];
  if (!people?.profiles?.[docId] || !doc) return 0;
  people.candidates ??= {};
  for (const [id, c] of Object.entries(people.candidates)) {
    if (!id.startsWith(`candidate_seed_${docId}_`) || locked(id)) continue;
    if (["collecting", "review"].includes(c?.status)) delete people.candidates[id];
    else if (c?.status === "approved" && unapplySeedCandidate(wiki, c, now)) delete people.candidates[id];   // 무작위로 반영된 줄은 빼고 새로 뽑는다
  }
  const o = normalizeSeedOpt({ ...opt, on: true });
  const roll = rollAdult(`${doc.title || docId}#${n}`, null, o, gender);
  if (groundedAdultLines(wiki, docId, "sexual_desire").length) roll.desires = [];   // 12-06 로어북·대화에서 나온 칸엔 무작위를 붙이지 않는다
  if (groundedAdultLines(wiki, docId, "paraphilia").length) roll.kinks = [];
  let k = 0;
  const add = (axis, pattern, i) => { const id = `candidate_seed_${docId}_${axis}_${n}_${i}`; people.candidates[id] = { id, documentId: docId, axis, direction: "replace", pattern, origin: "manual", status: "review",
    evidence: [{ id: `${id}:0`, ref: "source:manual_input", sceneKey: "", summary: "무작위로 다시 뽑은 취향", confidence: 0, strength: 0, at: now }], sceneKeys: [], confidence: 0, averageStrength: 0, proposedDelta: 0, createdAt: now, updatedAt: now, appliedChange: null }; k++; };
  roll.desires.forEach((p, i) => add("sexual_desire", p, i));
  roll.kinks.forEach((p, i) => add("paraphilia", p, i));
  for (const c of Object.values(people.candidates)) if (c.id?.startsWith(`candidate_seed_${docId}_`)) applySeedCandidate(wiki, c, now);
  wiki.revision = (wiki.revision ?? 0) + 1;
  return k;
}

// addon-rebuild: 성적 욕망·이상성향 직접 추가 — 후보로 넣고 바로 반영(그 칸을 꺼 둔 인물이면 검토 대기로 남는다). 반환: 후보 id
export function addManualAdult(wiki, docId, axis, pattern, now = new Date().toISOString()) {
  const people = wiki?.people; if (!people?.profiles?.[docId]) throw new Error("이 인물은 기본 성격이 아직 없어요.");
  const text = String(pattern ?? "").trim().slice(0, 300); if (!text) throw new Error("내용을 적어 주세요.");
  const ax = axis === "paraphilia" ? "paraphilia" : "sexual_desire";
  const id = `candidate_manual_${docId}_${ax}_${Date.parse(now) || Date.now()}`;
  people.candidates ??= {};
  people.candidates[id] = { id, documentId: docId, axis: ax, direction: "replace", pattern: text, origin: "manual", status: "review",
    evidence: [{ id: `${id}:0`, ref: "source:manual_input", sceneKey: "", summary: "직접 추가", confidence: 0, strength: 0, at: now }], sceneKeys: [], confidence: 0, averageStrength: 0, proposedDelta: 0, createdAt: now, updatedAt: now, appliedChange: null };
  applySeedCandidate(wiki, people.candidates[id], now);
  wiki.revision = (wiki.revision ?? 0) + 1;
  return id;
}

// 12-06 대화(유저 입력·응답)에서 드러난 성적 욕망·이상성향: 바로 반영하고, 그 칸의 무작위 줄(잠근 것 빼고)은 뺀다.
// 반환: 반영했으면 true. 같은 줄이 이미 있거나 그 칸을 꺼 둔 인물이면 false
export function applyStoryAdult(wiki, docId, axis, text, { quote = "", now = new Date().toISOString(), locks = null } = {}) {
  const people = wiki?.people, prof = people?.profiles?.[docId], ax = axis === "paraphilia" ? "paraphilia" : "sexual_desire", field = FIELD(ax);
  const t = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  if (!prof || !t || UNKNOWN_LINE.test(t) || prof[`${field}Enabled`] === false) return false;
  if (people.pins?.[docId]?.includes?.(field)) return false;   // 고정핀이면 건드리지 않는다
  if (lines(prof[field]?.text).some((l) => l.replace(/\s+/g, "") === t.replace(/\s+/g, ""))) return false;
  people.candidates ??= {};
  for (const [id, c] of Object.entries(people.candidates)) {
    if (!isSeedId(id, docId) || FIELD(c?.axis) !== field || locks?.[id]) continue;
    if (c.status === "approved") unapplySeedCandidate(wiki, c, now);
    delete people.candidates[id];
  }
  const cur = lines(prof[field]?.text).filter((l) => !UNKNOWN_LINE.test(l) && !GUESS_LINE.test(l));
  const before = prof[field] ? JSON.parse(JSON.stringify(prof[field])) : null;
  cur.push(t);
  prof[field] = { text: cur.join("\n").slice(-700), evidenceRefs: [...new Set([...(prof[field]?.evidenceRefs ?? []), "source:rp"])].slice(0, 24), manualEdited: false, updatedAt: now };
  const id = `candidate_story_${docId}_${ax}_${Date.parse(now) || Date.now()}_${cur.length}`;
  people.candidates[id] = { id, documentId: docId, axis: ax, direction: "replace", pattern: t, origin: "manual", status: "approved",
    evidence: [{ id: `${id}:0`, ref: "source:rp", sceneKey: "", summary: quote ? `대화에서 드러남 — “${String(quote).slice(0, 80)}”` : "대화에서 드러남", confidence: 80, strength: 60, at: now }],
    sceneKeys: [], confidence: 80, averageStrength: 60, proposedDelta: 0, createdAt: now, updatedAt: now, appliedChange: { type: "sexual", field, before, pattern: t } };
  prof.updatedAt = now; wiki.revision = (wiki.revision ?? 0) + 1;
  return true;
}
