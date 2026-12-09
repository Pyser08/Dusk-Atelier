// 12-09 신고 #123(건의, 순수): 위키 인물 목록 순서 고르기. 지나가는 인물이 많아 중요한 인물을 찾기 어렵다는 건의.
// 나(유저)는 늘 맨 앞. 같은 값이면 원래 순서를 지킨다.
export const WIKI_SORTS = [
  ["default", "기본 순서"],
  ["important", "중요 인물 먼저"],
  ["count", "기록 많은 순"],
  ["recent", "최근 등장 순"],
  ["created", "만든 순"],
  ["name", "이름순"],
];
// info(row) → { me, important, count, last, created }
export function sortWikiRows(rows, mode, info) {
  const list = (Array.isArray(rows) ? rows : []).map((r, i) => ({ r, i, v: info(r) ?? {} }));
  const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : -Infinity);
  const by = {
    important: (a, b) => (!!b.v.important - !!a.v.important) || (num(b.v.count) - num(a.v.count)),
    count: (a, b) => num(b.v.count) - num(a.v.count),
    recent: (a, b) => num(b.v.last) - num(a.v.last),
    created: (a, b) => num(a.v.created === undefined ? Infinity : a.v.created) - num(b.v.created === undefined ? Infinity : b.v.created),
    name: (a, b) => String(a.r.name ?? "").localeCompare(String(b.r.name ?? ""), "ko"),
  }[mode] ?? (() => 0);
  return list.sort((a, b) => (!!b.v.me - !!a.v.me) || by(a, b) || a.i - b.i).map((x) => x.r);
}
