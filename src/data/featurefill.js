// 2.2.25 장기기억: 새 기능 빈칸 채우기. 기능이 생기기 전에 기록한 채팅은 종족·기후·옷차림 같은 새 칸이 비어 있다.
import { folderWhen } from "../engine/scenenow.js";
import { risuSubPdfOn } from "./wikipdf.js";
// 빈칸을 찾아(엔진, 호출 없음) 기억 홈의 ‘지난 대화 분석’ 버튼을 노랗게 띄우고, 누르면 AI 한 번으로 지금까지의 이야기에서 채운다.
// 기존 기록을 다시 분석하지 않는다(비용). 채운 기능은 folder.extra.filled에 표시해 다시 묻지 않는다(찾을 게 없어도).
import { runAITask } from "../engine/runai.js";
import { pickForStage } from "./modelhub.js";
import { extraOf, extraFrom, applyExtra, nk, OUTFIT_STAGE1 } from "../engine/memextra.js";
import { RACE_STAGE1 } from "../engine/races.js";
import { CLIMATE_STAGE1 } from "../engine/weather.js";
import { TIE_STAGE1 } from "../engine/ties.js";
import { extractMessageText, isUserMessage } from "../engine/chattext.js";
import { cleanForMemory, stripProviderTraces } from "../engine/cleantext.js";
import { saidOnly } from "../engine/saidonly.js";

// 기능 목록: 새 기능이 생기면 여기에 한 줄 더한다(key·이름·켜짐 조건·비었는지·기록기 줄)
export const FILL_FEATURES = Object.freeze([
  // 사용자 피드백 11-29: 매 턴 기록은 사람은 건너뛰어 종족 칸이 늘 비었다 → 한 번 물어본 인물(filled.raceNames)은 빈칸으로 안 센다
  { key: "race", label: "종족", on: (inj) => inj.race !== false, empty: (f, chars) => { if (extraOf(f).filled?.race && !extraOf(f).filled?.raceNames) return false;   /* 예전에 채운 채팅(인물 목록 없음)은 그대로 */ const tried = new Set((extraOf(f).filled?.raceNames ?? []).map(nk)); return chars.some((d) => !tried.has(nk(d.title)) && !Object.values(extraOf(f).race).some((r) => nk(r.name) === nk(d.title))); }, line: RACE_STAGE1.replace("(skip plain humans unless the setting has other races)", "— write one race line for EVERY listed character, including plain humans (인간), judging from the bot setting and lore first") },
  { key: "climate", label: "기후·달력", on: (inj) => inj.scenePanel !== false, empty: (f) => !extraOf(f).climate, line: CLIMATE_STAGE1 },
  { key: "tie", label: "관계 종류", on: (inj) => inj.human !== false, empty: (f, chars) => chars.length > 0 && Object.keys(extraOf(f).ties).length === 0, line: TIE_STAGE1 },
  { key: "outfit", label: "옷차림", on: (inj) => inj.outfit !== false, empty: (f, chars) => chars.length > 0 && Object.keys(extraOf(f).outfit).length === 0, line: OUTFIT_STAGE1 },
]);
const charsOf = (f) => Object.values(f?.wiki?.documents ?? {}).filter((d) => d?.type === "Character" && !/\{\{user\}\}/i.test(d.title ?? ""));
// 순수: 채울 만한 빈칸(기록이 있는 채팅만). [{key,label}]
export function featureGaps(f, inj = {}) {
  const chars = charsOf(f), filled = extraOf(f).filled ?? {};
  if (!chars.length) return [];
  return FILL_FEATURES.filter((x) => x.on(inj) && (x.key === "race" || !filled[x.key]) && x.empty(f, chars)).map(({ key, label }) => ({ key, label }));
}
// 순수: 지시문
export function fillPrompt(f, gaps, { recent = "", bot = "" } = {}) {
  const chars = charsOf(f).slice(0, 24), prof = f?.wiki?.people?.profiles ?? {};
  const want = FILL_FEATURES.filter((x) => gaps.some((g) => g.key === x.key));
  const sys = ["You fill in missing story facts for a memory system. Read the character list and the story so far, then write ONLY these lines (one fact per line, no other text):",
    ...want.map((x) => x.line.trim()),
    "Use only what the setting and story show or clearly imply. Skip a line when it is truly unknown. Names must be exactly as listed."].join("\n");
  const user = [bot && `[봇 설정]\n${bot.slice(0, 6000)}`, `[인물]\n${chars.map((d) => `- ${d.title}${prof[d.id]?.summary ? `: ${String(prof[d.id].summary).slice(0, 160)}` : ""}`).join("\n")}`, `[지금까지의 이야기(최근)]\n${recent}`].filter(Boolean).join("\n\n");
  return [{ role: "system", content: sys }, { role: "user", content: user }];
}
// AI 한 번으로 채우고 저장. 반환: 바뀐 글 목록
export async function fillFeatures(api, store, { chaId, chatId, chat, folder, gaps, bot = "", signal = null }) {
  if (!gaps?.length) return [];
  const msgs = chat?.message ?? [];
  const recent = msgs.slice(-40).map((m) => `${isUserMessage(m) ? "{{user}}" : "AI"}: ${cleanForMemory(isUserMessage(m) ? saidOnly(extractMessageText(m)) : stripProviderTraces(extractMessageText(m))).slice(0, 600)}`).join("\n").slice(-9000);
  const raw = await runAITask(`새 기능 채우기 · ${gaps.map((g) => g.label).join("·")}`, api, fillPrompt(folder, gaps, { recent, bot }), await pickForStage(api, "writer").then((p) => (risuSubPdfOn() ? { ...p, pdf: true } : p)), signal);   // 12-06 장기기억 PDF 토글이면 이 호출도 PDF로(텍스트면 1만 5천 토큰)
  const known = charsOf(folder), canon = (n) => /\{\{user\}\}|^user$/i.test(String(n ?? "").trim()) ? "{{user}}" : known.find((d) => [d.title, ...(d.aliases ?? [])].some((x) => nk(x) === nk(n)))?.title ?? "";
  const keys = new Set(gaps.map((g) => g.key));
  const reports = extraFrom(String(raw ?? "").replace(/<think>[\s\S]*?<\/think>/gi, ""), canon, { race: keys.has("race"), weather: keys.has("climate"), outfit: keys.has("outfit"), tie: keys.has("tie"), world: false, status: false })
    .filter((r) => (r.kind === "race" && keys.has("race")) || (r.kind === "climate" && keys.has("climate")) || ((r.kind === "wear" || r.kind === "strip") && keys.has("outfit")) || (r.kind === "tie" && keys.has("tie")));
  let changed = [];
  await store.updateFolder(chaId, chatId, (f) => {
    changed = applyExtra(f, reports, { turn: Number.isInteger(f?.cursor?.at) ? f.cursor.at : 0, when: folderWhen(f) });
    const e = extraOf(f); e.filled = { ...(e.filled ?? {}), ...Object.fromEntries([...keys].map((k) => [k, Date.now()])) };
    if (keys.has("race")) e.filled.raceNames = [...new Set([...(e.filled.raceNames ?? []), ...charsOf(folder).map((d) => d.title)])].slice(-200);
    f.extra = e;
  });
  autoFailed.delete(`${chaId}|${chatId}`);
  return changed;
}

// 사용자 피드백 11-29: 노란 버튼을 누르지 않아도 채운다. 봇 설명 + 인물 이름이 나오는 로어북을 함께 준다(종족을 최근 대화만 보고 짐작하던 문제)
export function botContext(char, chars = []) {
  const names = chars.flatMap((d) => [d.title, ...(d.aliases ?? [])]).map((n) => String(n ?? "").trim()).filter((n) => n.length >= 2);
  const lore = [...(char?.globalLore ?? [])].filter((e) => e && typeof e.content === "string")
    .filter((e) => names.some((n) => `${e.key ?? ""},${e.secondkey ?? ""},${e.comment ?? ""},${e.content.slice(0, 300)}`.includes(n)))
    .map((e) => `- ${e.comment || e.key || ""}: ${e.content.slice(0, 700)}`);
  return [char?.name, String(char?.desc ?? "").slice(0, 2500), lore.length ? `[로어북]\n${lore.join("\n").slice(0, 3500)}` : ""].filter(Boolean).join("\n");
}
// 2.5.7 저절로 채우기가 실패한 채팅(이 실행 동안). 새 채팅은 네 칸이 늘 비어 시작하므로, 비었다는 것만으로는 할 일로 알리지 않는다
const autoFailed = new Set();
export const needsManualFill = (chaId, chatId, inj = {}) => inj.autoFill === false || autoFailed.has(`${chaId}|${chatId}`);
const autoTried = new Map();   // 채팅 → 마지막 시도 시각(같은 빈칸으로 매 턴 부르지 않게)
export async function autoFill(api, store, { chaId, chatId, chat, char, inj = {}, force = false, slot = null }) {
  if (inj.autoFill === false && !force) return [];
  const k = `${chaId}|${chatId}`, last = autoTried.get(k) ?? 0;
  if (!force && Date.now() - last < 20 * 60e3) return [];
  const folder = await (store.peekFolder ?? store.getFolder)(chaId, chatId).catch(() => null); if (!folder) return [];
  const gaps = featureGaps(folder, inj); if (!gaps.length) return [];
  if (!force && slot && !slot()) return [];   // 12-11 보조 호출 3번 안: 남는 자리가 없으면 다음 턴에
  autoTried.set(k, Date.now());
  try { const out = await fillFeatures(api, store, { chaId, chatId, chat, folder, gaps, bot: botContext(char, charsOf(folder)) }); autoFailed.delete(k); return out; }
  catch (e) { autoFailed.add(k); throw e; }
}
