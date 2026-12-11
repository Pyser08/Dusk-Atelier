// 12-09 신고 #119: 지금 봇·켜진 모듈의 표시 정규식을 읽어 Dusk 상자 자리를 정한다(engine/boxplace). 봇·채팅 위치별로 30초 캐시.
// 못 읽으면 정규식 없이(예전처럼 끝에 붙임). 캐릭터는 공유 캐시(readChar)로 읽는다.
// 12-11 성능: 표시 훅은 메시지마다·다시 그릴 때마다 불린다.
//  - 자리 계산(봇 정규식을 줄마다 돌려 봄)은 글이 같으면 결과가 같으므로 글별로 기억한다(정규식이 바뀌면 비움).
//  - 지금 봇·채팅 번호는 1초 동안 한 번만 묻는다(상자마다 리스에 두 번씩 묻던 것).
import { readChar } from "./apiread.js";
import { displayRules, placeBox, boxSpot } from "../engine/boxplace.js";
import { sharedPerf } from "./perf.js";

const TTL = 30e3, POS_TTL = 1000, SPOT_MAX = 300;
// 게이지·로어북 버튼·캐시·호출 표시가 각자 만들면 30초마다 봇·모듈을 네 번씩 읽는다 → 같은 api면 하나를 같이 쓴다(옵션을 준 시험은 따로)
const shared = new WeakMap();
export function createBoxPlacer(api, opts) {
  if (opts || !api || typeof api !== "object") return makePlacer(api, opts);
  let p = shared.get(api); if (!p) shared.set(api, (p = makePlacer(api)));
  return p;
}
function makePlacer(api, { now = () => Date.now(), perf = sharedPerf() } = {}) {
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
    if (memo && memo.key === key && now() - memo.at < TTL) return memo.rules;
    loading ??= (async () => {
      try {
        const ch = ci >= 0 ? await readChar(api, ci) : null, chat = ch?.chats?.[ti];
        let db = null; try { db = await api.getDatabase?.(["modules", "enabledModules"]); } catch { db = null; }
        const on = new Set([...(db?.enabledModules ?? []), ...(ch?.modules ?? []), ...(chat?.modules ?? [])]);
        const mods = (Array.isArray(db?.modules) ? db.modules : []).filter((m) => on.has(m?.id)).flatMap((m) => (Array.isArray(m?.regex) ? m.regex : []));
        setRules(key, displayRules([...(Array.isArray(ch?.customscript) ? ch.customscript : []), ...mods]));
      } catch { setRules(key, []); }
      return memo.rules;
    })().finally(() => { loading = null; });
    return loading;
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
  async function place(text, html) {
    if (!html) return text;
    let r = []; try { r = await rules(); } catch { r = []; }
    const t = String(text ?? "");
    if (t.includes("<!--dusk-boxes-->") || !r.length) return placeBox(t, html, r);
    return placeBox(t, html, r, spotFor(t, r));
  }
  return { place, rules, drop: () => { memo = null; pos = null; spots.clear(); } };
}
