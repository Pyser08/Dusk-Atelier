// 연애 범위(순수): 어떤 성별 조합에 이성적 호감(끌림)·썸·연애 사건을 허용할지. 설정 inject.romance = { hetero, gl, bl }.
// 기본: 이성애·GL 켬, BL 끔(신고: 남캐로 하는데 모든 남캐가 나에게 호감). 성별을 모르는 쪽이 있으면 막지 않는다.
import { genderOf } from "./gender.js";

export const DEFAULT_SCOPE = Object.freeze({ hetero: true, gl: true, bl: false });
export const normScope = (s) => ({ hetero: s?.hetero !== false, gl: s?.gl !== false, bl: s?.bl === true });

const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const isUser = (n) => /^\{\{user\}\}$/i.test(String(n ?? "").trim());

// 이름 → "m" | "f" | null. {{user}}는 나(actor:user), 나머지는 위키 인물 문서(제목·별칭)
export function genderByName(folder, name) {
  if (isUser(name)) { const g = folder?.gender?.["actor:user"]?.g; return g === "m" || g === "f" ? g : null; }
  const k = nk(name);
  const d = Object.values(folder?.wiki?.documents ?? {}).find((x) => x?.type === "Character" && [x.title, ...(x.aliases ?? [])].some((n) => nk(n) === k));
  if (d) return genderOf(folder, d);
  const o = folder?.orient?.[k]?.g; return o === "m" || o === "f" ? o : null;
}

export function pairAllowed(folder, a, b, scope = DEFAULT_SCOPE) {
  const s = normScope(scope), ga = genderByName(folder, a), gb = genderByName(folder, b);
  if (!ga || !gb) return true;
  if (ga !== gb) return s.hetero;
  return ga === "f" ? s.gl : s.bl;
}

// 꺼진 조합만 알리는 고정 문장(설정이 같으면 매 턴 같은 글 — 캐시 안전). 다 켜져 있으면 "".
export function scopeRule(scope) {
  const s = normScope(scope), off = [];
  if (!s.bl) off.push("two male characters");
  if (!s.gl) off.push("two female characters");
  if (!s.hetero) off.push("a male and a female character");
  if (!off.length) return "";
  return `Romance scope (user setting): no romantic or sexual attraction, flirting, blushing or jealousy between ${off.join(", or between ")} — friendship, respect and loyalty only. Animals and non-human creatures do not fall in love with {{user}} unless the story clearly makes them people.`;
}
