// 12-06 신고(성인 프로필 ‘답에 이 인물이 없어요’): 여러 명을 한 번에 물으면 모델이 이름을 조금 다르게 적는다
// (괄호 별칭·호칭·성 빼기·영문 등). 정확히 같은 이름 → 별칭 → 한쪽이 다른 쪽을 품음(2글자 이상, 하나뿐일 때) → 남은 게 같은 수면 순서대로.
import { peopleImportMetadataKey as K } from "./pot/people-import-metadata.js";

const USERISH = /\{\{\s*user\s*\}\}/i, USER_WORDS = ["{{user}}", "user", "유저", "player", "플레이어", "나", "you"];
const base = (s) => K(String(s ?? "").replace(/[(（[【<].*?[)）\]】>]/gu, "").replace(/(씨|님|양|군|선배|후배)$/u, ""));
// list: 모델 답의 people 배열, people: 물은 인물 [{id, name, aliases?}] → Map(id → 답 항목)
export function matchPeopleReply(list, people) {
  const out = new Map(), used = new Set(), L = Array.isArray(list) ? list : [];
  const take = (p, i) => { out.set(p.id, L[i]); used.add(i); };
  const free = () => L.map((_, i) => i).filter((i) => !used.has(i) && L[i] && typeof L[i] === "object");
  const left = () => (people ?? []).filter((p) => !out.has(p.id));
  for (const p of left()) { const i = free().find((i) => K(L[i].name) === K(p.name)); if (i != null) take(p, i); }
  for (const p of left()) {
    const keys = [p.name, ...(p.aliases ?? []), ...(USERISH.test(String(p.name ?? "")) ? USER_WORDS : [])].map(base).filter(Boolean);   // 신고 #121: {{user}} 칸은 모델이 user·유저·플레이어로 적는다
    let hit = free().filter((i) => { const n = base(L[i].name), raw = K(L[i].name); return keys.includes(n) || keys.some((k) => raw.includes(k)); });
    if (hit.length !== 1) hit = free().filter((i) => { const n = base(L[i].name); return n.length >= 2 && keys.some((k) => k.length >= 2 && (k.includes(n) || n.includes(k))); });
    if (hit.length === 1) take(p, hit[0]);
  }
  const rest = left(), fr = free();
  if (rest.length && rest.length === fr.length && L.length === (people ?? []).length) rest.forEach((p, j) => take(p, fr[j]));
  // 신고 #121: 한 명만 남고 답에도 한 항목만 남았으면(다른 사람은 다 맞춤) 그 둘이 짝 — 영문·전체 이름 등으로 적어 못 맞춘 채 돈만 쓰던 것
  else if (rest.length === 1 && fr.length === 1) take(rest[0], fr[0]);
  return out;
}
