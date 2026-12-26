// 사건의 여파(순수, 호출 추가 없음): 큰 사건이 장소·집단·일상에 남긴 변화가 이야기 날짜를 따라 서서히 회복된다.
// 저장: folder.ripples = [{ where, what, who, lv, days, at, when }] (bodysnap이 리롤 때 되돌린다). 기록기 1단계 줄로 받고, 단계는 코드가 날짜(없으면 턴)로 계산한다.
// 캐시: 글은 기억 블록(맨 뒤) 안에만, 단계가 바뀔 때만 바뀐다. 이어붙이기에선 앞에 보낸 줄이 요청에 남으므로, 끝난 여파는 '거의 돌아옴' 줄로 한 번 닫는다(같은 이름표의 새 값이 앞 줄을 대신함).
import { dayGap, TURNS_PER_DAY } from "./daygap.js";
import { storyDays } from "./scenenow.js";
const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const text = (v, n = 80) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const int = (v, lo, hi, d) => { const m = String(v ?? "").match(/\d+/); return m ? Math.max(lo, Math.min(hi, Number(m[0]))) : d; };
export const RIPPLE_KINDS = new Set(["ripple", "mended"]);
export const RIPPLE_MAX = 24, RIPPLE_SHOW = 3, PERMANENT_NEWS = 5;
export const RIPPLE_LABEL = Object.freeze({ fresh: "한창", linger: "이어짐", recover: "회복 중", over: "거의 돌아옴", normal: "새 일상" });
export const RIPPLE_STAGE1 = [
  "ripple|place, group or thing|what is now different there (short Korean)|who feels it (names, a group, or everyone)|1-3 (3 = the whole town or group)|mood, supply, damage, rule or gone|exact quote      an event in newest changes the world beyond this scene: damage, closure, shortage, price, new rule, vacancy, public mood. Not a character's injury, feelings or relationship, and not trivial mess. Type: mood = fear, confusion, lost face; supply = shortage, prices, stopped trade; damage = wrecked or burned but rebuildable; rule = law, curfew, new ruler; gone = dissolved or destroyed for good",
  "mended|same place, group or thing|exact quote      that aftermath is clearly repaired or over",
].join("\n");
// 회복 일수는 코드가 정한다(12-12 실험: 모델에게 일수를 물으면 문구에 따라 화재 빵값이 10번 중 10번 영구로 적혔다). [작음, 중간, 큼], 0 = 누가 바꾸기 전까지 남음
export const RIPPLE_DAYS = Object.freeze({ mood: [5, 10, 20], supply: [10, 20, 40], damage: [7, 30, 90], rule: [0, 0, 0], gone: [0, 0, 0] });
const daysOf = (v, lv) => { const k = String(v ?? "").toLowerCase().match(/mood|supply|damage|rule|gone/)?.[0]; return k ? RIPPLE_DAYS[k][lv - 1] : int(v, 1, 365, 14); };   // 모르는 값은 영구로 두지 않는다
export function rippleFrom(f) {
  const tag = String(f[0] ?? "").toLowerCase(); if (!RIPPLE_KINDS.has(tag) || !f[1]) return null;
  if (tag === "mended") return { kind: "mended", where: text(f[1], 30), q: text(f[2], 300) };
  return f[2] ? { kind: "ripple", where: text(f[1], 30).replace(/[:：|=]/g, " "), what: text(f[2], 60), who: text(f[3], 50), lv: int(f[4], 1, 3, 1), days: daysOf(f[5], int(f[4], 1, 3, 1)), q: text(f[6], 300) } : null;
}
const same = (a, b) => { const x = nk(a), y = nk(b); return !!x && (x === y || (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x)))); };
const ageOf = (r, turn, when, days = null) => { const g = dayGap(r.when, when); return g != null && g >= 0 ? g : days ? Math.max(0, days.now - days.at(r.at ?? 0)) : Math.max(0, (turn - (r.at ?? 0)) / TURNS_PER_DAY); };
// 단계. null = 다 끝남
export function rippleStage(r, turn, when = "", days = null) {   // days = storyDays(folder): 날짜가 없는 이야기의 몇째 날(신고 #357)
  const age = ageOf(r, turn, when, days);
  if (r.mended != null) return turn - r.mended <= 20 ? "over" : null;
  if (!r.days) return age < PERMANENT_NEWS ? "fresh" : "normal";
  const p = age / r.days; return p < 0.3 ? "fresh" : p < 0.7 ? "linger" : p < 1 ? "recover" : p < 1.5 || age - r.days < 3 ? "over" : null;
}
export function applyRipple(f, reports, { turn = 0, when = "" } = {}) {
  const changed = []; let list = Array.isArray(f.ripples) ? f.ripples : [];
  for (const r of reports ?? []) {
    if (!RIPPLE_KINDS.has(r.kind)) continue;
    const o = [...list].reverse().find((x) => x.mended == null && same(x.where, r.where) && (r.kind === "mended" || same(x.what, r.what)));
    if (r.kind === "mended") { if (o) { o.mended = turn; changed.push(`여파 끝 ${o.where}`); } continue; }
    if (o) { o.lv = Math.max(o.lv, r.lv); continue; }   // 같은 여파를 다시 말한 것: 날짜를 새로 시작하지 않는다
    list.push({ where: r.where, what: r.what, who: r.who, lv: r.lv, days: r.days, at: turn, when: text(when, 40) }); changed.push(`여파 ${r.where}: ${r.what}`);
  }
  if (!changed.length && !list.length) return changed;
  const sd = storyDays(f); list = list.filter((x) => rippleStage(x, turn, when, sd));
  while (list.length > RIPPLE_MAX) { const i = list.findIndex((x) => x.days); list.splice(i >= 0 ? i : 0, 1); }
  if (list.length) f.ripples = list; else delete f.ripples;
  return changed;
}
const HOW = {
  fresh: "recent and visible; people talk about it and work around it",
  linger: "no longer news, but routine has bent around it; costs, gaps and wariness remain",
  recover: "unevenly recovering; some have moved on, some have not",
  over: "mostly back to normal; only small traces, nobody dwells on it",
  normal: "the new normal; people live with it and rarely mention it",
};
export const RIPPLE_TITLE = "[Dusk Aftermath — the world keeps what happened; show at most one background detail when it fits, never list these]";
// 장면과 닿는 것(장소·영향받는 사람이 최근 글·장면 인물에 있음)과 온 동네 규모만. 순서는 생긴 차례로 고정(글이 흔들리지 않게)
export function rippleSection(f, { present = [], recent = "", turn = 0, when = "" } = {}) {
  const list = Array.isArray(f?.ripples) ? f.ripples : []; if (!list.length) return "";
  const low = nk(recent), here = present.map(nk).filter((x) => x.length >= 2), place = nk((f.scenes ?? []).filter((s) => !s.orphan).at(-1)?.place);
  const near = (r) => { const w = nk(r.where), who = nk(r.who); return r.lv >= 3 || (w.length >= 2 && (low.includes(w) || (place && same(place, w)))) || here.some((n) => who.includes(n)); };
  const sd = storyDays(f), rows = list.map((r, i) => ({ r, i, s: rippleStage(r, turn, when, sd) })).filter((x) => x.s && near(x.r)).sort((a, b) => (b.r.lv - a.r.lv) || (b.i - a.i)).slice(0, RIPPLE_SHOW).sort((a, b) => a.i - b.i);
  return rows.length ? [RIPPLE_TITLE, ...rows.map(({ r, s }) => `- ${r.where} (${r.what})${r.who ? `, felt by ${r.who}` : ""}: ${HOW[s]}.`)].join("\n") : "";
}
