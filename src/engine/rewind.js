// 12-26 되감기: 서버에는 직전 요청뿐 아니라 그보다 앞서 보낸 요청들의 캐시도 한동안 남아 있다(허브 깨짐 기록에서 직전 요청과는 6천 토큰만 같은데 앞앞 요청만큼인 2만 7천 토큰이 걸린 식으로 14건).
// 예전엔 내 말을 고치거나 지우거나 앞으로 되돌아간 턴, 쌓인 글이 한도를 넘은 턴에 통째로 새로 시작했다(캐시 0)
//   → 지금 채팅과 온전히 맞는 가장 가까운 예전 요청을 골라 거기서부터 이어 붙인다. 그 요청에 없던 글(고친 말 뒤의 대화·이번 기억)만 새로 보낸다.
//   고치거나 지운 말은 그 요청에 처음부터 없던 것이라 남지 않는다(자동 맞춤이 그 요청을 '직전 요청'으로 보고 똑같은 검사를 다시 한다)
// 순수 함수. 보낸 요청의 모양은 자동 맞춤 상태(engine/autofit.js S)를 그대로 베껴 둔다 — 글은 같은 문자열을 함께 가리켜 메모리가 거의 늘지 않는다
export const SNAP_MAX = 14, SNAP_MS = 24 * 3600e3, SNAP_NEAR = 6, SNAP_SAVE = 4;   // SNAP_MS: 12-26 60분 → 24시간(캐시가 60분보다 오래 남는다, engine/cachelearn.js coldOdds). 오래된 것일수록 걸릴 확률을 낮게 본다(data/gemtail.js backable). 가까운 6개는 모두, 그 앞은 띄엄띄엄. SNAP_SAVE: 새로고침에 대비해 저장하는 수
export const CAP_SHARE = 0.6, CAP_MOST = 0.85;   // 한도를 넘어 되감을 때 쌓인 글이 한도의 CAP_MOST 아래로 내려가야 한다(바로 다음 턴에 또 넘지 않게). CAP_SHARE: 자동 맞춤이 고른 곳
export const REWIND_BIAS = 1.15;   // 되감기가 새로 시작보다 이만큼까지 비싸도 되감는다(깨지지 않는 쪽으로 조금 기운다)
export const MISS_TAX = 1.3;   // 안 걸릴 위험은 조금 더 비싸게 친다 — 값이 비슷하면 12시간 전 요청보다 방금 전 요청으로 돌아간다(모의 111번: 0.35짜리를 0.88짜리보다 4% 싸다고 골라 세 번 모두 깨졌다)
/** 한 턴 평균 비용(글자 단위, 입력 1 · 캐시 읽기 0.1). n·cl 되감은 뒤 쌓인 글·로어북 칸, g·gc 한 턴에 늘어나는 양, fresh 이번 턴에 새로 보내는 글, all 전체, p 그 요청의 캐시가 남아 있을 확률 */
export function perTurn({ cap, cellCap, g, gc, n, cl, fresh, all, p }) {
  const turns = Math.max(1, Math.min(g > 0 ? (cap - n) / g : 60, gc > 0 ? (cellCap - cl) / gc : 60, 60)), now = 0.9 * (p * Math.min(fresh, all) + (1 - p) * all * MISS_TAX);
  return now / turns + 0.1 * (n + cl + ((g + gc) * turns) / 2);
}
/** 오래 쉰 턴에 쓰는 셈: 앞으로 REST_AHEAD턴 동안의 총비용. 허브에서 통째로 다시 시작하게 되는 일(쉼·자르기·한도)이 열 턴에 한 번쯤이라 그만큼만 내다본다. 그 안에 한도를 넘을 몫만큼은 다시 시작하는 값을 더한다 */
export const REST_AHEAD = 10;
export function ahead({ cap, cellCap, g, gc, n, cl, fresh, all, p, base }) {
  const T = REST_AHEAD, over = (x, d, most) => (d > 0 ? Math.max(0, Math.min(1, (x + d * T - most) / (d * T))) : 0);
  return 0.9 * (p * Math.min(fresh, all) + (1 - p) * all) + 0.1 * (n + cl) * T + 0.9 * base * Math.max(over(n, g, cap), over(cl, gc, cellCap));
}
/** 오래 쉰 턴에 이어 보낼지(true) 새로 시작할지(false). p 직전 요청의 캐시가 남았을 확률, pile 더 얹혀 있는 글, sent 직전 요청 전체(토큰), backs 돌아갈 수 있는 앞 요청 [{ p, pile, sent }]. 새로 시작이 가장 쌀 때만 비운다 */
export function worthKeeping({ p, pile, sent, backs = [] }) {
  if (!(p > 0) || !(sent > 0) || !(pile >= 0)) return false; const base = Math.max(1, sent - pile), f = base * 0.08;   // f: 이번 턴에 어차피 새로 보내는 글(어림)
  const price = (q, n, fresh) => 0.9 * (q * Math.min(fresh, base + n) + (1 - q) * (base + n)) + 0.1 * n * REST_AHEAD;
  return [price(p, pile, f), ...backs.map((b) => price(b.p, b.pile, f + Math.max(0, base - (b.sent - b.pile))))].some((c) => c <= 0.9 * base);
}
const text = (m) => (typeof m?.content === "string" ? m.content : ""), tok = (t) => { let n = 0; for (const c of t) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };
const keyRole = (m) => (m.role === "system" ? "user" : m.role);   // 견줄 때는 system·user를 가리지 않는다(autofit keyCell과 같다)
/** 자동 맞춤 상태를 베낀다. 칸은 새로 만들고(원문 지문이 나중에 바뀐다) 글은 함께 가리킨다 */
export const cloneFit = (S) => ({ ...S, prev: S.prev ? S.prev.map((m) => ({ ...m })) : null, sent: new Set(S.sent), carry: new Set(S.carry ?? []), gone: new Set(S.gone ?? []), repl: new Map(S.repl ?? []), rules: [...(S.rules ?? [])] });
/** 앞서 보낸 요청 P 가운데 이번 요청 out과 이어지지 않는 끝부분(토큰 어림) */
export function leftOf(P, out) {
  let i = 0; while (i < P.length && i < out.length && keyRole(P[i]) === keyRole(out[i]) && text(P[i]) === text(out[i])) i++;
  if (i >= P.length) return 0; let k = 0; const a = text(P[i]), b = i < out.length && keyRole(P[i]) === keyRole(out[i]) ? text(out[i]) : ""; while (k < a.length && k < b.length && a[k] === b[k]) k++;
  return tok(a.slice(k)) + P.slice(i + 1).reduce((n, m) => n + tok(text(m)) + 4, 0);
}
/** 방금 보낸 요청을 적어 둔다. 같은 턴을 똑같이 다시 보냈으면 시각만 새로 한다. 오래된 것은 띄엄띄엄 남긴다 */
export function addSnap(l, S, { at, key = "", pile = null }) {   // pile: [그 요청에 더 얹혀 있던 글, 전체](토큰)
  const last = l.at(-1); if (last && last.S.prev.length === S.prev.length && !leftOf(last.S.prev, S.prev) && !leftOf(S.prev, last.S.prev)) l.pop();
  l.push({ at, key, pile, S: cloneFit(S) }); while (l.length && at - l[0].at > SNAP_MS) l.shift();
  while (l.length > SNAP_MAX) { const old = l.slice(0, -SNAP_NEAR); let k = 1, best = Infinity; for (let i = 1; i < old.length; i++) { const gap = old[i].at - old[i - 1].at; if (gap < best) { best = gap; k = i; } } l.splice(old.length > 1 ? k : 0, 1); }   // 가장 촘촘한 곳부터 솎는다
  return l;
}
/** 그 요청에 실린 대화가 지금 채팅에 모두 그대로 있나. print(id): 채팅 원문 지문(숨기거나 지운 말은 null) */
export const snapAlive = (snap, print) => snap.S.prev.every((m) => { if (!m.memo || m.role === "system" || m.memo === "dusk-lore") return true; const now = print(m.memo); return now != null && (m.raw == null || m.raw === now); });
// 저장: 글은 지금 상태(prev)의 앞부분과 거의 같으므로 같은 칸 수만 적고 나머지 칸만 싣는다
export function sharedCells(P, prev) { let n = 0; while (n < P.length && n < prev.length && P[n].role === prev[n].role && P[n].content === prev[n].content && P[n].memo === prev[n].memo && P[n].raw === prev[n].raw) n++; return n; }
/** 저장할 몇 개: 가장 최근 둘과, 그 앞에서 고르게 */
export function toSave(l) { if (l.length <= SNAP_SAVE) return [...l]; const near = l.slice(-2), old = l.slice(0, -2), want = SNAP_SAVE - near.length; return [...Array.from({ length: want }, (_, i) => old[Math.floor(((i + 0.5) * old.length) / want)]), ...near]; }
