// 리스 꾸미기: 보관함, 봇마다 고르기, 입히기·원래대로
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createKits, kitNeeds, clock } from "../src/data/kitlive.js";
import { normIndex, pickKit, restKit, PLAIN, KITS_KEY } from "../src/data/kitstore.js";
import { parseKit, kitSkin } from "../src/data/risukit.js";
import { isSkin } from "../src/data/risuskin.js";

const FILES = [new URL("../docs/risu-skin/examples/", import.meta.url), new URL("./fixtures/kits/", import.meta.url)].flatMap((D) => readdirSync(D).filter((f) => f.endsWith(".json")).map((f) => readFileSync(new URL(f, D), "utf8")));
const kit = (name, bg, more = {}) => JSON.stringify({ risukit: 1, name, look: { colors: { bg, text: "#f4f4f4", accent: "#88aaff" } }, ...more });
/** 리스 흉내: 데이터, 플러그인 저장소, 화면의 <style id=customcss> 하나 */
function risu({ store = new Map(), db, deny = false } = {}) {
  db ??= { theme: "", customCSS: "body{color:red}", guiHTML: "", username: "안 주는 값", personas: [{ id: "p1", name: "나" }, { id: "p2", name: "묶은 나" }], selectedPersona: 0, characters: ["a", "b", "c"].map((id) => ({ chaId: id, name: id, chatPage: 0, chats: [{ id: "x", name: "첫 채팅", message: [] }, { id: "y", name: "둘째", message: [] }] })) };
  const R = { store, db, sel: -1, css: db.customCSS, veils: 0, writes: 0 }, el = () => ({ setAttribute: async (k, v) => { if (v === "kit-veil") R.veils++; }, setStyleAttribute: async () => {}, appendChild: async () => {}, remove: async () => {} });
  const style = { setTextContent: async (t) => { R.css = t; }, textContent: async () => R.css }, body = { appendChild: async () => {} };
  R.doc = { querySelector: async (s) => (s === "#customcss" ? style : s === "body" ? body : s.includes(".risu-seg") ? {} : null), createElement: async () => el(), addEventListener: async () => "id", removeEventListener: async () => {} };
  R.api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); }, removeItem: async (k) => { store.delete(k); } }, getDatabase: async (keys) => structuredClone(Object.fromEntries(keys.filter((k) => ["characters", "theme", "customCSS", "guiHTML", "personas", "selectedPersona"].includes(k)).map((k) => [k, db[k]]))), setDatabaseLite: async (p) => { if (!deny) { Object.assign(db, p); R.writes++; } }, getCurrentCharacterIndex: async () => R.sel, getCurrentChatIndex: async () => db.characters[R.sel].chatPage, getChatFromIndex: async (i, c) => structuredClone(db.characters[i].chats[c]), getCharacterFromIndex: async (i) => structuredClone(db.characters[i]), readImage: async () => null };
  R.reload = () => { R.css = db.customCSS; R.sel = -1; return risu({ store, db }); };
  R.make = (o = {}) => (R.K = createKits(R.api, { docOf: async () => R.doc, pollMs: 1e6, ...o })); return R;
}
const at = async (R, i) => { R.sel = i; await R.K.refresh(); }, shows = (R, bg) => isSkin(R.css) && R.css.includes(bg);

test("보관함: 이상한 값은 버리고, 봇에 고른 것이 늘 쓰는 것보다 먼저다", () => {
  const S = normIndex({ list: [{ id: "k1", name: "가" }, { id: "../x" }, null, { id: "k2", name: "나" }], def: "k9", bots: { a: "k1", b: "없음", c: PLAIN }, alt: { k1: true, k9: true } });
  assert.deepEqual([S.list.map((k) => k.id), S.def, S.bots, S.alt], [["k1", "k2"], null, { a: "k1", c: PLAIN }, { k1: true }]); S.def = "k2";
  assert.deepEqual(["a", "b", "c", null].map((c) => pickKit(S, c)), ["k1", "k2", null, "k2"]); assert.deepEqual(["a", "b", "c", null].map((c) => restKit(S, c)), ["k2", "k2", null, "k2"]);
  assert.equal(pickKit({ ...S, off: true }, "a"), null); assert.deepEqual(normIndex("깨짐").list, []);
});

test("모든 봇에 입히기 → 새로고침해도 그대로 → 원래대로 → 다시 켜기", async () => {
  const R = risu(); R.make(); const a = await R.K.add(kit("푸른 밤", "#101830")); assert.ok(a.ok); assert.equal(R.db.customCSS, "body{color:red}", "넣기만 하면 안 바뀐다");
  assert.deepEqual((await R.K.use(a.id)).ok, true); assert.ok(shows(R, "#101830") && isSkin(R.db.customCSS)); assert.equal(R.db.theme, "customHTML"); clearTimeout();
  const N = R.reload(); N.make(); const w = N.writes; await N.K.start(); assert.ok(shows(N, "#101830")); assert.deepEqual([N.writes - w, N.veils], [0, 0], "새로고침 뒤에는 다시 쓰지도 가리지도 않는다");
  await N.K.off(); assert.deepEqual([N.db.theme, N.db.customCSS, N.db.guiHTML, N.css], ["", "body{color:red}", "", "body{color:red}"]); assert.equal(N.K.state().def, a.id);
  await N.K.on(); assert.ok(shows(N, "#101830")); await N.K.stop(); await R.K.stop();
});

test("봇마다: 옮길 때 바뀌고, 홈으로 나오면 돌아오고, 원래 모습으로 둘 봇도 고를 수 있다", async () => {
  const R = risu(); R.make(); const [p, q] = [(await R.K.add(kit("하나", "#111111"))).id, (await R.K.add(kit("둘", "#222233"))).id];
  await R.K.assign(["a"], p); assert.equal(R.css, "body{color:red}", "홈은 그대로"); assert.equal(R.db.theme, "");
  await at(R, 0); assert.ok(shows(R, "#111111")); assert.equal(R.db.theme, "customHTML"); await at(R, 1); assert.deepEqual([R.css, R.db.customCSS, R.db.theme], ["body{color:red}", "body{color:red}", ""]);
  await R.K.use(q); assert.ok(shows(R, "#222233")); const rest = R.db.customCSS; await at(R, 0); assert.ok(shows(R, "#111111")); assert.equal(R.db.customCSS, rest, "적어 두는 것은 늘 쓰는 꾸미기");
  await R.K.assign(["c"], PLAIN); await at(R, 2); assert.equal(R.css, "body{color:red}"); await at(R, -1); assert.ok(shows(R, "#222233")); assert.ok(R.veils > 0);
  await R.K.assign(["a", "c"], null); assert.deepEqual(R.K.state().bots, {}); await R.K.stop(); assert.deepEqual([R.db.theme, R.db.customCSS], ["", "body{color:red}"]);
});

test("다른 곳에서 리스 모양을 바꾸면 덮어쓰지 않고 물러나고, 다시 켜면 그 모양이 새 원래 모습이 된다", async () => {
  let said = 0; const R = risu(); R.make({ onYield: () => said++ }); const a = (await R.K.add(kit("하나", "#111111"))).id, b = (await R.K.add(kit("둘", "#222233"))).id; await R.K.assign(["a"], b); await R.K.use(a);
  Object.assign(R.db, { customCSS: ".내것{}", theme: "" }); R.css = ".내것{}"; await R.K.assign(["b"], PLAIN); await at(R, 1); assert.equal(R.db.customCSS, ".내것{}"); assert.equal(said, 1); assert.ok(R.K.state().off);
  await R.K.on(); await at(R, 0); assert.ok(shows(R, "#222233")); await R.K.off(); assert.equal(R.db.customCSS, ".내것{}"); await R.K.stop();
});

test("스텔스·채팅 테마가 먼저 쓰려고 하면 원래 모습을 돌려놓고 비킨다, 쓰기를 거절당하면 고른 것도 되돌린다", async () => {
  const R = risu(); R.make(); const a = (await R.K.add(kit("하나", "#111111"))).id; await R.K.use(a); globalThis.__duskKits = R.K;
  const { writeToDatabase, newTheme } = await import("../src/data/themes.js"); const was = await writeToDatabase(R.api, { ...newTheme("risu", "내 테마"), css: ".t{}" }); delete globalThis.__duskKits; assert.equal(was.css, "body{color:red}"); assert.ok(R.K.state().off); await R.K.stop();
  const D = risu({ deny: true }); D.make(); const d = (await D.K.add(kit("하나", "#111111"))).id, r = await D.K.use(d); assert.equal(r.ok, false); assert.match(r.error, /권한/); assert.equal(D.K.state().def, null); assert.equal(D.css, "body{color:red}"); await D.K.stop();
});

test("같은 이름을 다시 넣으면 바로 바뀌고 고른 봇은 그대로, 지우면 되살릴 수 있다", async () => {
  const R = risu(); R.make(); const a = await R.K.add(kit("하나", "#111111")); await R.K.assign(["a"], a.id); await at(R, 0); const b = await R.K.add(kit("하나", "#331111")); assert.equal(b.id, a.id); assert.ok(shows(R, "#331111")); assert.equal(R.K.state().list.length, 1);
  const w = await R.K.del(a.id); assert.equal(R.css, "body{color:red}"); assert.deepEqual(R.K.state().bots, {}); await R.K.undel(w); assert.ok(shows(R, "#331111")); assert.deepEqual(R.K.state().bots, { a: a.id });
  const bad = await R.K.add('{"risukit":1,"name":"나쁨","css":"#app{display:none}"}'); assert.equal(bad.ok, false); assert.ok(bad.errors.length); await R.K.stop();
});

test("기억하는 값: 채팅마다 따로, 함께 쓰는 값은 모두 같이. 대화를 안 쓰는 꾸미기는 채팅을 읽지 않는다", async () => {
  const R = risu(); R.make(); const { store } = R.K; await store.setMy("k1", "a:x", { memo: "1", gold: 5 }, { memo: { per: "chat" }, gold: { per: "all" } }); assert.deepEqual(await store.my("k1", "a:x"), { memo: "1", gold: 5 }); assert.deepEqual(await store.my("k1", "a:y"), { gold: 5 });
  assert.deepEqual(kitNeeds(parseKit(kit("맨몸", "#111111")).kit), { chat: false, list: false, any: false }); assert.equal(clock(new Date(2026, 11, 25, 15, 4)).time, "오후 3:04"); assert.equal(clock(new Date(2026, 11, 25, 0, 4)).time, "오전 12:04");
});

test("견본: 모두 통과하고 설정 화면이 저마다 다르다. 설정 화면은 리스 요소를 숨기지 않는다", () => {
  const S = FILES.map((t) => { const r = parseKit(t); assert.ok(r.ok, r.errors?.join()); return r.kit; }); assert.equal(new Set(S.map((k) => k.look.settings)).size, S.length);
  for (const k of S) for (const alt of [false, true]) { const { css } = kitSkin(k, { alt }), i = css.indexOf("/* ── 설정:"); assert.doesNotMatch(css, /undefined|NaN|\[object/); if (k.look.screens?.settings) { assert.ok(css.includes("/* ══ 설정 ══ */")); continue; } assert.ok(i > 0); assert.doesNotMatch(css.slice(i, css.indexOf(".dn-user .chattext em", i)), /undefined|NaN|\[object|rs-setting[^{}]*\{[^}]*(?:display:none|visibility:hidden)/); }
  assert.equal(parseKit(kit("보통", "#111111")).kit.look.settings, "list"); assert.equal(parseKit(JSON.stringify({ risukit: 1, name: "x", look: { settings: "없는것" } })).ok, false);
});

test("내 이름: 리스가 안 주는 username 대신 페르소나에서 읽고, 채팅에 묶은 페르소나가 먼저다", async () => {
  const { youOf } = await import("../src/data/kitlive.js"), d = { username: "안 씀", personas: [{ id: "p1", name: "가" }, { id: "p2", name: "나", icon: "i" }, { id: "p3", name: "다" }], selectedPersona: 1 };
  assert.deepEqual([youOf(d), youOf(d, "p3").name, youOf(d, "지운 것").name, youOf(null)], [{ name: "나", icon: "i" }, "다", "나", { name: "", icon: "" }]);
  const n = (parts) => kitNeeds(parseKit(kit("이름", "#111111", { parts })).kit).chat; assert.equal(n([{ id: "p", where: "top", items: [{ t: "text", text: "{user.name}님" }] }]), true); assert.equal(n([{ id: "p", where: "top", items: [{ t: "text", text: "안녕" }] }]), false);
});

test("견본과 스킬은 docs/risu-skin과 같다(다르면 node tools/kitstarters.mjs)", async () => {
  const { build } = await import("../tools/kitstarters.mjs"); assert.equal(readFileSync(new URL("../src/data/kitstarters.gen.js", import.meta.url), "utf8"), build());
});
