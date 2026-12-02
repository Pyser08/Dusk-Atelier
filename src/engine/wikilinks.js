// 2.4.0 위키 연결: 인물·장소·물건·세력·목표·소문·장면·관계가 서로를 가리키게 하는 색인(순수 로직, AI 호출 없음).
// 한 항목을 고르면 "이 항목과 엮인 것"을 모아 준다 — 인물 위키·세계 문서·관계도가 같은 색인을 쓴다.
// 이름 맞추기: 공백·대소문자 무시, 2글자 이상만 본문 언급으로 센다(한 글자 이름은 오탐이 많음).
import { extraOf, nk, WORLD_LABEL } from "./memextra.js";

export const LINK_KINDS = Object.freeze({ person: "인물", place: "장소", item: "물건", faction: "세력" });
const USER = nk("{{user}}");
const live = (r) => r && !r.orphan;

function entities(folder) {
  const e = extraOf(folder), out = [];
  const seen = new Set();
  const add = (kind, name, aliases = [], extra = {}) => {
    const k = nk(name); if (!k || k === USER || seen.has(kind + ":" + k)) return;
    seen.add(kind + ":" + k);
    out.push({ kind, key: k, name: String(name), names: [k, ...aliases.map(nk).filter(Boolean)], ...extra });
  };
  const docs = Object.values(folder?.wiki?.documents ?? {}).filter((d) => d?.type === "Character");
  for (const d of docs) add("person", d.title, d.aliases ?? []);
  for (const p of Object.values(folder?.people ?? {})) if (p?.name && (p.records ?? []).some(live)) add("person", p.name, p.aliases ?? []);
  for (const kind of Object.keys(WORLD_LABEL)) for (const w of Object.values(e.world[kind] ?? {})) if (w?.name) add(kind, w.name, [], { desc: w.desc ?? "", owner: w.owner ?? "", members: w.members ?? [] });
  return out;
}

// 본문에 이 항목 이름이 나오나
function mentions(text, ent) {
  const t = nk(text); if (!t) return false;
  return ent.names.some((n) => n.length >= 2 && t.includes(n));
}
const same = (name, ent) => ent.names.includes(nk(name));

// folder 한 번 읽어 색인을 만든다. 반환: { entities, of(kind, name) }
export function buildLinkIndex(folder) {
  const ents = entities(folder), e = extraOf(folder);
  const scenes = (folder?.scenes ?? []).filter(live);
  const goals = Object.values(e.goals ?? {}).flatMap((g) => (g.list ?? []).map((x) => ({ who: g.name, goal: x.goal, status: x.status ?? "active", prog: x.prog ?? 0, at: x.at })));
  const rumors = e.rumors ?? [];
  const find = (kind, name) => ents.find((x) => x.kind === kind && same(name, x)) ?? ents.find((x) => same(name, x)) ?? null;

  function of(kind, name) {
    const ent = find(kind, name);
    if (!ent) return null;
    const isP = ent.kind === "person";
    // 장면: 인물은 등장, 그 밖은 장소 칸·요약 언급
    const scs = scenes.filter((s) => isP ? (s.who ?? []).some((w) => same(w, ent)) : (same(s.place, ent) || mentions(s.place, ent) || mentions(s.sum, ent)));
    const rel = new Map();   // key → {ent, why:Set, n}
    const link = (other, why) => {
      if (!other || other === ent) return;
      const r = rel.get(other.kind + ":" + other.key) ?? { ...other, why: new Set(), n: 0 };
      r.why.add(why); r.n++; rel.set(other.kind + ":" + other.key, r);
    };
    for (const s of scs) {
      for (const w of s.who ?? []) { const o = find("person", w); if (o?.kind === "person") link(o, isP ? "같은 장면" : "여기 나옴"); }
      if (s.place) { const o = ents.find((x) => x.kind === "place" && (same(s.place, x) || mentions(s.place, x))); if (o) link(o, isP ? "가 본 곳" : "같은 장면"); }
      for (const o of ents) if (o.kind !== "person" && o.kind !== "place" && mentions(s.sum, o)) link(o, "장면에 나옴");
    }
    // 세계 문서 설명·주인·구성원
    for (const o of ents.filter((x) => x.kind !== "person")) {
      if (o === ent) {
        if (o.owner) link(find("person", o.owner), "주인");
        for (const mbr of o.members ?? []) link(find("person", mbr), "구성원");
        for (const x of ents) if (x !== o && mentions(o.desc, x)) link(x, "설명에 나옴");
        continue;
      }
      if (isP && (same(o.owner, ent))) link(o, "가진 것");
      if (isP && (o.members ?? []).some((mbr) => same(mbr, ent))) link(o, "소속");
      if (mentions(o.desc, ent)) link(o, "설명에 나옴");
    }
    // 목표: 인물 자신의 것 + 이 항목을 언급한 남의 목표
    const myGoals = goals.filter((g) => isP && same(g.who, ent));
    const aboutGoals = goals.filter((g) => !same(g.who, ent) && mentions(g.goal, ent));
    for (const g of aboutGoals) link(find("person", g.who), "목표에 나옴");
    for (const g of myGoals) for (const o of ents) if (o !== ent && mentions(g.goal, o)) link(o, "목표 대상");
    // 소문: 전한 사람·들은 사람·내용 언급
    const rums = rumors.filter((r) => same(r.from, ent) || same(r.to, ent) || mentions(r.info, ent));
    for (const r of rums) { link(find("person", r.from), "소문"); link(find("person", r.to), "소문"); for (const o of ents) if (o !== ent && mentions(r.info, o)) link(o, "소문에 나옴"); }
    // 인물끼리 관계(rels)
    if (isP) for (const pair of Object.values(folder?.rels ?? {})) {
      if (!(pair.items ?? []).some(live)) continue;
      if (same(pair.from, ent)) link(find("person", pair.to), "관계"); else if (same(pair.to, ent)) link(find("person", pair.from), "관계");
    }
    const related = [...rel.values()].filter((r) => r.key !== ent.key || r.kind !== ent.kind)
      .map((r) => ({ kind: r.kind, key: r.key, name: r.name, why: [...r.why], n: r.n }))
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ko"));
    return {
      ent: { kind: ent.kind, key: ent.key, name: ent.name },
      related,
      goals: myGoals, aboutGoals,
      rumors: rums.slice(-8),
      scenes: scs.slice(-6).map((s) => ({ at: s.at, sum: s.sum, place: s.place })),
    };
  }
  return { entities: ents.map(({ kind, key, name }) => ({ kind, key, name })), of };
}
