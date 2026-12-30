// run-report372.mjs가 쓰는 묶음: 인물 합치기 창과 캐시 상자를 시험 값으로 띄운다
import { openMerge } from "../../src/ui/screens/memory/mergeui.js";
import { cacheInner } from "../../src/engine/cacheview.js";
import { costOf } from "../../src/engine/costcalc.js";
import { createWikiDocument, createEmptyWikiScope } from "../../src/engine/pot/wiki-schema.js";
import { normalizePeopleState } from "../../src/engine/pot/people-profile.js";
const now = "2026-12-30T00:00:00.000Z";
const cand = (id, documentId, status = "review") => ({ id, documentId, axis: "paraphilia", direction: "replace", pattern: `문구 ${id}`, origin: "manual", status, evidence: [{ id: `${id}:0`, ref: `ref-${id}`, sceneKey: "", summary: "직접", confidence: 0, strength: 0, at: now }], sceneKeys: [], confidence: 0, averageStrength: 0, proposedDelta: 0, createdAt: now, updatedAt: now, appliedChange: null });
// pins: 양쪽 요약을 서로 다르게 고정해 일부러 막는다
export function merge(ctx, { pins = false } = {}) {
  let s = createEmptyWikiScope({ characterId: "c", chatKey: "k", characterName: "봇", chatName: "챗" }, now);
  s = createWikiDocument(s, { id: "a", type: "Character", title: "회사원 A", markdown: "## 프로필\n회계 담당." }, { now }); s = createWikiDocument(s, { id: "b", type: "Character", title: "A 대리", markdown: "## 프로필\n회계 담당." }, { now });
  s.people = normalizePeopleState({ profiles: { a: { documentId: "a", name: "회사원 A", summary: "차분하다" }, b: { documentId: "b", name: "A 대리", summary: pins ? "성급하다" : "차분하다" } }, candidates: Object.fromEntries([cand("n1", "a"), cand("n2", "a"), cand("n3", "b"), cand("n4", "b", "rejected")].map((c) => [c.id, c])), ...(pins ? { pins: { a: ["summary"], b: ["summary"] } } : {}) });
  const folder = { people: { "회사원 A": { name: "회사원 A", records: [] }, "A 대리": { name: "A 대리", records: [] } }, wiki: s }, index = {}, toasts = [];
  const M = { lib: { base: { slots: '{"slots":[]}' } }, store: { updateFolder: async (_a, _b, f) => f(folder), updateIndex: async (f) => f(index) } };
  const out = { folder, toasts, done: undefined };
  openMerge({ ctx: { ...ctx, win: ctx.win, memory: M, toast: (t, o) => { toasts.push(t); ctx.toast?.(t, o); } }, folder, bot: { id: "c" }, chatItem: { id: "k" }, redraw() {} }, Object.entries(folder.people)).then((v) => { out.done = v; });
  return out;
}
export function box(tier) {
  const usage = { input: 42000, cached: 30000, output: 1800, think: 600 };
  return cacheInner({ id: "x", at: Date.now(), n: 5, model: "gemini-3.1-pro-preview", provider: "Vertex", ...usage, out: 1800, tier, price: costOf({ ...usage, out: 1800, tier }, { prompt: 2e-6, completion: 12e-6, cacheRead: 0.2e-6 }) });
}
