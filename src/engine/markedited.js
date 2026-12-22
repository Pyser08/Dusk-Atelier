// 신고 #320-6: 예전 화면이 '고침' 표시를 다른 이름(manual, 잠금+고친 시각)으로 남겨 정리·망각·등급 다시 매기기가 직접 고친 기록을 지울 수 있었다 → 읽을 때 user로 맞춘다
export function markEdited(folder) {
  for (const p of Object.values(folder?.people ?? {})) for (const r of p?.records ?? []) if (r && !r.user && (r.manual === true || (r.lock && r.edited_ms))) r.user = true;
  return folder;
}
