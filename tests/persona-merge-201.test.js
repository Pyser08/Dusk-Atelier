// 12-15 신고 #201: 나(페르소나)와 합치기 — 기록은 나에게, 이름은 나의 다른 이름으로, 위키 문서는 지우고 가리키던 곳은 actor:user로. 되돌리기
import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyWikiScope, createWikiDocument, normalizeWikiScope } from "../src/engine/pot/wiki-schema.js";
import { mergeEntries } from "../src/engine/peoplemerge.js";
import { mergeIntoPersona, undoPersonaMerge } from "../src/engine/personamerge.js";
import { normalizeUserActor } from "../src/engine/pot/user-identity.js";

const W = (slotId, targetRefs) => ({ kind: "writer", entryRef: "e:" + slotId, slotId, featureId: "core", mode: "upsert", targetRefs, contextKey: null, assertion: "confirmed", evidenceRefs: [], links: [], reason: "r", requestRef: "req:1" });
const person = (name, n = 1) => ({ name, aliases: [], pinned: false, records: Array.from({ length: n }, (_, i) => ({ id: name + i, act: name + " 행동" + i, at: i, g: "B" })) });
function make() {
  let s = createEmptyWikiScope({ characterId: "c1", chatKey: "chat1" });
  s = createWikiDocument(s, { type: "Character", title: "카구야 준", aliases: ["준이"], sections: [] });
  const jun = Object.values(s.documents).find((d) => d.title === "카구야 준").id;
  s = createWikiDocument(s, { type: "Character", title: "미나", aliases: [], links: [jun], sections: [
    { id: "s1", heading: "준과의 관계", body: "미나는 준을 믿는다.", provenance: W("core.relationship", [jun]) },
    { id: "s2", heading: "준에 대한 감정", body: "질투", provenance: W("core.npc_emotion", [jun]) },
    { id: "s3", heading: "말투", body: "존댓말", provenance: { kind: "manual" } }] });
  return { folder: { people: { "{{user}}": person("{{user}}", 2), "카구야 준": person("카구야 준", 3), 미나: person("미나") }, wiki: s, rels: { r: { from: "미나", to: "카구야 준", items: [] } }, emo: {}, scenes: [] }, jun };
}

test("나에게 합치면 기록·이름·관계가 나로 가고, 위키 문서는 지워지며 가리키던 곳은 actor:user가 된다", () => {
  const { folder, jun } = make(), before = JSON.parse(JSON.stringify(folder));
  const e = mergeEntries(folder).find((x) => x.name === "카구야 준");
  const { backup, names } = mergeIntoPersona(folder, e);
  assert.ok(names.includes("카구야 준") && names.includes("준이"));
  assert.ok(!folder.people["카구야 준"]); assert.equal(folder.people["{{user}}"].records.length, 5);
  assert.ok(folder.userAliases.includes("카구야 준") && folder.userAliases.includes("준이"));
  assert.ok(Object.values(folder.rels).some((r) => r.from === "미나" && r.to === "{{user}}"), JSON.stringify(folder.rels));
  assert.ok(!folder.wiki.documents[jun]);
  const mina = Object.values(folder.wiki.documents).find((d) => d.title === "미나");
  assert.ok(!(mina.links ?? []).includes(jun));
  const rel = mina.sections.find((x) => x.heading === "준과의 관계");
  assert.ok(!rel || rel.provenance.targetRefs.includes("actor:user"));
  assert.ok(!mina.sections.some((x) => x.provenance?.slotId === "core.npc_emotion" && x.provenance.targetRefs?.includes("actor:user")), "NPC 감정 칸이 나를 향하면 안 된다");
  assert.doesNotThrow(() => normalizeWikiScope(folder.wiki), "위키 검증 통과");
  assert.ok(JSON.stringify(folder.wiki.documents).indexOf(jun) < 0, "남은 참조 없음");
  undoPersonaMerge(folder, backup, { pk: e.pk });
  assert.deepEqual(folder.people, before.people); assert.deepEqual(folder.wiki.documents, before.wiki.documents); assert.deepEqual(folder.userAliases ?? [], []);
});

test("나 인물이 없으면 그 인물을 나로 바꾼다 · 이미 나면 막는다 · 배운 이름은 위키 Writer도 나로 본다", () => {
  const { folder } = make(); delete folder.people["{{user}}"];
  const e = mergeEntries(folder).find((x) => x.name === "카구야 준"); mergeIntoPersona(folder, e);
  assert.equal(folder.people["{{user}}"].records.length, 3);
  assert.throws(() => mergeIntoPersona(folder, mergeEntries(folder).find((x) => x.pk === "{{user}}")));
  const actor = normalizeUserActor({ title: "준", aliases: folder.userAliases });
  assert.ok(actor.aliases.includes("카구야 준"));
});

test("이미 나를 향한 관계 칸이 있으면 옮겨 온 칸은 빼서 위키가 깨지지 않는다", () => {
  const { folder, jun } = make(), mina = Object.values(folder.wiki.documents).find((d) => d.title === "미나");
  const W = (targetRefs) => ({ kind: "writer", entryRef: "e:me", slotId: "core.relationship", featureId: "core", mode: "upsert", targetRefs, contextKey: null, assertion: "confirmed", evidenceRefs: [], links: [], reason: "r", requestRef: "req:1" });
  mina.sections.push({ id: "s9", heading: "나와의 관계", body: "미나는 나를 좋아한다.", provenance: W(["actor:user"]) });
  mergeIntoPersona(folder, mergeEntries(folder).find((x) => x.name === "카구야 준"));
  const rel = mina.sections.filter((x) => x.provenance?.slotId === "core.relationship");
  assert.equal(rel.length, 1); assert.equal(rel[0].heading, "나와의 관계"); assert.ok(!JSON.stringify(folder.wiki).includes(`"${jun}"`) || !folder.wiki.documents[jun]);
});
