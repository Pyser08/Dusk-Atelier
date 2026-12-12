import test from "node:test";
import assert from "node:assert/strict";
import { createVolatile, shiftVolatile, keyedLoreKeys, headKey, chatRange } from "../src/engine/volatile.js";
import { fitGemini, untail, TAIL_MARK } from "../src/engine/gemtail.js";
import { verdict, diffLines } from "../src/engine/cacheview.js";
const S = (c) => ({ role: "system", content: c }), C = (role, c) => ({ role, content: c, memo: `id-${c.slice(0, 8)}` });
const big = (t, n) => `${t} ` + "문장이 이어진다 ".repeat(n), STAT = Array.from({ length: 12 }, (_, i) => S(big(`고정 지침 ${String.fromCharCode(97 + i)}`, 90)));
const aff = (v) => S(`## Affection\n(Baek Yewon) - Affection: ${v}/500 ` + "Guideline ".repeat(80)), lore = (x) => S(big(`## Character - ${x}`, 60));
const turn = (n, { v = 0, who = [], front = [] } = {}) => [S(big("메인 프롬프트", 100)), ...front, ...STAT.slice(0, 5), ...Array.from({ length: n - 1 }, (_, i) => [C("user", `U${i + 1} ` + "말 ".repeat(20)), C("assistant", `A${i + 1} ` + "응답 ".repeat(1200))]).flat(), C("user", `U${n} 끝말`), ...who.map(lore), ...STAT.slice(5), aff(v), S(`[Dusk Memory]\n기억 ${n}`)];
const host = (m) => m.filter((x) => x.role === "system").map((x) => x.content).join("\n") + m.filter((x) => x.role !== "system").map((x) => `<${x.role}>${x.content}`).join("");
const run = (turns, vol = createVolatile()) => { let prev = ""; return turns.map(([n, o]) => { const m = turn(n, o); vol.step(m); const cur = host(fitGemini(shiftVolatile(m, vol))); let k = 0; while (k < prev.length && prev[k] === cur[k]) k++; prev = cur; return Math.round((k / cur.length) * 100); }); };
test("실기기 모양: 호감도·인물 로어북이 바뀌어도 글마다 처음 한 번만 깨지고 그 뒤로는 매 턴 이어진다", () => {
  const T = [[6, {}], [7, { v: 5 }], [8, { v: 10 }], [9, { v: 10, who: ["Sohee"] }], [10, { v: 15, who: ["Seoyeon"] }], [11, { v: 15, who: ["Sohee"] }], [12, { v: 20, who: ["Sohee", "Subin"] }], [13, { v: 20 }]], r = run(T);
  assert.ok(r[1] < 60, `호감도가 처음 바뀐 턴은 낮다 ${r}`); for (const i of [2, 3, 4, 5, 6, 7]) assert.ok(r[i] >= 70, `${i}번째 ${r}`);
  let prev = ""; const off = T.map(([n, o]) => { const cur = host(fitGemini(turn(n, o))); let k = 0; while (k < prev.length && prev[k] === cur[k]) k++; prev = cur; return Math.round((k / cur.length) * 100); }); assert.ok(off.slice(1, 7).filter((x) => x < 60).length >= 5, `예전 ${off}`);
});
test("새로고침해도(저장한 지문) 처음부터 이어진다", () => {
  const a = createVolatile(); run([[6, {}], [7, { v: 5 }], [8, { v: 5, who: ["Sohee"] }]], a); const r = run([[9, { v: 5 }], [10, { v: 10, who: ["Sohee"] }], [11, { v: 15 }]], createVolatile(a.keys())); assert.ok(r.slice(1).every((x) => x >= 70), String(r));
});
test("글은 하나도 빠지지 않고, 자리는 대화 뒤면 그대로·앞이면 마지막 내 말 앞, 고정 지침·첫 칸·Dusk 글·대화는 그대로", () => {
  const vol = createVolatile(); vol.step(turn(3, { front: [S("앞 로어 가 1")] })); const m = turn(3, { v: 5, who: ["Sohee"], front: [S("앞 로어 가 2")] }), before = JSON.stringify(m); vol.step(m); const out = shiftVolatile(m, vol); assert.equal(JSON.stringify(m), before);
  const strip = (l) => l.map((x) => x.content.replace(TAIL_MARK, "").replace(/^\(§\d · [^\n]*\)\n/, "")).sort(); assert.deepEqual(strip(out), strip(m));
  const at = (t) => out.findIndex((x) => x.content.includes(t)); assert.equal(at("앞 로어"), at("U3 끝말") - 1); assert.equal(at("Character - Sohee"), at("U3 끝말") + 1); assert.equal(out[at("Affection")].role, "user"); assert.ok(at("Affection") > at("고정 지침 l"));
  assert.ok(out.filter((x) => x.content.startsWith("고정 지침")).every((x) => x.role === "system")); assert.equal(out[0].role, "system"); assert.equal(untail(out).length, m.length); assert.ok(!vol.has(headKey("[Dusk Memory]\n기억 3")));
});
test("프리셋·봇을 바꿔 절반 넘게 달라지면 옮기지 않고, 같은 요청이면 그대로 돌려준다", () => {
  const vol = createVolatile(), other = [S("다른 메인"), ...Array.from({ length: 14 }, (_, i) => S(big(`완전히 다른 지침 ${String.fromCharCode(97 + i)}`, 9))), C("user", "U1"), C("assistant", "A1"), C("user", "U2")];
  vol.step(turn(3)); assert.deepEqual(vol.step(other), []); assert.equal(shiftVolatile(other, vol), other); vol.step(other); assert.equal(vol.keys().length, 0);
});
test("키로 켜지는 로어북은 첫 요청부터(토글 조건문이 있어도 — 12-12 #167), 항상 켜짐·일부만 든 글은 그대로", () => {
  const body = (x) => lore(x).content, E = [{ key: "소희", content: body("Sohee") }, { key: "", alwaysActive: true, content: body("World") }, { key: "서연", content: `{{#when::toggle::a}}${body("Seoyeon")}{{/when}}` }, { key: "수빈", content: "수빈은 반장이고 조용하며 책을 좋아하는 학생이다." }], m = [...turn(2, { who: ["Sohee", "World", "Seoyeon"] }), S(`${big("여러 글이 섞인 칸", 60)} 수빈은 반장이고 조용하며 책을 좋아하는 학생이다.`)];
  assert.deepEqual(keyedLoreKeys(m, E), [headKey(body("Sohee")), headKey(body("Seoyeon"))]); assert.deepEqual(keyedLoreKeys(m, null), []); const vol = createVolatile(); assert.equal(vol.step(m, keyedLoreKeys(m, E)).length, 2);
});
test("표식(memo)이 없는 호스트·대화가 system인 프리셋·그림이 든 칸도 안전하다", () => {
  const plain = turn(3, { v: 5 }).map(({ memo, ...x }) => x), [a, b] = chatRange(plain); assert.equal(plain[a].role, "assistant"); assert.ok(plain[b].content.startsWith("U3"));
  const sysChat = [S("메인"), { role: "system", content: "User: 안녕", memo: "c1" }, { role: "system", content: "Char: 응", memo: "c2" }, S("지침 1")], v = createVolatile(); v.step(sysChat); v.step([...sysChat.slice(0, 3), { role: "system", content: "User: 또", memo: "c3" }, S("지침 2")]); const out = shiftVolatile(sysChat, v); assert.ok(out.filter((x) => x.memo).every((x) => x.role === "system"));
  const img = { role: "system", content: "그림 1", multimodals: [{ type: "image" }] }; v.seed([headKey("그림 1")]); assert.ok(shiftVolatile([S("x"), img, C("user", "U")], v).includes(img)); assert.deepEqual(shiftVolatile([], v), []); assert.deepEqual(shiftVolatile(null, v), []);
});
test("판정: OpenRouter는 모은 기준으로, 제공자 변경·더 전 요청·바뀐 system을 가르고 설정을 안내한다", () => {
  const x = (o = {}) => ({ diff: { tokRatio: 0.5, cfgSame: true, where: "대화 25번째", msgs: [1, 2], ratio: 0.5, sysLen: 0 }, hoist: { tokRatio: 0.2, where: "대화 50번째(system)", kind: "모은 system 20번째", at: 16, sysN: [30, 30], sysRatio: 0.2 }, info: { host: "openrouter.ai", provider: "Google", sid: "있음(정상)", order: '{"only":["google-vertex"]}', keys: [] }, prevProvider: "Google", ...o }), R = (o) => ({ n: 5, gap: 9e4, input: 80000, cached: 0, gemini: true, model: "google/gemini-3.8-flash", ...o }), v = (r, o) => verdict(R(r), x(o));
  assert.equal(v({})[0], "hoist"); assert.equal(v({ newVol: 1 })[0], "hoist"); assert.match(v({ newVol: 1 })[1], /이번부터 뒤로/); assert.equal(v({}, { prevProvider: "Google AI Studio" })[0], "provider"); assert.equal(v({ cached: 60000 })[0], "older");
  assert.equal(v({ cached: 60000 }, { hoist: { ...x().hoist, tokRatio: 0.8, kind: "모은 뒤 대화 9번째" } })[0], "ok"); assert.equal(v({}, { hoist: { ...x().hoist, tokRatio: 0.8, kind: "모은 뒤 대화 9번째" } })[0], "model");
  assert.ok(!diffLines(R(), x()).join().includes("설정 안내")); assert.ok(!diffLines(R(), x({ info: { ...x().info, order: "null" } })).join().includes("설정 안내"), "제공자 고정은 선택");
  assert.match(diffLines(R(), x({ info: { ...x().info, sid: "없음" } })).join(), /설정 안내.*session_id=dusk/);
});
test("인물 로어가 한꺼번에 꺼지고 몇 개 켜져도(장면 바뀜) 비교를 새로 시작하지 않고 옮긴다", () => {
  const L = Array.from({ length: 20 }, (_, i) => `Char ${String.fromCharCode(65 + i)}`), N = ["New V", "New W", "New X", "New Y", "New Z"], vol = createVolatile();   // 숫자는 지문에서 지워지므로 글자로
  vol.step(turn(3, { who: L })); const added = vol.step(turn(4, { who: [...L.slice(0, 4), ...N] }));
  assert.ok(added.includes(headKey(lore("New V").content)), "새로 켜진 로어"); assert.ok(added.includes(headKey(lore("Char K").content)), "꺼진 로어도 다음에 옮기게");
  const out = shiftVolatile(turn(4, { who: [...L.slice(0, 4), ...N] }), vol); assert.equal(out.find((x) => x.content.includes("Character - New V")).role, "user");
});
test("캐시 패널 글에 원문 태그가 그대로 나오지 않는다(봇 화면 정규식·HTML이 바꾸지 않게)", () => {
  const r = { input: 1000, cached: 0, n: 3, gap: 0, moved: true, model: "gemini-4-hydrogen" };
  const x = { diff: { where: "대화 3번째(assistant)", at: 5, prev: "끝 <AOS> 1. 고른다</AOS>", cur: "끝 [☀️]", tokRatio: 0.5, ratio: 0.5, msgs: [3, 4], sysSame: true, cfgSame: true }, hoist: null, layout: null, info: null, older: [] };
  const text = diffLines(r, x, { withText: true }).join("\n"); assert.ok(!/<\/?AOS>/.test(text), text); assert.ok(text.includes("AOS"));
});
test("신고 #111·#113: system을 user 칸(\"system: …\")으로 보내는 경로에서도 바뀌는 로어를 옮겨 대화 앞부분이 이어진다", () => {
  const U = (c) => ({ role: "user", content: `system: ${c}` });
  const mk = (n, who) => [S(big("메인 프롬프트", 100)), ...Array.from({ length: n - 1 }, (_, i) => [C("user", `U${i + 1} ` + "말 ".repeat(20)), C("assistant", `A${i + 1} ` + "응답 ".repeat(400))]).flat().flatMap((m, k) => k === 4 ? [m, ...who.map((x) => U(big(`## Detailed Context - ${x}`, 60)))] : [m]), C("user", `U${n} 끝말`)];
  const vol = createVolatile(); let prev = ""; const r = [[6, ["A"]], [7, ["B"]], [8, ["A"]], [9, ["B", "C"]]].map(([n, w]) => { const m = mk(n, w); vol.step(m); const out = shiftVolatile(m, vol); assert.equal(out.length, m.length); const cur = host(out); let k = 0; while (k < prev.length && prev[k] === cur[k]) k++; prev = cur; return Math.round((k / cur.length) * 100); });
  assert.ok(r[2] >= 70 && r[3] >= 70, String(r));
  assert.deepEqual(keyedLoreKeys([S("x"), C("user", "일반 대화 말"), { role: "user", content: big("로어 본문 고양이 마을", 10) }], [{ key: "고양이", content: big("로어 본문 고양이 마을", 10) }]).length, 1);
});

// 12-09: 프리셋 토글 한 번(대화 앞 큰 글이 한 번 바뀜)은 '매 턴 바뀌는 글'이 아니다 — 예전엔 그 뒤 매 턴 프리셋 통째를 끝으로 보내 캐시가 영영 낮았다
test("프리셋 토글: 큰 프리셋 글이 한 번 바뀐 건 기억 안 하고, 짧은 간격으로 두 번 바뀌면 기억, 오래 안 바뀌면 relax로 잊음", () => {
  const P = (t) => [S("[Dusk Time] 1일"), S(big("메인 프롬프트", 300) + t), C("user", "U1 안녕"), C("assistant", "A1 응"), C("user", "U2 다음")];
  const v = createVolatile(); v.step(P("")); v.step(P("")); v.step(P("토글켬"));
  assert.equal(v.keys().length, 0, "토글 한 번은 기억 안 함");
  for (let i = 0; i < 5; i++) v.step(P("토글켬")); assert.equal(v.keys().length, 0);
  v.step(P("가")); v.step(P("나")); assert.equal(v.keys().length, 1, "3요청 안에 두 번 바뀌면 기억");
  for (let i = 0; i < 7; i++) v.step(P("나")); assert.deepEqual(v.relax(), [], "아직 8번 안 됨");
  v.step(P("나")); assert.equal(v.relax().length, 1); assert.equal(v.keys().length, 0);
  const s = createVolatile(); s.step([S("메인"), S("짧은 로어 1"), C("user", "U1"), C("assistant", "A1"), C("user", "U2")]); s.step([S("메인"), S("짧은 로어 2"), C("user", "U1"), C("assistant", "A1"), C("user", "U2")]);
  assert.equal(s.keys().length, 1, "작은 글은 예전처럼 한 번에");
});
// 12-10: 글 끝 공백 차이로 '바뀌는 글'로 잘못 저장된 짧은 프리셋 칸도, 오래(20요청) 안 바뀌면 식은 턴에 제자리로. 키 로어북은 그대로
import { createVolatile as mkVol12, headKey as hk12, RELAX_SMALL } from "../src/engine/volatile.js";
test("12-10 relax: 짧은 글도 오래 안 바뀌면 잊고, 로어북 키는 남긴다", () => {
  const P = "프리셋 칸 " + "규칙 ".repeat(50), LORE = "키 로어 " + "설정 ".repeat(50);
  const v = mkVol12([hk12(P)]), req = [{ role: "system", content: "s" }, { role: "system", content: P }, { role: "system", content: LORE }, { role: "user", content: "u", memo: "u1" }, { role: "assistant", content: "a", memo: "a1" }, { role: "user", content: "u2", memo: "u2" }];
  for (let i = 0; i <= RELAX_SMALL + 1; i++) v.step(req, [hk12(LORE)]);
  assert.ok(v.has(hk12(LORE)));
  const out = v.relax(); assert.ok(out.includes(hk12(P)), "짧은 프리셋 칸은 잊음"); assert.ok(!out.includes(hk12(LORE)) && v.has(hk12(LORE)), "로어북 키는 남음");
});
test("신고 #167: 겹친 토글 조건문으로 감싼 키워드 로어·일부 조건만 켜진 글도 알아본다. 항상 켜진 글은 아님", () => {
  const prof = Array.from({ length: 60 }, (_, i) => `- 소소의 성격과 무공에 대한 설명 줄 ${i}번입니다`), head = "### Profile: 백리소소";
  const wrap = (b) => `@@depth 0\n{{#if {{? {{getglobalvar::toggle_MURIM_DLC}}=1}}}}\n${b}\n{{/if}}`, E = { key: "소소", content: wrap([head, ...prof].join("\n")) };
  const at = (content, e) => keyedLoreKeys([{ role: "system", content: "x" }, { role: "system", content }], [e]).length;
  assert.equal(at([head, ...prof].join("\n"), E), 1);
  assert.equal(at(prof.slice(20).join("\n"), E), 1);   // 앞 조건이 꺼져 첫머리가 다름
  assert.equal(at([head, ...prof].join("\n"), { ...E, alwaysActive: true }), 0); assert.equal(at([head, ...prof].join("\n"), { ...E, key: "" }), 0);
  assert.equal(at(Array.from({ length: 60 }, (_, i) => `- 전혀 다른 프리셋 규칙 문장 ${i}번째 줄`).join("\n"), E), 0);
});
