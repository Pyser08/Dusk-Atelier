// 리스 화면에 직접 그리는 것들(떠 있는 달·막대·스텔스·캐시 이펙트)을 실제 규칙 위에 띄운다. go(문서 얻기, 기록)만 바꾸면 진짜 리스 코드 위에서도 돈다.
import { createFabHub } from "../../src/data/fabhub.js"; import { MOONS } from "../../src/ui/moon/art.gen.js"; import { setMoons, moonOf } from "../../src/ui/moon/phase.js"; import { moonPalette } from "../../src/engine/moonpal.js";
import { createShell } from "../../src/data/stealth-shell.js"; import { buildStealth } from "../../src/data/stealth.js"; import { createCacheFx } from "../../src/ui/cachefx.js";
export async function go(getRootDocument, note, what) {
  setMoons(MOONS); const S = new Map(), db = { globalChatVariables: {} };
  const char = { name: "시로코", chatPage: 0, chats: [{ name: "첫 채팅" }], customModuleToggle: "밤=밤 장면\n말투=말투=select=반말,존댓말" };
  const api = { getRootDocument, pluginStorage: { getItem: async (k) => S.get(k) ?? null, setItem: async (k, v) => { S.set(k, v); } }, getDatabase: async () => ({ ...db, customPromptTemplateToggle: char.customModuleToggle, username: "나" }), setDatabaseLite: async (p) => { Object.assign(db, p); note("vars", JSON.stringify(db.globalChatVariables)); }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => char, getCharacter: async () => char };
  const log = (...m) => note("log", m.join(" "));
  if (what === "moon" || what === "bar") {
    const hub = createFabHub(api, { style: what, log, paint: () => ({ moon: moonOf(0.75), c: moonPalette(null, true) }), onEdit: () => note("open", "edit") }), it = (key, title) => ({ key, title, open: () => note("open", key) }); let fair = false;
    hub.setCore([it("home", "Dusk 열기"), it("quick", "빠른 설정"), it("wiki", "인물위키"), it("find", "찾기"), { key: "fair", title: "공정한 전개", toggle: { get: () => fair, set: async (v) => { fair = v; note("fair", v); return true; } } }]);
    await hub.setChoice(["home", "quick", "wiki", "find", "fair"]); if (what === "bar") { await hub.add(it("relmap", "관계도")); await hub.add(it("regress", "회귀")); } await hub.setShown(true); note("ready", 1); globalThis.HUB = hub;
  } else if (what === "stealth") { const d = await getRootDocument(), css = await d.createElement("style"); await css.setInnerText(buildStealth("claude", { scheme: "dark" }).css); await (await d.querySelector("body")).appendChild(css);   // 리스 테마 칸에 들어가는 색
    const s = createShell(api, { kind: "claude", title: "Claude", user: "나", log, widgetHome: false }); globalThis.SHELL = s; await s.refresh(); note("ready", Object.keys(s).join(",")); }
  else { const fx = createCacheFx(api, { life: 60000 }); note("ready", await fx.test(97)); }
}
