// v1.8.3 사람다운 기억(순수). 추가 AI 호출 없음.
//  코드만: ④ 감정 식기(effectiveTags·coolEmo) · ② 재등장 공백(returnGap) · ③ 변화 이전 기록(earlierIds) · ⑪ 흐려짐(fading) · ⑨ 관계 진도(stageOf)
//  분석에 얹기: ⑥ 호칭·말투(talk) · ⑩ 둘만의 추억(bond) · ⑤ 잘못된 믿음(belief/cleared, 설정 켤 때만)
// 저장은 폴더의 새 키(talk·bonds·beliefs)만 쓰고 기존 형식은 바꾸지 않는다. 사라진 응답(리롤)에서 생긴 것은 되돌린다(src).
import { srcOf } from "./memoryreconcile.js";
import { sameKoreanPerson } from "./namekr.js";
import { tieFloor } from "./ties.js";
import { startOf, metSure, START_RANK } from "./knownpair.js";

const cut = (v, n) => String(v ?? "").trim().slice(0, n);
const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
// 같은 사람의 여러 표기(위키 제목·별칭·성 뺀 이름, {{user}}·페르소나 이름)를 한 사람으로 묶는 열쇠. 폴더마다 한 번 만든다.
const CANON = new WeakMap(), USERS = new WeakMap();
const USER_WORDS = ["{{user}}", "user", "유저", "나"];
export function setUserNames(folder, names) { if (folder && typeof folder === "object") { USERS.set(folder, (names ?? []).filter(Boolean)); CANON.delete(folder); } }
function canonOf(folder) {
  if (!folder || typeof folder !== "object") return null;
  let c = CANON.get(folder); if (c) return c;
  const m = new Map(), titles = [], disp = new Map([["{{user}}", "{{user}}"]]);
  for (const d of Object.values(folder.wiki?.documents ?? {})) {
    if (d?.type !== "Character" || !key(d.title)) continue;
    const ck = key(d.title); titles.push([d.title, ck]); disp.set(ck, d.title);
    for (const n of [d.title, ...(d.aliases ?? [])]) if (key(n) && !m.has(key(n))) m.set(key(n), ck);
  }
  for (const n of [...USER_WORDS, ...(USERS.get(folder) ?? [])]) if (key(n)) m.set(key(n), "{{user}}");
  c = { m, titles, disp, raw: new Map() }; CANON.set(folder, c); return c;
}
export function keyOf(folder) {
  const c = canonOf(folder);
  return (n) => {
    // 신고 #377: 두 사람 사이를 잴 때마다 장면 수천 개의 이름을 다시 다듬었다 → 한 번 찾은 이름은 적어 둔다(이름마다 답은 바뀌지 않는다)
    if (!c || typeof n !== "string") return find(n);
    let v = c.raw.get(n); if (v === undefined) c.raw.set(n, v = find(n)); return v;
  };
  function find(n) {
    const k = key(n); if (!c || !k) return k;
    let v = c.m.get(k);
    if (v === undefined) { v = k; for (const [t, ck] of c.titles) if (sameKoreanPerson(t, String(n))) { v = ck; break; } c.m.set(k, v); }
    return v;
  }
}
export const displayOf = (folder, k, fallback) => canonOf(folder)?.disp.get(k) ?? fallback;
const nk = (v) => String(v ?? "").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
const oneLine = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
const rid = (p) => p + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const has = (rel, name) => !rel || rel.has(key(name));

// ── ④ 감정 식기 ──
// 반감기(메시지 수)와 바닥 비율. 신뢰·존경은 저절로 식지 않는다(행동으로만 바뀜). 원한은 바닥값만큼 남는다.
export const COOL_HALF = Object.freeze({ hostility: 80, fear: 120, dependence: 240, affection: 400, attraction: 300, possess: 200, exclusive: 200 });
export const COOL_FLOOR = Object.freeze({ hostility: 0.3, fear: 0.3, dependence: 0.5, affection: 0.6, attraction: 0.5, possess: 0.4, exclusive: 0.4 });
function lastRealChange(pair, tag) {
  for (let i = (pair.log ?? []).length - 1; i >= 0; i--) {
    const e = pair.log[i];
    if (e.orphan || e.why === "cooled" || e.t?.[tag] == null) continue;
    return e.at == null ? null : { v: e.t[tag], at: e.at };
  }
  return null;
}
// now: 지금 메시지 위치. 저장값보다 높아지지는 않는다.
export function effectiveTags(pair, now) {
  const out = {};
  for (const [tag, v] of Object.entries(pair?.tags ?? {})) {
    out[tag] = v;
    if (v == null || !COOL_HALF[tag] || !Number.isFinite(now)) continue;   // 2.2.4: 고친 값도 시간이 지나면 식는다(출발점일 뿐)
    const base = lastRealChange(pair, tag);
    if (!base || now <= base.at) continue;
    const floor = Math.round(base.v * COOL_FLOOR[tag]);
    const eff = Math.round(floor + (base.v - floor) * Math.pow(0.5, (now - base.at) / COOL_HALF[tag]));
    out[tag] = Math.min(v, Math.max(0, eff));
  }
  return out;
}
// 분석 직전에 저장값을 실효값으로 내려 적는다(모델이 내는 변화량이 식은 값에 더해지게). 바뀐 태그 수.
export function coolEmo(folder, now, nowMs = Date.now()) {
  let n = 0;
  for (const pair of Object.values(folder?.emo ?? {})) {
    const eff = effectiveTags(pair, now), t = {}, from = {};
    for (const [tag, v] of Object.entries(eff)) if (v < pair.tags[tag]) { from[tag] = pair.tags[tag]; t[tag] = v; pair.tags[tag] = v; n++; }
    if (Object.keys(t).length) { pair.log = [...(pair.log ?? []), { t, from, why: "cooled", at: now, at_ms: nowMs }].slice(-40); }
  }
  return n;
}

// ── ② 재등장 공백 · ③ 이전 기록 · ⑪ 흐려짐 ──
export const GAP_MIN = 60, FADE_AT = 0.6;
export function returnGap(person, scenes, now) {
  const names = new Set([person?.name, ...(person?.aliases ?? [])].map(key).filter(Boolean));
  let last = null;
  for (const r of person?.records ?? []) if (!r.orphan && r.at != null && r.at < now) last = Math.max(last ?? -1, r.at);
  for (const s of scenes ?? []) if (!s.orphan && s.at != null && s.at < now && (s.who ?? []).some((w) => names.has(key(w)))) last = Math.max(last ?? -1, s.at);
  if (last == null) return 0;
  const gap = now - last;
  return gap >= GAP_MIN ? gap : 0;
}
// 가장 최근 '변화' 기록(이전 값이 이어진 기록)보다 앞선 기록들.
export function earlierIds(person) {
  const ch = (person?.records ?? []).filter((r) => r.prev && r.valid !== false && !r.orphan && r.at != null).sort((a, b) => b.at - a.at)[0];
  const out = new Set();
  if (!ch) return out;
  for (const r of person.records) if (r !== ch && !r.orphan && r.at != null && r.at < ch.at) out.add(r.id);
  return out;
}
// 잊히기(forgotten) 전 단계: 사소한 기록(D·C)이 잊힐 시점의 60%를 넘으면 흐릿하게 표시한다.
export function fading(r, now, forgetAfter = 150) {
  if (!forgetAfter || r?.pin || r?.user || (r?.g !== "D" && r?.g !== "C") || r.at == null) return false;
  if ((r.m ?? 1) > 1 && r.g === "C") return false;
  return now - (r.last ?? r.at) > forgetAfter * (r.g === "C" ? 2 : 1) * FADE_AT;
}

// ── ⑨ 관계 진도 ──
export function stageOf(folder, a, b, now) {
  const K = keyOf(folder), ka = K(a), kb = K(b);
  const shared = (folder?.scenes ?? []).filter((s) => !s.orphan && (s.who ?? []).some((w) => K(w) === ka) && (s.who ?? []).some((w) => K(w) === kb)).length;
  let warmth = 0;
  for (const p of Object.values(folder?.emo ?? {})) {
    const pf = K(p.from), pt = K(p.to);
    if (!((pf === ka && pt === kb) || (pf === kb && pt === ka))) continue;
    const t = effectiveTags(p, now);
    warmth = Math.max(warmth, t.affection ?? 0, t.trust ?? 0);   // 2.2.6: 이성적 호감은 진도에 넣지 않는다(끌림이 진도를 올리고 진도가 끌림 상한을 올리는 되먹임 방지)
  }
  // 장면 수만으로 보면 처음부터 친한 사이로 시작한 관계가 '처음 봄'이 된다 → 쌓인 추억·관계 변화·편한 말투도 친숙함 근거로 센다.
  const pair = (x, y) => (K(x) === ka && K(y) === kb) || (K(x) === kb && K(y) === ka);
  let evidence = (folder?.bonds ?? []).filter((x) => pair(x.a, x.b)).length;
  for (const r of Object.values(folder?.rels ?? {})) if (pair(r.from, r.to)) evidence += (r.items ?? []).filter((i) => !i.orphan).length;
  if (Object.values(folder?.talk ?? {}).some((t) => pair(t.from, t.to) && t.tone === "casual")) evidence += 2;
  // 근거는 '처음 봄'만 벗겨 준다. '친한 사이' 이상은 여전히 함께한 장면 수와 감정으로만 오른다.
  // 2.2.4 게이지 조화: 감정이 아주 깊으면(7+) 장면 3개로도 '친한 사이', 적대·두려움이 애정·신뢰보다 크면 '친한 사이' 이상으로 올리지 않는다
  let hostile = 0;
  for (const p of Object.values(folder?.emo ?? {})) { const pf = K(p.from), pt = K(p.to); if ((pf === ka && pt === kb) || (pf === kb && pt === ka)) { const t = effectiveTags(p, now); hostile = Math.max(hostile, t.hostility ?? 0, t.fear ?? 0); } }
  let stage = shared + evidence <= 1 && warmth < 3 ? "just met" : (shared < 5 && !(shared >= 3 && warmth >= 7)) || warmth < 4 ? "acquaintances" : warmth < 7 ? "close" : "very close";
  if (hostile > warmth && (stage === "close" || stage === "very close")) stage = "acquaintances";
  const floor = startOf(folder, a, b, K)?.level;   // 본문·시작 설정이 '이미 아는 사이'라고 밝힌 경우의 바닥(별칭으로 저장된 쌍도 찾는다)
  // 2.2.30: 관계 종류(가족·부부·소꿉친구는 친한 사이부터, 동료·파티 등은 아는 사이부터)도 바닥으로
  const RANK = ["just met", "acquaintances", "close", "very close"], min = Math.max(floor === "close" ? (hostile > warmth ? 1 : 2) : floor === "friendly" || floor === "known" ? 1 : 0, tieFloor(folder?.extra?.ties, a, b, K));
  return { stage: RANK[Math.max(RANK.indexOf(stage), min)], shared, warmth };
}
// ── 2.2.30 친밀도(0~10): 두 사람이 얼마나 가까운지 한 눈금으로. 함께한 장면·둘만의 추억·애정·신뢰·관계 종류로 엔진이 계산(호출 없음).
// 가족·부부처럼 원래 가까운 관계는 장면이 적어도 높게 시작하고, 적대·두려움은 깎는다. 직접 정하면(folder.intim) 그 값을 쓴다.
export const INTIM_MAX = 10;
export function intimacyOf(folder, a, b, now) {
  const K = keyOf(folder), ka = K(a), kb = K(b), pk = [ka, kb].sort().join("|");
  const man = folder?.intim?.[pk];
  if (Number.isFinite(man?.v)) return { v: man.v, manual: true };
  const st = stageOf(folder, a, b, now), pair = (x, y) => (K(x) === ka && K(y) === kb) || (K(x) === kb && K(y) === ka);
  const bonds = (folder?.bonds ?? []).filter((x) => pair(x.a, x.b)).length;
  let hostile = 0, aff = 0, trust = 0;
  for (const p of Object.values(folder?.emo ?? {})) { if (!pair(p.from, p.to)) continue; const t = effectiveTags(p, now); hostile = Math.max(hostile, t.hostility ?? 0, t.fear ?? 0); aff = Math.max(aff, t.affection ?? 0); trust = Math.max(trust, t.trust ?? 0); }
  const casual = Object.values(folder?.talk ?? {}).some((t) => pair(t.from, t.to) && t.tone === "casual") ? 0.8 : 0;
  const base = [0, 3, 6][tieFloor(folder?.extra?.ties, a, b, K)] ?? 0;
  const raw = 0.35 * aff + 0.25 * trust + Math.min(2.5, Math.log2(1 + st.shared)) + Math.min(2, bonds * 0.5) + casual;
  const v = Math.max(base + Math.min(4, raw * 0.5), raw) - hostile * 0.35;
  return { v: Math.max(0, Math.min(INTIM_MAX, Math.round(v))), manual: false, shared: st.shared, bonds };
}
export const INTIM_WORDS = ["낯섦", "낯섦", "어색함", "알아가는 중", "알아가는 중", "편한 사이", "편한 사이", "가까움", "가까움", "아주 가까움", "떼려야 뗄 수 없음"];
export function setIntimacy(folder, a, b, v) {
  const K = keyOf(folder), pk = [K(a), K(b)].sort().join("|");
  folder.intim ??= {};
  if (v == null || v === "") delete folder.intim[pk]; else folder.intim[pk] = { v: Math.max(0, Math.min(INTIM_MAX, Math.round(Number(v)))), at_ms: Date.now() };
}
// 관계 진도별 AI가 올릴 수 있는 애정·신뢰 상한(감정이 진도보다 훨씬 앞서 가지 않게). 진도가 오르면 상한도 오른다.
export const STAGE_CEILING = Object.freeze({ "just met": 5, acquaintances: 7, close: 9, "very close": 10 });
export const stageCeiling = (folder, a, b, now) => STAGE_CEILING[stageOf(folder, a, b, now).stage] ?? 10;
// 2.2.6 이성적 호감 상한: 관계 진도(처음 봄 3 · 아는 사이 5 · 친한 사이 8 · 아주 가까운 사이 10)와 인간적 호감(+3까지)·적대감(6 이상이면 4)으로 묶는다.
// big: 한 번에 +3인 큰 사건(첫눈에 반함처럼 원문 근거가 분명한 것)은 진도 상한을 한 단계 넘을 수 있다. lover: 애인이면 10.
export const ATTR_CEILING = Object.freeze({ "just met": 3, acquaintances: 5, close: 8, "very close": 10 });
const STAGE_RANK = ["just met", "acquaintances", "close", "very close"];
export function attractionCap(folder, a, b, now, { big = false, tags = null, lover = false, orient = null } = {}) {
  if (lover) return Number.isFinite(orient) ? Math.max(orient, 5) : 10;
  const i = STAGE_RANK.indexOf(stageOf(folder, a, b, now).stage);
  let cap = ATTR_CEILING[STAGE_RANK[Math.min(3, Math.max(0, i) + (big ? 1 : 0))]];
  if (Number.isFinite(tags?.affection)) cap = Math.min(cap, Math.max(3, tags.affection + 3));   // 사람으로서 별로인데 이성적으로만 크게 끌리지 않게
  if ((tags?.hostility ?? 0) >= 6) cap = Math.min(cap, 4);
  if (Number.isFinite(orient)) cap = Math.min(cap, orient);   // 2.2.6 성적 지향(끌리지 않는 성별이면 낮게)
  return cap;
}
export function stageLines(folder, names, now, limit = 3) {
  const list = [...new Map((names ?? []).filter(Boolean).map((n) => [key(n), n])).values()], out = [], K = keyOf(folder);
  for (let i = 0; i < list.length && out.length < limit; i++) for (let j = i + 1; j < list.length && out.length < limit; j++) {
    const s = stageOf(folder, list[i], list[j], now);
    if (!s.shared && !s.warmth) continue;
    // 12-23 ‘처음 만났다’는 근거가 없으면 just met이라고 알려 주지 않는다(소꿉친구로 시작해도 답변 AI가 초면처럼 쓰던 문제) — 봇 설정을 따르게
    if (s.stage === "just met" && !metSure(folder, list[i], list[j], K)) { out.push(`- ${list[i]} ↔ ${list[j]}: little recorded yet — how well they already know each other is up to the character info and the story`); continue; }
    const note = s.stage === "just met" || s.stage === "acquaintances" ? " — let closeness grow gradually" : "";
    out.push(`- ${list[i]} ↔ ${list[j]}: ${s.stage}, intimacy ${intimacyOf(folder, list[i], list[j], now).v}/10 (${s.shared} scene${s.shared === 1 ? "" : "s"} together)${note}`);
  }
  return out;   // 2.2.30 관계 종류는 'Relationships' 묶음(memoryinject)에서 유저 포함해 넣는다
}

// ── ⑥ 호칭·말투 · ⑩ 둘만의 추억 · ⑤ 잘못된 믿음: 검증 ──
const TONES = new Set(["formal", "casual", "mixed"]);
const RIFT_STATES = new Set(["open", "apologized", "resolved"]), GRUDGES = new Set(["none", "some", "deep"]);
export const GRUDGE_FADE = 200;   // 화해 뒤 '조금 남은' 앙금이 사라지는 응답 수(깊은 앙금은 남는다)
export function validateHuman(obj, { beliefs = false } = {}) {
  const talk = [], bond = [], belief = [], cleared = [], rift = [], face = [], start = [];
  for (const x of Array.isArray(obj?.talk) ? obj.talk : []) {
    const from = cut(x?.from, 60), to = cut(x?.to, 60), call = cut(x?.call, 20), tone = String(x?.tone ?? "").toLowerCase();
    if (!from || !to || key(from) === key(to) || !nk(call) || !TONES.has(tone)) continue;
    talk.push({ from, to, call, tone });
    if (talk.length >= 2) break;
  }
  for (const x of Array.isArray(obj?.bond) ? obj.bond : []) {
    const a = cut(x?.a, 60), b = cut(x?.b, 60), moment = cut(x?.moment, 60), hook = cut(x?.hook, 30);
    if (!a || !b || key(a) === key(b) || !nk(moment)) continue;
    bond.push({ a, b, moment, ...(nk(hook) ? { hook } : {}) });
    break;
  }
  for (const x of Array.isArray(obj?.start) ? obj.start : []) {   // 이야기 시작 전부터의 관계(본문 인용 필수)
    const a = cut(x?.a, 60), b = cut(x?.b, 60), level = String(x?.level ?? "").toLowerCase(), q = cut(x?.q, 60);
    if (!a || !b || key(a) === key(b) || !nk(q) || !["close", "friendly", "known", "strangers"].includes(level)) continue;
    start.push({ a, b, level, q, ...(["setup", "user"].includes(x?.by) ? { by: x.by } : {}) });
    if (start.length >= 8) break;   // 12-23 시작 설정에는 여러 쌍이 함께 적혀 있다(예전엔 한 쌍만)
  }
  for (const x of Array.isArray(obj?.rift) ? obj.rift : []) {   // ⑦ 갈등·사과·앙금
    const a = cut(x?.a, 60), b = cut(x?.b, 60), about = cut(x?.about, 60), state = String(x?.state ?? "").toLowerCase(), grudge = String(x?.grudge ?? "none").toLowerCase(), who = cut(x?.who, 60), id = cut(x?.id, 24);
    if (!a || !b || key(a) === key(b) || !nk(about) || !RIFT_STATES.has(state)) continue;
    rift.push({ ...(id ? { id } : {}), a, b, about, state, grudge: GRUDGES.has(grudge) ? grudge : "none", ...(who && (key(who) === key(a) || key(who) === key(b)) ? { who } : {}) });
    break;
  }
  for (const x of Array.isArray(obj?.face) ? obj.face : []) {   // ⑧ 누구 앞에서 달라지는 태도
    const who = cut(x?.who, 60), to = cut(x?.to, 60), alone = cut(x?.alone, 40), pub = cut(x?.public, 40);
    if (!who || !to || key(who) === key(to) || !nk(alone) || !nk(pub) || nk(alone) === nk(pub)) continue;
    face.push({ who, to, alone, public: pub });
    break;
  }
  if (beliefs) {
    for (const x of Array.isArray(obj?.belief) ? obj.belief : []) {
      const who = cut(x?.who, 60), thinks = cut(x?.thinks, 60), truth = cut(x?.truth, 60), by = cut(x?.by, 60);
      if (!who || !nk(thinks) || !nk(truth) || nk(thinks) === nk(truth)) continue;
      belief.push({ who, thinks, truth, ...(by ? { by } : {}) });
      if (belief.length >= 2) break;
    }
    for (const id of Array.isArray(obj?.cleared) ? obj.cleared : []) { const s = cut(id, 24); if (s) cleared.push(s); if (cleared.length >= 4) break; }
  }
  return { talk, bond, belief, cleared, rift, face, start };
}

// ── 반영 ──
const BOND_MAX = 30, BOND_PAIR = 6, BELIEF_MAX = 20, RIFT_MAX = 20;
const flat = (x) => { const { back, ...rest } = x ?? {}; return rest; };
const riftClosed = (r) => r.state === "resolved" && (r.grudge ?? "none") === "none";
const pairKey = (a, b) => [key(a), key(b)].sort().join("|");
export function applyHuman(folder, h, anchor, { important = false, now = Date.now() } = {}) {
  if (!h) return 0;
  const src = srcOf(anchor), at = anchor?.at ?? null;
  let n = 0;
  folder.talk ??= {};
  for (const t of h.talk ?? []) {
    const k = key(t.from) + ">" + key(t.to), cur = folder.talk[k];
    if (cur?.lock || (cur && cur.call === t.call && cur.tone === t.tone)) continue;
    const { back, ...curFlat } = cur ?? {};
    folder.talk[k] = { from: t.from, to: t.to, call: t.call, tone: t.tone, ...(cur ? { prev: { call: cur.call, tone: cur.tone }, back: curFlat } : {}), at, at_ms: now, ...(src ? { src } : {}) };
    n++;
  }
  const late = (folder.scenes ?? []).filter((s) => !s.orphan).length > 3;   // 이야기가 한참 진행된 뒤에 시작 관계를 알게 됨 → 처음 감정값은 넣지 않는다(seedFromStart)
  for (const x of h.start ?? []) {   // 이미 있으면 덮어쓰지 않는다(더 가까운 단계로만 고친다)
    if (x.level === "strangers") continue;   // ‘여기서 처음 만남’은 연표 쪽(markMet)에 남긴다
    folder.start ??= {};
    const pk = pairKey(x.a, x.b);
    const old = startOf(folder, x.a, x.b, keyOf(folder)), ok = old ? Object.keys(folder.start).find((k) => folder.start[k] === old) : pk;
    if (old && (old.lock || (START_RANK[old.level] ?? 1) >= (START_RANK[x.level] ?? 1))) continue;
    // 시작 설정·내 말에서 온 근거는 응답을 리롤해도 사라지지 않는다 → src를 달지 않고 어디서 왔는지만 적는다
    folder.start[ok] = { a: x.a, b: x.b, level: x.level, q: x.q, at: old?.at ?? at, at_ms: now, ...(x.by ? { by: x.by } : src ? { src } : {}), ...(late && x.by === "setup" ? { late: true } : {}) };
    n++;
  }
  if (important && h.bond?.length) {
    folder.bonds ??= [];
    for (const b of h.bond) {
      const pk = pairKey(b.a, b.b);
      if (folder.bonds.some((x) => pairKey(x.a, x.b) === pk && nk(x.moment) === nk(b.moment))) continue;
      folder.bonds.push({ id: rid("bd"), a: b.a, b: b.b, moment: b.moment, ...(b.hook ? { hook: b.hook } : {}), at, at_ms: now, ...(src ? { src } : {}) });
      const same = folder.bonds.filter((x) => pairKey(x.a, x.b) === pk);
      if (same.length > BOND_PAIR) folder.bonds.splice(folder.bonds.indexOf(same[0]), 1);
      folder.bonds = folder.bonds.slice(-BOND_MAX);
      n++;
    }
  }
  for (const r of h.rift ?? []) {
    folder.rifts ??= [];
    const pk = pairKey(r.a, r.b);
    const cur = (r.id && folder.rifts.find((x) => x.id === r.id)) || folder.rifts.find((x) => pairKey(x.a, x.b) === pk && nk(x.about) === nk(r.about) && !riftClosed(x));
    if (cur) {
      if (cur.lock || (cur.state === r.state && (cur.grudge ?? "none") === r.grudge && key(cur.who) === key(r.who))) continue;
      const back = flat(cur);
      Object.assign(cur, { state: r.state, grudge: r.grudge, back, at_ms: now, ...(r.state === "resolved" && cur.state !== "resolved" ? { resolvedAt: at } : {}), ...(src ? { src } : {}) });
      if (r.who) cur.who = r.who;
    } else {
      if (riftClosed(r)) continue;   // 처음 보는 갈등이 이미 깨끗이 풀렸다면 남길 것이 없다
      folder.rifts.push({ id: rid("rf"), a: r.a, b: r.b, about: r.about, state: r.state, grudge: r.grudge, ...(r.who ? { who: r.who } : {}), ...(r.state === "resolved" ? { resolvedAt: at } : {}), at, at_ms: now, ...(src ? { src } : {}) });
      folder.rifts = folder.rifts.slice(-RIFT_MAX);
    }
    n++;
  }
  for (const x of h.face ?? []) {
    folder.faces ??= {};
    const k = key(x.who) + ">" + key(x.to), cur = folder.faces[k];
    if (cur?.lock || (cur && nk(cur.alone) === nk(x.alone) && nk(cur.public) === nk(x.public))) continue;
    folder.faces[k] = { who: x.who, to: x.to, alone: x.alone, public: x.public, ...(cur ? { back: flat(cur) } : {}), at, at_ms: now, ...(src ? { src } : {}) };
    n++;
  }
  if (h.belief?.length || h.cleared?.length) {
    folder.beliefs ??= [];
    for (const b of h.belief ?? []) {
      if (folder.beliefs.some((x) => x.open && key(x.who) === key(b.who) && nk(x.thinks) === nk(b.thinks))) continue;
      folder.beliefs.push({ id: rid("bf"), who: b.who, thinks: b.thinks, truth: b.truth, ...(b.by ? { by: b.by } : {}), open: true, at, at_ms: now, ...(src ? { src } : {}) });
      n++;
    }
    for (const id of h.cleared ?? []) {
      const x = folder.beliefs.find((y) => y.id === id && y.open);
      if (x) { x.open = false; x.closedAt = at; if (src) x.closedSrc = src; n++; }
    }
    folder.beliefs = folder.beliefs.slice(-BELIEF_MAX);
  }
  return n;
}
// 사라진 응답에서 생긴 호칭·추억·믿음은 되돌린다.
export function revertHuman(folder, alive) {
  let n = 0;
  for (const [k, t] of Object.entries(folder?.talk ?? {})) {
    if (t.lock || !t.src || alive(t.src)) continue;
    if (t.back) folder.talk[k] = t.back; else delete folder.talk[k];
    n++;
  }
  for (const [k, x] of Object.entries(folder?.faces ?? {})) {
    if (x.lock || !x.src || alive(x.src)) continue;
    if (x.back) folder.faces[k] = x.back; else delete folder.faces[k];
    n++;
  }
  for (const [k, x] of Object.entries(folder?.start ?? {})) if (!x.lock && !x.by && x.src && !alive(x.src)) { delete folder.start[k]; n++; }   // 12-23 버린 응답의 글로 정한 ‘이미 아는 사이’도 되돌린다
  for (const x of Object.values(folder?.romance?.firsts?.met ?? {})) if (x?.qsrc && !alive(x.qsrc)) { delete x.q; delete x.qsrc; n++; }   // ‘여기서 처음 만남’ 근거도 같이
  if (folder?.rifts) {
    const out = [];
    for (const r of folder.rifts) {
      if (r.lock || !r.src || alive(r.src)) { out.push(r); continue; }
      n++;
      if (r.back) out.push(r.back);
    }
    folder.rifts = out;
  }
  if (folder?.bonds) { const before = folder.bonds.length; folder.bonds = folder.bonds.filter((b) => !b.src || alive(b.src)); n += before - folder.bonds.length; }
  if (folder?.beliefs) {
    const before = folder.beliefs.length;
    folder.beliefs = folder.beliefs.filter((b) => !b.src || alive(b.src));
    n += before - folder.beliefs.length;
    for (const b of folder.beliefs) if (!b.open && b.closedSrc && !alive(b.closedSrc)) { b.open = true; delete b.closedSrc; delete b.closedAt; n++; }
  }
  return n;
}

// ── 분석 입력 ──
export function talkForPrompt(folder, rel, limit = 6) {
  return Object.values(folder?.talk ?? {}).filter((t) => has(rel, t.from) && has(rel, t.to)).sort((a, b) => (b.at_ms ?? 0) - (a.at_ms ?? 0)).slice(0, limit)
    .map((t) => ({ from: t.from, to: t.to, call: t.call, tone: t.tone }));
}
export const beliefsForPrompt = (folder, limit = 6) => (folder?.beliefs ?? []).filter((b) => b.open).slice(-limit).map((b) => ({ id: b.id, who: b.who, thinks: b.thinks }));

const riftLive = (r, now) => !riftClosed(r) && !(r.state === "resolved" && r.grudge === "some" && now != null && r.resolvedAt != null && now - r.resolvedAt > GRUDGE_FADE);
export const riftsForPrompt = (folder, limit = 6) => (folder?.rifts ?? []).filter((r) => !riftClosed(r)).slice(-limit).map((r) => ({ id: r.id, a: r.a, b: r.b, about: r.about, state: r.state, grudge: r.grudge ?? "none" }));

// ── 주입 문장 ──
export function riftLines(folder, rel, now, limit = 3) {
  const STATE = { open: "unresolved", apologized: "apologized, not yet forgiven" };
  return (folder?.rifts ?? []).filter((r) => rel && has(rel, r.a) && has(rel, r.b) && riftLive(r, now)).slice(-limit).map((r) => {
    const g = r.grudge ?? "none", who = r.who ?? "";
    const tail = r.state === "resolved" ? ` — made up, but ${g === "deep" ? "deep" : "some"} resentment lingers${who ? ` in ${who}` : ""}` : ` — ${STATE[r.state]}${who ? `; ${who} still resents it` : ""}`;
    return `- ${r.a} & ${r.b}: ${oneLine(r.about)}${tail}`;
  });
}
export function faceLines(folder, rel, limit = 3) {
  if (!rel) return [];
  const crowd = rel.size > 2;
  return Object.values(folder?.faces ?? {}).filter((x) => has(rel, x.who) && has(rel, x.to)).slice(-limit)
    .map((x) => `- ${x.who} toward ${x.to}: alone with ${x.to} → ${oneLine(x.alone)}; with others around → ${oneLine(x.public)}${crowd ? " (others are present now)" : ""}`);
}
// 신고 #32(2.2.68): 호칭 여러 개 — 쉼표로 나누고, "화날 때: 한유나"처럼 상황을 붙일 수 있다
export function callForms(call) {
  return String(call ?? "").split(/[,，、]/).map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = x.match(/^([^:：]{1,20})[:：]\s*(.+)$/);
    return m ? { when: m[1].trim(), call: m[2].trim() } : { when: "", call: x };
  });
}
export function callPhrase(call) {
  const f = callForms(call);
  if (f.length <= 1 && !f[0]?.when) return `calls them "${oneLine(call)}"`;
  const plain = f.filter((x) => !x.when).map((x) => `"${oneLine(x.call)}"`), sit = f.filter((x) => x.when).map((x) => `"${oneLine(x.call)}" when ${oneLine(x.when)}`);
  return `calls them ${[plain.length ? `${plain.join(" or ")}${plain.length > 1 ? " (varies naturally)" : ""}` : "", ...sit].filter(Boolean).join("; ")}`;
}
export function talkLines(folder, rel, limit = 4) {
  return Object.values(folder?.talk ?? {}).filter((t) => has(rel, t.from) && has(rel, t.to)).sort((a, b) => (b.at_ms ?? 0) - (a.at_ms ?? 0)).slice(0, limit)
    .map((t) => `- ${t.from} → ${t.to}: ${callPhrase(t.call)}, ${t.tone} speech${t.prev ? ` (was "${oneLine(t.prev.call)}", ${t.prev.tone})` : ""}`);
}
// 장면에 함께 있는 쌍마다 추억 하나(시점에 따라 돌려 가며).
export function bondLines(folder, rel, now, limit = 2) {
  const byPair = new Map();
  for (const b of folder?.bonds ?? []) { if (!has(rel, b.a) || !has(rel, b.b)) continue; const k = pairKey(b.a, b.b); if (!byPair.has(k)) byPair.set(k, []); byPair.get(k).push(b); }
  const out = [];
  for (const list of byPair.values()) {
    const b = list[Math.floor(Math.max(0, now) / 10) % list.length];
    out.push(`- ${b.a} & ${b.b}: ${oneLine(b.moment)}${b.hook ? ` (cue: ${oneLine(b.hook)})` : ""}`);
    if (out.length >= limit) break;
  }
  return out;
}
export function beliefLines(folder, rel, limit = 3) {
  return (folder?.beliefs ?? []).filter((b) => b.open && has(rel, b.who)).slice(-limit)
    .map((b) => `- ${b.who} believes: ${oneLine(b.thinks)} (truth: ${oneLine(b.truth)}${b.by ? `; misled by ${b.by}` : ""}) — ${b.who} acts on this until learning otherwise`);
}

// ── 분석 규칙(짧게: 약한 보조모델 기준) ──
export function humanRules({ beliefs = false } = {}) {
  const r = [
    '`talk` (max 2): {"from","to","call":"how from addresses to","tone":"formal|casual|mixed"} only when first seen or when it changes; `talkState` = current. Otherwise omit.',
    '`bond` (max 1, important moments only): {"a","b","moment":"<=60","hook":"<=30 cue"} a shared moment these two would likely bring up later (inside joke, a first time, a kept promise). Otherwise omit.',
  ];
  r.push('`rift` (max 1): {"id"?,"a","b","about","state":"open|apologized|resolved","grudge":"none|some|deep","who":"hurt one"} on a fight, apology or making up; reuse `id` from `rifts`. Else omit.');
  r.push('`face` (max 1): {"who","to","alone","public"} only if who clearly acts differently toward to with others around. Else omit.');
  if (beliefs) r.push('`belief` (max 2): {"who","thinks":"<=60 false belief","truth":"<=60","by":"who misled, or empty"} only when the text shows someone now believes something false (lied to or misunderstood). `cleared`: ids from `beliefs` whose holder learned the truth. Otherwise omit.');
  return r.join("\n");
}

// ── 인물 위키 화면용 (v1.8.3 개편) ──
import { ATTR_CATS, sideKey } from "./memorytrust.js";
const GRADE_RANK = { A: 0, B: 1, C: 2, D: 3 };
const live = (r) => r && !r.orphan && r.valid !== false;
// 화면에서 쓰는 '지금' 위치: 마지막으로 분석한 응답(없으면 가장 늦은 기록·장면).
export function nowOf(folder) {
  let n = folder?.cursor?.at ?? null;
  for (const s of folder?.scenes ?? []) if (s.at != null) n = Math.max(n ?? -1, s.at);
  for (const p of Object.values(folder?.people ?? {})) for (const r of p.records ?? []) if (r.at != null) n = Math.max(n ?? -1, r.at);
  return n ?? 0;
}
const keysOf = (names, K = key) => new Set((names ?? []).map(K).filter(Boolean));
// 이 인물과 얽힌 상대들(장면을 함께한 횟수 → 관계 온도 순). selfNames: 이름·별칭들.
export function counterparts(folder, selfNames, now = nowOf(folder)) {
  const K = keyOf(folder), self = keysOf(selfNames, K), found = new Map();
  const add = (n) => { const k = K(n); if (k && !self.has(k) && !found.has(k)) found.set(k, displayOf(folder, k, String(n))); };
  for (const s of folder?.scenes ?? []) if (!s.orphan && (s.who ?? []).some((w) => self.has(K(w)))) (s.who ?? []).forEach(add);
  for (const p of Object.values(folder?.emo ?? {})) { if (self.has(K(p.from))) add(p.to); if (self.has(K(p.to))) add(p.from); }
  for (const t of Object.values(folder?.talk ?? {})) { if (self.has(K(t.from))) add(t.to); if (self.has(K(t.to))) add(t.from); }
  for (const b of folder?.bonds ?? []) { if (self.has(K(b.a))) add(b.b); if (self.has(K(b.b))) add(b.a); }
  for (const e of Object.values(folder?.exp ?? {})) { if (self.has(K(e.a))) add(e.b); if (self.has(K(e.b))) add(e.a); }
  for (const b of folder?.beliefs ?? []) { if (self.has(K(b.who)) && b.by) add(b.by); if (b.by && self.has(K(b.by))) add(b.who); }
  const me = [...selfNames ?? []][0];
  return [...found.values()].map((name) => ({ name, ...stageOf(folder, me, name, now) })).sort((a, b) => b.shared - a.shared || b.warmth - a.warmth);
}
// 두 사람 사이의 모든 것: 관계 진도 · 감정(양쪽, 식은 것 설명) · 호칭(양쪽) · 추억 · 기대 차이 · 오해.
export function pairView(folder, selfNames, other, now = nowOf(folder)) {
  const K = keyOf(folder), self = keysOf(selfNames, K), ko = K(other), me = [...selfNames][0];
  const feelOf = (fromSelf) => {
    const all = Object.entries(folder?.emo ?? {}).filter(([, x]) => fromSelf ? self.has(K(x.from)) && K(x.to) === ko : K(x.from) === ko && self.has(K(x.to)));
    if (!all.length) return null;
    // 신고 #42: 같은 두 사람 기록이 이름별로 여럿이면({{user}}·유저 이름) 첫 것 대신 가장 최근에 바뀐 것을 보여 준다(마음 탭과 어긋나던 문제)
    const last = (x) => Math.max(0, ...(x.log ?? []).map((l) => l?.at_ms ?? 0));
    all.sort(([, x], [, y]) => last(y) - last(x));
    const [pk, pair] = all[0], eff = effectiveTags(pair, now);
    const cooled = Object.entries(eff).filter(([t, v]) => pair.tags[t] != null && v < pair.tags[t]).map(([tag, to]) => ({ tag, from: pair.tags[tag], to }));
    return { pk, keys: all.map(([k]) => k), from: pair.from, to: pair.to, tags: eff, stored: { ...pair.tags }, cooled, lock: pair.lock ?? null };
  };
  const talkOf = (fromSelf) => {
    const e = Object.entries(folder?.talk ?? {}).find(([, t]) => fromSelf ? self.has(K(t.from)) && K(t.to) === ko : K(t.from) === ko && self.has(K(t.to)));
    return e ? { k: e[0], ...e[1] } : null;
  };
  const faceOf = (fromSelf) => {
    const e = Object.entries(folder?.faces ?? {}).find(([, x]) => fromSelf ? self.has(K(x.who)) && K(x.to) === ko : K(x.who) === ko && self.has(K(x.to)));
    return e ? { k: e[0], ...e[1] } : null;
  };
  const both = (a, b) => (self.has(K(a)) && K(b) === ko) || (self.has(K(b)) && K(a) === ko);
  const st = stageOf(folder, me, other, now);
  return {
    stage: st.stage === "just met" && !metSure(folder, me, other, K) ? { ...st, stage: "new" } : st,   // new: 기록이 적을 뿐 ‘막 만난 사이’라는 근거는 없음(화면이 ‘이제 막 만났어요’라고 쓰지 않게)
    start: startOf(folder, me, other, keyOf(folder)),   // 이야기 시작 전부터 알던 사이(본문 인용)
    feel: { ab: feelOf(true), ba: feelOf(false) },
    talk: { ab: talkOf(true), ba: talkOf(false) },
    bonds: (folder?.bonds ?? []).filter((b) => both(b.a, b.b)),
    exp: Object.values(folder?.exp ?? {}).find((e) => both(e.a, e.b)) ?? null,
    rifts: (folder?.rifts ?? []).filter((r) => both(r.a, r.b)).sort((a, b) => riftClosed(a) - riftClosed(b)),
    face: { ab: faceOf(true), ba: faceOf(false) },
    beliefs: (folder?.beliefs ?? []).filter((b) => self.has(K(b.who)) && (K(b.by) === ko || !b.by) || K(b.who) === ko).sort((a, b) => (b.open === true) - (a.open === true)),
  };
}
// 요약 탭: 바뀐 것(전 → 지금), 지금 상태, 기억에 남은 순간.
export function changesOf(person, limit = 6) {
  return (person?.records ?? []).filter((r) => live(r) && r.attr && r.prev).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, limit)
    .map((r) => ({ id: r.id, c: r.attr.c, label: ATTR_CATS[r.attr.c] ?? r.attr.c, k: r.attr.k, from: r.prev.v || r.prev.act, to: r.attr.v }));
}
export function currentAttrs(person, limit = 8) {
  const last = new Map();
  for (const r of [...(person?.records ?? [])].sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) if (live(r) && r.attr && r.attr.tm !== "past") last.set(r.side ? sideKey(r.attr) : `${r.attr.c}|${r.attr.k}`, r);
  return [...last.values()].slice(-limit).map((r) => ({ id: r.id, c: r.attr.c, label: ATTR_CATS[r.attr.c] ?? r.attr.c, k: r.attr.k, v: r.attr.v }));
}
export function momentsOf(person, now, { limit = 6, forgetAfter = 150 } = {}) {
  const earlier = earlierIds(person);
  return (person?.records ?? []).filter((r) => live(r) && !r.side).sort((a, b) => (GRADE_RANK[a.g] ?? 4) - (GRADE_RANK[b.g] ?? 4) || (b.at ?? 0) - (a.at ?? 0)).slice(0, limit)
    .map((r) => ({ r, earlier: earlier.has(r.id), vague: fading(r, now, forgetAfter) }));
}

// ── 사용자 편집(위키 화면). 사용자가 고친 것은 잠기고, 리롤로 되돌려지지 않는다(src 없음). ──
// 신고 #35: 같은 두 사람을 별칭으로 적은 기록은 하나로(화면·주입이 옛 기록을 먼저 읽지 않게)
function dropAliases(map, k, a, b, fa, fb, K) {
  const ka = K(a), kb = K(b); let old = map[k];
  for (const [x, e] of Object.entries(map)) if (x !== k && K(e?.[fa]) === ka && K(e?.[fb]) === kb) { old ??= e; delete map[x]; }
  return old;
}
export function setTalk(folder, from, to, { call, tone }, nowMs = Date.now()) {
  folder.talk ??= {};
  const k = key(from) + ">" + key(to), cur = dropAliases(folder.talk, k, from, to, "from", "to", keyOf(folder));
  const c = cut(call, 120), t = TONES.has(tone) ? tone : "mixed";   // 2.2.68: 여러 호칭·상황별 호칭을 적을 수 있게 20 → 120자
  if (!nk(c)) throw new Error("부르는 말을 적어 주세요.");
  folder.talk[k] = { from, to, call: c, tone: t, ...(cur && (cur.call !== c || cur.tone !== t) ? { prev: { call: cur.call, tone: cur.tone } } : cur?.prev ? { prev: cur.prev } : {}), lock: true, user: true, at: cur?.at ?? null, at_ms: nowMs };
  return folder.talk[k];
}
export function toggleTalkLock(folder, k) { const t = folder?.talk?.[k]; if (t) t.lock = !t.lock; return t?.lock ?? false; }
export function deleteTalk(folder, k) { if (folder?.talk) delete folder.talk[k]; }
export function editBond(folder, id, { moment, hook }) {
  const b = (folder?.bonds ?? []).find((x) => x.id === id); if (!b) return null;
  const m2 = cut(moment, 60); if (!nk(m2)) throw new Error("추억 내용을 적어 주세요.");
  b.moment = m2; const h2 = cut(hook, 30); if (nk(h2)) b.hook = h2; else delete b.hook;
  b.user = true; delete b.src; return b;
}
export function deleteBond(folder, id) { if (folder?.bonds) folder.bonds = folder.bonds.filter((b) => b.id !== id); }
export function resolveBelief(folder, id) { const b = (folder?.beliefs ?? []).find((x) => x.id === id); if (b) { b.open = false; b.closedBy = "user"; delete b.closedSrc; } return b; }
export function deleteBelief(folder, id) { if (folder?.beliefs) folder.beliefs = folder.beliefs.filter((b) => b.id !== id); }
export function resolveRift(folder, id) { const r = (folder?.rifts ?? []).find((x) => x.id === id); if (r) { Object.assign(r, { state: "resolved", grudge: "none", lock: true, user: true }); delete r.back; delete r.src; } return r; }
export function deleteRift(folder, id) { if (folder?.rifts) folder.rifts = folder.rifts.filter((r) => r.id !== id); }
export function setFace(folder, who, to, { alone, public: pub }, nowMs = Date.now()) {
  const a = cut(alone, 40), p = cut(pub, 40);
  if (!nk(a) || !nk(p)) throw new Error("두 칸을 모두 적어 주세요.");
  folder.faces ??= {};
  const k = key(who) + ">" + key(to), cur = dropAliases(folder.faces, k, who, to, "who", "to", keyOf(folder));
  folder.faces[k] = { who, to, alone: a, public: p, lock: true, user: true, at: cur?.at ?? null, at_ms: nowMs };
  return folder.faces[k];
}
export function deleteFace(folder, k) { if (folder?.faces) delete folder.faces[k]; }
