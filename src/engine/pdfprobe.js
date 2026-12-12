// 12-12 보조 모델 PDF가 정말 전달되는지 확인한다. 프로바이더 플러그인(유미 등)은 이미지가 아닌 첨부를 알림 없이 버려, 모델이 자료 없이 지어낸 답이 기억에 들어갈 수 있었다.
// 리스는 플러그인에 보조 모델 이름을 주지 않으므로(allowedDbKeys에 subModel 없음) 이름이 아니라 실제 동작으로 본다: 암호만 든 작은 PDF를 한 번 보내 그대로 답하면 전달되는 것.
// 결과는 세션 동안 길(mode·staticModel)마다 기억한다. 못 읽으면 글로 보낸다(지금까지와 같은 내용, 토큰만 더 든다).
import { extractRunAIText } from "./airesponse.js";
import { preparePdfReference } from "./pot/pdf-reference.js";

const OK_MS = 6 * 3600e3, NO_MS = 30 * 60e3, ERR_MS = 5 * 60e3, WAIT_MS = 90e3;
const seen = new Map(), running = new Map();
const readAll = async (v) => {
  const s = v?.getReader ? v : v?.result?.getReader ? v.result : null; if (!s) return extractRunAIText(v) ?? "";
  const r = s.getReader(); let out = "", whole = "";
  for (;;) { const { done, value } = await r.read(); if (done) break; if (typeof value === "string") out += value; else if (value && typeof value === "object") { const x = Object.values(value)[0]; if (typeof x === "string") whole = x; } }
  return whole || out;
};
let assumed = null;
export function assumePdf(v) { assumed = v; }   // 시험용: true·false면 확인 없이 그 값, null이면 실제로 확인
export function resetPdfProbe() { seen.clear(); running.clear(); assumed = null; }
export async function pdfArrives(api, { mode = "submodel", staticModel = "" } = {}, { now = () => Date.now(), code = null } = {}) {
  if (assumed !== null) return assumed;
  const key = `${mode}|${staticModel}`, hit = seen.get(key); if (hit && now() < hit.until) return hit.ok;
  if (running.has(key)) return running.get(key);
  const word = code ?? `DUSK${Math.floor(100000 + Math.random() * 900000)}`;
  const job = (async () => {
    let timer = null;
    try {
      const pr = preparePdfReference(`Task: reply with exactly this word and nothing else: ${word}`, { receiveContextAsPdf: false, pdfMode: "full" });
      if (!pr?.pdf?.dataUrl) return false;
      const call = (async () => readAll(await api.runLLMModel({ mode, allowPlugins: true, ...(staticModel ? { staticModel } : {}), messages: [{ role: "system", content: "Follow the attached PDF. It holds the full request." }, { role: "user", content: pr.controlText, multimodals: [{ type: "image", base64: pr.pdf.dataUrl }] }] })))();
      call.catch(() => {});
      const text = await Promise.race([call, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("timeout")), WAIT_MS); })]);
      const ok = String(text ?? "").includes(word);
      seen.set(key, { ok, until: now() + (ok ? OK_MS : text ? NO_MS : ERR_MS) });
      return ok;
    } catch { seen.set(key, { ok: false, until: now() + ERR_MS }); return false; }
    finally { clearTimeout(timer); running.delete(key); }
  })();
  running.set(key, job); return job;
}
