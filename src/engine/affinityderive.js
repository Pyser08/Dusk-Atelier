// 2.2.30 장기기억: 호감도(위키 affinity.score, -100~300)를 감정·첫인상·친밀도로 계산한다(호출 없음).
// 예전엔 기록기가 응답마다 "호감 +2" 같은 변화를 따로 판단해 쌓아, 감정의 인간적·이성적 호감과 따로 놀았다.
// 이제 인물 → {{user}} 감정(인간적 호감·이성적 호감·신뢰, 적대·두려움은 깎음) + 두 사람 친밀도 + 첫인상(처음엔 크게, 친해질수록 작게)으로 정하고,
// 응답이 기록될 때마다 위키 호감도를 그 값으로 맞춘다. 호감도 HUD($aff)·로어북 조건은 그대로 이 값을 읽는다.
// 감정 기록이 아직 없는 인물은 건드리지 않는다(기록기 값 유지). 고정핀을 건 호감도도 그대로.
import { manuallySetMetric } from "./pot/metric-engine.js";
import { updateWikiDocument, normalizeWikiScope } from "./pot/wiki-schema.js";
import { peopleItemPinned } from "./pot/people-pins.js";

const WARM = /호감|좋은|좋아|믿음|믿을|신뢰|든든|다정|친절|따뜻|귀엽|귀여|멋지|멋진|반했|설레|끌리|매력|고마|편안|편한|기대|존경|착한|괜찮은|friendly|kind|trust|like|warm|cute|charming|attractive/i;
const COLD = /경계|불쾌|수상|의심|싫|짜증|무섭|두려|위험|거슬|불편|못마땅|한심|건방|재수|역겨|냉담|차갑|적대|무례|낯설고 불|suspicious|annoying|creepy|dangerous|rude|cold|hostile|distrust/i;
// 첫인상 문장의 결: 1 좋음 · 0 보통 · -1 나쁨(둘 다 있으면 보통)
export function firstTone(text) {
  // 12-23 ‘싫지 않다’·‘나쁘지 않다’는 나쁜 첫인상이 아니다
  const t = String(text ?? "").replace(/(싫|밉|나쁘|불편하|불쾌하|무섭|의심스럽|거슬리)지(는|도)?\s*않\S*|(don't|doesn't|not)\s+(dislike|hate|mind)\S*/gi, " "); if (!t.trim()) return 0;
  const w = WARM.test(t), c = COLD.test(t);
  return w && !c ? 1 : c && !w ? -1 : 0;
}
export const AFF_MIN = -100, AFF_MAX = 300;
// 순수: 0~10 값들 → 호감도
export function deriveAffinity({ affection = 0, attraction = 0, trust = 0, hostility = 0, fear = 0, intim = 0, first = 0 } = {}) {
  const warm = 0.45 * affection + 0.2 * attraction + 0.15 * trust + 0.2 * intim;   // 0~10
  const firstBias = first * 30 * (1 - Math.min(10, intim) / 10);   // 첫인상은 처음엔 ±30, 가까워질수록 0에 가깝게
  // 신고 #26: 적대·두려움 감점이 호감과 상관없이 그대로라, 적대감이 쌓인 뒤엔 호감이 꽤 올라도 플러스로 못 돌아왔다(적대감은 30%가 원한으로 남음).
  //   호감·신뢰가 쌓일수록 감점을 줄인다(따뜻함 10이면 40%만). 호감이 없을 때의 감점은 그대로.
  const penalty = (hostility * 15 + fear * 5) * (1 - 0.6 * Math.min(10, warm) / 10);
  const v = warm * 30 + firstBias - penalty;
  return Math.max(AFF_MIN, Math.min(AFF_MAX, Math.round(v)));
}
const sectionText = (doc, slot) => (doc?.sections ?? []).find((s) => s?.provenance?.slotId === slot && (s.provenance?.targetRefs ?? [])[0] === "actor:user")?.body ?? "";
// 12-14 직접 고친 호감도가 다음 턴에 계산값으로 되돌아가던 문제: 고친 값을 출발점으로 삼아, 그 뒤로는 계산값이 움직인 만큼만 같이 움직인다.
// 계산할 때마다 변화 기록 한 줄에 계산값(scaledDelta)과 사용자가 준 차이(baseDelta)를 남긴다(저장 형식은 그대로, ref 머리로 알아본다)
const CALC = "dusk:calc:", REASON = "Dusk 계산: 인간적·이성적 호감·신뢰·친밀도·첫인상";
function userOffset(m, raw) {
  const l = m.contributions ?? [], i = l.findLastIndex((c) => String(c.ref).startsWith(CALC)), seen = i >= 0 ? l[i] : null, tail = l.at(-1);
  if (i >= 0 && i === l.length - 1) return { off: seen.baseDelta, seen };
  if (String(m.reason ?? "").startsWith("Dusk 계산:")) return { off: 0, seen: { scaledDelta: raw } };   // 예전 판이 계산한 값
  if (String(tail?.ref ?? "").startsWith("req:manual_metric_")) return { off: m.value - (seen ? seen.scaledDelta : raw), seen: null };
  return { off: seen?.baseDelta ?? 0, seen: null };   // 기록기가 바꾼 값: 예전처럼 계산값(사용자가 준 차이는 유지)
}
// 위키 범위의 호감도를 맞춘다. feelOf(names) → {tags, has} (인물 → 유저, 식은 값 반영), intimOf(title) → 0~10, policy: affinity.score 정책.
// 반환 { scope, changed: [{title, from, to}] }
export function syncAffinity(scope, { feelOf, intimOf, policy, now = new Date().toISOString() }) {
  if (!policy) return { scope, changed: [] };
  let next = normalizeWikiScope(scope); const changed = [];
  for (const doc of Object.values(next.documents ?? {})) {
    if (doc?.type !== "Character") continue;
    const m = (doc.metrics ?? []).find((x) => x.slotId === "affinity.score" && (x.targetRefs ?? [])[0] === "actor:user");
    if (!m || peopleItemPinned(next, doc.id, "metric:" + m.id)) continue;
    const fe = feelOf([doc.title, ...(doc.aliases ?? [])]);
    if (!fe?.has) continue;
    const t = fe.tags ?? {};
    const raw = deriveAffinity({ affection: t.affection ?? 0, attraction: t.attraction ?? 0, trust: t.trust ?? 0, hostility: t.hostility ?? 0, fear: t.fear ?? 0, intim: intimOf(doc.title) ?? 0, first: firstTone(sectionText(doc, "affinity.appraisal")) });
    const { off, seen } = userOffset(m, raw), to = Math.max(AFF_MIN, Math.min(AFF_MAX, raw + off));
    if (to === m.value && seen && (seen.scaledDelta === raw || !off)) continue;
    let nm; try { nm = manuallySetMetric(m, to, policy, { reason: REASON + (off ? ` (직접 고친 값에서 이어 감 ${off > 0 ? "+" : ""}${off})` : ""), now }); } catch { continue; }
    nm = { ...nm, contributions: nm.contributions.map((c, i, l) => (i === l.length - 1 ? { ...c, ref: CALC + c.ref, baseDelta: off, scaledDelta: raw } : c)) };
    next = updateWikiDocument(next, doc.id, { type: doc.type, title: doc.title, aliases: doc.aliases, tags: doc.tags, links: doc.links, sections: doc.sections, metrics: doc.metrics.map((x) => (x.id === m.id ? nm : x)) }, { now });
    if (to !== m.value) changed.push({ title: doc.title, from: m.value, to });
  }
  return { scope: next, changed };
}
