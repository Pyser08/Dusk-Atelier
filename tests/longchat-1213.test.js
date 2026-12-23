// 12-13 신고 #171·#173·#174·#175: 400개 넘는 채팅, 대화 일부를 system으로 보내는 프리셋, 합쳐짐 오판정, 간격 계산
import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../tools/sim/long-chat.mjs";
import { dropSystem, liftSystem, restoreRoles } from "../src/data/rolecells.js";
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
  assert.equal(restoreRoles([...c.message.slice(0, 8).map((m) => Z(m)), C(c.message[8])], c).n, 8, "전체를 system으로(신고 #323부터 되돌린다)");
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

// ── 신고 #323-1: 대화 전체를 system으로 보내는 프리셋 ──
const HELLO = { role: "system", content: "assistant: 처음 만난 날의 인사말이다" };
test("#323-1: 전체가 system이면 원래 말로 알아보고, 되돌리면 받은 그대로다", () => {
  const c = chat(), l = [{ role: "system", content: "프리셋" }, HELLO, ...c.message.slice(0, 8).map((m) => Z(m)), C(c.message[8]), { role: "system", content: "뒤 지침" }], copy = structuredClone(l);
  const r = liftSystem(l, c); assert.equal(r.back.size, 8); assert.deepEqual(r.messages.slice(2, 10), c.message.slice(0, 8).map(C)); assert.deepEqual(r.messages[1], HELLO, "채팅에 없는 첫 인사는 그대로");
  assert.deepEqual(dropSystem(r.messages, r), copy); assert.deepEqual(l, copy);
});
test("#323-1: 이름 틀이 붙거나, 가운데 말이 정규식으로 크게 바뀌거나, 앞이 잘려도 알아본다", () => {
  const c = chat(), named = c.message.slice(0, 8).map((m) => Z(m, `<유리아's Message>\n${m.data}\n</유리아's Message>`)); assert.equal(liftSystem([...named, C(c.message[8])], c).back.size, 8);
  const odd = c.message.slice(0, 8).map((m, i) => Z(m, i === 4 ? "전혀 다른 글로 바뀜" : m.data)); assert.equal(liftSystem([...odd, C(c.message[8])], c).back.size, 8);
  assert.equal(liftSystem([...c.message.slice(3, 8).map((m) => Z(m)), C(c.message[8])], c).back.size, 5);
  const all = liftSystem(c.message.map((m) => Z(m)), c); assert.equal(all.back.size, 9); assert.deepEqual(dropSystem(all.messages, all), c.message.map((m) => Z(m)));
});
test("#323-1: 보통 채팅·일부만 system·채팅에 없는 예시 대화는 건드리지 않는다", () => {
  const c = chat(); assert.equal(liftSystem(c.message.map(C), c).back, null);
  assert.equal(liftSystem([...c.message.slice(0, 4).map(C), ...c.message.slice(4, 8).map((m) => Z(m)), C(c.message[8])], c).back, null);
  assert.equal(liftSystem([{ role: "system", content: "user: 예시 질문" }, { role: "system", content: "assistant: 예시 답" }, C(c.message[8])], c).back, null);
});
test("#323-1: 실제 순서대로 여러 턴 보내도 캐시가 이어지고, 지난 답에 지침 꼬리표가 붙지 않는다", async () => {
  const { run: pipe, SCENARIOS } = await import("../tools/sim/cache-pipeline.mjs");
  for (const n of ["sysAll4", "sysAll3", "sysAllName4", "sysAllLast4", "sysAllPlug4"]) { const seen = []; const rows = await pipe({ ...SCENARIOS[n], turns: 10, onOut: (o) => seen.push(o) }); assert.equal(rows.filter((r) => r.brk).length, 0, n);
    const last = seen.at(-1), past = last.filter((m) => /응답 \d+: 그녀는/.test(m.content)); assert.equal(past.length, 9, n); assert.ok(past.every((m) => m.role === "system" && m.content.startsWith("assistant: ") && !/prompt note moved here/.test(m.content)), n); }
});
test("#323-1: 합쳐진 칸(gpt·claude·openrouter)도 말마다 알아보고, 앞뒤 지침은 따로 남는다", () => {
  const c = chat(), J = (l) => ({ role: "system", content: l.map((m) => m.content).join("\n\n") }), pre = { role: "system", content: "프리셋 지침\n\n둘째 문단" }, post = { role: "system", content: "대화 뒤 지침" }, body = c.message.slice(0, 8).map((m) => Z(m));
  const r = liftSystem([J([pre, HELLO, ...body, post]), C(c.message[8])], c); assert.equal(r.back.size, 8); assert.deepEqual(r.messages.slice(1, 9), c.message.slice(0, 8).map(C)); assert.equal(r.messages[0].content, `${pre.content}\n\n${HELLO.content}`); assert.deepEqual(r.messages[9], post);
  assert.equal(dropSystem(r.messages, r).filter((m) => m.role === "system").map((m) => m.content).join("\n\n"), J([pre, HELLO, ...body, post]).content, "이어 붙이면 받은 글 그대로");
  assert.equal(restoreRoles([J([pre, ...body.slice(0, 5)]), ...c.message.slice(5).map(C)], c).n, 5, "옛 대화만 합쳐진 프리셋");
});
test("#323-1: 무작위 모양 3000개 — 글이 사라지거나 순서가 바뀌지 않고, 되돌리면 받은 글과 같다", () => {
  let seed = 7; const R = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n, W = ["비가 온다", "응", "계속", "user: 라고 적힌 쪽지", "문을 연다", "그녀가 웃었다", "\n\n새 문단", "\n\nuser: 본문 속 줄"]; let lifted = 0, all = 0;
  for (let k = 0; k < 3000; k++) {
    const n = 3 + R(9), c = { message: Array.from({ length: n }, (_, i) => M(i % 2 ? "char" : "user", "m" + i, Array.from({ length: 1 + R(5) }, () => W[R(W.length)] + (R(3) ? ` ${R(900)}` : "")).join(". ").trim() || "빈")) };
    const cut = R(4) ? 0 : R(n - 1), change = R(3) === 0, name = R(4) === 0, cells = c.message.slice(cut, -1).map((m) => { const t = change && m.role !== "user" ? "[생각 지움] " + m.data.slice(3) : m.data; return Z(m, name ? `<봇's Message>\n${t}\n</봇's Message>` : t); });
    let l = [{ role: "system", content: "프리셋 " + R(9) }, ...(R(2) ? [HELLO] : []), ...cells, ...(R(2) ? [{ role: "system", content: "뒤 지침 " + R(9) }] : []), C(c.message.at(-1))];
    if (R(2)) l = l.reduce((o, m) => { const p = o.at(-1); if (p?.role === "system" && m.role === "system") o[o.length - 1] = { ...p, content: p.content + "\n\n" + m.content }; else o.push(m); return o; }, []);
    const text = (x) => x.filter((m) => m.role === "system").map((m) => m.content).join("\n\n"), r = liftSystem(l, c), ids = r.messages.map((m) => m.memo).filter(Boolean).map((x) => +x.slice(1));
    all += cells.length; lifted += r.back?.size ?? 0; assert.deepEqual(ids, [...ids].sort((a, b) => a - b), `순서 ${k}`); assert.equal(text(dropSystem(r.messages, r)), text(l), `글 ${k}`); assert.equal(r.messages.at(-1).memo, "m" + (n - 1));
  }
  assert.ok(lifted / all > 0.85, `알아본 비율 ${lifted / all}`);
});
