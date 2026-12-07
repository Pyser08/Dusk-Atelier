// 12-07 스텔스가 안 풀림: 백업이 없거나 스텔스로 오염됐으면 끄기가 흔적을 지운다
import assert from "node:assert/strict";
import { disableStealth, enableStealth } from "../src/data/stealth-apply.js";
const mk = (db) => { const store = {}; return { db, store, pluginStorage: { getItem: async (k) => store[k] ?? null, setItem: async (k, v) => { store[k] = v; } }, getDatabase: async () => ({ ...db }), setDatabaseLite: async (p) => Object.assign(db, p) }; };
const ST = { css: "/* Dusk Theme · x */\n/* Dusk Stealth · 클로드 */ a{}", html: '<div class="st-msg"></div>' };
{ const api = mk({ customCSS: ST.css, guiHTML: ST.html, theme: "customHTML" });   // 백업 없음
  await disableStealth(api, { active: null });
  assert.equal(api.db.customCSS, ""); assert.equal(api.db.guiHTML, ""); assert.equal(api.db.theme, "standard"); }
{ const api = mk({ customCSS: ST.css, guiHTML: ST.html, theme: "customHTML" });   // 오염된 채로 다시 켰다 끄기
  const st = await enableStealth(api, "claude", { active: null });
  await disableStealth(api, st);
  assert.ok(!/Dusk Stealth/.test(api.db.customCSS)); assert.ok(!/st-msg/.test(api.db.guiHTML)); }
{ const api = mk({ customCSS: "mine", guiHTML: "", theme: "waifu" });   // 정상
  const st = await enableStealth(api, "claude", { active: null });
  assert.ok(/Dusk Stealth/.test(api.db.customCSS));
  await disableStealth(api, st);
  assert.equal(api.db.customCSS, "mine"); assert.equal(api.db.theme, "waifu"); }
console.log("stealth-stuck ok");
