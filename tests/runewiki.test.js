import test from "node:test";
import assert from "node:assert/strict";
import { parseEdits, stripEdits, mentionedDocs, wikiDigest, askMessages } from "../src/engine/runeask.js";

const f = { wiki: { documents: { a: { id: "a", type: "Character", title: "시로코", aliases: ["Shiroko"], sections: [{ heading: "말투", body: "존댓말" }], metrics: [{ slotId: "호감", value: 60 }] }, b: { id: "b", type: "Character", title: "호시노", sections: [] } },
  people: { profiles: { a: { summary: "조용함", coreTraits: ["침착"], paraphilia: { text: "x" } } } } }, extra: { goals: { s: { name: "시로코", list: [{ goal: "은행", prog: 30 }] } } } };

test("수정 줄을 읽고 지운다", () => {
  const t = "고칠게요!\n[수정:시로코|말투를 반말로]\n(웃음)";
  assert.deepEqual(parseEdits(t), [{ name: "시로코", instruction: "말투를 반말로" }]);
  assert.doesNotMatch(stripEdits(t), /수정:/);
});
test("질문에 나온 인물·전체", () => {
  assert.deepEqual(mentionedDocs(f, "시로코 말투 어때?").map((d) => d.id), ["a"]);
  assert.equal(mentionedDocs(f, "shiroko?").length, 1);
  assert.equal(mentionedDocs(f, "모두 알려줘").length, 2);
});
test("위키 전체가 요약에 들어가고 프롬프트에 실린다", () => {
  const w = wikiDigest(f, [f.wiki.documents.a]);
  for (const k of ["존댓말", "호감", "조용함", "이상성향", "은행"]) assert.match(w, new RegExp(k));
  const m = JSON.stringify(askMessages({ question: "q", wiki: w }));
  assert.match(m, /인물 위키/); assert.match(m, /고칠 수 있어/);
});
