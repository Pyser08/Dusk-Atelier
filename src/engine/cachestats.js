// 캐시 결과 요약(순수, 12-12 사용자 결정): 버전·모델 종류·연결별로 턴 수와 토큰 합계만 낸다. 대화·봇·프롬프트 글, 키, 사용자가 지은 모델 이름은 넣지 않는다.
// 쓰는 곳: 동의한 사람의 하루 한 번 전송(data/hub.js) · 버그 신고 모아 보기(tools/cache-reports.mjs). 서버도 같은 이름만 받는다(server/dusk-hub/hub.cjs)
import { isGen4 } from "./cachemodel.js";
import { isGem3 } from "./gempdf.js";
import { UNREAD_WHY } from "./cacheview.js";
import { converted } from "./cachescore.js";
export const WARM_GAP = 5 * 60e3, MISS_PCT = 41;   // 12-17 사용자: 40% 이하는 깨짐(전엔 30 미만)
export function modelKind(m, gem = false) {   // gem: 요청·응답 모양이 Gemini(이름을 몰라도)
  const s = String(m ?? "").toLowerCase(); if (!s) return "unknown";
  if (/claude/.test(s)) return "claude"; if (/deepseek/.test(s)) return "deepseek"; if (/gemma/.test(s)) return "other";
  if (isGen4(s, gem)) return "gemini-4"; if (isGem3(s)) return "gemini-3"; if (/gemini/.test(s)) return "gemini"; if (/gpt|(^|[/\s:_-])o\d/.test(s)) return "gpt";
  return "other";
}
export function routeKind(host, plugin = false) {
  const s = String(host ?? "").toLowerCase(); if (!s) return plugin ? "plugin" : "unknown";
  if (/aiplatform\.googleapis\.com$/.test(s)) return "vertex"; if (/generativelanguage\.googleapis\.com$/.test(s)) return "google"; if (/(^|\.)openrouter\.ai$/.test(s)) return "openrouter";
  if (/(^|\.)githubcopilot\.com$/.test(s)) return "copilot"; if (/(^|\.)anthropic\.com$/.test(s)) return "anthropic"; if (/(^|\.)openai\.com$/.test(s)) return "openai";
  return "other";
}
// 캐시가 이어져야 정상인 턴: 세 번째 요청부터, 앞 턴과 5분 안, 5천 토큰 이상, 옛 대화를 자르거나 PDF로 보낸 턴이 아님
export const isWarm = (r) => !r.pdf && !converted(r) && !r.nf && !r.unread && r.n > 2 && !r.trim && r.gap > 0 && r.gap <= WARM_GAP && r.input >= 5000;
const num = (v) => Math.max(0, Math.round(Number(v) || 0)), sum = () => ({ t: 0, i: 0, c: 0 });
const add = (o, i, c) => { o.t++; o.i += i; o.c += c; };
// 12-13 자세한 항목(사용자 결정, 따로 동의한 사람만): x = { f: 캐싱 상태별 [이어져야 정상인 턴, 그중 깨진 턴], b: 그 턴들의 적중률 구간별 수[0~30·30~60·60~85·85+], y: 못 읽은 이유별 턴 수,
//   p: 앞 요청과 비교할 수 있었던 이어져야 정상인 턴 [턴 수, 입력 토큰, 이론상 캐시될 수 있던 토큰, 실제 캐시 토큰, 글이 75% 이상 같은데 깨진 턴], e: 평가에서 빠진 이유별 [턴, 30% 미만], z: 캐싱 엔진이 물러난 이유별 [턴, 30% 미만](한 턴에 여럿일 수 있음) }
export const FIT = ["append", "fit", "idle", "off"], UNREAD = ["plugin", "denied", "gone", "other"];
// append 이어붙이기까지 · fit 캐시 맞춤만 · idle 켰지만 이 턴엔 적용 안 됨 · off 꺼 둠
export const fitKind = (r) => (r.off ? "off" : r.append?.on ? "append" : r.moved ? "fit" : "idle");
export const unreadKind = (r) => Object.keys(UNREAD_WHY).find((k) => UNREAD_WHY[k] === r.why) ?? "other";
export const SKIP = ["pdf", "first", "trim", "long", "nogap", "small", "nofield"], BACK = ["fallback", "rest", "head", "lost", "blocks", "lore", "reset", "drop", "guard", "guarddrop", "stuck"];
export const skipKind = (r) => (r.nf ? "nofield" : r.pdf ? "pdf" : !(r.n > 2) ? "first" : r.trim ? "trim" : !(r.gap > 0) ? "nogap" : r.gap > WARM_GAP ? "long" : "small");
// fallback 효과가 없어 원래 순서로 · rest 오래 쉬어 새로 시작 · head 첫 대화가 바뀜 · lost 지난 말을 못 찾음 · blocks/lore 쌓인 글 한도 · reset 그 밖의 새로 시작 · drop 지난 턴 글을 뺌 · guard/guarddrop 안전장치가 글을 고침/뺌 · stuck 뒤쪽 지침을 못 옮김
export function backKinds(r) {
  const a = r.append ?? {}, w = String(a.why ?? ""), out = []; if (r.fb > 0) out.push("fallback");
  if (a.reset) out.push(/분 쉬어/.test(w) ? "rest" : /첫 대화가 바뀜/.test(w) ? "head" : /말을 못 찾음/.test(w) ? "lost" : /기억 글이 한도/.test(w) ? "blocks" : /로어북 글이 한도/.test(w) ? "lore" : "reset"); else if (/그 턴 글을 뺌/.test(w)) out.push("drop");
  if (a.guard) out.push("guard"); if (a.guardDrop) out.push("guarddrop"); if (a.postStuck) out.push("stuck"); return out;
}
// 2.5.0 이어져야 정상인 턴을 앞 요청과 떨어진 시간별로(1분 안 · 1~3분 · 3~5분): 자동 캐시가 5분보다 일찍 사라지는지 본다
export const GAP = ["s1", "s3", "s5"], gapKind = (ms) => (ms < 60e3 ? "s1" : ms < 180e3 ? "s3" : "s5");
const pair = (o, k, miss) => { const x = (o[k] ??= [0, 0]); x[0]++; if (miss) x[1]++; };
const band = (p) => (p < MISS_PCT ? 0 : p < 60 ? 1 : p < 85 ? 2 : 3);
// moreFrom: 자세한 항목을 붙일 기록의 시작 시각(null이면 안 붙인다)
// recs: [{ mv, model, route, vd(판정), n, gap, trim, pdf, unread, input, cached, append }]
// 반환 줄: t·i·c 전체 턴·입력·캐시 토큰 / w 이어져야 정상인 턴(m: 30% 미만) / v 그중 깨진 이유별 횟수 / r 지난 글을 되살린 턴 / d 모아서 한꺼번에 적용한 턴 / u 못 읽은 턴
export function cacheStats(recs, moreFrom = null) {
  const rows = new Map();
  for (const r of Array.isArray(recs) ? recs : []) {
    if (!r) continue;
    const mv = /^\d+(\.\d+){1,3}(\+\d+(\.\d+){1,3})?$/.test(String(r.mv ?? "")) ? String(r.mv) : "?", model = modelKind(r.model, r.gemini === true), route = r.route || "unknown", k = `${mv}|${model}|${route}`;
    let x = rows.get(k); if (!x) rows.set(k, x = { mv, model, route, ...sum(), w: { ...sum(), m: 0 }, v: {}, r: sum(), d: 0, u: 0 });
    const more = moreFrom !== null && (r.at ?? 0) > moreFrom ? (x.x ??= { f: {}, b: [0, 0, 0, 0], y: {}, p: [0, 0, 0, 0, 0], e: {}, z: {}, g: {} }) : null;
    if (r.unread) { x.u++; if (more) { const y = unreadKind(r); more.y[y] = (more.y[y] ?? 0) + 1; } continue; }
    const i = num(r.input), c = Math.min(i, num(r.cached)); if (!i) continue;
    add(x, i, c); if (r.append?.reviveDrop) x.d++;
    const miss = (c / i) * 100 < MISS_PCT; if (more) for (const k of backKinds(r)) pair(more.z, k, miss);
    if (!isWarm(r)) { if (more) pair(more.e, skipKind(r), miss); continue; }
    add(x.w, i, c); if ((r.append?.revive || r.append?.reviveAi) && !r.append.reviveDrop) add(x.r, i, c);
    if (more) {
      pair(more.f, fitKind(r), miss); more.b[band((c / i) * 100)]++; pair(more.g, gapKind(r.gap), miss);
      if (r.canTok != null) { const can = Math.min(i, num(r.canTok)), p = more.p; p[0]++; p[1] += i; p[2] += can; p[3] += c; if (miss && can >= i * 0.75) p[4]++; }
    }
    if (miss) { x.w.m++; const v = /^[a-z0-9]{1,12}$/.test(String(r.vd ?? "")) ? r.vd : "none"; x.v[v] = (x.v[v] ?? 0) + 1; }
  }
  return [...rows.values()].filter((x) => x.t || x.u).sort((a, b) => b.t - a.t);
}
