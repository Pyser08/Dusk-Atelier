// 프로바이더 사용량 훅 (12-14, 사용자 결정): 유미·마루 같은 프로바이더 플러그인이 요청을 끝낼 때마다 실제 모델·토큰을 리스 플러그인 채널로 보내 준다.
// 플러그인 프로바이더 요청은 리스 요청 기록에 안 남아 캐시 상자가 비었다. 표시에만 쓰고 보내는 요청은 바꾸지 않는다. 규격: docs/interop/provider-usage.md
// 본체가 받아(data/providerhook.js) globalThis에 두고, 캐싱·장기기억 애드온이 읽는다. 이 파일은 애드온이 저마다 품는다(tools/build-addons.mjs PRIVATE)
export const USAGE_CHANNEL = "provider-usage";
// 서로 메시지를 주고받게 허락할 플러그인(상대의 //@name 그대로). 헤더 //@allowed-ipc도 여기서 만든다(tools/build.mjs). 상대 헤더에도 dusk_atelier가 있어야 리스가 전달한다
// 12-16 유미(Provider Manager)는 자기 규격(hook-ipc 메타데이터 훅)으로 보낸다 → data/providerhook.js가 등록하고 받은 값을 같은 장부에 넣는다.
//   리스 v2026.4.181 이하는 받는 쪽 검사 버그로 자기 이름도 넣어야 IPC가 된다(유미 안내)
export const PM_NAME = "provider-manager", SELF_NAME = "dusk_atelier";
// 12-19 컵케이크 프로바이더 매니저(CPM): 자기 규격(cpm:metadata-subscribe 구독 → cpm:request-metadata 알림)으로 보낸다 → data/providerhook.js startCpmHook. CPM 쪽 허용 목록에는 이미 dusk_atelier가 있다
export const CPM_NAME = "Cupcake_Provider_Manager";
// "*": RisuNest에서 모든 플러그인(연동 스니펫을 붙인 플러그인)과 채널로 주고받기 — 리스는 이 글자를 이름으로 보지 않아 영향 없음. 받는 쪽은 저마다 보낸 이를 따로 거른다
export const IPC_PLUGINS = ["maru-provider-hub", PM_NAME, CPM_NAME, SELF_NAME, "*"];
const num = (o, ...ks) => { for (const k of ks) { const v = o?.[k]; if (typeof v === "number" && Number.isFinite(v) && v >= 0) return v; } return null; };
// 유미 메타데이터 이벤트(hooks/metadata params) → 장부 한 줄. 메인 채팅 요청만 본 답변(mode "model")으로 둔다. 모양이 틀리면 null
//   usage 칸 이름은 IPC 가이드 9.5를 따르되, 받는 이름이 달라도 읽히게 흔한 이름을 함께 본다. 캐시 읽음이 입력에 안 들어간 셈법(입력 < 캐시)이면 더해 전체 입력으로
export function usageFromPm(ev) {
  if (!ev || typeof ev !== "object") return null; const md = ev.metadata ?? {}, all = md.usage ?? {}, u = (Array.isArray(md.turns) && md.turns.length > 1 && md.turns[0]?.usage) || all;   // 2.5.6 도구를 쓴 답은 usage가 여러 요청의 합 → 입력·캐시는 첫 요청 값(turns[0])만 뜻이 있다
  const startedAt = Number(md.startedAt), dur = Number(md.durationMs);
  let input = num(u, "inputTokens", "promptTokens", "input_tokens", "prompt_tokens", "input");
  let cached = num(u, "cachedInputTokens", "cachedTokens", "cacheReadTokens", "cacheReadInputTokens", "cache_read_input_tokens", "cached_tokens", "cacheRead");
  const write = num(u, "cacheWriteTokens", "cacheCreationTokens", "cacheCreationInputTokens", "cache_creation_input_tokens", "cacheWrite");
  // 신고 #304: 구글이 캐시 칸을 안 주면(캐시 0) 유미는 cacheRead를 빼고 uncachedInput만 보낸다 → 그때만 입력 − 새 입력 − 캐시 쓰기로 읽는다(못 읽음 대신 0%)
  const uncached = num(u, "uncachedInput", "uncachedInputTokens", "uncached_input_tokens");
  if (cached == null && input != null && uncached != null && uncached <= input) cached = Math.max(0, input - uncached - (write ?? 0));
  const out = num(all, "outputTokens", "completionTokens", "output_tokens", "completion_tokens", "output");
  if (input != null && cached != null && input < cached) input += cached + (write ?? 0);
  // 12-18 신고 #269: 요금 등급(플렉스)과 유미가 계산한 값 — 칸 이름이 버전마다 달라 흔한 이름을 함께 본다
  const tier = [md.pricing?.serviceTier, md.pricing?.pricingTier, md.serviceTier, md.pricingTier, u.pricingTier, u.serviceTier, ev.serviceTier].find((v) => typeof v === "string" && v.trim()) ?? "";
  const costUsd = num(u, "costUsd", "cost") ?? num(md, "costUsd") ?? num(md.pricing ?? {}, "costUsd") ?? (md.cost?.tier === "reported" ? num(md.cost, "usd") : null);   // 2.5.6 유미 1.22.3: 제공사가 직접 알려 준 값(reported)만. 유미가 어림한 값은 안 쓴다
  // 신고 #234: attemptIndex는 유미의 재시도 번호(429·서버 오류 뒤 다시 보냄)다. 도구 단계로 읽어 재시도 끝에 성공한 요청 값을 버렸다 → 단계는 1, 재시도 번호는 따로
  return cleanUsage({ requestId: ev.requestId, step: 1, attempt: Math.max(0, Number(md.attemptIndex) || 0), startedAt, endedAt: Number.isFinite(dur) ? startedAt + dur : undefined,
    mode: ev.kind === "main" ? "model" : `${String(ev.kind || "other").slice(0, 12)}:${String(ev.mode || "").slice(0, 16)}`, model: md.model?.modelId || md.model?.name || md.model?.id || "", conf: md.model?.id,   // conf: 유미의 모델 설정 번호. 같은 모델이라도 설정마다 키·주소가 다를 수 있다(모델 그룹이 돌아가며 고르는 것도 보인다)
    ok: ev.outcome?.status === "success", inputTokens: input ?? undefined, cachedTokens: cached ?? undefined, cacheWriteTokens: write ?? undefined, outputTokens: out ?? undefined, serviceTier: tier || undefined, costUsd: costUsd ?? undefined }, PM_NAME);
}
// CPM 요청 정보 알림(v 1) → 장부 한 줄. 메인 채팅(kind "main")만 본 답변으로. 답으로 안 쓴 동시 보조 요청(selected false)은 버린다
//   usage.input은 캐시 읽기·쓰기를 포함한 전체 입력, 제공 업체가 안 알려 준 칸은 빠져 온다(모르는 값 → null, 추측 안 함).
//   추론 토큰은 output과 따로 온다 → 핑 '출력 과다' 판정이 추론까지 보게 더한다. 비용은 cost.usd(모르면 { unknown: true })
export function usageFromCpm(ev) {
  if (!ev || typeof ev !== "object" || ev.v !== 1 || ev.selected === false) return null;
  const u = ev.usage && typeof ev.usage === "object" ? ev.usage : {}, startedAt = Number(ev.startedAt), dur = Number(ev.durationMs);
  const out = num(u, "output"), reason = num(u, "reasoning");
  return cleanUsage({ requestId: ev.requestId, step: 1, startedAt, endedAt: ev.durationKind !== "ttfb" && Number.isFinite(dur) && dur >= 0 ? startedAt + dur : undefined,
    mode: ev.kind === "main" ? "model" : `${String(ev.kind || "other").slice(0, 12)}:${String(ev.slot || "").slice(0, 16)}`, model: ev.model?.apiModelId || ev.model?.id || ev.model?.name || "",
    ok: ev.status === "success", inputTokens: num(u, "input") ?? undefined, cachedTokens: num(u, "cacheRead") ?? undefined, cacheWriteTokens: num(u, "cacheWrite") ?? undefined,
    outputTokens: out != null || reason != null ? (out ?? 0) + (reason ?? 0) : undefined, serviceTier: typeof ev.serviceTier === "string" ? ev.serviceTier : undefined,
    costUsd: num(ev.cost ?? {}, "usd") ?? undefined }, CPM_NAME);
}
const KEEP = 60, NEAR = 15e3;   // NEAR: Dusk가 요청을 넘긴 뒤 프로바이더가 보내기까지
const tok = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e9 ? Math.round(v) : null);
const str = (v, n) => String(v ?? "").replace(/[<>&"'`\u0000-\u001f]/g, "").trim().slice(0, n);
// 받은 값 → 쓸 칸만. 모양이 틀리면 null (모르는 칸·글은 버린다)
export function cleanUsage(m, sender = "") {
  if (!m || typeof m !== "object" || Array.isArray(m)) return null;
  const startedAt = tok2(m.startedAt), endedAt = tok2(m.endedAt), requestId = str(m.requestId, 80), mode = str(m.mode, 30);
  if (!requestId || !mode || startedAt == null) return null;
  return { sender: str(sender, 80), requestId, step: Math.max(1, tok(m.step) ?? 1), attempt: Math.min(99, tok(m.attempt) ?? 0), startedAt, endedAt: endedAt != null && endedAt >= startedAt ? endedAt : null, mode, model: str(m.model, 120), ok: m.ok !== false,
    input: tok(m.inputTokens), cached: tok(m.cachedTokens), write: tok(m.cacheWriteTokens), out: tok(m.outputTokens),
    ...(str(m.serviceTier, 20) ? { tier: str(m.serviceTier, 20) } : {}), ...(typeof m.conf === "string" && str(m.conf, 60) ? { conf: str(m.conf, 60) } : {}), ...(typeof m.costUsd === "number" && Number.isFinite(m.costUsd) && m.costUsd >= 0 && m.costUsd < 1e4 ? { cost: m.costUsd } : {}) };
}
const tok2 = (v) => (typeof v === "number" && Number.isFinite(v) && v > 1e12 && v < 1e14 ? v : null);   // 밀리초 시각
const book = () => (globalThis.__duskProviderUsage ??= []);
export const usageSeen = () => book().length > 0;
export const mainSeen = () => book().some((u) => u.mode === "model" && u.ok);   // 12-28 본 답변 알림을 받은 적이 있다 = 이번 것도 곧 온다
export function noteUsage(u) {
  if (!u) return; const l = book(), i = l.findIndex((x) => x.sender === u.sender && x.requestId === u.requestId && x.step === u.step && (x.attempt ?? 0) === (u.attempt ?? 0));
  if (i >= 0) l.splice(i, 1); l.push(u); if (l.length > KEEP) l.splice(0, l.length - KEEP);
  for (const f of globalThis.__duskUsageNews ?? []) { try { f(u); } catch { /* 표시만 */ } }   // 12-22 늦게 온 숫자로 상자를 바꾸게
}
// since(Dusk가 요청을 넘긴 시각)에 나간 채팅 본 답변의 값. 어느 요청인지 가릴 수 없거나 캐시 값을 모르면 null(추측하지 않는다)
// near: 요청을 넘긴 뒤 이만큼 안에 시작한 것만. doneAt: 답이 화면에 다 온 시각(알면) — 아래 표식 없는 요청을 가릴 때만 쓴다
export function pickUsage(since, until = Infinity, { near = NEAR, doneAt = 0, firstAt = 0, size = 0, model = "" } = {}) {
  // 신고 #234: 재시도는 첫 시도보다 한참 뒤에 시작한다(429 대기) → 같은 요청의 첫 시도 시각으로 범위를 본다
  const first = new Map(); for (const u of book()) { const k = `${u.sender}\u0001${u.requestId}`, f = first.get(k); if (f == null || u.startedAt < f) first.set(k, u.startedAt); }
  const t0 = (u) => first.get(`${u.sender}\u0001${u.requestId}`) ?? u.startedAt;
  const l = book().filter((u) => u.mode === "model" && u.ok && t0(u) >= since && u.startedAt < until && t0(u) - since <= near).sort((a, b) => t0(a) - t0(b) || a.step - b.step || (a.attempt ?? 0) - (b.attempt ?? 0));
  const u = l[0] ?? unmarked(since, until, near, { doneAt, firstAt, size, model }) ?? stoppedOne(since, until, doneAt); if (!u || u.step !== 1) return null;   // 도구를 쓴 턴은 첫 요청 값만 뜻이 있다
  if (l.some((x) => x !== u && (x.sender !== u.sender || x.requestId !== u.requestId) && x.startedAt < (u.endedAt ?? Infinity))) return null;   // 겹쳐 나간 다른 본 답변
  return u.input > 0 && u.cached != null && u.cached <= u.input ? u : null;
}

// 12-23 이 사이에 나간 본 답변 요청 수(핑 하나에 프로바이더가 되풀이해 보냈는지)
export const usageCount = (since, until) => book().filter((u) => u.mode === "model" && u.startedAt >= since && u.startedAt <= until).length;
// 2.5.6 유미는 대화 말에 붙은 리스 표식(memo)으로 본 답변을 가린다. 다른 플러그인·트리거가 글을 다시 만들며 표식을 지우면 본 답변도 '보조'로 온다(실물 1.22.3 확인)
//   → 본 답변이 하나도 없고, 이번 답이 끝난 때에 맞춰 끝난 유미 요청이 딱 하나일 때만 그것으로 본다. 둘 이상이면 모름(추측 안 함)
const FIT_MS = 5000;
// 12-23 신고 #323-2: 답이 이어지는 도중에 끝난 보조 요청이 딱 하나면 그것을 본 답변으로 봤다 → 우리가 보낸 글의 크기(size, 어림)와 크게 다르거나, 이번 답을 만든 모델(model)과 이름이 다르면 쓰지 않는다
const sameModel = (a, b) => { const k = (t) => String(t ?? "").toLowerCase().split(/:::|\//).at(-1).replace(/[^a-z0-9]+/g, ""); const x = k(a), y = k(b); return !x || !y || x.includes(y) || y.includes(x); };
function unmarked(since, until, near, { doneAt, firstAt, size, model }) {
  if (!(doneAt > since)) return null;
  const l = book().filter((u) => u.sender === PM_NAME && u.mode.startsWith("auxiliary:") && u.ok && u.endedAt != null && u.startedAt >= since && u.startedAt < Math.min(until, doneAt) && u.startedAt - since <= near && u.endedAt >= doneAt - FIT_MS && u.endedAt <= doneAt + FIT_MS);
  const u = l.length === 1 ? l[0] : null; if (!u || (firstAt > 0 && u.startedAt > firstAt)) return null;   // 첫 글자가 나온 뒤에 시작한 요청은 본 답변일 수 없다
  return (size > 0 && !(u.input >= size * 0.5 && u.input <= size * 2.5)) || !sameModel(u.model, model) ? null : u;
}
// 12-22 사용자가 답을 멈추면 유미는 '취소'로 알린다. 그때까지의 숫자가 와 있고 답이 멈춘 때와 맞으면 그 값을 보여 준다(하나뿐일 때만)
function stoppedOne(since, until, doneAt) {
  if (!(doneAt > since)) return null;
  const l = book().filter((u) => u.mode === "model" && !u.ok && u.input > 0 && u.startedAt >= since && u.startedAt < Math.min(until, doneAt) && u.endedAt != null && Math.abs(u.endedAt - doneAt) <= FIT_MS);
  return l.length === 1 ? l[0] : null;
}
// 이번 요청에 대해 유미가 무엇을 보냈나(못 읽은 까닭 안내용): "none" 아무것도 · "empty" 본 답변 알림은 왔는데 토큰 숫자가 없음 · "some" 그 밖
export function pmHeard(since) {
  const l = book().filter((u) => u.sender === PM_NAME && u.startedAt >= since); if (!l.length) return "none";
  return l.some((u) => u.mode === "model" && u.ok && !(u.input > 0)) ? "empty" : "some";
}
export const pmEver = () => book().some((u) => u.sender === PM_NAME);
