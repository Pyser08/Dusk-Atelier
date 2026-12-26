// 신고 #19: 장면이 이어지는 동안의 ‘지금 시각’(순수). 장면 when은 시작 시각이라 그대로 두고, 이어지는 응답의 시각은 scene.nowWhen에 둔다.
import { parseIso, addDays } from "./weather.js";
import { wordTime } from "./kvstatus.js";
import { timeFromText, dropSaid } from "./storytime.js";
import { mergeWhen, shownWhen } from "./storydate.js";
import { storyDateFromText } from "./pot/cycle-tracking.js";
import { dayGap } from "./daygap.js";

const pad = (n, w = 2) => String(n).padStart(w, "0");
const iso = (w) => { const p = parseIso(w); return p ? `${pad(p.y, 4)}-${pad(p.m)}-${pad(p.d)}` : ""; };
const clockText = (w) => { const s = String(w ?? ""); const m = /(밤|저녁|오후|새벽|아침|낮|오전)?\s*(?<!\d)(\d{1,2})\s*시\s*(?:(\d{1,2})\s*분|(반))?/.exec(s);
  const t = timeFromText(s); if (t || !m) return t;
  let h = +m[2]; if (h > 24) return ""; if (/밤|저녁|오후|낮/.test(m[1] ?? "") && h < 12 && !(m[1] === "밤" && h < 6) && !(m[1] === "낮" && h > 9)) h += 12; if (m[1] === "밤" && h === 12) h = 0;
  return `${pad(h % 24)}:${pad(m[4] ? 30 : Math.min(59, +(m[3] ?? 0)))}`; };
export const clockOf = (w) => clockText(w) || wordTime(w);
export const sceneWhen = (s) => s?.nowWhen || s?.when || "";
// 장면의 날짜(YYYY-MM-DD): 이어지며 바뀐 날짜 → 글에 날짜가 없어 셈한 날짜(day) → 적힌 날짜
export const sceneDay = (s) => iso(s?.nowWhen) || s?.day || iso(s?.when);

// 지금 이야기 때(계산용): 상태이상·흔적·여파·몸 계산이 며칠 지났는지 셀 때 쓴다. 12-25: 저마다 장면이 시작한 when만 봐서, 장면이 이어지며 날짜가 넘어가도 멈춰 있었다
export function folderWhen(folder) {
  const sc = (folder?.scenes ?? []).filter((s) => s && !s.orphan).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)), w = sceneWhen(sc.find(sceneWhen)), d = sceneDay(sc.find(sceneDay));
  return !d || iso(w) === d ? w : [d, clockOf(w)].filter(Boolean).join(" ");
}

// 화면에 적는 ‘지금’: 장면이 시작한 때가 아니라 이어지며 바뀐 날짜와 시각
export function nowText(folder, s) {
  const w = sceneWhen(s), sc = (folder?.scenes ?? []).filter((x) => !x.orphan).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  return shownWhen(s?.day && !iso(s.nowWhen) && iso(w) ? [s.day, clockOf(w)].filter(Boolean).join(" ") : mergeWhen(w, sceneDay(sc.find(sceneDay))));
}
// 사용자가 이야기 속 날짜·시각을 직접 고친다: 프로그램이 이어 붙이거나 셈한 값은 버리고, 적은 날짜를 기준으로 삼는다
export function setWhen(s, next) {
  delete s.nowWhen; delete s.nowFrom; delete s.day; if (!next) { delete s.when; return; }
  s.when = next; const d = iso(next); if (d && s.iso !== d) { s.iso = d; s.isoLine = true; }
}

// 12-25: 글에 날짜 숫자가 없으면 날짜가 멈춰 있었다(날씨도 같은 날에 머물렀다). "다음 날"·"사흘 뒤"를 읽고, 밤에서 아침이 되면 하루를 넘긴다.
//   지문의 문장 첫머리만 본다. 대사·약속·예정은 날짜가 지난 것이 아니다. 여럿이면 가장 큰 것(더하지 않는다)
const DAYS = { 하루: 1, 이틀: 2, 사흘: 3, 나흘: 4, 닷새: 5, 엿새: 6, 이레: 7, 일주일: 7, 여드레: 8, 아흐레: 9, 열흘: 10, 보름: 15, 며칠: 3, 한: 1, 두: 2, 세: 3, 네: 4, 일: 1, 이: 2, 삼: 3, 사: 4, one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, several: 3, "a few": 3 };
const NEXT = /^(?:그\s*)?(?:다음\s*날|이튿날|翌日|翌朝|次の日)(?=[\s,.、の은이,]|$)|^(?:the\s+)?(?:next|following)\s+(?:day|morning|afternoon|evening)\b/i;
const LATER = /^(?:그로부터\s*|그\s*(?:후|뒤)\s*(?:로\s*)?)?(?:약\s*)?(?:(하루|이틀|사흘|나흘|닷새|엿새|이레|일주일|여드레|아흐레|열흘|보름|며칠)|(\d{1,3})\s*일|(\d{1,2}|[한두세네일이삼사])\s*(주일?|달|개월))\s*(?:정도\s*|쯤\s*)?(?:뒤|후|이?\s*(?:지나|지났|흘러|흘렀)|가\s*(?:지나|지났|흘러|흘렀))/;
const LATER_EN = /^(?:about\s+)?(\d{1,3}|an?\s+few|a|one|two|three|four|five|six|seven|several)\s+(day|week|month)s?\s+(?:later|passed|had passed|went by)/i;
const DAWN = /(?:날|아침|해)이?\s*(?:밝았|밝아|떴|떠올랐|되었|됐)|동이\s*(?:텄|트)/, PLAN = /예정|계획|약속|기로|까지|겠|있을|만에|뒤로 미|will\b|plan/;
const PAST = /^(?:\d+|몇|수)\s*(?:년|달|개월)\s*전|^(?:어린|어릴)\s*(?:시절|적)|^과거/;
// 반환: 지난 날 수(0이면 모름), DAWN_ONLY(날이 밝았다는 말만), -1(회상)
export const DAWN_ONLY = 0.5;
export function dayShiftOf(text) {
  let best = 0, past = false, dawn = false;
  for (const raw of dropSaid(text).split(/(?<=[.!?…。])\s+|\n+/)) {
    const t = raw.replace(/^[\s*_~>#\-–—"'“”‘’(\[【]+/, "").replace(/^(?:그리고|그렇게|어느덧|어느새)[\s,]+/, ""); if (!t || PLAN.test(t)) continue;
    if (PAST.test(t)) { past = true; continue; }
    if (NEXT.test(t)) best = Math.max(best, 1);
    let m = LATER.exec(t);
    if (m) best = Math.max(best, m[1] ? DAYS[m[1]] : m[2] ? +m[2] : (DAYS[m[3]] ?? +m[3]) * (m[4][0] === "주" ? 7 : 30));
    if ((m = LATER_EN.exec(t))) best = Math.max(best, (DAYS[m[1].toLowerCase()] ?? (/few/i.test(m[1]) ? 3 : +m[1])) * ({ d: 1, w: 7, m: 30 })[m[2][0].toLowerCase()]);
    if (DAWN.test(t)) dawn = true;
  }
  return best || (past ? -1 : dawn ? DAWN_ONLY : 0);
}
// 날짜가 안 적힌 응답의 날짜. d0·t0은 앞의 날짜·시각, t1은 새 시각, fresh는 장면이 바뀌었는지
function nextDay(d0, t0, t1, shift, fresh) {
  if (!d0 || shift < 0) return d0;
  if (shift === 1 && t0 && t0 < "05:00" && t1 > t0) return d0;   // 새벽에 이미 날이 바뀌었다: 이어진 "다음 날 아침"은 같은 날이다
  if (shift >= 1) return addDays(d0, shift);
  const over = t0 && t1 && t1 < t0 && ((t0 >= "18:00" && t1 < "06:00") || ((fresh || shift === DAWN_ONLY) && ((t0 >= "15:00" && t1 < "12:00") || (t0 >= "12:00" && t1 < "06:00"))));
  return over ? addDays(d0, 1) : d0;
}
// 신고 #357: 날짜(년-월-일)가 한 번도 안 나온 이야기는 메시지 6개를 하루로 쳐서, 같은 밤인데도 상태이상의 남은 날이 줄었다.
//   그런 이야기에서도 밤 → 아침, "다음 날"·"사흘 뒤"는 알 수 있다 → 넘어간 날 수를 장면의 jumps { 응답 자리: 날 수 }에 적어 두고 센다
const BASE = "2001-01-01";
const jumpOf = (t0, t1, shift, fresh) => Math.max(0, dayGap(BASE, nextDay(BASE, t0, t1, shift, fresh)) ?? 0);
export function jumpOfNew(folder, when, anchor, shift = 0) {
  const sc = (folder?.scenes ?? []).filter((s) => !s.orphan && (s.at ?? 0) <= (anchor?.at ?? Infinity)).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  if (sc.some(sceneDay)) return null;   // 날짜를 아는 이야기는 날짜로 센다
  return sc.length ? jumpOf(clockOf(sceneWhen(sc.find((s) => clockOf(sceneWhen(s))))), clockOf(when), shift, true) : 0;
}
// 이야기의 몇째 날: { now, at(응답 자리) }. 장면이 없거나 시각도 날짜도 전혀 모르면 null(예전처럼 메시지 수로)
export function storyDays(folder) {
  const sc = (folder?.scenes ?? []).filter((s) => s && !s.orphan).sort((a, b) => (a.at ?? 0) - (b.at ?? 0)), ev = []; let v = 0, t = "", day = "", known = false;
  for (const s of sc) {
    const d = iso(s.when) || s.day || "", c = clockOf(s.when); if (d || c || sceneDay(s) || clockOf(s.nowWhen) || Object.keys(s.jumps ?? {}).length) known = true;
    if (day && d) v += Math.max(0, dayGap(day, d)); else if (s.jumps) v += s.jumps[s.at] ?? 0; else if (ev.length) v += jumpOf(t, c, 0, true);   // jumps가 없는 것은 예전에 적은 장면
    ev.push([s.at ?? 0, v]);
    for (const [k, n] of Object.entries(s.jumps ?? {}).map(([k, n]) => [+k, n]).filter(([k]) => k !== s.at).sort((a, b) => a[0] - b[0])) { v += n; ev.push([k, v]); }
    const e = sceneDay(s); if (d && e) v += Math.max(0, dayGap(d, e)); day = e || day; t = clockOf(sceneWhen(s)) || t;
  }
  return known ? { now: v, at: (n) => { let r = 0; for (const [k, x] of ev) if (k <= n) r = x; return r; } } : null;
}
// 새 장면의 날짜를 셈해 day에 둔다(when은 AI가 적은 그대로). 날짜가 적혀 있으면 셈하지 않는다
export function dayOfNew(folder, when, anchor, shift = 0) {
  const sc = (folder?.scenes ?? []).filter((s) => !s.orphan && (s.at ?? 0) <= (anchor?.at ?? Infinity)).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)), d0 = sceneDay(sc.find(sceneDay)); if (!d0) return "";
  const own = iso(when) || storyDateFromText(when, d0); if (own && own !== d0) return iso(when) ? "" : own;
  const d = nextDay(d0, clockOf(sceneWhen(sc.find((s) => clockOf(sceneWhen(s))))), clockOf(when), shift, true);
  return d === iso(when) ? "" : d;
}
// 같은 장면이 이어질 때: 새로 읽은 시각(when)·날짜(storyDate)로 지금 시각을 민다. 뒤로는 안 간다(회상). 자정 넘김(밤 → 새벽)은 다음 날로
//   at: 응답 자리. 같은 응답을 다시 기록하면(리롤) 그 응답 앞의 시각에서 다시 셈한다
export function advanceNow(scene, when, storyDate = "", { shift = 0, at = null } = {}) {
  if (at != null && scene.jumps && at !== scene.at) delete scene.jumps[at];   // 같은 응답을 다시 적으면 그 응답이 넘긴 날도 다시 센다
  if (at != null) { if (scene.nowFrom?.at === at) { if (scene.nowFrom.when) scene.nowWhen = scene.nowFrom.when; else delete scene.nowWhen; } else scene.nowFrom = { at, when: scene.nowWhen ?? "" }; }
  const cur = sceneWhen(scene), d0 = sceneDay(scene), t0 = clockOf(cur); let t1 = clockOf(when);
  if (t0 && t0 < "06:00" && t1 >= "20:00" && !clockText(when) && shift < 1) t1 = "";   // 새벽 1시에 ‘밤’이라고 적은 것은 아직 그 밤이다
  if (!d0 && !storyDate && !iso(when)) {   // 날짜를 모르는 이야기: 넘어간 날 수만 적는다. 자정을 넘긴 시각도 이때 바꾼다(예전엔 밤 시각에 멈춰 있었다)
    const n = at == null ? 0 : jumpOf(t0, t1, shift, false); if (n) { (scene.jumps ??= {})[at] = n; if (t1) scene.nowWhen = t1; return true; }
  }
  const own = iso(when), d1 = storyDate || (own && own !== d0 ? own : nextDay(d0, t0, t1, shift, false));
  if (!storyDate && d0 && d1 < d0) return false;
  if (d1 === d0) {
    if (!t1 || t1 === t0) return false;
    if (t0 && t1 < t0) return false;
  }
  const next = [d1, t1].filter(Boolean).join(" ");
  if (!next) return false;
  scene.nowWhen = next; return true;
}
