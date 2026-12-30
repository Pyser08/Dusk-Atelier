import { halfTier } from "./pricetier.js";
// 응답 비용(순수, 12-01): 요청 기록의 응답에서 토큰·OpenRouter 비용을 읽고, OpenRouter 모델 목록 가격으로 이번 응답 값과 캐시로 아낀 값을 낸다.
// 요청 글은 건드리지 않는다(표시만). 가격은 1토큰당 달러.
const nums = (s, k) => [...String(s ?? "").matchAll(new RegExp(`"${k}"\\s*:\\s*(-?\\d+(?:\\.\\d+)?(?:[eE]-?\\d+)?)`, "g"))].map((m) => Number(m[1]));
const last = (s, k) => { const a = nums(s, k); return a.length ? a.at(-1) : null; };

// 응답 → { out, think, cacheWrite, cost, outHasThink }. outHasThink: 출력 토큰에 생각이 이미 들어 있나(OpenAI·OpenRouter·Anthropic) — Gemini는 따로
export function usageExtra(res) {
  const s = String(res ?? "");
  if (/"candidatesTokenCount"|"promptTokenCount"/.test(s)) return { out: last(s, "candidatesTokenCount"), think: last(s, "thoughtsTokenCount"), cacheWrite: 0, cost: null, outHasThink: false };
  // 구글 Interactions API(Deferred는 이 길로만 쓴다): 생각 토큰은 출력과 따로 적힌다(문서 예시 합계 7 + 23 + 49 = 79)
  if (/"total_(?:input|output)_tokens"/.test(s)) return { out: last(s, "total_output_tokens"), think: last(s, "total_thought_tokens"), cacheWrite: 0, cost: null, outHasThink: false };
  const out = last(s, "completion_tokens") ?? last(s, "output_tokens");
  const think = last(s, "reasoning_tokens");
  const cacheWrite = last(s, "cache_creation_input_tokens") ?? last(s, "cache_write_tokens") ?? 0;
  const c = /"usage"\s*:/.test(s) ? last(s, "cost") : null;   // OpenRouter usage.cost(달러)
  return { out, think, cacheWrite, cost: Number.isFinite(c) && c >= 0 ? c : null, outHasThink: true };
}

// OpenRouter /api/v1/models 응답 → { id: [prompt, completion, cacheRead|null, cacheWrite|null] }
export function compactPrices(json) {
  const out = {};
  for (const m of json?.data ?? []) {
    const p = m?.pricing, f = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null; };
    if (!m?.id || !p) continue;
    const pr = f(p.prompt), co = f(p.completion); if (pr == null || co == null) continue;
    const cr = f(p.input_cache_read), cw = f(p.input_cache_write);
    out[m.id] = [pr, co, cr ? cr : null, cw ? cw : null];
  }
  return out;
}
// 모델 이름 맞추기: 앞의 'models/'·'제공자/' 떼고, 날짜(-20250929)·'-latest' 빼고, 점과 줄표를 같게
// 신고 #109: Bedrock(us.anthropic.claude-…-20250929-v1:0)·Vertex(claude-…@20250929) 모양도 같은 모델로
const norm = (s) => String(s ?? "").toLowerCase().replace(/^models\//, "").replace(/^(?:(?:us|eu|apac|global|jp|au)\.)?(?:anthropic|meta|amazon|mistral|cohere|deepseek|qwen|openai)\./, "").replace(/[:@].*$/, "").replace(/-v\d+$/, "").replace(/-(?:\d{8}|latest)$/, "").replace(/[._]/g, "-");
const tail = (id) => norm(String(id).split("/").pop());
export function priceFor(prices, model) {
  if (!prices || !model) return null;
  const pick = (id) => { const v = prices[id]; return v ? { id, prompt: v[0], completion: v[1], cacheRead: v[2], cacheWrite: v[3] } : null; };
  if (prices[model]) return pick(model);
  const want = tail(model);
  const hits = Object.keys(prices).filter((id) => tail(id) === want);
  return hits.length ? pick(hits.sort((a, b) => a.length - b.length)[0]) : null;
}

// r: { input, cached, cacheWrite, out, think, outHasThink, cost }. 가격을 모르면 null.
// reported: OpenRouter가 알려 준 실제 값이면 true(합계는 그 값). saved: 캐시 읽기 가격을 모르면 null.
// 12-18 신고 #269: 플렉스(Gemini·Vertex·OpenAI 'flex' 등급)는 표준가의 절반이다(유미 가격표와 같다). 가격표(OpenRouter)에는 플렉스 값이 없어 표준가로 보였다
export const FLEX_RATE = 0.5;
export const isFlex = (tier) => /flex/i.test(String(tier ?? ""));
export function costOf(r, price) {
  if (!price && !Number.isFinite(r?.cost)) return null;
  const P0 = price ?? { prompt: null, completion: null, cacheRead: null, cacheWrite: null }, half = halfTier(r?.tier), fx = half ? FLEX_RATE : 1;
  const P = fx === 1 ? P0 : { ...P0, prompt: P0.prompt != null ? P0.prompt * fx : null, completion: P0.completion != null ? P0.completion * fx : null, cacheRead: P0.cacheRead != null ? P0.cacheRead * fx : null, cacheWrite: P0.cacheWrite != null ? P0.cacheWrite * fx : null };
  const input = Number(r?.input) || 0, cached = Number(r?.cached) || 0, cw = Number(r?.cacheWrite) || 0;
  const plain = Math.max(0, input - cached - cw), outTok = (Number(r?.out) || 0) + (r?.outHasThink ? 0 : Number(r?.think) || 0);
  const est = P.prompt != null ? {
    input: plain * P.prompt + cached * (P.cacheRead ?? P.prompt) + cw * (P.cacheWrite ?? P.prompt),
    output: outTok * P.completion,
  } : { input: null, output: null };
  const sum = est.input != null ? est.input + est.output : null;
  // 2.4.1: 캐시 쓰기(앤트로픽 등은 입력값의 1.25배)로 더 낸 값을 빼야 진짜 아낀 값이다. 읽기가 적고 쓰기가 많으면 음수(더 냄).
  const saved = P.prompt != null && P.cacheRead != null ? cached * (P.prompt - P.cacheRead) - cw * ((P.cacheWrite ?? P.prompt) - P.prompt) : null;
  const reported = Number.isFinite(r?.cost);
  // 12-09 신고 #120: 실제 값(OpenRouter)이 있는데 내역은 가격표 어림이라 합이 안 맞았다(내부 이름 gemini-4-hydrogen 등은 가격표가 틀리기 쉬움)
  // → 내역·아낀 값을 실제 합계에 맞춰 같은 비율로 줄이거나 늘린다(비율은 가격표, 합계는 실제)
  const f = reported && sum > 0 ? r.cost / sum : 1;
  return { input: est.input != null ? est.input * f : null, output: est.output != null ? est.output * f : null, total: reported ? r.cost : sum, estimate: sum, saved: saved != null ? saved * f : null, reported, model: P.id ?? null, outTok, ...(fx !== 1 ? { [half]: true } : {}) };
}
export function money(v) {
  if (!Number.isFinite(v)) return "-";
  return v >= 0.1 ? `$${v.toFixed(2)}` : v >= 0.001 ? `$${(v + 1e-12).toFixed(4)}` : `$${v.toPrecision(2)}`;
}
