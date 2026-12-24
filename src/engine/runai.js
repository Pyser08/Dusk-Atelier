import { trackAi, justStopped, stopError, aiTask, describeAi, activeTasks } from "./aistop.js";
import { noteAux, auxTok, msgsText } from "./auxlog.js";
import { extractRunAIText } from './airesponse.js';
import { applyUserPrompts } from './customprompt.js';
import { r64Messages } from '../data/risu64link.js';
import { preparePdfReference, saysNoPdf, markNoPdf, noPdfRecent, pdfRefused } from './pot/pdf-reference.js';
import { refusalText, blockedError } from './refusal.js';
import { HOST_NET_RE } from './hosterr.js';
// 12-18 신고 #264: 자동 기록·압축·위키·놓친 턴 채우기가 응답 직후 한꺼번에 보조 모델을 불러 429가 났다 → 보조 호출은 동시에 2개까지, 출발 간격 1.2초
// (메인 모델 호출은 그대로). 코어·애드온이 같은 줄을 쓰게 globalThis에 둔다
export const PACE_MAX = 2, PACE_GAP = 1200;
export function createPacer({ max = PACE_MAX, gap = PACE_GAP, now = () => Date.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let busy = 0, lastStart = -Infinity, pumping = false; const q = [];
  async function pump() {
    if (pumping) return; pumping = true;
    try {
      while (q.length && busy < max) {
        const d = lastStart + gap - now(); if (d > 0) { await wait(d); continue; }
        const job = q.shift(); if (job.signal?.aborted) { job.reject(stopError()); continue; }
        busy++; lastStart = now();
        let pr; try { pr = Promise.resolve(job.fn()); } catch (e) { pr = Promise.reject(e); }   // 출발 시각에 바로 시작
        pr.then(job.resolve, job.reject).finally(() => { busy--; pump(); });
      }
    } finally { pumping = false; }
  }
  return (fn, signal) => new Promise((resolve, reject) => { q.push({ fn, signal, resolve, reject }); pump(); });
}
const paced = (fn, signal) => (globalThis.__duskAuxPacer ??= createPacer())(fn, signal);

export const SLOT_FALLBACK = new Set(["memory", "otherAx", "translate", "emotion"]);
export const AUTH_ERR = /api.?key|authori[sz]ation|unauthori[sz]ed|\b401\b|\b403\b|permission|credential/i;

const isStream = (v) => v && typeof v === "object" && typeof v.getReader === "function";
// 보조 모델이 {type:"streaming", result: ReadableStream}로 답하면 끝까지 읽어 한 문자열로 만든다.
// 청크가 객체({키: 지금까지의 전체 글})면 마지막 값이 전체이고, 문자열이면 조각이므로 이어 붙인다.
export async function drainStream(stream, signal) {
  const reader = stream.getReader();
  let text = "", whole = "";
  // 중지하면 다음 조각을 기다리지 않고 바로 스트림을 끊는다(리스 쪽 생성도 함께 멈춘다)
  let stop = null; const stopped = new Promise((_, rej) => { stop = () => { try { reader.cancel(); } catch {} rej(new Error("AI 작업을 취소했어요.")); }; }); stopped.catch(() => {});
  if (signal) { if (signal.aborted) stop(); else signal.addEventListener?.("abort", stop, { once: true }); }
  try {
    for (;;) {
      if (signal?.aborted) { try { await reader.cancel(); } catch {} throw new Error("AI 작업을 취소했어요."); }
      const { done, value } = await Promise.race([reader.read(), stopped]);
      if (signal?.aborted) throw new Error("AI 작업을 취소했어요.");
      if (value != null) {
        if (typeof value === "string") text += value;
        else if (typeof value === "object") { const k = Object.keys(value)[0]; if (k != null && typeof value[k] === "string") whole = value[k]; }
      }
      if (done) break;
    }
  } finally { signal?.removeEventListener?.("abort", stop); try { reader.releaseLock(); } catch {} }
  return (whole || text).trim();
}
export async function settleResponse(res, signal) {
  if (isStream(res)) return drainStream(res, signal);
  if (res && typeof res === "object" && isStream(res.result) && (res.type === "streaming" || res.type === "success")) return drainStream(res.result, signal);
  return res;
}

// 내 API 모델(pick.mode === "custom")은 data/modelhub.js가 등록한 실행기로 보낸다. 리스 보조 모델 경로는 그대로.
// 내 프롬프트 공급자: () => {front, middle, back} | null. 모든 AI 호출 앞에서 같은 위치로 끼운다(customprompt.js).
let promptProvider = null;
export function setUserPromptProvider(fn) { promptProvider = fn; }
export async function withUserPrompts(messages) {
  try { return applyUserPrompts(messages, await promptProvider?.()); } catch { return messages; }
}
let customRunner = null;
export function setCustomRunner(fn) { customRunner = fn; }
// Dusk 프로바이더(1.9.3): '자체 AI 작업' 용도에 프로필을 지정했다면 보조 모델 대신 그 프로필로 보낸다. 내 API 모델·리스 메인 모델을 직접 고른 호출은 건드리지 않는다.
let duskPicker = null, duskRunner = null;
export function setDuskRoute(picker, runner) { duskPicker = picker; duskRunner = runner; }
export async function duskPickFor(pick) {
  if (pick?.mode === "dusk") return pick;
  if (!duskPicker || pick?.noDusk || (pick?.mode && pick.mode !== "submodel")) return null;
  try { return (await duskPicker()) ?? null; } catch { return null; }
}

// pick.timeoutSec(초)가 있으면 그 시간 안에 못 끝난 호출을 실패로 본다 (없으면 기다리기만 한다)
function withTimeout(promise, sec) {
  if (!Number.isFinite(sec) || sec <= 0) return promise;
  let t; return Promise.race([promise, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`보조 모델 응답이 ${sec}초 제한시간을 넘었어요.`)), sec * 1000); })]).finally(() => clearTimeout(t));
}
// 모든 AI 작업은 생성 중지 버튼(engine/aistop.js)에 잡힌다: 누르면 바로 '생성을 중지했어요.' 오류
// 12-20 설정 'AI 모델': 부르는 곳(쓰임)마다 고른 모델(data/modeluse.js). 쓰임은 작업 이름(runAITask)·pick.useKey·stage로 알아낸다
let useResolver = null;
export function setUseResolver(fn) { useResolver = typeof fn === "function" ? fn : null; }
async function withUse(pick) {
  const key = pick?.useKey ?? pick?.stage ?? pick?.label;
  if (!useResolver || !key || pick?.mode === "dusk") return pick;
  let ov = null; try { ov = await useResolver(key); } catch { ov = null; }
  if (!ov) return pick;
  const { staticModel, presetId, explicit, ...rest } = pick ?? {};   // 고른 모델로 바꾼다(앞의 모델 정보는 버림)
  return { ...rest, ...ov, explicit: ov.explicit ?? true, noDusk: true };
}
export async function runAI(api, messages, pick, signal) {
  if (justStopped()) throw stopError();
  pick = await withUse(pick);
  const t = trackAi(pick?.label ?? pick?.stage ?? "", signal);
  try {
    // 12-17 #252·#247: 검열(거절 문장·안전 차단)이면 '검열되면 다시 보낼 모델'(장기기억 설정)로 한 번 더
    const fb = !pick?.noCensorFallback && pick?.mode !== "custom" ? await censorFallbackPick() : null;
    if (!fb) return await t.race(runAIInner(api, messages, pick, t.signal));
    const again = async (why) => { try { globalThis.__duskCensorFallbackNote?.(why); } catch { /* 알림만 */ } return await t.race(runAIInner(api, messages, { ...pick, ...fb, explicit: true }, t.signal)); };
    let out;
    try { out = await t.race(runAIInner(api, messages, pick, t.signal)); }
    catch (e) { if (t.signal?.aborted || !blockedError(e)) throw e; return await again(String(e?.message ?? "").slice(0, 160)); }
    const no = typeof out === "string" ? refusalText(out) : "";
    return no ? await again(no) : out;
  }
  finally { t.end(); }
}
// 이름 붙인 작업으로 부른다: 생성 중지 버튼에 '무슨 작업 중인지'가 보이고, 중지하면 같은 작업의 남은 호출도 바로 끊긴다
let censorFallbackSource = null;
export function setCensorFallbackSource(fn) { censorFallbackSource = typeof fn === "function" ? fn : null; }
async function censorFallbackPick() { try { const f = await censorFallbackSource?.(); return f?.mode && (f.mode !== "static" || f.staticModel) ? { mode: f.mode, ...(f.mode === "static" ? { staticModel: f.staticModel } : {}) } : null; } catch { return null; } }
export const runAITask = (label, api, messages, pick, signal) => aiTask(label, () => runAI(api, messages, { ...(pick ?? {}), useKey: pick?.useKey ?? label }, signal));
// 12-12: PDF에 넣을 글. 예전엔 메시지 배열을 그대로 넘겨 PDF 안에 '[object Object]'만 들어갔다(12-06~2.4.22, 새 기능 채우기가 자료 없이 답함)
const pdfText = (messages) => messages.map((m) => `# ${String(m?.role ?? "user").toUpperCase()}\n${typeof m?.content === "string" ? m.content : msgsText([m])}`).join("\n\n");
async function runAIInner(api, messages, pick, signal) {
  if (!pick?.noUserPrompts) messages = await withUserPrompts(messages);   // 장기기억 분석은 대상 채팅 기준으로 직접 끼운다
  const dp = await duskPickFor(pick);
  // 내 API·Dusk 프로바이더는 리스 runLLMModel을 거치지 않으므로 여기서 보조 호출 장부에 적는다(2.1.4)
  const direct = async (p) => {
    const label = describeAi(pick?.label ?? pick?.stage ?? "") || activeTasks().find((n) => n !== "AI 작업") || "보조 호출";
    let res; try { res = await p; return res; }
    finally { try { noteAux({ label, inTok: auxTok(msgsText(messages)), outTok: auxTok(typeof res === "string" ? res : extractRunAIText?.(res) ?? ""), real: false }); } catch { /* 무시 */ } }
  };
  // 리스 runLLMModel 경로는 main.js 래퍼에서 Risu64 난독화를 거치고, 직접 보내는 두 경로는 여기서 거친다
  if (dp && duskRunner) return direct(r64Messages(api, messages).then((m) => duskRunner(api, m, dp, signal)));
  if (pick?.mode === "custom") {
    if (!customRunner) throw new Error("내 API 모델을 쓸 수 없어요 (모델 설정이 아직 준비되지 않았어요).");
    return direct(r64Messages(api, messages).then((m) => customRunner(api, m, pick, signal)));
  }
  // 장기기억 기본값이던 ‘메모리 모델’(리스 하이파 요약용)은 직접 고른 경우(explicit)만 쓰고, 아니면 보조 모델로(키 없는 OpenAI로 가던 문제)
  const mode0 = pick?.mode === "memory" && globalThis.__duskNoMemorySlot ? "submodel" : pick?.mode;   // 12-17 #248·#251 리스바드   // 12-17: 메모리 모델 기본값도 그대로. 키 오류면 아래에서 보조 모델로 한 번 더
  // 12-06 장기기억 PDF(보조 모델): pick.pdf면 리스 보조 모델 경로에서 지침까지 통째로 PDF 한 장으로(위키 기록과 같은 full 방식). 만들기 실패면 텍스트 그대로
  // 12-12 PDF가 실제로 전달되는 연결인지 먼저 본다(첨부를 버리는 프로바이더면 자료 없이 지어낸 답이 왔다)
  let plain = null;   // 12-19: PDF로 보냈는데 '첨부 없음' 표시만 돌아오면 이 글로 다시 보낸다
  if (pick?.pdf === true && !noPdfRecent(mode0 && mode0 !== "static" ? mode0 : "submodel")) {   // 12-18 사용자 결정: 켜면 Risu64·전달 확인과 상관없이 늘 PDF · 신고 #302: 첨부를 버린 칸은 30분 동안 처음부터 글로
    try { const pr = preparePdfReference(pdfText(messages), { receiveContextAsPdf: false, pdfMode: "full" }); if (pr?.pdf?.dataUrl) { plain = messages; messages = [{ role: "system", content: "Follow the attached PDF. It holds the full request. If no PDF is attached, reply exactly DUSK_NO_PDF." }, { role: "user", content: pr.controlText, multimodals: [{ type: "image", base64: pr.pdf.dataUrl }] }]; } } catch { /* 텍스트로 */ } }
  const opts = { messages, mode: mode0 && mode0 !== "static" ? mode0 : "submodel", allowPlugins: true };
  if (pick?.mode === "static" && pick.staticModel) opts.staticModel = pick.staticModel;

  if (signal) opts.abortSignal = signal;   // 2.5.7 중지하면 이미 나간 요청도 끊는다(aistop의 래퍼가 리스에 넘긴다)
  const tryMode = async (opts) => {
  let last = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (signal?.aborted) throw stopError();
    try {
      const res = await withTimeout((async () => settleResponse(await (opts.mode === "model" ? api.runLLMModel(opts) : paced(() => api.runLLMModel(opts), signal)), signal))(), pick?.timeoutSec);
      if (signal?.aborted) throw stopError();
      const text = extractRunAIText(res) ?? "";
      if (text) return text;
      const detail = res && typeof res === "object"
        ? [(res.type && res.type !== "success" ? res.type : ""), res.error, res.message, res.result].filter((v) => typeof v === "string" && v.trim()).join(": ").slice(0, 500)
        : "";
      last = new Error(detail || (res == null ? "RisuAI가 빈 응답을 반환했어요." : `응답 본문을 읽을 수 없어요 (형식: ${typeof res}, 상태: ${res?.type ?? "없음"}).`));
    } catch (e) {
      if (signal?.aborted) throw e;
      last = e;
    }
    // 점검 보고(#83) 1-5: 다시 해도 같은 오류(키·권한·설정·지원 안 함·거절)는 바로 멈춘다. 시간 초과는 앞 요청이 아직 돌 수 있어 겹쳐 보내지 않는다.
    const msg = String(last?.message ?? "");
    if (/\b(401|403|404)\b|api key|unauthori[sz]ed|forbidden|permission|invalid[_ ](request|argument|model)|not supported|unsupported|does not exist|no such model|safety|blocked|refus|content.?policy/i.test(msg)) break;
    if (HOST_NET_RE.test(msg)) break;   // 신고 #331
    if (/시간|timeout|timed out/i.test(msg)) break;
    if (plain && opts.messages !== plain && pdfRefused(msg)) break;   // 2.5.7 PDF 거절은 되풀이하지 않고 아래에서 글로
    if (attempt < 3) await new Promise((r) => setTimeout(r, /\b429\b|rate|quota|overload|\b5\d\d\b/i.test(msg) ? 4000 * attempt : 1200 * attempt));
  }
  // 제보(11-18): 기본 경로는 리스 ‘보조 모델’이라, 메인 프로바이더만 설정했으면 키 없음 오류가 난다 → 고칠 곳을 알려 준다
  if (last && opts.mode === "submodel" && /api key|authorization|unauthorized|401/i.test(String(last.message ?? ""))) last = new Error(`${last.message} · 이 작업은 리스의 ‘보조 모델’로 보내요. 리스 설정에서 보조 모델의 키를 넣거나, Dusk 모델 고르기에서 메인 모델·내 API를 골라 주세요.`);
  throw last ?? new Error("AI 응답을 받지 못했어요.");
  };
  const run = async (o) => { let t, why = "dropped"; try { t = await tryMode(o); } catch (e) { if (!plain || o.messages === plain || signal?.aborted || !pdfRefused(e?.message)) throw e; why = "refused"; }
    if (why === "dropped" && (!plain || !saysNoPdf(t))) return t;
    // 12-19 다른 봇 정보 신고: 프로바이더가 PDF 첨부를 버렸다(모델이 '첨부 없음'이라고 답함) → 지어낸 기록이 쌓이지 않게 같은 요청을 글로 한 번 더
    markNoPdf(o.mode); try { globalThis.__duskNoPdf?.(o.mode, why); } catch { /* 알림만 */ }
    return tryMode({ ...o, messages: plain }); };
  try { return await run(opts); } catch (e) {
    // 12-17: 리스 메모리·기타 보조 작업 등 칸이 키·인증 오류면(분리 칸에 키 없는 모델) 보조 모델로 한 번 더. 알림은 부르는 쪽 훅(__duskSlotFallback)
    if (!SLOT_FALLBACK.has(opts.mode) || opts.staticModel || signal?.aborted || !AUTH_ERR.test(String(e?.message ?? ""))) throw e;
    try { globalThis.__duskSlotFallback?.(opts.mode, String(e?.message ?? "").slice(0, 200)); } catch { /* 알림만 */ }
    return await run({ ...opts, mode: "submodel" });
  }
}
