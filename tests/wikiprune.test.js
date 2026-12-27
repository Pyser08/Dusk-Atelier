import test from "node:test";
import assert from "node:assert/strict";
import { pruneWiki, similar, importance, PRUNE_LIMITS, SAFE_TOTAL } from "../src/engine/wikiprune.js";
import { createEmptyWikiScope } from "../src/engine/pot/wiki-schema.js";
import { createBlankPerson } from "../src/engine/wikiedit.js";
import { addRecord } from "../src/engine/personrecords.js";
import { trimSections } from "../src/engine/wikilimits.js";
import { renderWikiReference } from "../src/engine/pot/wiki-retrieval.js";

test("알고 있는 정보: 상한을 넘으면 중요도 낮은 것부터 지운다", async () => {
  let w = createEmptyWikiScope({ characterId: "c", chatKey: "t" }); w = createBlankPerson(w, "수아");
  const doc = Object.values(w.documents).find((d) => d.title === "수아");
  for (let i = 0; i < 40; i++) w = addRecord(w, doc.id, { group: "knowledge", text: i === 3 ? "미오의 여동생 이름은 하린이다" : `사소한 이야기 ${"가나다라마바사아자차카타파하"[i % 14]}${i}번째 메모` });
  // 기록기가 쓴 것처럼(직접 쓴 항목은 지우지 않으므로) — 마지막 하나만 직접 쓴 것으로 둔다
  w.documents[doc.id].sections.forEach((x, i, a) => { if (x.provenance?.slotId === "core.knowledge" && i < a.length - 1) x.provenance = { ...x.provenance, manualEdited: false, entryRef: `entry:rp-${i}`, evidenceRefs: ["source:rp"] }; });
  const all = w.documents[doc.id].sections.filter((s) => s.provenance?.slotId === "core.knowledge"), id3 = all[3].id, idLast = all.at(-1).id;
  const r = pruneWiki(w, { "core.knowledge": 30 });
  const left = r.wiki.documents[doc.id].sections.filter((s) => s.provenance?.slotId === "core.knowledge");
  assert.equal(left.length, 30); assert.equal(r.removed.length, 10);
  assert.ok(left.some((s) => s.id === id3), "중요한 오래된 정보는 남김");
  assert.ok(left.some((s) => s.id === idLast), "최근 것은 남김");
});
test("비슷한 글 판단·점수", () => {
  assert.ok(similar("미오는 고양이를 좋아한다", "미오는 고양이를 좋아한다.") > 0.9);
  assert.ok(importance({ body: "약속: 주말에 바다에 가기로 했다" }, 0, 10) > importance({ body: "음" }, 0, 10));
});

// 12-27 상한 45·20: 예전 상한(30·15)을 넘어도 남고, 인물 문서가 거의 찼을 때(항목 합계 128개 한도)만 예전 상한까지 줄인다
const filled = (counts) => {
  let w = createEmptyWikiScope({ characterId: "c", chatKey: "t" }); w = createBlankPerson(w, "수아");
  const id = Object.values(w.documents).find((d) => d.title === "수아").id;
  w = addRecord(w, id, { group: "knowledge", text: "씨앗 메모" }); w = addRecord(w, id, { group: "secret", text: "씨앗 비밀" });
  const secs = w.documents[id].sections, seed = (slot) => secs.find((s) => s.provenance?.slotId === slot);
  const make = (slot, n, as = slot) => Array.from({ length: n }, (_, i) => { const s = structuredClone(seed(slot)); s.id = `${s.id}_${as.replace(/\W/g, "")}${i}`; s.body = `${"가나다라마바사아자차카타파하"[i % 14]}${"거너더러머버서어저처커터퍼허"[i % 13]} ${i}번째 기록`; s.provenance = { ...s.provenance, slotId: as, manualEdited: false, entryRef: `entry:${as}-${i}`, evidenceRefs: ["source:rp"] }; return s; });
  w.documents[id].sections = [...secs.filter((s) => !["core.knowledge", "perception.secret"].includes(s.provenance?.slotId)), ...make("core.knowledge", counts.know), ...make("perception.secret", counts.secret), ...make("core.knowledge", counts.other ?? 0, "core.identity")];
  const n = (ww, slot) => ww.documents[id].sections.filter((s) => s.provenance?.slotId === slot).length;
  return { w, id, n };
};
test("상한: 아는 것 45개·비밀 20개까지 남긴다", () => {
  assert.deepEqual({ ...PRUNE_LIMITS }, { "core.knowledge": 45, "perception.secret": 20 });
  const a = filled({ know: 44, secret: 19 }); assert.equal(pruneWiki(a.w).removed.length, 0);
  const b = filled({ know: 52, secret: 24 }), r = pruneWiki(b.w).wiki;
  assert.equal(b.n(r, "core.knowledge"), 45); assert.equal(b.n(r, "perception.secret"), 20);
});
test("상한: 다른 항목이 많아 문서가 거의 차면 예전 상한까지만 더 줄여 저장이 막히지 않게 한다", () => {
  const a = filled({ know: 45, secret: 20, other: 58 }), before = a.w.documents[a.id].sections.length; assert.ok(before > SAFE_TOTAL && before <= 128);
  const r = pruneWiki(a.w).wiki; assert.equal(r.documents[a.id].sections.length, SAFE_TOTAL);
  assert.ok(a.n(r, "core.knowledge") >= 30); assert.equal(a.n(r, "perception.secret"), 20);
  const b = filled({ know: 32, secret: 16, other: 78 }), q = pruneWiki(b.w).wiki;   // 비울 수 있는 만큼만, 예전 상한 아래로는 안 내려간다
  assert.equal(b.n(q, "core.knowledge"), 30); assert.equal(b.n(q, "perception.secret"), 15); assert.equal(b.n(q, "core.identity"), 78);
});

// 12-27 답변에 싣는 위키 글 한도(16,000자): 넘으면 인물마다 앞의 8개만 남아 '아는 것'이 거의 다 사라졌다
test("답변에 싣는 위키 글: 한도를 넘으면 덜 중요한 아는 것부터 조금씩 빼고, 인물 개요는 남긴다", () => {
  const F = { perception: { enabled: true, mode: "full" } }, docs = [];
  for (let k = 0; k < 4; k++) {
    const a = filled({ know: 45, secret: 20, other: 1 }), d = structuredClone(a.w.documents[a.id]); d.id = `${d.id}_${k}`; d.title = `인물${k}`;
    for (const s of d.sections) s.body = `${s.body} ${"수아가 항구에서 들은 이야기".repeat(3)}`;
    d.sections.find((s) => s.provenance?.slotId === "core.knowledge").body = `인물${k}의 여동생 이름은 하린이다`;   // 가장 오래됐지만 중요한 것
    docs.push(d);
  }
  const info = {}, t = renderWikiReference(docs, F, undefined, true, false, info), count = (t.match(/번째 기록/g) ?? []).length;
  assert.ok(t.length <= 16000); assert.equal(info.complete, false);
  assert.ok(count > 4 * 20, `예전 방식이면 인물마다 8개(32개) 이하 — 지금 ${count}개`);
  for (let k = 0; k < 4; k++) assert.ok(t.includes(`인물${k}의 여동생 이름은 하린이다`), "중요한 오래된 것은 남김");
  const one = {}, u = renderWikiReference([docs[0]], F, undefined, true, false, one); assert.equal(one.complete, true); assert.equal((u.match(/번째 기록/g) ?? []).length, 65);   // 한도 안이면 그대로(이름 고친 1개 빼고 아는 것 44 + 비밀 20 + 개요 1)
});
test("한도 때문에 뺄 때도 직접 쓴 항목은 끝까지 남긴다", () => {
  const { w, id } = filled({ know: 45, secret: 20 }), secs = w.documents[id].sections, mine = secs.find((s) => s.provenance?.slotId === "core.knowledge"); mine.provenance = { ...mine.provenance, manualEdited: true };
  const out = trimSections(secs, [6, 3]); assert.ok(out.includes(mine)); assert.equal(out.filter((s) => s.provenance?.slotId === "core.knowledge").length, 6); assert.equal(out.filter((s) => s.provenance?.slotId === "perception.secret").length, 3);
});

test("신고 #369: 위키의 숫자가 바뀌면 그 인물의 해당 항목 줄만 바뀐다", () => {
  const doc = {
    id: "one", type: "Character", title: "하나", aliases: [], tags: [], links: [],
    sections: [{ id: "profile", heading: "성격", body: "오랫동안 변하지 않은 인물 설명" }],
    metrics: [{ slotId: "affinity.score", targetRefs: [], contextKey: "", value: 12, lastDelta: 2 }],
  };
  const options = { affinity: { enabled: true, numbers: true } };
  const before = renderWikiReference([doc], options).split("\n");
  doc.metrics[0].lastDelta = 0;
  assert.deepEqual(renderWikiReference([doc], options).split("\n"), before);
  doc.metrics[0].value = 13;
  const after = renderWikiReference([doc], options).split("\n");
  assert.deepEqual(after.filter((line, i) => line !== before[i]).map((line) => JSON.parse(line)), [
    { of: "하나", slot_id: "affinity.score", target_refs: [], context_key: "", value: 13 },
  ]);
  const records = JSON.parse(after.slice(2, -1).join("\n"));
  assert.equal(records[0].sections[0].body, doc.sections[0].body);
});
