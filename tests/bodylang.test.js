import test from "node:test";
import assert from "node:assert/strict";
import { langOf, bodyLang, isForeignBody, replyLang, bridgeScores } from "../src/engine/bodylang.js";
import { buildChunks, lexScores, splitText, asksTime } from "../src/engine/rawrecall.js";
import { annotateDates } from "../src/engine/reldate.js";

const EN = ["Sera hid the silver key by the kitchen window.", "Minho lost his blue umbrella at the library.", "The cafe is closed every Tuesday."];
const JA = ["セラは台所の窓辺に銀色の鍵を隠した。", "ミンホは図書館で青い傘をなくした。", "カフェは毎週火曜日が休みだ。"];
const ACT = [["Sera", "부엌 창가에 은색 열쇠를 숨겼다"], ["Minho", "도서관에서 파란 우산을 잃어버렸다"], ["Sera", "카페는 화요일마다 쉰다고 말했다"]];
const folder = () => { const people = {}; ACT.forEach(([n, act], i) => { (people[n] ??= { name: n, records: [] }).records.push({ id: "r" + i, at: i * 2 + 1, act }); }); return { people, scenes: [] }; };
const chat = (body) => buildChunks(body.flatMap((t, i) => [{ text: "응, 계속해 줘", who: "{{user}}", mi: i * 2 }, { text: t, who: "Bot", mi: i * 2 + 1 }]));

test("언어 알아보기: 한국어 글에 영어 이름이 섞여도 한국어, 한자가 많아도 가나가 있으면 일본어", () => {
  assert.equal(langOf("Caroline이 어제 LGBTQ 모임에 갔어"), "ko"); assert.equal(langOf(EN[0]), "en"); assert.equal(langOf(JA[0]), "ja");
  assert.equal(langOf("图书馆在哪里"), "zh"); assert.equal(langOf("12:30 … !?"), "");
  assert.equal(bodyLang([...EN, "네"]), "en"); assert.equal(bodyLang(["네", "yes"]), "", "과반이 없으면 모름");
});
for (const [name, body] of [["영어", EN], ["일본어", JA]]) test(`${name} 본문을 한국어로 물어도 그 자리의 원문을 찾는다`, () => {
  const ch = chat(body), q = ["열쇠 어디에 숨겼어?", "우산 어디서 잃어버렸지?", "카페 쉬는 요일이 언제였지?"];
  q.forEach((s, i) => {
    assert.ok(![...lexScores(ch, s).keys()].some((id) => ch[id].mi === i * 2 + 1), "낱말로는 못 찾던 것");
    assert.ok(isForeignBody(ch, s));
    const top = [...bridgeScores(folder(), ch, s)].sort((a, b) => b[1] - a[1])[0][0];
    assert.equal(ch[top].mi, i * 2 + 1, s);
  });
});
test("본문과 내 말이 같은 언어면 다리를 놓지 않는다(예전과 똑같이 고름)", () => {
  assert.equal(isForeignBody(chat(ACT.map((x) => x[1])), "열쇠 어디 있어?"), false);
  assert.equal(isForeignBody(chat(["Sera는 OK라고 말했다", "Minho가 LGBTQ 모임에 갔다", "cafe에서 쉬었다"]), "어디 갔어?"), false, "영어 낱말이 섞인 한국어");
  assert.equal(isForeignBody(buildChunks(EN.map((text, mi) => ({ text, who: "Bot", mi }))), "Where is the key?"), false);
});
test("고아·무효·속성 기록과 '넣지 않음' 인물은 다리로 쓰지 않는다", () => {
  const ch = chat(EN), q = "열쇠 어디에 숨겼어?", f = (o, ctx) => ({ people: { S: { name: "Sera", ...(ctx ? { ctx } : {}), records: [{ id: "r", at: 1, act: ACT[0][1], ...o }] } }, scenes: [] });
  assert.ok(bridgeScores(f({}), ch, q).size > 0);
  for (const o of [{ orphan: true }, { valid: false }, { side: true }]) assert.equal(bridgeScores(f(o), ch, q).size, 0);
  assert.equal(bridgeScores(f({}, "never"), ch, q).size, 0); assert.equal(bridgeScores(null, ch, q).size, 0);
});
test("일본어는 문장 끝에서 나누고 글자를 잃지 않는다. 한국어·영어 조각은 그대로", () => {
  const t = Array.from({ length: 30 }, (_, i) => `${JA[i % 3]}「本当に？」と彼女は言った。`).join(""), p = splitText(t);
  assert.ok(p.length > 1); assert.equal(p.join(""), t); for (const x of p) { assert.match(x, /。$/); assert.ok(x.length <= 360); }
  const k = Array.from({ length: 30 }, (_, i) => ACT[i % 3][1] + ". 그리고 웃었다.").join(" "); assert.equal(splitText(k).join(" "), k);
  const e = Array.from({ length: 30 }, (_, i) => EN[i % 3]).join(" "); assert.equal(splitText(e).join(" "), e);
});
test("일본어로 때를 묻는 말", () => {
  for (const q of ["いつ会ったっけ？", "何日前だった？", "いつから好きだったの？", "何曜日だっけ？あれは何曜日？", "どのくらい前？"]) assert.ok(asksTime(q), q);
  for (const q of ["いつもありがとう", "いつか行こう", "いつでも呼んで", "いつきは元気？", "いつの間にか寝てた", "何か食べた？"]) assert.ok(!asksTime(q), q);
});
test("영어·일본어의 어제·지난주에도 날짜를 붙인다. 갈리는 말과 이름은 건드리지 않는다", () => {
  const is = (t, want) => { assert.equal(annotateDates(t, "2023-05-25"), want); assert.equal(annotateDates(want, "2023-05-25"), want, "두 번 돌려도 같다"); };
  is("We went to the sea yesterday.", "We went to the sea yesterday(2023-05-24).");
  is("The day before yesterday he left", "The day before yesterday(2023-05-23) he left");
  is("last Saturday we met", "last Saturday(2023-05-20) we met"); is("two weeks ago", "two weeks ago(2023-05-08~2023-05-14)");
  is("Last year, in spring", "Last year(2022), in spring"); is("last week's Friday", "last week's Friday"); is("Friday last week", "Friday last week"); is("the last weekly report", "the last weekly report");
  is("昨日、海に行った", "昨日(2023-05-24)、海に行った"); is("一昨日の夜", "一昨日(2023-05-23)の夜"); is("3日前に会った", "3日前(2023-05-22)に会った");
  is("先週の金曜日", "先週の金曜日"); is("先週会った", "先週(2023-05-15~2023-05-21)会った"); is("明日香が笑った", "明日香が笑った"); is("明日会おう", "明日(2023-05-26)会おう");
});
test("답변 언어 안내: 자동은 최근 응답의 과반 언어, 한국어·모름이면 안내 없음", () => {
  assert.equal(replyLang("en", []), "en"); assert.equal(replyLang("ja", []), "ja"); assert.equal(replyLang("ko", EN), ""); assert.equal(replyLang(undefined, EN), "", "기본값은 예전 그대로");
  assert.equal(replyLang("auto", EN), "en"); assert.equal(replyLang("auto", JA), "ja"); assert.equal(replyLang("auto", ACT.map((x) => x[1])), ""); assert.equal(replyLang("auto", EN.slice(0, 1)), "", "응답 하나로는 정하지 않는다");
});
