// 12-09 신고 #119: 지금 봇·켜진 모듈의 표시 정규식을 읽어 Dusk 상자 자리를 정한다(engine/boxplace). 봇·채팅 위치별로 5분 캐시(채팅을 바꾸면 바로 다시).
// 못 읽으면 정규식 없이(예전처럼 끝에 붙임). 캐릭터는 공유 캐시(readChar)로 읽는다.
// 12-11 성능: 표시 훅은 메시지마다·다시 그릴 때마다 불린다.
//  - 자리 계산(봇 정규식을 줄마다 돌려 봄)은 글이 같으면 결과가 같으므로 글별로 기억한다(정규식이 바뀌면 비움).
//  - 지금 봇·채팅 번호는 1초 동안 한 번만 묻는다(상자마다 리스에 두 번씩 묻던 것).
import { readChar } from "./apiread.js";
import { displayRules, placeBox, boxSpot } from "../engine/boxplace.js";
import { sharedPerf } from "./perf.js";

const TTL = 300e3, POS_TTL = 1000, SPOT_MAX = 300;   // 12-15 성능: 30초→5분. 봇 통째 읽기가 신고 기록 평균 0.93초(리스 화면이 그동안 멈춤). 채팅을 바꾸면 바로 다시 읽는다
// 게이지·로어북 버튼·캐시·호출 표시가 각자 만들면 30초마다 봇·모듈을 네 번씩 읽는다 → 같은 api면 하나를 같이 쓴다(옵션을 준 시험은 따로)
const shared = new WeakMap();
export function createBoxPlacer(api, opts) {
  if (opts || !api || typeof api !== "object") return makePlacer(api, opts);
  let p = shared.get(api); if (!p) shared.set(api, (p = makePlacer(api)));
  return p;
}
export const WAIT_MS = 300;
function makePlacer(api, { now = () => Date.now(), perf = sharedPerf(), waitMs = WAIT_MS } = {}) {
  let memo = null, loading = null, pos = null;
  const spots = new Map();   // 글 → 자리 (memo.rules 기준)
  function where() {
    if (pos && now() - pos.at < POS_TTL) return pos.p;
    const p = Promise.all([api.getCurrentCharacterIndex(), api.getCurrentChatIndex()]);
    pos = { at: now(), p }; p.catch(() => { pos = null; });
    return p;
  }
  async function rules() {
    let ci, ti;
    try { [ci, ti] = await where(); } catch { return []; }
    const key = `${ci}:${ti}`;
    const same = memo?.key === key;
    if (same && now() - memo.at < TTL) return memo.rules;
    // 12-14 성능: 30초마다 봇을 통째로 다시 읽는 동안(신고 기록 평균 0.8~4초) 모든 응답이 기다렸다 → 같은 채팅이면 읽어 둔 것으로 바로 그리고 새 값은 뒤에서 읽는다
    if (loading?.key !== key) loading = { key, at: now(), p: load(key, ci, ti) };
    return same ? memo.rules : loading.p;
  }
  function load(key, ci, ti) {
    const t0 = globalThis.performance?.now?.() ?? Date.now();
    return (async () => {
      try {
        const ch = ci >= 0 ? await readChar(api, ci, ti) : null, chat = ch?.chats?.[ti];
        let db = null; try { db = await api.getDatabase?.(["modules", "enabledModules"]); } catch { db = null; }
        const on = new Set([...(db?.enabledModules ?? []), ...(ch?.modules ?? []), ...(chat?.modules ?? [])]);
        const mods = (Array.isArray(db?.modules) ? db.modules : []).filter((m) => on.has(m?.id)).flatMap((m) => (Array.isArray(m?.regex) ? m.regex : []));
        const rs = displayRules([...(Array.isArray(ch?.customscript) ? ch.customscript : []), ...mods]);
        if (loading?.key === key) setRules(key, rs);   // 읽는 사이 채팅을 바꿨으면 새 채팅 값을 덮지 않는다
        return rs;
      } catch { if (loading?.key === key) setRules(key, memo?.key === key ? memo.rules : []); return memo?.key === key ? memo.rules : []; }
    })().finally(() => { if (loading?.key === key) loading = null; try { perf.add?.("box:봇 읽기", (globalThis.performance?.now?.() ?? Date.now()) - t0); } catch { /* 재기만 */ } });
  }
  const sig = (rs) => rs.map((r) => `${r.re.source}/${r.re.flags}>${r.out}`).join("\u0001");
  function setRules(key, rs) {
    const s = sig(rs);
    if (memo?.sig !== s) spots.clear();   // 정규식이 그대로면(30초마다 다시 읽음) 기억한 자리를 그대로 쓴다
    memo = { key, at: now(), rules: rs, sig: s };
  }
  function spotFor(text, r) {
    const t = String(text ?? "");
    const hit = spots.get(t);
    if (hit !== undefined) { spots.delete(t); spots.set(t, hit); return hit; }
    const s = perf.time("box:자리 계산", () => boxSpot(t, r));
    spots.set(t, s);
    while (spots.size > SPOT_MAX) spots.delete(spots.keys().next().value);
    return s;
  }
  // text에 html 상자를 넣는다(봇 패널 밖으로)
  async function place(text, html, { waitMs: limit = waitMs } = {}) {
    if (!html) return text;
    // 12-17 신고 #243·#244: 채팅을 열면 봇 통째 읽기(신고 기록 평균 2.7초, 최대 4.3초) 동안 보이는 응답이 모두 기다려 리스 화면이 멈췄다
    //   → 처음 읽는 동안은 WAIT_MS까지만 기다리고, 그래도 없으면 정규식 없이(글 끝에) 붙인다. 다 읽은 뒤 다시 그릴 때는 제자리로
    let r = []; try { const p = rules(); r = Array.isArray(p) ? p : await Promise.race([p, new Promise((ok) => setTimeout(() => ok(null), Math.max(0, limit - (loading ? now() - loading.at : 0))))]);   // 12-23 상자마다 새로 기다리지 않고, 읽기 시작부터 모두 합쳐 waitMs까지만
      if (r === null) { r = []; perf.add?.("box:읽기 안 기다림", limit); } } catch { r = []; }
    const t = String(text ?? "");
    if (t.includes("<!--dusk-boxes-->") || !r.length) return placeBox(t, html, r);
    return placeBox(t, html, r, spotFor(t, r));
  }
  return { place, rules, drop: () => { memo = null; pos = null; loading = null; spots.clear(); } };
}
