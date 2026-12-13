// 캐시 결과 요약(순수, 12-12 사용자 결정): 버전·모델 종류·연결별로 턴 수와 토큰 합계만 낸다. 대화·봇·프롬프트 글, 키, 사용자가 지은 모델 이름은 넣지 않는다.
// 쓰는 곳: 동의한 사람의 하루 한 번 전송(data/hub.js) · 버그 신고 모아 보기(tools/cache-reports.mjs). 서버도 같은 이름만 받는다(server/dusk-hub/hub.cjs)
import { isGen4 } from "./appendledger.js";
import { isGem3 } from "./gempdf.js";
export const WARM_GAP = 5 * 60e3, MISS_PCT = 30;
export function modelKind(m) {
  const s = String(m ?? "").toLowerCase(); if (!s) return "unknown";
  if (/claude/.test(s)) return "claude"; if (/deepseek/.test(s)) return "deepseek"; if (/gemma/.test(s)) return "other";
  if (isGen4(s)) return "gemini-4"; if (isGem3(s)) return "gemini-3"; if (/gemini/.test(s)) return "gemini"; if (/gpt|(^|[/\s:_-])o\d/.test(s)) return "gpt";
  return "other";
}
export function routeKind(host, plugin = false) {
  const s = String(host ?? "").toLowerCase(); if (!s) return plugin ? "plugin" : "unknown";
  if (/aiplatform\.googleapis\.com$/.test(s)) return "vertex"; if (/generativelanguage\.googleapis\.com$/.test(s)) return "google"; if (/(^|\.)openrouter\.ai$/.test(s)) return "openrouter";
  if (/(^|\.)githubcopilot\.com$/.test(s)) return "copilot"; if (/(^|\.)anthropic\.com$/.test(s)) return "anthropic"; if (/(^|\.)openai\.com$/.test(s)) return "openai";
  return "other";
}
// 캐시가 이어져야 정상인 턴: 세 번째 요청부터, 앞 턴과 5분 안, 5천 토큰 이상, 옛 대화를 자르거나 PDF로 보낸 턴이 아님
export const isWarm = (r) => !r.pdf && !r.unread && r.n > 2 && !r.trim && r.gap > 0 && r.gap <= WARM_GAP && r.input >= 5000;
const num = (v) => Math.max(0, Math.round(Number(v) || 0)), sum = () => ({ t: 0, i: 0, c: 0 });
const add = (o, i, c) => { o.t++; o.i += i; o.c += c; };
// recs: [{ mv, model, route, vd(판정), n, gap, trim, pdf, unread, input, cached, append }]
// 반환 줄: t·i·c 전체 턴·입력·캐시 토큰 / w 이어져야 정상인 턴(m: 30% 미만) / v 그중 깨진 이유별 횟수 / r 지난 글을 되살린 턴 / d 모아서 한꺼번에 적용한 턴 / u 못 읽은 턴
export function cacheStats(recs) {
  const rows = new Map();
  for (const r of Array.isArray(recs) ? recs : []) {
    if (!r) continue;
    const mv = /^\d+(\.\d+){1,3}(\+\d+(\.\d+){1,3})?$/.test(String(r.mv ?? "")) ? String(r.mv) : "?", model = modelKind(r.model), route = r.route || "unknown", k = `${mv}|${model}|${route}`;
    let x = rows.get(k); if (!x) rows.set(k, x = { mv, model, route, ...sum(), w: { ...sum(), m: 0 }, v: {}, r: sum(), d: 0, u: 0 });
    if (r.unread) { x.u++; continue; }
    const i = num(r.input), c = Math.min(i, num(r.cached)); if (!i) continue;
    add(x, i, c); if (r.append?.reviveDrop) x.d++;
    if (!isWarm(r)) continue;
    add(x.w, i, c); if ((r.append?.revive || r.append?.reviveAi) && !r.append.reviveDrop) add(x.r, i, c);
    if ((c / i) * 100 < MISS_PCT) { x.w.m++; const v = /^[a-z0-9]{1,12}$/.test(String(r.vd ?? "")) ? r.vd : "none"; x.v[v] = (x.v[v] ?? 0) + 1; }
  }
  return [...rows.values()].filter((x) => x.t || x.u).sort((a, b) => b.t - a.t);
}
