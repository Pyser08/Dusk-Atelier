// 12-16 분기 채팅 기억 소실 신고: Cellar 합치기가 이어받은 옛 기록을 '지운 것'으로 봄 · 앞이 잘린 메시지로 대조
import test from "node:test";
import assert from "node:assert/strict";
import { mergeFolder } from "../src/data/memoryremote.js";
import { reconcile } from "../src/engine/memoryreconcile.js";
import { messageIdentity } from "../src/engine/chattext.js";

const msgs = Array.from({ length: 60 }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `글 ${i}`, chatId: `m${i}` }));
const rec = (i, tag = "") => ({ id: tag + i, act: "x", at: i, mid: msgs[i].chatId, h: messageIdentity(msgs[i]) });
const folder = (ids, extra = {}) => ({ v: 3, chaId: "c", chatId: "b", people: { 미나: { name: "미나", records: ids.map((i) => rec(i)) } }, scenes: [], done: [], ...extra });
const ids = (f) => f.people.미나.records.map((r) => r.id).sort();

test("Cellar: 한쪽만 원본 기억을 이어받았으면 이어받은 기록을 지우지 않는다", () => {
  const old = [1, 3, 5, 7, 9, 11, 13, 15], mine = [51, 53, 55];
  const full = folder([...old, ...mine], { adoptedFrom: "p" });
  const pre = folder(mine);                         // 이어받지 않은 기기 값
  assert.equal(ids(mergeFolder(pre, full, full)).length, old.length + mine.length);
  assert.equal(ids(mergeFolder(full, pre, full)).length, old.length + mine.length);
  assert.equal(mergeFolder(pre, full, full).adoptedFrom, "p");
});
test("Cellar: 둘 다 같은 원본에서 이어받았으면 지움은 그대로 지움", () => {
  const base = folder([1, 3, 5], { adoptedFrom: "p" }), local = folder([1, 3], { adoptedFrom: "p" }), server = folder([1, 3, 5, 7], { adoptedFrom: "p" });
  assert.deepEqual(ids(mergeFolder(server, local, base)), ["1", "3", "7"]);
});
test("앞이 잘린 메시지 목록으로는 대조하지 않는다 · 뒤가 지워진 건 그대로 고아", () => {
  const f = folder([1, 3, 5, 7, 9, 11, 41, 43, 45, 47, 49], { done: [1, 3, 5].map((i) => messageIdentity(msgs[i])) });
  const a = structuredClone(f); reconcile(a, msgs.slice(30));
  assert.equal(a.people.미나.records.filter((r) => r.orphan).length, 0); assert.equal(a.done.length, 3);
  const b = structuredClone(f); reconcile(b, msgs.slice(0, 42));
  assert.deepEqual(b.people.미나.records.filter((r) => r.orphan).map((r) => r.at), [43, 45, 47, 49]);
});
