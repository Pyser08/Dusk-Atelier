// 매 턴 바뀌는 system 글 찾기·옮기기 (순수, 12-01, 유저 지시): 지난 요청과 비교해 새로 생기거나 바뀌거나 사라진 system 글을 기억했다가 그 뒤로 계속 user 글로 보낸다.
// OpenRouter는 Gemini로 보낼 때 system을 모두 앞으로 모으는 것으로 보여, 하나만 바뀌어도 지난 대화 전체의 캐시가 깨진다. 글은 절대 빼지 않는다.
import { TAIL_MARK, tagged } from "./gemtail.js";
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
// 값만 바뀐 글을 같은 글로 본다: 숫자를 지운 첫머리 120자의 지문
export const headKey = (t) => hash(String(t ?? "").replace(/\d+/g, "#").replace(/\s+/g, " ").trim().slice(0, 120));
const chatMsg = (m) => typeof m?.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore" && (m.role === "user" || m.role === "assistant" || m.role === "system");
const plain = (m) => typeof m?.content === "string" && m.content.trim() && !m.content.startsWith("[Dusk") && !m.content.startsWith(TAIL_MARK.trim()) && !/^\s*<!-- RISUPOT_/.test(m.content) && !m.multimodals?.length && !(chatMsg(m));
// 신고 #111·#113: system을 user 칸으로 보내는 프리셋·프록시(OpenAI 호환 Gemini 등)는 로어북 글이 "system: …"을 단 user 칸으로 온다 — 예전엔 system 칸만 봐서
// 키로 켜졌다 꺼지는 로어가 대화 사이에서 그대로 바뀌어 그 자리부터 캐시가 깨졌다. 그런 user 칸도 같은 방식으로 본다(대화 말은 memo·모양으로 거른다)
const sysLike = (m) => m?.role === "user" && /^\s*system\s*[:：]/i.test(m.content);
const candidate = (m, i) => i > 0 && (m?.role === "system" || sysLike(m)) && plain(m);
// 로어북 항목 글이 통째로 든 user 칸(접두 없이 user 역할로 넣는 로어) — 키 목록(extra)에 있을 때만 후보
const loreUser = (m, i, keys) => i > 0 && m?.role === "user" && plain(m) && keys.has(headKey(m.content));
// 대화가 놓인 범위. 표식(memo)이 없으면 첫 응답부터 마지막 유저 말까지
export function chatRange(list) {
  let a = list.findIndex(chatMsg), b = list.findLastIndex(chatMsg);
  if (a < 0) { a = list.findIndex((m) => m?.role === "assistant"); b = list.findLastIndex((m) => m?.role === "user" && !(typeof m.content === "string" && m.content.startsWith(TAIL_MARK.trim()))); if (a < 0 || b < a) { a = b; } }
  return [a, b];
}
// 12-09: 대화 앞의 큰 글(프리셋 본문)은 토글 한 번에 바뀐다 → 한 번 바뀌었다고 '매 턴 바뀌는 글'로 기억하면 그 뒤 매 턴 프리셋 통째를 끝으로 보내
// 캐시가 영영 낮았다(저장돼서 토글을 되돌려도). 큰 글은 3요청 안에 두 번 바뀌어야 기억하고, 오래 안 바뀌면 캐시가 식은 턴에 잊는다(relax)
export const BIG = 1500, BIG_WIN = 3, RELAX_RUN = 8, RELAX_SMALL = 20;   // 작은 글은 더 오래 안 바뀌어야(가끔 켜지는 모듈 로어북이 돌아왔다가 다시 깨지지 않게)
export function createVolatile(seed = []) {
  const keys = new Set(seed); let prev = null, n = 0; const chg = new Map(), run = new Map(), big = new Set(), lore = new Set();
  // 지금 요청을 보고 옮길 글을 정한다. 반환 새로 알게 된 열쇠들
  function step(messages, extra = []) {
    const cur = new Map(), added = [];
    const ex = new Set(extra), list = Array.isArray(messages) ? messages : [], [a] = chatRange(list); n++;
    list.forEach((m, i) => { if (candidate(m, i) || loreUser(m, i, ex)) { const k = headKey(m.content); cur.set(k, [...(cur.get(k) ?? []), hash(m.content)]); if (a >= 0 && i < a && m.content.length >= BIG) big.add(k); } });
    for (const [k, v] of cur) cur.set(k, v.sort().join("."));
    const add = (k) => { if (!keys.has(k)) { keys.add(k); added.push(k); } };
    for (const k of extra) { lore.add(k); if (cur.has(k)) add(k); }
    if (prev) {
      const moved = [...new Set([...prev.keys(), ...cur.keys()])].filter((k) => prev.get(k) !== cur.get(k));
      // 프리셋·봇을 바꿔 지금 글의 절반 넘게가 새것이면 비교를 새로 시작한다. 사라진 글은 세지 않는다(12-01 실기기: 장면이 바뀌어 인물 로어가 33→19칸으로 한꺼번에 꺼지자 비교가 초기화돼 아무것도 못 옮기고 캐시 0%)
      const fresh = moved.filter((k) => !keys.has(k)), born = fresh.filter((k) => cur.has(k));
      const ok = (k) => { if (!big.has(k)) return true; const l = [...(chg.get(k) ?? []), n].filter((x) => n - x < BIG_WIN); chg.set(k, l); return l.length >= 2; };
      if (!(cur.size >= 6 && born.length > cur.size / 2)) fresh.filter(ok).forEach(add);
      for (const k of cur.keys()) run.set(k, prev.get(k) === cur.get(k) ? (run.get(k) ?? 0) + 1 : 0);
    }
    prev = cur; return added;
  }
  // 기억한 큰 글 중 RELAX_RUN요청 넘게 안 바뀐 것을 잊는다(제자리로 돌아가는 턴에 캐시가 깨지므로 캐시가 식은 턴에만 부른다). 반환 잊은 열쇠
  // 12-10: 큰 글만이 아니라 키로 켜지는 로어북이 아닌 글 모두(예전엔 글 끝 공백이 턴마다 달라 짧은 프리셋 칸도 '바뀌는 글'로 저장돼 영영 끝으로 옮겨졌다)
  const relax = (min = RELAX_RUN) => { const out = [...keys].filter((k) => !lore.has(k) && run.has(k) && (run.get(k) ?? 0) >= (big.has(k) ? min : RELAX_SMALL)); for (const k of out) { keys.delete(k); chg.delete(k); } return out; };
  return { step, relax, has: (k) => keys.has(k), keys: () => [...keys], seed: (l) => { for (const k of l ?? []) keys.add(k); } };
}
// 대화보다 뒤: 제자리에서 user로. 대화 앞이나 대화 사이: 마지막 대화 말 바로 앞의 user 글로
export function shiftVolatile(messages, vol) {
  const list = Array.isArray(messages) ? messages : [], [a, b] = chatRange(list); if (b < 0) return list;
  const hit = (m, i) => (candidate(m, i) || (m?.role === "user" && i < b && plain(m) && i > 0)) && vol.has(headKey(m.content)); if (!list.some(hit)) return list;
  const back = [], out = [], as = (m, k) => ({ ...m, role: "user", content: tagged(k, m.content) }); let at = -1;   // 앞에서 옮긴 것은 §2, 제자리는 표시 없이
  list.forEach((m, i) => { if (hit(m, i)) { if (i < b) back.push(as(m, "sys")); else out.push(as(m, "")); return; } if (i === b) at = out.length; out.push(m); });
  if (back.length) out.splice(at, 0, ...back); void a; return out;
}
// 키로 켜지는 로어북 항목이 든 system 글(그 항목이 글의 절반 이상일 때만). 키가 없거나 항상 켜진 항목은 제외
// 12-12 신고 #167: ① 본문에 'toggle'이란 글자가 있으면 통째로 뺐다 → 토글 조건문으로 감싼 봇('무림 속으로')은 키워드 로어 765개 중 449개를 하나도 못 알아봤다.
// 키로 켜지는 글이면 토글 조건이 있어도 매 턴 바뀔 수 있다 → 빼지 않는다(항상 켜진 토글 글은 alwaysActive·빈 키로 이미 빠짐)
// ② 겹친 조건문({{#if {{? …}}}})은 안쪽만 지워져 첫머리가 달랐다 → 안쪽부터 끝까지 지운다 ③ 일부 조건만 켜져 글이 달라져도 알아보게, 첫머리가 다르면 줄 단위로 비교한다
const sq = (t) => String(t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
function plainCbs(t) { let p, s = String(t ?? "").replace(/^\s*@@.*$/gm, ""); for (let i = 0; i < 12; i++) { p = s; s = s.replace(/\{\{[^{}]*\}\}/g, ""); if (p === s) break; } return s; }
const LINE_MIN = 12, BODY_MAX = 60000, CACHE_MAX = 8000, bodyCache = new Map();   // 로어북이 수백 개인 봇에서 매 턴 다시 다듬지 않게
function bodyOf(content) {
  const raw = String(content ?? ""); let b = bodyCache.get(raw); if (b) return b;
  const text = raw.length > BODY_MAX ? "" : plainCbs(raw); b = { all: sq(text), lines: new Set(text.split("\n").map(sq).filter((l) => l.length >= LINE_MIN)) };
  if (bodyCache.size >= CACHE_MAX) bodyCache.clear(); bodyCache.set(raw, b); return b;
}
export function keyedLoreKeys(messages, entries) {
  const bodies = (entries ?? []).filter((e) => e && e.mode !== "folder" && e.mode !== "constant" && !e.alwaysActive && String(e.key ?? "").trim()).map((e) => bodyOf(e.content)).filter((b) => b.all.length >= 20), out = [];
  if (!bodies.length) return out;
  (messages ?? []).forEach((m, i) => {
    if (!candidate(m, i) && !(i > 0 && m?.role === "user" && plain(m))) return;
    const t = sq(m.content); if (!t) return; let lines = null;
    const hit = bodies.some((b) => { if (b.all.length >= t.length / 2 && t.includes(b.all.slice(0, 60))) return true;
      lines ??= m.content.split("\n").map(sq).filter((l) => l.length >= LINE_MIN); if (lines.length < 3) return false;
      let n = 0; for (const l of lines) if (b.lines.has(l)) n += l.length; return n >= t.length / 2; });
    if (hit) out.push(headKey(m.content));
  });
  return out;
}
