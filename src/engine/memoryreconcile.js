// 앵커 정합성. 기록/상황은 {at, mid?, h}를 가진다. 순수 함수 — 폴더를 직접 수정한다.
// v1.6.5: 관계 변화(rels)·열린 항목(open)도 출처(src, closedBy)로 대조한다.
import { messageIdentity, messageIdOf, legacyMessageHash } from "./chattext.js";
import { revertExp } from "./memoryinner.js";
import { revertHuman } from "./memoryhuman.js";
import { revertRom } from "./romancerec.js";
import { revertGauge } from "./gauge.js";

// 12-28 신고 #368: 메시지가 1만 개쯤 되면 매 턴 모든 말의 지문을 두 가지씩 계산했다 → 물어본 말의 지문만 그때 계산한다(답은 같음)
//   byHash: 식별자에 메시지 id가 들어 있으면 그 id의 말만, id 없는 말("body:")은 그것끼리만 본다. byLegacyHash: 여덟 자리 옛 해시를 물었을 때만 만든다
const LEGACY_H = /^[0-9a-f]{8}$/;
const same = (x, h) => x.h === h || (LEGACY_H.test(h) && x.legacyH === h);   // 신고 #377: 옛 여덟 자리 지문은 물어본 것이 그 모양일 때만 계산한다(답은 같음)
class Entry { constructor(m) { this.m = m; this.mid = messageIdOf(m); this._h = this._l = null; } get h() { return (this._h ??= messageIdentity(this.m)); } get legacyH() { return (this._l ??= legacyMessageHash(this.m)); } }
export function indexMessages(messages) {
  const list = (messages ?? []).map((m) => new Entry(m)), byMid = new Map(), ids = new Map(), bare = [];
  list.forEach((x, i) => { if (!x.mid) return bare.push(i); const l = ids.get(x.mid); if (l) l.push(i); else { ids.set(x.mid, [i]); byMid.set(x.mid, i); } });
  for (const [k, l] of ids) if (l.length > 1) byMid.delete(k);
  const group = (at, key) => { const M = new Map(); for (const i of at) { const k = key(list[i]), l = M.get(k); if (l) l.push(i); else M.set(k, [i]); } return M; };
  let bodies = null, olds = null;
  const find = (h) => { if (typeof h !== "string") return undefined; if (h.startsWith("body:")) return (bodies ??= group(bare, (x) => x.h)).get(h); if (!h.startsWith("mid:")) return undefined; const l = ids.get(h.slice(4, h.lastIndexOf(":")))?.filter((i) => list[i].h === h); return l?.length ? l : undefined; };
  const old = (h) => (typeof h === "string" && LEGACY_H.test(h) ? (olds ??= group(list.keys(), (x) => x.legacyH)).get(h) : undefined);
  return { list, byMid, byHash: { get: find, has: (h) => !!find(h) }, byLegacyHash: { get: old, has: (h) => !!old(h) } };
}

// 예전 저장 데이터는 200자 해시를 갖고 있을 수 있다. 일치하는 경우에만 새 식별자로 바꾼다.
function fix(item, idx) {
  const migrateTo = (i) => {
    item.at = i;
    item.h = idx.list[i].h;
    if (!item.mid && idx.list[i].mid) item.mid = idx.list[i].mid;
    item.orphan = false;
  };
  if (item.mid && idx.byMid.has(item.mid)) {
    const i = idx.byMid.get(item.mid), current = idx.list[i];
    if (same(current, item.h)) { migrateTo(i); return; }
    // 같은 ID라도 본문 전체가 달라졌다면 새 메시지로 취급한다(리롤 안전성).
  }
  const at = idx.list[item.at];
  if (at && same(at, item.h) && (!item.mid || !at.mid || item.mid === at.mid)) {
    migrateTo(item.at); return;
  }
  const exact = idx.byHash.get(item.h) ?? [];
  if (exact.length) {
    const i = exact.reduce((best, c) => Math.abs(c - (item.at ?? -1)) < Math.abs(best - (item.at ?? -1)) ? c : best, exact[0]);
    migrateTo(i); return;
  }
  // 예전 200자 해시가 여러 메시지와 일치하면 어느 메시지인지 알 수 없다.
  // 잘못 연결하지 않고 미처리로 두어, 필요한 경우 다시 분석하게 한다.
  const legacy = idx.byLegacyHash.get(item.h) ?? [];
  if (legacy.length === 1) { migrateTo(legacy[0]); return; }
  item.orphan = true;
}

// 출처 {chatId(메시지 id), hash, at}. 앵커 {at, mid, h}에서 만든다. 해시가 없으면 출처 없음(undefined).
import { srcOf } from "./memsrc.js";
export { srcOf };
const hasSrc = (s) => !!s?.hash;
// 출처 응답이 지금 채팅에 살아 있는가. 위치가 바뀌었으면 src.at도 고친다.
function srcAlive(src, idx) {
  const t = { mid: src.chatId ?? null, h: src.hash, at: src.at ?? -1 };
  fix(t, idx);
  if (!t.orphan) { src.at = t.at; src.hash = t.h; if (t.mid) src.chatId = t.mid; }
  return !t.orphan;
}

// 12-09 지금 채팅 기준 '출처 응답이 살아 있나' 함수(몸 상태 되돌리기 등 폴더 밖에서도 쓰게)
export const aliveIn = (messages, index = null) => { const idx = index ?? indexMessages(messages); return (src) => !src?.hash || srcAlive({ ...src }, idx); };

// 고아 정리(v1.6.5): 먼저 최신 대조를 돌려 판정(레거시 at_ms 단서 포함)을 끝낸 뒤,
// 관계 변화·떡밥을 지우고 마지막에 기록·장면을 지운다. 순서가 바뀌면 같은 at_ms로 묶인 옛 항목을 판정할 수 없다.
// 반환: 지운 개수 {records, scenes, rels, open, reopened}
export function cleanOrphans(folder, messages) {
  if (messages?.length) reconcile(folder, messages);
  const out = { records: 0, scenes: 0, rels: 0, open: 0, reopened: 0 };
  for (const [k, p] of Object.entries(folder.rels ?? {})) {
    const keep = (p.items ?? []).filter((x) => !x.orphan);
    out.rels += (p.items ?? []).length - keep.length;
    if (keep.length) p.items = keep; else delete folder.rels[k];
  }
  const live = (folder.open ?? []).filter((x) => !x.orphan);
  out.open = (folder.open ?? []).length - live.length;
  folder.open = live;
  for (const x of folder.open) if (x.closedOrphan) { x.closed = false; delete x.closedOrphan; delete x.closedBy; delete x.closedAt; delete x.closed_ms; out.reopened++; }
  for (const p of Object.values(folder.people ?? {})) { const keep = (p.records ?? []).filter((r) => !r.orphan); out.records += (p.records ?? []).length - keep.length; p.records = keep; }
  const scenes = (folder.scenes ?? []).filter((s) => !s.orphan);
  out.scenes = (folder.scenes ?? []).length - scenes.length; folder.scenes = scenes;
  return out;
}

// legacy(앵커 없는) 기록·장면은 건드리지 않는다. 반환: 고아로 바뀐 기록·장면 수.
// rels/open 항목은 src가 있으면 그 응답으로, 없으면(옛 데이터) 같은 at_ms의 기록·장면이 전부 고아인지로 판정한다.
// index: 같은 메시지 목록으로 미리 만든 indexMessages 결과(지난 대화 분석이 묶음마다 채팅 전체를 다시 해시하지 않게, 2.2.11)
// 12-16 분기 기억 신고: 앞부분이 빠진 채 받은 메시지 목록(일부만 불러온 채팅 등)으로 대조하면 옛 기록이 모두 고아가 되고
// 분석 완료 목록에서도 빠져 재분석된다. 살아 있던 가장 오래된 기록들이 하나도 없는데 가장 최근 기록은 있으면 잘린 목록으로 본다.
// (되감기·삭제는 뒤쪽이 사라지므로 해당 없음.)
export function looksTruncated(folder, idx) {
  // 신고 #377: 모두 줄 세우지 않고 가장 이른 셋과 가장 늦은 하나만 고른다(같은 자리면 먼저 나온 것이 앞 — 줄 세운 것과 같음)
  let n = 0, last = null; const first = [];
  const see = (x) => {
    if (!x || x.orphan || x.legacy || x.carried || !x.h || !Number.isInteger(x.at)) return;
    n++; if (!last || x.at >= last.at) last = x;
    let i = first.length; while (i > 0 && first[i - 1].at > x.at) i--;
    if (i < 3) { first.splice(i, 0, x); if (first.length > 3) first.pop(); }
  };
  for (const p of Object.values(folder?.people ?? {})) for (const r of p.records ?? []) see(r);
  for (const s of folder?.scenes ?? []) see(s);
  if (n < 6) return false;
  const has = (x) => (x.mid && idx.byMid.has(x.mid)) || idx.byHash.has(x.h) || idx.byLegacyHash.has(x.h);
  return !first.some(has) && has(last) && first[2].at < last.at;
}

export function reconcile(folder, messages, index = null) {
  const idx = index ?? indexMessages(messages);
  if (looksTruncated(folder, idx)) return 0;
  let orphans = 0;
  const items = [...Object.values(folder.people ?? {}).flatMap((p) => p.records ?? []), ...(folder.scenes ?? [])];
  const byMs = new Map();
  for (const it of items) {
    if (it.legacy || it.carried || !it.h) continue;
    fix(it, idx);
    if (it.orphan) orphans++;
    if (it.at_ms != null) { const g = byMs.get(it.at_ms) ?? { n: 0, o: 0 }; g.n++; if (it.orphan) g.o++; byMs.set(it.at_ms, g); }
  }
  // 새 값이 끝낸 기록(inv.by): 끝낸 응답이 사라졌으면(다시 생성·삭제) 되살리고, 돌아오면 다시 끝낸다. 사용자가 정한 것(lock)은 그대로.
  // 끝낸 기록이 사라졌어도 그것을 끝낸 더 나중 기록이 살아 있으면 되살리지 않는다. 끝낸 기록이 목록에 없으면(지움·정리) 지금 상태를 둔다.
  for (const p of Object.values(folder.people ?? {})) {
    const byId = new Map((p.records ?? []).map((r) => [r.id, r]));
    for (const r of p.records ?? []) {
      if (!r.inv?.by || r.lock?.valid) continue;
      let by = byId.get(r.inv.by); const seen = new Set([r.id]);
      if (!by) continue;
      while (by?.orphan && by.inv?.by && !seen.has(by.id)) { seen.add(by.id); by = byId.get(by.inv.by); }
      if (by && !by.orphan && by.id !== r.id) r.valid = false; else delete r.valid;
    }
  }
  // 신고 #378·#379: 요약(digest)에 녹인 기록의 응답이 사라졌으면(분기·되감기·삭제) 요약에 그 일이 남아 있다 → 넣지 않고 남은 기록으로 다시 요약한다.
  // 직접 쓴 요약은 그대로 둔다(memorydelete.js와 같은 규칙)
  for (const p of Object.values(folder.people ?? {})) if (p.digest && !p.digestUser && !p.digestStale && (p.records ?? []).some((r) => r.orphan && r.digested)) { p.digestStale = true; for (const r of p.records) r.digested = false; }
  // v1.7.1: 반복 횟수(m)는 지금 채팅에 살아 있는 출처 응답 수로 다시 센다(리롤·삭제로 사라진 응답은 뺀다).
  for (const it of items) if (Array.isArray(it.hs) && it.hs.length) {
    it.hs = it.hs.filter((s) => srcAlive(s, idx));
    it.m = Math.max(1, (it.m0 ?? 0) + it.hs.length);
  }
  // v1.7.1: 사라진 응답에서 생긴 감정 변화는 되돌린다(최근 것부터, 지금 값이 그 변화의 결과일 때만).
  for (const pair of Object.values(folder.emo ?? {})) {
    for (let i = (pair.log ?? []).length - 1; i >= 0; i--) {
      const e = pair.log[i];
      if (e.orphan || !hasSrc(e.src) || srcAlive(e.src, idx)) continue;
      e.orphan = true;
      for (const [tag, v] of Object.entries(e.t ?? {})) if (pair.tags[tag] === v && !pair.lock?.[tag]) { if (e.from?.[tag] == null) delete pair.tags[tag]; else pair.tags[tag] = e.from[tag]; }
    }
  }
  revertExp(folder, (s) => srcAlive(s, idx));  // 사라진 응답에서 생긴 기대 불일치는 직전 값으로
  revertHuman(folder, (s) => srcAlive(s, idx));  // v1.8.3: 호칭·추억·믿음도
  revertRom(folder, (s) => srcAlive(s, idx));  // 12-04 모순 엔진 기록도
  revertGauge(folder, (s) => srcAlive(s, idx));  // 12-09 직접 만든 게이지의 자동 변화도
  const dead = (src, ms) => {
    if (hasSrc(src)) return !srcAlive(src, idx);
    const g = ms != null ? byMs.get(ms) : null;
    return !!g && g.o === g.n;
  };
  for (const p of Object.values(folder.rels ?? {})) for (const x of p.items ?? []) x.orphan = dead(x.src, x.at_ms);
  for (const t of Object.values(folder.ties ?? {})) {   // 2.2.4 오래가는 관계: 출처 응답이 사라지면 그 전 관계로(memoryplus.liveTies)
    if (hasSrc(t.src)) { if (dead(t.src)) t.orphan = true; else delete t.orphan; }
    if (t.prev && hasSrc(t.prev.src)) { if (dead(t.prev.src)) t.prevOrphan = true; else delete t.prevOrphan; }
  }
  for (const x of folder.open ?? []) {
    x.orphan = dead(x.src, x.at_ms);
    // 버린 분석이 닫은 떡밥은 다시 연다(되돌릴 수 있게 closed는 두고 표시만 한다).
    if (x.closed && dead(x.closedBy, x.closed_ms)) x.closedOrphan = true; else delete x.closedOrphan;
  }
  if (messages?.length) {  // 분석 완료·실패 목록도 새 식별자로 옮긴다. 모호한 옛 해시는 안전을 위해 버려 재분석한다.
    const normalizeHashes = (values) => [...new Set((values ?? []).flatMap((h) => {
      if (idx.byHash.has(h)) return [h];
      const legacy = idx.byLegacyHash.get(h) ?? [];
      return legacy.length === 1 ? [idx.list[legacy[0]].h] : [];
    }))];
    if (Array.isArray(folder.done)) folder.done = normalizeHashes(folder.done);
    if (Array.isArray(folder.failedBackfill)) folder.failedBackfill = normalizeHashes(folder.failedBackfill);
  }
  if (folder.cursor?.h) {
    const c = { ...folder.cursor }; fix(c, idx);
    if (!c.orphan) folder.cursor = { ...folder.cursor, at: c.at, mid: c.mid ?? folder.cursor.mid ?? null, h: c.h };
    else {  // 마지막 분석 응답이 사라졌으면(리롤 등) 아직 살아 있는 가장 뒤 기록·장면의 응답으로 옮긴다. 없으면 비운다.
      const best = items.filter((it) => !it.orphan && it.h && !it.legacy && !it.carried).reduce((b, it) => (!b || (it.at ?? -1) >= (b.at ?? -1) ? it : b), null);
      folder.cursor = best ? { at: best.at, mid: best.mid ?? null, h: best.h } : null;
    }
  }
  return orphans;
}
