// 리스 꾸미기 파일 보관함: 목록·봇마다 고른 것·켜기 전 원래 모습은 한 칸(dusk.kits.v1)에, 파일 본문은 하나씩 따로 둔다(그림이 들어 있어 크다).
import { parseKit, kitSummary } from "./risukit.js";
import { normLayout } from "./risuskin.js";
export const KITS_KEY = "dusk.kits.v1", kitKey = (id) => `dusk.kit.v1.${id}`, myKey = (id) => `dusk.kitmy.v1.${id}`;
export const KIT_MAX = 40, MY_CHATS = 80, PLAIN = "-";   // PLAIN: 이 봇에서는 원래 리스 모습
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v), own = (o, k) => isObj(o) && Object.hasOwn(o, k);

/** 저장된 값을 믿지 않고 모양을 맞춘다. 지운 꾸미기를 가리키는 것은 버린다 */
export function normIndex(v) {
  const o = isObj(v) ? v : {}, list = (Array.isArray(o.list) ? o.list : []).filter((k) => isObj(k) && typeof k.id === "string" && /^[a-z0-9-]{1,40}$/.test(k.id)).map((k) => ({ id: k.id, name: String(k.name ?? "이름 없음").slice(0, 60), by: String(k.by ?? "").slice(0, 60), about: String(k.about ?? "").slice(0, 200), at: Number(k.at) || 0 })), has = new Set(list.map((k) => k.id));
  const bots = {}; for (const [c, id] of Object.entries(isObj(o.bots) ? o.bots : {})) if (c && c !== "__proto__" && (id === PLAIN || has.has(id))) bots[c] = id;
  const b = isObj(o.base) ? o.base : null;
  return { v: 1, list, def: has.has(o.def) ? o.def : null, bots, off: o.off === true, alt: Object.fromEntries(Object.entries(isObj(o.alt) ? o.alt : {}).filter(([k, x]) => has.has(k) && x === true)), pos: Object.fromEntries(Object.entries(isObj(o.pos) ? o.pos : {}).filter(([k, x]) => has.has(k) && isObj(x)).map(([k, x]) => [k, normLayout(x)])), put: typeof o.put === "string" && o.put ? o.put : null, base: b ? { theme: String(b.theme ?? ""), css: String(b.css ?? ""), html: String(b.html ?? "") } : null };
}
/** 이 봇에서 보일 꾸미기의 id. 없으면 null(원래 리스 모습) */
export function pickKit(S, cha) { if (S.off) return null; const b = cha ? S.bots[cha] : undefined; return b === PLAIN ? null : b ?? S.def ?? null; }
/** 리스 데이터에 적어 둘 꾸미기: 늘 쓰는 것이 있으면 그것(새로고침하면 처음부터 그 모습), 없으면 지금 보이는 것 */
export const restKit = (S, cha) => { const now = pickKit(S, cha); return now ? S.def ?? now : null; };

export function createKitStore(api, { now = Date.now } = {}) {
  const st = api.pluginStorage, read = async (k) => { const v = await st.getItem(k); if (v == null || v === "") return null; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return null; } }, drop = (k) => (typeof st.removeItem === "function" ? st.removeItem(k) : st.setItem(k, ""));
  let S = normIndex(null), loaded = null; const parsed = new Map();
  const save = () => st.setItem(KITS_KEY, JSON.stringify(S));
  const api2 = {
    get S() { return S; },
    load: () => (loaded ??= (async () => { S = normIndex(await read(KITS_KEY)); return S; })().catch((e) => { loaded = null; throw e; })), save,
    has: (id) => S.list.some((k) => k.id === id),
    raw: async (id) => { const v = await st.getItem(kitKey(id)); return typeof v === "string" ? v : v == null ? "" : JSON.stringify(v); },
    /** 풀어 놓은 꾸미기. 파일이 깨졌거나 사라졌으면 null */
    async kit(id) { if (parsed.has(id)) return parsed.get(id); const t = await api2.raw(id), r = t ? parseKit(t) : { ok: false }; if (r.ok) parsed.set(id, r.kit); return r.ok ? r.kit : null; },
    /** 파일 넣기. 같은 이름이 있으면 그 자리에서 새 것으로 바꾼다(봇마다 고른 것은 그대로) */
    async add(text) {
      const r = parseKit(text); if (!r.ok) return { ok: false, errors: r.errors, warns: r.warns ?? [] }; await api2.load();
      const old = S.list.find((k) => k.name === r.kit.name); if (!old && S.list.length >= KIT_MAX) return { ok: false, errors: [`꾸미기는 ${KIT_MAX}개까지 둘 수 있어요. 안 쓰는 것을 지운 뒤 다시 넣어 주세요.`], warns: [] };
      const id = old?.id ?? `k${now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, before = old ? await api2.raw(id) : null; await st.setItem(kitKey(id), typeof text === "string" ? text : JSON.stringify(text)); parsed.set(id, r.kit);
      const m = { id, name: r.kit.name, by: r.kit.by ?? "", about: r.kit.about ?? "", at: now() }; if (old) Object.assign(old, m); else S.list.push(m); await save(); return { ok: true, id, kit: r.kit, warns: r.warns, summary: kitSummary(r.kit), before };
    },
    async del(id) { const i = S.list.findIndex((k) => k.id === id); if (i < 0) return null; const was = { meta: S.list[i], raw: await api2.raw(id), my: await st.getItem(myKey(id)), def: S.def === id, pos: S.pos[id], bots: Object.keys(S.bots).filter((c) => S.bots[c] === id), i }; S.list.splice(i, 1); S = normIndex(S); await save(); await drop(kitKey(id)); await drop(myKey(id)); parsed.delete(id); return was; },
    async undel(was) { await st.setItem(kitKey(was.meta.id), was.raw); if (was.my) await st.setItem(myKey(was.meta.id), was.my); S.list.splice(was.i, 0, was.meta); if (was.def) S.def = was.meta.id; if (was.pos) S.pos[was.meta.id] = was.pos; for (const c of was.bots) S.bots[c] = was.meta.id; await save(); },
    /** 꾸미기가 기억하는 값: '*'는 모든 채팅에서 함께, 나머지는 채팅마다 */
    async my(id, chat) { const a = (await read(myKey(id))) ?? {}; return { ...(isObj(a["*"]) ? a["*"] : {}), ...(own(a, chat) ? a[chat] : {}) }; },
    async setMy(id, chat, v, per) { const a = (await read(myKey(id))) ?? {}, g = {}, c = {}; for (const [k, x] of Object.entries(v)) (per[k]?.per === "all" ? g : c)[k] = x; a["*"] = g; delete a[chat]; if (Object.keys(c).length) a[chat] = c; const ks = Object.keys(a).filter((k) => k !== "*"); for (const k of ks.slice(0, Math.max(0, ks.length - MY_CHATS))) delete a[k]; await st.setItem(myKey(id), JSON.stringify(a)); },
  };
  return api2;
}
