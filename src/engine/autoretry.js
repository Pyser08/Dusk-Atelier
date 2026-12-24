// 장기기억 애드온: 인물 위키 자동 기록(Writer) 실패 기록 다루기(순수).
// 11-21 제보 — 한 번 실패한 응답은 그 뒤 입력마다 실패를 다시 알렸다. 실패 뒤 AUTO_RETRY_GAP이 지나면 자동으로 한 번 다시 하고,
// 그 뒤엔 조용히 기다린다(처음 실패 때 뜬 알림의 ‘다시 시도’로 직접 다시 할 수 있음).
export const AUTO_RETRY_GAP = 60_000;
// 2.5.7 다시 한 횟수는 이 실행 동안 메모리에서만 센다. 예전엔 기록에 turnTry·autoTry·refused 칸을 적었는데 위키 저장소 검사(wiki-schema)가 모르는 칸이라
//   '기록이 손상되었습니다'로 막아, 미해결 기록이 모델을 부르기도 전에 매번 실패했다(저장 형식을 넓히면 예전 판이 그 위키를 못 연다)
const TRIES = new Map();
export function noteTry(identity, patch) { const id = String(identity); TRIES.set(id, { ...(TRIES.get(id) ?? {}), ...patch }); while (TRIES.size > 500) TRIES.delete(TRIES.keys().next().value); }
export const triesOf = (r) => { const m = TRIES.get(String(r?.identity)) ?? {}; return { turnTry: Math.max(r?.turnTry ?? 0, m.turnTry ?? 0), autoTry: Math.max(r?.autoTry ?? 0, m.autoTry ?? 0) }; };
export function failedAutoRecord(scope, identity, { manual = false } = {}) {
  if (manual) return null;
  // 12-11 #157: 다시 할 때마다 새 기록 자리가 생겨 같은 응답의 실패 기록이 여러 개 남는다. 예전엔 첫(가장 오래된) 것을 집어
  // 미해결 횟수(turnTry)가 늘 1로 돌아가 매 턴 (1/3)로 끝없이 다시 했다 → 횟수가 가장 많은 것(같으면 가장 최근)을 집는다
  let best = null;
  for (const r of Object.values(scope?.automation?.records ?? {})) {
    if (r?.identity !== identity || r.status !== "failed") continue;
    const k = (x) => [Math.max(x.turnTry ?? 0, x.autoTry ?? 0), String(x.at ?? "")];
    if (!best) { best = r; continue; }
    const [a1, a2] = k(r), [b1, b2] = k(best);
    if (a1 > b1 || (a1 === b1 && a2 > b2)) best = r;
  }
  return best;
}
export function autoRetryDue(record, now = Date.now()) {
  if (!record || NO_RETRY.has(record.errorCode) || triesOf(record).autoTry >= 1) return false;
  const t = Date.parse(record.at ?? "");
  return !Number.isFinite(t) || now - t >= AUTO_RETRY_GAP;
}

// 12-06 미해결 기록: 실패한 응답은 미해결로 두고, 다음 턴(다음 응답 확정 때)에 새 응답과 함께 오래된 것부터 차례로 다시 기록한다.
// 예전엔 실패 하나에 '형식 오류 즉시 2번 + 1·5·20분 타이머 3번(그때마다 또 즉시 2번)'이 겹쳐 보조 호출이 크게 늘었다(신고 #83·#89).
// 응답마다 다음 턴 재시도는 TURN_RETRY_MAX번까지. 넘으면 알림의 '다시 시도'(직접)로만.
export const TURN_RETRY_MAX = 3;
const STALE_PENDING = 15 * 60_000;   // 저장 중 끊겨 'pending'으로 남은 기록(기기 꺼짐 등)
// refused: 거절, stopped: 사용자가 '생성 중지'를 누름 → 전송·리롤 때 저절로 다시 하지 않는다(‘다시 시도’·‘지난 대화 분석’으로만)
const GONE = new Set(["source-changed", "source-replaced"]), NO_RETRY = new Set([...GONE, "refused", "stopped"]);
export const msgIdOf = (m, i) => String(m?.chatId || m?.id || `index:${i}`);
// 다시 같은 결과가 나올 실패(검열·거절)는 다음 턴에 되풀이하지 않는다
export const refusedText = (t) => /거절|막았어요|검열|refus|content.?filter|SAFETY|PROHIBITED|blocked/i.test(String(t ?? ""));
export function catchUpRecords(scope, { characterIndex = null, chatIndex = null, messages = [], except = -1, manual = false, now = Date.now() } = {}) {
  const records = Object.values(scope?.automation?.records ?? {});
  const done = new Set(records.filter((r) => r?.status === "completed").map((r) => r.identity));
  const byMsg = new Map();
  // 12-11 #157: 같은 응답의 기록이 여러 개면 그중 가장 많은 미해결 횟수로 판단한다(새 자리는 3/3인데 옛 자리가 1/3이라 다시 하던 문제)
  const tries = new Map();
  for (const r of records) if (r?.identity) tries.set(r.identity, Math.max(tries.get(r.identity) ?? 0, triesOf(r).turnTry));
  for (const r of records) {
    if (!r || r.hidden || done.has(r.identity)) continue;
    if (!manual && (tries.get(r.identity) ?? 0) >= TURN_RETRY_MAX) continue;
    const at = Date.parse(r.at ?? "") || 0;
    if (!(r.status === "failed" || (r.status === "pending" && now - at >= STALE_PENDING))) continue;
    if ((manual ? GONE : NO_RETRY).has(r.errorCode) || r.refused) continue;   // 직접 누른 다시 정리는 거절·중지된 것도 다시 한다
    if (!manual && (r.turnTry ?? 0) >= TURN_RETRY_MAX) continue;
    if (characterIndex != null && r.characterIndex != null && r.characterIndex !== characterIndex) continue;
    if (chatIndex != null && r.chatIndex != null && r.chatIndex !== chatIndex) continue;
    const i = r.messageIndex;
    if (!Number.isInteger(i) || i === except || !messages[i] || msgIdOf(messages[i], i) !== String(r.messageId)) continue;   // 리롤·삭제된 응답은 건너뜀
    const prev = byMsg.get(i);
    if (!prev || String(r.at ?? "") > String(prev.at ?? "")) byMsg.set(i, r);
  }
  return [...byMsg.values()].sort((a, b) => a.messageIndex - b.messageIndex);
}

// 12-06: 리수폿 자동 기록과 같은 열쇠(auto-wiki identity = source_ + SHA-256(응답 id \n 정리한 본문))
export async function sourceIdentity(m, index, text) {
  const id = String(m?.chatId || m?.id || `index:${index}`), raw = `${id}\n${text ?? ""}`;
  try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)); return `source_${[...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, "0")).join("")}`; }
  catch { let h = 2166136261; for (const ch of raw) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return `source_${(h >>> 0).toString(16).padStart(8, "0")}`; }
}
// 이미 끝난(completed) 기록이 있으면 그 기록, 없으면 null
export const doneRecordFor = (scope, identity) => Object.values(scope?.automation?.records ?? {}).find((r) => r?.identity === identity && r.status === "completed") ?? null;
