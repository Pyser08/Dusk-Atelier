// 인물의 하루(순수, 호출 추가 없음): 유저가 오기 전에도 인물은 자기 일을 하고 있다.
// 저장: folder.routine = { 이름키: { name, list: [{ part, what, at }] } } — 본문에 드러난 습관·일만(기록기 1단계 줄, 인용 필수). 오늘의 형편은 저장 없이 씨앗으로 계산한다.
// 캐시: 글은 기억 블록(맨 뒤) 안에만, 인물을 새로 만나거나 시간대가 바뀔 때만 나온다. 이름표 '- 이름, when found:'는 늘 같게 둔다(이어붙이기에서 새 줄이 앞 줄을 대신하는 기준).
import { hashOf, pickOf, sceneDocs } from "./grain.js";
import { currentState, isGoneState } from "./memorytrust.js";
const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const text = (v, n = 60) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const PARTS = Object.freeze({ morning: "아침", afternoon: "낮", evening: "저녁", night: "밤" });
export const ROUTINE_KINDS = new Set(["routine"]), PEOPLE_MAX = 40, SHOW_MAX = 2;
export const ROUTINE_STAGE1 = "routine|Name|morning, afternoon, evening or night|what they regularly do then and where (short Korean)|exact quote with the word that shows repetition (매일, 늘, 마다, 근무 …)      newest states a habit, job hours or repeated duty of a character (not {{user}}). Only something they do again and again, never a one-time action or plan";
// 되풀이한다는 말이 인용에 있어야 습관이다(12-12 실험: 한 번 사과를 산 일이 10번 중 10번 습관으로 적혔다)
const AGAIN = /매일|매주|매번|날마다|[가-힣]마다|(?<![가-힣])늘(?![가-힣])|(?<![가-힣])늘상|항상|언제나|평소|보통|주로|자주|습관|버릇|일과|근무|당번|교대|담당|출근|영업|every|always|usually|shift|daily|each /i;
export const isRepeated = (q) => AGAIN.test(String(q ?? ""));
export function routineFrom(f, who = (x) => x) {
  if (String(f[0] ?? "").toLowerCase() !== "routine") return null;
  const part = String(f[2] ?? "").toLowerCase().match(/morning|afternoon|evening|night/)?.[0], name = text(who(f[1]), 40), what = text(f[3]);
  return part && name && what && isRepeated(f[4]) && !/^\{\{user\}\}$/i.test(name) ? { kind: "routine", name, part, what, q: text(f[4], 300) } : null;
}
export function applyRoutine(f, reports, { turn = 0 } = {}) {
  const changed = [];
  for (const r of reports ?? []) {
    if (r.kind !== "routine") continue;
    const box = (f.routine ??= {}), key = nk(r.name), p = (box[key] ??= { name: r.name, list: [] }), old = p.list.find((x) => x.part === r.part);
    if (old) { if (old.what === r.what) continue; old.what = r.what; old.at = turn; } else p.list.push({ part: r.part, what: r.what, at: turn });   // 시간대마다 하나(새 것이 이김)
    changed.push(`일과 ${r.name} ${PARTS[r.part]}: ${r.what}`);
    const ks = Object.keys(box); if (ks.length > PEOPLE_MAX) delete box[ks.sort((a, b) => Math.max(...box[a].list.map((x) => x.at)) - Math.max(...box[b].list.map((x) => x.at)))[0]];
  }
  return changed;
}
// 시각 "HH:MM" → 시간대. 모르면 ""(틀린 시간대를 넣느니 안 넣는다)
export function partOf(clock) { const h = Number(String(clock ?? "").match(/^(\d{1,2}):/)?.[1]); return !Number.isFinite(h) ? "" : h < 5 ? "night" : h < 11 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night"; }
// 유저가 시간을 건너뛴 말("다음 날 아침", "며칠 뒤")
const SKIP = /다음\s*날|이튿날|며칠\s*(?:뒤|후)|[\d한두세네]+\s*(?:시간|일|주|달)\s*(?:뒤|후|이\s*지)|날이\s*밝|next (?:day|morning)|\blater\b/i;
export function skipPart(t) { const s = String(t ?? ""); if (!SKIP.test(s)) return null; return /새벽|아침|오전|날이\s*밝|morning/i.test(s) ? "morning" : /점심|한낮|대낮|오후|afternoon|noon/i.test(s) ? "afternoon" : /저녁|evening/i.test(s) ? "evening" : /한밤|밤(?:에|이|중|늦|,|\s|$)|night/i.test(s) ? "night" : ""; }
// [가중치, 글]. 만나지 못하게 하는 형편은 넣지 않는다
const STATE = [[4, "in the middle of it"], [2, "nearly finished with it"], [2, "running behind and a little short on time"], [2, "taking a short break from it"], [1, "doing it somewhere other than usual"], [1, "stuck on one small part of it"], [1, "having an unusually smooth day of it"], [1, "with someone else who needs them for a moment"]].flatMap(([n, t]) => Array(n).fill(t));
// 일과를 아는 인물: 절반쯤은 평소와 조금 다른 날(늘 같은 모습이면 매번 같은 첫 장면이 된다)
const OFFDAY = ["but today it is already done and they are at something else that fits them", "but today they are putting it off for a small errand of their own", "but today they are doing it somewhere else", "but today something small got in the way and they are dealing with that", "but today they are helping someone else instead", "but today they are just resting for once"];
const DOWN = /의식|혼수|기절|쓰러|중상|위독|감금|구속|납치|수감|봉인|잠들|수면|실종|unconscious|coma|captive|imprison|asleep/i;
export const ROUTINE_TITLE = "[Dusk Daily life — what people were busy with before {{user}} reached them; show it in passing, then let the scene go on. The card, the scene so far and any agreed plan win. They can always be reached and talked to]";
// 새로 만나는 순간에만: 장면이 막 시작됐거나(sceneStart) 유저가 시간을 건너뛰었거나, 직전 글(before)에 없던 인물
export function routineSection(f, { present = [], clock = "", day = "", before = "", userText = "", sceneStart = false, seed = "" } = {}) {
  const jump = skipPart(userText), part = jump || (jump === "" ? "" : partOf(clock)), low = nk(before), L = [];
  if (!part) return "";
  for (const d of sceneDocs(f, present)) {
    const names = [d.title, ...(d.aliases ?? [])].map(nk).filter((x) => x.length >= 2);
    if (jump == null && !sceneStart && names.some((n) => low.includes(n))) continue;
    const person = Object.values(f?.people ?? {}).find((p) => names.includes(nk(p?.name))), st = String(currentState(person)?.v ?? "");
    if (isGoneState(st) || DOWN.test(st)) continue;
    const own = f?.routine?.[nk(d.title)] ?? Object.values(f?.routine ?? {}).find((x) => names.includes(nk(x.name))), what = own?.list?.find((x) => x.part === part)?.what;
    const k = `${seed}|${nk(d.title)}|${day}|${part}${jump == null ? "" : "|skip"}`;
    L.push(`- ${d.title}, when found: ${part}, ${what ? `usually ${what}` : "busy with something of their own that fits who they are and this hour"}${what && hashOf(`${k}|off`) % 2 ? `, ${pickOf(OFFDAY, k)}` : `; ${pickOf(STATE, k)}`}.`);
    if (L.length >= SHOW_MAX) break;
  }
  return L.length ? [ROUTINE_TITLE, ...L].join("\n") : "";
}
