// 신고 #83 3-4: 정리 노트가 위키 참고와 같은 인물 칸을 다시 쓰던 것(요청마다 약 610토큰) → 위키 참고가 다 들어갔을 때만 뺀다
import test from "node:test";
import assert from "node:assert/strict";
import { factSheet, trimSheetDup, DUP_START, DUP_END } from "../src/engine/director.js";
import { renderWikiReference } from "../src/engine/pot/wiki-retrieval.js";

const doc = (ref, title, extra = {}) => ({ ref, title, aliases: [], metrics: [{ slot_id: "affinity.score", value: 12, stage: "호감" }],
  sections: [{ heading: "기본정보", body: `${title}는 대학원생 · 현재 상태: 부상` }, { heading: "말투", body: "존댓말" }, { heading: "인간관계", body: "{{user}}의 선배" }],
  profile: { summary: `${title}의 성격 요약`, core_traits: ["다정함"] }, ...extra });
const run = { currentUser: "민지야 괜찮아?", recent: [{ role: "user", text: "민지에게 묻는다" }], memory: ["예전에 함께 여행을 갔다"],
  docs: [doc("doc:d1", "민지"), doc("doc:d2", "도윤")] };

test("메인용 정리표: 인물 칸은 표식 안, 지금 상태·장기 기억·지킬 것·장면 밖 인물 성격은 표식 밖", () => {
  const s = factSheet(run);
  assert.ok(!s.text.includes(DUP_START), "보조 모델 입력(text)은 표식 없이 예전 그대로");
  const full = trimSheetDup(s.main, false), slim = trimSheetDup(s.main, true);
  assert.equal(full, s.text.replace("■ 관련 장기 기억", "■ 성격\n- 도윤: 도윤의 성격 요약 — 다정함\n■ 관련 장기 기억"), "잘렸을 때는 예전 글 + 장면 밖 성격 줄만 더");
  for (const t of ["■ 지금 상태", "민지: 부상", "■ 관련 장기 기억", "■ 지킬 것", "도윤: 도윤의 성격 요약"]) assert.ok(slim.includes(t), t);
  for (const t of ["■ 인물", "말투: 존댓말", "인간관계:", "민지의 성격 요약"]) assert.ok(!slim.includes(t), "빠짐: " + t);
  assert.ok(!slim.includes("[[") && !full.includes("[["), "표식은 메인에 남지 않는다");
  assert.ok(slim.length < full.length * 0.75, `${slim.length} < ${full.length}`);
  assert.equal(factSheet(run).main, s.main, "같은 입력이면 같은 글(캐시)");
});

test("표식 없는 정리 노트(보조 모델이 직접 쓴 것)는 그대로", () => {
  assert.equal(trimSheetDup("노트 그대로", true), "노트 그대로");
  assert.equal(trimSheetDup(`a\n${DUP_START}\nb\n${DUP_END}\nc`, true), "a\nc");
  // 11,900자에서 잘려 끝 표식이 없거나 표식 중간에서 잘린 경우에도 표식 글자가 메인에 남지 않는다
  assert.equal(trimSheetDup(`a\n${DUP_START}\nb`, true), "a");
  assert.equal(trimSheetDup(`a\n${DUP_START}\nb`, false), "a\nb");
  assert.equal(trimSheetDup(`a\n${DUP_START}\nb\n[[/dusk`, false), "a\nb");
  assert.equal(trimSheetDup(`a\n${DUP_START}\nb\n[[/dusk`, true), "a");
});

test("renderWikiReference info.complete: 다 그렸을 때만 true", () => {
  const docs = [{ id: "x1", type: "Character", title: "민지", aliases: [], tags: [], links: [], metrics: [], sections: [{ heading: "기본정보", body: "대학원생", provenance: { kind: "writer", featureId: "core", slotId: "core.identity" } }] }];
  const a = {}; assert.ok(renderWikiReference(docs, {}, undefined, true, false, a)); assert.equal(a.complete, true);
  const big = [...Array(30)].map((_, i) => ({ ...docs[0], id: "x" + i, title: "인물" + i, sections: [{ ...docs[0].sections[0], body: "긴 글 ".repeat(200) }] }));
  const b = {}; renderWikiReference(big, {}, undefined, true, false, b); assert.equal(b.complete, false, "1만6천 자를 넘어 줄였으면 false");
  const c = {}; renderWikiReference([], {}, undefined, true, false, c); assert.equal(c.complete, false);
});
