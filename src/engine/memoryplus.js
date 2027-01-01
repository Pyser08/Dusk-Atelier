// v1.6.2 장기기억 확장(순수): 지식 경계·열린 항목·관계 변화·세계 시간선·기억 강화/망각·원문 발췌 복원.
import { dropThinking } from "./cleantext.js";
import { CLOSE_HOW } from "./memorylines.js";
import { similarity } from "./memorygrade.js";
import { extractMessageText, hashText } from "./chattext.js";
import { srcOf } from "./memoryreconcile.js";
import { addSource } from "./memorytrust.js";
import { isClosed, openItems } from "./openitems.js";
import { shownWhen } from "./storydate.js";
export { isClosed, openItems };

const cut = (v, n) => String(v ?? "").trim().slice(0, n);
const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
const rid = (p) => p + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const names = (v, n = 6) => [...new Set((Array.isArray(v) ? v : []).map((x) => cut(x, 60)).filter(Boolean))].slice(0, n);

export const OPEN_KINDS = Object.freeze({ promise: "약속", foreshadow: "복선", question: "의문" });
export const OPEN_CAP = 60, REL_CAP = 20, DUP_SAME_KIND = 0.5;

// ── 분석 응답 검증: validate()가 부른다. people[].know 와 최상위 rel/open ──
export const validateKnow = (v) => names(v);
export function validatePlus(obj) {
  const rel = (Array.isArray(obj?.rel) ? obj.rel : []).map((x) => ({ from: cut(x?.from, 60), to: cut(x?.to, 60), d: cut(x?.d, 40), dir: x?.dir === "+" || x?.dir === "-" ? x.dir : "0" })).filter((x) => x.from && x.to && x.d && key(x.from) !== key(x.to)).slice(0, 4);
  const o = obj?.open ?? {};
  const add = (Array.isArray(o.add) ? o.add : []).map((x) => ({ text: cut(x?.text, 80), kind: OPEN_KINDS[x?.kind] ? x.kind : "question", who: names(x?.who, 4) })).filter((x) => x.text).slice(0, 3);
  // 2.2.4 닫기: id만(예전) 또는 {id, how, why}
  const close = (Array.isArray(o.close) ? o.close : []).map((x) => typeof x === "string" ? { id: cut(x, 40) } : { id: cut(x?.id, 40), ...(CLOSE_HOW[x?.how] ? { how: x.how } : {}), ...(cut(x?.why, 60) ? { why: cut(x.why, 60) } : {}) }).filter((x) => x.id).slice(0, 3);
  const ties = (Array.isArray(obj?.ties) ? obj.ties : []).map((x) => ({ a: cut(x?.a, 60), b: cut(x?.b, 60), kind: cut(x?.kind, 24) })).filter((x) => x.a && x.b && x.kind && x.a !== x.b).slice(0, 6);
  return { rel, open: { add, close }, ...(ties.length ? { ties } : {}) };
}
// 2.2.4 오래가는 관계: 두 사람(방향 있음 a→b)마다 최신 관계 하나. 반환: 바뀐 수
const tkey = (a, b) => String(a).toLowerCase().replace(/\s+/g, "") + ">" + String(b).toLowerCase().replace(/\s+/g, "");
export function applyTies(folder, ties, anchor, now = Date.now()) {
  let n = 0;
  for (const t of ties ?? []) {
    folder.ties ??= {};
    const k = tkey(t.a, t.b), old = folder.ties[k], src = srcOf(anchor);
    if (old && !old.orphan && old.kind === t.kind) { old.at = anchor?.at ?? old.at; continue; }
    // 출처 응답(src)을 남겨 리롤·삭제 때 되돌린다. 바뀌기 전 관계(was)는 출처가 사라지면 다시 보인다.
    const prev = old && !old.orphan ? old : old?.prev ?? null;
    folder.ties[k] = { a: t.a, b: t.b, kind: t.kind, at: anchor?.at ?? null, at_ms: now, ...(src ? { src } : {}), ...(prev ? { prev: { kind: prev.kind, at: prev.at ?? null, at_ms: prev.at_ms ?? null, ...(prev.src ? { src: prev.src } : {}) } } : {}) }; n++;
  }
  return n;
}
// 블록 줄: 지금 관련 인물이 낀 관계만(최근 것 먼저)
// 지금 유효한 관계: 출처가 사라진(리롤·삭제) 관계는 그 전 관계로, 전 관계도 없으면 뺀다
export const liveTies = (folder) => Object.values(folder?.ties ?? {}).map((t) => !t.orphan ? t : t.prev && !t.prevOrphan ? { a: t.a, b: t.b, ...t.prev } : null).filter((t) => t && t.a && t.b && t.kind);
export function tieLines(folder, names, limit = 8) {
  const set = new Set([...(names ?? [])].map((n) => String(n).toLowerCase().replace(/\s+/g, "")));
  return liveTies(folder).filter((t) => !set.size || set.has(String(t.a).toLowerCase().replace(/\s+/g, "")) || set.has(String(t.b).toLowerCase().replace(/\s+/g, "")))
    .sort((x, y) => (y.at ?? -1) - (x.at ?? -1)).slice(0, limit).map((t) => `- ${t.b} is ${t.a}'s ${t.kind}`);
}

// ── 반영 ──
// 관계 변화량: 같은 쌍(A→B)별로 최근 REL_CAP개만 유지.
export function applyRel(folder, rels, anchor, now = Date.now()) {
  folder.rels ??= {};
  let n = 0;
  const src = srcOf(anchor);
  for (const r of rels ?? []) {
    const k = key(r.from) + ">" + key(r.to), pair = folder.rels[k] ??= { from: r.from, to: r.to, items: [] };
    const last = pair.items.filter((i) => !i.orphan).at(-1);
    if (last && similarity(last.d, r.d) >= 0.8) continue;
    pair.items.push({ d: r.d, dir: r.dir, at: anchor?.at ?? null, at_ms: now, ...(src ? { src } : {}) }); n++;
    if (pair.items.length > REL_CAP) pair.items = pair.items.slice(-REL_CAP);
  }
  return n;
}
// 열린 항목: 추가(중복 제외)와 해결 닫기. 닫을 대상은 id만 인정한다.
export function applyOpen(folder, open, anchor, now = Date.now()) {
  folder.open ??= [];
  let added = 0, closed = 0;
  const src = srcOf(anchor);
  // 해결 닫기를 먼저 처리한다: 같은 응답에서 닫고 다시 쓴 항목이 새 항목으로 생기지 않게.
  for (const c of open?.close ?? []) {
    const id = typeof c === "string" ? c : c?.id;
    const x = folder.open.find((o) => o.id === id && !o.orphan && !isClosed(o));
    if (x) {
      x.closed = true; x.closedAt = anchor?.at ?? null; x.closed_ms = now; closed++;
      if (c?.how) x.how = c.how; else delete x.how;   // 2.2.4 어떻게 끝났나(지킴·어김·일부만·취소·해결)
      if (c?.why) x.why = c.why; else delete x.why;
      delete x.closedOrphan; if (src) x.closedBy = src; else delete x.closedBy;
    }
  }
  // 중복 판정: 열린 것뿐 아니라 이미 해결된 것과도 비교한다(같은 종류면 표현이 조금 달라도 같은 항목으로 본다).
  // 2.2.4: 닫힌 지 오래된 항목(20메시지 넘게)은 비교하지 않는다 — 지킨 약속을 나중에 또 하면 새 약속으로 남긴다(예전엔 영영 막혔다)
  const fresh = (x) => !isClosed(x) || anchor?.at == null || x.closedAt == null || anchor.at - x.closedAt <= 20;
  const dup = (a) => folder.open.some((x) => !x.orphan && fresh(x) && similarity(x.text, a.text) >= (x.kind === a.kind ? DUP_SAME_KIND : 0.8));
  for (const a of open?.add ?? []) {
    if (dup(a)) continue;
    folder.open.push({ id: rid("o"), text: a.text, kind: a.kind, who: a.who ?? [], at: anchor?.at ?? null, at_ms: now, closed: false, ...(src ? { src } : {}) }); added++;
  }
  if (folder.open.length > OPEN_CAP) {  // 해결된 것부터 오래된 순으로 정리
    const drop = new Set(folder.open.filter((x) => x.orphan || isClosed(x)).slice(0, folder.open.length - OPEN_CAP));
    folder.open = folder.open.filter((x) => !drop.has(x));
    if (folder.open.length > OPEN_CAP) folder.open = folder.open.slice(-OPEN_CAP);
  }
  return { added, closed };
}
// 닫힘 판정: 버린 분석이 닫은 항목(closedOrphan)은 열린 것으로 본다. 고아 항목(orphan)은 어느 쪽에도 들지 않는다.
// 분석 입력에 넣을 열린 항목(모델이 id로 닫는다)
// 예전엔 최근 n개만 보여 줘서, 열린 항목이 n개를 넘으면 오래된 것은 이야기에서 풀려도 영영 안 닫혔다(홈 숫자가 계속 쌓임).
//   수는 그대로 두고 셋 중 하나 자리를 오래된 항목에 준다: 이번 응답(text)과 말이 겹치는 것 먼저, 남는 자리는 응답 번호(turn)로 돌아가며.
const openWords = (t) => [...new Set(String(t ?? "").toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [])];
const turnMix = (t) => { let x = (Math.trunc(Number(t) || 0) + 1) >>> 0; x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); return (x ^ (x >>> 15)) >>> 0; };
export function openForPrompt(folder, n = 24, { text = "", turn = null } = {}) {
  const all = openItems(folder), out = (l) => l.map((x) => ({ id: x.id, kind: x.kind, text: x.text }));
  if (all.length <= n || (!text && turn == null)) return out(all.slice(-n));
  const room = Math.floor(n / 3), old = all.slice(0, all.length - (n - room)), hay = String(text).toLowerCase();
  // 한국어는 조사가 붙어 낱말 앞 두 글자로 본다. 낱말 하나만 겹치는 것(인물 이름 등)은 세지 않는다
  const score = (x) => { const w = openWords(x.text), hit = w.filter((v) => hay.includes([...v].slice(0, 2).join(""))).length; return hit >= 2 ? hit / w.length : 0; };
  const pick = new Set(old.map((x) => ({ x, s: hay ? score(x) : 0 })).filter((v) => v.s > 0).sort((a, b) => b.s - a.s).slice(0, room).map((v) => v.x));
  const rest = old.filter((x) => !pick.has(x));
  for (let i = turnMix(turn) % Math.max(1, rest.length), k = 0; pick.size < room && k < rest.length; k++) pick.add(rest[(i + k) % rest.length]);
  return out(all.filter((x, i) => pick.has(x) || i >= old.length));
}

// 기억 강화: 같은 행동이 다시 기록되면 언급 횟수(m)와 마지막 언급 위치(lm)를 올린다.
// v1.7.1: 같은 출처 응답(재분석·리롤 전후 같은 자리)은 횟수에 더하지 않는다.
export function reinforce(record, anchor) {
  if (anchor?.h) { if (!addSource(record, anchor)) return record; }
  else record.m = (record.m ?? 1) + 1;
  if (anchor?.at != null) record.lm = anchor.at;
  return record;
}

// ── 세계 시간선: 이야기 속 시각이 적힌 상황만, 메시지 순서대로 ──
export function timelineOf(folder) {
  return (folder.scenes ?? []).filter((s) => !s.orphan && s.when).map((s) => ({ id: s.id, at: s.at, when: shownWhen(s.when), place: s.place ?? "", sum: s.sum }))
    .sort((a, b) => (a.at ?? -1) - (b.at ?? -1));
}
export const currentStoryTime = (folder) => timelineOf(folder).at(-1)?.when ?? "";

// ── 주입용 점수: 언급 횟수·최근 사용으로 강화, 오래 안 쓰인 D·C는 망각 ──
// age 기준 위치: 마지막 언급(lm)·마지막 주입(lu) 중 가장 최근.
export const lastTouch = (r) => Math.max(r.at ?? -1, r.lm ?? -1, r.lu ?? -1);
export const strength = (r) => 1 + 0.3 * Math.min(4, (r.m ?? 1) - 1) + 0.1 * Math.min(5, r.u ?? 0);
export function forgotten(r, messageCount, forgetAfter = 150) {
  if (!forgetAfter || r.pin || r.user || (r.g !== "D" && r.g !== "C")) return false;
  if ((r.m ?? 1) > 1 && r.g === "C") return false;  // 여러 번 언급된 C는 잊지 않는다
  if (r.at == null) return false;
  return messageCount - lastTouch(r) > forgetAfter * (r.g === "C" ? 2 : 1);
}

// ── 주입 문장 ──
const oneLine = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
// 지식 경계: know가 있는 기록 = 비밀·제한적으로 목격된 일. 누가 아는지 명시한다.
export function knowLines(people, { limit = 4 } = {}) {
  const rows = [];
  for (const p of people) for (const r of p.records ?? []) if (!r.orphan && r.valid !== false && r.know?.length) rows.push({ r, who: p.name });
  rows.sort((a, b) => (lastTouch(b.r)) - (lastTouch(a.r)));
  return rows.slice(0, limit).map(({ r, who }) => `- ${oneLine(r.act)} (${who}) — only ${r.know.join(", ")} know this; others do not.`);
}
// 2.2.4 최근에 끝난 약속: 어긴 것·일부만 지킨 것이 먼저, 지킨 것·취소된 것. 의문·복선 해결은 넣지 않는다(이야기 요약에 이미 있다)
export function settledLines(folder, { limit = 3, within = 60, now = null } = {}) {
  const order = { broken: 0, partial: 1, kept: 2, cancelled: 3 };
  return (folder?.open ?? []).filter((x) => !x.orphan && isClosed(x) && order[x.how] != null && (now == null || x.closedAt == null || now - x.closedAt <= within))
    .sort((a, b) => order[a.how] - order[b.how] || (b.closedAt ?? 0) - (a.closedAt ?? 0)).slice(0, limit)
    .map((x) => `- [${x.how}] ${oneLine(x.text)}${x.who?.length ? ` (${x.who.join(", ")})` : ""}${x.why ? ` — ${oneLine(x.why)}` : ""}`);
}
export function openLines(folder, { limit = 6 } = {}) {
  return openItems(folder).slice(-limit).map((x) => `- [${x.kind}] ${oneLine(x.text)}${x.who?.length ? ` (${x.who.join(", ")})` : ""}`);
}
// 관계 변화량: 쌍별 최근 3개 변화를 한 줄로. 최근에 움직인 쌍 우선.
export function relLines(folder, { limit = 5, relevant = null } = {}) {
  const pairs = Object.values(folder.rels ?? {}).map((p) => ({ ...p, items: (p.items ?? []).filter((i) => !i.orphan) })).filter((p) => p.items.length && (!relevant || relevant.has(key(p.from)) || relevant.has(key(p.to))));
  pairs.sort((a, b) => (b.items.at(-1).at_ms ?? 0) - (a.items.at(-1).at_ms ?? 0));
  return pairs.slice(0, limit).map((p) => `- ${p.from} → ${p.to}: ${p.items.slice(-3).map((i) => `${oneLine(i.d)}${i.dir === "+" ? " ↑" : i.dir === "-" ? " ↓" : ""}`).join("; ")}`);
}
// 핵심 순간 원문 복원: EX·S 기록의 앵커로 원문을 찾아 발췌. 해시가 다르면(수정·재생성) 건너뛴다.
// 신고 #377: 여기서 견주는 것은 옛 여덟 자리 지문뿐이다 → 그 모양이 아닌 기록은 글을 꺼내 계산해 볼 것도 없이 안 맞는다(결과 같음)
const OLD_H = /^[0-9a-f]{8}$/;
export function sourceLines(folder, messages, { limit = 2, max = 260 } = {}) {
  const out = [];
  const rows = Object.values(folder.people ?? {}).flatMap((p) => (p.records ?? []).filter((r) => !r.orphan && (r.g === "EX" || r.g === "S") && r.at != null && OLD_H.test(r.h)).map((r) => ({ r, who: p.name })));
  rows.sort((a, b) => (a.r.g === b.r.g ? lastTouch(b.r) - lastTouch(a.r) : a.r.g === "EX" ? -1 : 1));
  for (const { r, who } of rows) {
    const m = messages?.[r.at]; if (!m) continue;
    const text = extractMessageText(m);
    if (hashText(text) !== r.h) continue;
    const t = oneLine(dropThinking(text)); if (!t) continue; const i = Math.max(0, t.indexOf(oneLine(r.act).slice(0, 12)));
    out.push({ id: r.id, line: `- #${r.at + 1} ${who}: "${(t.length > max ? t.slice(Math.max(0, Math.min(i, t.length - max)), Math.max(0, Math.min(i, t.length - max)) + max) : t)}"` });
    if (out.length >= limit) break;
  }
  return out;
}
