// 신고 #368(긴 채팅에서 느림): 쓸 것만 계산하게 바꾼 뒤에도 답이 그대로인지, 일이 채팅 길이·사람 수만큼 불어나지 않는지
import test from "node:test"; import assert from "node:assert/strict";
import { fullTextHash, messageIdentity, legacyMessageHash, messageIdOf } from "../src/engine/chattext.js"; import { estimateTokens } from "../src/engine/tokens.js";
import { indexMessages, reconcile } from "../src/engine/memoryreconcile.js"; import { trimCovered, trimSaved, cutUntil } from "../src/engine/historytrim.js"; import { restoreRoles } from "../src/data/rolecells.js"; import { createWikiFeed } from "../src/ui/screens/memory/wikifeed.js";

let sd = 368; const R = () => { sd = (sd + 0x6d2b79f5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, P = (a) => a[Math.floor(R() * a.length)];
const odd = () => Array.from({ length: 40 }, () => P(["그녀는 ", "비가,", "漢字", "カナ", "ㅋㅋ", " ", "\n\n", "\t", "\u00a0", "\u3000", "\ufeff", "\u2028", "\u200b", "“", "’", "，", "、", "rain ", "😀"])).join("");

test("#368 속도: 글자 수·지문은 예전에 저장한 값과 같다(다르면 기억이 통째로 떨어져 나간다)", () => {
  const hash = (t) => { const s = String(t ?? "").replace(/\s+/g, " ").trim(); let a = 0x811c9dc5, b = 0x9e3779b9; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x01000193) >>> 0; } return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0"); };
  const tok = (s) => { const ko = (s.match(/[\u3131-\u318e\uac00-\ud7a3\u3040-\u30ff\u4e00-\u9fff]/g) ?? []).length; return Math.ceil(ko / 1.5 + (s.length - ko) / 4); };
  for (let i = 0; i < 400; i++) { const s = odd(); assert.equal(estimateTokens(s), tok(s)); assert.equal(fullTextHash(s), hash(s)); }
  assert.equal(fullTextHash("  비가   내린다.\n"), fullTextHash("비가 내린다."));
});

test("#368 속도: 말 목록은 물어본 것만 계산하고도 모두 찾는다", () => {
  const msgs = Array.from({ length: 200 }, (_, i) => ({ role: i % 2 ? "char" : "user", ...(i % 9 ? { chatId: i === 50 ? "m40" : "m" + i } : {}), data: i === 90 || i === 99 ? "같은 말" : `${i}번째 ${odd()}` })), ix = indexMessages(msgs), all = new Map();
  msgs.forEach((m, i) => { for (const [k, h] of [["h", messageIdentity(m)], ["l", legacyMessageHash(m)]]) { const q = k + h; all.set(q, [...(all.get(q) ?? []), i]); } });
  for (const [q, at] of all) assert.deepEqual((q[0] === "h" ? ix.byHash : ix.byLegacyHash).get(q.slice(1)), at, q);
  assert.equal(ix.byHash.get("mid:없음:0123456789abcdef"), undefined); assert.equal(ix.byHash.get(null), undefined); assert.equal(ix.byLegacyHash.get("body:x"), undefined); assert.equal(ix.byMid.has("m40"), false, "같은 id가 둘이면 id로 안 찾음"); assert.equal(ix.byMid.get("m41"), 41);
});

test("#368 속도: 기억이 모두 제자리면 다른 말의 지문은 계산하지 않는다", () => {
  let read = 0; const msgs = Array.from({ length: 3000 }, (_, i) => { const text = `${i}번째 말 ` + "비가 내린다. ".repeat(20); return { role: i % 2 ? "char" : "user", chatId: "m" + i, get data() { read++; return text; } }; });
  const f = { people: { 미나: { name: "미나", records: [11, 501, 2901].map((at) => ({ id: "r" + at, at, mid: messageIdOf(msgs[at]), h: messageIdentity(msgs[at]), act: "일" })) } }, scenes: [], rels: {}, open: [], done: [messageIdentity(msgs[11])] };
  read = 0; reconcile(f, msgs, indexMessages(msgs)); assert.ok(f.people.미나.records.every((r) => !r.orphan)); assert.ok(read < 100, `글을 읽은 횟수 ${read}`);
});

test("#368 속도: 옛 대화 자르기 · 본문 칸에 섞인 옛 말도 그대로 찾아 지우고, 최근 말은 남긴다", () => {
  const line = (i) => `${i}번째 장면에서 미나는 “우산”을 들고 골목을 천천히, 아주 천천히 걸어갔다. ` + "젖은 돌길이 반짝였다. ".repeat(3), msgs = Array.from({ length: 60 }, (_, i) => ({ role: i % 2 ? "char" : "user", chatId: "m" + i, data: line(i) }));
  const body = "세계 설정\n" + msgs.slice(0, 30).map((m) => m.data.replace(/“|”/g, '"')).join("\n") + "\n끝", req = [{ role: "system", content: body }, ...msgs.slice(30).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId }))];
  const out = trimCovered(req, msgs, { keepTurns: 1, coveredAt: 60, until: 39 }); assert.equal(out.messages.filter((m) => m.memo).map((m) => m.memo)[0], "m40"); assert.ok(!out.messages[0].content.includes("5번째 장면")); assert.ok(out.messages[0].content.startsWith("세계 설정"));
  const sum = (l) => l.reduce((n, m) => n + estimateTokens(m.content), 0); assert.equal(trimSaved(req, out.messages), sum(req) - sum(out.messages)); assert.equal(trimSaved(req, req), 0);
});

test("#368 속도: 이미 뺀 옛 말의 토큰은 다시 세지 않는다", () => {
  let read = 0; const msgs = Array.from({ length: 4000 }, (_, i) => { const text = "비가 내린다. ".repeat(20); return { role: i % 2 ? "char" : "user", chatId: "m" + i, get data() { read++; return text; } }; });
  const r = cutUntil(msgs, { held: 3899, limit: 60000, coveredAt: 3990 }); assert.equal(r.until, 3899); assert.ok(read < 500, `글을 읽은 횟수 ${read}`);
});

test("#368 속도: 되돌릴 조각이 없으면 채팅 전체를 맞춰 보지 않는다", () => {
  let read = 0; const chat = { message: Array.from({ length: 2000 }, (_, i) => ({ role: i % 2 ? "char" : "user", get data() { read++; return "말 " + i; } })) }, list = [{ role: "system", content: "지침" }, { role: "system", content: "설정: user 이름" }, { role: "user", content: "안녕" }];
  assert.equal(restoreRoles(list, chat).n, 0); assert.equal(read, 0);
});

test("#368 속도: 기억 화면은 사람이 많아도 자료를 통째로 복사하는 횟수가 같다", async () => {
  const load = async (n) => {
    const chat = { id: "t", message: Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? "char" : "user", chatId: "m" + i, data: "말 " + i })) }, people = Object.fromEntries(Array.from({ length: n }, (_, i) => ["인물" + i, { name: "인물" + i, aliases: [], records: [{ id: "r" + i, act: "일", g: "A", at: 3 }] }]));
    const folder = { v: 1, chaId: "c", chatId: "t", people, scenes: [], rels: {}, open: [], done: [], extra: { plus: { inner: [{ name: "인물1", said: "괜찮아", meant: "아니야", at: 3 }], behind: [{ name: "인물1", what: "몰래 한 일", at: 3 }] } } }, idx = { settings: {}, folders: {} }; let W = null, copies = 0;
    const api = { getChatFromIndex: async () => chat, getCharacterFromIndex: async () => ({ name: "봇" }), getDatabase: async () => ({}), getArgument: async () => "" }, store = { getIndex: async () => idx, getFolder: async () => folder };
    const feed = createWikiFeed({ api, memory: { store, backend: () => ({ id: "local" }), reconcile() {}, gauge: { getDefs: async () => [] }, flow: {} } }, { changed: (w) => { W = w; }, toast() {} }), real = globalThis.structuredClone; globalThis.structuredClone = (...a) => { copies++; return real(...a); };
    try { await feed.load({ chaId: "c", chatId: "t", ci: 0, ti: 0 }); } finally { globalThis.structuredClone = real; } return { W, copies };
  };
  const a = await load(3), b = await load(60); assert.equal(b.W.people.length, 61); assert.equal(a.copies, b.copies); assert.equal(b.W.people.find((p) => p.n === "인물1").mind.in, "아니야"); assert.equal(b.W.behind[0][0], "몰래 한 일");
});
