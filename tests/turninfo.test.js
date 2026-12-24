import test from "node:test";
import assert from "node:assert/strict";
import { judgeRoll, VERDICTS, estimateTokens, fmtSec, fmtTokens, diceHtml, callHtml } from "../src/engine/turninfo.js";
import { createTurnInfo, DICE_SHOW_KEY, CALL_SHOW_KEY, loadDiceShow, loadCallShow } from "../src/data/turninfo.js";
import { createFairPlay } from "../src/data/fairplay.js";

test("판정: 목표치와 굴림 차이로 대실패·실패·애매·성공·대성공", () => {
  assert.deepEqual(VERDICTS, ["대실패", "실패", "애매", "성공", "대성공"]);
  assert.equal(judgeRoll(50, 50), "애매"); assert.equal(judgeRoll(54, 50), "애매"); assert.equal(judgeRoll(46, 50), "애매");
  assert.equal(judgeRoll(55, 50), "성공"); assert.equal(judgeRoll(69, 50), "성공"); assert.equal(judgeRoll(70, 50), "대성공");
  assert.equal(judgeRoll(30, 50), "실패"); assert.equal(judgeRoll(26, 50), "실패"); assert.equal(judgeRoll(25, 50), "대실패");
  assert.equal(judgeRoll(1, 20), "대실패"); assert.equal(judgeRoll(100, 98), "대성공");
});
test("글자 수로 토큰 어림, 표기", () => {
  assert.equal(estimateTokens(""), 0); assert.ok(estimateTokens("hello world") >= 2 && estimateTokens("hello world") <= 4);
  assert.ok(estimateTokens("안녕하세요 반가워요") > estimateTokens("hello")); assert.equal(fmtTokens(4200), "4.2k"); assert.equal(fmtTokens(380), "380"); assert.equal(fmtSec(12345), "12.3초");
});
test("주사위·호출 HTML: 굴림값·목표치·판정, 모델·시간·로어북, 이스케이프", () => {
  const d = diceHtml({ dice: { rolls: [82, 15, 47], cuts: { easy: 20, normal: 50, hard: 75, extreme: 95 } } });
  assert.ok(d.includes('x-dusk="dice"') && d.includes("82") && d.includes("성공") && d.includes("실패") && d.includes("목표"));
  const c = callHtml({ aux: false, model: "<b>gpt</b>", startAt: 0, firstAt: 3000, lastAt: 12300, inTok: 4200, outTok: 1100 }, { entries: [{ n: "세계관" }] });
  assert.ok(c.includes('x-dusk="turn"') && c.includes("메인") && c.includes("12.3초") && c.includes("4.2k") && c.includes("세계관") && c.includes("&lt;b&gt;") && !c.includes("<b>gpt"));
});

const mem = (extra = {}) => { const store = new Map(); return { store, api: { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => void store.set(k, v) }, getDatabase: async () => ({ aiModel: "test-main", subModel: "test-sub" }), addRisuReplacer: async () => {}, addRisuScriptHandler: async () => {}, ...extra } }; };

test("설정: 주사위 표시·모델 호출 표시 모두 기본 꺼짐, 저장", async () => {
  const { store, api } = mem(); const t = createTurnInfo(api, { chip: false });
  assert.equal(await loadDiceShow(api), false); assert.equal(await loadCallShow(api), false);
  await t.start(); await t.setDiceShow(true); await t.setCallShow(true); await t.setCallShow(false);
  assert.equal(store.get(DICE_SHOW_KEY), "on"); assert.equal(store.get(CALL_SHOW_KEY), "off"); assert.equal(t.isDiceShow(), true); assert.equal(t.isCallShow(), false);
});
test("한 턴: 요청→출력→화면에 주사위·호출 블록, 저장된 채팅 글은 그대로", async () => {
  const { api } = mem(); let now = 1000;
  const fair = createFairPlay(api, { rng: () => 0.8 }); await fair.start(); await fair.set(true); await fair.setDice(true);
  const t = createTurnInfo(api, { chip: false, now: () => now, diceSource: () => fair.lastDice(), loreFor: () => ({ entries: [{ n: "왕국사" }] }) });
  await t.start(); await t.setDiceShow(true); await t.setCallShow(true);
  const msgs = [{ role: "system", content: "S" }, { role: "user", content: "그를 협박한다" }];
  const sent = await fair.beforeRequest(msgs, "model"); await t.beforeRequest(sent, "model");
  now = 4000; const resp = "그는 비웃으며 고개를 저었다. 너 따위가 날 위협할 수 있을 것 같나."; await t.onOutput(resp);
  now = 9000; await t.onOutput(resp + " 칼날이 번뜩였다."); await t.settle();
  const shown = await t.onDisplay(resp + " 칼날이 번뜩였다.");
  assert.ok(shown.includes('x-dusk="dice"') && shown.includes('x-dusk="turn"') && shown.includes("왕국사") && shown.includes("test-main") && shown.includes("메인"));
  assert.ok(!(await t.onDisplay("전혀 다른 글 입니다 아무 관계 없음")).includes("x-dusk"));
  await t.setDiceShow(false); assert.ok(!(await t.onDisplay(resp + " 칼날이 번뜩였다.")).includes('x-dusk="dice"'));
  assert.equal(t.onDisplay.length >= 0, true);
});
test("RisuBard(bardWiki 있음): 주사위 결과 표시용 훅만 쓰고, 요청 글은 건드리지 않으며 호출 표시는 안 붙인다", async () => {
  let hooks = 0; const { api } = mem({ bardWiki: { getDocuments: () => [] }, addRisuReplacer: async () => { hooks++; }, addRisuScriptHandler: async () => { hooks++; } });
  const t = createTurnInfo(api, { chip: false }); await t.start(); await t.setCallShow(true);
  assert.ok(hooks > 0, "주사위 표시를 위해 훅을 단다");
  const msgs = [{ role: "system", content: "S" }, { role: "system", content: "[Dusk Memory] x" }, { role: "user", content: "3" }];
  assert.deepEqual(await t.beforeRequest(msgs, "model"), msgs);
  assert.equal(await t.onDisplay("아무 글"), "아무 글", "호출 표시는 RisuBard에서 안 붙음");
});

test("리스 자체 Gemini 연결이면 마지막 사용자 말 앞의 바뀌는 블록을 뒤로 옮겨 앞부분을 지킨다(Dusk 프로바이더·다른 모델은 그대로)", async () => {
  const msgs = [{ role: "system", content: "S" }, { role: "user", content: "1" }, { role: "assistant", content: "2" }, { role: "system", content: "[Dusk Memory] x" }, { role: "user", content: "3" }];
  const run = async (aiModel) => { const store = new Map(); const api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => void store.set(k, v) }, getDatabase: async () => ({ aiModel, subModel: "" }) };
    return (await createTurnInfo(api, { chip: false }).beforeRequest(msgs, "model")).map((m) => m.content); };
  assert.deepEqual(await run("gemini-4-carbon"), ["S", "1", "2", "3", "[Dusk Memory] x"]);
  assert.deepEqual(await run("Dusk 자동"), msgs.map((m) => m.content));
  assert.deepEqual(await run("gpt-5"), msgs.map((m) => m.content));
});
test("캐시 배치(하이파 분리·이어붙이기)는 Gemini·Dusk 메인 요청에만", async () => {
  const msgs = [{ role: "user", content: "1" }];
  const run = async (aiModel, type = "model") => { let called = 0; const store = new Map(); const api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => void store.set(k, v) }, getDatabase: async () => ({ aiModel, subModel: aiModel }) };
    const layout = { apply: async (m) => { called++; return { messages: [...m, { role: "system", content: "옮김" }] }; } };
    const out = await createTurnInfo(api, { chip: false, layout }).beforeRequest(msgs, type); return { called, n: out.length }; };
  assert.deepEqual(await run("Dusk 자동"), { called: 1, n: 2 }); assert.deepEqual(await run("gemini-2.5-pro"), { called: 1, n: 2 });
  assert.deepEqual(await run("gpt-5"), { called: 0, n: 1 }); assert.deepEqual(await run("Dusk 자동", "submodel"), { called: 0, n: 1 });
});

test("신고 #3 로그: 상태 칩은 x- 아닌 속성을 setAttribute로 넣지 않는다(호스트가 거절)", async () => {
  const logs = [], bad = []; let styled = "";
  const el = () => ({ setAttribute: async (n) => { if (!n.startsWith("x-")) { bad.push(n); throw new Error("Can only set attributes starting with 'x-'"); } }, setStyleAttribute: async (v) => { styled = v; }, setInnerText: async () => {}, setInnerHTML: async () => {}, appendChild: async () => {}, remove: async () => {} });
  const root = { querySelector: async (q) => (q === "body" || q === "head" ? el() : null), createElement: async () => el() };
  const { api } = mem({ getRootDocument: async () => root });
  const t = createTurnInfo(api, { log: (...a) => logs.push(a) }); await t.start(); await t.setCallShow(true);
  await t.beforeRequest([{ role: "user", content: "안녕" }], "submodel");
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(bad, []); assert.ok(styled.includes("position:fixed")); assert.ok(!logs.some((l) => String(l[0]).includes("상태 칩")));
  await t.setCallShow(false);
});

test("신고 #7: setInnerHTML이 x- 속성을 지워도 칩은 하나뿐이고 글이 들어 있다", async () => {
  const mk = (tag) => { const e = { tag, at: {}, kids: [], text: "", up: null,
    setAttribute: async (n, v) => { e.at[n] = v; }, setStyleAttribute: async () => {}, setInnerText: async (v) => { await new Promise((r) => setTimeout(r, 2)); e.text = v; },
    setInnerHTML: async (v) => { e.kids = []; e.html = v; }, appendChild: async (c) => { c.up = e; e.kids.push(c); }, remove: async () => { if (e.up) e.up.kids = e.up.kids.filter((x) => x !== e); e.up = null; } }; return e; };
  const body = mk("body"), all = (e) => [e, ...e.kids.flatMap(all)];
  const root = { createElement: async (t) => mk(t), querySelector: async (q) => q === "body" || q === "head" ? body : all(body).find((e) => q === `[x-dusk="${e.at["x-dusk"]}"]`) ?? null };
  const chips = () => body.kids.filter((e) => e.at["x-dusk"] === "callchip");
  const stale = mk("div"); stale.at["x-dusk"] = "callchip"; await body.appendChild(stale);
  const { api } = mem({ getRootDocument: async () => root });
  const t = createTurnInfo(api, { log: () => {} }); await t.start(); await t.setCallShow(true);
  for (let i = 0; i < 6; i++) t.beforeRequest([{ role: "user", content: "안녕" + i }], "submodel");
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(chips().length, 1); assert.ok(all(chips()[0]).some((e) => e.tag === "span" && e.text.startsWith("보조")));
  await t.setCallShow(false); await new Promise((r) => setTimeout(r, 30));
  assert.equal(chips().length, 0);
});

test("신고 #54: 모델 이름은 요청 기록에서, 완료 뒤 글이 더 오면 다시 출력 중", async () => {
  const logs = [{ timestamp: 1100, url: "https://x/v1/projects/p/locations/global/publishers/google/models/gemini-3.7-flash:streamGenerateContent", body: '{"contents":[{"parts":[{"text":"안녕"}]}]}' }];
  const { api } = mem({ getDatabase: async () => ({}), getFetchLogs: async () => logs }); let now = 1000;
  const t = createTurnInfo(api, { chip: false, now: () => now });
  await t.start(); await t.setCallShow(true);
  await t.beforeRequest([{ role: "user", content: "안녕" }], "model");
  const resp = "그녀는 창밖을 바라보며 천천히 입을 열었다. 오늘은 비가 오네요.";
  now = 2000; await t.onOutput(resp); await t.settle();
  const shown = await t.onDisplay(resp);
  assert.match(shown, /gemini-3\.7-flash/, "리스 설정을 못 읽어도 기록의 모델 이름");
  now = 3000; await t.onOutput(resp + " 우산 챙기셨어요?");
  assert.equal(t.current().done, false, "완료 뒤 글이 더 오면 다시 출력 중");
});


// 신고 #99: 메인 응답이 스트리밍되는 사이·직후의 보조 호출(기록·위키) 이름과 토큰이 메인으로 찍혔다 → 이번 사용자 말이 든 가장 이른 요청만
test("신고 #99: 하단 바 모델은 이번 사용자 말이 든 요청에서 — 뒤의 보조 호출·시각 없는 기록·못 찾으면 추측 안 함", async () => {
  const main = { timestamp: 1100, url: "https://openrouter.ai/api/v1/chat/completions", body: JSON.stringify({ model: "google/gemini-4-argon", messages: [{ role: "user", content: "오늘은 같이 순찰 가자" }] }), response: JSON.stringify({ usage: { prompt_tokens: 9000, prompt_tokens_details: { cached_tokens: 8000 } } }) };
  const aux = { timestamp: 1900, url: "https://openrouter.ai/api/v1/chat/completions", body: JSON.stringify({ model: "google/gemini-3.8-flash", messages: [{ role: "user", content: "기록기 데이터" }] }), response: JSON.stringify({ usage: { prompt_tokens: 3000 } }) };
  const run = async (logs) => {
    const { api } = mem({ getDatabase: async () => ({}), getFetchLogs: async () => logs }); let now = 1000;
    const t = createTurnInfo(api, { chip: false, now: () => now });
    await t.start(); await t.setCallShow(true);
    await t.beforeRequest([{ role: "user", content: "오늘은 같이 순찰 가자" }], "model");
    now = 2000; await t.onOutput("시로코는 고개를 끄덕였다. 가방을 챙기며 문 쪽으로 걸어갔다."); await t.settle();
    return t.current();
  };
  const r1 = await run([aux, main]);
  assert.equal(r1.model, "google/gemini-4-argon"); assert.equal(r1.real.input, 9000);
  const r2 = await run([{ ...aux, timestamp: undefined }, { ...main, timestamp: undefined }]);   // 원본 RisuAI: 시각 없음, 최신순
  assert.equal(r2.model, "google/gemini-4-argon", "시각이 없어도 이번 말이 든 요청");
  const r3 = await run([aux]);
  assert.equal(r3.model, "", "못 찾으면 보조 모델 이름을 추측하지 않는다");
});

// 신고 #80: 리스 설정의 모델 이름은 못 읽어 재배치가 한 번도 안 켜졌다 → 요청 기록으로 알아낸 지난 메인 모델 이름으로 다음 턴부터
test("신고 #80: 지난 메인 요청이 Gemini였으면 다음 요청부터 바뀌는 블록을 사용자 말 뒤로 옮긴다", async () => {
  const main = (txt) => ({ timestamp: 1100, url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-argon:streamGenerateContent", body: JSON.stringify({ contents: [{ parts: [{ text: txt }] }] }) });
  const logs = [main("첫 번째 질문입니다")];
  const { api } = mem({ getDatabase: async () => ({}), getFetchLogs: async () => logs }); let now = 1000;
  const t = createTurnInfo(api, { chip: false, now: () => now });
  await t.start(); await t.setCallShow(true);
  await t.beforeRequest([{ role: "user", content: "첫 번째 질문입니다" }], "model");
  now = 2000; await t.onOutput("첫 응답 본문이 여기에 길게 이어집니다. 끝."); await t.settle();
  assert.match(t.current().model, /gemini-4-argon/);
  const msgs = [{ role: "system", content: "고정 지침" }, { role: "user", content: "첫 번째 질문입니다" }, { role: "assistant", content: "첫 응답" }, { role: "system", content: "[Dusk Memory — story so far] 바뀌는 기억" }, { role: "user", content: "두 번째 질문" }];
  const out = await t.beforeRequest(msgs, "model");
  assert.notDeepEqual(out.map((m) => m.content), msgs.map((m) => m.content), "Gemini로 알아 재배치가 켜짐");
});

// 12-05: 응답 끝에 뜨는 칩이 어림(앞부분 같음)만 보이고 실제 캐시는 안 보였다 → 요청 기록의 실제 캐시 %·토큰을 먼저
test("12-05: 완료 칩에 요청 기록의 실제 캐시 %와 토큰이 보인다", async () => {
  const mk = (tag) => { const e = { tag, at: {}, kids: [], text: "", html: "", up: null,
    setAttribute: async (n, v) => { e.at[n] = v; }, setStyleAttribute: async () => {}, setInnerText: async (v) => { e.text = v; }, addEventListener: async () => {},
    setInnerHTML: async (v) => { e.html = v; }, appendChild: async (c) => { c.up = e; e.kids.push(c); }, remove: async () => { if (e.up) e.up.kids = e.up.kids.filter((x) => x !== e); e.up = null; } }; return e; };
  const body = mk("body"), all = (e) => [e, ...e.kids.flatMap(all)];
  const root = { createElement: async (t) => mk(t), querySelector: async (q) => q === "body" || q === "head" ? body : all(body).find((e) => q === `[x-dusk="${e.at["x-dusk"]}"]`) ?? null };
  const logs = [{ timestamp: 1100, url: "https://openrouter.ai/api/v1/chat/completions", body: JSON.stringify({ model: "google/gemini-4-argon", messages: [{ role: "user", content: "오늘은 같이 순찰 가자" }] }), response: JSON.stringify({ usage: { prompt_tokens: 9000, prompt_tokens_details: { cached_tokens: 8000 } } }) }];
  const { api } = mem({ getRootDocument: async () => root, getDatabase: async () => ({}), getFetchLogs: async () => logs }); let now = 1000;
  const t = createTurnInfo(api, { log: () => {}, now: () => now }); await t.start(); await t.setCallShow(true);
  await t.beforeRequest([{ role: "user", content: "오늘은 같이 순찰 가자" }], "model");
  now = 2000; await t.onOutput("시로코는 고개를 끄덕였다. 가방을 챙기며 문 쪽으로 걸어갔다."); await t.settle();
  await new Promise((r) => setTimeout(r, 50));
  const texts = all(body).map((e) => e.text).join("\n"), htmls = all(body).map((e) => e.html).join("\n");
  assert.match(texts, /실제 캐시 89% \(8k\/9k\)/); assert.match(texts, /입력 9k · /);
  assert.match(htmls, /입력 9,000토큰 중 8,000토큰을 캐시에서 읽었어요/);
  await t.setCallShow(false);
});

// 신고 #318·#319: '앞부분 비교'에 프롬프트 글을 그대로 적어, 표시 정규식이 '# 응답' 줄을 지우면 닫는 태그까지 사라져 뒤 상자(로어북·캐시·이머)가 안에 갇혔다
test("#319: 상자에 적는 프롬프트 조각은 표시 정규식에 걸리지 않는다", () => {
  const prev = "[이전 장면]\n\n# 응답 지침 {{user}} <b>굵게</b>", cur = "# 응답 <상태창>을 써라";
  const html = callHtml({ startAt: 0, firstAt: 500, lastAt: 1000, model: "m", inTok: 10, outTok: 5, cache: { same: 1, total: 2, ratio: .5, breakAt: 0, of: 1, cause: { kind: "prompt", text: "앞쪽이 바뀌었어요", prev, cur } } }, { entries: [{ n: "### 응답 규칙" }, { n: "시로코" }] });
  for (const re of [/# 응답.*/g, /\{\{user\}\}/g, /<상태창>[\s\S]*/g, /### .*/g]) assert.equal(html.replace(re, ""), html, String(re));
  const plain = html.replace(/&#x([0-9a-f]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)));
  assert.ok(plain.includes(prev) && plain.includes(cur) && plain.includes("### 응답 규칙") && html.includes("시로코"));
  assert.doesNotMatch(html.slice(2), /\n/, "빈 줄이 있으면 마크다운이 상자를 거기서 끊는다");
});
