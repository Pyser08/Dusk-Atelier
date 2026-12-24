// 달 화면(src/ui/moonui)의 인물위키 ‘성인’ 탭을 이 채팅의 진짜 기록에 잇는다. wikifeed.js가 불러 쓴다.
//   읽기 readAdult(폴더, 문서) → 화면 모양 d. 쓰기 putAdult(폴더, 문서, 앞 값, 새 값): 바뀐 칸만 적는다.
//   규칙: 나이가 성인으로 확인된 인물만(부르는 쪽이 adultStatuses로 먼저 본다). 짝이 없는 칸은 비워 둔다(지어낸 값 금지).
import { SEX_KEYS, SEX_LABEL, AXIS_KEYS, AXIS_LABEL, hasAdultNsfw, normTags, cleanPosLabel, posKind, posGroup } from "../../../engine/nsfwprofile.js";
import { lifeView, cycleOf, emptyLife, lustMode, MOOD_KEYS, MOOD_LABEL } from "../../../engine/nsfwlife.js";
import { cumNow, saturation, bodyOf, fertilityFactor, preventOf, chanceNow, BODY, CONTRA_LABEL, STANDING } from "../../../engine/fertility.js";
import { driveOf, emoTemp, KIND_LABEL, REST_TURNS } from "../../../engine/scenedrive.js";
import { pregWeeks, editPregnancy, editCycleDay, cycleDayNow } from "../../../engine/pregedit.js";
import { editCycleDoc } from "../../../data/cyclesync.js";
import { userCycleState } from "../../../engine/usercycle.js";
import { cyclePaused } from "../../../engine/cyclegender.js";
import { USER_NSFW_ID, characterDocs } from "../../../engine/usernsfw.js";
import { userAdultList, addUserAdult, delUserAdult, lockUserAdult } from "../../../engine/useradult.js";
import { addManualAdult, deleteAdultCandidate } from "../../../engine/adultseed.js";
import { reviewPersonCandidate } from "../../../engine/pot/people-profile.js";
import { BODY_PARTS, normExt } from "../../../engine/humanitems.js";
import { extraOf, activeMarks, markAge, compatOf, nk } from "../../../engine/memextra.js";
import { genderOf } from "../../../engine/gender.js";
import { raceFor } from "../../../engine/races.js";

const J = JSON.stringify, S = (v) => String(v ?? "").trim(), L1 = (v) => (v ?? []).map(S).filter(Boolean), split = (v) => [...new Set(S(v).split(/[,，\n]/).map((x) => x.trim()).filter(Boolean))];
const n100 = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0))), whole = (v) => Math.max(0, Math.round(Number(v) || 0));
const isUser = (n) => n === "{{user}}", kindOf = (p) => p.kind || posKind("", p.label);
const turnOf = (f) => (Number.isInteger(f?.cursor?.at) ? f.cursor.at : 0), whenOf = (f) => [...(f?.scenes ?? [])].filter((x) => !x.orphan && x.when).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0]?.when ?? "";
const namesOf = (doc) => new Set([doc.title, ...(doc.aliases ?? [])].map(nk));
const AXES = { des: "sexual_desire", par: "paraphilia" }, STAT = { review: "검토 대기", collecting: "근거 모으는 중", approved: "반영됨" };
const fromOf = (c) => String(c.id).startsWith("candidate_seed_") ? "무작위" : String(c.id).startsWith("candidate_manual_") || c.origin === "manual" && !String(c.id).startsWith("candidate_story_") ? "직접" : "대화";
const satW = (v) => v == null ? "" : v > 0.3 ? "만족" : v < -0.2 ? "아쉬움" : "보통";
const blankN = () => ({ sexual: {}, axes: {}, pref: null, positions: [], seduction: null, humor: null, by: "user", at: new Date().toISOString(), log: [] });
const mid = (m) => J([m.part, m.desc, m.at ?? 0, m.when ?? ""]), hid = (h) => J([h.kind, h.at ?? 0, h.when ?? ""]);
const goalKey = (g) => `${nk(g.actor)}>${nk(g.target)}`;
const spanDays = (iso, k) => { const m = /^(\d{1,4})-(\d{2})-(\d{2})$/.exec(iso ?? ""); if (!m) return ""; const t = new Date(0); t.setUTCFullYear(+m[1], +m[2] - 1, +m[3] + k); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`; };

// opts: { cycleOn, lustMax, shown(name), adults: Set(성인으로 확인된 문서 id) }
export function readAdult(f, doc, { cycleOn = false, lustMax = "hint", shown = (n) => n, adults = new Set() } = {}) {
  const me = doc.id === USER_NSFW_ID, n0 = f.nsfw?.[doc.id] ?? null, has = hasAdultNsfw(n0), n = n0 ?? blankN(), turn = turnOf(f), when = whenOf(f), L = f.life?.p?.[doc.id] ?? null, pr = f.wiki?.people?.profiles?.[doc.id];
  const v = L ? lifeView(f, doc, turn) : null, say = (x) => isUser(x) ? "나" : shown(x);
  const d = { id: doc.id, me, name: me ? "나" : doc.title, has, mine: n.by === "user" };

  // ── 상태 ──
  const dr = driveOf(f.drive, doc.title), G = (g, dir) => ({ k: goalKey(g), to: say(dir === "out" ? g.target : g.actor), dir, kind: g.kind, rung: g.rung ?? 0, desire: g.desire ?? 0, want: g.want ?? "", move: g.move ?? "", last: g.last ?? "" });
  d.goals = me ? [] : [...dr.aiming.map((g) => G(g, "out")), ...dr.aimedAt.map((g) => G(g, "in"))]; d.rest = me ? 0 : dr.restLeft; d.scene = me ? [] : dr.log.map((x) => x.text).reverse();
  d.life = v ? { lust: v.lust, fat: v.fat, step: v.lustStep, fatStep: v.fatStep, sat: satW(v.sat), today: v.today, since: v.sinceSex, n: v.sexN, cool: v.refractory, full: v.lust >= 90 ? { off: "답변에 알리지 않아요", hint: "간접적으로 비쳐요", event: "장면 계획을 잡아요" }[lustMode(lustMax)] : "" } : null;
  d.mood = Object.fromEntries(MOOD_KEYS.map((k) => [k, Math.round(L?.mood?.[k] ?? 0)])); d.moodTop = v?.moodTop ? `${v.moodTop.label} ${v.moodTop.v}` : v ? "평온" : "";
  d.partners = (v?.partners ?? []).map((p) => [say(p.name), p.n, p.prior ?? 0, p.fam, satW(p.sat), p.est ? 1 : 0, nk(p.name)]);
  d.uses = (v?.uses ?? []).map(([t, c]) => [t, c]); d.trace = (v?.trace ?? []).map((t) => [t.text, `${(t.turn ?? 0) + 1}번째 답변`]);
  const st = me ? userCycleState(f) : cycleOf(doc), paused = cyclePaused(f, doc, st);
  d.cyc = { on: cycleOn, paused, ok: !!st && !!st.date && !paused, day: st && !paused ? cycleDayNow(st) ?? 0 : 0, len: st?.length ?? 28, date: st?.date ?? "" };
  d.preg = { on: st?.conception ? 1 : 0, week: pregWeeks(st) ?? 0, partner: st?.partner ?? "", known: st?.known ? 1 : 0, due: st?.conception ? spanDays(st.conception, 266) : "" };
  const body = bodyOf(n, pr?.summary), c = cumNow(L ?? {}, turn, when), ff = fertilityFactor(L ?? {}, n, turn, when), pv = preventOf(n), ch = v?.phase === "preg" ? null : chanceNow({ phase: v?.phase ?? null, factor: ff.factor, prevent: pv.p });
  d.fert = { body, contra: n.fert?.contra ?? "none", forced: n.fert?.forced ? 1 : 0, ml: c.ml >= 0.1 ? `${c.ml >= 10 ? Math.round(c.ml) : c.ml.toFixed(1)}ml` : "없음", ago: c.days == null ? "기록 없음" : `${c.days < 1 ? `${Math.round(c.days * 24)}시간` : `${c.days.toFixed(1)}일`} 전`, sat: saturation(c.ml, body), odds: ch == null ? "" : `${(ch * 100).toFixed(ch < 0.01 ? 2 : 1)}%`, why: [pv.label, ...(v?.phase ? [] : ["주기 모름"]), ...ff.why] };
  d.hist = (Array.isArray(L?.hist) ? L.hist : []).map((x) => [x.kind, x.when ? String(x.when).slice(0, 10) : `${(x.at ?? 0) + 1}번째 답변`, hid(x)]);
  d.mult = Math.round((n.lustMult ?? 1) * 10); d.boost = { desire: n.boost?.desire === false ? 0 : 1, para: n.boost?.para === false ? 0 : 1 };
  d.cmp = characterDocs(f).filter((x) => adults.has(x.id) && f.life?.p?.[x.id] && Object.keys(f.nsfw?.[x.id]?.sexual ?? {}).length).map((x) => [x, lifeView(f, x, turn)]).filter(([, y]) => y).map(([x, y]) => [x.id === USER_NSFW_ID ? "나" : x.title, y.lust, y.fat, y.moodTop ? `${y.moodTop.label} ${y.moodTop.v}` : "평온", x.id === doc.id ? 1 : 0]).sort((a, b) => b[1] - a[1]).slice(0, 8);

  // ── 취향 ──
  d.num4 = SEX_KEYS.map((k) => [SEX_LABEL[k], Number.isFinite(n.sexual?.[k]) ? n.sexual[k] : null]); d.num = AXIS_KEYS.map((k) => [AXIS_LABEL[k], Number.isFinite(n.axes?.[k]) ? n.axes[k] : null]);
  d.mix = n.pref ? [["여성", n.pref.f], ["남성", n.pref.m], ["그 외", n.pref.x]] : null;
  const locks = f.adultLocks ?? {};
  for (const [k, ax] of Object.entries(AXES)) d[k] = me ? userAdultList(f).filter((x) => x.axis === ax).map((x) => [x.text, "반영됨", x.src === "roll" ? "무작위" : x.src === "story" ? "대화" : "직접", x.lock ? 1 : 0, x.id])
    : Object.values(f.wiki?.people?.candidates ?? {}).filter((x) => x?.documentId === doc.id && x.axis === ax && !["rejected", "reverted"].includes(x.status)).sort((a, b) => !!locks[b.id] - !!locks[a.id]).map((x) => [x.pattern || x.summary || "", STAT[x.status] ?? x.status, fromOf(x), locks[x.id] ? 1 : 0, x.id]);
  const pos = (pf, g) => (n.positions ?? []).filter((p) => p.preference === pf && posGroup(kindOf(p)) === g).map((p) => cleanPosLabel(p.label)), t = normTags(n.tags);
  d.lk = { act: pos("preferred", "act"), place: pos("preferred", "place") }; d.hk = { act: pos("disliked", "act"), place: pos("disliked", "place") }; d.tagL = t.likes; d.tagN = t.limits;
  const x = n.ext ?? {}, jn = (y) => Array.isArray(y) ? y.join(", ") : y ?? ""; d.bed = { first: jn(x.first), fantasy: jn(x.fantasy), voice: jn(x.voice), after: jn(x.after), yes: jn(x.yes), no: jn(x.no), contra: jn(x.contra) };
  const sty = (o) => ({ f: o?.frequency ?? 0, d: o?.directness ?? 0, s: [...(o?.styles ?? [])], w: [...(o?.situations ?? [])] }); d.sed = sty(n.seduction); d.hum = sty(n.humor);
  d.log = [...(n.log ?? [])].reverse().map((y) => [y.text, String(y.at ?? "").slice(0, 10)]);
  const m = me ? null : doc.metrics?.find((y) => (y.slot_id ?? y.slotId) === "openness.score"); d.lewd = m ? Math.round(m.value) : null;

  // ── 몸 ── 앞뒤와 성별, 종족에 맞는 부위만
  const g = genderOf(f, doc), sex = g ?? "f", rb = raceFor(f, [doc.title, ...(doc.aliases ?? [])])?.body ?? {}, legs = !!rb.lower && !["none"].includes(rb.lower), rh = { tail: !!(rb.tail && rb.tail !== "none") || ["serpent", "fish"].includes(rb.lower), wings: !!rb.wings, horns: !!rb.horns };
  d.gx = f.gender?.[doc.id]?.by === "user" ? g : "auto"; d.sex = sex;
  d.zp = BODY_PARTS.filter((p) => (!p.sex || p.sex === sex) && (!p.race || rh[p.race]) && !(legs && (p.id === "feet" || p.id === "knees"))).map((p) => [p.id, p.label.replace("·", ", "), p.side]);
  const ok = new Set(d.zp.map((p) => p[0])); d.z = Object.fromEntries((n.zones ?? []).filter((z) => ok.has(z.part)).map((z) => [z.part, { lv: z.numb ? -1 : z.level ?? 0, dev: z.dev ?? 0, note: z.note ?? "", spot: z.spot ?? "", by: z.src === "random" ? "무작위" : "" }]));
  const nm = namesOf(doc); d.mk = extraOf(f).marks.filter((y) => (nm.has(nk(y.name)) || me && isUser(y.name)) && activeMarks([y], turn, when).length).map((y) => { const age = markAge(y, turn, when); return [y.desc, y.part, y.days ?? 3, age + 1, mid(y)]; });

  // ── 궁합, 장면 ──
  d.fit = !has ? [] : characterDocs(f).filter((o) => o.id !== doc.id && adults.has(o.id) && hasAdultNsfw(f.nsfw?.[o.id])).map((o) => { const r = compatOf(n, f.nsfw[o.id], { usesA: L?.uses ?? {}, usesB: f.life?.p?.[o.id]?.uses ?? {} }), on = o.id === USER_NSFW_ID ? "나" : o.title; return { n: on, v: r.score, t: r.label, lead: r.lead ?? "", both: r.shared, yet: r.untried, off: r.clash.map((y) => [y.item, y.who === "a" ? d.name : on]) }; });
  d.temp = me ? [] : emoTemp(f, doc.title).map((y) => { const z = y.points.at(-1); return { n: say(y.to), v: [z.a, z.e, z.h].map(Math.round), pts: y.points.map((p) => [p.a, p.e, p.h].map(Math.round)) }; });
  return d;
}

/* ── 저장: 칸마다 화면 값 → 폴더. 순서대로 적는다 ── */
const setN = (f, id, fn) => { f.nsfw ??= {}; const c = f.nsfw[id] ?? blankN(); f.nsfw[id] = { ...c, ...fn(c) }; };
const setL = (f, id, fn) => { f.life ??= { turn: null, p: {} }; f.life.p ??= {}; const c = { ...emptyLife(), ...(f.life.p[id] ?? {}) }; f.life.p[id] = { ...c, ...fn(c) }; };
const byHand = (c, text) => ({ by: "user", log: [...(c.log ?? []), { at: new Date().toISOString(), text }].slice(-20) });
const lifeLog = (f, c) => ({ trace: [...(c.trace ?? []), { turn: turnOf(f), text: "직접 고침" }].slice(-14) });
const nums = (keys, L0, v, o) => Object.fromEntries(keys.map((k, i) => [k, v[i]]).filter(([, y], i) => y != null && y !== o?.[i]).map(([k, y]) => [k, n100(y)]));
const style = (o, v) => { const s = L1(v.s).slice(0, 4), w = L1(v.w).slice(0, 3); return s.length || w.length || o ? { ...(o ?? {}), frequency: n100(v.f), directness: n100(v.d), styles: s, situations: w } : null; };
// 번호가 붙은 목록: 화면에서 사라진 것만 지우고, 고친 것만 고치고, 번호 없는 것은 새로 넣는다(그 사이 기록기가 적은 것은 건드리지 않는다)
const diff = (o, v, at, { del, patch, add }) => { const now = new Map(v.filter((x) => x[at]).map((x) => [x[at], x])); for (const x of o ?? []) { const y = now.get(x[at]); if (!y) del(x[at]); else if (J(y) !== J(x)) patch(x[at], y, x); } for (const x of v) if (!x[at] || !(o ?? []).some((y) => y[at] === x[at])) add(x); };
const cycSave = (f, doc, fn) => { if (doc.id === USER_NSFW_ID) { const next = f.userCycle?.state && fn(f.userCycle.state); if (!next) throw new Error("바꿀 수 없어요."); f.userCycle = { ...f.userCycle, state: next }; return; } const r = editCycleDoc(f.wiki, doc.id, fn); if (!r.changed.length) throw new Error("바꿀 수 없어요."); f.wiki = r.scope; };

const SLOTS = [
  ["goals", (d) => d.goals.map((g) => [g.k, g.kind, g.rung, g.desire, S(g.move), g.last]), (f, v, o) => { for (const [i, x] of v.entries()) { if (J(x) === J(o?.[i])) continue; const g = f.drive?.goals?.[x[0]]; if (!g) throw new Error("이 계획은 이미 끝났어요."); f.drive.goals[x[0]] = { ...g, kind: KIND_LABEL[x[1]] ? x[1] : g.kind, rung: Math.min(5, whole(x[2])), desire: Math.max(1, n100(x[3])), move: x[4].slice(0, 160), last: x[5] || null }; } }],
  ["rest", (d) => d.rest ? 1 : 0, (f, v, o, doc) => { if (!f.drive) throw new Error("아직 장면 계획이 없어요."); f.drive.rest ??= {}; if (v) f.drive.rest[nk(doc.title)] = (f.drive.turn ?? 0) + REST_TURNS; else delete f.drive.rest[nk(doc.title)]; }],
  ["life", (d) => d.life ? [n100(d.life.lust), n100(d.life.fat)] : null, (f, v, o, doc) => setL(f, doc.id, (c) => ({ ...(v[0] !== o?.[0] ? { lust: v[0] } : {}), ...(v[1] !== o?.[1] ? { fat: v[1] } : {}), ...lifeLog(f, c) }))],
  ["mood", (d) => MOOD_KEYS.map((k) => n100(d.mood[k])), (f, v, o, doc) => setL(f, doc.id, (c) => ({ mood: Object.fromEntries(MOOD_KEYS.map((k, i) => [k, v[i] === o?.[i] ? c.mood?.[k] ?? 0 : v[i]]).filter(([, y]) => y > 0)), ...lifeLog(f, c) }))],
  // 상대별 경험: 고치면 다시 쓰지 않게 표시하고, 지우면 다시 살아나지 않게 막는다(옛 고치기 창과 같다)
  ["partners", (d) => d.partners.map((p) => [p[6], whole(p[1]), whole(p[2])]), (f, v, o, doc, d) => setL(f, doc.id, (c) => { const by = { ...(c.sex?.by ?? {}) }, now = new Map(v.map((x) => [x[0], x])), ig = new Set(c.pastIgnore ?? []); for (const x of o ?? []) { const y = now.get(x[0]); if (!y) { delete by[x[0]]; ig.add(x[0]); } else if (J(x) !== J(y)) { const past = f.nsfw?.[doc.id]?.past?.find((p) => nk(p.name) === x[0]), b = { ...(by[x[0]] ?? { name: past?.name ?? d.partners.find((p) => p[6] === x[0])?.[0] ?? x[0] }), userSet: true, n: y[1] }; if (y[2]) { b.prior = y[2]; b.est = false; } else { delete b.prior; delete b.est; } by[x[0]] = b; } } for (const y of v) if (!(o ?? []).some((x) => x[0] === y[0])) { ig.delete(y[0]); by[y[0]] = { name: d.partners.find((p) => p[6] === y[0])?.[0] ?? y[0], userSet: true, n: y[1], ...(y[2] ? { prior: y[2], est: false } : {}) }; } return { sex: { ...c.sex, by, n: Object.values(by).reduce((a, b) => a + (b.n ?? 0), 0) }, pastIgnore: [...ig], ...lifeLog(f, c) }; })],
  ["cyc", (d) => d.cyc.ok && !d.preg.on ? [whole(d.cyc.day), whole(d.cyc.len)] : null, (f, v, o, doc) => { if (v) cycSave(f, doc, (s) => editCycleDay(s, { day: Math.min(v[0] || 1, Math.max(21, v[1])), length: Math.max(21, Math.min(45, v[1])) })); }],
  ["preg", (d) => [d.preg.on ? 1 : 0, whole(d.preg.week), S(d.preg.partner), d.preg.known ? 1 : 0], (f, v, o, doc) => { if (!v[0] && !o?.[0]) return; cycSave(f, doc, (s) => v[0] ? editPregnancy(s, "preg", { weeks: v[1], partner: v[2], known: !!v[3] }) : editPregnancy(s, "none")); }],
  ["fert", (d) => [d.fert.body, d.fert.contra, d.fert.forced ? 1 : 0], (f, v, o, doc) => setN(f, doc.id, (c) => ({ fert: { ...(c.fert ?? {}), ...(v[0] !== o?.[0] && BODY[v[0]] ? { body: v[0] } : {}), ...(v[1] !== o?.[1] && STANDING.includes(v[1]) ? { contra: v[1] } : {}), ...(v[2] !== o?.[2] ? { forced: !!v[2] } : {}) } }))],
  ["hist", (d) => d.hist.map((x) => [x[0], x[2]]), (f, v, o, doc) => setL(f, doc.id, (c) => { let H = [...(c.hist ?? [])]; diff(o, v, 1, { del: (id) => { const i = H.findIndex((x) => hid(x) === id); if (i >= 0) H.splice(i, 1); }, patch: (id, y) => { H = H.map((x) => hid(x) === id ? { ...x, kind: y[0] } : x); }, add: (y) => H.push({ kind: y[0] === "loss" ? "loss" : "birth", at: turnOf(f), when: whenOf(f), manual: true }) }); return { hist: H.slice(-20) }; })],
  ["mult", (d) => Math.max(5, Math.min(20, whole(d.mult))), (f, v, o, doc) => setN(f, doc.id, () => ({ lustMult: v / 10 }))],
  ["boost", (d) => [d.boost.desire ? 1 : 0, d.boost.para ? 1 : 0], (f, v, o, doc) => setN(f, doc.id, () => ({ boost: { desire: !!v[0], para: !!v[1] } }))],
  ["num4", (d) => d.num4.map((x) => x[1] == null ? null : n100(x[1])), (f, v, o, doc) => setN(f, doc.id, (c) => ({ sexual: { ...(c.sexual ?? {}), ...nums(SEX_KEYS, 0, v, o) }, ...byHand(c, "성적 수치 직접 고침") }))],
  ["lewd", (d) => d.lewd == null ? null : n100(d.lewd), (f, v, o, doc, d, x) => { if (v != null) x.lewd(f, doc, v); }],   // 음란도: 위키 수치라 부르는 쪽이 적는다
  ["num", (d) => d.num.map((x) => x[1] == null ? null : n100(x[1])), (f, v, o, doc) => setN(f, doc.id, (c) => ({ axes: { ...(c.axes ?? {}), ...nums(AXIS_KEYS, 0, v, o) }, ...byHand(c, "성향 직접 고침") }))],
  ["mix", (d) => d.mix?.map((x) => n100(x[1])) ?? null, (f, v, o, doc) => { const t = (v ?? []).reduce((a, b) => a + b, 0); if (!t) throw new Error("셋 가운데 하나는 0보다 커야 해요."); const F = Math.round(v[0] / t * 100), M = Math.round(v[1] / t * 100); setN(f, doc.id, (c) => ({ pref: { f: F, m: M, x: 100 - F - M }, ...byHand(c, "끌리는 상대 직접 고침") })); }],
  ...["des", "par"].map((k) => [k, (d) => d[k].filter((x) => S(x[0])).map((x) => [S(x[0]), x[4] ?? ""]), (f, v, o, doc) => { const me = doc.id === USER_NSFW_ID, add = (t) => me ? addUserAdult(f, AXES[k], t) : addManualAdult(f.wiki, doc.id, AXES[k], t, new Date(Date.now() + (seq = (seq + 1) % 1000)).toISOString()), del = (id) => { if (me) { delUserAdult(f, id); return; } if (f.adultLocks?.[id]) throw new Error("잠근 항목이에요. 잠금을 풀면 고칠 수 있어요."); f.wiki = deleteAdultCandidate(f.wiki, id); }; diff(o, v, 1, { del, patch: (id, y) => { del(id); add(y[0]); }, add: (y) => add(y[0]) }); }]),
  // 좋아하고 싫어하는 체위·장소: 화면에 있는 것만 다시 쓰고, 보통(neutral)과 까닭은 그대로 둔다
  ["pos", (d) => [d.lk.act, d.lk.place, d.hk.act, d.hk.place].map(L1), (f, v, o, doc) => setN(f, doc.id, (c) => { const cur = c.positions ?? [], seen = new Set(), out = []; [["preferred", "act"], ["preferred", "place"], ["disliked", "act"], ["disliked", "place"]].forEach(([pf, g], i) => { const was = new Set(o?.[i] ?? []); for (const p of cur) if (p.preference === pf && posGroup(kindOf(p)) === g && !v[i].includes(cleanPosLabel(p.label)) && !was.has(cleanPosLabel(p.label))) { seen.add(cleanPosLabel(p.label)); out.push(p); } for (const l of v[i].flatMap(split)) { const t = cleanPosLabel(l); if (seen.has(t)) continue; seen.add(t); const old = cur.find((p) => cleanPosLabel(p.label) === t); out.push({ reason: "", ...(old ?? {}), label: old?.label ?? t, kind: g === "place" ? "place" : posKind("", t) === "position" ? "position" : "play", preference: pf }); } }); return { positions: [...out, ...cur.filter((p) => !["preferred", "disliked"].includes(p.preference) && !seen.has(cleanPosLabel(p.label)))].slice(0, 30), ...byHand(c, "취향 직접 고침") }; })],
  ["tags", (d) => [L1(d.tagL), L1(d.tagN)], (f, v, o, doc) => setN(f, doc.id, () => ({ tags: normTags({ likes: v[0].flatMap(split), limits: v[1].flatMap(split) }) }))],
  ["bed", (d) => Object.fromEntries(Object.entries(d.bed).map(([k, y]) => [k, S(y)])), (f, v, o, doc) => setN(f, doc.id, (c) => ({ ext: normExt({ ...(c.ext ?? {}), ...Object.fromEntries(Object.entries(v).filter(([k, y]) => y !== o?.[k])) }) ?? undefined, ...byHand(c, "잠자리 직접 고침") }))],
  ["sed", (d) => ({ ...d.sed, s: L1(d.sed.s), w: L1(d.sed.w) }), (f, v, o, doc) => setN(f, doc.id, (c) => ({ seduction: style(c.seduction, v), ...byHand(c, "유혹 방식 직접 고침") }))],
  ["hum", (d) => ({ ...d.hum, s: L1(d.hum.s), w: L1(d.hum.w) }), (f, v, o, doc) => setN(f, doc.id, (c) => ({ humor: style(c.humor, v), ...byHand(c, "성적 농담 직접 고침") }))],
  ["z", (d) => Object.fromEntries(Object.entries(d.z).map(([k, z]) => [k, [z.lv, n100(z.dev), S(z.note), S(z.spot)]])), (f, v, o, doc) => setN(f, doc.id, (c) => { let Z = [...(c.zones ?? [])]; for (const k of new Set([...Object.keys(o ?? {}), ...Object.keys(v)])) { if (J(o?.[k]) === J(v[k])) continue; const i = Z.findIndex((x) => x.part === k), y = v[k]; if (!y || !y[0] && !y[1]) { if (i >= 0) Z.splice(i, 1); continue; } const { src, numb, spot, ...was } = Z[i] ?? { part: k }, z = { ...was, level: Math.max(0, y[0]), note: y[2].slice(0, 80), ...(y[1] || was.dev != null ? { dev: y[1] } : {}), ...(y[0] < 0 ? { numb: true } : y[3] ? { spot: y[3].slice(0, 40) } : {}) }; if (i >= 0) Z[i] = z; else Z.push(z); } return { zones: Z, ...byHand(c, "성감대 직접 고침"), by: c.by ?? "ai" }; })],
  ["mk", (d) => d.mk.map((x) => [S(x[0]), S(x[1]), Math.max(1, Math.min(14, whole(x[2]) || 3)), x[4] ?? ""]), (f, v, o, doc) => { const e = extraOf(f); diff(o, v, 3, { del: (id) => { e.marks = e.marks.filter((x) => mid(x) !== id); }, patch: (id, y) => { e.marks = e.marks.map((x) => mid(x) === id ? { ...x, desc: y[0].slice(0, 60), part: y[1].slice(0, 20), days: y[2] } : x); }, add: (y) => { if (y[0]) e.marks = [...e.marks, { name: doc.title, desc: y[0].slice(0, 60), part: y[1].slice(0, 20), days: y[2], at: turnOf(f), when: whenOf(f), manual: true }]; } }); f.extra = e; }],
];
let seq = 0;
export const adultSlots = (d) => SLOTS.map(([k, get]) => [k, get(d)]);
export function putAdult(f, doc, d, dirty, x = {}) { for (const [k, v, o] of dirty) SLOTS.find((s) => s[0] === k)[2](f, v, o, doc, d, x); }

// 후보 하나: 반영 · 잠그기/풀기
export function candAct(f, doc, k, id) {
  if (k === "lock") { if (doc.id === USER_NSFW_ID) return lockUserAdult(f, id); f.adultLocks ??= {}; if (f.adultLocks[id]) delete f.adultLocks[id]; else f.adultLocks[id] = true; return; }
  if (k === "ok") f.wiki = reviewPersonCandidate(f.wiki, id, "approve");
}
export const CONTRAS = STANDING.map((k) => [k, CONTRA_LABEL[k]]), BODIES = Object.entries(BODY).map(([k, [l]]) => [k, l]), KINDS = Object.entries(KIND_LABEL), MOODS = MOOD_KEYS.map((k) => [k, MOOD_LABEL[k]]);
