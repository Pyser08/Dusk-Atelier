// 12-09 신고 #119: 지금 봇·켜진 모듈의 표시 정규식을 읽어 Dusk 상자 자리를 정한다(engine/boxplace). 봇·채팅 위치별로 30초 캐시.
// 못 읽으면 정규식 없이(예전처럼 끝에 붙임). 캐릭터는 공유 캐시(readChar)로 읽는다.
import { readChar } from "./apiread.js";
import { displayRules, placeBox } from "../engine/boxplace.js";

const TTL = 30e3;
export function createBoxPlacer(api, { now = () => Date.now() } = {}) {
  let memo = null, loading = null;
  async function rules() {
    let ci, ti;
    try { ci = await api.getCurrentCharacterIndex(); ti = await api.getCurrentChatIndex(); } catch { return []; }
    const key = `${ci}:${ti}`;
    if (memo && memo.key === key && now() - memo.at < TTL) return memo.rules;
    loading ??= (async () => {
      try {
        const ch = ci >= 0 ? await readChar(api, ci) : null, chat = ch?.chats?.[ti];
        let db = null; try { db = await api.getDatabase?.(["modules", "enabledModules"]); } catch { db = null; }
        const on = new Set([...(db?.enabledModules ?? []), ...(ch?.modules ?? []), ...(chat?.modules ?? [])]);
        const mods = (Array.isArray(db?.modules) ? db.modules : []).filter((m) => on.has(m?.id)).flatMap((m) => (Array.isArray(m?.regex) ? m.regex : []));
        memo = { key, at: now(), rules: displayRules([...(Array.isArray(ch?.customscript) ? ch.customscript : []), ...mods]) };
      } catch { memo = { key, at: now(), rules: [] }; }
      return memo.rules;
    })().finally(() => { loading = null; });
    return loading;
  }
  // text에 html 상자를 넣는다(봇 패널 밖으로)
  async function place(text, html) {
    if (!html) return text;
    let r = []; try { r = await rules(); } catch { r = []; }
    return placeBox(text, html, r);
  }
  return { place, rules, drop: () => { memo = null; } };
}
