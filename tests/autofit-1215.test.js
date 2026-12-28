// 12-15 자동 맞춤(시험): 앞 요청의 지난 내 말까지는 그대로, 달라진 글은 내 말 앞 '바뀐 글' 칸으로
import test from "node:test";
import assert from "node:assert/strict";
import { createAutoFit, autoFit, unitsOf, AF_MARK } from "../src/engine/autofit.js";

const S_ = (c) => ({ role: "system", content: c }), U = (n, c = `내 말 ${n}`) => ({ role: "user", content: c, memo: "u" + n }), A = (n) => ({ role: "assistant", content: `응답 ${n} ` + "본문 ".repeat(50), memo: "a" + n });
const PRESET = (w) => `# 규칙\n- 한국어로 쓴다.\n- ${w} words per response.\n\n# 문체\n자연스럽게 쓴다.`;
const req = (n, { words = 800, mid = null, lore = "<lore>\n항구 설정: 바다가 보인다.\n</lore>" } = {}) => {
  const chat = []; for (let i = 1; i < n; i++) chat.push(U(i), A(i));
  return [S_(PRESET(words)), ...(lore ? [S_(lore)] : []), ...chat.slice(0, 2), ...(mid ? [S_(mid)] : []), ...chat.slice(2), S_("[Dusk Memory]\n- 기억"), U(n)];
};
const lastUser = (l) => l.findLastIndex((m) => m.memo?.startsWith("u"));
const keepsPrefix = (prev, out) => { const pu = lastUser(prev); return JSON.stringify(out.slice(0, pu + 1)) === JSON.stringify(prev.slice(0, pu + 1)); };

test("덩어리: 태그·제목 아래는 한 덩어리, 나머지는 문단", () => {
  assert.deepEqual(unitsOf("<a>\n줄1\n\n줄2\n</a>\n\n그냥 문단"), ["<a>\n줄1\n\n줄2\n</a>", "그냥 문단"]);
  assert.deepEqual(unitsOf("# 제목\n가\n\n나\n\n# 둘\n다"), ["# 제목\n가\n\n나", "# 둘\n다"]);
});

test("프리셋 한 줄이 바뀌면 앞은 그대로 두고 내 말 앞에 '앞의 것을 대신함'으로, 다음 턴엔 다시 안 보낸다", () => {
  const S = createAutoFit(); let prev = autoFit(S, req(3)).messages;
  const r = autoFit(S, req(4, { words: 900 })); assert.equal(r.info.did, true); assert.equal(r.info.replaced, 1);
  assert.ok(keepsPrefix(prev, r.messages), "앞 요청의 지난 내 말까지 글자 그대로");
  const upd = r.messages.find((m) => m.content.startsWith(AF_MARK)); assert.match(upd.content, /Updated \(replaces earlier: “# 규칙/); assert.match(upd.content, /900 words/);
  assert.equal(r.messages.indexOf(upd), r.messages.length - 2, "이번 내 말 바로 앞");
  prev = r.messages; const r2 = autoFit(S, req(5, { words: 900 }));
  assert.ok(keepsPrefix(prev, r2.messages)); assert.equal(r2.messages.filter((m) => m.content.startsWith(AF_MARK)).length, 1, "이미 보낸 바뀐 글은 다시 안 보냄(지난 턴 칸은 대화 기록에 그대로)");
});

test("새로 켜진 로어북은 '새로 생김', 꺼진 로어북은 '이제 적용 안 됨', 자리만 옮긴 글은 아무것도 안 보냄", () => {
  const S = createAutoFit(); autoFit(S, req(3));
  const on = autoFit(S, req(4, { mid: "<lore>\n등대 설정: 밤에 빛난다.\n</lore>" })); assert.equal(on.info.added, 1); assert.match(on.messages.at(-2).content, /### Added\n<lore>\n등대/);
  const S2 = createAutoFit(); autoFit(S2, req(3)); const off = autoFit(S2, req(4, { lore: null })); assert.equal(off.info.removed, 1); assert.match(off.messages.at(-2).content, /No longer applies\n- “<lore>/);
  const S3 = createAutoFit(); const p = autoFit(S3, req(4)).messages; const moved = req(5); const lo = moved.splice(1, 1)[0]; moved.splice(5, 0, lo);
  const mv = autoFit(S3, moved); assert.equal(mv.info.did, true); assert.equal(mv.info.why, "frozen"); assert.ok(keepsPrefix(p, mv.messages)); assert.ok(!mv.messages.some((m) => m.content.startsWith(AF_MARK)));
});

test("새로 시작: 첫 턴·캐시 식음·지난 말 고침·옛 대화 자름·한 번에 거의 다 바뀜·쌓인 글 한도", () => {
  const S = createAutoFit(); assert.equal(autoFit(S, req(3)).info.why, "first");
  assert.equal(autoFit(S, req(4, { words: 900 }), { cold: true }).info.why, "cold");
  const e = req(5); e[2] = { ...e[2], content: "고친 말" }; { const r = autoFit(S, e); assert.equal(r.info.why, "partial", "12-25: 맨 처음 말을 고쳐도 그 앞의 지침은 지킨다(예전엔 통째로 새로 시작)"); assert.ok(r.messages.some((m) => m.content === "고친 말")); assert.ok(!r.messages.some((m) => m.memo === "u1" && m.content === "내 말 1"), "옛 말은 남지 않는다"); }
  { const T = createAutoFit(); autoFit(T, req(5)); const prev = autoFit(T, req(6, { words: 900 })).messages; const c = req(7, { words: 900 }); c.splice(4, 2); const pc = autoFit(T, c); assert.equal(pc.info.why, "partial", "중간 말을 지우면 그 앞까지 고정");
    assert.equal(JSON.stringify(pc.messages.slice(0, 4)), JSON.stringify(prev.slice(0, 4)), "지운 말 앞까지는 지난번 그대로"); assert.ok(pc.messages.some((m) => m.content.startsWith(AF_MARK)), "보낸 바뀐 글 칸은 함께"); }
  { const B = createAutoFit(), big = "<lore>\n" + "큰 설정 ".repeat(800) + "\n</lore>"; autoFit(B, req(3, { lore: big })); assert.equal(autoFit(B, req(4, { lore: null })).info.why, "burst", "앞에 남는 옛 글이 고정 영역의 절반을 넘음"); }
  { const B = createAutoFit(); autoFit(B, req(3)); const all = req(4); all[0] = S_("완전히 다른 프리셋 ".repeat(400)); assert.equal(autoFit(B, all).info.why, "update", "새로 생긴 글은 크게 늘어도 알린다(새로 시작해도 싸지 않음)"); }
  const S2 = createAutoFit(); autoFit(S2, req(3)); assert.equal(autoFit(S2, req(4, { words: 900 }), { maxChars: 10 }).info.why, "full");
  assert.equal(autoFit(createAutoFit(), [{ role: "user", content: [{ type: "image" }] }]).info.why, "media");
});

import { autoFitToJSON, autoFitFromJSON } from "../src/engine/autofit.js";
test("새로고침: 저장했다 읽어 오면 같은 고정 앞부분으로 이어진다", () => {
  const S = createAutoFit(); autoFit(S, req(3)); assert.equal(autoFitToJSON(createAutoFit()), null, "보낸 적이 없으면 저장 안 함");
  const prev = autoFit(S, req(4, { words: 900 })).messages; const j = JSON.parse(JSON.stringify(autoFitToJSON(S))); assert.ok(j);
  const R = autoFitFromJSON(j), r = autoFit(R, req(5, { words: 900 }));
  assert.equal(JSON.stringify(r.messages.slice(0, lastUser(prev) + 1)), JSON.stringify(prev.slice(0, lastUser(prev) + 1)));
  assert.equal(autoFitFromJSON({ v: 2 }), null);
});

test("Dusk 줄거리 블록이 바뀌면 새 것을 보낸다(고정된 옛 것만 남기지 않음), 사라진 Dusk 칸은 '적용 안 됨'으로 안 알린다", () => {
  const story = (n) => `[Dusk Story So Far]\nEarlier events:\n- 장면 ${n} 요약`, R = (n, k) => { const l = req(n); l.splice(1, 0, S_(story(k))); return l; };
  const S = createAutoFit(); autoFit(S, R(3, 1)); const r = autoFit(S, R(4, 2));
  assert.match(r.messages.at(-2).content, /Updated \(replaces earlier: “\[Dusk Story So Far\]/); assert.ok(!/### No longer applies/.test(r.messages.at(-2).content));
});

// 12-15 되돌아감(A→B→A): Jevcache 0.5.8을 보다가 찾음 — 예전엔 마지막 알림(꺼짐·900)이 남아 모델이 계속 그걸 따랐다
test("로어북 켬→끔→켬은 '다시 적용', 프리셋 800→900→800은 '800이 다시 대신함'을 알리고, 다음 턴엔 다시 안 알린다", () => {
  const last = (l) => l.filter((m) => m.content.startsWith(AF_MARK)).at(-1)?.content ?? "";
  { const S = createAutoFit(); autoFit(S, req(3)); autoFit(S, req(4, { lore: null })); const r = autoFit(S, req(5));
    assert.match(last(r.messages), /### Applies again[^\n]*full text is still above\)\n- “<lore> 항구 설정: 바다가 보인다\.”/); assert.ok(!/\n<lore>\n/.test(last(r.messages)), "본문은 다시 안 붙임(12-18)"); const r2 = autoFit(S, req(6)); assert.equal(r2.messages.filter((m) => m.content.startsWith(AF_MARK)).length, 2, "다음 턴엔 새 알림 없음"); }
  { const S = createAutoFit(); autoFit(S, req(3)); autoFit(S, req(4, { words: 900 })); const r = autoFit(S, req(5));
    assert.match(last(r.messages), /### Updated[^\n]*\n# 규칙\n- 한국어로 쓴다\.\n- 800 words/); const r2 = autoFit(S, req(6, { words: 900 })); assert.match(last(r2.messages), /900 words/, "다시 900으로 가면 또 알림"); }
  { const S = createAutoFit(); autoFit(S, req(3)); autoFit(S, req(4, { lore: null })); const R = autoFitFromJSON(JSON.parse(JSON.stringify(autoFitToJSON(S)))); const r = autoFit(R, req(5));
    assert.match(last(r.messages), /### Applies again/, "새로고침해도 기억"); }
});

// 12-18 다시 켜짐: 앞에 본문이 그대로 있으면 첫머리만(Jevcache 로어북 보관소 참고), 같은 첫머리 덩어리가 또 있으면 헷갈리니 본문째
test("다시 켜진 로어북은 첫머리만, '이제 적용 안 됨'도 태그 아닌 내용 줄로 알리고, 첫머리가 겹치면 본문째 보낸다", () => {
  const last = (l) => l.filter((m) => m.content.startsWith(AF_MARK)).at(-1)?.content ?? "";
  { const S = createAutoFit(); autoFit(S, req(3)); const off = autoFit(S, req(4, { lore: null }));
    assert.match(last(off.messages), /### No longer applies\n- “<lore> 항구 설정: 바다가 보인다\.”/);
    const r = autoFit(S, req(5)); assert.ok(r.info.chars < 400, "다시 켜도 쌓이는 글이 짧다: " + r.info.chars); }
  { const twin = "<lore>\n항구 설정: 바다가 보인다.\n밤에는 등대가 켜진다.\n</lore>";
    const R = (n, on) => { const l = req(n); l.splice(2, 0, S_(twin)); if (!on) l.splice(2, 1); return l; };
    const S = createAutoFit(); autoFit(S, R(3, true)); autoFit(S, R(4, false)); const r = autoFit(S, R(5, true));
    assert.match(last(r.messages), /### Applies again \(cancels the earlier “No longer applies”\)\n<lore>\n항구 설정: 바다가 보인다\.\n밤에는 등대가 켜진다\.\n<\/lore>/); }
});

test("신고 #369: 턴을 지우고 새 말을 보내면 남겨 둔 옛 Dusk 값보다 지금 값이 뒤에 온다", () => {
  const state = createAutoFit();
  const setup = S_("공통 규칙 ".repeat(100));
  const place = (name) => ({ role: "user", content: `[Dusk Memory]\n장소: ${name}` });
  const send = (cells) => autoFit(state, cells, { raw: cells });
  send([setup, place("집"), U(1)]);
  send([setup, U(1), place("강가"), A(1), U(2)]);
  const sent = send([setup, place("집"), U(1), A(1), U(3)]).messages;
  const places = sent.flatMap(({ content }) => [...content.matchAll(/장소: (집|강가)/g)].map((m) => m[1]));
  assert.equal(places.at(-1), "집");
  assert.ok(!sent.some(({ memo }) => memo === "u2"));
});
