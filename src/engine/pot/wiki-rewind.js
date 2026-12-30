// 신고 #378·#379: 분기한 채팅은 원본의 '지금' 위키를 통째로 복사받아, 분기점 뒤에 생긴 관계·사건·수치가 새 분기에 들어갔다.
// 위키 하나를 '이 채팅에 있는 답변까지'의 상태로 되돌린다(순수 — 원본은 고치지 않는다).
//   · 무엇이 뒤의 것인가: 자동 기록 원장(automation.records)에 적힌 답변 가운데, 이 채팅에 남은 마지막 답변보다 뒤이면서 이 채팅에 없는 것.
//     앞쪽이 덜 불러와진 목록은 '뒤가 사라진 것'이 아니므로 되돌리지 않는다.
//   · 문서: 이력에 그 답변 직전 모습이 있으면 그 모습으로. 이력(기본 60개)에서 밀려났으면 그 답변들이 쓴 절만 뺀다 —
//     옛 내용을 다 살리지 못하는 대신 아직 일어나지 않은 일은 남지 않는다. 직접 쓴 절은 그대로 둔다.
//   · 수치: 그 답변들이 더한 만큼 뺀다. 단계 이름은 policyOf(slotId)로 다시 정하고, 정할 수 없으면 그 수치를 뺀다(단계 이름이 틀린 채 남지 않게).
import { resolveMergedIdentity } from './identity-links.js';
import { manuallySetMetric } from './metric-engine.js';
import { removePeopleContribution, reviewPersonCandidate } from './people-profile.js';
import { normalizeWikiScope } from './wiki-schema.js';

const copy = (v) => JSON.parse(JSON.stringify(v));
const idOf = (m, i) => String(m?.chatId || m?.id || `index:${i}`);
const round = (v) => { const n = Math.round((v + Number.EPSILON) * 1e12) / 1e12; return Object.is(n, -0) ? 0 : n; };

// 이 채팅에 없는 뒤쪽 답변의 기록들. 메시지 id가 하나도 안 맞으면(복사하며 id를 새로 매기는 환경) 번호로 견준다.
// 갈라지기 전에 원본과 한 위키에 함께 쌓였으면 같은 번호에 서로 다른 답변이 있다 → 그 번호부터를 갈라진 뒤로 본다.
export function recordsAfter(scope, messages) {
  const all = Object.entries(scope?.automation?.records ?? {}).filter(([, r]) => r && Number.isInteger(r.messageIndex));
  if (!all.length || !messages?.length) return { gone: [], alive: [] };
  const ids = new Set(messages.map(idOf)), known = all.some(([, r]) => ids.has(String(r.messageId)));
  const here = ([, r]) => (known ? ids.has(String(r.messageId)) : r.messageIndex < messages.length);
  const alive = all.filter(here), at = new Set(alive.map(([, r]) => r.messageIndex)), out = all.filter((x) => !here(x));
  const last = alive.reduce((m, [, r]) => Math.max(m, r.messageIndex), known ? -1 : messages.length - 1);
  const split = out.reduce((m, [, r]) => (at.has(r.messageIndex) ? Math.min(m, r.messageIndex) : m), Infinity);
  return { alive, gone: out.filter(([, r]) => r.messageIndex > last || r.messageIndex >= split) };
}

// 그 값의 단계(직접 고칠 때와 같은 이름 규칙). 정책이 없거나 정책에 없는 값이면 null. 칸 이름은 직접 고칠 수 있는 칸을 빌린다(단계 계산만 쓴다)
function stageAt(policy, value) {
  if (!policy) return null;
  try { const r = manuallySetMetric({ id: 'rewind', slotId: 'affinity.score', value, contributions: [] }, value, policy, { reason: 'rewind' }); return { stageIndex: r.stageIndex, stageLabel: r.stageLabel }; } catch { return null; }
}
function rewindMetric(m, isGone, policyOf) {
  const L = m.contributions ?? [], out = L.filter((c) => isGone(c.requestRef, c.at));
  if (!out.length) return isGone(m.requestRef, m.updatedAt) ? null : m;
  const left = L.filter((c) => !out.includes(c));
  if (!left.length) return null;   // 뒤에 처음 생겼거나, 기여 기록(64개)이 모두 뒤의 것이라 분기점 값을 알 수 없다
  const value = Math.max(m.minimum, Math.min(m.maximum, round(m.value - out.reduce((s, c) => s + c.appliedDelta, 0))));
  const st = stageAt(policyOf?.(m.slotId) ?? null, value); if (!st) return null;
  const at = left.at(-1) ?? null;
  return { ...m, value, ...st, lastDelta: at?.appliedDelta ?? 0, baseDelta: at?.baseDelta ?? 0, updatedAt: at?.at ?? m.updatedAt, evidenceRefs: ['source:rp'], reason: '분기한 시점으로 되돌림', requestRef: at?.requestRef ?? 'req:rewind', contributions: left };
}
// 관계 칸은 지난 본문을 몇 개 들고 있다. at은 그 본문이 '바뀐 때' → 분기점 뒤에 처음 바뀐 본문이 분기점의 모습이다(그 앞 이력이 하나라도 있어야 잘리지 않은 것으로 믿는다)
function rewindSection(s, isGone, from) {
  if (s.provenance?.kind !== 'writer' || !isGone(s.provenance.requestRef, null)) return s;
  const H = s.relationshipHistory ?? [], i = H.findIndex((h) => Date.parse(h.at) >= from);
  if (i < 1) return null;
  const { relationshipHistory: _h, ...rest } = s;
  return { ...rest, body: H[i].body, provenance: { ...s.provenance, assertion: H[i].assertion, reason: '분기한 시점으로 되돌림', requestRef: 'req:rewind' }, relationshipHistory: H.slice(0, i) };
}

// 수치 단계 정책(리수폿 기본 자료 base.policies)에서 slotId → 정책
export function policyReader(library) {
  let P = null; return (slotId) => { if (!P) { try { P = JSON.parse(library?.base?.policies).policies ?? {}; } catch { P = {}; } } return P[slotId] ?? null; };
}
// 반환 { scope, changed, report: { records, restored, trimmed, removed } }
export function rewindWiki(input, messages, { policyOf = null, now = new Date().toISOString() } = {}) {
  const none = { scope: input, changed: false, report: null }, { gone, alive } = recordsAfter(input, messages);
  if (!gone.length) return none;
  let scope = copy(input);
  const goneRefs = new Set(gone.map(([, r]) => r.requestRef)), aliveRefs = new Set(alive.map(([, r]) => r.requestRef)), goneIds = new Set(gone.map(([k]) => k));
  let from = Math.min(...gone.map(([, r]) => Date.parse(r.at)).filter(Number.isFinite));
  // 뒤의 기록이 원장(230개)에서도 밀려났으면 가장 이른 때를 모른다 → 이 채팅의 마지막 메시지 시각부터로 본다
  const edge = Math.max(...messages.map((m) => Number(m?.time)).filter(Number.isFinite), -Infinity);
  if ((input.automation.prunedThrough ?? -1) >= messages.length && edge > 0) from = Math.min(from, edge);
  // 원장에 없는 요청(밀려난 자동 기록·직접 고친 수치)은 때로 가른다. 자동 기록은 요청 이름 끝에 시각이 들어 있다(auto-wiki.js)
  const madeAt = (ref) => { const m = /^req:auto_[0-9a-f]+_([0-9a-z]{8,9})$/.exec(String(ref ?? '')); return m ? parseInt(m[1], 36) : NaN; };
  const isGone = (ref, at) => goneRefs.has(ref) || (!aliveRefs.has(ref) && (madeAt(ref) >= from || (at != null && Date.parse(at) >= from)));
  const report = { records: gone.length, restored: 0, trimmed: 0, removed: 0 }, dropped = new Set();
  for (const id of new Set([...Object.keys(scope.documents), ...scope.history.map((h) => h.documentId)])) {
    const mine = scope.history.filter((h) => h.documentId === id), first = mine.findIndex((h) => goneRefs.has(h.requestRef));
    let doc = scope.documents[id] ?? null; const was = JSON.stringify(doc);
    // 직전 모습으로 되돌려도 되는 것: 그 뒤에 남은 답변의 기록이 섞이지 않았을 때
    if (first >= 0 && !mine.slice(first).some((h) => aliveRefs.has(h.requestRef))) {
      doc = mine[first].before ? copy(mine[first].before) : null; report.restored++;
      for (const h of mine.slice(first)) dropped.add(h.id);
    } else for (const h of mine) if (goneRefs.has(h.requestRef)) dropped.add(h.id);
    if (doc) {   // 이력에서 밀려난 뒤쪽 기록
      const n = doc.sections.length, L = doc.sections.map((s) => rewindSection(s, isGone, from)).filter(Boolean), M = doc.metrics.map((m) => rewindMetric(m, isGone, policyOf)).filter(Boolean);
      if (JSON.stringify(L) !== JSON.stringify(doc.sections) || JSON.stringify(M) !== JSON.stringify(doc.metrics)) report.trimmed++;
      const late = Date.parse(doc.createdAt) >= from && n > 0 && !L.length;   // 뒤에 처음 생긴 문서(쓴 절이 모두 뒤의 것)
      doc = late ? null : { ...doc, sections: L, metrics: M };
    }
    if (!doc) { if (scope.documents[id]) report.removed++; delete scope.documents[id]; continue; }
    if (JSON.stringify(doc) !== was) { doc.version = Math.max(doc.version ?? 1, scope.documents[id]?.version ?? 1) + 1; doc.updatedAt = now; doc.provenance = { kind: 'manual' }; }
    scope.documents[id] = doc;
  }
  scope.history = scope.history.filter((h) => !dropped.has(h.id));
  // 인물 성격: 뒤에 반영한 변화는 되돌리고, 뒤의 근거를 빼고, 뒤에 처음 만든 성격은 지운다(다음 기록 때 다시 만든다)
  for (const [id, c] of Object.entries(scope.people?.candidates ?? {})) if (c.status === 'approved' && c.appliedChange && Date.parse(c.updatedAt) >= from) { try { scope = reviewPersonCandidate(scope, id, 'revert', { now }); } catch { /* 고정해 둔 항목은 그대로 */ } }
  for (const [, r] of gone) scope = removePeopleContribution(scope, r.identity);
  for (const [id, c] of Object.entries(scope.people?.candidates ?? {})) if (Date.parse(c.createdAt) >= from && c.origin !== 'manual') delete scope.people.candidates[id];
  for (const [id, p] of Object.entries(scope.people?.profiles ?? {})) if (!p.manualEdited && Date.parse(p.createdAt) >= from) delete scope.people.profiles[id];
  // 원장: 뒤의 답변 줄을 뺀다. 새 분기의 다음 답변이 '이미 정리된 범위'로 막히지 않게 경계도 맞춘다
  const A = scope.automation; for (const id of goneIds) delete A.records[id];
  for (const [k, id] of Object.entries(A.activeByMessage)) if (goneIds.has(id)) delete A.activeByMessage[k];
  if (A.lastStatus && goneIds.has(A.lastStatus.identity)) A.lastStatus = null;
  if (Number.isInteger(A.prunedThrough) && A.prunedThrough >= messages.length) A.prunedThrough = messages.length - 1;
  if (scope.writerReceipts) for (const ref of goneRefs) delete scope.writerReceipts[ref];
  if (scope.identityRedirects) for (const k of Object.keys(scope.identityRedirects).filter((k) => !resolveMergedIdentity(scope, k))) delete scope.identityRedirects[k];
  scope.revision = (input.revision ?? 0) + 1; scope.scope = { ...scope.scope, updatedAt: now };
  return { scope: normalizeWikiScope(scope), changed: true, report };
}
