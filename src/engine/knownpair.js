// 12-23 두 사람이 ‘이야기 전부터 아는 사이’인지, ‘여기서 처음 만났는지’를 근거로 가린다(순수, 호출 없음).
// 예전엔 처음 같이 나온 장면이면 무조건 ‘처음 만남’으로 적어, 소꿉친구로 시작해도 ‘오늘 처음 만남’이 됐다(사용자 제보).
// 근거가 어느 쪽도 없으면 단정하지 않고 ‘처음 함께 나온 장면’이라고만 한다.
import { tieKind, TIE_BY_ID } from "./ties.js";

const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
const samePair = (x, a, b, K) => { const xa = K(x?.a), xb = K(x?.b), ka = K(a), kb = K(b); return (xa === ka && xb === kb) || (xa === kb && xb === ka); };
export const START_LABEL = Object.freeze({ close: "친함", friendly: "아는 사이", known: "알던 사이" });
export const START_RANK = Object.freeze({ known: 0, friendly: 1, close: 2 });
// 시작 관계(folder.start). 별칭·이름 표기가 달라도 찾는다(K = memoryhuman.keyOf(folder))
export function startOf(folder, a, b, K = key) {
  const s = folder?.start; if (!s) return null;
  return s[[key(a), key(b)].sort().join("|")] ?? Object.values(s).find((x) => samePair(x, a, b, K)) ?? null;
}
// 관계 종류만으로 ‘전부터 알던 사이’라고 볼 수 있는 것: ALWAYS는 언제 밝혀져도, EARLY는 처음 함께 나온 장면까지 밝혀졌을 때만(나중에 사귄 연인을 처음부터 알던 사이로 보지 않게)
const ALWAYS = new Set(["parent", "sibling", "twin", "relative", "childhood"]);
const EARLY = new Set([...ALWAYS, "spouse", "fiance", "inlaw", "family", "adopted", "sworn", "ex", "dating", "bestfriend", "friend", "penpal", "squad"]);
// 반환: { q?, ko?, at, rec: 근거가 된 기록 } 또는 null
export function knownBefore(folder, a, b, metAt = null, K = key) {
  const s = startOf(folder, a, b, K);
  if (s) return { level: s.level, q: s.q ?? "", at: s.at ?? null, rec: s };
  const early = (at) => metAt != null && at != null && at <= metAt && !(at === 0 && metAt > 0);   // at 0 = 직접 고친 관계(언제부터인지 모름)
  for (const e of Object.values(folder?.extra?.ties ?? {})) {
    if (!samePair(e, a, b, K)) continue;
    for (const [id, v] of Object.entries(e.kinds ?? {})) if (ALWAYS.has(id) || (EARLY.has(id) && early(v?.at))) return { ko: TIE_BY_ID[id].ko, at: v?.at ?? null, rec: e };
  }
  for (const t of Object.values(folder?.ties ?? {})) {
    if (t?.orphan || !samePair(t, a, b, K)) continue;
    const id = tieKind(t.kind); if (ALWAYS.has(id) || (EARLY.has(id) && early(t.at))) return { ko: String(t.kind).slice(0, 14), at: t.at ?? null, rec: t };
  }
  return null;
}
// ‘여기서 처음 만났다’는 근거: 기록기가 인용과 함께 적은 것(q) 또는 그 장면 요약이 처음 만났다고 적은 것. 옛일을 떠올리는 글(처음 만난 날을 회상)은 아니다
const MET_RE = /처음(?:으로)? ?(?:만나(?:게|서|고|며|자|\s|,|\.)|만났(?!을|던)|보는 사이|뵙|마주쳤)|첫 ?만남(?!\S? ?(?:을|를|의|때|이후|날)? ?(?:떠올|회상|기억|추억|이야기|때|이후))|초면|통성명|\b(?:meets?|met|meeting)\b[^.]{0,40}\bfor the first time\b|\bfirst(?:-time)? meeting\b|\bintroduc(?:es|ed) (?:himself|herself|themselves)\b/i;
export function metProof(folder, first, a, b) {
  if (!first) return false;
  if (first.q) return true;
  const named = (t, n) => key(n) === "{{user}}" ? /\{\{user\}\}/i.test(t) : t.includes(String(n));
  // 그 응답의 인물 기록(“민지와 처음 만났다”)도 근거다 — 주인이 한쪽, 글에 다른 쪽 이름이 있을 때만
  for (const p of Object.values(folder?.people ?? {})) for (const [me, you] of [[a, b], [b, a]]) if (key(p?.name) === key(me) && (p.records ?? []).some((r) => !r.orphan && r.at === first.at && MET_RE.test(String(r.act ?? "")) && named(String(r.act), you))) return true;
  const sc = (folder?.scenes ?? []).find((s) => !s.orphan && s.at === first.at); if (!sc) return false;
  const rows = [sc.sum, ...(sc.facts ?? [])].map((t) => String(t ?? "")).filter((t) => MET_RE.test(t)); if (!rows.length) return false;
  if ((sc.who ?? []).length <= 2) return true;
  return rows.some((t) => named(t, a) && named(t, b));
}
// 두 사람 이름만으로(별칭 맞춤): 처음 만났다는 근거가 있나
export function metSure(folder, a, b, K = key) {
  return metProof(folder, Object.values(folder?.romance?.firsts?.met ?? {}).filter((x) => samePair(x, a, b, K)).sort((x, y) => (x.at ?? 0) - (y.at ?? 0))[0] ?? null, a, b);
}
// 기록기 줄: knew|A|B|close·friendly·known·strangers|인용. 인용이 자료(ctx)에 그대로 있어야 받는다. setup에서 온 인용은 by로 표시(리롤해도 사라지지 않는 근거)
const LEVEL = [[/^(?:strangers?|new|초면|처음)/i, "strangers"], [/^(?:close|친|가까|가족|연인)/i, "close"], [/^(?:friend|아는|지인|안면)/i, "friendly"], [/^(?:known|알던|bad|enemy)/i, "known"]];
export const levelOf = (s) => LEVEL.find(([re]) => re.test(String(s ?? "").trim()))?.[1] ?? "";
export const KNEW_MAX = 6;
export function knewFrom(raw, who, { ctx = "", setup = "", quoteOk }) {
  const out = [], seen = new Set();
  for (const line of Array.isArray(raw) ? raw : String(raw ?? "").split(/\r?\n/)) {   // 줄 글 또는 parseLines 결과({tag, f})
    const f = typeof line === "object" ? [line.tag, ...(line.f ?? [])] : line.trim().replace(/^(?:[-*•>]+|\d+[.)])\s*/, "").split(/[|｜¦]/).map((x) => x.trim());
    if (!/^knew$/i.test(f[0] ?? "")) continue;
    const a = who(f[1]), b = who(f[2]), level = levelOf(f[3]), q = String(f[4] ?? "").replace(/^["“'‘]+|["”'’]+$/g, "").trim();
    if (!a || !b || key(a) === key(b) || !level || !q) continue;
    const fromSetup = !!setup && quoteOk(q, setup); if (!fromSetup && !quoteOk(q, ctx)) continue;
    const k = [key(a), key(b)].sort().join("|"); if (seen.has(k)) continue; seen.add(k);
    out.push({ a, b, level, q: q.slice(0, 60), ...(fromSetup ? { by: "setup" } : {}) });
    if (out.length >= KNEW_MAX) break;
  }
  return out;
}
