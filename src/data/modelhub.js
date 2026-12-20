import { baseApi } from "./addonscope.js";
// 모델 허브 (v1.6.4 3단계): 모델 프리셋 저장·키 보관·내 API 호출·토큰 사용량. 화면은 5단계에서 연결.
// 키는 리수폿 방식 그대로 플러그인 로컬 저장소에만 두고, 설정·백업·공유 코드에는 절대 넣지 않는다.
import { LocalKeyStore } from "./pot/local-keys.js";
import { callWriterModel, testModelConnection, providerModelList, copilotLoginStep } from "./pot/llm-client.js";
import { setCustomRunner, duskPickFor } from "../engine/runai.js";
import { defaultCfg, normalizeCfg, presetOf as rawPresetOf, withDefaultBaseUrl, pickFor, toPrompt, fromReply, emptyUsage, addUsage } from "../engine/modelcfg.js";

const CFG_KEY = "dusk.models.v1", USAGE_KEY = "dusk.models.usage.v1";
const presetOf = (cfg, id) => withDefaultBaseUrl(rawPresetOf(cfg, id));
const state = new WeakMap(); // api → { keys, cfg, usage }

const parse = (raw) => { try { return raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : null; } catch { return null; } };

async function hub(api) {
  let s = state.get(baseApi(api));
  if (s) return s;
  s = { keys: new LocalKeyStore(api), cfg: normalizeCfg(parse(await api.pluginStorage.getItem(CFG_KEY))), usage: null, saveT: null };
  const u = parse(await api.pluginStorage.getItem(USAGE_KEY));
  s.usage = u?.total && u?.by ? u : emptyUsage();
  state.set(baseApi(api), s);
  return s;
}

export async function getCfg(api) { return (await hub(api)).cfg; }
export async function saveCfg(api, cfg) {
  const s = await hub(api);
  s.cfg = normalizeCfg(cfg);
  await api.pluginStorage.setItem(CFG_KEY, JSON.stringify(s.cfg));
  return s.cfg;
}
export async function keyStore(api) { const s = await hub(api); await s.keys.load(); return s.keys; }

// 단계(router|director|writer) 또는 일반 호출이 쓸 pick. null이면 리스 보조 모델.
export async function pickForStage(api, stage) { return pickFor((await hub(api)).cfg, stage); }
// 신고 #240: '리스 보조 모델'로 둔 사람이 장기기억에서 고른 리스 모델 칸(메모리·기타 보조 작업 등)을 루네 'Dusk 설정'도 따르게
let risuSlotSrc = null;
export function setRisuSlotSource(fn) { risuSlotSrc = typeof fn === "function" ? fn : null; }
export async function pickForDusk(api, stage) {
  const p = await pickForStage(api, stage);
  if (p) return p;
  let m = "submodel"; try { m = (await risuSlotSrc?.()) || "submodel"; } catch { /* 기본 */ }
  return m === "submodel" ? null : { mode: m, ...(m === "memory" ? { explicit: true } : {}) };
}

// 12-18 신고 #267: 루네(점검·캐시 진단·묻기)에서 모델을 따로 고르지 않았으면 보조 모델 대신 장기기억 분석이 쓰는 리스 모델 칸(메모리 등)을 따른다
export async function runeDefaultPick(stage) {
  let m = "submodel"; try { m = (await risuSlotSrc?.()) || "submodel"; } catch { /* 기본 */ }
  return { mode: m, stage, ...(m === "memory" ? { explicit: true } : {}) };
}
export async function getUsage(api) { return (await hub(api)).usage; }
export async function resetUsage(api) {
  const s = await hub(api); s.usage = emptyUsage();
  await api.pluginStorage.setItem(USAGE_KEY, JSON.stringify(s.usage));
}
function noteUsage(api, s, stage, usage) {
  s.usage = addUsage(s.usage, stage, usage);
  if (s.saveT) return;
  s.saveT = setTimeout(() => { s.saveT = null; Promise.resolve(api.pluginStorage.setItem(USAGE_KEY, JSON.stringify(s.usage))).catch(() => {}); }, 1500);
}

// runAI(pick.mode === "custom")가 부르는 실행기: 메시지 → 프롬프트 → 리수폿 모델 클라이언트 → 글
async function runCustom(api, messages, pick, signal) {
  const s = await hub(api);
  const preset = presetOf(s.cfg, pick.presetId);
  if (!preset) throw new Error("고른 모델 프리셋을 찾을 수 없어요. 모델 설정을 확인해 주세요.");
  if (preset.provider !== "risuai") await s.keys.load();
  const { prompt, wrapped } = toPrompt(messages);
  const text = await callWriterModel(api, s.keys, preset, prompt, { signal, stageLabel: pick.stage || "AI", onUsage: (u) => noteUsage(api, s, pick.stage, u) });
  return fromReply(text, wrapped);
}
setCustomRunner(runCustom);

// 연결 시험·모델 목록·Copilot 로그인은 리수폿 클라이언트 그대로
export async function testPreset(api, presetId, { signal } = {}) {
  const s = await hub(api), preset = presetOf(s.cfg, presetId);
  if (!preset) throw new Error("모델 프리셋을 찾을 수 없어요.");
  if (preset.provider !== "risuai") await s.keys.load();
  return testModelConnection(api, s.keys, preset, { signal });
}
export async function listModels(api, presetId, { signal } = {}) {
  const s = await hub(api); await s.keys.load();
  return providerModelList(api, s.keys, presetOf(s.cfg, presetId), { signal });
}
// 리수폿 단계 호출(고르기·정리 노트·기록하기)의 토큰 사용량 집계용
export async function recordUsage(api, stage, usage) { const s = await hub(api); noteUsage(api, s, stage, usage); }
export const copilotLogin = (api, opts) => copilotLoginStep(api, opts);
export { defaultCfg };

// Dusk Cellar 서버 분석(1.9.3)이 쓸 수 있는 모델인지 보고, 쓸 수 있으면 서버에 보낼 정보(프리셋·키)를 만든다.
// 서버는 플러그인과 같은 모델 호출 코드(llm-client.js)를 그대로 돌리므로 '내 API' 프리셋은 종류(Vertex·Copilot·Google·Claude·OpenAI…)와 상관없이 쓸 수 있다.
// 리스 보조 모델(리스 화면 안에서만 부를 수 있음)과 리스 쪽 모델 mode는 서버가 못 부른다 → 중계(cellaranalysis.js).
// 반환: { ok:true, model:{kind:"preset", preset, key} } | { ok:false, reason }
let duskServerModel = null;
export function setDuskServerModel(fn) { duskServerModel = fn; }
export async function serverModelOf(api, pick) {
  const dp = await duskPickFor(pick);
  if (dp) return duskServerModel ? duskServerModel(dp.profileId) : { ok: false, reason: "Dusk 프로바이더를 쓸 수 없어요" };
  if (pick?.mode !== "custom") return { ok: false, reason: "리스 쪽 모델은 서버에서 부를 수 없어요" };
  const s = await hub(api), preset = presetOf(s.cfg, pick.presetId);
  if (!preset) return { ok: false, reason: "모델 프리셋을 찾을 수 없어요" };
  const p = String(preset.provider ?? "");
  if (p === "risuai") return { ok: false, reason: "리스 보조 모델은 서버에서 부를 수 없어요" };
  if (!preset.baseUrl || !preset.model) return { ok: false, reason: "모델 주소·이름이 없어요" };
  let key = "";
  try {
    await s.keys.load();
    if (!(p === "ollama" && !s.keys.has("ollama"))) key = await s.keys.use(p, (c) => c);
  } catch { return { ok: false, reason: "이 모델의 API 키가 없어요" }; }
  return { ok: true, model: { kind: "preset", preset: JSON.parse(JSON.stringify(preset)), key } };
}
