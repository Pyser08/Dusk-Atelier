// 12-13 신고 #171·#173·#174·#175: 400개 넘는 채팅, 대화 일부를 system으로 보내는 프리셋, 합쳐짐 오판정, 간격 계산
import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../tools/sim/long-chat.mjs";
import { restoreRoles } from "../src/data/rolecells.js";
import { packSent, cutsFromJSON, fillSent, cutsOf, putBack } from "../src/data/sentcuts.js";
import { packedChat } from "../src/engine/packedchat.js";
import { createCacheView } from "../src/data/cacheview.js";

test("#171·#175: 대화가 400개를 넘어도 매 턴 이어진다(새로고침해도)", async () => {
  const a = await run({ mode: "trim", start: 392, turns: 14 }); assert.equal(a.hit, a.total);
  const b = await run({ mode: "trim", start: 410, turns: 8, reload: 4 }); assert.equal(b.hit, b.total);
});
test("#174: 대화 일부를 system으로 보내는 프리셋도 이어진다(새로고침해도)", async () => {
  for (const mode of ["system", "system-old"]) for (const reload of [0, 5]) { const r = await run({ mode, start: 40, turns: 10, reload }); assert.equal(r.hit, r.total, `${mode} ${reload}`); }
});

const M = (role, id, data, x = {}) => ({ role, chatId: id, data, ...x });
const C = (m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId });
const Z = (m, t = m.data) => ({ role: "system", content: `${m.role === "user" ? "user" : "assistant"}: ${t}` });
const chat = () => ({ message: Array.from({ length: 9 }, (_, i) => M(i % 2 ? "char" : "user", "m" + i, `${i}번째로 나온 서로 다른 이야기 글 ${"가나다라마바사아자차"[i]}`)) });

test("#174: 원래 역할·글·표식으로, 원본 배열은 그대로", () => {
  const c = chat(), l = [{ role: "system", content: "프리셋" }, ...c.message.slice(0, 4).map(C), ...c.message.slice(4, 8).map((m) => Z(m)), { role: "user", content: "</I>" }, C(c.message[8])], copy = structuredClone(l);
  const r = restoreRoles(l, c); assert.equal(r.n, 4); assert.deepEqual(r.messages.slice(5, 9), c.message.slice(4, 8).map(C)); assert.deepEqual(l, copy);
});
test("#174: 칸 수·역할이 안 맞거나 다른 글이면 건드리지 않는다", () => {
  const c = chat(), wrap = (mid) => [...c.message.slice(0, 4).map(C), ...mid, C(c.message[8])];
  assert.equal(restoreRoles(wrap(c.message.slice(5, 8).map((m) => Z(m))), c).n, 0, "하나 빠짐");
  assert.equal(restoreRoles(wrap(c.message.slice(4, 8).map((m) => Z(m, "전혀 관계없는 예시 대화 줄"))), c).n, 0, "다른 글");
  assert.equal(restoreRoles([...c.message.slice(0, 8).map((m) => Z(m)), C(c.message[8])], c).n, 0, "전체를 system으로");
  assert.equal(restoreRoles(c.message.map(C), c).n, 0, "보통 채팅");
});
test("#174: 비활성화한 말은 세지 않는다", () => {
  const c = chat(); c.message.splice(5, 0, M("user", "off", "끈 말", { disabled: true }));
  const on = c.message.filter((m) => !m.disabled); assert.equal(restoreRoles([...on.slice(0, 4).map(C), ...on.slice(4, 8).map((m) => Z(m)), C(on[8])], c).n, 4);
});

test("보낸 글 저장: 조각만 저장했다가 그대로 되살리고, 리스 글이 달라졌으면 안 쓴다", () => {
  for (const [s, h] of [["가나<tip>x</tip>다라", "가나다라"], ["머리 본문 꼬리", "본문"], ["aab", "ab"], ["본문 끝", "본문"]]) assert.equal(putBack(h, cutsOf(s, h)), s);
  assert.equal(cutsOf("abc", "abd"), null);
  const body = "긴 글 ".repeat(500), sent = new Map([["a", body + "<t>1</t>"], ...Array.from({ length: 8 }, (_, i) => ["r" + i, "x"])]);
  const p = packSent(sent, new Set(["a"]), new Map([["a", body]])); assert.ok(JSON.stringify(p).length < 400); assert.equal(p.full.length, 8);
  const back = new Map(); fillSent([{ memo: "a", content: body }], cutsFromJSON(JSON.parse(JSON.stringify(p.cuts))), back); assert.equal(back.get("a"), body + "<t>1</t>");
  const no = new Map(); fillSent([{ memo: "a", content: body + "고침" }], cutsFromJSON(p.cuts), no); assert.equal(no.size, 0);
});

test("#171: 응답마다 되풀이되는 줄이 있어도 칸이 따로면 합쳐진 게 아니다", () => {
  const line = "[서울 한복판의 오래된 카페 2층 창가 자리]", c = { message: Array.from({ length: 10 }, (_, i) => M(i % 2 ? "char" : "user", "m" + i, `${line}\n${i}번째 이야기`)) };
  assert.equal(packedChat(c.message.map(C), c), 0);
  assert.ok(packedChat([{ role: "assistant", content: c.message.map((m) => m.data).join("\n") }, C(c.message[9])], c) >= 3);
});

test("#173: 토큰을 못 읽은 턴 뒤 새로고침해도 간격은 마지막 요청 기준", async () => {
  const kv = new Map(), api = { addRisuScriptHandler() {}, removeRisuScriptHandler() {}, pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } };
  const got = [], v = createCacheView(api, { tail: { read: async () => ({ input: 50000, cached: 0 }), ready: async () => {}, setFit() {}, setOnSent() {} }, retry: [0], quietMs: 0, onRecord: (r) => got.push(r) });
  await v.start?.(); v.sent({ key: "k", sentAt: 1e9, n: 1 }); await v.onOutput?.("첫 응답 글이 여기에 있다"); await new Promise((r) => setTimeout(r, 50));
  v.sent({ key: "k", sentAt: 1e9 + 332 * 60e3, prevAt: 1e9 + 183 * 60e3, n: 1 }); await v.onOutput?.("두 번째 응답 글이 여기에 있다"); await new Promise((r) => setTimeout(r, 50)); v.stop?.();
  assert.equal(got.at(-1)?.gap, 149 * 60e3);
});
