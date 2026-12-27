// 장기기억 애드온: 인물 위키의 쌓이기만 하는 칸(알고 있는 정보·비밀)이 너무 많아지면 중요도 낮은 것부터 지운다(순수, AI 호출 없음).
// 지우지 않는 것: 고정한 항목, 사용자가 직접 쓴 항목. 중요도: 중요한 말(이름·가족·약속·비밀·사건·몸…) · 대상 있음 · 길이 · 최근일수록 높게,
// 거의 같은 글이 이미 있으면 낮게. 지우기는 리수폿 삭제 규칙(deletePersonItem)을 그대로 거친다.
import { deletePersonItem } from "./pot/people-records.js";
import { isPinned, sectionPinKey, scopeKeyOf } from "./personedit.js";
import { normalizeWikiScope } from "./pot/wiki-schema.js";
import { PRUNE_LIMITS, PRUNE_FLOORS, SAFE_TOTAL, similar, importance, userMade } from "./wikilimits.js";
export { PRUNE_LIMITS, PRUNE_FLOORS, SAFE_TOTAL, similar, importance };

// wiki → { wiki, removed:[{doc, slot, text}] }
export function pruneWiki(wiki, limits = PRUNE_LIMITS) {
  let w = wiki; const removed = [];
  if (!w?.documents) return { wiki: w, removed };
  for (const doc of Object.values(w.documents)) {
    if (doc?.type !== "Character") continue;
    for (const [slot, limit] of Object.entries(limits)) {
      const all = w.documents[doc.id]?.sections ?? [], list = all.filter((s) => s?.provenance?.slotId === slot), over = Math.max(0, all.length - SAFE_TOTAL);
      const max = Math.max(Math.min(limit, PRUNE_FLOORS[slot] ?? limit), Math.min(limit, over ? list.length - over : limit));
      if (list.length <= max) continue;
      const scored = list.map((s, i) => ({ s, keep: isPinned(w, doc.id, sectionPinKey(s.id)) || userMade(s), score: importance(s, i, list.length, list.slice(0, i).map((x) => x.body)) }));
      const drop = scored.filter((x) => !x.keep).sort((a, b) => a.score - b.score).slice(0, list.length - max);
      for (const { s } of drop) {
        try { const cur = normalizeWikiScope(w).documents[doc.id]?.sections?.find((x) => x.id === s.id); if (!cur) continue;
          w = deletePersonItem(w, doc.id, { id: s.id, kind: "section", expected: JSON.stringify(cur), scopeKey: scopeKeyOf(w) }); removed.push({ doc: doc.title, slot, text: String(s.body ?? "").slice(0, 60) }); }
        catch { /* 고정·갱신 중이면 둔다 */ }
      }
    }
  }
  return { wiki: w, removed };
}
