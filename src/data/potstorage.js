// 리수폿 컨트롤러가 쓰는 저장소(pluginStorage 모양)를 Dusk 저장소 v3 위에 얹는 어댑터 (v1.6.4 4단계).
// 설정 → 인덱스 pot.settings · 위키 카탈로그 → 인덱스 pot.catalog · 채팅별 위키 → 폴더(botId·chatId).wiki
// 그 밖의 키(추적 기록 등)는 실제 pluginStorage로 그대로 보낸다. 인증 키는 이 어댑터를 거치지 않는다(LocalKeyStore).
const SETTINGS_KEY = "risupot.settings", CATALOG_KEY = "risupot.wiki.catalog.v1", WIKI_PREFIX = "risupot.wiki.v1:";

export const scopeIdsOf = (key) => {
  if (!String(key).startsWith(WIKI_PREFIX)) return null;
  const parts = String(key).slice(WIKI_PREFIX.length).split(":");
  if (parts.length !== 2) return null;
  try { return [decodeURIComponent(parts[0]), decodeURIComponent(parts[1])]; } catch { return null; }
};
import { followDefaults, noteEdits, POT_FOLLOW, POT_DEFAULTS } from "../engine/defaultfollow.js";
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const clone = (v) => v == null ? v : structuredClone(v);

// 직접 바꾸지 않은 리수폿 설정(기존 인물 로어북 검색)은 기본값을 따라간다. idx.pot.edited = 직접 바꾼 키
const followed = (v, edited) => { if (isObj(v?.settings)) followDefaults(v.settings, POT_DEFAULTS, Array.isArray(edited) ? edited : [], POT_FOLLOW); return v; };

export function createPotStorage(api, store) {
  const raw = api.pluginStorage;
  return {
    async getItem(key) {
      if (key === SETTINGS_KEY) { const idx = await store.getIndex(); return followed(clone(idx.pot?.settings ?? null), idx.pot?.edited); }
      if (key === CATALOG_KEY) return clone((await store.getIndex()).pot?.catalog ?? null);
      const ids = scopeIdsOf(key);
      if (ids) { const w = clone(await store.getWiki(ids[0], ids[1]));
        // 12-10 복구: 2.4.12 기록 고치기가 위키 문서에 붙인 lock·edited_ms 때문에 리수폿이 위키 전체를 읽지 못했다 → 읽을 때 뗀다(다음 저장 때 깨끗한 모양으로 남음)
        for (const d of Object.values(w?.documents ?? {})) if (d && typeof d === "object") { delete d.lock; delete d.edited_ms; }
        return w; }
      return raw.getItem(key);
    },
    // 12-21 가볍게: 위키 범위를 읽기 전용으로(복사 없이). 받은 값은 고치면 안 된다. lock·edited_ms가 붙은 옛 문서가 있으면 고친 사본을 준다
    async peekItem(key) {
      const ids = scopeIdsOf(key);
      if (!ids || typeof store.peekWiki !== "function") return this.getItem(key);
      const w = await store.peekWiki(ids[0], ids[1]);
      if (Object.values(w?.documents ?? {}).some((d) => d && typeof d === "object" && ("lock" in d || "edited_ms" in d))) return this.getItem(key);
      return w;
    },
    async setItem(key, value) {
      if (key === SETTINGS_KEY) {
        await store.updateIndex((idx) => {
          idx.pot ??= {};
          const prev = followed(clone(idx.pot.settings ?? null), idx.pot.edited);
          if (isObj(prev?.settings) && isObj(value?.settings)) idx.pot.edited = noteEdits(prev.settings, value.settings, idx.pot.edited, POT_FOLLOW);
          idx.pot.settings = clone(value);
        });
        return;
      }
      if (key === CATALOG_KEY) { await store.updateIndex((idx) => { idx.pot ??= {}; idx.pot.catalog = clone(value); }); return; }
      const ids = scopeIdsOf(key);
      if (ids) {
        const sc = isObj(value) ? value.scope : null;
        if (typeof store.updateWiki === "function") { await store.updateWiki(ids[0], ids[1], clone(value), { botName: sc?.characterName ?? "", chatName: sc?.chatName ?? "" }); return; }   // 12-21 가볍게(같은 결과)
        await store.updateFolder(ids[0], ids[1], (f) => {
          f.wiki = clone(value);
          if (sc?.characterName) f.botName ||= sc.characterName;
          if (sc?.chatName) f.chatName ||= sc.chatName;
        }, { botName: sc?.characterName ?? "", chatName: sc?.chatName ?? "" }, { fromRuntime: true });
        return;
      }
      return raw.setItem(key, value);
    },
    async removeItem(key) {
      if (key === SETTINGS_KEY) { await store.updateIndex((idx) => { if (idx.pot) idx.pot.settings = null; }); return; }
      if (key === CATALOG_KEY) { await store.updateIndex((idx) => { if (idx.pot) idx.pot.catalog = null; }); return; }
      const ids = scopeIdsOf(key);
      if (ids) {
        if (!(await store.getFolder(ids[0], ids[1]))) return;  // 없던 폴더를 새로 만들지 않는다
        await store.updateFolder(ids[0], ids[1], (f) => { f.wiki = null; }, {}, { fromRuntime: true });
        return;
      }
      return raw.removeItem?.(key);
    },
    async keys() {
      const idx = await store.getIndex();
      const wiki = Object.values(idx.folders ?? {}).filter((f) => f.counts?.wiki > 0).map((f) => `${WIKI_PREFIX}${encodeURIComponent(f.chaId)}:${encodeURIComponent(f.chatId)}`);
      const rest = typeof raw.keys === "function" ? await raw.keys() : [];
      return [...new Set([...wiki, ...rest.filter((k) => !String(k).startsWith(WIKI_PREFIX))])];
    }
  };
}
