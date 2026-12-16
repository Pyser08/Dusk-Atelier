// Risu64 연동 (DA Interop 동작): Risu64가 'obfuscate' 동작을 등록해 두면 Dusk의 모델 요청 메시지를 보내기 전에 거기서 난독화한다.
// - Risu64가 없거나 동작이 없으면 아무것도 하지 않는다(지금처럼 동작).
// - 실패·시간 초과·이상한 결과면 원래 메시지로 보낸다. 시간 초과가 나면 60초 동안은 묻지 않는다(지운 플러그인의 등록이 남아 있을 때 매번 기다리지 않게).
// - 동작 요청 칸은 플러그인마다 하나라서 요청을 한 줄로 세워 하나씩 보낸다.
import { readInterop, hasAction, sendAction, waitAction } from "./plugins.js";

export var R64_ID = "risu64", R64_ACTION = "obfuscate";
// 12-16 신고 #231: 기록이 몰릴 때 10초+25초로도 모자라 원문이 보조 모델로 가서 기록이 거절됐다(난독화가 필요한 사람).
//   이 길은 보조 모델 호출(기억 기록 등, 메인 응답과 따로 돎)에만 쓰이므로 길게 기다려도 메인 응답은 느려지지 않는다 → 30초 + 60초
export const R64_WAIT = { wait: 30000, retry: 60000 };
var CHECK_MS = 5000, BACKOFF_MS = 60000;
var chain = Promise.resolve(), ready = { at: 0, ok: false }, offUntil = 0, worked = false;
// 12-16 신고 #222~#224: 이미 잘 되던 Risu64가 한 번 늦으면 원문으로 보내고 60초 동안 원문만 보냈다 → 난독화된 요청과 원문 요청이 섞여 그 사이 캐시가 깨졌다
//   (쓰는 사람이 원한 난독화도 빠졌다). 한 번이라도 된 적이 있으면 늦어도 한 번 더 길게 기다리고, 쉬는 시간도 두지 않는다. 처음부터 안 되는 등록(지운 플러그인)만 쉰다
export function _resetR64() { chain = Promise.resolve(); ready = { at: 0, ok: false }; offUntil = 0; worked = false; }

async function isReady(api) {
  if (Date.now() < offUntil) return false;
  if (Date.now() - ready.at < CHECK_MS) return ready.ok;
  const e = await readInterop(api, R64_ID).catch(() => null);
  ready = { at: Date.now(), ok: hasAction(e, R64_ACTION) };
  return ready.ok;
}
// 12-09 신고 #126: Risu64 난독화가 켜져 있는지(장기기억 PDF는 글을 PDF 첨부 안에 넣어 Risu64가 난독화하지 못한다 → 켜져 있으면 PDF를 쓰지 않는다)
export async function r64Active(api) { try { return await isReady(api); } catch { return false; } }
const validMsgs = (v) => Array.isArray(v) && v.length > 0 && v.every((m) => m && typeof m.role === "string" && (typeof m.content === "string" || Array.isArray(m.content)));

export async function r64Messages(api, messages) {
  if (!Array.isArray(messages) || !messages.length || !api?.pluginStorage?.getItem) return messages;
  if (!(await isReady(api))) return messages;
  const job = chain.then(async () => {
    const fail = (e) => ({ ok: false, error: String(e?.message ?? e) });
    let rev = null, r = await sendAction(api, R64_ID, R64_ACTION, { messages, source: "dusk" }).then((v) => { rev = v; return waitAction(api, R64_ID, v, R64_WAIT.wait); }).catch(fail);
    if (r?.error === "timeout" && worked && rev != null) r = await waitAction(api, R64_ID, rev, R64_WAIT.retry).catch(fail);   // 같은 요청을 더 기다린다(다시 보내지 않음)
    if (r?.error === "timeout" && !worked) offUntil = Date.now() + BACKOFF_MS;
    const out = Array.isArray(r?.result) ? r.result : r?.result?.messages;
    if (r?.ok && validMsgs(out)) { worked = true; return out; }
    if (r && !r.ok) console.warn("[Dusk] Risu64 난독화 실패, 원문으로 보냄:", r.error);
    return messages;
  });
  chain = job.catch(() => {});
  return job;
}

// runLLMModel 옵션용: messages만 바꾼 새 객체 (메시지가 없으면 그대로)
export async function r64Opts(api, opts) {
  if (!opts || !Array.isArray(opts.messages)) return opts;
  const messages = await r64Messages(api, opts.messages);
  return messages === opts.messages ? opts : { ...opts, messages };
}
