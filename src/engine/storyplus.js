// 2.4.0 새 기능 묶음(HandOff/NEWUI-2.4.0.md A·B·C·E·F). 모두 기록기 1단계 줄로 받고(AI 호출 추가 없음) folder.extra.plus에 모은다.
//  A 이야기 뒤에서(뒷이야기) · B 목표 다음 행동·주사위 · C 모순 성격대로 풀기 · E 보강(맞대결·들킴·상한·잠금) · F 사람다움(기분·말과 속·약속·곱씹기·취향·선·피로…)
// 요청에 넣는 글(storySection)은 장면 인물 것만, 정해진 순서로 — 새 항목이 생길 때만 바뀐다. 주사위 줄만 매 턴 다르다(맨 끝에 둔다).
import { DICE_LEVELS } from "./fairplay.js";

const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const text = (v, n = 80) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const clamp = (v, lo, hi) => { const t = String(v ?? "").replace(/[^\d.-]/g, ""); if (!t) return null; const n = Math.round(Number(t)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null; };
const isUser = (s) => /^\{\{user\}\}$/i.test(String(s ?? "").trim());

export const BEHIND_KINDS = Object.freeze({ secret: "비밀", plan: "계획", inner: "속마음", daily: "일상", rumor: "소문" });
export const HIDDEN_KINDS = new Set(["secret", "plan"]);
// 줄 이름은 기존 줄(달력 plan·성인 mood·taste 등)과 겹치지 않게
export const PLUS_KINDS = new Set(["behind", "nextstep", "stepdone", "vs", "revealed", "daymood", "inner", "promise", "brood", "likes", "value"]);
export const PLUS_MAX = { behind: 40, dice: 30, promise: 20, inner: 12, brood: 10, taste: 20 };

// 설정(idx.settings.inject) → 실제 값
export function plusOpts(inj = {}) {
  return {
    behind: ["off", "some", "often"].includes(inj.behind) ? inj.behind : "some",
    behindHint: inj.behindHint === true,
    goalAct: ["off", "weak", "normal", "strong"].includes(inj.goalAct) ? inj.goalAct : "normal",
    dice: inj.dice !== false,
    diceLevel: ["weak", "normal", "strong"].includes(inj.diceLevel) ? inj.diceLevel : "normal",
    conflict: ["character", "fix", "keep", "ask"].includes(inj.conflict) ? inj.conflict : "character",
    human2: inj.human2 !== false,
    arc: inj.arc !== false,
    ripple: inj.ripple !== false,
    routine: inj.routine !== false,
    caps: { goals: clamp(inj.plusCaps?.goals, 0, 6) ?? 2, hints: clamp(inj.plusCaps?.hints, 0, 8) ?? 3, conflicts: clamp(inj.plusCaps?.conflicts, 0, 5) ?? 2 },
  };
}

// 기록기 1단계에 붙일 줄(켠 것만). goalLine: '세계 탭'이 꺼져 목표 줄이 없을 때 목표 줄도 함께
export function plusStage1(o, { goalLine = false } = {}) {
  const L = [];
  if (o.behind !== "off") L.push(`behind|Who|secret, plan, inner, daily or rumor|what they did or thought where {{user}} was absent (short Korean)      ${o.behind === "often" ? "up to 2 per reply when the story allows" : "rarely, at most 1, usually none"}; only what fits the story, never {{user}}`);
  if (o.goalAct !== "off") {
    if (goalLine) L.push("goal|Name|own ongoing aim (short Korean)|progress 0-100|active, done or dropped|kind user, now or long|why (short Korean)");
    L.push("nextstep|Name|their next concrete step toward an active aim (short Korean)|target user or other|difficulty easy, normal, hard or extreme      one per character with an aim");
    L.push("stepdone|Name|done, failed or dropped      only when newest shows that character's step listed in `plans` was carried out, failed or given up; add a nextstep line too only if a new step is clear");
    L.push("vs|NameA|NameB|what they compete over (short Korean)      only when two characters' aims clash");
  }
  if (o.behind !== "off") L.push("revealed|Who|which secret or plan became known (short Korean)      when a hidden thing comes out in the story");
  if (o.human2) {
    L.push("daymood|Name|today's mood (one Korean word)|cause (short Korean)|tired 0-10");
    L.push("inner|Name|what they said|what they really meant (short Korean)      only when words and feelings clearly differ");
    L.push("promise|From|To|what was promised (short Korean)|open, kept or broken");
    L.push("brood|Name|what they keep thinking about (short Korean)|how they now read it (short Korean)");
    L.push("likes|Name|like or dislike|thing|why (short Korean)      only new or changed tastes");
    L.push("value|Name|a line they never cross or something they won't give up (short Korean)");
  }
  return L.length ? "\n\nNew Dusk lines (only when newest clearly shows it, usually none):\n" + L.join("\n") : "";
}

// 한 줄 → 보고. who(이름 맞추기)
export function plusFrom(f, who) {
  const tag = String(f[0] ?? "").toLowerCase();
  if (!PLUS_KINDS.has(tag)) return null;
  const n1 = who(f[1]);
  if (tag === "behind") { const k = Object.keys(BEHIND_KINDS).find((x) => String(f[2] ?? "").toLowerCase().includes(x)) ?? "daily"; return n1 && !isUser(n1) && f[3] ? { kind: "behind", name: n1, type: k, what: text(f[3], 100) } : null; }
  if (tag === "nextstep") return n1 && !isUser(n1) && f[2] ? { kind: "nextstep", name: n1, step: text(f[2], 80), target: /user/i.test(f[3] ?? "") ? "user" : "other", diff: ["easy", "normal", "hard", "extreme"].find((d) => String(f[4] ?? "").toLowerCase().includes(d)) ?? "normal" } : null;
  if (tag === "stepdone") return n1 && !isUser(n1) ? { kind: "stepdone", name: n1, how: /fail|실패/i.test(f[2] ?? "") ? "failed" : /drop|give|gave|포기/i.test(f[2] ?? "") ? "dropped" : "done" } : null;
  if (tag === "vs") { const b = who(f[2]); return n1 && b && n1 !== b && !isUser(n1) && !isUser(b) ? { kind: "vs", a: n1, b, over: text(f[3], 60) } : null; }
  if (tag === "revealed") return n1 && f[2] ? { kind: "revealed", name: n1, what: text(f[2], 80) } : null;
  if (tag === "daymood") return n1 && !isUser(n1) && f[2] ? { kind: "daymood", name: n1, mood: text(f[2], 12), cause: text(f[3], 50), tired: clamp(f[4], 0, 10) } : null;
  if (tag === "inner") return n1 && !isUser(n1) && f[2] && f[3] ? { kind: "inner", name: n1, said: text(f[2], 60), meant: text(f[3], 60) } : null;
  if (tag === "promise") { const to = who(f[2]); return n1 && to && f[3] ? { kind: "promise", from: n1, to, what: text(f[3], 60), state: /kept|지킴/i.test(f[4] ?? "") ? "kept" : /broke|어김/i.test(f[4] ?? "") ? "broken" : "open" } : null; }
  if (tag === "brood") return n1 && !isUser(n1) && f[2] ? { kind: "brood", name: n1, about: text(f[2], 60), read: text(f[3], 60) } : null;
  if (tag === "likes") return n1 && !isUser(n1) && f[3] ? { kind: "likes", name: n1, like: !/dis|싫/i.test(f[2] ?? ""), thing: text(f[3], 30), why: text(f[4], 50) } : null;
  if (tag === "value") return n1 && !isUser(n1) && f[2] ? { kind: "value", name: n1, line: text(f[2], 60) } : null;
  return null;
}

export function plusOf(e) {
  const p = e.plus && typeof e.plus === "object" ? e.plus : (e.plus = {});
  p.behind ??= []; p.plans ??= {}; p.vs ??= []; p.dice ??= []; p.mood ??= {}; p.inner ??= []; p.promises ??= []; p.brood ??= {}; p.taste ??= []; p.values ??= {}; p.conflicts ??= {};
  return p;
}
// 12-27 사용자 제보: '곧 하려는 일'이 이뤄져도 안 사라졌다 — 새 계획이 덮을 때만 바뀌고 지우는 길이 없어서, 끝난 일을 매 턴 요청에 넣고 주사위도 다시 굴렸다
//   → ① 기록기가 끝났다고 알리면(stepdone) ② 그 인물의 목표가 모두 끝났으면 ③ 주사위로 성공한 답변이 기록됐는데 새 계획이 없으면 ④ 오래 새로 안 나왔으면 치운다. 잠근 것은 그대로
export const PLAN_STALE = 40;   // 메시지 수(내 말 포함, 약 20번 주고받기). '곧' 하려는 일이라 이보다 오래 그대로면 지난 일로 본다
const stale = (x, turn) => !x?.lock && !x?.user && Number.isInteger(x?.at) && turn - x.at > PLAN_STALE;
export const livePlan = (x, turn = 0) => !!x?.step && !stale(x, turn);
export const livePlans = (p, turn = 0) => Object.values(p?.plans ?? {}).filter((x) => livePlan(x, turn));
const liveVs = (p, turn) => (p?.vs ?? []).filter((v) => !stale(v, turn));
// 기록기에 알려 줄 지금 계획(이번 글에 이름이 나온 인물만)
export const plansFor = (f, names = [], turn = f?.cursor?.at ?? 0) => { const on = new Set(names.map(nk)); return livePlans(f?.extra?.plus, turn).filter((x) => on.has(nk(x.name))).map((x) => ({ name: x.name, step: x.step })); };
export function settlePlans(e, reports, { turn = 0 } = {}) {
  const p = plusOf(e), changed = [], fresh = new Set(reports.filter((r) => r.kind === "nextstep").map((r) => nk(r.name)));
  for (const [k, x] of Object.entries(p.plans)) {
    if (x?.lock || fresh.has(nk(x?.name))) continue;
    const goals = Object.values(e.goals ?? {}).find((y) => nk(y?.name) === nk(x?.name))?.list ?? [];
    const closed = goals.length > 0 && goals.every((y) => (y.status ?? "active") !== "active") && Math.max(...goals.map((y) => y.ended ?? y.at ?? -1)) >= (x.at ?? 0);
    // 굴린 주사위(d.reply = 그 결과가 담길 답변 자리). 그 답변이 기록된 뒤에만 끝난 것으로 본다
    const won = p.dice.some((d) => !d.vs && nk(d.name) === nk(x.name) && d.step === x.step && d.ok === "success" && d.turn >= (x.at ?? 0) && turn >= (d.reply ?? d.turn + 4));
    if (closed || won || stale(x, turn)) { delete p.plans[k]; changed.push(`다음 행동 ${x.name}: ${x.step} → ${closed ? "목표가 끝남" : won ? "해냄" : "지난 일"}`); }
  }
  p.vs = liveVs(p, turn);
  return changed;
}
const push = (arr, x, max) => { arr.push(x); while (arr.length > max) arr.shift(); };
const same = (a, b) => { const x = nk(a), y = nk(b); return x === y || (x.length >= 4 && (x.includes(y) || y.includes(x))); };

// 보고 반영(e = extraOf(f)). 반환: 바뀐 글 목록. 피로가 8 이상이면 상태이상 '탈진'을 걸어 준다(F-13)
export function applyPlus(e, reports, { turn = 0, when = "" } = {}) {
  const p = plusOf(e), changed = [], moved = new Set(reports.filter((r) => r.kind === "nextstep" && !same(r.step, p.plans[nk(r.name)]?.step)).map((r) => nk(r.name)));   // moved: 끝났다는 보고와 함께 새 계획이 온 인물
  reports = reports.filter((r) => !(r.kind === "nextstep" && !moved.has(nk(r.name)) && reports.some((x) => x.kind === "stepdone" && nk(x.name) === nk(r.name))));   // 끝났다면서 같은 계획을 다시 적으면 끝난 것이 맞다
  for (const r of reports) {
    if (r.kind === "stepdone") {
      const o = p.plans[nk(r.name)]; if (!o || o.lock || moved.has(nk(r.name))) continue;
      delete p.plans[nk(r.name)]; changed.push(`다음 행동 ${o.name}: ${o.step} → ${{ done: "해냄", failed: "실패", dropped: "그만둠" }[r.how]}`);
    } else if (r.kind === "behind") {
      if (p.behind.some((b) => nk(b.name) === nk(r.name) && same(b.what, r.what))) continue;
      push(p.behind, { id: `bh${turn}_${p.behind.length}_${nk(r.what).slice(0, 6)}`, name: r.name, type: r.type, what: r.what, hidden: HIDDEN_KINDS.has(r.type), at: turn, when }, PLUS_MAX.behind);
      changed.push(`뒷이야기 ${r.name}: ${r.what}`);
    } else if (r.kind === "nextstep") {
      const o = p.plans[nk(r.name)];
      if (o?.lock) continue;
      p.plans[nk(r.name)] = { name: r.name, step: r.step, target: r.target, diff: r.diff, at: turn };
      if (!o || o.step !== r.step) changed.push(`다음 행동 ${r.name}: ${r.step}`);
    } else if (r.kind === "vs") {
      const had = p.vs.find((v) => [v.a, v.b].map(nk).sort().join() === [r.a, r.b].map(nk).sort().join() && same(v.over, r.over));
      if (had) had.at = Math.max(had.at ?? 0, turn); else { push(p.vs, { a: r.a, b: r.b, over: r.over, at: turn }, 10); changed.push(`맞섬 ${r.a}↔${r.b}`); }
    } else if (r.kind === "revealed") {
      const hit = [...p.behind].reverse().find((b) => b.hidden && nk(b.name) === nk(r.name) && (same(b.what, r.what) || nk(r.what).length < 4));
      if (hit) { hit.hidden = false; hit.revealed = turn; hit.hint = false; changed.push(`들킴 ${r.name}: ${hit.what}`); }
    } else if (r.kind === "daymood") {
      const o = p.mood[nk(r.name)] ?? {};
      const tired = r.tired ?? o.tired ?? 0;
      p.mood[nk(r.name)] = { name: r.name, mood: r.mood || o.mood || "", cause: r.cause || o.cause || "", tired, at: turn, when };
      if (tired >= 8 && !(e.status ?? []).some((s) => nk(s.name) === nk(r.name) && /탈진|과로|몸살/.test(s.effect))) { (e.status ??= []).push({ name: r.name, effect: "탈진", lv: tired >= 10 ? 3 : 2, days: 2, at: turn, when, from: "tired" }); changed.push(`상태이상 ${r.name}: 탈진(피로 ${tired})`); }
      if (r.mood && r.mood !== o.mood) changed.push(`기분 ${r.name}: ${r.mood}`);
    } else if (r.kind === "inner") { push(p.inner, { name: r.name, said: r.said, meant: r.meant, at: turn }, PLUS_MAX.inner); changed.push(`말과 속 ${r.name}`); }
    else if (r.kind === "promise") {
      const o = p.promises.find((x) => nk(x.from) === nk(r.from) && nk(x.to) === nk(r.to) && same(x.what, r.what));
      if (o) { if (o.state !== r.state) { o.state = r.state; o.at = turn; changed.push(`약속 ${r.from}→${r.to}: ${r.state}`); } }
      else { push(p.promises, { from: r.from, to: r.to, what: r.what, state: r.state, first: turn, at: turn, when }, PLUS_MAX.promise); changed.push(`약속 ${r.from}→${r.to}: ${r.what}`); }
    } else if (r.kind === "brood") { p.brood[nk(r.name)] = { name: r.name, about: r.about, read: r.read, at: turn }; changed.push(`곱씹기 ${r.name}`); }
    else if (r.kind === "likes") {
      const i = p.taste.findIndex((x) => nk(x.name) === nk(r.name) && same(x.thing, r.thing));
      const was = i >= 0 ? p.taste[i] : null;
      if (was && was.like === r.like) continue;
      const row = { name: r.name, like: r.like, thing: r.thing, why: r.why, at: turn, ...(was ? { was: was.like } : {}) };
      if (i >= 0) p.taste[i] = row; else push(p.taste, row, PLUS_MAX.taste);
      changed.push(`취향 ${r.name}: ${r.thing} ${r.like ? "좋아함" : "싫어함"}`);
    } else if (r.kind === "value") {
      const list = (p.values[nk(r.name)] ??= { name: r.name, lines: [] }).lines;
      if (!list.some((x) => same(x, r.line))) { list.push(r.line); while (list.length > 3) list.shift(); changed.push(`선 ${r.name}: ${r.line}`); }
    }
  }
  return changed;
}

// 주사위: 유저와 상관없는 다음 행동만(유저가 상대인 행동은 굴리지 않는다 — 관계·페르소나로 AI가 정한다). rng는 턴마다 같은 값이 나오게 넘긴다
export function rollPlans(p, present, { level = "normal", rng = Math.random, turn = 0 } = {}) {
  const cuts = DICE_LEVELS[level] ?? DICE_LEVELS.normal, here = new Set(present.map(nk)), out = [];
  for (const pl of livePlans(p, turn)) {
    if (!here.has(nk(pl.name)) || pl.target === "user") continue;
    const roll = 1 + Math.floor(rng() * 100), cut = cuts[pl.diff] ?? cuts.normal;
    out.push({ name: pl.name, step: pl.step, diff: pl.diff, roll, cut, ok: roll >= cut ? (roll >= cut + 25 ? "success" : "partial") : "fail", turn });
  }
  // 맞대결: 둘 다 장면에 있으면 각자 굴려 큰 쪽이 이김(E-1)
  for (const v of liveVs(p, turn)) {
    if (!here.has(nk(v.a)) || !here.has(nk(v.b))) continue;
    const ra = 1 + Math.floor(rng() * 100), rb = 1 + Math.floor(rng() * 100);
    out.push({ vs: true, a: v.a, b: v.b, over: v.over, ra, rb, win: ra === rb ? "" : ra > rb ? v.a : v.b, turn });
  }
  return out;
}
const OUT = { success: "succeeds", partial: "partly succeeds", fail: "fails" };
const DIR = { weak: "Characters lean toward their aims when it fits the moment.", normal: "Characters actively pursue their aims on their own initiative.", strong: "Characters drive the story toward their aims; they rarely wait for {{user}}." };

export const PLUS_TITLE = "[Dusk Story — offscreen lives, aims, contradictions; use naturally, never list them]";
// 요청에 넣는 글. present: 장면 인물, conflicts: memorytrust 판정(모순) 목록 [{person, a, b, id}], rng: 턴 고정 난수
export function storySection(f, o, { present = [], turn = 0, rng = Math.random, conflicts = [] } = {}) {
  const e = f?.extra ?? {}, p = e.plus ?? {}, here = new Set(present.map(nk)), L = [];
  const on = (n) => here.has(nk(n));
  // B 목표대로 움직이기: 지침 한 줄 + 장면 인물의 다음 행동(바뀔 때만 글이 바뀜)
  if (o.goalAct !== "off") {
    const plans = livePlans(p, turn).filter((x) => on(x.name)).slice(0, o.caps.goals);
    if (plans.length) {
      L.push(`- ${DIR[o.goalAct] ?? DIR.normal}`);
      for (const x of plans) L.push(`- ${x.name} intends: ${x.step}${x.target === "user" ? " (aimed at {{user}}: if {{user}}'s input settles it, follow that; otherwise decide the result from their relationship, trust, expectations and {{user}}'s persona — no dice)" : ""}`);
    }
  }
  // A 뒷이야기 복선: '복선으로' 켠 것(또는 설정 '복선 넣기')만, 유저가 모르는 것도 인물은 안다
  if (o.behind !== "off") {   // 설정 '복선 넣기'를 켜면 전부(끈 것 빼고), 끄면 화면에서 '복선으로' 켠 것만
    const hints = (p.behind ?? []).filter((b) => (o.behindHint ? b.hint !== false : b.hint === true) && !b.revealed && on(b.name)).slice(-o.caps.hints);
    if (hints.length) L.push(`- Offscreen (the characters know; {{user}} may not — foreshadow subtly, don't reveal outright): ${hints.map((b) => `${b.name} — ${b.what}`).join("; ")}`);
  }
  // E/F 비밀의 무게: 오래 숨긴 비밀은 불안·말실수
  const old = (p.behind ?? []).filter((b) => b.hidden && !b.revealed && on(b.name) && turn - (b.at ?? turn) >= 20).slice(-2);
  if (old.length) L.push(`- Long-kept secrets weigh on ${[...new Set(old.map((b) => b.name))].join(", ")}: a little nervous, small slips are possible.`);
  // C 모순: 성격대로 이야기 안에서 풀기(기본) / 그냥 두기·고치기·묻기는 넣지 않음
  if (o.conflict === "character") {
    const cs = conflicts.filter((c) => on(c.person) && (p.conflicts?.[c.id]?.state ?? "open") !== "done" && (p.conflicts?.[c.id]?.mode ?? "character") === "character").slice(0, o.caps.conflicts);
    for (const c of cs) L.push(`- Contradiction for ${c.person}: earlier "${text(c.a, 60)}", now "${text(c.b, 60)}". Resolve it in-story in character (a lie, a misremembering, a change of heart) — don't ignore it or silently rewrite.`);
  }
  // F 사람다움
  if (o.human2) {
    for (const m of Object.values(p.mood ?? {})) if (on(m.name) && (m.mood || m.tired >= 6) && turn - (m.at ?? 0) <= 12) L.push(`- ${m.name} today: ${[m.mood, m.cause && `(${m.cause})`, m.tired >= 6 ? `tired ${m.tired}/10` : ""].filter(Boolean).join(" ")}`);
    const inner = (p.inner ?? []).filter((x) => on(x.name)).slice(-2);
    if (inner.length) L.push(`- Words vs feelings: ${inner.map((x) => `${x.name} said "${x.said}" but means "${x.meant}"`).join("; ")}`);
    const pr = (p.promises ?? []).filter((x) => x.state !== "kept" && (on(x.from) || on(x.to))).slice(-3);
    if (pr.length) L.push(`- Promises: ${pr.map((x) => `${x.from} → ${x.to}: ${x.what}${x.state === "broken" ? " (broken — it stings; they may bring it up)" : ""}`).join("; ")}`);
    for (const b of Object.values(p.brood ?? {})) if (on(b.name) && turn - (b.at ?? 0) <= 30) L.push(`- ${b.name} keeps turning over: ${b.about}${b.read ? ` (now reads it as: ${b.read})` : ""}`);
    for (const v of Object.values(p.values ?? {})) if (on(v.name) && v.lines?.length) L.push(`- ${v.name} won't cross: ${v.lines.join("; ")}`);
    const tastes = (p.taste ?? []).filter((x) => on(x.name)).slice(-4);
    if (tastes.length) L.push(`- Tastes: ${tastes.map((x) => `${x.name} ${x.like ? "likes" : "dislikes"} ${x.thing}`).join("; ")}`);
    if (present.filter((n) => !isUser(n)).length >= 2) L.push("- With others around, characters keep their public face; they open up more when alone with {{user}}.");
  }
  // 주사위(매 턴 바뀜 → 맨 끝)
  let dice = [];
  if (o.goalAct !== "off" && o.dice) {
    dice = rollPlans(p, present, { level: o.diceLevel, rng, turn });
    if (dice.length) L.push(`- Dice for characters' own actions this turn (code-rolled; follow them, never mention numbers): ${dice.map((d) => d.vs ? `${d.a} vs ${d.b} over ${d.over}: ${d.win ? `${d.win} wins` : "a tie"}` : `${d.name} — ${d.step}: ${OUT[d.ok]}`).join("; ")}`);
  }
  if (!L.length) return { text: "", dice };
  const out = [PLUS_TITLE, ...L].join("\n");
  return { text: out.length > 1400 ? out.slice(0, 1397) + "…" : out, dice };
}

// C 모순 목록: memorytrust가 'contradiction'으로 끝낸 기록 쌍(옛 기록 ↔ 새 기록). 최근 turns 안의 것만
export function contradictionsOf(folder, { turn = 0, within = 40 } = {}) {
  const out = [];
  for (const p of Object.values(folder?.people ?? {})) {
    const recs = p?.records ?? [], byId = new Map(recs.map((r) => [r.id, r]));
    for (const r of recs) {
      if (r.orphan || r.inv?.why !== "contradiction") continue;
      const o = byId.get(r.inv.by); if (!o || o.orphan) continue;
      const [old, nw] = (r.at ?? 0) <= (o.at ?? 0) ? [r, o] : [o, r];
      const at = Math.max(old.at ?? 0, nw.at ?? 0);
      if (turn && turn - at > within) continue;
      out.push({ id: `${old.id}~${nw.id}`, person: p.name, a: old.act, b: nw.act, at, kept: r === old ? "new" : "old" });
    }
  }
  return out.sort((x, y) => y.at - x.at);
}
// 화면에서 고른 처리 방식(카드마다): character | fix | keep | ask, 상태 open | done
export function setConflict(folder, id, patch) {
  folder.extra ??= {}; const p = plusOf(folder.extra);
  p.conflicts[id] = { ...(p.conflicts[id] ?? {}), ...patch, at_ms: Date.now() };
}
