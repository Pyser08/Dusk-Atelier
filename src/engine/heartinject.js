// 마음 충돌 엔진 → 기억 블록 줄. 폴더(장기기억)에서 입력을 읽기만 하고 쓰지 않는다.
// 관성·쉬는 문장은 채팅 key별 메모리에만(guides.js와 같은 방식, 저장소·토큰 영향 없음).
import { pairView, intimacyOf } from "./memoryhuman.js";
import { heartOf, pickHeartLine, heartLine, HEART_TITLE } from "./mixedheart.js";
import { HEART_LINES } from "../data/heartlines.js";

export const HEART_MAX = 2;
const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const namesOf = (d) => [d.title, ...(d.aliases ?? [])].filter(Boolean);
const charDocs = (f) => Object.values(f?.wiki?.documents ?? {}).filter((d) => d?.type === "Character" && d.title && !/\{\{user\}\}/i.test(d.title));

const USER = "{{user}}", isUser = (n) => /^\{\{user\}\}$/i.test(String(n ?? "").trim());
export function heartSignals(f, name, other, { text = "", turn = 0, present = [] } = {}) {
  const d = isUser(name) ? { id: null, title: USER, aliases: [] } : charDocs(f).find((x) => namesOf(x).some((n) => nk(n) === nk(name))); if (!d) return null;   // 유저: 문서·성격 축 없이 감정·관계만
  const pv = pairView(f, namesOf(d), other, turn), tags = pv.feel?.ab?.tags;
  if (!tags || !Object.keys(tags).length) return null;
  const ax = f?.wiki?.people?.profiles?.[d.id]?.axes ?? {};
  const directness = Math.max(0, Math.min(100, (ax.expressionDirectness ?? 50) - ((ax.guardedness ?? 50) - 50) / 2));
  const low = String(text).normalize("NFKC").toLowerCase();
  const trig = (f?.nsfw?.[d.id]?.human?.trigger ?? []).flatMap((t) => String(t).split(/[\s,·/]+/)).filter((w) => w.length >= 2);
  const fat = f?.life?.p?.[d.id]?.fat ?? 0;
  return {
    tags, intim: intimacyOf(f, d.title, other, turn)?.v ?? 5,
    rifts: (pv.rifts ?? []).map((r) => ({ state: r.state, grudge: r.grudge })),
    belief: (pv.beliefs ?? []).some((b) => b.open && namesOf(d).some((n) => nk(n) === nk(b.who))),
    expGap: !!pv.exp, crowd: new Set(present.map(nk)).size >= 3,
    trigger: trig.some((w) => low.includes(w.toLowerCase())),
    cond: { tired: fat >= 70 }, axes: { directness },
  };
}

const mem = new Map();   // 채팅 key → { used: Map(문장→턴), last: Map(쌍→{k,m,t,before}) }
export function heartInject(f, { present = [], text = "", turn = 0, key = "", on = true, max = HEART_MAX, user = false } = {}) {   // user: 나 위키 문서(inject.meDoc)가 켜졌을 때 유저→인물도
  if (!on || !f) return "";
  let st = key ? mem.get(key) : null;
  if (!st) { st = { used: new Map(), last: new Map() }; if (key) { mem.set(key, st); if (mem.size > 50) mem.delete(mem.keys().next().value); } }
  const here = [...new Set(present.filter((x) => x && !isUser(x)))], cands = [];
  for (const name of user ? [...here, USER] : here) {
    let best = null;
    for (const other of isUser(name) ? here : [USER, ...here.filter((x) => nk(x) !== nk(name))]) {
      const s = heartSignals(f, name, other, { text, turn, present: here }); if (!s) continue;
      const pk = `${nk(name)}>${nk(other)}`, e = st.last.get(pk), prev = e ? (e.t === turn ? e.before : { k: e.k, m: e.m }) : null;
      const h = heartOf(s, { prev }); if (h && (!best || h.s > best.h.s)) best = { name, other, h, pk, e };
    }
    if (best) cands.push(best);
  }
  const picked = cands.sort((a, b) => b.h.s - a.h.s).slice(0, max), lines = [];
  for (const c of picked) {
    const used = new Map([...st.used].filter(([, t]) => t !== turn));   // 같은 턴(리롤)은 쉬게 하지 않음
    const line = pickHeartLine(HEART_LINES, c.h, { seed: `${key}|${turn}|${c.pk}`, used, turn }); if (!line) continue;
    st.used.set(line, turn);
    const before = c.e ? (c.e.t === turn ? c.e.before : { k: c.e.k, m: c.e.m }) : null;
    st.last.set(c.pk, { k: c.h.k, m: c.h.m, t: turn, before });
    lines.push(heartLine(c.name, c.other, line));
  }
  return lines.length ? [HEART_TITLE, ...lines].join("\n") : "";
}
