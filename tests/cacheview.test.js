import test from "node:test";
import assert from "node:assert/strict";
import { createCacheView, CACHE_LOG_KEY } from "../src/data/cacheview.js";
import { cachePct, cacheNote, isMiss } from "../src/engine/cacheview.js";
import { readLogs } from "../src/engine/gemtail.js";
import { loreButtonHtml } from "../src/engine/lorelog.js";
const wait = (ms = 12) => new Promise((r) => setTimeout(r, ms));
const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await wait(10); await wait(30); };   // 컴퓨터가 바빠도 흔들리지 않게: 될 때까지(최대 2초) 기다린 뒤 조금 더 본다
const T = "유우카는 서류를 정리하다가 고개를 들었다. 선생님, 또 늦으셨네요. 오늘은 정말 일이 많아요.";
function setup({ reads = [{ gemini: true, input: 20000, cached: 16000 }], doc = true, alert = null } = {}) {
  const kv = new Map(alert ? [["dusk.ui.cacheAlert", alert]] : []), h = { kv, sel: [], html: null, notes: [], recs: [], reads: 0, deny: false, hooks: {} };
  h.api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, addRisuScriptHandler: async (k, f) => { h.hooks[k] = f; }, removeRisuScriptHandler: async (k) => { delete h.hooks[k]; } };
  h.tail = { setOnSent: (f) => { h.sent = f; }, read: async () => { h.reads++; return reads[Math.min(h.reads - 1, reads.length - 1)]; }, denied: () => h.deny };
  h.v = createCacheView(h.api, { tail: h.tail, quietMs: 3, retry: [0, 2, 2], notify: (t) => h.notes.push(t), onRecord: (r) => h.recs.push(r), ensureDoc: async () => doc ? { querySelector: async (s) => { h.sel.push(s); return { setInnerHTML: async (x) => { h.html = x; } }; } } : null });
  return h;
}
const turn = async (h, o = {}, text = T) => { h.sent({ key: "c", sentAt: 1e6, n: 3, dropped: 0, ...o }); await h.hooks.output(text); await wait(); };
test("응답 뒤 실제 값을 글 아래, 로어북 알약 위에 붙이고, 이미 그려진 빈 자리도 채운다", async () => {
  const h = setup(); await h.v.start(); h.sent({ key: "c", sentAt: 1e6, n: 3 }); await h.hooks.output(T.slice(0, 30)); await h.hooks.output(T);
  const early = await h.hooks.display(T); assert.match(early, /class="dusk-cache-[a-z0-9]+" x-dusk="cache"><\/div>$/, "읽기 전에는 빈 자리");
  await wait(); assert.equal(h.reads, 1, "응답이 끝난 뒤 한 번만"); assert.match(h.html, /캐시 80% \(입력 20,000 중 16,000토큰\)/); assert.match(h.sel[0], /\.x-risu-dusk-cache-/);
  const withLore = T + loreButtonHtml({ entries: [], method: "prompt" }), out = await h.hooks.display(withLore);
  assert.ok(out.startsWith(T)); assert.ok(out.endsWith(withLore.slice(T.length)), "알약은 그대로"); assert.ok(out.indexOf('x-dusk="cache"') < out.indexOf('x-dusk="lore"'), "캐시 상자가 알약 줄보다 위"); assert.match(out, /⚡ 캐시 80%/);
  assert.equal(await h.hooks.display(out), out, "두 번 붙이지 않음"); assert.equal(await h.hooks.display("전혀 다른 예전 응답 글이에요 길게"), "전혀 다른 예전 응답 글이에요 길게");
});
test("기록이 늦으면 다시 읽고, 끝내 없으면 이유를 적은 작은 상자(기록 목록·보고서엔 안 넣음)", async () => {
  const h = setup({ reads: [null, null, { input: null, cached: 0 }, { gemini: true, input: 100, cached: 0 }] }); await h.v.start(); await turn(h); await until(() => h.reads >= 4 && h.v.list().length); assert.equal(h.reads, 4, "미리 읽기 1 + 다시 읽기 3"); assert.equal(h.v.list().length, 1);
  const no = setup({ reads: [null] }); await no.v.start(); await turn(no); await until(() => /못 읽었어요/.test(no.html ?? "")); assert.equal(no.v.list().length, 0); assert.match(no.html, /실제 토큰을 못 읽었어요/); assert.match(no.html, /최근 20개/);
  assert.match(await no.hooks.display(T), /실제 토큰을 못 읽었어요/, "다시 그려져도 보임"); assert.doesNotMatch(no.v.report(), /undefined/);
  const deny = setup(); deny.deny = true; await deny.v.start(); await turn(deny); await wait(30); assert.equal(deny.v.list().length, 0); assert.match(deny.html, /권한/);
});
test("메인 화면 권한이 없거나 요청이 없던 출력이어도 안전하다", async () => {
  const h = setup({ doc: false }); await h.v.start(); assert.equal(await h.hooks.output(T), T); await wait(); assert.equal(h.reads, 0);
  await turn(h); assert.match(await h.hooks.display(T), /캐시 80%/);
});
test("저장했다가 다시 켜도 보이고, 끄면 훅을 뗀다", async () => {
  const h = setup(); await h.v.start(); await turn(h); await wait(650); assert.equal(JSON.parse(h.kv.get(CACHE_LOG_KEY)).recs.length, 1);
  const b = setup(); b.kv.set(CACHE_LOG_KEY, h.kv.get(CACHE_LOG_KEY)); await b.v.start(); assert.match(await b.hooks.display(T), /캐시 80%/);
  await b.v.stop(); assert.deepEqual(Object.keys(b.hooks), []); assert.equal(b.sent, null);
});
test("알림: 이어져야 할 턴만. 첫 두 턴·옛 대화를 뺀 턴·오래 쉰 턴·짧은 입력·끈 사람은 안 알린다", async () => {
  const r = { n: 5, gap: 60e3, trim: false, input: 20000, cached: 1000 }; assert.ok(isMiss(r));
  for (const o of [{ n: 2 }, { trim: true }, { gap: 6 * 60e3 }, { gap: 0 }, { input: 3000 }, { cached: 8200 }]) assert.equal(isMiss({ ...r, ...o }), false, JSON.stringify(o));
  assert.match(cacheNote({ ...r, trim: true }), /옛 대화/); assert.equal(cachePct({ input: 0, cached: 0 }), 0);
  const low = [{ gemini: true, input: 20000, cached: 0 }];
  const run = async (o) => { const h = setup({ reads: low, ...o }); await h.v.start(); await turn(h, { n: 4, sentAt: 1e6 }); await turn(h, { n: 5, sentAt: 1e6 + 60e3 }, "두 번째 응답은 이렇게 길게 이어져서 나와요. 끝."); return h.notes.length; };
  assert.equal(await run({}), 1); assert.equal(await run({ alert: "off" }), 0);
});
test("다른 공급자의 실제 토큰도 읽고, 다음 턴 기록과 섞이지 않는다", () => {
  const L = (response, timestamp = 100) => ({ url: "https://api.x.com/v1", body: "[Dusk Memory] x", response, timestamp });
  const RL = (l) => { const { gemini, input, cached, body } = readLogs(l); return { gemini, input, cached, body }; };
  assert.deepEqual(RL([L('{"usage":{"input_tokens":50,"cache_creation_input_tokens":150,"cache_read_input_tokens":800}}')]), { gemini: false, input: 1000, cached: 800, body: "[Dusk Memory] x" });
  assert.deepEqual(RL([L('{"usage":{"prompt_tokens":1000,"prompt_tokens_details":{"cached_tokens":640}}}')]), { gemini: false, input: 1000, cached: 640, body: "[Dusk Memory] x" });
  assert.equal(readLogs([L("글")]).input, null);
  assert.equal(readLogs([L('{"prompt_tokens":1}', 100), L('{"prompt_tokens":2}', 200)], 0, 150).input, 1);
});
import { diffRequests, segmentsOf } from "../src/engine/reqdiff.js";
import { diffLines, holderHtml } from "../src/engine/cacheview.js";
const G = (sys, ...c) => JSON.stringify({ contents: c.map(([role, text]) => ({ role, parts: [{ text }] })), systemInstruction: { parts: [{ text: sys }] } });
test("두 요청 비교: 달라진 자리를 모델이 읽는 순서로 찾는다", () => {
  const a = G("설정".repeat(100), ["user", "U1"], ["model", "A1"]);
  const grow = diffRequests(a, G("설정".repeat(100), ["user", "U1"], ["model", "A1"], ["user", "U2"])); assert.equal(grow.where, "대화 3번째(user)"); assert.equal(grow.sysSame, true); assert.ok(grow.ratio > 0.98); assert.equal(grow.prev, "(없음)");
  const sys = diffRequests(a, G("설정".repeat(10) + "바뀜" + "설정".repeat(89), ["user", "U1"])); assert.equal(sys.where, "시스템 글"); assert.equal(sys.at, 20); assert.equal(sys.sysSame, false); assert.ok(sys.ratio < 0.15); assert.match(sys.cur, /바뀜/);
  assert.equal(diffRequests(a, a).ratio, 1); assert.equal(diffRequests("깨진 글", a), null); assert.equal(segmentsOf('{"x":1}'), null);
  assert.equal(segmentsOf(JSON.stringify({ system: "s", messages: [{ role: "user", content: [{ type: "text", text: "a" }] }] })).map((x) => x.t).join("|"), "s|a");
});
test("상자에 비교가 나오고, 글 조각은 저장하지 않으며 태그·CBS로 읽히지 않는다", async () => {
  const diff = diffRequests(G("가나다<b>{{char}}[x]", ["user", "1"]), G("가나라<b>{{char}}[x]", ["user", "1"])), h = setup({ reads: [{ gemini: true, input: 20000, cached: 0, diff }] }); await h.v.start(); await turn(h, { moved: true });
  assert.match(h.html, /캐시 맞춤: 적용함/); assert.match(h.html, /판정:/); assert.match(h.html, /처음 달라진 곳: 시스템 글/); assert.ok(!/<b>|\{\{|\[x\]/.test(h.html)); const shown = (await h.hooks.display(T)).replace(/&#x([0-9a-f]+);/g, (_, x) => String.fromCodePoint(parseInt(x, 16))); assert.match(shown, /가나라/);
  await wait(650); assert.ok(!h.kv.get(CACHE_LOG_KEY).includes("가나라"), "저장하지 않음");
  assert.match(diffLines({ moved: false, gap: 0, n: 1 }, null).join(), /비교할 앞 요청이 없어/); assert.match(holderHtml("a", { input: 10, cached: 0, n: 1 }), /캐시 0%/);
});
test("읽은 본문은 밖으로 나가지 않고 다음 턴 비교에만 쓴다", async () => {
  const { createGemTail } = await import("../src/data/gemtail.js"); let t = 1e6, logs = []; const g = createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => logs }, { now: () => t });
  const go = async (u) => { let x; g.setOnSent((v) => { x = v; }); const m = [{ role: "user", content: u }]; g.track(m, {}, "c"); await wait(2); logs = [{ url: "https://x/models/gemini-3.8-flash:generateContent", body: G("설정", ["user", u]), response: '{"promptTokenCount":9}', timestamp: t + 1 }]; const r = await g.read("c", x.sentAt, x.needle); t += 6e4; return r; };
  assert.equal((await go("첫 말")).diff, null); const r = await go("둘째 말"); assert.equal(r.diff.where, "대화 1번째(user)"); assert.equal("body" in r, false);
});
import { verdict, reportText } from "../src/engine/cacheview.js";
import { parseRequest, diffParsed, layoutOf } from "../src/engine/reqdiff.js";
const long = "설정 ".repeat(6000), X = (a, b) => ({ diff: diffParsed(parseRequest(a), parseRequest(b)), layout: layoutOf(parseRequest(b)), older: [], info: { model: "gemini-3.8-flash", seen: 1 } });
test("판정: 글 탓·모델 탓·시간 탓·설정 탓·명시적 캐시·정상을 가른다", () => {
  const a = G(long, ["user", "U1"]), b = G(long, ["user", "U1"], ["model", "A1"], ["user", "U2"]), R = (o) => ({ n: 4, gap: 6e4, input: 20000, cached: 0, model: "gemini-3.8-flash", ...o }), v = (o, x) => verdict(R(o), x)[0];
  assert.equal(v({ cached: 19000 }, X(a, b)), "ok"); assert.equal(v({}, X(a, b)), "model"); assert.equal(v({ gap: 9 * 6e4 }, X(a, b)), "cold");   // 신고 #118: 비교가 있어도 식은 턴은 식음 assert.equal(v({}, X(G("앞이 바뀜" + long, ["user", "U1"]), b)), "text"); assert.equal(v({}, null), "first");
  const cfg = JSON.parse(b); cfg.generationConfig = { temperature: 1 }; assert.equal(v({}, X(a, JSON.stringify(cfg))), "config"); const ex = JSON.parse(b); ex.cachedContent = "cachedContents/1"; assert.equal(v({}, X(a, JSON.stringify(ex))), "explicit");
});
test("요청 모양: 어떤 글이 어디에 있는지, 복사한 진단에는 글이 안 들어간다(원하면 조각만)", () => {
  const a = G("설정 [Dusk Fairness] 규칙", ["user", "비밀 이야기 하나"]), b = G("설정 [Dusk Fairness] 규칙", ["user", "비밀 이야기 둘"], ["user", "[System · Dusk]\n[Dusk Memory]\n기억"]), x = X(a, b);
  assert.ok(x.layout.marks.some((m) => /^공정한 전개: 시스템 글/.test(m))); assert.ok(x.layout.marks.some((m) => /^기억: 대화 2번째\(user\), 끝에서 1번째/.test(m)));
  const r = [[{ at: 1e6, n: 2, gap: 0, input: 100, cached: 0, moved: true, model: "gemini-3.8-flash" }, x], [{ at: 2e6, n: 3, input: 100, cached: 0 }, null]], safe = reportText(r), full = reportText(r, { withText: true });
  assert.ok(!safe.includes("비밀")); assert.match(safe, /처음 달라진 곳: 대화 1번째/); assert.match(safe, /새로고침 전 기록/); assert.ok(full.includes("비밀"));
});
test("시험용 스위치는 저장되고 다시 켜도 유지된다", async () => {
  const h = setup(); let fit = true; h.tail.setFit = (v) => { fit = v !== false; }; h.tail.fitOn = () => fit; await h.v.start(); await h.v.setFit(false); assert.equal(h.v.fitOn(), false); assert.match(h.v.report(), /캐시 맞춤 끔/);
  const b = setup(); b.kv.set("dusk-cache-fit", "off"); let f2 = true; b.tail.setFit = (v) => { f2 = v !== false; }; b.tail.fitOn = () => f2; await b.v.start(); assert.equal(f2, false);
});
import { diffHoisted } from "../src/engine/reqdiff.js";
test("업체가 system을 앞으로 모으는 경우를 따로 비교해, 뒤쪽에서 바뀌는 system 글을 찾아낸다", () => {
  const O = (...m) => JSON.stringify({ model: "google/gemini-3.8-flash", messages: m.map(([role, content]) => ({ role, content })) }), big = "대화 ".repeat(6000);
  const a = O(["system", "짧은 설정"], ["user", big], ["system", "키워드 로어 A"], ["user", "U1"]), b = O(["system", "짧은 설정"], ["user", big], ["system", "키워드 로어 B"], ["user", "U1"]), P = [parseRequest(a), parseRequest(b)], hoist = diffHoisted(...P);
  assert.ok(diffParsed(...P).tokRatio > 0.95); assert.ok(hoist.tokRatio < 0.05); assert.match(hoist.where, /대화 3번째\(system\)/); assert.match(hoist.cur, /로어 B/);
  const x = { diff: diffParsed(...P), hoist, layout: layoutOf(P[1]), older: [], info: { provider: "Google" } }, r = { n: 4, gap: 6e4, input: 40000, cached: 0, model: "google/gemini-3.8-flash" };
  assert.equal(verdict(r, x)[0], "hoist"); assert.equal(verdict({ ...r, cached: 39000 }, x)[0], "ok"); assert.match(diffLines(r, x).join(), /업체가 system을 앞으로 모은다면/); assert.ok(!diffLines(r, x, { withText: false }).join().includes("로어 B"));
  assert.equal(diffHoisted(parseRequest(G("s", ["user", "1"])), parseRequest(G("s", ["user", "2"]))), null); const same = diffHoisted(P[0], P[0]); assert.equal(same.kind, ""); assert.equal(same.tokRatio, 1);
});

test("12-01 비용: 가격표로 이번 값·아낀 값을 붙이고, 누르면 요약 → 상세는 안쪽, 복사 버튼에 클릭을 건다", async () => {
  const kv = new Map(), hooks = {}, said = [], copied = []; let html = null, clickFn = null;
  const api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, addRisuScriptHandler: async (k, f) => { hooks[k] = f; }, removeRisuScriptHandler: async () => {} };
  const tail = { setOnSent: (f) => { tail.sent = f; }, read: async () => ({ gemini: true, input: 10000, cached: 8000, out: 400, think: 100, cacheWrite: 0, outHasThink: false, model: "gemini-2.5-flash" }), denied: () => false };
  const el = { setInnerHTML: async (x) => { html = x; }, addEventListener: async (t, f) => { clickFn = f; return "L1"; }, removeEventListener: async () => {} };
  const v = createCacheView(api, { tail, quietMs: 3, retry: [0], notify: () => {}, say: (t) => said.push(t), copy: async (t) => { copied.push(t); return true; },
    prices: async () => ({ "google/gemini-2.5-flash": [0.3e-6, 2.5e-6, 0.075e-6, null] }), ensureDoc: async () => ({ querySelector: async () => el }) });
  await v.start(); tail.sent({ key: "c", sentAt: 1e6, n: 3 }); await hooks.output(T); await wait(30);
  const r = v.list()[0]; assert.ok(Math.abs(r.price.total - 0.00245) < 1e-9); assert.ok(r.price.saved > 0);
  assert.match(html, /<summary aria-label="⚡ 캐시 80% \(입력 10,000 중 8,000토큰\) · 이번 \$0\.0025 · 아낌 \$0\.0018"/);
  assert.match(html.slice(0, html.indexOf("</summary>")), /캐시 80%.*\$0\.0025.*\$0\.0018 아낌/s, "닫힌 줄에 배지·값·아낌");
  const top = html.slice(0, html.indexOf("상세 정보"));
  assert.match(top, /출력 400토큰/); assert.match(top, />400<\/span>토큰/); assert.ok(!top.includes("판정"), "진단은 상세 안에만");
  assert.match(html, /data-dusk-copy=/);
  assert.ok(clickFn, "복사 버튼에 클릭 연결"); await clickFn(); assert.match(copied[0], /이번 응답 \$0\.0025/); assert.match(said[0], /복사했어요/);
  await v.stop();
});
// 신고 #70·#67: Gemini 4 내부 이름(carbon 등)으로 OpenAI 호환 주소에 보내도 Gemini로 본다(캐시 맞춤이 켜지게)
test("Gemini 4 내부 이름은 Gemini로 판정", () => {
  const L = (model) => [{ url: "https://proxy.example/v1/chat/completions", body: JSON.stringify({ model, messages: [{ role: "user", content: "[Dusk Memory] x" }] }), response: '{"usage":{"prompt_tokens":10}}', timestamp: 100 }];
  assert.equal(readLogs(L("carbon")).gemini, true);
  assert.equal(readLogs(L("copilot/carbon-preview")).gemini, true);
  assert.equal(readLogs(L("gpt-5")).gemini, false);
});
// 신고 #67·#68: 몇 분 넘게 떨어진 요청은 '식음'으로 판정(앱이 다시 켜져 비교 기록이 없어도)
test("앞 요청과 5분 넘게 떨어지면 식은 캐시로 판정", () => {
  assert.equal(verdict({ n: 1, gap: 20 * 60e3, input: 80000, cached: 0 }, null)[0], "cold");
  assert.match(verdict({ n: 1, gap: 20 * 60e3, input: 80000, cached: 0 }, null)[1], /20분 전/);
  assert.equal(verdict({ n: 1, gap: 0, input: 80000, cached: 0 }, null)[0], "first");
  assert.notEqual(verdict({ n: 3, gap: 20 * 60e3, input: 80000, cached: 60000 }, null)[0], "cold");
});

// 12-09: 앞부분 %가 높아도 Gemini 4는 직전 요청 중 갈라진 뒤 남은 끝이 크면(약 2,050토큰 넘게) 캐시가 안 된다 — 그걸 따로 알려 준다
import { gen4Rest } from "../src/engine/cacheview.js";
test("판정: Gemini 4 남은 끝부분이 크면 gen4tail, 작으면 그대로", () => {
  const tail = "로어 ".repeat(3000);
  const a = G(long, ["user", "U1"], ["user", tail]), b = G(long, ["user", "U1"], ["model", "A1"], ["user", "U2"]);
  const r = { n: 4, gap: 6e4, input: 20000, cached: 0, model: "gemini-4-argon" }, x = X(a, b);
  assert.ok(gen4Rest(r, x) > 2050, `남은 ${gen4Rest(r, x)}`); assert.equal(verdict(r, x)[0], "gen4tail");
  assert.match(diffLines(r, x).join("\n"), /Gemini 4: 직전 요청 중 갈라진 뒤 약/);
  const a2 = G(long, ["user", "U1"]); assert.ok(gen4Rest(r, X(a2, b)) < 2050); assert.notEqual(verdict(r, X(a2, b))[0], "gen4tail");
  assert.equal(gen4Rest({ ...r, model: "gemini-2.5-pro" }, x), null, "통째로 이어져야 걸리는 모델이 아니면 없음"); assert.ok(gen4Rest({ ...r, model: "gemini-3.8-flash" }, x) > 2050, "12-26 Gemini 3도 같은 방식");
});
// 12-10: 감싸개 프리셋 + 내 말 뒤 바뀌는 큰 글(옮기기 설정 꺼짐) — 캐시 상자에 이유와 고치는 법
import { cacheNote as cacheNote12 } from "../src/engine/cacheview.js";
test("12-10 캐시 상자: 내 말 뒤 바뀌는 큰 글 알림", () => {
  assert.match(cacheNote12({ n: 5, gap: 30e3, input: 50000, cached: 0, append: { on: true, postStuck: 2400 } }), /내 말 뒤.*2,400토큰.*내 말 뒤 바뀌는 글 앞으로/);
});
// 12-10 신고 진단용 캐시 요약: 글(prev·cur·head)은 빠지고 구조만
import { cacheDiagOf } from "../src/data/cacheview.js";
test("12-10 신고용 캐시 요약엔 대화 글이 없다", () => {
  const r = { id: "a", at: 1, n: 5, model: "gemini-3-pro", input: 70000, cached: 0, gap: 30000, moved: true, append: { on: true, reset: false, why: "", blocks: 4 } };
  const d = { diff: { ratio: 0.2, sysSame: false, cfgSame: true, msgs: [20, 22], where: "시스템 글", prev: "비밀 대화 내용", cur: "비밀 대화 내용2" },
    brk: { brk: 1, keepTok: 0.1, line: { k: "시스템 글", n: 3, col: 10, prev: "현재 시각 10시 5분 비밀", cur: "현재 시각 10시 6분 비밀" }, cells: [{ k: "시스템 글", state: "break", d: 1, head: "비밀" }, { k: "대화 1", state: "same-after", head: "비밀" }], gone: [] } };
  const o = cacheDiagOf(r, d), j = JSON.stringify(o);
  assert.ok(!j.includes("비밀"), j); assert.equal(o.pct, 0); assert.equal(o.brk.cell, "시스템 글"); assert.equal(o.brk.digitsOnly, true); assert.equal(o.brk.kind, "text→text");
});
test("12-10 신고 #146: 상자를 끄면 응답 아래에 안 붙이고 알림도 없지만 기록은 남고, 다시 켜면 보인다", async () => {
  const h = setup({ reads: [{ gemini: true, input: 20000, cached: 0 }] }); await h.v.start(); assert.equal(h.v.boxOn(), true);
  await h.v.setBox(false); assert.equal(h.kv.get("dusk.ui.cacheBox"), "off");
  await turn(h, { n: 4, sentAt: 1e6 }); await turn(h, { n: 5, sentAt: 1e6 + 60e3 }, "두 번째 응답은 이렇게 길게 이어져서 나와요. 끝."); await wait(30);
  assert.equal(h.v.list().length, 2, "기록은 남음"); assert.equal(h.notes.length, 0, "알림 없음"); assert.equal(h.html, null, "빈 자리 안 채움"); assert.equal(await h.hooks.display(T), T);
  const b = setup(); b.kv.set("dusk.ui.cacheBox", "off"); b.kv.set(CACHE_LOG_KEY, h.kv.get(CACHE_LOG_KEY) ?? JSON.stringify({ v: 1, recs: [] })); await b.v.start(); assert.equal(b.v.boxOn(), false, "다시 켜도 꺼진 채");
  await h.v.setBox(true); assert.match(await h.hooks.display(T), /x-dusk="cache"/);
});
import { endsModel } from "../src/data/memoryinject.js";
test("12-10 신고 #148: Gemini로 바꿨을 때 끝 역할 판정(맨 앞 system은 빠지고 뒤 system은 user, 빈 글은 빠짐)", () => {
  const S = (c) => ({ role: "system", content: c }), U = (c) => ({ role: "user", content: c }), A = (c) => ({ role: "assistant", content: c });
  assert.equal(endsModel([S("a"), U("u"), A("p")]), true); assert.equal(endsModel([S("a"), U("u"), A("p"), S("뒤")]), false);
  assert.equal(endsModel([S("a"), U("u"), A("p"), U("  ")]), true); assert.equal(endsModel([S("a"), S("b")]), false);
});
