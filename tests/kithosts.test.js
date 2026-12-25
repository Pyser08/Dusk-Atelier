// 리스 꾸미기를 포켓리스·리스바드에 맞추기
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { parseKit, kitSkin } from "../src/data/risukit.js";
import { hostOf, forHost, SPOT, HOSTS } from "../src/data/risuskin-hosts.js";
import { createKits } from "../src/data/kitlive.js";
import { KIT_STARTERS } from "../src/data/kitstarters.gen.js";
import { isSkin } from "../src/data/risuskin.js";

const KITS = [new URL("../docs/risu-skin/examples/", import.meta.url), new URL("./fixtures/kits/", import.meta.url)].flatMap((D) => readdirSync(D).filter((f) => f.endsWith(".json")).map((f) => parseKit(readFileSync(new URL(f, D), "utf8")).kit)), GUESTS = ["pocket", "bard"];
const page = (...L) => ({ querySelector: async (s) => (s.split(",").some((x) => L.includes(x.trim())) ? {} : null) });

test("어느 리스인지 화면을 보고 안다. 모르는 화면이면 빈 글", async () => {
  assert.equal(await hostOf(page(".risu-seg")), "risu"); assert.equal(await hostOf(page(".settings-workspace")), "bard"); assert.equal(await hostOf(page("main>.rs-sidebar")), "pocket"); assert.equal(await hostOf(page()), "");
  assert.equal(await hostOf(page('[data-slot="button"]', "[data-responsive-sidebar-host]")), "bard", "리스바드에도 포켓리스와 같은 이름이 있다"); assert.equal(await hostOf({ querySelector: async () => { throw new Error("닫힘"); } }), "");
});
test("본가에 입히는 것은 한 글자도 달라지지 않는다", () => { for (const k of KITS) { assert.equal(kitSkin(k).css, kitSkin(k, { host: "risu" }).css); assert.equal(forHost("a{b:c}", "risu", k), "a{b:c}"); } });
test("두 리스에는 본가에만 있는 이름이 남지 않고, :has 안에 :has가 없다", () => {
  for (const k of KITS) for (const host of GUESTS) for (const alt of [false, true]) {
    const s = kitSkin(k, { host, alt }), css = s.css.replace(/\/\*[\s\S]*?\*\//g, ""), at = `${k.name} ${host}`; assert.ok(isSkin(s.css), at); assert.ok(s.css.includes(HOSTS[host]), at); assert.equal(s.html, kitSkin(k, { alt }).html, at);
    for (const n of [".risu-main-stage", ".risu-chat-input-bar", ".risu-home", ".risu-seg", ".risu-sidebar-tabs", ".sidebar-layout-slot"]) assert.ok(!new RegExp(n.replace(".", "\\.") + "(?![\\w-])").test(css), `${at}: ${n}이 남았다`);
    assert.equal((css.match(/\{/g) ?? []).length, (css.match(/\}/g) ?? []).length, `${at}: 괄호`); assert.ok(!/undefined|NaN|\[object/.test(css), at);
    for (let i = css.indexOf(":has("); i >= 0; i = css.indexOf(":has(", i + 5)) { let d = 1, j = i + 5; for (; d && j < css.length; j++) d += css[j] === "(" ? 1 : css[j] === ")" ? -1 : 0; assert.ok(!css.slice(i + 5, j).includes(":has("), `${at}: ${css.slice(i, j).slice(0, 120)}`); }
  }
});

/** 포켓리스·리스바드 흉내: 한 칸만 고치는 길이 없고, 포켓리스는 처음 쓰는 순간 허락을 받고 오류를 낸다 */
function guest({ mark, first = false, streaming = false }) {
  const store = new Map(), db = { theme: "", customCSS: "", guiHTML: "", personas: [], characters: ["a", "b"].map((id) => ({ chaId: id, name: id, desc: "그대로", chatPage: 0, chats: [{ id: `${id}1`, name: "첫째", message: [{ role: "char", data: "안녕", ...(streaming ? { isStreaming: true } : {}) }] }, { id: `${id}2`, name: "둘째", message: [], _placeholder: true }] })) }, R = { db, css: "", said: [], sel: 0, taps: {} }; let waited = first;
  const gate = (f) => async (...a) => { if (waited) { waited = false; throw new Error("dbWrite permission was just granted, so this write was not applied"); } return f(...a); }, copy = structuredClone, el = () => { const E = { setClassName: async () => {}, addClass: async () => {}, removeClass: async () => {}, setAttribute: async () => {}, setStyleAttribute: async () => {}, setTextContent: async () => {}, setInnerHTML: async () => {}, appendChild: async () => {}, prepend: async () => {}, remove: async () => {}, getParent: async () => ({}), removeEventListener: async () => {} }; E.addEventListener = async () => "id"; E.querySelector = async (s) => { if (s.includes(".x-risu")) return null; const e = el(); e.addEventListener = async (t, f) => { R.taps[s] = f; return s; }; return e; }; return E; };
  const style = { setTextContent: async (t) => { R.css = t; }, textContent: async () => R.css };
  R.asked = []; R.doc = { querySelector: async (s) => { R.asked.push(s); return s === "#customcss" ? style : s === "body" ? el() : s === SPOT.pocket.stage || s === SPOT.bard.stage ? el() : s.split(",").some((x) => x.trim() === mark) ? {} : null; }, createElement: async () => el(), addEventListener: async () => "id", removeEventListener: async () => {} };
  R.api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); }, removeItem: async (k) => { store.delete(k); } }, getDatabase: async (keys) => copy(Object.fromEntries(keys.map((k) => [k, db[k]]))), setDatabaseLite: gate(async (p) => { Object.assign(db, p); }), getCurrentCharacterIndex: async () => R.sel, getCurrentChatIndex: async () => db.characters[R.sel].chatPage, getChatFromIndex: async (i, c) => copy(db.characters[i].chats[c]), getCharacterFromIndex: async (i) => copy(db.characters[i]), setCharacterToIndex: gate(async (i, c) => { db.characters[i] = copy(c); }), setChatToIndex: gate(async (i, c, v) => { db.characters[i].chats[c] = copy(v); }), readImage: async () => null };
  R.K = createKits(R.api, { docOf: async () => R.doc, pollMs: 1e6, toast: (t) => R.said.push(t), busy: (c) => c.chats.some((x) => x.message.some((m) => m.isStreaming)) }); return R;
}
const KIT = JSON.stringify({ risukit: 1, name: "시험", look: { colors: { bg: "#101820", text: "#f0f0f0", accent: "#ffb070" } }, parts: [{ id: "a", where: "top", title: "위", items: [{ t: "button", label: "둘째", do: { chat: "1" } }, { t: "button", label: "체력", do: { setVar: ["hp", "77"] } }] }] });
const put = async (R) => { const a = await R.K.add(KIT); assert.ok(a.ok, JSON.stringify(a.errors)); const r = await R.K.use(a.id); assert.ok(r.ok, r.error); await R.K.refresh(); return Object.values(R.taps).slice(-2); };

for (const [name, mark, host] of [["포켓리스", "main>.rs-sidebar", "pocket"], ["리스바드", ".settings-workspace", "bard"]]) {
  test(`${name}: 그 리스에 맞춘 꾸밈을 넣고, 부품으로 채팅을 옮기고 변수를 바꾸고, 원래대로 돌린다`, async () => {
    const R = guest({ mark, first: host === "pocket" }), [go, hp] = await put(R); assert.equal(R.db.theme, "customHTML"); assert.ok(R.db.customCSS.includes(HOSTS[host])); assert.ok(R.asked.includes(SPOT[host].stage));
    await hp(); await new Promise((r) => setTimeout(r, 20)); assert.equal(R.db.characters[0].chats[0].scriptstate.$hp, "77"); assert.equal(R.db.characters[0].chats[0].message.length, 1);
    await go(); await new Promise((r) => setTimeout(r, 20)); assert.equal(R.db.characters[0].chatPage, 1); assert.equal(R.db.characters[0].desc, "그대로"); assert.equal(R.db.characters[0].chats.length, 2); assert.equal(R.db.characters[0].chats[1]._placeholder, true, "안 연 채팅은 빈 채로 덮지 않는다"); assert.equal(R.db.characters[1].chatPage, 0);
    assert.ok((await R.K.off()).ok); assert.equal(R.db.theme, ""); assert.equal(R.db.customCSS, ""); await R.K.stop();
  });
}
test("답을 쓰는 중이면 채팅을 옮기거나 변수를 바꾸지 않고 알려 준다", async () => {
  const R = guest({ mark: ".settings-workspace", streaming: true }), before = JSON.stringify(R.db.characters), [go, hp] = await put(R); await go(); await hp(); await new Promise((r) => setTimeout(r, 20)); assert.equal(JSON.stringify(R.db.characters), before); assert.equal(R.said.length, 2); await R.K.stop();
});
test("아는 리스가 아니면 넣지 않고 까닭을 말한다", async () => { const R = guest({ mark: "없음" }), a = await R.K.add(KIT), r = await R.K.use(a.id); assert.equal(r.ok, false); assert.match(r.error, /포켓리스/); assert.equal(R.db.customCSS, ""); });

test("그 리스에만 있는 버튼도 파일이 정한 모양을 따른다: 작은 버튼·글자 버튼·고르는 버튼·그린 그림·얼굴 줄", () => {
  const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M4 4h16v16H4z'/></svg>", made = parseKit(JSON.stringify({ risukit: 1, name: "버튼", look: { colors: { bg: "#101820", text: "#f0f0f0", accent: "#ffb070" }, screens: { side: { face: "round", tone: "#eae2cf" }, control: { tool: "diamond", button: "cut", tabs: "chips", icons: { del: "bin" } } } }, images: { bin: svg } }));
  assert.ok(made.kit, JSON.stringify(made.errors)); const css = Object.fromEntries(["risu", ...GUESTS].map((h) => [h, kitSkin(made.kit, { host: h }).css])), rules = (h, mark) => css[h].split("}").filter((x) => x.includes(mark)).map((x) => x.split("{")[0]).join("\n");
  const own = { pocket: [".absolute.right-3.bottom-16.z-40", ".no-sort.p-1", ".rs-sidebar>button.border"], bard: [".save-load-toolbar .toolbar-button", ".icon-button", ".bgm-icon-button", ".toolbar-action"] };
  for (const h of GUESTS) for (const n of own[h]) { assert.ok(rules(h, "rotate(45deg)").includes(n), `${h} 작은 버튼 ${n}`); assert.ok(!css.risu.includes(n), `본가에 섞임 ${n}`); }
  for (const h of GUESTS) assert.ok(rules(h, "polygon(10px 0").includes("focus:ring-selected"), `${h} 글자 버튼`); assert.ok(rules("bard", "polygon(10px 0").includes(".bgm-text-button"));
  assert.ok(css.bard.includes("[data-lorebook-primary-tabs]") && css.bard.includes(".mode-tabs")); assert.ok(rules("bard", "stroke:none!important;fill:none").includes('[data-solar-icon="trash-bin-trash"]')); assert.ok(!css.pocket.includes("data-solar-icon"));
  assert.ok(/data-sidebar-persona\]>button[^{]*\{border-radius:50%/.test(css.bard));
  for (const h of GUESTS) assert.ok(/ \.setting-area\{background:(?!none)/.test(css[h]) && !/ \.setting-area\{background:none/.test(css[h]), `${h}: 옆 목록 바탕이 비면 글자가 안 보인다`);
});

test("진짜 쓰는 화면에서 어긋나던 것들: 끼어든 버튼은 제 줄을 받고, 글 칸 토글은 고르는 버튼이 아니고, 고른 얼굴과 첫 말 화살표가 보인다", () => {
  for (const h of GUESTS) for (const k of KIT_STARTERS) { const css = kitSkin(parseKit(k).kit, { host: h }).css;
    assert.ok(/:not\(textarea,script[^{]*\{order:-1!important;position:relative/.test(css), `${h}: 끼어든 버튼 줄`); assert.ok(!/items-stretch\):not\(\._\)>(button|div)\{/.test(css), `${h}: 남의 버튼까지 44px에 눌러 담으면 안 된다`);
    assert.ok(!/\.mt-2\.gap-2(?!:not\(\.min-h-10\))[,)]/.test(css), `${h}: 글 칸 토글이 알약이 된다`); assert.ok(css.includes(".flex-col-reverse:not(:has(>*))+*"), `${h}: 첫 말 화살표`); assert.ok(/\.sidebar-avatar\{height:auto!important;min-height:0!important;aspect-ratio:1/.test(css), `${h}: 얼굴 비율`); }
  const bard = kitSkin(parseKit(KIT_STARTERS[0]).kit, { host: "bard" }).css; assert.ok(bard.includes('[role=listitem]:has(>[data-skin-state="active"])')); assert.ok(bard.includes("data-chat-turn-reference"));
  assert.ok(!/data-chat-turn|gap-2:not\(\.min-h-10\)|script,style/.test(kitSkin(parseKit(KIT_STARTERS[0]).kit, { host: "risu" }).css), "본가에는 섞이지 않는다");
});
