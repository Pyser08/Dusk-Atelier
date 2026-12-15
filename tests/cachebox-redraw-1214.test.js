// 12-14 신고 #188: ⚡ 상자 버튼이 안 눌림 — 곧 사라질 옛 버튼에 클릭이 달리고 새로 그려진 버튼은 비어 있던 문제
import test from "node:test";
import assert from "node:assert/strict";
import { createCacheView } from "../src/data/cacheview.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const T = "유우카는 서류를 정리하다가 고개를 들었다. 선생님, 또 늦으셨네요. 오늘은 정말 일이 많아요.";
// 리스 화면 흉내: 같은 요소는 x- 속성과 클릭을 간직하고, 다시 그리면 새 요소가 된다
function page() {
  let els = {};
  const make = (k) => { const el = { k, attrs: {}, on: new Map(), id: 0, html: "", setAttribute: async (n, v) => { if (!n.startsWith("x-")) throw new Error("x- only"); el.attrs[n] = v; }, addEventListener: async (_, f) => { el.on.set(++el.id, f); return el.id; }, removeEventListener: async (_, i) => { el.on.delete(i); },
    setInnerHTML: async (h) => { el.html = h; if (h.includes("data-dusk-rune-fix")) els.fix = make("fix"); } }; return el; };
  const draw = () => { els = { copy: make("copy"), rune: make("rune"), out: make("out") }; };
  const kind = (s) => s.includes("data-dusk-copy") ? "copy" : s.includes("data-dusk-rune-fix") ? "fix" : s.includes("data-dusk-rune-out") ? "out" : s.includes("data-dusk-rune=") ? "rune" : "";
  const doc = { querySelector: async (s) => { const el = els[kind(s)]; if (!el) return null; const no = /:not\(\[(x-[\w-]+)="([^"]+)"\]\)/.exec(s); return no && el.attrs[no[1]] === no[2] ? null : el; } };
  return { doc, draw, get els() { return els; }, click: async (k) => { for (const f of [...els[k].on.values()]) await f(); } };
}
async function boot(p) {
  const hooks = {}, copied = [], opened = []; let sent;
  const v = createCacheView({ pluginStorage: { getItem: async () => null, setItem: async () => {} }, addRisuScriptHandler: async (k, f) => { hooks[k] = f; } },
    { tail: { setOnSent: (f) => { sent = f; }, read: async () => ({ gemini: true, input: 20000, cached: 500 }), denied: () => false }, quietMs: 1, retry: [0], wireRetry: [0, 20, 40, 80], ensureDoc: async () => p.doc, copy: async (t) => { copied.push(t); return true; }, openDoctor: async (o) => { opened.push(o); }, diagnose: async () => ({ title: "t", text: "x", verdict: "setting" }) });
  await v.start(); sent({ key: "c", sentAt: 1e6, n: 3 }); await hooks.output(T); await wait(20); return { v, hooks, copied, opened };
}
test("클릭을 단 뒤 화면이 새로 그려져도 새 버튼이 눌린다", async () => {
  const p = page(); p.draw(); const h = await boot(p); await h.hooks.display(T);
  await wait(430); assert.equal(p.els.copy.on.size, 1, "옛 버튼에 달림"); p.draw(); await wait(150);
  await p.click("copy"); assert.equal(h.copied.length, 1); assert.equal(p.els.rune.on.size, 1); await h.v.stop();
});
test("루네 답의 ‘고쳐 달라기’는 다시 그린 뒤에도 한 번 누르면 한 번만 열린다", async () => {
  const p = page(); p.draw(); const h = await boot(p); await h.hooks.display(T); await wait(600);
  await p.click("rune"); await wait(5); assert.equal(p.els.fix.on.size, 1);
  p.draw(); await h.hooks.display(T); await wait(600); assert.equal(p.els.fix.on.size, 1);
  await h.hooks.display(T); await wait(600); assert.equal(p.els.fix.on.size, 1, "그대로인 버튼에 겹쳐 달지 않음");
  await p.click("fix"); assert.equal(h.opened.length, 1); assert.equal(p.els.copy.on.size, 1); await h.v.stop();
});
test("자리 배치: 5분이 지나 봇을 다시 읽는 동안 응답이 기다리지 않고, 새 정규식은 다음 그림부터 쓴다", async () => {
  const { createBoxPlacer } = await import("../src/data/boxplace.js"), { dropReads } = await import("../src/data/apiread.js");
  let t = 0, go = null, reads = 0, idx = 0, re = [];
  const api = { getCurrentCharacterIndex: async () => idx, getCurrentChatIndex: async () => 0, getDatabase: async () => ({ modules: [] }), getCharacterFromIndex: async () => { reads++; if (reads > 1) await new Promise((r) => { go = r; }); return { chats: [{}], customscript: re }; } };
  const b = createBoxPlacer(api, { now: () => t }); dropReads(); assert.equal((await b.rules()).length, 0);
  re = [{ type: "editdisplay", in: "\\[S\\]([\\s\\S]*)$", out: "<p>$1</p>", flag: "g" }]; t = 301e3; dropReads();
  const got = await Promise.race([Promise.all([b.rules(), b.rules()]), wait(200).then(() => null)]); assert.ok(got, "기다리지 않음"); assert.equal(got[0].length, 0); assert.equal(reads, 2, "겹쳐 읽지 않음");
  go(); await wait(10); assert.equal((await b.rules()).length, 1);
  // 다른 채팅으로 옮기면 옛 채팅 정규식을 쓰지 않고 새로 읽는다
  idx = 1; t = 303e3; re = []; const p = b.rules(); await wait(5); go(); assert.equal((await p).length, 0); dropReads();
});
