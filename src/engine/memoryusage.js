// v1.7.0 3단계: 기억 화면 '저장된 기록 막대'(순수). 기록 N건이 마지막 요청에서 어떻게 쓰였는지 4가지로 센다.
//  넣음(요청에 들어감) · 요약에 반영됨(digest로 압축) · 예산 제한(예산이 모자라 통째로 빠진 인물) · 관련 없음(나머지)
// 2.4.0: '관련 없음'이 너무 많아 보이던 문제 — 속성 기록(side: 행동이 아니라 성격·상태 같은 2단계 속성, 인물 카드로 들어가 하나씩 넣지 않음)까지 세고,
//   아직 요청이 없을 때도 전부 '관련 없음'으로 셌다. 속성 기록은 빼고, 요청 전이면 나누지 않는다. 이름도 '이번 장면엔 안 씀'으로.
export var USAGE_KINDS = [["used", "넣음"], ["digested", "요약에 반영됨"], ["unrelated", "이번 장면엔 안 씀"], ["budget", "예산 제한"]];

export function usageOf(folder, manifest) {
  const out = { total: 0, used: 0, digested: 0, unrelated: 0, budget: 0 };
  const ids = new Set(manifest?.recordIds ?? []);
  // excluded에는 끔(never)·장면 밖(not-relevant)·예산(budget) 인물이 섞여 있다 — 예산 제한은 budget만(이유가 없는 옛 기록은 예전처럼 budget으로 본다).
  // 포함된 인물의 기록 중 예산에 맞추려고 뺀 것은 trimmedIds로 따로 남는다.
  const cut = new Set((manifest?.excluded ?? []).filter((x) => x?.name && (x.reason === undefined || x.reason === "budget")).map((x) => x.name));
  const trimmed = new Set(manifest?.trimmedIds ?? []);
  for (const p of Object.values(folder?.people ?? {})) {
    for (const r of p.records ?? []) {
      if (r.orphan || r.side) continue;
      out.total++;
      if (!manifest) continue;   // 요청 전: 쓰임을 나누지 않는다(막대·범례 없이 개수만)
      if (ids.has(r.id)) out.used++;
      else if (r.digested) out.digested++;
      else if (trimmed.has(r.id) || cut.has(p.name)) out.budget++;
      else out.unrelated++;
    }
  }
  return out;
}

// 기억하고 있는 인물 수(나 빼고, 살아 있는 기록이 하나라도 있는 사람). 홈과 장기 기억 화면이 같은 숫자를 보이게 한 곳에서 센다.
const isMe = (n) => ["{{user}}", "user", "유저"].includes(String(n ?? "").toLowerCase().replace(/\s+/g, ""));
export const castCount = (folder) => Object.values(folder?.people ?? {}).filter((p) => p && !p.orphan && !isMe(p.name) && (p.records ?? []).some((r) => !r.orphan)).length;
// 마지막 요청에 넣은 기억 수(상태 줄의 '기억 N건을 넣었어요'와 같은 값)
export const injectedCount = (last) => (last?.injected ? last.manifest?.recordIds?.length ?? 0 : 0);

// 상태 카드 한 줄: 마지막 요청이 있으면 시각 + 넣은 기억 수, 없으면 이유.
export function injectLine(last, hhmm, reasonText) {
  if (!last) return "아직 요청이 없었어요. 다음 응답부터 기억을 넣어요.";
  const n = last.manifest?.recordIds?.length ?? 0;
  if (last.injected) return `마지막 요청 ${hhmm} · 기억 ${n}건을 넣었어요`;
  return `마지막 요청 ${hhmm} · 넣지 않았어요${reasonText ? ` (${reasonText})` : ""}`;
}

// 최근 기록 n건(인물 이름·행동·턴·등급), 시각 역순. 기억 화면·기억 개요가 같이 쓴다.
export function recentOf(folder, n = 3) {
  const rows = [];
  for (const p of Object.values(folder?.people ?? {})) for (const r of p.records ?? []) if (!r.orphan) rows.push({ who: p.name, key: p.key ?? p.name, id: r.id, ms: r.at_ms ?? 0, at: r.at, act: r.act, g: r.g });   // 신고 #49: key·id로 최근 기록에서 바로 고친다
  return rows.sort((a, b) => b.ms - a.ms).slice(0, n);
}
