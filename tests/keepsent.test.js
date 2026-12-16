import test from "node:test";
import assert from "node:assert/strict";
import { keepSent, recordSent, dropOnly } from "../src/engine/keepsent.js";
const U = (id, c) => ({ role: "user", content: c, memo: id }), A = (id, c) => ({ role: "assistant", content: c, memo: id }), S = (c) => ({ role: "system", content: c });
const BODY = "교실에 햇살이 들어왔다. ".repeat(20);

test("지워지기만 한 모양 판정(여러 군데 지워져도), 바뀐 글·많이 지운 글은 아님", () => {
  const s = `${BODY}--- <tip>팁 내용</tip>\n<AOS>1. 고른다</AOS>\n[☀️][18°C]`;
  assert.ok(dropOnly(s, `${BODY}--- \n[☀️][18°C]`));
  assert.ok(dropOnly(s, `${BODY}--- <tip>팁 내용</tip>\n\n[☀️][18°C]`));
  assert.ok(!dropOnly(s, `${BODY}--- 새로 고친 문장\n[☀️][18°C]`), "글이 더해짐");
  assert.ok(!dropOnly(s, "교실"), "30% 넘게 지움");
  assert.ok(!dropOnly(s, s), "같으면 대상 아님");
});

test("봇이 지난 응답에서 블록을 지우면 지난번 보낸 글 그대로(태그 종류 무관)", () => {
  const sent = new Map(); const a2 = `${BODY}<status>HP 10</status><memo>메모</memo>`;
  recordSent([S("메인"), U("u1", "말1"), A("a1", "응답1"), U("u2", "말2"), A("a2", a2), U("u3", "말3")], sent);
  const host = [S("메인"), U("u1", "말1"), A("a1", "응답1"), U("u2", "말2"), A("a2", BODY), U("u3", "말3"), A("a3", "새 응답 <status>HP 9</status>"), U("u4", "말4")];
  const r = keepSent(host, sent); assert.equal(r.messages[4].content, a2); assert.equal(r.kept, 1); assert.equal(host[4].content, BODY, "원본은 그대로");
});

test("다시 생성·직접 고친 글(지워지기만 한 게 아님)은 새 글", () => {
  const sent = new Map(); recordSent([U("u1", "말1"), A("a1", `${BODY}끝.`), U("u2", "말2")], sent);
  const r = keepSent([U("u1", "말1"), A("a1", `${BODY}다른 결말.`), U("u2", "말2"), A("a2", "x"), U("u3", "y")], sent);
  assert.equal(r.messages[1].content, `${BODY}다른 결말.`); assert.equal(r.kept, 0);
});

test("최근 몇 개 메시지에만, 기록이 없으면 그대로", () => {
  const sent = new Map(); recordSent([A("old", `${BODY}<tip>t</tip>`)], sent);
  const many = [A("old", BODY), ...Array.from({ length: 10 }, (_, i) => [U(`u${i}`, "말"), A(`a${i}`, "응답")]).flat()];
  assert.equal(keepSent(many, sent, { recent: 6 }).kept, 0);
  assert.equal(keepSent([U("x", "말")], new Map()).kept, 0);
});

test("기록은 채팅 메시지만, 오래된 것은 버린다", () => {
  const sent = new Map(); recordSent([S("메인"), { role: "user", content: "프리셋 조각" }, ...Array.from({ length: 30 }, (_, i) => U(`u${i}`, `말${i}`))], sent, { keep: 12, prune: false });
  assert.equal(sent.size, 12); assert.ok(sent.has("u29") && !sent.has("u0"));
});

test("한 번 되살린 응답은 여러 턴 뒤 범위 밖으로 밀려도 계속 보낸 글 그대로", () => {
  const sent = new Map(), withTip = `${BODY}<AOS>1. 고른다</AOS>`;
  let hist = [U("u1", "말1"), A("a1", withTip), U("u2", "말2")]; recordSent(hist, sent);
  for (let t = 2; t <= 8; t++) {
    hist = [...hist.slice(0, -1).map((m) => (m.memo === "a1" ? A("a1", BODY) : m)), hist.at(-1), A(`a${t}`, `응답${t}`), U(`u${t + 1}`, `말${t + 1}`)];
    const r = keepSent(hist, sent); assert.equal(r.messages[1].content, withTip, `${t}턴`); recordSent(r.messages, sent);
  }
});
test("지금 대화에 없는 메시지의 기록은 지운다", () => {
  const sent = new Map(); recordSent([U("u1", "a"), A("a1", "b")], sent); recordSent([U("u9", "c")], sent, { prune: true });
  assert.ok(!sent.has("u1") && sent.has("u9"));
});

test("새로고침 대비: 되살린 메시지와 최근 몇 개만 저장, 되살리면 Map", async () => {
  const { sentToJSON, sentFromJSON } = await import("../src/engine/keepsent.js");
  const m = new Map([["a", "1"], ["b", "2"], ["c", "3"], ["d", "4"]]);
  const j = sentToJSON(m, new Set(["a"]), 2); assert.deepEqual(j, [["a", "1"], ["c", "3"], ["d", "4"]]);
  assert.deepEqual([...sentFromJSON(j)], j); assert.equal(sentFromJSON("x").size, 0);
});

test("12-16 비망록 v3: 짧은 입력 끝의 닫는 태그만 빠지면 보낸 글 유지", async () => {
  const { dropOnly } = await import("../src/engine/keepsent.js");
  assert.equal(dropOnly("안녕\n</scrivenings>", "안녕"), true);
  assert.equal(dropOnly("짧은 말이야\n</scrivenings>\n", "짧은 말이야"), true);
  assert.equal(dropOnly("안녕\n</scrivenings>", "안녕?"), false, "글이 바뀌면 새 글");
  assert.equal(dropOnly("<a>안녕</a>", ""), false);
});
