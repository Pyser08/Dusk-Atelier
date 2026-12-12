// 사건이 사람을 바꾸는 엔진(순수, 호출 추가 없음 — 기록기 1단계 줄로 받는다). 저장: folder.arc = { p: { 이름키: { name, set:[…], turn:[…] } } }
//  ① 좌절 반응: 크게 지거나 들킨 인물이 '겁먹음' 하나로 굳지 않게, 성격·감정으로 대응 방식을 정해 저장한다. 목표는 두고 방법만 바뀐다.
//  ② 전환점: 큰 사건 뒤의 성격 변화를 '전 → 지금 · 이유 · 남은 옛 모습'으로. 보통은 여러 장면에 걸쳐, 결정적 사건은 바로 굳는다.
//  ③ 화면 밖 계획: 장면에 없는 적대 인물 한 명의 움직임. 턴 번호로만 계산하고(저장 없음) 흔적은 가끔만 보인다.
// folder.arc는 bodysnap이 함께 되돌린다(리롤·삭제).
import { effectiveTags } from "./memoryhuman.js";
import { currentState, isGoneState } from "./memorytrust.js";

const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const text = (v, n = 80) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : d);
const isUser = (s) => /^\{\{user\}\}$|^user$|^유저$/i.test(String(s ?? "").trim());
const hash = (str) => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
const unit = (s) => hash(s) / 4294967296;

export const ARC_KINDS = new Set(["setback", "turning"]);
export const SET_MAX = 4, TURN_MAX = 4, SETTLE_GAP = 4, SETTLE_N = 3;
export const REGROUP_AT = 6, SET_FADE = 120, DROP_GUARD = 30, DROP_AGAIN = 8, OFF_STEP = 8, OFF_SHOW = 2;
export const REACT_LABEL = Object.freeze({ revenge: "되갚으려 함", replan: "숨어서 다시 계획", feign: "굴복한 척", obsess: "집착이 깊어짐", avoid: "정면은 피하고 돌아감", broken: "정말 꺾임" });
export const STAGE_LABEL = Object.freeze({ crack: "금이 감", shift: "달라지는 중", settled: "굳어짐" });

// 기록기 1단계 줄
export const ARC_STAGE1 = [
  "setback|Name|by whom|what they lost or how they were beaten (short Korean)|1-3 (3 = crushing)|fighting, hiding, submitting, broken or unclear|exact quote      a character (never {{user}}) is clearly defeated, exposed, humiliated, loses something vital (power, position, followers, home), or lays down their life's aim in newest. Not for games, teasing or small slips. broken ONLY when they truly give up for good; fear, pain, begging or retreat is not broken",
  "turning|Name|what happened (short Korean)|personality before (short Korean)|personality now (short Korean)|what stays of the old self (short Korean)|slow or now|exact quote      an event is really changing who this character is, not a passing mood. now = newest shows the change already complete (awakening, corruption, breakdown, a transformation the lorebook sets for this event); otherwise slow. Repeat the line with the same wording when newest shows the same change again",
  "Check every reply for these two: when such an event happens, its line is required even if scene, state or who lines already mention it (one event may need both lines).",
  "For goal lines: losing, being hurt or afraid is NOT dropped. Use dropped only when newest shows them giving the aim up by their own decision.",
].join("\n");

export function arcFrom(f, who) {
  const tag = String(f[0] ?? "").toLowerCase(), name = who(f[1]);
  if (!ARC_KINDS.has(tag) || !name || isUser(name)) return null;
  if (tag === "setback") return f[3] ? { kind: "setback", name, by: who(f[2]) || text(f[2], 30), what: text(f[3], 60), lv: Math.max(1, Math.min(3, Math.round(num(f[4], 2)))), shown: ["fighting", "hiding", "submitting", "broken"].find((x) => String(f[5] ?? "").toLowerCase().includes(x)) ?? "", q: text(f[6], 300) } : null;
  return f[4] ? { kind: "turning", name, what: text(f[2], 60), from: text(f[3], 50), to: text(f[4], 60), left: text(f[5], 50), now: /now|바로|즉시/i.test(f[6] ?? ""), q: text(f[7], 300) } : null;
}

export function arcOf(f) { const a = f.arc && typeof f.arc === "object" ? f.arc : (f.arc = {}); a.p ??= {}; return a; }
const docOf = (f, name) => Object.values(f?.wiki?.documents ?? {}).find((d) => d?.type === "Character" && [d.title, ...(d.aliases ?? [])].some((n) => nk(n) === nk(name)));
const namesOf = (f, name) => { const d = docOf(f, name); return new Set([name, d?.title, ...(d?.aliases ?? [])].filter(Boolean).map(nk)); };
const axesOf = (f, name) => { const d = docOf(f, name); return (d && f?.wiki?.people?.profiles?.[d.id]?.axes) || {}; };
const personOf = (f, name) => { const ns = namesOf(f, name); return Object.values(f?.people ?? {}).find((p) => [p?.name, ...(p?.aliases ?? [])].some((n) => ns.has(nk(n)))); };
export function entryOf(f, name) { const ns = namesOf(f, name); return Object.values(f?.arc?.p ?? {}).find((x) => ns.has(nk(x.name))) ?? null; }
// 상대(없으면 아무나)에게 품은 감정 중 가장 센 값
function feelOf(f, name, to, now) {
  const ns = namesOf(f, name), ts = to ? namesOf(f, to) : null, out = { fear: 0, hostility: 0 };
  for (const p of Object.values(f?.emo ?? {})) { if (!ns.has(nk(p.from)) || (ts && !ts.has(nk(p.to)))) continue; const t = effectiveTags(p, now); out.fear = Math.max(out.fear, t.fear ?? 0); out.hostility = Math.max(out.hostility, t.hostility ?? 0); }
  return out;
}

// 대응 방식: 성향 축(0~100) + 감정(0~10) + 판마다 다른 씨앗. 정말 꺾이는 건 본문이 그렇게 보여 줬을 때만.
export function reactionOf({ axes = {}, fear = 0, hostility = 0, lv = 2, shown = "" } = {}, seed = "") {
  if (shown === "broken") return "broken";
  const a = (k) => num(axes[k], 50), imp = a("impulsivity"), per = a("relationshipPersistence"), gua = a("guardedness"), dir = a("expressionDirectness"), emo = a("emotionalExpressiveness"), ini = a("relationalInitiative"), self = a("selfAssurance");
  const w = {
    revenge: (imp + dir + self) / 3 + hostility * 4 + (shown === "fighting" ? 25 : 0),
    replan: (100 - imp + gua + per) / 3 + hostility * 2 + (shown === "hiding" ? 20 : 0),
    feign: (200 - dir - emo + gua) / 3 + fear * 2 + (shown === "submitting" ? 30 : 0),
    obsess: (per + ini + emo) / 3 + hostility * 1.5 + (lv >= 3 ? 8 : 0),
    avoid: (300 - self - ini - dir) / 3 + fear * 2.5 - hostility * 2,
  };
  return Object.entries(w).map(([k, v]) => [k, v * (0.75 + 0.5 * unit(`${seed}|${k}`))]).sort((x, y) => y[1] - x[1])[0][0];
}
const same = (a, b) => { const x = nk(a), y = nk(b); return !!x && (x === y || (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x)))); };
export const stageOf = (t) => (t.now || (t.n ?? 1) >= SETTLE_N ? "settled" : (t.n ?? 1) >= 2 ? "shift" : "crack");

// 보고 반영. 반환: 바뀐 글 목록
export function applyArc(f, reports, { turn = 0 } = {}) {
  const changed = [];
  for (const r of reports ?? []) {
    if (!ARC_KINDS.has(r.kind)) continue;
    const a = arcOf(f), e = entryOf(f, r.name) ?? (a.p[nk(r.name)] = { name: r.name, set: [], turn: [] });
    if (r.kind === "setback") {
      const last = e.set.at(-1);
      // 꺾임은 한 줄만 믿지 않는다(목숨을 구걸한 장면을 꺾임으로 적는 일이 8번 중 2번): 같은 응답에 성격 변화·목표 포기가 있거나, 뒤 응답에서 또 꺾임으로 적힐 때만
      const firm = r.shown === "broken" && (reports.some((x) => nk(x.name) === nk(r.name) && (x.kind === "turning" || (x.kind === "goal" && x.status === "dropped"))) || (last?.brk != null && turn - last.brk >= 2));
      const shown = r.shown === "broken" && !firm ? "submitting" : r.shown;
      if (last && turn - last.at < REGROUP_AT && (same(last.what, r.what) || nk(last.by) === nk(r.by))) {   // 이어지는 같은 패배는 한 번으로
        last.lv = Math.max(last.lv, r.lv); if (r.shown === "broken") last.brk ??= turn; if (firm && last.react !== "broken") { last.react = "broken"; changed.push(`좌절 ${r.name}: ${REACT_LABEL.broken}`); } continue;
      }
      const feel = feelOf(f, r.name, r.by, turn), react = reactionOf({ axes: axesOf(f, r.name), ...feel, lv: r.lv, shown }, `${f.grain?.seed ?? f.chatId ?? ""}|${nk(r.name)}|${turn}`);
      e.set.push({ by: r.by, what: r.what, lv: r.lv, react, at: turn, ...(r.shown === "broken" ? { brk: turn } : {}) }); e.set = e.set.slice(-SET_MAX);
      changed.push(`좌절 ${r.name}: ${r.what} → ${REACT_LABEL[react]}`);
    } else {
      const o = e.turn.find((t) => same(t.to, r.to) || (same(t.what, r.what) && turn - t.at < 40));
      if (o) { if (o.lock) continue; const was = stageOf(o); if (turn - o.at >= SETTLE_GAP) { o.n = (o.n ?? 1) + 1; o.at = turn; } if (r.now) o.now = true; if (r.left && !o.left) o.left = r.left; if (stageOf(o) !== was) changed.push(`전환점 ${r.name}: ${o.to} (${STAGE_LABEL[stageOf(o)]})`); continue; }
      const t = { what: r.what, from: r.from, to: r.to, left: r.left, n: 1, first: turn, at: turn, ...(r.now ? { now: true } : {}) };
      e.turn.push(t); e.turn = e.turn.slice(-TURN_MAX); changed.push(`전환점 ${r.name}: ${r.to} (${STAGE_LABEL[stageOf(t)]})`);
    }
  }
  return changed;
}
// 진 직후의 '목표 포기' 보고는 한 번 보류한다(정말 꺾였거나, 한참 뒤에도 또 포기로 적히면 받아들임). g: 저장된 목표 → 보류면 true
export function holdDrop(f, name, g, turn) {
  const s = entryOf(f, name)?.set?.at(-1);
  if (!s || s.react === "broken" || turn - s.at > DROP_GUARD) return false;
  if (g.dropAsk != null && turn - g.dropAsk >= DROP_AGAIN) return false;
  g.dropAsk ??= turn; return true;
}

const PLAN = {
  revenge: "wants to strike back; picks a moment and a weak point instead of repeating the move that failed",
  replan: "pulls back out of sight, studies why it failed, gathers people, money or leverage, and tries a different method",
  feign: "acts beaten and cooperative on the surface while quietly keeping the aim and collecting information; small slips only",
  obsess: "cannot let it go; circles back to the one who beat them, watching, testing, needing to settle it",
  avoid: "avoids facing them head-on and works through others, rumors or a side route; pride still stings",
  broken: "has truly given the aim up; the change shows in smaller words, lost habits and what they no longer reach for",
};
export const ARC_TITLE = "[Dusk Turning points — what events did to them; show through choices and behavior, never state it]";
// 장면 인물: 좌절 대응(최근 것 하나). 성격 변화는 coreSection이 성격 줄 옆에 붙인다(옛 성격 줄과 어긋나지 않게)
export function setbackLines(f, present = [], turn = 0, { max = 2 } = {}) {
  const out = [], done = new Set();
  for (const n of present) {
    const e = entryOf(f, n), s = e?.set?.at(-1); if (!s || done.has(e) || turn - s.at > SET_FADE) continue; done.add(e);
    if (s.react === "broken") out.push(`- ${e.name}, after defeat: (${s.what}) ${PLAN.broken}.`);
    else if (turn - s.at < REGROUP_AT) out.push(`- ${e.name}, after defeat: (${s.what}, just now) shock, pain or fear may show right now, but the aim is not gone. Already leaning toward this: ${PLAN[s.react]}.`);
    else out.push(`- ${e.name}, after defeat: (${s.what}) ${PLAN[s.react]}. Wariness changes the method, not the aim; not cowering in every scene.`);
    if (out.length >= max) break;
  }
  return out;
}
// 이름표(…, after defeat: · Offscreen, …:)는 늘 같게 둔다 — 이어붙이기에서 앞에 보낸 줄이 요청에 남아, 같은 이름표의 새 줄이 앞 줄을 대신해야 한다
// 성격 줄 옆에 붙일 변화(최근 2개). 금만 간 변화는 '가끔 새어 나옴'으로만.
export function changeOf(f, name) {
  const list = (entryOf(f, name)?.turn ?? []).slice(-2); if (!list.length) return "";
  return list.map((t) => { const st = stageOf(t), was = t.from ? `${t.from} → ${t.to}` : t.to, left = t.left ? `; still keeps: ${t.left}` : "";
    return st === "settled" ? `CHANGED (${t.what}): ${was}${left}` : st === "shift" ? `CHANGING (${t.what}): ${was}, uneven, with relapses${left}` : `CRACKED (${t.what}): mostly as before, but "${t.to}" slips out now and then`; }).join(" / ");
}

// 화면 밖: 장면에 없는 적대 인물 한 명. 물러난 뒤 OFF_STEP 메시지마다 한 단계, 단계가 바뀐 직후 OFF_SHOW 메시지 동안만 글을 넣는다(늘 붙으면 매 턴 흔적이 나온다)
const OFF = [null,
  "is regrouping out of sight. At most a faint, easily missed sign (a question asked around, someone looking away).",
  "has begun moving. One indirect trace may reach the scene: a missing item, a changed attitude, a rumor. Nobody knows who is behind it.",
  "is closing in. One concrete consequence lands on {{user}}'s side or someone nearby, through a proxy or circumstance.",
  "is ready. They may act openly or appear in person when the scene leaves room for it."];
export function offscreenPlan(f, present = [], turn = 0, { recent = "" } = {}) {
  const here = new Set(present.map(nk)), low = nk(recent), cands = [];
  const names = new Set([...Object.values(f?.arc?.p ?? {}).map((x) => x.name), ...Object.values(f?.extra?.goals ?? {}).map((x) => x.name)]);
  const seen = new Set();
  for (const name of names) {
    const ns = namesOf(f, name), id = [...ns].sort()[0]; if (seen.has(id) || isUser(name)) continue; seen.add(id);
    if ([...ns].some((n) => here.has(n) || (n.length >= 2 && low.includes(n)))) continue;
    if (isGoneStateHard(currentState(personOf(f, name))?.v)) continue;
    const s = entryOf(f, name)?.set?.at(-1); if (s?.react === "broken") continue;
    const list = Object.values(f?.extra?.goals ?? {}).filter((g) => ns.has(nk(g.name))).flatMap((g) => g.list ?? []), goal = list.filter((g) => g.status === "active").at(-1);
    const host = feelOf(f, name, "{{user}}", turn).hostility, hurt = s && turn - s.at <= SET_FADE && isUser(s.by);
    if (!goal && !hurt) continue;
    if (host < 4 && !hurt) continue;
    const d = docOf(f, name), since = Math.max(s?.at ?? 0, num(d && f?.life?.p?.[d.id]?.seen, 0), goal?.first ?? 0), gone = turn - since, step = Math.min(4, Math.floor(gone / OFF_STEP));
    if (step < 1) continue;
    cands.push({ name, goal: goal?.goal || `settle the score over: ${s.what}`, react: s?.react ?? "", step, show: gone % OFF_STEP < OFF_SHOW, w: host + (hurt ? 4 + s.lv : 0), since });
  }
  return cands.sort((x, y) => y.w - x.w || x.since - y.since || (x.name < y.name ? -1 : 1))[0] ?? null;
}
const isGoneStateHard = (v) => isGoneState(v) && !/(떠났|떠남|이탈|탈퇴|추방|missing|gone|left|실종|행방불명)/i.test(String(v ?? ""));   // 사라진 적은 계획을 이어 갈 수 있다
export function arcSection(f, { present = [], turn = 0, recent = "", off = true } = {}) {
  const L = setbackLines(f, present, turn), o = off ? offscreenPlan(f, present, turn, { recent }) : null;
  if (o?.show) L.push(`- Offscreen, ${o.name}: ${OFF[o.step]} Aim: ${o.goal}.${o.react ? ` Manner: ${PLAN[o.react]}.` : ""} Keep it small, skip it if it would break this scene, and never explain it to {{user}}.`);
  return L.length ? [ARC_TITLE, ...L].join("\n") : "";
}
