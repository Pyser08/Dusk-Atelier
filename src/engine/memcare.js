// 장기기억 0.3.75 기억 돌보기(순수): ① 로어북 밖 NPC 후보함 ② 같은 사람 기록 합치기 ③ 기억 건강 검진 요약.
// 저장 위치는 폴더의 새 칸 folder.extra.npc(후보)뿐이고, 합치기는 기존 칸(emo·talk·faces·extra.ties)을 그 모양 그대로 고친다.
import { keyOf } from "./memoryhuman.js";
import { duplicateGroups } from "./peopledupe.js";

const nk = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const cut = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

// ── ① NPC 후보함 ─────────────────────────────
export const CAND_SUGGEST_AT = 5;   // 이만큼 나오면 '문서로 만들까요?'를 앞에 띄운다
// Writer 봉투(JSON)에서 빠진 인물의 첫 글 한 줄(본문 인용 대신 기록기가 쓴 요약)
export function droppedInfo(env, titles) {
  const want = new Set((titles ?? []).map(nk)), out = [];
  for (const d of Array.isArray(env?.documents) ? env.documents : []) {
    if (d?.operation !== "create" || !want.has(nk(d.title))) continue;
    const e = (d.entries ?? []).find((x) => typeof x?.text === "string" && x.text.trim());
    out.push({ title: String(d.title), aliases: (d.aliases_add ?? []).map(String).slice(0, 6), quote: cut(e?.text, 120) });
  }
  for (const t of titles ?? []) if (!out.some((x) => nk(x.title) === nk(t))) out.push({ title: String(t), aliases: [], quote: "" });
  return out;
}
// 폴더에 후보를 쌓는다(같은 이름이면 횟수 +1). 이미 문서가 있거나 무시한 이름은 건너뛴다. 반환: 새로 '제안할 만해진' 이름들
export function noteCandidates(folder, list, { turn = 0, now = Date.now(), hasDoc = () => false } = {}) {
  folder.extra ??= {}; const box = (folder.extra.npc ??= {}); const ripe = [];
  for (const x of list ?? []) {
    const k = nk(x.title); if (!k || hasDoc(x.title)) continue;
    const c = box[k] ?? { name: cut(x.title, 40), aliases: [], n: 0, first: now, turn };
    if (c.ignored) continue;
    c.n += 1; c.last = now; c.lastTurn = turn;
    c.aliases = [...new Set([...(c.aliases ?? []), ...(x.aliases ?? [])].map((a) => cut(a, 40)).filter(Boolean))].slice(0, 8);
    if (x.quote) c.quote = x.quote;
    box[k] = c;
    if (c.n === CAND_SUGGEST_AT) ripe.push(c.name);
  }
  const keys = Object.keys(box);   // 오래된 것부터 100개까지
  if (keys.length > 100) for (const k of keys.sort((a, b) => (box[a].last ?? 0) - (box[b].last ?? 0)).slice(0, keys.length - 100)) delete box[k];
  return ripe;
}
export function candidateList(folder, { withIgnored = false } = {}) {
  return Object.entries(folder?.extra?.npc ?? {}).filter(([, c]) => withIgnored || !c.ignored).map(([k, c]) => ({ k, ...c })).sort((a, b) => b.n - a.n || (b.last ?? 0) - (a.last ?? 0));
}
export function resolveCandidate(folder, k, action) {
  const c = folder?.extra?.npc?.[k]; if (!c) return null;
  if (action === "ignore") c.ignored = true; else if (action === "unignore") delete c.ignored; else delete folder.extra.npc[k];   // made·drop
  return c;
}

// ── ② 같은 사람 기록 합치기 ──────────────────────
// 같은 두 사람의 감정·호칭·태도·관계 종류가 이름만 달리(별칭·{{user}}/유저 이름·영문/한글) 여러 칸에 쌓인 것을 찾는다.
// userNames: 유저를 가리키는 이름들({{user}}로 모은다)
function canonFn(folder, userNames = []) {
  const K = keyOf(folder), me = new Set(["{{user}}", ...userNames].map(nk).filter(Boolean));
  return (n) => (me.has(nk(n)) ? "{{user}}" : K(n));
}
const KINDS = [
  { kind: "emo", map: (f) => f.emo, a: "from", b: "to", dir: true },
  { kind: "talk", map: (f) => f.talk, a: "from", b: "to", dir: true },
  { kind: "face", map: (f) => f.faces, a: "who", b: "to", dir: true },
  { kind: "tie", map: (f) => f.extra?.ties, a: "a", b: "b", dir: false },
];
export function findSplits(folder, { userNames = [] } = {}) {
  const C = canonFn(folder, userNames), out = [];
  for (const K of KINDS) {
    const groups = new Map();
    for (const [k, e] of Object.entries(K.map(folder) ?? {})) {
      if (!e) continue;
      const a = C(e[K.a]), b = C(e[K.b]); if (!a || !b) continue;
      const g = K.dir ? `${a}>${b}` : [a, b].sort().join("|");
      if (!groups.has(g)) groups.set(g, []); groups.get(g).push(k);
    }
    for (const [g, keys] of groups) if (keys.length > 1) out.push({ kind: K.kind, pair: g, keys, names: keys.map((k) => { const e = K.map(folder)[k]; return `${e[K.a]} → ${e[K.b]}`; }) });
  }
  return out;
}
const lastAt = (e) => Math.max(e?.at_ms ?? 0, ...((e?.log ?? []).map((l) => l?.at_ms ?? 0)));
// 합친다. 감정: 감정마다 가장 최근에 바뀐 칸의 값, 기록(log)은 합쳐 시간순, 잠금은 모두. 호칭·태도: 직접 정한(잠긴) 것 → 최근 것. 관계 종류: 모두 합침.
// 남기는 칸은 {{user}} 쪽 이름으로 적힌 칸(없으면 가장 최근 칸). 반환: 합친 묶음 수
export function mergeSplits(folder, splits) {
  let n = 0;
  for (const s of splits ?? []) {
    const K = KINDS.find((x) => x.kind === s.kind), map = K?.map(folder); if (!map) continue;
    const ents = s.keys.map((k) => [k, map[k]]).filter(([, e]) => e); if (ents.length < 2) continue;
    const userSide = (e) => /\{\{user\}\}/i.test(`${e[K.a]}|${e[K.b]}`);
    const keep = [...ents].sort(([, x], [, y]) => (userSide(y) - userSide(x)) || (lastAt(y) - lastAt(x)))[0];
    let merged;
    if (s.kind === "emo") {
      const tags = {}, when = {}, lock = {};
      for (const [, e] of ents) {
        for (const [t, v] of Object.entries(e.tags ?? {})) {
          const at = Math.max(0, ...(e.log ?? []).filter((l) => l?.t && t in l.t).map((l) => l.at_ms ?? 0));
          if (!(t in tags) || at >= when[t]) { tags[t] = v; when[t] = at; }
        }
        Object.assign(lock, e.lock ?? {});
      }
      const log = ents.flatMap(([, e]) => e.log ?? []).sort((a, b) => (a.at_ms ?? 0) - (b.at_ms ?? 0)).slice(-60);
      merged = { ...keep[1], tags, log, ...(Object.keys(lock).length ? { lock } : {}) };
    } else if (s.kind === "tie") {
      const kinds = {}; for (const [, e] of ents) Object.assign(kinds, e.kinds ?? {});
      merged = { ...keep[1], kinds, ...(ents.some(([, e]) => e.lock) ? { lock: true } : {}) };
    } else {
      merged = [...ents].sort(([, x], [, y]) => (!!y.lock - !!x.lock) || (lastAt(y) - lastAt(x)))[0][1];
    }
    for (const [k] of ents) delete map[k];
    map[keep[0]] = merged; n++;
  }
  return n;
}

// 12-13 신고 #182: 한 사람이 탁세빈 · Tak Sebin처럼 두 인물로 나뉘었는데 검진이 못 봤다. 찾기만 하고 합치기는 사람이 누른다({{user}}는 뺀다)
export const samePeople = (folder) => duplicateGroups(folder, { visible: (p) => !/^\{\{user\}\}$/i.test(String(p?.name ?? "").trim()) }).filter((g) => !g.some((e) => /^\{\{user\}\}$/i.test(String(e.name ?? "").trim())));

// ── ⑤ 기억 건강 검진 ──────────────────────────
// fails: 실패 기록 [{at, area}], gaps: 새 기능 빈칸, retry: 기록 못 한 응답 수, vecBytes: 임베딩 저장 크기
export function healthOf(folder, { userNames = [], fails = [], gaps = [], retry = 0, vecBytes = 0, now = Date.now() } = {}) {
  const splits = findSplits(folder, { userNames }), cands = candidateList(folder), dups = samePeople(folder);
  const day = fails.filter((x) => now - (x.at ?? 0) < 864e5);
  const items = [
    { key: "retry", label: "기록 못 한 응답", n: retry, level: retry ? "warn" : "ok", hint: retry ? "다시 하기를 누르면 차례로 기록해요." : "모두 기록됐어요." },
    { key: "split", label: "갈라진 기록", n: splits.length, level: splits.length ? "warn" : "ok", hint: splits.length ? "같은 사람 기록이 이름별로 나뉘어 있어요. 합치면 감정·호칭이 한 칸으로 모여요." : "갈라진 기록이 없어요." },
    { key: "cand", label: "로어북 밖 인물 후보", n: cands.length, level: cands.some((c) => c.n >= CAND_SUGGEST_AT) ? "warn" : "ok", hint: cands.length ? "자주 나오는 인물은 문서로 만들 수 있어요." : "후보가 없어요." },
    { key: "gap", label: "비어 있는 칸", n: gaps.length, level: gaps.length ? "info" : "ok", hint: gaps.length ? `${gaps.map((g) => g.label).join("·")} — 응답이 오면 뒤에서 채워요.` : "빈칸이 없어요." },
    { key: "dup", label: "이름 때문에 나뉜 인물", n: dups.length, level: dups.length ? "warn" : "ok", hint: dups.length ? "한 사람이 이름 표기 때문에 나뉜 것 같아요. 아래에서 확인하고 합칠 수 있어요." : "나뉜 인물이 없어요." },
    { key: "fail", label: "최근 24시간 실패", n: day.length, level: day.length >= 3 ? "warn" : day.length ? "info" : "ok", hint: day.length ? [...new Set(day.map((x) => x.area))].slice(0, 4).join(", ") : "실패가 없어요." },
    { key: "vec", label: "임베딩 저장 크기", n: Math.round(vecBytes / 1048576 * 10) / 10, unit: "MB", level: vecBytes > 6 * 1048576 ? "warn" : "ok", hint: vecBytes > 6 * 1048576 ? "크면 모바일이 느려질 수 있어요. 임베딩 설정에서 비울 수 있어요." : "" },
  ];
  return { items, splits, cands, dups, score: items.filter((x) => x.level === "warn").length };
}
