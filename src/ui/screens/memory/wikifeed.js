// 달 화면(src/ui/moonui)의 인물위키를 이 채팅의 진짜 기록에 잇는다. 장기기억 애드온이 svc "memoryui".wikiFeed 로 내준다.
// 읽기: 폴더 → 화면이 쓰는 모양(W). 쓰기: 화면이 W를 고치면 칸(slot)별로 앞 값과 견줘 바뀐 칸만 저장한다.
// 규칙: 짝이 없는 칸은 비워 둔다(지어낸 값 금지). 화면이 불러온 뒤에 기록기가 새로 적은 항목은 지우지 않는다.
import { loadUserName, userLabel } from "./username.js";
import { memStore } from "./memstore.js";
import { bfKey, bfRun, bfState, bfWatch } from "./bfprogress.js";
import { isMe, visibleRecords, mem } from "./common.js";
import { findDoc, docFinder } from "../../../engine/personview.js";
import { indexMessages } from "../../../engine/memoryreconcile.js";
import { extraOf, nk, activeStatus, markAge, OUTFIT_PARTS } from "../../../engine/memextra.js";
import { plusOf, contradictionsOf, setConflict, livePlan } from "../../../engine/storyplus.js";
import { calOf } from "../../../engine/storycal.js";
import { rippleStage } from "../../../engine/ripple.js";
import { ZONES } from "../../../engine/weather.js";
import { RACES, RACE_BY_ID, raceIdOf, raceView } from "../../../engine/races.js";
import { genderOf, normG, setGender } from "../../../engine/gender.js";
import { normHuman } from "../../../engine/humanitems.js";
import { colorOf, setColor } from "../../../engine/pcolor.js";
import { layoutOf, createFolder, moveToFolder } from "../../../engine/peoplegroup.js";
import { PROFILE_AXES, createBlankPerson, editDocMeta, removePerson, ensureProfile, editProfile } from "../../../engine/wikiedit.js";
import { updatePersonProfile, setPersonTypeLine } from "../../../engine/pot/people-profile.js";
import { createEmptyWikiScope, updateWikiDocument } from "../../../engine/pot/wiki-schema.js";
import { isPaused, setPaused, editMetricValue, editSectionText, setPin, isPinned, sectionPinKey } from "../../../engine/personedit.js";
import { AXIS_META, personaLine } from "../../../engine/axismeta.js";
import { openItems, timelineOf } from "../../../engine/memoryplus.js";
import { shownWhen } from "../../../engine/storydate.js";
import { nowText, setWhen, folderWhen, storyDays } from "../../../engine/scenenow.js";
import { sceneOf, keptWeather } from "../../../engine/scenepanel.js";
import { valueOf as gaugeOf, manualSet } from "../../../engine/gauge.js";
import { deleteRecord } from "../../../engine/memorydelete.js";
import { readChat } from "../../../data/apiread.js";
import { setAct, addRecord } from "../../../engine/memoryedit.js";
import { addIgnore, ignoreKeyOf } from "../../../engine/memedit.js";
import { grainPicks } from "../../../engine/grain.js";
import { stageOf as arcStage, REACT_LABEL } from "../../../engine/arc.js";
import { setTag } from "../../../engine/memoryemo.js";
import { TIE_BY_ID, tieKind, tieKey, tiesBetween, setTies } from "../../../engine/ties.js";
import { isLover, setLover } from "../../../engine/lover.js";
import { isSecret, setSecret, timeline, eventText } from "../../../engine/romance.js";
import { romPair, romPerson, interruptChance } from "../../../engine/romancerec.js";
import { pairState, towardMods } from "../../../engine/romancestyle.js";
import { readAdult, adultSlots, putAdult, candAct } from "./adultfeed.js";
import { characterDocs, USER_NSFW_ID, setUserNsfwNames } from "../../../engine/usernsfw.js";
import { keyOf, nowOf, setUserNames, counterparts, pairView, intimacyOf, setIntimacy, setTalk, deleteTalk, setFace, deleteFace, changesOf } from "../../../engine/memoryhuman.js";

const USER = "{{user}}", J = JSON.stringify, rid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const holdOf = (idx) => (idx?.settings?.confirm ?? "next") === "next" && idx?.settings?.autoRecord !== false;   // mhome.js와 같은 기준
// 저장이 깨져 목록에 빈 항목(null)이 섞인 기록: 그 항목만 화면 사본에서 뺀다(하나 때문에 화면 전체가 옛 화면으로 넘어갔다)
export function dropEmpty(o, d = 0) { if (!o || typeof o !== "object" || d > 9) return o; if (Array.isArray(o)) { if (d < 9 && o.some((x) => x == null) && o.some((x) => x && typeof x === "object")) o.splice(0, o.length, ...o.filter((x) => x != null)); for (const x of o) dropEmpty(x, d + 1); return o; } for (const x of Object.values(o)) dropEmpty(x, d + 1); return o; }
const safe = (fn, d) => { try { return fn() ?? d; } catch { return d; } };
const cut = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const uniq = (a) => [...new Set(a.filter(Boolean))];
const listOf = (v) => uniq(String(v ?? "").split(/[,，\n]/).map((x) => x.trim()));
const mdKo = (md) => { const m = /^(\d{1,2})\D+(\d{1,2})/.exec(String(md ?? "")); return m ? `${+m[1]}월 ${+m[2]}일` : ""; };
const mdOf = (t) => { const m = /(\d{1,2})\s*[월/.\-]\s*(\d{1,2})/.exec(String(t ?? "")); return m ? `${+m[1]}/${+m[2]}` : ""; };
const tlSig = (e) => `${e.kind}|${e.at ?? ""}|${e.when ?? ""}|${[e.a, e.b].map((x) => String(x ?? "")).sort().join("+")}`;   // 옛 화면(personv2.js)과 같은 서명
const EMO = { aff: "affection", att: "attraction", trust: "trust", resp: "respect", dep: "dependence", host: "hostility", fear: "fear", poss: "possess", excl: "exclusive" };
const TONE = { formal: "존댓말", casual: "반말", mixed: "섞어 써요" }, toneOf = (t) => /존/.test(t) ? "formal" : /반말/.test(t) ? "casual" : "mixed";
const DIFF = ["easy", "normal", "hard", "extreme"], PARTS = ["morning", "afternoon", "evening", "night"], G4 = { EX: "S", S: "S", A: "A", B: "B", C: "C", D: "C" };
const METER = { "affinity.score": "호감도", "affinity.taste_band": "첫인상", "openness.score": "음란도", "suspicion.score": "의심도" }, ADULT_SLOT = new Set(["openness.score"]);
const CTX = { auto: "auto", always: "all", never: "none" }, CTXR = { auto: "auto", all: "always", none: "never" };

/* 화면의 한 항목이 어느 기록에서 왔는지 */
const SRC = new WeakMap(), from = (item, src) => { SRC.set(item, src); return item; };
const idOf = (r) => r?.id ? "#" + r.id : J(r);

/* 색이 없는 사람은 이름마다 늘 같은 색 */
const hueHex = (s) => { let x = 0; for (const c of String(s)) x = (x * 31 + c.codePointAt(0)) % 360; const f = (n) => { const k = (n + x / 30) % 12, a = .42; return Math.round(255 * (.62 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return "#" + f(0) + f(8) + f(4); };

export function createWikiFeed(ctx, { changed, toast, progress = () => {} }) {
  let hintOf = { id: null, t: "" }, cur0 = null, cur = null, f = null, idx = null, E = new Map(), now = 0, chain = Promise.resolve(), busy = 0, base = new Map(), known = new Map(), gaugeDefs = [], seq = 0;
  const sayAt = (at) => at == null ? "" : `${at + 1}번째 답변`;
  const shown = (n) => isMe(n) ? userLabel() : String(n ?? "");
  const turn = (g) => Number.isInteger(g?.cursor?.at) ? g.cursor.at : 0, whenOf = (g) => folderWhen(g);

  /* ── 사람 목록: 기록이나 문서가 있는 모두 ── */
  const idFor = (key, me) => { if (me) return "me"; let h = 5381; for (const c of key) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return "u" + h.toString(36); };
  function entries(g) {
    const out = [], used = new Set(), docs = Object.values(g.wiki?.documents ?? {}).filter((d) => d?.type === "Character");
    const add = (key, p, doc) => {
      const me = isMe(p?.name) || isMe(doc?.title) || (doc?.aliases ?? []).some(isMe), names = uniq([...(me ? [USER] : []), p?.name, ...(p?.aliases ?? []), doc?.title, ...(doc?.aliases ?? [])]);
      if (!names.length) return; if (doc) used.add(doc.id);
      const title = me ? USER : doc?.title ?? p.name; let id = idFor(nk(key ?? doc?.id ?? ""), me); while (!me && out.some((x) => x.id === id)) id += "x";
      if (me && out.some((x) => x.me)) { const o = out.find((x) => x.me); o.names = uniq([...o.names, ...names]); o.doc ??= doc; return; }
      out.push({ id, me, key, p, doc, names, title, name: me ? userLabel() : title, set: new Set(names.map(nk)) });
    };
    const docOf = docFinder(g.wiki);
    for (const [k, p] of Object.entries(g.people ?? {})) { if (p.orphan || !p.name) continue; const d = docOf(p); if (d && used.has(d.id)) { const o = out.find((x) => x.doc?.id === d.id); if (o) { for (const n of [p.name, ...(p.aliases ?? [])]) o.set.add(nk(n)); o.also = [...(o.also ?? []), p]; } continue; } if (!visibleRecords(p).length && !p.digest && !d && !isMe(p.name)) continue; add(k, p, d); }
    for (const d of docs) if (!used.has(d.id)) add(null, null, d);
    if (!out.some((x) => x.me)) add(null, { name: USER, records: [] }, null);
    return out;
  }
  // 신고 #377: 사람마다 모든 약속·속마음·기록 줄을 훑어 인물 수 × 줄 수만큼 일했다 → 이름마다 '누구의 이름인가'를 한 번만 찾고(own), 줄은 사람별로 한 번에 나눠 담는다(group). 순서와 답은 has로 하나씩 본 것과 같다
  const ownersOf = (list) => {
    const by = new Map(), memo = new Map(), m = list.filter((e) => e.me);
    for (const e of list) for (const k of e.set) { const l = by.get(k); if (l) l.push(e); else by.set(k, [e]); }
    return (n) => { let r = memo.get(n); if (!r) { r = by.get(nk(n)) ?? []; if (m.length && isMe(n)) r = [...new Set([...r, ...m])]; memo.set(n, r); } return r; };
  };
  let own = () => [];
  const group = (rows, names) => { const M = new Map(); for (const y of rows) { const L = names(y), to = L.length === 1 ? own(L[0]) : new Set(L.flatMap(own)); for (const e of to) { const l = M.get(e); if (l) l.push(y); else M.set(e, [y]); } } return (e) => M.get(e) ?? []; };
  const who = (n) => isMe(n) ? "me" : own(n)[0]?.id ?? "";
  const fname = (id) => E.get(id)?.title ?? "";
  const has = (e, n) => e.set.has(nk(n)) || (e.me && isMe(n));
  const byName = (e, box) => { for (const n of e.names) { const x = box?.[nk(n)]; if (x) return x; } return Object.values(box ?? {}).find((x) => x && has(e, x.name)) ?? null; };
  const keyIn = (e, box) => { for (const n of e.names) if (box?.[nk(n)]) return nk(n); return Object.keys(box ?? {}).find((k) => has(e, box[k]?.name)) ?? nk(e.title); };

  const gName = (g, d, e) => Object.values(g.gauge?.vals?.[d.id] ?? {}).find((y) => has(e, y?.name))?.name ?? (e.me ? USER : e.title);

  /* ── 한 사람 ── */
  const secs = (e, group) => (e.doc?.sections ?? []).filter((s) => { const id = String(s?.provenance?.slotId ?? ""); return s?.body?.trim() && group.test(id); });
  const KNOW = /knowledge/, ACT = /behavio/, DOUBT = /suspicion/, OVER = /profile$|overview/, STATE = /current_state/, TALKS = /speech/;
  function person(g, e, seen) {
    const x = seen.x, byName = seen.find, P = seen.plus, { p, doc, me } = e, pr = doc ? g.wiki?.people?.profiles?.[doc.id] : null, recs = p ? visibleRecords(p) : [], t = turn(g), when = seen.when;
    const c = colorOf(g, e.names)?.c, dg = cut(p?.digest?.text ?? (typeof p?.digest === "string" ? p.digest : ""), 400), sum = pr?.summary ?? "", first = (sum || dg).split(/(?<=[.!?。])\s|\n/)[0];
    const lay = doc && seen.lay.folders?.find((y) => y.id === seen.lay.members?.[doc.id]);
    const rv = doc ? safe(() => raceView(g, doc, {}), null) : null, race = rv?.known ? rv.custom || rv.label : "";
    const fac = seen.fac(e).map((w) => w.name);
    const bd = byName(e, seen.cal.bday), o = { id: e.id, n: e.name, al: uniq((doc?.aliases ?? p?.aliases ?? []).filter((n) => !isMe(n) && nk(n) !== nk(e.title))), col: c ?? hueHex(e.title), colSet: !!c, me, one: cut(first, 90), mem: recs.length, raceBy: byName(e, x.race)?.manual ? "me" : "ai", last: recs.reduce((m, r) => Math.max(m, r.at ?? -1), -1),
      star: !!p?.pinned, pin: false, rest: !!p && isPaused(idx?.bots?.[cur.chaId]?.ignore, p), put: CTX[p?.ctx ?? (p?.pinned ? "always" : "auto")] ?? "auto", place: lay?.name ?? "", hasDoc: !!doc,
      basic: { name: e.name, alt: "", sex: { f: "여성", m: "남성" }[genderOf(g, doc)] ?? "", belong: fac.join(", "), race, birth: mdKo(bd?.md), call: "", rel: "" }, quote: "", core2: sum, over: secs(e, OVER).map((s) => s.body.trim()).join("\n\n"), stat: secs(e, STATE).map((s) => s.body.trim()).join("\n"), digest: dg,
      core: [...(pr?.coreTraits ?? [])], trait: [...(pr?.longTermPatterns ?? [])], vals: [...(pr?.values ?? [])], way: { emo: pr?.emotionExpression ?? "", def: pr?.defenseResponse ?? "", near: pr?.intimacyStyle ?? "" },
      ax: pr ? AXIS_META.map((a) => pr.axes?.[a.key] ?? 50) : null, axEmpty: pr ? AXIS_META.map((a) => (pr.axesEmpty ?? []).includes(a.key) ? 1 : 0) : null, type: "", axs: "" };
    if (pr) { const L = pr.typeLine ?? ((pr.axesEmpty ?? []).length < 10 ? safe(() => personaLine(pr.axes, pr.axesEmpty), null) : null); if (L) { o.type = L.name; o.axs = L.parts.map((y) => y[0]).join("").replace(/\s+/g, " ").trim(); } }
    o.num = (doc?.metrics ?? []).filter((m) => !ADULT_SLOT.has(m.slotId)).map((m) => from([METER[m.slotId] ?? m.slotId, m.value, m.lastDelta ?? 0], { id: m.id, slot: m.slotId }));
    const sd = seen.days; o.st = activeStatus(seen.status(e), t, when, sd).map((s) => from([s.effect, "", Number(s.lv) || 1, markAge(s, t, when, sd) + 1, s.days ? `${Math.max(1, s.days - markAge(s, t, when, sd))}일 더` : "", ""], s));
    const of = byName(e, x.outfit); o.out = {}; for (const [k] of OUTFIT_PARTS) if (k !== "acc" && of?.parts?.[k]) o.out[k] = [of.parts[k].s ?? "", of.parts[k].d ?? ""];
    if (of?.acc?.length) o.out.acc = [of.acc.map((y) => y.s).join(", "), of.acc.map((y) => y.d || y.s).join(", ")];
    o.wear = Object.entries(o.out).filter(([k]) => !["bra", "panties"].includes(k)).map(([, v]) => v[0]).filter(Boolean).join(", ");
    const same = (y) => J(Object.entries(y.parts ?? {}).map(([k, v]) => [k, v.s]).sort()) === J(Object.entries(of?.parts ?? {}).map(([k, v]) => [k, v.s]).sort());
    o.fits = (g.outfitPresets?.[doc?.id] ?? []).map((y) => from([y.name, of && same(y) ? 1 : 0], y));
    const hu = g.nsfw?.[doc?.id]?.human ?? {}, jn = (v) => Array.isArray(v) ? v.join(", ") : v ?? "";
    o.human = { speech: jn(hu.speech), habit: jn(hu.habit), touchy: jn(hu.trigger), dream: jn(hu.dream), secret: jn(hu.secret), love: jn(hu.love), anger: jn(hu.anger), sad: jn(hu.sad) };
    const md = byName(e, P.mood), inn = seen.inner(e), pm = seen.prom(e), br = byName(e, P.brood), ts = seen.taste(e), vl = byName(e, P.values);
    const last = inn.at(-1), logs = seen.emo(e).flatMap((y) => y.log ?? []).filter((l) => l?.t?.affection != null || l?.t?.attraction != null).sort((a, b) => (a.at_ms ?? 0) - (b.at_ms ?? 0)).slice(-7);
    o.mind = !me && (md || inn.length || pm.length || br || ts.length || vl?.lines?.length || logs.length) ? {
      mood: md?.mood ?? "", why: md?.cause ?? "", tired: (md?.tired ?? 0) * 10, say: last?.said ?? "", in: last?.meant ?? "",
      prom: pm.slice().reverse().map((y) => from([y.what, who(has(e, y.from) ? y.to : y.from), { kept: 1, broken: 2 }[y.state] ?? 0], y)), chew: br ? [from([br.about, br.read ?? ""], br)] : [],
      flow: logs.map((l) => [cut(l.why, 14) || sayAt(l.at), l.t.affection ?? l.t.attraction]), said: inn.slice(0, -1).reverse().map((y) => from([y.said, y.meant, sayAt(y.at)], y)),
      taste: ts.slice().reverse().map((y) => from([y.thing, y.like ? 1 : 0, y.why ?? ""], y)), edge: [...(vl?.lines ?? [])] } : null;
    const rt = byName(e, g.routine); o.day = PARTS.map((q) => rt?.list?.find((r) => r.part === q)?.what ?? "");
    const gl = byName(e, x.goals); o.goal = (gl?.list ?? []).map((y) => from([y.goal, y.prog ?? 0, { done: "done", dropped: "drop" }[y.status] ?? "on"], y)); o.goalLock = !!gl?.lock;
    const pl = byName(e, P.plans); o.next = livePlan(pl, t) ? [pl.step, Math.max(0, DIFF.indexOf(pl.diff)), ...(pl.target === "user" ? ["me"] : [])] : null;
    o.dice = seen.dice(e).slice().reverse().map((d) => d.vs ? [`${shown(d.a)} 대 ${shown(d.b)}: ${d.over}`, !d.win ? 1 : has(e, d.win) ? 2 : 0, sayAt(d.turn), [who(has(e, d.a) ? d.b : d.a)], d.ra, d.rb] : [d.step, { success: 2, partial: 1 }[d.ok] ?? 0, sayAt(d.turn), null, d.roll]);
    const ar = byName(e, g.arc?.p); o.setb = (ar?.set ?? []).slice().reverse().map((y) => from([y.what, y.react], y)); o.turn = (ar?.turn ?? []).slice().reverse().map((y) => from([y.from ?? "", y.to ?? "", { crack: 0, shift: 1, settled: 2 }[arcStage(y)] ?? 0, y.what ?? ""], y));
    const gr = g.grain?.seed && !g.grain.off && !me ? safe(() => grainPicks(g.grain.seed, e.title), null) : null; o.grain = gr ? [gr.lean[0], gr.worry[0]] : null;
    o.clash = seen.clash(e).filter((y) => P.conflicts?.[y.id]?.state !== "done").slice(0, 8).map((y) => from([y.a, y.b, ["character", "fix", "keep"].indexOf(P.conflicts?.[y.id]?.mode ?? "")], y));
    o.diary = (seen.diary.get(e) ?? []).slice().reverse().map((d) => from([sayAt(d.at), d.text], d));
    o.diff = p ? changesOf(p, 8).map((y) => [y.from, y.to]) : [];
    const order = { S: 0, A: 1, B: 2, C: 3 };
    o.rec = recs.slice().sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || (b.at_ms ?? 0) - (a.at_ms ?? 0)).map((r) => from([r.act, sayAt(r.at), G4[r.g] ?? "B", { who: uniq((r.know ?? []).map(who)), n: r.m ?? 1, old: r.prev?.act ? [r.prev.act] : [], pin: !!r.pin }], r));
    o.moment = recs.filter((r) => r.valid !== false && !r.side).slice().sort((a, b) => order[G4[a.g] ?? "B"] - order[G4[b.g] ?? "B"] || (b.at ?? 0) - (a.at ?? 0)).slice(0, 4).map((r) => r.act);
    const sl = (re) => secs(e, re).flatMap((s) => { const L = s.body.split("\n").map((y) => y.replace(/^[-•*]\s*/, "").trim()).filter(Boolean); return L; });
    o.know = sl(KNOW); o.act = sl(ACT); o.etc = []; o.doubt = sl(DOUBT).map((y) => [y, doc?.metrics?.find((m) => m.slotId === "suspicion.score")?.value ?? 0]); o.tag = [...(doc?.tags ?? [])];
    o.own = gaugeDefs.filter((d) => d.on !== false && (d.targets === "all" || (d.targets ?? []).some((n) => has(e, n)))).map((d) => from([d.name, gaugeOf(g, d, gName(g, d, e)), d.desc ?? "", 1, d.max ?? 100, d.min ?? 0], d));
    o.persona = ""; o.toward = {}; o.rel = {}; o.role = "";
    return o;
  }

  /* ── 두 사람 사이 ── */
  const pairNames = (a, b) => { const [m, x] = a.me ? [a, b] : [b, a]; return m.names.map((n) => [n, x.title]); };
  const K = (g) => keyOf(g);
  const tiesOf = (g, a, b) => { const T = extraOf(g).ties, k = K(g); if (T?.[tieKey(a.title, b.title)]?.lock) return tiesBetween(T, a.title, b.title, k); for (const n of a.names) for (const m of b.names) { const t = tiesBetween(T, n, m, k); if (t.length) return t; } return []; };
  const tieText = (g, a, b) => tiesOf(g, a, b).map((t) => t.label).join(", ");
  const stageKo = { oneSided: "마음이 더 큰 쪽이에요", pulled: "상대가 마음이 더 커요", crossed: "마음이 엇갈려요", mutual: "서로 끌리는 중", loversNew: "막 시작한 연인", loversSettle: "편해진 연인", loversSteady: "단단한 연인", loversRough: "흔들리는 연인" };
  function relation(g, a, b) {
    const v = safe(() => pairView(g, a.names, b.title, now), null); if (!v) return null;
    const pr = g.wiki?.people?.profiles?.[a.doc?.id], tags = (s) => Object.fromEntries(Object.entries(EMO).filter(([, t]) => s?.stored?.[t] != null).map(([k, t]) => [k, s.tags[t] ?? 0]));
    const it = safe(() => intimacyOf(g, a.title, b.title, now), { v: 0 }), kind = tieText(g, a, b), ps = safe(() => pairState(g, a.title, b.title, { now, axes: pr?.axes }), null), ab = tags(v.feel.ab), ba = tags(v.feel.ba), love = (ab.att ?? 0) >= 3 || (ba.att ?? 0) >= 3 || safe(() => isLover(g, a.title, b.title), false);
    const R = romPair(g, a.title, b.title), R2 = romPair(g, b.title, a.title), S = romPerson(g, a.title) ?? romPerson(g, b.title), stage = { "just met": "이제 막 만났어요", acquaintances: "알아 가는 중이에요", close: "가까운 사이예요", "very close": "아주 가까운 사이예요" }[v.stage?.stage] ?? "";
    const face = (y) => y ? [y.alone, y.public] : ["", ""], tone = (y) => y ? TONE[y.tone] ?? "" : "", T = [tone(v.talk.ab), tone(v.talk.ba)], ex = (y) => (y?.except ?? []).map((z) => z.did ? `${z.usual ? z.usual + " → " : ""}${z.did}` : z.text).filter(Boolean);
    const hide = new Set(g.tlHide ?? []), tl = [...uniq([a, b].some((y) => y.me) ? pairNames(a, b).flatMap(([p, q]) => safe(() => timeline(g, p, q), [])) : safe(() => timeline(g, a.title, b.title), [])).filter((y) => !hide.has(tlSig(y))), ...(g.tlUser ?? []).filter(pairOf(a, b))].sort((p, q) => (p.at ?? -1) - (q.at ?? -1));
    const seen = kind || it.manual || v.talk.ab || v.talk.ba || v.bonds.length || v.rifts.length || Object.keys(ab).length || Object.keys(ba).length;   // 적힌 것이 하나도 없으면 ‘처음 만남’이라고 지어내지 않는다
    const o = { kind, state: love && ps ? stageKo[ps.key] ?? ps.ko : seen ? stage : "", int: Math.round((it.v ?? 0) * 10), intSet: !!it.manual, ab, ba, call: [v.talk.ab?.call ?? "", v.talk.ba?.call ?? ""], talk: "", pub: v.face.ab?.public ?? "",
      mem: v.bonds.map((y) => from([y.moment, y.hook ?? ""], y)), fight: v.rifts.map((y) => from([y.about, { open: 0, apologized: 1, resolved: 2 }[y.state] ?? 0, "", y.grudge && y.grudge !== "none" ? y.grudge === "deep" ? "앙금이 깊어요" : "앙금이 조금 남았어요" : ""], y)),
      miss: v.beliefs.filter((y) => y.open).map((y) => from([who(y.who), y.thinks, y.truth ?? ""], y)), line: tl.map((y) => from([y.kind === "note" ? y.when || sayAt(y.at) : y.when ? shownWhen(y.when) : sayAt(y.at), String((y.kind === "note" ? y.note : eventText(y)) ?? "").replaceAll(USER, userLabel())], y.kind === "note" ? y : { ev: y, id: tlSig(y) })), more: [], ties: tiesOf(g, a, b).map((t) => t.id),
      x: { love: safe(() => { const L = g.lovers?.[[nk(a.title), nk(b.title)].sort().join("~")]; return L === true || L?.on === true ? "yes" : L === false || L?.on === false ? "no" : "auto"; }, "auto"), isLove: love ? 1 : 0, secret: safe(() => isSecret(g, a.title, b.title), false) ? 1 : 0, tone: T, face: [face(v.face.ab), face(v.face.ba)] } };
    const e = v.exp; if (e && (e.ae || e.be)) o.x.exp = [from([who(e.a), e.ae, e.as ? 1 : 0], { exp: e, side: "a" }), from([who(e.b), e.be, e.bs ? 1 : 0], { exp: e, side: "b" })].filter((y) => y[1]);
    if (e?.gap) o.x.expGap = e.viol || "서로 기대하는 것이 달라요";
    if (R?.guess || R2?.guess) o.x.guess = [R?.guess?.text ?? "", R2?.guess?.text ?? ""];
    if (S?.contra?.look) o.x.contra = [S.contra.look.surf ?? "", S.contra.look.deep ?? "", S.contra.look.when ?? ""]; if (S?.contra?.want) o.x.want = [S.contra.want.surf ?? "", S.contra.want.deep ?? ""]; if (R?.cs || R2?.cs) o.x.cs = (R?.cs ?? R2.cs).s ?? 0;
    const only = [...ex(R), ...ex(R2)], u = [...(R?.unsaid ?? []), ...(R2?.unsaid ?? [])].map((y) => y.text), nt = [...(R?.noted ?? []), ...(R2?.noted ?? [])].map((y) => y.text), jk = [...(R?.jokes ?? []), ...(R2?.jokes ?? [])].map((y) => y.text), fs = [...(R?.firsts ?? []), ...(R2?.firsts ?? [])].map((y) => [y.what ?? y.text ?? "", sayAt(y.at)]), tl2 = (S?.tells ?? []).map((y) => y.text ?? y);
    if (only.length) o.x.only = only; if (u.length) o.x.unsaid = u; if (nt.length) o.x.noted = nt; if (jk.length) o.x.jokes = jk; if (fs.length) o.x.firsts = fs; if (tl2.length) o.x.tells = tl2;
    if (love) { const od = safe(() => interruptChance(g, a.title, b.title), 0); if (od) o.x.odds = Math.round(od <= 1 ? od * 100 : od); }
    const flow = [v.feel.ab, v.feel.ba].flatMap((s) => s ? (g.emo?.[s.pk]?.log ?? []).filter((l) => l?.t?.affection != null).map((l) => [l.at_ms ?? 0, l.t.affection]) : []).sort((p, q) => p[0] - q[0]).slice(-8).map((p) => p[1] * 10); if (flow.length > 1) o.x.temp = flow;
    return o;
  }
  // 관계는 무거워서 연 사람 것만 만든다(첫 화면은 나와의 사이만)
  function link(W, id, only = null) {
    const a = E.get(id), p = W.people.find((x) => x.id === id); if (!a || !p) return;
    const L = only ?? uniq(counterparts(f, a.names, now).map((x) => who(x.name))).filter((x) => x !== id);
    for (const b of L) { if (W.people.some((x) => x.id === b && x.rel?.[id])) continue; const r = relation(f, a, E.get(b)); if (r) p.rel[b] = r; }
    if (!only) { p.linked = true; const pr = f.wiki?.people?.profiles?.[a.doc?.id]; for (const b of L.slice(0, 12)) { const m = safe(() => towardMods(f, pr, a.title, E.get(b).title, now), []); if (m.length) p.toward[b] = m.map((y) => [AXIS_META.findIndex((z) => z.key === y.key), y.to, y.why]); } }
    const mine = id === "me" ? null : p.rel.me ? [p.rel.me, 0, 1] : W.people.find((x) => x.me)?.rel?.[id] ? [W.people.find((x) => x.me).rel[id], 1, 0] : null;
    if (mine) { p.basic.call = mine[0].call[mine[1]]; p.basic.rel = mine[0].kind; p.role = mine[0].kind || mine[0].state; }
  }

  /* ── 세계와 이야기 ── */
  function world(g, W, seen) {
    const x = extraOf(g), docs = (k) => Object.values(x.world[k]).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).map((w) => from([w.name, w.desc ?? "", { who: uniq([...(w.members ?? []), w.owner].filter(Boolean).map(who)), n: w.n ?? 1 }], { k, name: w.name }));
    const STG = { fresh: 0, linger: 1, recover: 2, over: 3, normal: 4 }, when = seen.when, t = turn(g), sd = seen.days;
    W.world = { place: docs("place"), thing: docs("item"), group: docs("faction"), rumor: x.rumors.slice().reverse().map((r) => from([r.info, `${shown(r.from)} → ${shown(r.to)}`, { who: uniq([who(r.from), who(r.to)]), from: shown(r.from), to: shown(r.to) }], r)),
      ripple: (g.ripples ?? []).slice().reverse().map((r) => [r, safe(() => rippleStage(r, t, when, sd), null)]).filter(([, s]) => s).map(([r, s]) => from([r.what, r.where, { d: r.days ?? 0, n: Math.max(1, t - (r.at ?? t) + 1), stage: STG[s] ?? 0, who: r.who && !/^everyone$/i.test(r.who) ? uniq([who(r.who)]) : [] }], r)) };
    const sc = (g.scenes ?? []).filter((s) => !s.orphan), s = sc.at(-1);
    // 12-25: 장면이 시작한 때와 저장된 날씨만 보여서 이야기가 흘러도 날짜·날씨가 그대로였다 → 답변 아래 상태창과 같은 계산(sceneOf)
    const pn = s ? safe(() => sceneOf("", g, { seed: `${cur.chaId}|${cur.chatId}`, hint: hintOf.t }), null) : null, own = !!pn && !!keptWeather(x.weather, pn.date), t0 = own || !pn?.forecast ? x.weather?.temp : pn.forecast.now?.t ?? pn.forecast.now?.temp;
    W.now = { place: s?.place ?? "", when: s ? nowText(g, s) : "", sky: pn?.weather || (x.weather?.w ?? ""), temp: t0 != null && t0 !== "" ? `${typeof t0 === "number" ? Math.round(t0) : t0}°` : "", who: uniq((s?.who ?? []).map(who)), doing: s?.sum ?? "", id: s?.id ?? null };
    const L = safe(() => timelineOf(g), []), by = new Map(), sW = new Map(sc.map((y) => [y.id, y.who])); for (const y of L.slice().reverse()) { const d = shownWhen(y.when ?? "").replace(/\s*(새벽|아침|오전|낮|점심|오후|저녁|밤)?\s*\d{1,2}:\d{2}.*$/, "").trim() || "날짜 모름"; (by.get(d) ?? by.set(d, []).get(d)).push(y); }
    W.line = [...by].map(([d, ys]) => from([d, ys.map((y) => y.sum || y.place), ys.map((y) => [y.sum ? y.place ?? "" : "", uniq((sW.get(y.id) ?? []).map(who))])], ys.map((y) => y.id)));
    const one = (o, c) => from([o.text, c ? "풀렸어요" : o.at != null ? `${sayAt(o.at)}부터` : "", c ? 1 : 0], o); W.open = [...safe(() => openItems(g), []).map((o) => one(o, 0)), ...safe(() => openItems(g, { closed: true }), []).map((o) => one(o, 1))];
    W.behind = [...seen.plus.behind].reverse().map((b) => from([b.what, `${shown(b.name)}, ${sayAt(b.at)}`, { hid: b.hidden ? 1 : 0, hint: b.hint ? 1 : 0, known: b.revealed != null ? 1 : 0, who: uniq([who(b.name)]) }], b));
    const c = calOf(x), cl = x.climate, iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(when) , mo = iso ? +iso[2] : +(/(\d{1,2})월/.exec(when)?.[1] ?? 0) || null, dy = iso ? +iso[3] : +(/(\d{1,2})일/.exec(when)?.[1] ?? 0) || 0, ev = {}, put = (md, item) => { const m = /^(\d{1,2})\D+(\d{1,2})/.exec(String(md ?? "")); if (m) ((ev[+m[1]] ??= {})[+m[2]] ??= []).push(item); };
    for (const b of Object.values(c.bday)) put(b.md, [`${shown(b.name)}의 생일`, shown(b.name), 2]); for (const y of c.plans) put(y.md, [y.what, "", 1]); for (const y of c.days) put(y.md, [y.name, y.note ?? "", 0]); for (const y of Object.values(c.couple)) put(String(y.since ?? "").slice(5).replace("-", "/"), [`${y.name} 사귄 날`, "", 3]);
    W.calAll = { year: iso ? +iso[1] : null, month: mo, day: dy, ev, plain: { bday: Object.values(c.bday).filter((y) => !y.md).map((y) => shown(y.name)) } };
    W.zone = cl ? ZONES[cl.zone]?.label ?? cl.zone : ""; W.zoneId = cl?.zone ?? ""; W.zones = Object.entries(ZONES).map(([k, z]) => [k, z.label ?? k]); W.region = cl?.region ?? ""; W.hemi = cl?.hemi === "S" ? "s" : "n"; W.months = cl?.months ?? 12; W.mdays = cl?.mdays ?? 0;
  }
  function build(g) {
    now = nowOf(g); const list = entries(g); E = new Map(list.map((e) => [e.id, e])); own = ownersOf(list);
    const x = extraOf(g), P = plusOf(structuredClone(g.extra ?? {})), boxes = new Map(), oneName = (y) => [y.name];
    // byName과 같은 답: 이름으로 바로 찾고, 없으면 그 사람 이름이 적힌 첫 칸
    const find = (e, box) => { if (!box) return null; for (const n of e.names) { const y = box[nk(n)]; if (y) return y; } let M = boxes.get(box); if (!M) { M = new Map(); for (const y of Object.values(box)) if (y) for (const o of own(y.name)) if (!M.has(o)) M.set(o, y); boxes.set(box, M); } return M.get(e) ?? null; };
    const byDoc = new Map(), byTitle = new Map(), diary = new Map(), add = (M, k, v) => { const l = M.get(k); if (l) l.push(v); else M.set(k, [v]); };
    for (const e of list) { if (e.doc?.id) add(byDoc, e.doc.id, e); add(byTitle, nk(e.title), e); }
    for (const d of x.diary) for (const e of new Set([...(d.docId ? byDoc.get(d.docId) ?? [] : []), ...(byTitle.get(nk(d.name)) ?? [])])) add(diary, e, d);
    const seen = { lay: g.wiki ? safe(() => layoutOf(g.wiki), {}) : {}, plus: P, when: whenOf(g), days: storyDays(g), x, cal: calOf(x), find, diary,
      clash: group(safe(() => contradictionsOf(g, { turn: now, within: 200 }), []), (y) => [y.person]), fac: group(Object.values(x.world.faction), (w) => w.members ?? []), status: group(x.status, oneName), inner: group(P.inner, oneName), prom: group(P.promises, (y) => [y.from, y.to]), taste: group(P.taste, oneName),
      emo: group(Object.values(g.emo ?? {}).filter((y) => isMe(y.to)), (y) => [y.from]), dice: group(P.dice, (d) => d.vs ? [d.a, d.b] : [d.name]) };   // 12-28 신고 #368: 사람마다 자료를 통째로 복사하고 날짜를 다시 셌다(300명이면 300번) → 한 번만
    const W = { people: list.map((e) => person(g, e, seen)), lock: [] };
    W.people.sort((a, b) => !!a.me - !!b.me || !!b.star - !!a.star || b.mem - a.mem || b.last - a.last);
    link(W, "me", W.people.filter((p) => !p.me).slice(0, 60).map((p) => p.id)); for (const p of W.people) if (!p.me) link(W, p.id, []);
    world(g, W, seen);
    for (const e of list) { const d = e.doc?.id; if (!d) continue; for (const [k, ks] of Object.entries(LOCK)) if (ks.every((y) => safe(() => isPinned(g.wiki, d, y), false))) W.lock.push(`${e.id}.${k}`); }
    return W;
  }
  /* 고정(AI가 못 바꾸게): 화면의 칸 → 문서의 고정 키 */
  const LOCK = { core2: ["summary"], "way.emo": ["emotionExpression"], "way.def": ["defenseResponse"], "way.near": ["intimacyStyle"], ...Object.fromEntries(AXIS_META.map((a, i) => ["ax." + i, [a.key]])) };

  /* ── 저장: 칸마다 읽는 법과 적는 법 ── */
  const rows = (curL, mine, items, slot, patch, make) => {
    const was = known.get(slot) ?? new Set(), by = new Map(); for (const x of items) { const s = SRC.get(x); if (s) by.set(idOf(s), x); }
    const done = new Set(), out = [];
    for (const r of curL) { if (!mine(r)) { out.push(r); continue; } const k = idOf(r), x = by.get(k); if (x) { done.add(x); out.push(patch(r, x)); } else if (!was.has(k)) out.push(r); }   // 화면이 모르는(그 사이 새로 적힌) 항목은 둔다
    for (const x of items) { if (done.has(x)) continue; const s = SRC.get(x); if (s && was.has(idOf(s))) continue; const n = s ? patch(structuredClone(s), x) : make(x); if (n) out.push(n); }
    return out;
  };
  const ch = (r, o) => { const d = Object.entries(o).filter(([k, v]) => (r[k] ?? "") !== (v ?? "")); return d.length ? { ...r, ...Object.fromEntries(d), user: true } : r; };
  const ex = (g) => (g.extra = extraOf(g)), pl = (g) => plusOf(ex(g));
  // 12-25: 아직 기억이 없는 채팅에서도 인물 문서를 직접 만들 수 있게, 위키가 없으면 이 채팅의 빈 위키부터 만든다(예전에는 답변을 받을 때까지 막혔다)
  const wikiOn = (g) => { if (!g.wiki?.documents) g.wiki = createEmptyWikiScope({ characterId: String(cur.chaId), chatKey: String(cur.chatId) }); };
  const needDoc = (g, e) => { let d = e.doc && g.wiki?.documents?.[e.doc.id]; if (d) return d.id; wikiOn(g); const had = findDoc(g.wiki, { name: e.title, aliases: e.names }); if (had) { e.doc = had; return had.id; } const ids = new Set(Object.keys(g.wiki.documents ?? {})); g.wiki = createBlankPerson(g.wiki, e.title); const id = Object.keys(g.wiki.documents).find((k) => !ids.has(k)); e.doc = g.wiki.documents[id]; return id; };
  const prof = (g, e, patch) => { const id = needDoc(g, e); g.wiki = editProfile(ensureProfile(g.wiki, id), id, patch); };
  const meta = (g, e, patch) => { const id = needDoc(g, e), d = g.wiki.documents[id]; g.wiki = editDocMeta(g.wiki, id, { title: d.title, ...patch }); };
  const box = (e, m, make) => { const k = keyIn(e, m); return (m[k] ??= make()); };
  const secPut = (re, slotId, heading) => (g, v, _o, e) => { const id = needDoc(g, e), d = g.wiki.documents[id], S = d.sections, i = S.findIndex((s) => re.test(String(s?.provenance?.slotId ?? "")) && s.body?.trim()), body = Array.isArray(v) ? v.map((x) => `- ${x}`).join("\n") : v; let L;
    if (i >= 0 && body.trim()) { let n = 0; L = S.map((s) => re.test(String(s?.provenance?.slotId ?? "")) && s.body?.trim() ? (n++ ? null : { ...s, body }) : s).filter(Boolean); } else if (i >= 0) L = S.filter((s) => !re.test(String(s?.provenance?.slotId ?? ""))); else if (body.trim()) L = [...S, { id: rid("sec_"), heading, body, provenance: { kind: "writer", entryRef: rid("entry:"), slotId, featureId: "core", mode: "core", targetRefs: [], contextKey: null, assertion: "fact", evidenceRefs: [], links: [], reason: "직접 적음", requestRef: "request:manual", manualEdited: true } }]; else return;
    g.wiki = updateWikiDocument(g.wiki, id, { type: d.type, title: d.title, aliases: d.aliases, tags: d.tags, links: d.links, sections: L, metrics: d.metrics }); };
  const str = (v) => String(v ?? "").trim(), arr = (v) => (v ?? []).map(str).filter(Boolean);
  // [칸, 읽기(p), 적기(폴더, 새 값, 앞 값, 사람, 화면의 p, 칸 열쇠)]
  const PS = [
    ["n", (p) => str(p.n), (g, v, o, e) => { if (e.me) throw new Error("내 이름은 리스의 페르소나에서 바꿔요."); if (!v) throw new Error("이름은 비울 수 없어요."); const id = needDoc(g, e), d = g.wiki.documents[id]; g.wiki = editDocMeta(g.wiki, id, { title: v, aliases: uniq([...d.aliases.filter((a) => nk(a) !== nk(v)), e.title]) }); }],
    ["al", (p) => arr(p.al), (g, v, o, e) => meta(g, e, { aliases: v })], ["tag", (p) => arr(p.tag), (g, v, o, e) => meta(g, e, { tags: v })],
    ["col", (p) => p.col, (g, v, o, e) => { setColor(g, e.title, { c: v }); }],
    ["star", (p) => !!p.star, (g, v, o, e) => { const q = g.people?.[e.key]; if (!q) throw new Error("기억이 하나라도 쌓이면 켤 수 있어요."); q.pinned = v; }],
    ["put", (p) => p.put, (g, v, o, e) => { const q = g.people?.[e.key]; if (!q) throw new Error("기억이 하나라도 쌓이면 고를 수 있어요."); q.ctx = CTXR[v]; }],
    ["place", (p) => str(p.place), (g, v, o, e) => { const id = needDoc(g, e); let L = layoutOf(g.wiki), d = L.folders.find((x) => nk(x.name) === nk(v)); if (v && !d) { g.wiki = createFolder(g.wiki, v); d = layoutOf(g.wiki).folders.find((x) => nk(x.name) === nk(v)); } g.wiki = moveToFolder(g.wiki, [id], v ? d.id : ""); }],
    ["sex", (p) => str(p.basic.sex), (g, v, o, e) => { const id = needDoc(g, e), s = normG(v); if (v && !s) throw new Error("남성이나 여성으로 적어 주세요."); setGender(g, id, s, { by: "user" }); }],
    ["belong", (p) => str(p.basic.belong), (g, v, o, e) => { const F = ex(g).world.faction, want = listOf(v), W0 = new Set(want.map(nk)); for (const w of Object.values(F)) { const in0 = (w.members ?? []).some((n) => has(e, n)), in1 = W0.has(nk(w.name)); if (in0 && !in1) w.members = w.members.filter((n) => !has(e, n)); if (!in0 && in1) w.members = [...(w.members ?? []), e.title]; } for (const n of want) if (!Object.values(F).some((w) => nk(w.name) === nk(n))) F[nk(n)] = { name: n.slice(0, 30), desc: "", members: [e.title], at: turn(g), first: turn(g), n: 1, manual: true }; }],
    ["race", (p) => str(p.basic.race), (g, v, o, e) => { const R = ex(g).race, k = keyIn(e, R); if (!v) { delete R[k]; return; } const hit = RACES.find((r) => nk(r.label) === nk(v)), id = hit?.id ?? raceIdOf(v) ?? R[k]?.id ?? "human"; R[k] = { name: e.title, id: RACE_BY_ID[id] ? id : "human", label: hit ? "" : v.slice(0, 20), manual: true, at: turn(g) }; }],
    ["birth", (p) => str(p.basic.birth), (g, v, o, e) => { const x = ex(g), c = calOf(x), k = keyIn(e, c.bday), md = mdOf(v); if (v && !md) throw new Error("‘10월 28일’처럼 적어 주세요."); if (md) c.bday[k] = { ...(c.bday[k] ?? {}), name: e.title, md, user: true, manual: true }; else delete c.bday[k]; x.cal = c; }],
    ["call", (p) => str(p.basic.call), (g, v, o, e) => callPut(g, e, E.get("me"), v)], ["krel", (p) => str(p.basic.rel), (g, v, o, e) => tiePut(g, e, E.get("me"), v)],
    ["core2", (p) => str(p.core2), (g, v, o, e) => prof(g, e, { summary: v })], ["core", (p) => arr(p.core), (g, v, o, e) => prof(g, e, { coreTraits: v })], ["vals", (p) => arr(p.vals), (g, v, o, e) => prof(g, e, { values: v })],
    ["trait", (p) => arr(p.trait), (g, v, o, e) => { const id = needDoc(g, e), w = ensureProfile(g.wiki, id); g.wiki = updatePersonProfile(w, id, { ...w.people.profiles[id], longTermPatterns: v }); }],
    ["wemo", (p) => str(p.way?.emo), (g, v, o, e) => prof(g, e, { emotionExpression: v })], ["wdef", (p) => str(p.way?.def), (g, v, o, e) => prof(g, e, { defenseResponse: v })], ["wnear", (p) => str(p.way?.near), (g, v, o, e) => prof(g, e, { intimacyStyle: v })],
    ["ax", (p) => p.ax ? p.ax.map((v) => Math.round(+v)) : null, (g, v, o, e) => { if (!v) return; prof(g, e, { axes: Object.fromEntries(v.map((y, i) => [AXIS_META[i].key, y, i]).filter(([, y, i]) => y !== o?.[i]).map(([k, y]) => [k, y])) }); }],
    ["axs", (p) => [str(p.type), str(p.axs)], (g, v, o, e) => { const id = needDoc(g, e); g.wiki = setPersonTypeLine(ensureProfile(g.wiki, id), id, v[1] ? { name: v[0] || "직접 적음", parts: [[v[1], null]] } : null); }],
    ["num", (p) => p.num.map((x) => [x[0], Math.round(+x[1])]), (g, v, o, e, p) => { const id = needDoc(g, e); p.num.forEach((x, i) => { const s = SRC.get(x); if (!s || x[1] === o?.[i]?.[1]) return; g.wiki = editMetricValue(g.wiki, id, s.id, Math.round(+x[1]), "직접 고침", policy(s.slot)); }); }],
    ["st", (p) => p.st.map((x) => [str(x[0]), +x[2] || 1, str(x[4])]), (g, v, o, e, p, k) => { const x = ex(g); x.status = rows(x.status, (r) => has(e, r.name), p.st, k, (r, y) => { const c = ch(r, { effect: str(y[0]).slice(0, 20), lv: +y[2] || 1 }), d = daysOf(y[4]), left = r.days ? Math.max(1, r.days - markAge(r, turn(g), whenOf(g))) : 0; return d === left ? c : { ...c, days: d ? markAge(r, turn(g), whenOf(g)) + d : 0, user: true }; }, (y) => str(y[0]) && { name: e.title, effect: str(y[0]).slice(0, 20), lv: +y[2] || 1, days: daysOf(y[4]), at: turn(g), when: whenOf(g), manual: true, user: true }); }],
    ["out", (p) => Object.fromEntries(OUTFIT_PARTS.map(([k]) => [k, [str(p.out?.[k]?.[0]), str(p.out?.[k]?.[1])]]).filter(([, v]) => v[0])), (g, v, o, e) => { const O = ex(g).outfit, w = box(e, O, () => ({ name: e.title, parts: {}, acc: [] })), at = turn(g); w.parts ??= {}; for (const [k] of OUTFIT_PARTS) { if (J(v[k]) === J(o?.[k])) continue; if (k === "acc") { const S = listOf(v.acc?.[0]), D = String(v.acc?.[1] ?? "").split(","); w.acc = S.map((s, i) => w.acc?.find((y) => y.s === s) ?? { s: s.slice(0, 40), d: str(D[i]) || s, at, user: true }).slice(0, 6); } else if (v[k]) w.parts[k] = { s: v[k][0].slice(0, 40), d: (v[k][1] || v[k][0]).slice(0, 200), at, user: true }; else delete w.parts[k]; } }],
    ["fits", (p) => (p.fits ?? []).map((x) => [str(x[0]), x[1] ? 1 : 0]), (g, v, o, e, p, k) => { const id = needDoc(g, e), O = ex(g).outfit, w = box(e, O, () => ({ name: e.title, parts: {}, acc: [] })), at = turn(g); g.outfitPresets ??= {}; const was = new Set((o ?? []).filter((x) => x[1]).map((x) => x[0]));
      const on = p.fits.find((x) => x[1] && !was.has(x[0]) && SRC.get(x)), S = on && SRC.get(on); g.outfitPresets[id] = rows(g.outfitPresets[id] ?? [], () => true, p.fits, k, (r, y) => (r.name === str(y[0]) ? r : { ...r, name: str(y[0]).slice(0, 20) }), (y) => str(y[0]) && { name: str(y[0]).slice(0, 20), parts: structuredClone(w.parts ?? {}), acc: structuredClone(w.acc ?? []) }).slice(-12);
      if (S) { const st = (y) => ({ ...y, at, user: true }); w.parts = Object.fromEntries(Object.entries(S.parts ?? {}).map(([a, b]) => [a, st(b)])); w.acc = (S.acc ?? []).map(st); } }],
    ["human", (p) => Object.fromEntries(["speech", "habit", "touchy", "dream", "secret", "love", "anger", "sad"].map((k) => [k, str(p.human?.[k])])), (g, v, o, e) => { const id = needDoc(g, e); g.nsfw ??= {}; const n = g.nsfw[id] ?? {}, { touchy, ...r } = v; g.nsfw[id] = { ...n, human: normHuman({ ...r, trigger: touchy }) ?? undefined }; }],
    ["mood", (p) => p.mind ? [str(p.mind.mood), str(p.mind.why), Math.round((+p.mind.tired || 0) / 10)] : null, (g, v, o, e) => { if (!v) return; const m = pl(g).mood, k = keyIn(e, m); m[k] = { ...(m[k] ?? { name: e.title }), mood: v[0].slice(0, 30), cause: v[1].slice(0, 60), tired: v[2], at: turn(g), user: true }; }],
    ["inner", (p) => p.mind ? [str(p.mind.say), str(p.mind.in)] : null, (g, v, o, e) => { if (!v) return; const L = pl(g).inner, r = [...L].reverse().find((x) => has(e, x.name)); if (r) { if (!v[0] && !v[1]) L.splice(L.indexOf(r), 1); else Object.assign(r, { said: v[0], meant: v[1], user: true }); } else if (v[0] || v[1]) L.push({ name: e.title, said: v[0], meant: v[1], at: turn(g), user: true }); }],
    ["said", (p) => (p.mind?.said ?? []).map((x) => [str(x[0]), str(x[1])]), (g, v, o, e, p, k) => { const P = pl(g), last = [...P.inner].reverse().find((x) => has(e, x.name)); P.inner = rows(P.inner, (r) => r !== last && has(e, r.name), p.mind?.said ?? [], k, (r, y) => ch(r, { said: str(y[0]), meant: str(y[1]) }), (y) => str(y[0]) && { name: e.title, said: str(y[0]), meant: str(y[1]), at: turn(g), user: true }); }],
    ["prom", (p) => (p.mind?.prom ?? []).map((x) => [str(x[0]), x[1], +x[2] || 0]), (g, v, o, e, p, k) => { const P = pl(g), S = ["open", "kept", "broken"]; P.promises = rows(P.promises, (r) => has(e, r.from) || has(e, r.to), p.mind?.prom ?? [], k, (r, y) => { const c = ch(r, { what: str(y[0]) }), s = S[+y[2] || 0]; return ({ kept: 1, broken: 2 }[r.state] ?? 0) === (+y[2] || 0) ? c : { ...c, state: s, user: true }; }, (y) => str(y[0]) && { from: e.title, to: fname(y[1]) || USER, what: str(y[0]), state: S[+y[2] || 0], first: turn(g), at: turn(g), when: whenOf(g), user: true }); }],
    ["chew", (p) => (p.mind?.chew ?? []).map((x) => [str(x[0]), str(x[1])]).filter((x) => x[0]), (g, v, o, e) => { const m = pl(g).brood, k = keyIn(e, m), y = v.at(-1); if (y) m[k] = { ...(m[k] ?? { name: e.title }), about: y[0], read: y[1], at: turn(g), user: true }; else delete m[k]; }],
    ["taste", (p) => (p.mind?.taste ?? []).map((x) => [str(x[0]), x[1] ? 1 : 0, str(x[2])]), (g, v, o, e, p, k) => { const P = pl(g); P.taste = rows(P.taste, (r) => has(e, r.name), p.mind?.taste ?? [], k, (r, y) => ch({ ...r, like: !!r.like }, { thing: str(y[0]), like: !!y[1], why: str(y[2]) }), (y) => str(y[0]) && { name: e.title, thing: str(y[0]), like: !!y[1], why: str(y[2]), at: turn(g), user: true }); }],
    ["edge", (p) => arr(p.mind?.edge), (g, v, o, e) => { const m = pl(g).values, k = keyIn(e, m); m[k] = { ...(m[k] ?? { name: e.title }), lines: v }; }],
    ["day", (p) => PARTS.map((_, i) => str(p.day?.[i])), (g, v, o, e) => { g.routine ??= {}; const k = keyIn(e, g.routine), r = g.routine[k] ??= { name: e.title, list: [] }; PARTS.forEach((q, i) => { if (v[i] === o?.[i]) return; r.list = r.list.filter((y) => y.part !== q); if (v[i]) r.list.push({ part: q, what: v[i].slice(0, 60), at: turn(g), user: true }); }); if (!r.list.length) delete g.routine[k]; }],
    ["goal", (p) => p.goal.map((x) => [str(x[0]), +x[1] || 0, x[2]]), (g, v, o, e, p, k) => { const G = ex(g).goals, w = box(e, G, () => ({ name: e.title, list: [] })), S = { on: "active", done: "done", drop: "dropped" }; w.list = rows(w.list, () => true, p.goal, k, (r, y) => { const s = +y[1] >= 100 && y[2] === "on" ? "done" : S[y[2]], c = ch(r, { goal: str(y[0]).slice(0, 60), prog: +y[1] || 0 }); return (r.status ?? "active") === s ? c : { ...c, status: s, user: true, ...(s === "active" ? {} : { ended: turn(g) }) }; }, (y) => str(y[0]) && { goal: str(y[0]).slice(0, 60), prog: +y[1] || 0, status: S[y[2]] ?? "active", at: turn(g), first: turn(g), user: true }); }],
    ["next", (p) => p.next ? [str(p.next[0]), +p.next[1] || 0] : null, (g, v, o, e) => { const m = pl(g).plans, k = keyIn(e, m); if (!v?.[0]) { delete m[k]; return; } m[k] = { ...(m[k] ?? { name: e.title, target: "" }), step: v[0].slice(0, 80), diff: DIFF[v[1]] ?? "normal", at: turn(g), user: true }; }],
    ["setb", (p) => (p.setb ?? []).map((x) => [str(x[0]), x[1]]), arcPut("set", "setb", (y) => ({ what: str(y[0]), react: REACT_LABEL[y[1]] ? y[1] : "replan" }))],
    ["turn", (p) => (p.turn ?? []).map((x) => [str(x[0]), str(x[1]), str(x[3])]), arcPut("turn", "turn", (y) => ({ from: str(y[0]), to: str(y[1]), what: str(y[3]) }))],
    ["clash", (p) => (p.clash ?? []).map((x) => idOf(SRC.get(x) ?? x)), () => {}],
    ["diary", (p) => p.diary.map((x) => str(x[1])), (g, v, o, e, p, k) => { const x = ex(g); x.diary = rows(x.diary, (d) => d.docId && d.docId === e.doc?.id || nk(d.name) === nk(e.title), p.diary, k, (r, y) => ch(r, { text: str(y[1]).slice(0, 1200) }), () => null); }],
    ["rec", (p) => p.rec.map((x) => [str(x[0]), x[2], !!x[3]?.pin, SRC.get(x)?.id ?? ""]), (g, v, o, e, p, k) => { const q = g.people?.[e.key], was = known.get(k) ?? new Set(), ids = new Set(p.rec.map((x) => SRC.get(x)?.id).filter(Boolean));
      for (const r of [...(q?.records ?? [])]) if (was.has("#" + r.id) && !ids.has(r.id)) deleteRecord(g, e.key, r.id);
      for (const x of p.rec) { const s = SRC.get(x), t = str(x[0]); if (!s) { if (t) addRecord(g, e.title, t, x[2]); continue; } let r = q?.records.find((y) => y.id === s.id); if (!r) { if (was.has("#" + s.id)) continue; r = structuredClone(s); q.records.push(r); g.tomb = (g.tomb ?? []).filter((y) => !String(y).endsWith(s.act)); } if (t && t !== r.act) setAct(r, t); if ((G4[r.g] ?? "B") !== x[2]) { r.g = x[2]; r.gUser = true; r.user = true; } if (!!r.pin !== !!x[3]?.pin) r.pin = !!x[3]?.pin; } }],
    ["know", (p) => arr(p.know), secPut(KNOW, "core.knowledge", "알고 있는 정보")], ["act", (p) => arr(p.act), secPut(ACT, "core.behavior", "행동 경향")], ["over", (p) => str(p.over), secPut(OVER, "core.profile", "인물 개요")], ["stat", (p) => str(p.stat), secPut(STATE, "core.current_state", "지금 상태")],
    ["own", (p) => (p.own ?? []).map((x) => Math.round(+x[1])), (g, v, o, e, p) => { p.own.forEach((x, i) => { const d = SRC.get(x); if (d && v[i] !== o?.[i]) manualSet(g, d, gName(g, d, e), v[i]); }); }],
  ];
  function arcPut(key, at, make) { return (g, v, o, e, p, k) => { const A = ((g.arc ??= {}).p ??= {}), w = box(e, A, () => ({ name: e.title })); w[key] = rows(w[key] ?? [], () => true, p[at] ?? [], k, (r, y) => ch(r, make(y)), (y) => { const m = make(y); return Object.values(m).some(Boolean) && { ...m, at: turn(g), first: turn(g), n: 1, lv: 2, user: true }; }); }; }
  const daysOf = (t) => { const n = +(/\d+/.exec(String(t ?? ""))?.[0] ?? 0); return Math.min(14, n || 0); };
  const policy = (slot) => { try { return JSON.parse(ctx.memory.lib.base.policies).policies[slot] ?? null; } catch { return null; } };
  const callPut = (g, a, b, v) => { const T = Object.entries(g.talk ?? {}).find(([, t]) => has(a, t.from) && has(b, t.to)); if (v) setTalk(g, a.title, b.title, { call: v, tone: T?.[1].tone ?? "mixed" }); else if (T) deleteTalk(g, T[0]); };
  const tiePut = (g, a, b, v) => { const L = listOf(v), out = []; for (const t of L) { const m = /^(.*?)(?:\((.*)\))?$/.exec(t), hit = Object.values(TIE_BY_ID).find((k) => k.ko === m[1].trim() || (k.up ?? []).includes(m[1].trim())), id = hit?.id ?? tieKind(m[1]); if (!id) throw new Error(`‘${t}’은 고를 수 있는 관계에 없어요. 친구, 동료, 사제처럼 적어 주세요.`); const K0 = TIE_BY_ID[id], r = m[2]?.trim() || m[1].trim(); out.push({ id, up: K0.up ? r === K0.up[0] ? b.title : r === K0.up[1] ? a.title : "" : "" }); } setTies(ex(g).ties, a.title, b.title, out, K(g)); };
  // 두 사람 사이의 칸: [칸, 읽기(r), 적기(폴더, 새 값, 앞 값, a, b, r, 열쇠)]
  const emoPut = (rev) => (g, v, o, a, b) => { const [x, y] = rev ? [b, a] : [a, b], keys = Object.keys(g.emo ?? {}).filter((k) => has(x, g.emo[k].from) && has(y, g.emo[k].to)); for (const [k, t] of Object.entries(EMO)) if ((v[k] ?? null) !== (o?.[k] ?? null)) setTag(g, x.title, y.title, t, v[k] ?? null, Date.now(), keys); };
  function pairOf(a, b) { return (r) => (has(a, r.a) && has(b, r.b)) || (has(a, r.b) && has(b, r.a)); }
  const RS = [
    ["kind", (r) => str(r.kind), (g, v, o, a, b) => tiePut(g, a, b, v)], ["int", (r) => Math.round((+r.int || 0) / 10), (g, v, o, a, b) => setIntimacy(g, a.title, b.title, v)],
    ["ab", (r) => ({ ...r.ab }), emoPut(false)], ["ba", (r) => ({ ...r.ba }), emoPut(true)],
    ["call0", (r) => str(r.call[0]), (g, v, o, a, b) => callPut(g, a, b, v)], ["call1", (r) => str(r.call[1]), (g, v, o, a, b) => callPut(g, b, a, v)],
    ["tone", (r) => [str(r.x?.tone?.[0]), str(r.x?.tone?.[1])], (g, v, o, a, b) => [[a, b], [b, a]].forEach(([x, y], i) => { if (v[i] === (o?.[i] ?? "")) return; const T = Object.values(g.talk ?? {}).find((t) => has(x, t.from) && has(y, t.to)); setTalk(g, x.title, y.title, { call: T?.call || shown(y.title), tone: toneOf(v[i]) }); })],
    ["face", (r) => [0, 1].map((i) => [str(r.x?.face?.[i]?.[0]), str(r.x?.face?.[i]?.[1])]), (g, v, o, a, b) => [[a, b], [b, a]].forEach(([x, y], i) => { if (J(v[i]) === J(o?.[i])) return; if (v[i][0] && v[i][1]) setFace(g, x.title, y.title, { alone: v[i][0], public: v[i][1] }); else if (!v[i][0] && !v[i][1]) { const k = Object.keys(g.faces ?? {}).find((q) => has(x, g.faces[q].who) && has(y, g.faces[q].to)); if (k) deleteFace(g, k); } else throw new Error("둘이 있을 때와 남들 앞에서, 두 칸을 모두 적어 주세요."); })],
    ["mem", (r) => r.mem.map((x) => [str(x[0]), str(x[1])]), (g, v, o, a, b, r, k) => { g.bonds = rows(g.bonds ?? [], pairOf(a, b), r.mem, k, (y, x) => ch(y, { moment: str(x[0]).slice(0, 60), hook: str(x[1]).slice(0, 30) }), (x) => str(x[0]) && { id: rid("bd"), a: a.title, b: b.title, moment: str(x[0]).slice(0, 60), ...(str(x[1]) ? { hook: str(x[1]).slice(0, 30) } : {}), at: turn(g), at_ms: Date.now(), user: true }); }],
    ["fight", (r) => r.fight.map((x) => [str(x[0]), +x[1] || 0]), (g, v, o, a, b, r, k) => { const S = ["open", "apologized", "resolved"]; g.rifts = rows(g.rifts ?? [], pairOf(a, b), r.fight, k, (y, x) => { const c = ch(y, { about: str(x[0]) }), s = S[+x[1] || 0]; return y.state === s ? c : { ...c, state: s, lock: true, user: true, ...(s === "resolved" ? { grudge: "none", resolvedAt: turn(g) } : {}) }; }, (x) => str(x[0]) && { id: rid("rf"), a: a.title, b: b.title, about: str(x[0]), state: S[+x[1] || 0], grudge: "none", at: turn(g), at_ms: Date.now(), user: true }); }],
    ["miss", (r) => r.miss.map((x) => [x[0], str(x[1]), str(x[2])]), (g, v, o, a, b, r, k) => { const pr = (y) => y.open && (has(a, y.who) && (!y.by || has(b, y.by)) || has(b, y.who)); g.beliefs = rows(g.beliefs ?? [], pr, r.miss, k, (y, x) => ch(y, { thinks: str(x[1]), truth: str(x[2]) }), (x) => str(x[1]) && { id: rid("bf"), who: fname(x[0]) || a.title, thinks: str(x[1]), truth: str(x[2]), open: true, at: turn(g), at_ms: Date.now(), user: true }); }],
    // 저절로 잡힌 전환점은 지우면 숨기고, 고치면 숨긴 뒤 직접 적은 것으로 바꿔 넣는다
    ["line", (r) => r.line.map((x) => [str(x[0]), str(x[1])]), (g, v, o, a, b, r, k) => {
      const was = lineBase.get(k) ?? new Map(), live = new Map(r.line.filter((x) => SRC.get(x)?.ev).map((x) => [SRC.get(x).id, J([str(x[0]), str(x[1])])])), H = new Set(g.tlHide ?? []);
      for (const [sig, val] of was) live.get(sig) === val ? H.delete(sig) : H.add(sig);
      g.tlHide = [...H].slice(-200);
      const mine = r.line.filter((x) => { const s = SRC.get(x); return !s?.ev || live.get(s.id) !== was.get(s.id); });
      const put = (x) => str(x[1]) && { id: rid("utl"), kind: "note", a: a.title, b: b.title, when: str(x[0]).slice(0, 20), note: str(x[1]).slice(0, 60), at: turn(g), user: true };
      for (const x of mine) if (SRC.get(x)?.ev) SRC.delete(x);
      g.tlUser = rows(g.tlUser ?? [], pairOf(a, b), mine, k, (y, x) => (str(x[1]) === (y.note ?? "") && (str(x[0]) === (y.when ?? "") || !y.when && str(x[0]) === sayAt(y.at)) ? y : { ...y, when: str(x[0]).slice(0, 20), note: str(x[1]).slice(0, 60), user: true }), put).slice(-60);
    }],
    ["love", (r) => r.x?.love ?? "auto", (g, v, o, a, b) => setLover(g, a.title, b.title, { yes: true, no: false }[v] ?? null)], ["secret", (r) => r.x?.secret ? 1 : 0, (g, v, o, a, b) => setSecret(g, a.title, b.title, !!v)],
    ["exp", (r) => (r.x?.exp ?? []).map((x) => [x[0], str(x[1]), x[2] ? 1 : 0]), (g, v, o, a, b, r) => { for (const x of r.x.exp ?? []) { const s = SRC.get(x); if (!s) continue; const y = Object.values(g.exp ?? {}).find((z) => z.a === s.exp.a && z.b === s.exp.b); if (!y) continue; y[s.side + "e"] = str(x[1]).slice(0, 40); y[s.side + "s"] = !!x[2]; y.lock = true; y.user = true; } }],
  ];
  const lineBase = new Map(), evs = (r) => new Map(r.line.filter((x) => SRC.get(x)?.ev).map((x) => [SRC.get(x).id, J([str(x[0]), str(x[1])])]));
  const wDoc = (k, w) => [w, (W) => W.world[w].map((x) => [str(x[0]), str(x[1])]), (g, v, o, W, key) => { const B = ex(g).world[k], was = known.get(key) ?? new Set(), items = W.world[w], live = new Set(items.map((x) => SRC.get(x)?.name).filter(Boolean).map(nk));
    for (const n of Object.keys(B)) if (was.has(J({ k, name: B[n].name })) && !live.has(nk(B[n].name))) { addIgnore(g, ignoreKeyOf({ kind: k, name: B[n].name }), { turn: turn(g) }); delete B[n]; }
    for (const x of items) { const s = SRC.get(x), n = str(x[0]).slice(0, 30), d = str(x[1]).slice(0, 100); if (!n) continue; const q = s && Object.keys(B).find((y) => nk(B[y].name) === nk(s.name)), r = q && B[q]; if (r) { if (r.name !== n) { delete B[q]; B[nk(n)] = { ...r, name: n, desc: d, user: true }; } else if ((r.desc ?? "") !== d) { r.desc = d; r.user = true; } } else if (!s || !was.has(J(s))) B[nk(n)] = { name: n, desc: d, at: turn(g), first: turn(g), n: 1, manual: true }; } }];
  const WS = [wDoc("place", "place"), wDoc("item", "thing"), wDoc("faction", "group"),
    ["rumor", (W) => W.world.rumor.map((x) => [str(x[0]), str(x[2]?.from), str(x[2]?.to)]), (g, v, o, W, k) => { const x = ex(g), un = (n) => n === userLabel() ? USER : n; x.rumors = rows(x.rumors, () => true, W.world.rumor, k, (r, y) => ch(r, { info: str(y[0]).slice(0, 80), from: un(str(y[2]?.from)) || r.from, to: un(str(y[2]?.to)) || r.to }), (y) => str(y[0]) && { from: un(str(y[2]?.from)), to: un(str(y[2]?.to)), info: str(y[0]).slice(0, 80), at: turn(g), when: "", user: true }); }],
    ["ripple", (W) => W.world.ripple.map((x) => [str(x[0]), str(x[1])]), (g, v, o, W, k) => { g.ripples = rows(g.ripples ?? [], () => true, W.world.ripple, k, (r, y) => ch(r, { what: str(y[0]), where: str(y[1]) }), (y) => str(y[0]) && { what: str(y[0]), where: str(y[1]), days: +y[2]?.d || 0, at: turn(g), when: whenOf(g), user: true }); }],
    ["open", (W) => W.open.map((x) => [str(x[0]), x[2] ? 1 : 0]), (g, v, o, W, k) => { g.open = rows(g.open ?? [], (r) => !r.orphan, W.open, k, (r, y) => { const c = ch(r, { text: str(y[0]).slice(0, 80) }), cl = !!r.closed && !r.closedOrphan; if (cl === !!y[2]) return c; const { closedBy, closedOrphan, how, why, ...z } = c; void closedBy; void closedOrphan; void how; void why; return { ...z, closed: !!y[2], ...(y[2] ? { closedAt: g.cursor?.at ?? null, closed_ms: Date.now() } : {}) }; }, (y) => str(y[0]) && { id: rid("o_"), text: str(y[0]).slice(0, 80), kind: "question", who: [], at: g.cursor?.at ?? null, at_ms: Date.now(), closed: !!y[2] }); }],
    ["behind", (W) => W.behind.map((x) => [str(x[0]), x[2]?.hint ? 1 : 0, x[2]?.known ? 1 : 0]), (g, v, o, W, k) => { const P = pl(g); P.behind = rows(P.behind, () => true, W.behind, k, (r, y) => { const c = ch(r, { what: str(y[0]) }), z = { ...c, hint: !!y[2]?.hint }; return !!y[2]?.known === (r.revealed != null) ? (!!r.hint === !!y[2]?.hint ? c : z) : { ...z, hidden: !y[2]?.known, revealed: y[2]?.known ? turn(g) : null }; }, (y) => str(y[0]) && { id: rid("bh"), name: fname(y[2]?.who?.[0]) || USER, type: "daily", what: str(y[0]), hidden: false, at: turn(g), when: whenOf(g), user: true }); }],
    ["now", (W) => [str(W.now.place), str(W.now.when), str(W.now.doing)], (g, v, o, W) => { const s = (g.scenes ?? []).find((x) => x.id === W.now.id); if (!s) return; if (v[0] !== o[0]) s.place = v[0].slice(0, 80); if (v[1] !== o[1]) { setWhen(s, v[1].slice(0, 40)); s.whenUser = true; }   /* 12-25: 이어진 시각(nowWhen)이 남아 고친 날짜가 안 보이던 것 */ if (v[2] !== o[2]) s.sum = v[2].slice(0, 400); }],
    ["sky", (W) => str(W.now.sky), (g, v) => { ex(g).weather = v ? { w: v.slice(0, 20), at: turn(g), when: "", user: true } : null; }],
    ["line", (W) => W.line.map((x) => x[1].map(str)), (g, v, o, W) => { W.line.forEach((x, i) => { const ids = SRC.get(x); if (!ids || ids.length !== x[1].length) return; x[1].forEach((t, j) => { if (t !== o[i]?.[j]) { const s = (g.scenes ?? []).find((y) => y.id === ids[j]); if (s && str(t)) s.sum = str(t).slice(0, 400); } }); }); }],
    ["clim", (W) => [W.zoneId, W.hemi, +W.months || 12, +W.mdays || 0, str(W.region)], (g, v) => { const x = ex(g); x.climate = { ...(x.climate ?? {}), zone: v[0] || "temperate", hemi: v[1] === "s" ? "S" : "N", months: v[2], mdays: v[3] && v[3] < 5 ? 5 : v[3], region: v[4], src: "user", at: turn(g) }; }],
  ];

  /* 지금 화면의 칸들 */
  const note = (k, items) => known.set(k, new Set((items ?? []).map((x) => SRC.get(x)).filter(Boolean).map(idOf)));
  const LISTS = { st: (p) => p.st, fits: (p) => p.fits, said: (p) => p.mind?.said, prom: (p) => p.mind?.prom, taste: (p) => p.mind?.taste, goal: (p) => p.goal, setb: (p) => p.setb, turn: (p) => p.turn, diary: (p) => p.diary, rec: (p) => p.rec }, RL = { mem: 1, fight: 1, miss: 1, line: 1 };
  function* slots(W) {
    for (const p of W.people) { const e = E.get(p.id); if (!e) continue; for (const s of PS) yield [p.id + "|" + s[0], s[1](p), (g, v, o, k) => s[2](g, v, o, e, p, k)];
      for (const [b, r] of Object.entries(p.rel ?? {})) { const B = E.get(b); if (B) for (const s of RS) yield [`${p.id}>${b}|${s[0]}`, s[1](r), (g, v, o, k) => s[2](g, v, o, e, B, r, k)]; } }
    if (W.world) for (const s of WS) yield ["w|" + s[0], s[1](W), (g, v, o, k) => s[2](g, v, o, W, k)];
  }
  // 화면이 폴더 값을 다 받은 뒤에 부른다: 여기부터가 '앞 값'
  function mark(W) {
    base = new Map(); known = new Map(); lineBase.clear(); for (const [k, v] of slots(W)) base.set(k, J(v));
    for (const p of W.people) { for (const [k, get] of Object.entries(LISTS)) note(p.id + "|" + k, get(p)); for (const [b, r] of Object.entries(p.rel ?? {})) for (const k of Object.keys(RL)) { note(`${p.id}>${b}|${k}`, r[k]); if (k === "line") lineBase.set(`${p.id}>${b}|line`, evs(r)); } }
    for (const k of ["place", "thing", "group", "rumor", "ripple"]) note("w|" + k, W.world?.[k]); note("w|open", W.open); note("w|behind", W.behind);
    lockBase = new Set(W.lock); ids = new Set(W.people.map((p) => p.id)); folderNames = new Set(W.people.map((p) => p.place));
  }
  let last = null, lastSig = "", times = 0, lockBase = new Set(), ids = new Set(), folderNames = new Set();
  // 되돌리기: 저장 직전의 폴더를 들고 있다가, 그 뒤로 아무것도 안 바뀌었을 때만 통째로 되돌린다
  const plain = (g) => J({ ...g, updatedAt: 0, savedAt: 0 }), store = () => memStore(ctx);
  const write = (fn) => store().updateFolder(cur.chaId, cur.chatId, (g) => { const before = structuredClone(g); try { fn(g); } catch (e) { for (const k of Object.keys(g)) delete g[k]; Object.assign(g, before); throw e; } last = { chat: cur.chatId, before, after: plain(g) }; });
  const none = () => { E.clear(); own = () => []; f = {}; lastSig = ""; changed({ people: [], lock: [], none: true }); };   // 기억 폴더가 없는 채팅: 직접 더하는 것만 된다
  const again = async () => { const g = await store().getFolder(cur.chaId, cur.chatId); if (!g) return none(); prep(g); f = g; changed(build(g)); };
  // 화면이 W를 고칠 때마다 부른다
  function sync(W) {
    if (!cur || !f) return;
    const dirty = []; for (const [k, v, put] of slots(W)) { const j = J(v), o = base.get(k); if (o === undefined || o === j) { if (o === undefined) base.set(k, j); continue; } dirty.push([k, v, JSON.parse(o), put]); base.set(k, j); }
    const fresh = W.people.filter((p) => !E.has(p.id) && str(p.n)), gone = [...ids].filter((id) => !W.people.some((p) => p.id === id)), rest = W.people.filter((p) => E.get(p.id)?.p && !!p.rest !== isPaused(idx?.bots?.[cur.chaId]?.ignore, E.get(p.id).p));
    const lk = [...W.lock].filter((k) => !lockBase.has(k)), un = [...lockBase].filter((k) => !W.lock.has(k));
    if (!dirty.length && !fresh.length && !gone.length && !rest.length && !lk.length && !un.length) return;
    ids = new Set(W.people.map((p) => p.id)); lockBase = new Set(W.lock); busy++; times++;
    const kn = new Map(known), at = { ...cur };
    chain = chain.then(async () => {
      if (at.chatId !== cur?.chatId) return;
      if (rest.length) { await store().updateIndex((i) => { const b = ((i.bots ??= {})[at.chaId] ??= {}); for (const p of rest) b.ignore = setPaused(b.ignore ?? [], E.get(p.id).p, !!p.rest); }); idx = await store().getIndex(); }
      if (dirty.length || fresh.length || gone.length || lk.length || un.length) await write((g) => {
        prep(g); known = kn;
        for (const p of fresh) { wikiOn(g); g.wiki = createBlankPerson(g.wiki, str(p.n)); if (str(p.one)) { const d = findDoc(g.wiki, { name: str(p.n) }); g.wiki = editProfile(ensureProfile(g.wiki, d.id), d.id, { summary: str(p.one) }); } }
        for (const id of gone) { const e = E.get(id); if (!e || e.me) continue; if (e.doc && g.wiki?.documents?.[e.doc.id]) g.wiki = removePerson(g.wiki, e.doc.id); if (e.key && g.people?.[e.key]) delete g.people[e.key]; }
        for (const [k, v, o, put] of dirty) put(g, v, o, k);
        for (const [L, on] of [[lk, true], [un, false]]) for (const k of L) { const [id, ...r] = k.split("."), e = E.get(id), ks = LOCK[r.join(".")]; if (!e?.doc || !ks) continue; g.wiki = ensureProfile(g.wiki, e.doc.id); for (const y of ks) g.wiki = setPin(g.wiki, e.doc.id, y, on); }
      });
    }).catch((e) => toast(e?.message ?? String(e))).then(async () => { busy--; if (!busy && at.chatId === cur?.chatId) await again().catch(() => {}); });
    return chain;
  }
  let me = [];
  const prep = (g) => { if (g) setUserNames(g, me); return g; };

  const peopleOf = (env) => Object.entries(env.folder.people ?? {}).filter(([, p]) => visibleRecords(p).length || p.digest);
  async function envOf() { const { memoryEnv } = await import("./menv.js"); const r = await memoryEnv(ctx, { botId: cur.chaId, chatIndex: cur.ti ?? 0, redraw: () => again().catch(() => {}) }); if (!r.env) throw new Error("채팅을 읽지 못했어요."); return r.env; }

  /* ── 성인 탭 ── */
  const AD = { on: false, cyc: false, st: new Map(), base: null, seen: null, chat: null };
  const adDoc = (g, id) => { const e = E.get(id); if (!e) return null; if (e.me) return characterDocs(g).find((d) => d.id === USER_NSFW_ID) ?? null; return e.doc ? g.wiki?.documents?.[e.doc.id] ?? null : null; };
  const flowSet = async () => (await ctx.memory?.flow?.settings?.()) ?? null;
  async function ages(g) { const set = await flowSet().catch(() => null); AD.st = new Map(characterDocs(g).map((d) => [d.id, "adult"])); const r = safe(() => set?.rawSnapshot(), null); AD.on = r?.sexualDesireEnabled === true; AD.cyc = AD.on && r?.features?.openness?.cycle === true; return AD.st; }
  const adPut = async (id, fn) => { const doc = adDoc(f, id); if (!doc) throw new Error("위키 문서가 생기면 쓸 수 있어요."); await write((g) => { prep(g); const d = adDoc(g, id); if (!d) throw new Error("이 인물을 찾지 못했어요."); fn(g, d); }); }, adWrite = async (id, fn) => { await adPut(id, fn); await again(); };
  const adult = {
    // 이 인물의 성인 기록 상태
    async state(id) { const g = f, doc = g && adDoc(g, id); if (!doc) return "none"; if (AD.seen !== g) { await ages(g); AD.seen = g; } return AD.st.get(doc.id) ?? "unknown"; },
    get on() { return AD.on; }, peek(id) { const doc = f && adDoc(f, id); return doc ? AD.st.get(doc.id) ?? null : "none"; },
    read(id) { const doc = f && adDoc(f, id); if (!doc) return null; const d = readAdult(f, doc, { cycleOn: AD.cyc, lustMax: idx?.settings?.inject?.lustMax, shown }); AD.base = new Map(adultSlots(d).map(([k, v]) => [k, J(v)])); d.pid = id; d.at = cur?.chatId; return d; },
    get old() { return AD.seen !== f; },
    sync(d) {
      if (!d || !AD.base || d.at !== cur?.chatId) return null;
      const dirty = []; for (const [k, v] of adultSlots(d)) { const j = J(v), o = AD.base.get(k); if (j === o) continue; dirty.push([k, v, JSON.parse(o ?? "null")]); AD.base.set(k, j); }
      if (!dirty.length) return null;
      busy++; const at = cur.chatId, x = structuredClone(d), lewd = (g, doc, v) => { const m = doc.metrics?.find((y) => y.slotId === "openness.score"); if (m) g.wiki = editMetricValue(g.wiki, doc.id, m.id, v, "직접 고침", policy("openness.score")); };
      return chain = chain.then(async () => { if (at === cur?.chatId) await adPut(d.pid, (g, doc) => putAdult(g, doc, x, dirty, { lewd })); }).catch((e) => toast(e?.message ?? String(e))).then(async () => { busy--; if (!busy && at === cur?.chatId) await again().catch(() => {}); AD.seen = f; });
    },
    // 이 기기의 성인 기록 설정(모든 채팅에 함께 쓰인다)
    async cfg() { const s = await flowSet(), r = s?.rawSnapshot(), [{ readSeedOpt }, { poolOf }] = await Promise.all([import("../../../data/adultseed.js"), import("../../../engine/adultseed.js")]), seed = await readSeedOpt(ctx.api), i = await store().getIndex(), l = i?.settings?.inject?.lustMax; if (!r) throw new Error("인물 위키 설정을 읽지 못했어요.");
      return { desire: r.sexualDesireEnabled === true ? 1 : 0, cycle: r.sexualDesireEnabled === true && r.features?.openness?.cycle === true ? 1 : 0, explicit: r.explicitSexualStyleEnabled === true ? 1 : 0, rate: Math.round((r.features?.openness?.cycleRate ?? 1) * 10), lust: l === "off" || l === "event" ? l : "hint", seed, pool: Object.fromEntries(["f", "m"].map((g) => [g, Object.fromEntries(["desire", "kink"].map((k) => [k, poolOf(seed, k, g).map((x) => ({ id: x.id, label: x.label, items: x.items.map((t) => [t, x.on.includes(t) ? seed.by[g].rate?.[t] ?? 100 : 0, seed.custom.some((c) => c.kind === k && c.text === t) ? 1 : 0]) }))]))])) }; },
    async setCfg(k, v) {
      if (k === "seed") return (await import("../../../data/adultseed.js")).saveSeedOpt(ctx.api, v);
      if (k === "lust") { await store().updateIndex((i) => { i.settings.inject ??= {}; i.settings.inject.lustMax = v; }); idx = await store().getIndex(); return; }
      if (k === "desire") return adult.turn(!!v); if (k === "cycle" && v) return adult.cycle();
      const s = await flowSet(); if (!s) throw new Error("인물 위키 설정을 읽지 못했어요."); s.update((x) => { if (k === "explicit") { x.explicitSexualStyleEnabled = !!v; return; } x.features ??= {}; const op = x.features.openness ??= {}; if (k === "cycle") op.cycle = false; if (k === "rate") op.cycleRate = Math.min(3, Math.max(.5, v / 10)); }); if (k === "cycle") AD.cyc = false;
    },
    async turn(v, cyc = false) { const s = await flowSet(); if (!s) throw new Error("인물 위키 설정을 읽지 못했어요."); const was = AD.cyc; s.update((x) => { x.sexualDesireEnabled = v; x.paraphiliaEnabled = v; if (!v || cyc) { x.features ??= {}; x.features.openness ??= {}; x.features.openness.cycle = v && cyc; } }); AD.on = v; AD.cyc = v && cyc; return was; },
    async cycle() { const s = await flowSet(); if (!s) throw new Error("인물 위키 설정을 읽지 못했어요."); s.update((x) => { x.features ??= {}; x.features.openness ??= {}; x.features.openness.enabled = true; x.features.openness.cycle = true; x.sexualDesireEnabled = true; }); AD.on = AD.cyc = true; await again(); },
    async act(k, id, x = {}) {
      if (["lock", "ok"].includes(k)) return adWrite(id, (g, doc) => candAct(g, doc, k, x.id));
      const env0 = await envOf(), env = { ...env0, ctx: { ...env0.ctx, toast: (t) => toast(t) } }, doc = adDoc(env.folder, id); if (!doc) throw new Error("위키 문서가 생기면 쓸 수 있어요."); prep(env.folder);
      if (k === "make") { const { regenerate } = await import("./nsfwcard.js"), was = structuredClone(env.folder.nsfw?.[doc.id] ?? null), ok = await regenerate(env, doc, { quiet: true, keep: x.keep && was?.sexual ? { sexual: was.sexual } : null }); if (ok && x.keep && was) await write((g) => { const n = g.nsfw?.[doc.id]; if (!n) return; const has1 = new Set((was.positions ?? []).map((p) => p.label)), zs = new Set((was.zones ?? []).map((z) => z.part)); g.nsfw[doc.id] = { ...was, ...n, axes: { ...n.axes, ...was.axes }, pref: was.pref ?? n.pref, seduction: was.seduction ?? n.seduction, humor: was.humor ?? n.humor, ext: { ...(n.ext ?? {}), ...(was.ext ?? {}) }, positions: [...(was.positions ?? []), ...(n.positions ?? []).filter((p) => !has1.has(p.label))].slice(0, 30), zones: [...(was.zones ?? []), ...(n.zones ?? []).filter((z) => !zs.has(z.part))], lustMult: was.lustMult ?? n.lustMult, by: was.by }; }); await again(); return ok === true; }
      if (k === "out" || k === "in") { const M = await import("./nsfwcard.js"); await M[k === "out" ? "exportNsfw" : "importNsfw"](env, doc); if (k === "in") await again(); return; }
      if (k === "roll") {
        if (doc.id === USER_NSFW_ID) { const [{ rerollUserAdult }, { readSeedOpt }, { normalizeSeedOpt }] = await Promise.all([import("../../../engine/useradult.js"), import("../../../data/adultseed.js"), import("../../../engine/adultseed.js")]), opt = normalizeSeedOpt({ ...(await readSeedOpt(ctx.api)), on: true, desires: true, kinks: true }); await write((g) => { rerollUserAdult(g, doc.title, opt); }); }
        else { const { rerollAdult } = await import("./adultreroll.js"); await rerollAdult(env, doc, null, { pick: { desires: x.want, kinks: x.want, sexual: x.num, lewd: x.lewd }, profile: !!x.profile }); }
        await again(); return;
      }
      if (k === "zones") { const { randomZones } = await import("../../../engine/zonegen.js"); return adWrite(id, (g, d) => { const n = g.nsfw?.[d.id] ?? { sexual: {}, axes: {}, pref: null, positions: [], seduction: null, humor: null, by: "ai", at: new Date().toISOString(), log: [] }; g.nsfw ??= {}; g.nsfw[d.id] = { ...n, zones: randomZones(`${d.id}|${Date.now()}`, { keep: (n.zones ?? []).filter((z) => z.src !== "random"), sex: genderOf(g, d) ?? "f" }), zonesSeeded: true }; }); }
      if (k === "sex") { const { fillSexZones } = await import("../../../data/nsfwturn.js"); return adWrite(id, (g, d) => { const v = x.g === "auto" ? null : x.g; setGender(g, d.id, v, { by: v ? "user" : "story" }); const s = genderOf(g, d); if (s) fillSexZones(g, d.id, s); }); }
      if (k === "cycle-person" && doc.id !== USER_NSFW_ID) {
        const { editCycleDoc } = await import("../../../data/cyclesync.js");
        return adWrite(id, (g, d) => {
          const result = editCycleDoc(g.wiki, d.id, (state) => ({
            ...(state ?? { length: 28, start: "", date: "", conception: "", birth: "" }),
            paused: !!x.off,
          }), { create: !!x.off });
          g.wiki = result.scope;
        });
      }
      if (k === "end") { const [{ editPregnancy }, { editCycleDoc }] = await Promise.all([import("../../../engine/pregedit.js"), import("../../../data/cyclesync.js")]); return adWrite(id, (g, d) => { const fn = (s) => editPregnancy(s, x.how); if (d.id === USER_NSFW_ID) { const n = g.userCycle?.state && fn(g.userCycle.state); if (!n) { if (x.how === "none" && !g.userCycle?.state?.conception) return; throw new Error("바꿀 수 없어요."); } g.userCycle = { ...g.userCycle, state: n }; } else { const r = editCycleDoc(g.wiki, d.id, fn); if (!r.changed.length && x.how !== "none") throw new Error("바꿀 수 없어요."); g.wiki = r.scope; } }); }
    },
    // 앱에 원래 있던 인체 모형을 그대로 꺼내 준다(새로 그리지 않는다). 누르면 원래처럼 단계가 바뀐다
    async figure(id, side) { const env0 = await envOf(), doc = adDoc(env0.folder, id); if (!doc) return null; const { bodyCard, LIFE_CSS } = await import("./lifecards.js"); const box = bodyCard({ ...env0, redraw: () => again().catch(() => {}) }, (_t, kids) => { const w = document.createElement("div"); w.append(...kids.filter(Boolean)); return w; }, doc, { side }); const svg = box?.querySelector?.(".rb-bodymap"); if (!svg) return null; const w = document.createElement("div"), css = document.createElement("style"); css.textContent = (LIFE_CSS.match(/@media \(hover:hover\)\{(?:\.rb-bodymap[^{}]*\{[^{}]*\})+\}|@keyframes rbPulse\{(?:[^{}]*\{[^{}]*\})+\}|\.rb-bodymap[^{}]*\{[^{}]*\}/g) ?? []).join("\n"); w.append(css, svg); return w; },
  };

  // ── 다시 정리: 아직 기억 못 한 답변 + 인물 위키에 못 적은 답변을 한 번에 ──
  const dueOf = (chat, c) => safe(() => ctx.memory?.flow?.runtime?.()?.care?.due?.({ chat, characterIndex: c.ci, chatIndex: c.ti }), 0) || 0;
  let RD = null;   // { phase: "wiki" | "mem", stop }
  const redoPlan = async () => {
    const M = ctx.memory, c = cur0; if (!c || !Number.isInteger(c.ci)) throw new Error("리스에서 채팅을 연 뒤에 해 주세요");
    const [i, g, chat] = await Promise.all([M.store.getIndex(), M.store.getFolder(c.chaId, c.chatId), ctx.api.getChatFromIndex(c.ci, c.ti)]), msgs = chat?.message ?? [], R = { from: 0, to: msgs.length - 1, size: i.settings?.backfillBatch };
    const p = msgs.length && M.runner?.planBackfill ? M.runner.planBackfill(msgs, R, g) : null, h = p && holdOf(i) ? M.runner.planBackfill(msgs, { ...R, holdLast: true }, g) : p;
    return { c, chat, left: p?.todo ?? 0, held: (p?.todo ?? 0) - (h?.todo ?? 0), failed: p?.failed ?? 0, calls: p?.calls ?? 0, wiki: dueOf(chat, c) };
  };
  const redo = {
    plan: redoPlan,
    state: () => { const c = cur0, b = c && bfState(bfKey(c.ci, c.ti)); return b ? { on: true, phase: "mem", n: b.n, t: b.t, stopping: b.stopping, paused: b.paused ? b.reason || "멈췄어요" : "" } : RD ? { on: true, phase: RD.phase, n: 0, t: 0, stopping: RD.stop } : null; },
    watch: (fn) => bfWatch(fn),
    stop: () => { if (RD) RD.stop = true; const c = cur0; if (c) bfState(bfKey(c.ci, c.ti))?.cancel(); },
    resume: () => { const c = cur0; if (c) bfState(bfKey(c.ci, c.ti))?.resume(); },
    async run(tell = () => {}) {
      if (RD) throw new Error("이미 정리하고 있어요"); const my = RD = { phase: "wiki", stop: false };
      try {
        const M = ctx.memory, p = await redoPlan(), { c } = p, key = bfKey(c.ci, c.ti); if (bfState(key)) throw new Error("이미 정리하고 있어요");
        let r = null, why = ""; tell();
        if (p.wiki) await M.flow.runtime().care.retryNow();   // 위키를 먼저: 기억 정리가 위키 기록 결과를 그대로 쓴다
        if (p.left && !my.stop) { my.phase = "mem"; const ctrl = new AbortController(); r = await bfRun(key, ctrl, null, (onProgress, control) => M.runner.backfill(c.ci, c.ti, { from: 0, to: (p.chat.message?.length ?? 1) - 1 }, { signal: ctrl.signal, onProgress, control })); why = r?.reasons?.[0] ?? ""; }
        const q = await redoPlan().catch(() => null), before = p.left + p.wiki, after = q && q.c.chatId === c.chatId ? q.left + q.wiki : (r?.failed?.length ?? 0);
        return { done: Math.max(0, before - after), left: after, stopped: my.stop, why };
      } finally { RD = null; tell(); }
    },
  };

  return {
    adult, redo,
    // 지금 채팅의 기록을 읽는다. 이 기기 저장소가 아니면(BardWiki) null → 화면은 옛 위키로 넘긴다
    async load(c) {
      cur0 = c ?? null; const n = ++seq, M = ctx.memory; if (!c || !M) { cur = f = null; return null; }
      idx = await M.store.getIndex(); if (M.backend(idx.settings).id !== "local") { cur = f = null; return { other: true }; }
      const [g0, chat] = await Promise.all([(M.store.peekFolder ?? M.store.getFolder)(c.chaId, c.chatId), Number.isInteger(c.ci) ? readChat(ctx.api, c.ci, c.ti, { fresh: true }).catch(() => null) : null]); await loadUserName(ctx, { chat });
      if (hintOf.id !== c.chaId) { const ch = Number.isInteger(c.ci) ? await Promise.resolve(ctx.api.getCharacterFromIndex?.(c.ci)).catch(() => null) : null; hintOf = { id: c.chaId, t: [ch?.name, ch?.desc].filter(Boolean).join(" ") }; }   // 날씨 짐작에 쓰는 봇 글(답변 아래 상태창과 같게)
      gaugeDefs = await Promise.resolve(M.gauge?.getDefs?.(c.chaId)).catch(() => []) ?? []; if (n !== seq) return null;
      // 이 채팅의 답변 가운데 몇 개를 기억했나(‘지난 대화 분석’과 같은 계산)
      // 신고 #377: 폴더는 함께 읽는 사본(peekFolder)을 보기만 하고, 정말 다시 그릴 때만 복사한다. 말의 지문도 한 번만 계산해 나눠 쓴다
      const msgs = chat?.message ?? [], at = msgs.length ? indexMessages(msgs) : null, plan = msgs.length ? safe(() => M.runner?.planBackfill(msgs, { from: 0, to: msgs.length - 1, size: idx.settings?.backfillBatch, holdLast: holdOf(idx), index: at }, g0), null) : null; progress({ total: plan ? Math.max(plan.total + (plan.held ?? 0), plan.todo) : 0, left: plan?.todo ?? 0, bad: chat ? dueOf(chat, c) : 0, redo: !!plan });
      AD.chat = chat; if (!g0) { cur = c; none(); return null; }
      const sig = J([c.chaId, c.chatId, g0.updatedAt ?? 0, Object.values(idx.folders ?? {}).find((x) => x?.chaId === c.chaId && x.chatId === c.chatId)?.updatedAt ?? 0, chat?.message?.length ?? 0, userLabel(), gaugeDefs.length]);
      if (sig === lastSig && f && cur?.chatId === c.chatId) { cur = c; return f; } lastSig = sig;   // 그대로면 화면을 다시 그리지 않는다
      const g = structuredClone(g0); dropEmpty(g); if (chat?.message) M.reconcile?.(g, chat.message, at);
      const id = M.flow?.runtime?.()?.wiki?.userIdentity; me = uniq([userLabel(), id?.title, ...(id?.aliases ?? [])]); setUserNsfwNames(me); prep(g); cur = c; f = g; changed(build(g)); return g;
    },
    mark, sync, get times() { return times; },
    async undo() { await chain; const l = last; if (!l || l.chat !== cur?.chatId) throw new Error("되돌릴 것이 없어요."); await store().updateFolder(cur.chaId, cur.chatId, (g) => { if (plain(g) !== l.after) throw new Error("그 사이에 새 기록이 쌓여서 되돌릴 수 없어요."); const r = g.wiki?.revision; for (const k of Object.keys(g)) delete g[k]; Object.assign(g, l.before); if (g.wiki && Number.isFinite(r)) g.wiki = { ...g.wiki, revision: r + 1 }; }); last = null; await again(); },
    get busy() { return busy > 0; }, get folder() { return f; }, who, entry: (id) => E.get(id),
    // 사람 화면을 열 때: 이 사람과 이어진 모두를 채운다(가벼운 채팅은 0.1초 안)
    open(W, id) { const p = W.people.find((x) => x.id === id); if (!f || !p || p.linked) return false; link(W, id); for (const [k, v] of slots(W)) if (!base.has(k)) base.set(k, J(v)); for (const [b, r] of Object.entries(p.rel)) for (const k of Object.keys(RL)) { const q = `${id}>${b}|${k}`; if (!known.has(q)) { note(q, r[k]); if (k === "line") lineBase.set(q, evs(r)); } } return true; },
    // 봇 그림에서 이 사람들의 얼굴을 찾는다(직접 고른 것 먼저). 하나씩 읽어 되는대로 알려 준다
    async faces(got) { const g = f, env = await envOf(), ch0 = env.bot?.character; if (!ch0) return; const [{ charPortrait }, { hiddenNames, loreAndLabels }] = await Promise.all([import("../../../data/charimg.js"), import("../../../engine/altnames.js")]), P = extraOf(g).portrait ?? {}, LL = loreAndLabels(ch0, env.chatItem?.chat); for (const e of [...E.values()].slice(0, 80)) { if (f !== g) return; const chosen = Object.entries(P).find(([k]) => e.names.some((n) => nk(n) === k))?.[1] ?? null, u = await charPortrait(ctx.api, ch0, [...e.names, ...hiddenNames(e.names, LL)], chosen).catch(() => null); if (u) got(e.id, u); } },
    clash: async (id, i, how, x) => { const s = SRC.get(x); if (s) await write((g) => { setConflict(g, s.id, { mode: ["character", "fix", "keep"][how], state: how === 2 ? "done" : "open" }); }); },
    grain: async (off) => { const { drawGrain } = await import("../../../data/grain.js"); const v = off ? null : await drawGrain(ctx.api, { chaId: String(cur.chaId), chatId: cur.chatId, name: [...E.values()].find((e) => !e.me)?.title ?? "", level: "normal", at: f.cursor?.at ?? 0, salt: String(Date.now()) }); await write((g) => { if (off) { if (g.grain) g.grain.off = true; } else g.grain = v; }); await again(); },
    diary: async (id) => { const e = E.get(id); if (!e?.doc) throw new Error("위키 문서가 생기면 쓸 수 있어요."); const { openDiary } = await import("./extracards.js"); await openDiary(Object.assign(Object.create(ctx), { toast: () => {} }), {   // 신고 #335: { ...ctx }로 복사하면 memory(값을 그때그때 읽는 칸)가 빠져 늘 ‘다시 켜지는 중’으로 막혔다
       chaId: cur.chaId, chatId: cur.chatId, ci: cur.ci, doc: e.doc, folder: f }); await again(); },
    cal: async (fn) => { await write((g) => { const x = ex(g), c = calOf(x); fn(c, { nk, mdOf, name: fname, turn: turn(g) }); x.cal = c; }); await again(); },
    again,
    // 기록만 있고 위키 문서가 없는 사람의 문서 만들기
    make: async (id) => { const e = E.get(id); if (!e || e.me) throw new Error("이 인물을 찾지 못했어요."); await write((g) => { prep(g); needDoc(g, e); }); await again(); return e.title; },
    // 앱에 이미 있는 창과 일: 새로 흉내 내지 않고 그대로 연다. 끝나면 다시 읽는다
    async menu() { const env = await envOf(), { peopleMenuItems } = await import("./people.js"); return peopleMenuItems(env, peopleOf(env)).map((x) => ({ label: x.label, run: x.onClick })); },
    async run(k, id, x) {
      const e = E.get(id), env = await envOf(), doc = e?.doc ? env.folder.wiki?.documents?.[e.doc.id] ?? null : null, need = () => { if (!doc) throw new Error("위키 문서가 생기면 쓸 수 있어요."); return doc; };
      if (k === "merge") { const { mergePerson } = await import("./people.js"); await mergePerson(env, { pk: e?.key ?? null, docId: doc?.id ?? null, name: e?.title ?? "" }); }
      else if (k === "send") { const { openMovePerson } = await import("./extracards.js"); await openMovePerson(env, need()); }
      else if (k === "face") { const ch0 = env.bot?.character; if (!ch0) throw new Error("봇 그림을 읽지 못했어요."); const { openPortraitPicker } = await import("./portraitpick.js"), was = Object.entries(extraOf(env.folder).portrait ?? {}).find(([q]) => e.names.some((n) => nk(n) === q))?.[1] ?? null, v = await openPortraitPicker(ctx, ch0, e.names, was); if (!v) return; await write((g) => { const P = (ex(g).portrait ??= {}); for (const n of e.names) delete P[nk(n)]; if (v !== "auto") P[nk(e.title)] = { p: v.p, n: v.n, at: Date.now() }; }); }
      else if (k === "refresh" || k === "command") { const { openAITools } = await import("./aitools.js"); await openAITools(env, need(), env.folder.people?.[e.key] ?? { name: doc.title }, k); }
      else if (k === "edit") { const { openEditAll } = await import("./editall.js"); await openEditAll(ctx, ctx.memory, { chaId: cur.chaId, chatId: cur.chatId }, e ? { person: e.title } : {}); }
      else if (k === "regress") { const { regressFrom } = await import("./people.js"); await regressFrom(env, e?.title ?? null); }
      else if (k === "gauge") { const { openManager } = await import("./gaugeui.js"); await openManager(env); }
      else if (k === "from") { const s = SRC.get(x), at = Array.isArray(s) ? env.folder.scenes?.find((y) => y.id === s.at(-1))?.at : s?.at; if (!Number.isInteger(at)) throw new Error("언제 있었던 일인지 몰라서 여기서 시작할 수 없어요."); const { newChatFrom } = await import("./people.js"); await newChatFrom(env, at); }
      else if (k === "import") { const { openImport } = await import("./aitools.js"); await openImport(env); }
      else if (k === "fill") {
        const { fillPlan, planLine } = await import("../../../engine/peoplegaps.js"), w = env.folder.wiki, all = Object.values(w?.documents ?? {}).filter((d) => d?.type === "Character" && !isMe(d.title)), plan = fillPlan(w, id ? [need()] : all);
        if (!plan.total) { toast("채울 빈칸이 없어요"); return; }
        const L = [...plan.full, ...plan.metricOnly], { confirmDialog } = await import("../../kit.js");
        if (!(await confirmDialog(ctx.win, { title: id ? `AI로 빈칸 채우기, ${doc.title}` : `AI로 빈칸 채우기, ${plan.total}명`, body: `${L.slice(0, 12).map(planLine).join("\n")}${plan.total > 12 ? `\n외 ${plan.total - 12}명` : ""}\n\n이미 있는 글과 성격은 고치지 않아요. AI 호출이 일어나요.`, ok: "채우기 시작" }))) return;
        const { fillEmptyPeople } = await import("./aitools.js"); await fillEmptyPeople(env, plan);
      }
      await again();
    },
    // 옛 인물 화면에서 이 사람을 연다(성인 기록처럼 아직 그쪽에 있는 것)
    old(id, tab) { const e = E.get(id), m = mem(ctx); if (!e) return; const key = e.doc?.id ?? `p:${e.key}`; m.wkSel = key; m.personKey = ""; if (tab) (m.wkTab2 ??= {})[key] = tab; },
  };
}
