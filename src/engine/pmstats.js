// 유미(Provider Manager)가 스스로 남기는 '사용량 통계'에서 이번 답의 토큰을 읽는다(순수, 12-22 사용자 "유미 연결했을 때 아래에 정보 안 뜨는 경우가 아직도 있다").
// 유미의 훅은 기본으로 꺼져 있어, 사용자가 훅 탭에서 켜지 않으면 숫자가 오지 않는다(허브: 플러그인 연결의 못 읽은 턴 대부분). 그런데 유미는 답이 끝날 때마다
//   모델별 하루 합계를 플러그인 공용 저장소(getLocalPluginStorage, 원본 리스·리스바드·포켓리스 모두 같은 칸)에 적는다(기본 켜짐, 실물 1.21.0·1.22.3).
//   → 보내기 전 합계와 답이 끝난 뒤 합계의 차이 = 이번 요청의 숫자. 읽기만 하고 고치지 않는다. 글은 들어 있지 않다.
// 합계뿐이라 그 사이에 다른 요청이 같은 모델로 끼면 나눌 수 없다 → 그때는 추측하지 않고 모름.
export const PM_STATS_KEY = "pm_usage_stats", PM_SAVE_MS = 2000;   // 유미는 답이 끝나고 2초 뒤에 저장한다
const num = (v) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
// 저장된 값(gzip+base64 글, 예전엔 JSON 글) → 객체. 못 읽으면 null
export async function unpackStats(raw) {
  try {
    if (raw && typeof raw === "object") return raw.days ? raw : null;
    const s = String(raw ?? "").trim(); if (!s) return null;
    if (s[0] === "{") return JSON.parse(s);
    if (typeof DecompressionStream !== "function") return null;
    const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  } catch { return null; }
}
const FIELDS = { req: (r) => r.requests, err: (r) => r.errors, ipc: (r) => r.ipcRequests, batch: (r) => r.batchRequests, fresh: (r) => r.tokens?.uncachedInput, cached: (r) => r.tokens?.cacheRead,
  write: (r) => num(r.tokens?.cacheWrite5m) + num(r.tokens?.cacheWrite1h) + num(r.tokens?.cacheWriteOther), out: (r) => r.tokens?.billableOutput, ms: (r) => r.durationMsSum, cost: (r) => r.cost?.reported, costN: (r) => r.cost?.reportedRequests };
// 날짜·모델 줄로 편다. 최근 날짜 셋만(자정을 넘긴 답도 보게)
export function statRows(j) {
  const out = new Map(); if (!j?.days || typeof j.days !== "object") return out;
  for (const day of Object.keys(j.days).sort().slice(-3)) for (const [key, r] of Object.entries(j.days[day] ?? {})) {
    if (!r || typeof r !== "object" || key.startsWith("batch:")) continue;
    const x = { key, meta: j.meta?.[key] ?? {} }; for (const [k, f] of Object.entries(FIELDS)) x[k] = num(f(r)); out.set(`${day}|${key}`, x);
  }
  return out;
}
// 두 합계의 차이(늘어난 줄만). 앞 합계가 아예 없으면(유미가 처음 저장) 뒤 합계 전체가 차이
export function statDelta(before, after) {
  const a = statRows(before), sum = new Map();
  for (const [id, y] of statRows(after)) {
    const x = a.get(id), d = { key: y.key, meta: y.meta, everCached: y.cached + y.write > 0 }; for (const k of Object.keys(FIELDS)) d[k] = y[k] - (x?.[k] ?? 0);
    if (d.req <= 0) continue;
    const s = sum.get(y.key); if (!s) sum.set(y.key, d); else { for (const k of Object.keys(FIELDS)) s[k] += d[k]; s.everCached ||= d.everCached; }
  }
  return [...sum.values()];
}
const flat = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "");
// 차이 → 이번 답의 값. sentAt·doneAt: Dusk가 요청을 넘긴 시각·답이 화면에 다 온 시각. name: 리스가 답에 적은 모델 이름(알면)
//   본 답의 요청은 보낸 뒤 시작해 답이 끝날 때 끝난다 → 걸린 시간이 그 사이 시간과 맞는 줄만 본다(번역·요약 같은 짧은 보조 호출을 본 답으로 읽지 않게)
// 12-28 신고 #368: 늘어난 줄이 하나뿐이면 이름이 달라도 받아, 본 답변이 생각하느라 조용한 사이 먼저 끝난 짧은 보조 요청의 숫자가 상자에 적혔다
//   → size(이번에 보낸 글, 어림)와 이름을 함께 본다. 크기가 맞는 줄만 바로 받고, 하나만 어긋난 줄(글을 PDF로 바꿔 보냄·모델 그룹·막 바꾼 모델)은
//     유미가 본 답변까지 저장했을 시각이 지나도(late) 그 줄뿐일 때만 임시 값(doubt)으로 받는다. 둘 다 어긋나면 받지 않는다
export const fitsSize = (input, size) => !(size > 0) || (input >= size * 0.5 && input <= size * 2.5);
export function pickStat(list, { sentAt, doneAt, name = "", size = 0, late = false } = {}) {
  const span = doneAt - sentAt; if (!(span > 0)) return null;
  const rows = (Array.isArray(list) ? list : []).filter((d) => d.req - d.err === 1 && d.ipc === 0 && d.batch === 0 && d.fresh + d.cached + d.write > 0 && d.ms > 0 && d.ms <= span + 3000 && d.ms >= Math.min(span * 0.4, span - 3000));
  const want = flat(name), known = want.length >= 3, called = rows.filter((d) => [d.meta.name, d.meta.apiModelId].some((m) => { const f = flat(m); return f.length >= 2 && want.includes(f); })), sized = rows.filter((d) => fitsSize(d.fresh + d.cached + d.write, size));
  const only = (l) => (l.length === 1 ? l[0] : null), sure = only(known ? sized.filter((d) => called.includes(d)) : sized);
  const d = sure ?? (late ? only(sized.length ? sized : known ? called : rows) : null), doubt = !sure; if (!d) return null;
  const gem = /gemini/i.test(`${d.meta.provider ?? ""} ${d.meta.apiModelId ?? ""}`);
  return { model: String(d.meta.apiModelId || d.meta.name || "").slice(0, 120), startedAt: doneAt - d.ms, endedAt: doneAt, input: Math.round(d.fresh + d.cached + d.write), cached: Math.round(d.cached), write: Math.round(d.write), out: Math.round(d.out), ...(doubt ? { doubt } : {}),
    hasCache: gem || d.everCached,   // 합계만으로는 '0'과 '업체가 캐시 숫자를 안 줌'을 못 가른다 → 이 모델에서 캐시가 한 번도 안 잡혔으면 모름 쪽으로
    ...(d.costN === 1 && d.cost > 0 ? { cost: d.cost } : {}) };
}
