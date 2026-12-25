// '달' 리스 꾸미기의 데이터 쪽: 입히고 되돌리는 일은 data/kitlive.js가 하고, 여기서는 화면에 보일 것만 고른다.
import { parseKit, kitSummary } from "../../data/risukit.js";
import { PLAIN } from "../../data/kitstore.js";
import { KIT_SKILL, KIT_STARTERS } from "../../data/kitstarters.gen.js";

/** 작은 미리보기에 쓸 것만 */
const face = (k) => { const L = k.look, c = L.colors; return { bg: c.bg, panel: c.panel, raise: c.raise, text: c.text, sub: c.sub, ac: c.accent, on: c.on, me: c.me, mt: c.meText, say: c.say, font: L.font, shape: L.shape, talk: L.talk, back: k.images[L.backdrop?.image] ?? "", dim: L.backdrop?.dim ?? 0, fall: k.images[L.fall?.image] ?? "", mark: k.images[L.mark] ?? "" }; };
export function createKitFeed(ctx, { changed }) {
  const K = ctx.kits, looks = new Map(); let off = null, starters = null;
  const lookOf = async (m) => { const key = `${m.id}|${m.at}`; if (!looks.has(key)) { const k = await K.store.kit(m.id); looks.set(key, k ? { v: face(k), two: !!k.look.alt, has: kitSummary(k) } : { v: null, two: false, has: [] }); } return looks.get(key); };
  const out = async () => { const s = K.state(), L = await Promise.all(s.list.map(async (m) => ({ ...m, ...(await lookOf(m)) }))); starters ??= KIT_STARTERS.map((t) => { const k = parseKit(t).kit; return { n: k.name, about: k.about, v: face(k) }; }); changed({ kit: { ...s, L, S: starters } }); };
  const did = (r) => { if (!r.ok) throw new Error(r.error); return r; };
  return {
    PLAIN, skill: KIT_SKILL,
    load: async () => { await K.store.load(); off ??= K.subscribe(() => { out().catch(() => {}); }); await out(); },
    use: async (id) => did(await K.use(id)), assign: async (ids, id) => did(await K.assign(ids, id)), power: async (v) => did(await (v ? K.on() : K.off())), back: async (was) => did(await K.restore(was)),
    add: (text) => K.add(text), starter: (i) => K.add(KIT_STARTERS[i]), del: (id) => K.del(id), undel: (w) => K.undel(w), move: ctx.moveButtons && (() => ctx.moveButtons()), alt: (id) => K.alt(id), raw: (id) => K.store.raw(id),
  };
}
