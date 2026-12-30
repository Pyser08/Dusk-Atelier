// 신고 #378·#379: 분기한 채팅에 원본의 '분기점 뒤' 기억이 들어가던 것 · 분기에서 지우면 원본이 지워지던 것
import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyWikiScope, createWikiDocument, normalizeWikiScope, updateWikiDocument } from "../src/engine/pot/wiki-schema.js";
import { recordsAfter, rewindWiki } from "../src/engine/pot/wiki-rewind.js";

const T0 = Date.UTC(2026, 11, 1), iso = (i) => new Date(T0 + i * 60000).toISOString();
const chat = (n, tag = "m") => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `글 ${i}`, chatId: `${tag}${i}`, time: T0 + i * 60000 }));
const ref = (i) => `req:auto_${String(i).padStart(24, "0")}_${(T0 + i * 60000 + 500).toString(36)}`;
const sec = (i, slotId, body, heading = slotId) => ({ id: `s-${slotId}`, heading, body, provenance: { kind: "writer", entryRef: `entry:${i}`, slotId, featureId: "core", mode: "core", targetRefs: slotId === "core.relationship" ? ["actor:user"] : [], contextKey: null, assertion: "fact", evidenceRefs: ["source:rp"], links: [], reason: "r", requestRef: ref(i) } });
const policy = { minimum: -100, maximum: 1000, stage_ceilings: [0, 50, 1000], stage_labels: ["Hostility", "Interest", "Affection"] };
const policyOf = (slot) => (slot === "affinity.score" ? policy : null);
const metric = (list) => { const value = list.reduce((s, [, d]) => s + d, 0), [i, d] = list.at(-1); return { id: "metric-a", slotId: "affinity.score", targetRefs: ["actor:user"], contextKey: null, value, minimum: -100, maximum: 1000, stageIndex: value > 50 ? 2 : 1, stageLabel: value > 50 ? "애정" : "관심", status: "active", lastDelta: d, baseDelta: d, updatedAt: iso(i), evidenceRefs: ["source:rp"], reason: "r", requestRef: ref(i), contributions: list.slice(-64).map(([k, x]) => ({ ref: `source_${k}`, baseDelta: x, scaledDelta: x, appliedDelta: x, at: iso(k), requestRef: ref(k) })) }; };

// 답변(홀수 번호)마다 기록 하나씩: 관계 본문·호감도가 자라고, 41번에서 새 인물 '하린'이 나온다
function story(upto, { tag = "m" } = {}) {
  let s = createEmptyWikiScope({ characterId: "c", chatKey: "P", characterName: "봇", chatName: "원본" }, iso(0)); const gains = [];
  for (let i = 1; i < upto; i += 2) {
    const o = { now: iso(i), requestRef: ref(i), batchRef: `batch:${ref(i)}` }, before = s.history.length; gains.push([i, 1]);
    const body = { sections: [sec(i, "core.relationship", `관계 ${i}`), sec(1, "core.identity", "학생")], metrics: [metric(gains)] };
    s = s.documents["doc-a"] ? updateWikiDocument(s, "doc-a", { type: "Character", title: "수아", aliases: [], tags: [], links: [], ...body }, o)
      : createWikiDocument(s, { id: "doc-a", type: "Character", title: "수아", ...body }, o);
    if (i === 41) s = createWikiDocument(s, { id: "doc-b", type: "Character", title: "하린", sections: [sec(41, "core.identity", "전학생")] }, o);
    const ids = s.history.slice(-(i === 41 ? 2 : 1)).map((h) => h.id);
    s.automation.records[`a${i}`] = { identity: `source_${i}`, messageId: `${tag}${i}`, contentHash: `h${i}`, requestRef: ref(i), batchRef: `batch:${ref(i)}`, historyIds: ids, status: "completed", at: iso(i), characterIndex: 0, chatIndex: 0, messageIndex: i, messageKey: `m_${i}`, documentCount: ids.length };
    s.automation.activeByMessage[`m_${i}`] = `a${i}`; s.automation.lastStatus = { phase: "completed", identity: `a${i}`, at: iso(i) };
  }
  return normalizeWikiScope(s);
}
const relOf = (s) => s.documents["doc-a"]?.sections.find((x) => x.provenance.slotId === "core.relationship")?.body;

test("분기 위키는 분기점 직전 모습으로 돌아가고 원본은 그대로다", () => {
  const src = story(60), keep = JSON.stringify(src), { scope, changed, report } = rewindWiki(src, chat(30), { policyOf });
  assert.equal(changed, true); assert.equal(JSON.stringify(src), keep, "원본을 고치지 않는다");
  assert.equal(relOf(scope), "관계 29"); assert.equal(scope.documents["doc-b"], undefined, "나중에 나온 인물은 없다");
  const m = scope.documents["doc-a"].metrics[0]; assert.equal(m.value, 15); assert.equal(m.contributions.length, 15);
  assert.ok(Object.values(scope.automation.records).every((r) => r.messageIndex < 30)); assert.equal(scope.automation.lastStatus, null);
  assert.ok(scope.history.every((h) => Date.parse(h.at) < T0 + 30 * 60000)); assert.equal(report.records, 15);
  assert.doesNotThrow(() => normalizeWikiScope(scope));
});
test("이력에서 밀려난 긴 분기도 뒤의 일이 남지 않는다", () => {
  const src = story(260); assert.ok(src.history[0].at > iso(30), "분기점 이력은 이미 없다");
  const { scope } = rewindWiki(src, chat(30), { policyOf }), a = scope.documents["doc-a"];
  assert.equal(scope.documents["doc-b"], undefined); assert.equal(a.sections.find((x) => x.provenance.slotId === "core.identity").body, "학생", "분기 전에 쓴 절은 남는다");
  assert.ok(!/관계 (3[1-9]|[4-9]\d|\d{3})/.test(JSON.stringify(a.sections)), JSON.stringify(a.sections));
  assert.ok(a.metrics.every((m) => m.contributions.every((c) => Date.parse(c.at) < T0 + 30 * 60000)));
});
test("수치만 되돌릴 때 값과 단계 이름을 함께 맞춘다(정책을 모르면 뺀다)", () => {
  const src = story(110); src.history = [];
  const a = rewindWiki(src, chat(30), { policyOf }).scope.documents["doc-a"].metrics[0];
  assert.equal(a.value, 15); assert.equal(a.stageLabel, "관심"); assert.equal(a.requestRef, ref(29));
  assert.equal(rewindWiki(src, chat(30)).scope.documents["doc-a"].metrics.length, 0);
});
test("되돌릴 것이 없으면 그대로: 끝까지 같은 복사 · 앞이 잘린 목록 · 기록 없음", () => {
  const src = story(60);
  assert.equal(rewindWiki(src, chat(60)).changed, false); assert.equal(rewindWiki(src, chat(60).slice(30)).changed, false);
  assert.equal(rewindWiki(createEmptyWikiScope({ characterId: "c", chatKey: "P" }), chat(10)).changed, false); assert.equal(rewindWiki(src, []).changed, false);
});
test("메시지 id가 새로 매겨진 복사는 번호로 견준다", () => {
  const { scope } = rewindWiki(story(60), chat(30, "new"), { policyOf }); assert.equal(relOf(scope), "관계 29");
});
test("갈라지기 전에 한 위키에 함께 쌓인 분기: 같은 번호의 다른 답변부터 원본의 것으로 본다", () => {
  const src = story(60), r = src.automation.records;
  r.b31 = { ...r.a31, identity: "source_b31", messageId: "b31", requestRef: "req:auto_b_x", historyIds: ["h-x"] };
  const got = recordsAfter(src, [...chat(30), { chatId: "b30" }, { chatId: "b31" }]);
  assert.deepEqual(got.gone.map(([k]) => k)[0], "a31"); assert.ok(got.alive.some(([k]) => k === "b31")); assert.ok(!got.gone.some(([k]) => k === "a29"));
});
test("직접 쓴 절은 남긴다", () => {
  const src = story(60); src.history = []; src.documents["doc-a"].sections.push({ id: "hand", heading: "내 메모", body: "직접 씀", provenance: { kind: "manual" } });
  assert.ok(rewindWiki(src, chat(30), { policyOf }).scope.documents["doc-a"].sections.some((x) => x.id === "hand"));
});

// ── 저장소·화면까지 이은 확인 ──────────────────────────────────────────────
import { createMemoryStoreV3 } from "../src/data/memorystore3.js";
import { createSwitches } from "../src/data/memoryswitches.js";
import { createForkSplit, maybeCopy } from "../src/data/forksplit.js";
import { forgetting } from "../src/ui/screens/memory/memstore.js";
import { loadReconciled } from "../src/data/memoryload.js";
import { messageIdentity } from "../src/engine/chattext.js";
import { WikiRepository } from "../src/data/pot/wiki-store.js";
import { createPotStorage } from "../src/data/potstorage.js";
import { reconcile } from "../src/engine/memoryreconcile.js";

const F = "risupotWikiScopeId";
async function world({ upto = 30, streaming = false, inherit = true } = {}) {
  const kv = new Map(), store = createMemoryStoreV3({}, { storage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); }, keys: async () => [...kv.keys()] }, policyOf });
  const long = chat(60), char = { chaId: "c", name: "봇", chatPage: 0, chats: [{ id: "B", [F]: "P", name: "분기", message: long.slice(0, upto), ...(streaming ? { isStreaming: true } : {}) }, { id: "P", [F]: "P", name: "원본", message: long }] };
  await store.updateFolder("c", "P", (f) => {
    f.people = { a: { name: "수아", aliases: [], digest: "주인공과 연인이 되어 함께 산다", records: long.map((m, i) => ({ m, i })).filter((x) => x.i % 2).map(({ m, i }) => ({ id: `r${i}`, g: "C", act: `사건 ${i}`, at: i, mid: m.chatId, h: messageIdentity(m), digested: i < 50 })) } };
    f.scenes = []; f.wiki = JSON.parse(JSON.stringify(story(60)));
  });
  if (!inherit) await store.updateIndex((i) => { i.settings.inject = { ...(i.settings.inject ?? {}), forkInherit: false }; });
  const writes = [], api = { getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => structuredClone(char), getChatFromIndex: async (_, i) => structuredClone(char.chats[i]), setChatToIndex: async (_, i, c) => { writes.push(i); char.chats[i] = structuredClone(c); } };
  const fork = createForkSplit(api, { store }), sw = createSwitches({ api, store, flow: null, fork });
  const live = async (k) => (await store.getFolder("c", k))?.people?.a?.records?.length ?? 0;
  return { store, api, char, fork, sw, writes, live, long };
}

test("분기 채팅을 열면 제 번호를 받고, 거기서 기억을 지워도 원본은 그대로다", async () => {
  const w = await world(), cur = await w.sw.currentChat();
  assert.equal(cur.chatId, "B"); assert.equal(w.char.chats[0][F], "B"); assert.equal(w.char.chats[1][F], "P"); assert.deepEqual(w.writes, [0]);
  const f = await loadReconciled(w.store, "c", "B", w.char.chats[0].message);
  assert.equal(f.people.a.records.filter((r) => !r.orphan).length, 15); assert.equal(relOf(f.wiki), "관계 29"); assert.equal(f.wiki.scope.chatKey, "B");
  await forgetting(w.store, () => null, () => w.fork).deleteFolder(cur.chaId, cur.chatId);
  assert.equal(await w.live("P"), 30, "원본 기록이 남아 있다"); assert.equal(relOf((await w.store.getFolder("c", "P")).wiki), "관계 59");
  const again = await loadReconciled(w.store, "c", "B", w.char.chats[0].message);
  assert.equal(again?.people?.a?.records?.length ?? 0, 0, "지운 뒤 다시 이어받지 않는다");
  assert.equal(await w.store.adoptFolder("c", "P", "B", { messages: w.char.chats[0].message }), false);
});
test("원본 채팅을 열 때는 채팅을 고쳐 쓰지 않는다", async () => {
  const w = await world(); w.api.getCurrentChatIndex = async () => 1;
  assert.equal((await w.sw.currentChat()).chatId, "P"); assert.deepEqual(w.writes, []);
  assert.equal(maybeCopy(w.char, w.char.chats[1], 1), false); assert.equal(maybeCopy(w.char, w.char.chats[0], 0), true);
});
test("답변을 쓰는 중이면 나누기를 미루고, 그동안 지우기는 막는다", async () => {
  const w = await world({ streaming: true }), cur = await w.sw.currentChat();
  assert.equal(cur.chatId, "P"); assert.deepEqual(w.writes, []);
  const S = forgetting(w.store, () => null, () => w.fork);
  await assert.rejects(() => S.deleteFolder(cur.chaId, cur.chatId), /나누지 못해/); assert.equal(await w.live("P"), 30);
  delete w.char.chats[0].isStreaming; assert.equal((await w.sw.currentChat({ fresh: true })).chatId, "B");
  await S.deleteFolder("c", "B"); assert.equal(await w.live("P"), 30);
});
test("이어받기를 끄면 빈 기억으로 갈라진다", async () => {
  const w = await world({ inherit: false }); assert.equal((await w.sw.currentChat()).chatId, "B"); assert.equal(await w.live("B"), 0); assert.equal(await w.live("P"), 30);
});
test("분기점 뒤가 녹은 인물 요약은 넣지 않고 다시 요약한다(직접 쓴 요약은 그대로)", async () => {
  const w = await world(); await w.sw.currentChat(); const f = await loadReconciled(w.store, "c", "B", w.char.chats[0].message);
  assert.equal(f.people.a.digestStale, true); assert.ok(f.people.a.records.every((r) => !r.digested));
  const p = await w.store.getFolder("c", "P"), whole = structuredClone(p); reconcile(whole, w.long); assert.equal(whole.people.a.digestStale, undefined, "원본의 요약은 그대로");
  p.people.a.digestUser = true; reconcile(p, w.long.slice(0, 30)); assert.equal(p.people.a.digestStale, undefined);
});
test("위키 저장소의 갈라내기도 분기점까지만 담는다", async () => {
  const w = await world(), repo = new WikiRepository(createPotStorage(w.api, w.store));
  const m = (k) => ({ characterId: "c", chatKey: k, characterName: "봇", chatName: k }), st = await repo.forkScope(m("P"), m("B"), { messages: w.char.chats[0].message, policyOf });
  assert.equal(relOf(st.snapshot()), "관계 29"); assert.equal(relOf((await repo.openScope(m("P"))).snapshot()), "관계 59");
});
