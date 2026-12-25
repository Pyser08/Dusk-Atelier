// 본체 꾸미기 객체의 속을 새 엔진으로 바꿔 끼우고 되돌리는 일(화면 모듈을 부르지 않는다 → tests/kitaddon.test.js가 바로 시험한다)
import { KITS_KEY } from "../../src/data/kitstore.js";

export const say = (m, e) => console.log(`[Dusk 리스 꾸미기 애드온] ${m}`, e ?? "");
export const parse = (v) => { try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return null; } };
/** 저장된 글 → 새 엔진이 읽을 글 */
export const unveil = (v) => { const o = parse(v); if (!o || typeof o !== "object" || !o.kx) return v; const { kx, ...s } = o; return JSON.stringify({ ...s, off: kx.off === true, put: kx.put ?? null }); };
/** 새 엔진이 쓸 글 → 본체 눈에는 멈춰 있는 글 */
export const veil = (v) => { const o = parse(v); if (!o || typeof o !== "object") return v; return JSON.stringify({ ...o, off: true, put: null, kx: { off: o.off === true, put: o.put ?? null } }); };
export function veiledApi(api) {
  const st = api.pluginStorage, store = { getItem: async (k) => { const v = await st.getItem(k); return k === KITS_KEY ? unveil(v) : v; }, setItem: (k, v) => st.setItem(k, k === KITS_KEY ? veil(v) : v), removeItem: (k) => (typeof st.removeItem === "function" ? st.removeItem(k) : st.setItem(k, "")) };
  return new Proxy(api, { get: (t, k) => (k === "pluginStorage" ? store : Reflect.get(t, k)) });
}
export const until = async (f, ms = 15e3) => { for (let t = 0; t < ms; t += 200) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 200)); } return null; };
const choice = (S, off = S.off) => ({ def: S.def, bots: { ...S.bots }, off });

/** kits: 본체의 꾸미기 객체, make(api): 새 엔진 만들기. 돌려주는 함수를 부르면 본체 것으로 돌아간다 */
export async function takeOver(api, kits, make) {
  const orig = { ...kits }, box = orig.store, undel = box.undel; await box.load();
  // 본체가 입혀 둔 것이 있으면 먼저 벗긴다(고른 것은 남는다). 그다음 진짜 상태를 적어 둔다
  const seen = parse(await api.pluginStorage.getItem(KITS_KEY)), off = seen?.kx ? seen.kx.off === true : box.S.off;
  if (!seen?.kx) { await orig.yield().catch((e) => say("본체 꾸미기 멈추기", e?.message ?? e)); await api.pluginStorage.setItem(KITS_KEY, veil(JSON.stringify({ ...box.S, off, put: box.S.put }))); }
  const next = make(veiledApi(api));
  // 이미 열려 있는 화면은 본체 객체를 구독하고 있다 → 본체의 알림(undel이 끝나면 부른다)을 빌려 알린다
  const ping = () => { box.undel = async () => {}; Promise.resolve(orig.undel(null)).catch(() => {}).finally(() => { box.undel = undel; }); };
  box.S.off = true; const { subscribe, ...rest } = next; subscribe(ping); Object.assign(kits, rest);
  const ready = next.start().catch((e) => say("시작 실패", e?.message ?? e)).finally(ping);
  return { next, ready, async back() {
    await ready; await next.store.load(); const S = next.store.S, want = choice(S), list = structuredClone(S.list), alt = { ...S.alt }, pos = { ...S.pos }, base = S.base;
    await next.yield().catch((e) => say("벗기기", e?.message ?? e)); await next.stop().catch(() => {});
    Object.assign(kits, orig); Object.assign(box.S, { list, alt, pos, base, off: true, put: null, def: want.def, bots: want.bots }); await box.save();
    const r = want.off ? { ok: true } : await orig.restore(want).catch((e) => ({ ok: false, error: e?.message }));
    // 본체가 아직 못 입히는 리스(포켓리스·리스바드)면 고른 것을 적어 두었다가 애드온을 다시 켤 때 이어 쓴다
    if (!r.ok) { say("본체 꾸미기로는 이 리스에 입힐 수 없어요", r.error); await api.pluginStorage.setItem(KITS_KEY, veil(JSON.stringify({ ...box.S, ...want }))); }
    ping();
  } };
}

/** 떠 있는 달에 ‘버튼 자리 옮기기’를 붙인다(그 버튼이 없는 본체에서만). 달을 쓰지 않는 사람에게 갑자기 띄우지 않는다. 돌려주는 함수를 부르면 뗀다 */
export async function addFab(fab, open, { wait = 20e3, moon = true, pic = "" } = {}) {
  if (!moon || typeof fab?.add !== "function" || typeof fab.choice !== "function") return null;
  const icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:23px;height:23px;display:block;pointer-events:none">${pic}</svg>`;
  for (let t = 0; ; t += 500) {
    const c = await fab.choice().catch(() => null); if (!c || c.have.some((x) => x.key === "kitmove")) return null;
    if (c.shown || c.have.some((x) => x.addon)) return fab.add({ key: "kitmove", title: "버튼 자리 옮기기", order: 60, icon, open });
    if (t >= wait) return null; await new Promise((r) => setTimeout(r, 500));
  }
}
