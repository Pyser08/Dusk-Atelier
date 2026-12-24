// 기억 화면의 인물 목록: 전부 담는다. 관계까지 따지는 비싼 계산(buildRelMap)은 중요한 사람들에게만 하고, 나머지는 값싼 정보로 잇는다.
// (12-23: 목록이 관계도 계산을 그대로 써서 12명에서 잘렸다)
import { buildRelMap, affinityOf } from "./relmap.js";

const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
const ME = key("{{user}}");
const cut = (s, n) => { const t = String(s ?? "").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const live = (r) => r && !r.orphan && r.valid !== false;

/** @returns {{name:string,uLabel:string,aff:number,sum:string,records:number}[]} 중요한 순서, 빠지는 사람 없음 */
export function castAll(folder, { deep = 40 } = {}) {
  let top = [];
  try { top = buildRelMap(folder ?? {}, { max: deep }).nodes.filter((n) => !n.persona); } catch { /* 계산이 안 되면 아래 값싼 목록으로 */ }
  const seen = new Set([...top.map((n) => n.id), ...(folder?.personas ?? []).map((p) => key(p.name)), ME]);
  const docs = Object.values(folder?.wiki?.documents ?? {}).filter((d) => d?.type === "Character");
  const title = (n) => { const k = key(n), d = docs.filter((x) => key(x.title) === k || (x.aliases ?? []).some((a) => key(a) === k)); return d.length === 1 ? String(d[0].title) : n; };
  const feel = new Map(Object.values(folder?.emo ?? {}).filter((x) => key(x?.to) === ME).map((x) => [key(x.from), x.tags]));
  const rest = [];
  for (const [pk, p] of Object.entries(folder?.people ?? {})) {
    const name = p?.name ?? pk, k = key(name), recs = (p?.records ?? []).filter(live);
    if (!p || p.orphan || !recs.length || seen.has(k)) continue;
    seen.add(k);
    const last = recs.reduce((a, b) => ((b.at ?? -1) >= (a.at ?? -1) ? b : a));
    rest.push({ id: k, name: title(name), uLabel: "", aff: affinityOf(feel.get(k), feel.has(k)), sum: cut(last.act, 90), records: recs.length, at: last.at ?? -1 });
  }
  return [...top, ...rest.sort((a, b) => b.records - a.records || b.at - a.at || a.name.localeCompare(b.name, "ko"))];
}
