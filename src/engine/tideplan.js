// RisuTide 판단 로직(src/tide/)을 Dusk 업데이트 흐름에 잇는 곳.
// - 캐릭터: 카드 필드(사용자 것 제외)끼리 세 방향 비교 → 항목 목록(plan) → 고른 대로 적용
// - 모듈: 모듈 필드를 카드 필드 이름으로 옮겨 같은 판단 로직을 쓴다 (RisuTide moduleUpdate와 같은 방식)
// - 기준(base)은 지문(해시)만 저장한다. 의미는 "마지막으로 받은 제작자 파일".
import { KEPT_FIELDS, isCredentialKey, isUnsafeCardKey, sanitizeCardValue, summarizeCharacterUpdate } from '../tide/characterUpdate.ts';
import { applyUpdatePlan, assetContentId, fingerprintCard, isFingerprintV1, isLuaTrigger, planCharacterUpdate } from '../tide/characterUpdateMerge.ts';
import { greetingRemap } from '../tide/characterUpdateGreetings.ts';
import { wordDiff } from '../tide/characterMerge/wordDiff.ts';
import { mergeKeepMine } from './textmerge.js';
import { isWrapped, plainContent, nativeContent, ruleOf, ridOf } from './lorerules.js';

export { fingerprintCard, isFingerprintV1, summarizeCharacterUpdate, wordDiff };

// RisuBard 전용 등 Dusk가 원래 지키던 사용자 필드도 함께 지킨다
var DUSK_USER = ["bardLore", "bardPainter"];
export var isUserField = (k) => KEPT_FIELDS.has(k) || isCredentialKey(k) || DUSK_USER.includes(k);

/** 캐릭터의 카드 필드(제작자 것)만 */
export function charFields(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj ?? {})) {
    if (isUserField(k) || isUnsafeCardKey(k) || v === void 0) continue;
    out[k] = v;
  }
  return out;
}

// ---- 모듈 필드 ↔ 카드 필드 ----
var MOD_MAP = { name: "name", description: "desc", lorebook: "globalLore", regex: "customscript", trigger: "triggerscript", assets: "additionalAssets", backgroundEmbedding: "backgroundHTML", lowLevelAccess: "lowLevelAccess" };
var MOD_BACK = Object.fromEntries(Object.entries(MOD_MAP).map(([a, b]) => [b, a]));
export function modFields(view) {
  const out = {};
  for (const [k, v] of Object.entries(view ?? {})) {
    if (k === "id" || isUnsafeCardKey(k) || v === void 0) continue;
    out[MOD_MAP[k] ?? `moduleField:${k}:value`] = v;
  }
  return out;
}
export function fieldsToMod(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    const name = MOD_BACK[k] ?? (k.startsWith("moduleField:") ? k.slice(12, -6) : void 0);
    if (name) out[name] = v;
  }
  return out;
}
// 모듈 에셋은 [이름, 경로, 확장자]라 확장자까지 비교에 넣는다
function modHash(fields) {
  return Array.isArray(fields.additionalAssets) ? { ...fields, additionalAssets: fields.additionalAssets.map((r) => [r[0], `module-asset:${assetContentId(r[1])}:${JSON.stringify(r.slice(2))}`]) } : fields;
}
export var modFingerprint = (fields) => fingerprintCard(modHash(fields));

/** 비교 계획. kind: "c"(캐릭터) | "m"(모듈). current·incoming은 카드 필드 */
export function makePlan(kind, current, incoming, base) {
  const b = isFingerprintV1(base) ? base : null;
  if (kind === "c") return regexRule(planCharacterUpdate({ current, incomingFields: incoming, base: b }), current, incoming, b, kind);
  const plan = planCharacterUpdate({ current: modHash(current), incomingFields: modHash(incoming), base: b });
  for (const it of plan.items) if (it.unit === "asset") {
    const ci = plan.listIds?.asset?.current.indexOf(it.id) ?? -1, ni = plan.listIds?.asset?.incoming.indexOf(it.id) ?? -1;
    it.current = ci < 0 ? void 0 : structuredClone(current.additionalAssets[ci]);
    it.incoming = ni < 0 ? void 0 : structuredClone(incoming.additionalAssets[ni]);
  }
  return regexRule(plan, current, incoming, b, kind);
}

/**
 * 정규식은 순서대로 이어서 적용되는 묶음이라, 항목마다 '내 것/새 것'을 섞으면 옛 정규식이 남거나 순서가 꼬여 깨진다.
 * 그래서 사용자가 정규식을 고친 흔적이 없으면(처음 받은 기록과 지금 정규식의 이름·내용·순서가 같거나, 기록이 없어 알 수 없으면)
 * 비교 항목을 만들지 않고 새 버전의 정규식 목록을 순서까지 그대로 가져온다. 고친 흔적이 있으면 예전처럼 항목별로 고른다.
 * plan.regexAuto = {added, changed, removed}: 통째로 바꾼 내용(화면 안내용). 없으면 이 규칙을 쓰지 않은 것.
 */
function regexRule(plan, current, incoming, base, kind) {
  if (!Array.isArray(incoming?.customscript)) return plan;
  const mine = base ? JSON.stringify(fingerprintCard(kind === "m" ? modHash(current) : current).regex) !== JSON.stringify(base.regex) : false;
  if (mine) return plan;
  const rx = plan.items.filter((it) => it.unit === "regex");
  const real = rx.filter((it) => !String(it.id).startsWith("order:"));
  plan.regexAuto = {
    added: real.filter((it) => it.current === void 0 && it.incoming !== void 0).length,
    removed: real.filter((it) => it.current !== void 0 && it.incoming === void 0).length,
    changed: real.filter((it) => it.current !== void 0 && it.incoming !== void 0).length
  };
  plan.items = plan.items.filter((it) => it.unit !== "regex");
  return plan;
}
/** 화면 안내 문구(정규식을 통째로 바꾸는 경우만) */
export function regexAutoNote(plan) {
  const a = plan?.regexAuto;
  if (!a || !(a.added || a.removed || a.changed)) return "";
  const parts = [a.changed && `바뀜 ${a.changed}`, a.added && `추가 ${a.added}`, a.removed && `삭제 ${a.removed}`].filter(Boolean).join(" · ");
  return `정규식은 직접 고친 흔적이 없어 새 버전 것으로 통째로 바꿔요 (${parts})`;
}

/** 고른 내용으로 keep 집합(= "내 것 유지"한 항목 id)을 만든다. choices: id → "cur" | "inc" */
export function keepSet(plan, choices, keepExistingOnly) {
  const keep = new Set();
  for (const it of plan.items) {
    const c = choices.get(it.id);
    // Lua 트리거는 '기존 유지'에서 뺀다: 옛 버전 코드가 남으면 새 버전보다 먼저 돌아 출력을 망가뜨린다(11-12 제보)
    const def = it.keepByDefault || (!plan.hasBase && keepExistingOnly && it.kind === "unknownExtra" && !(it.unit === "trigger" && isLuaTrigger(it.current)));
    if (c ? c === "cur" : def) keep.add(it.id);
  }
  return keep;
}

export function applyPlan(current, incoming, plan, keep) {
  const out = applyUpdatePlan({ current, incomingFields: incoming, plan, keep });
  // 정규식 통째 교체: 새 버전 목록을 순서까지 그대로(비교 항목이 없으므로 위 단계에서도 같은 결과지만, 남은 '유지' 표시가 섞이지 않게 못 박는다)
  if (plan.regexAuto && Array.isArray(incoming?.customscript)) out.customscript = structuredClone(incoming.customscript);
  return out;
}

/** 적용 결과(카드 필드)를 실제 캐릭터에 쓴다. 사용자 필드·채팅은 그대로 */
export function writeCharFields(fresh, before, fields) {
  const out = { ...fresh };
  for (const k of new Set([...Object.keys(before), ...Object.keys(fields)])) {
    if (isUserField(k) || isUnsafeCardKey(k)) continue;
    if (fields[k] === void 0) delete out[k];
    else out[k] = sanitizeCardValue(fields[k]);
  }
  if ("additionalAssets" in fields) delete out.additionalAssetManifest;
  return out;
}

/**
 * 추가 인사말 순서가 바뀌어도 채팅마다 고른 인사말을 계속 가리키게 한다.
 * 고른 인사말이 새 버전에서 사라졌으면 맨 뒤에 붙여 남긴다. 바뀐 채팅 수를 돌려준다.
 */
export function remapGreetings(merged, before, fields) {
  if (!("alternateGreetings" in fields) && !("firstMessage" in fields)) return 0;
  const chats = merged.chats ?? [];
  const r = greetingRemap(before, fields, chats, true);
  if ("alternateGreetings" in fields || r.missingCount) merged.alternateGreetings = r.alternateGreetings;
  let n = 0;
  merged.chats = chats.map((c, i) => {
    const v = r.indexes[i];
    if (v === void 0 || v === c.fmIndex) return c;
    n++;
    return { ...c, fmIndex: v };
  });
  return n;
}

// ---- 화면용 ----
export var KIND_KO = {
  authorChanged: "새 버전 적용",
  mineEdited: "내가 고침",
  mineAdded: "내가 추가",
  mineDeleted: "내가 지움",
  conflict: "충돌",
  unknownDiff: "다름",
  unknownExtra: "새 버전에 없음"
};
/** 화면에 묶어 보여 줄 갈래 */
export function groupOf(it) {
  if (it.kind === "conflict") return "conflict";
  if (it.kind.startsWith("mine")) return "mine";
  if (it.kind === "unknownExtra") return "extra";
  return "update";
}
/** 새 버전을 적용할 때 이 항목이 어떻게 되는지 */
export function changeOf(it) {
  if (it.current === void 0 && it.incoming !== void 0) return "added";
  if (it.current !== void 0 && it.incoming === void 0) return "removed";
  return "changed";
}
var UNIT_KO = { lore: "로어북", regex: "정규식", trigger: "트리거", asset: "에셋", emotion: "감정 이미지" };
export function itemLabel(it, fieldLabel) {
  if (it.id.startsWith("order:")) return `${UNIT_KO[it.unit] ?? it.unit} 순서`;
  if (it.unit === "field") {
    const k = it.label.startsWith("moduleField:") ? it.label.slice(12, -6) : it.label;
    return fieldLabel(k);
  }
  const name = String(it.label).replace(/^ambiguous:/, "");
  return `${UNIT_KO[it.unit] ?? it.unit}: ${name || "(이름 없음)"}`;
}
/** 글로 비교할 수 있는 값(로어는 내용, 정규식은 바꿀 글 등) */
export function textOf(it, v) {
  if (v === void 0 || v === null) return "";
  if (typeof v === "string") return v;
  if (it.unit === "lore") return `${v.key ?? ""}\n${v.content ?? ""}`;
  if (it.unit === "regex") return `${v.in ?? ""}\n→ ${v.out ?? ""}`;
  if (Array.isArray(v) && (it.unit === "asset" || it.unit === "emotion")) return String(v[1] ?? "");
  try {
    return JSON.stringify(v, null, 1);
  } catch {
    return String(v);
  }
}

// 화면용 글자 비교(신고 #6): 같은 앞뒤를 먼저 걷어 내고, 계산량이 크면 단어 비교 없이 통째로 지움·추가로 보여 준다
export var VIEW_MAX = 200000;
var DIFF_MAX = 20000, CTX = 2000;
export function safeDiff(a, b) {
  const x = String(a ?? ""), y = String(b ?? "");
  const min = Math.min(x.length, y.length);
  let s = 0, e = 0;
  while (s < min && x[s] === y[s]) s++;
  while (e < min - s && x[x.length - 1 - e] === y[y.length - 1 - e]) e++;
  // 낱말 중간에서 자르지 않게 앞뒤로 조금 남긴다
  const from = Math.max(0, s - CTX), back = Math.max(0, e - CTX);
  const mx = x.slice(from, x.length - back), my = y.slice(from, y.length - back);
  if (mx.length <= DIFF_MAX && my.length <= DIFF_MAX) return { parts: wordDiff(mx, my), cut: from > 0 || back > 0 };
  const parts = [], dx = x.slice(s, x.length - e), dy = y.slice(s, y.length - e);
  if (s > from) parts.push({ op: "same", text: x.slice(from, s) });
  if (dx) parts.push({ op: "del", text: dx.slice(0, DIFF_MAX) });
  if (dy) parts.push({ op: "add", text: dy.slice(0, DIFF_MAX) });
  if (e > back) parts.push({ op: "same", text: x.slice(x.length - e, x.length - back) });
  return { parts, cut: from > 0 || back > 0 || dx.length > DIFF_MAX || dy.length > DIFF_MAX };
}

// ---- 로어북 글 합치기(2.2.68): '내 것 유지 + 새 버전에 새로 생긴 부분 넣기' ----
// choices의 값 "merge": 새 버전 항목을 받되, 글(content)은 내 글에 새 부분만 끼운 것으로 바꾼다.
const sj = (v) => JSON.stringify(v ?? null);
export function canMerge(it) {
  return !!it && it.unit === "lore" && !String(it.id).startsWith("order:") && typeof it.current?.content === "string" && typeof it.incoming?.content === "string" && it.current.content !== it.incoming.content;
}
// 12-19 로어북 이름 겹침 막기 신고: 내 쪽 글은 Dusk 문(@@activate·{{#if}})으로 감싸여 있고 새 버전은 맨글이라, 합치면 작성자가 끝에 더한 줄이
//   Dusk 닫힘 옆이라 조용히 빠지고(건너뜀) 결과가 확장 정보 없는 새 항목에 들어갔다 → 문을 벗긴 본문끼리 합치고, 내 항목에 Dusk 규칙이 있으면 다시 감싼다
const mergeText = (cur, inc) => mergeKeepMine(isWrapped(cur) ? plainContent(cur) : cur, isWrapped(inc) ? plainContent(inc) : inc);
export const mergedLore = (it) => (canMerge(it) ? mergeText(it.current.content, it.incoming.content) : null);
export function applyMerges(fields, plan, choices) {
  const list = fields?.globalLore;
  if (!Array.isArray(list) || !choices) return { merged: 0, added: 0 };
  let merged = 0, added = 0;
  for (const it of plan.items) {
    if (choices.get(it.id) !== "merge" || !canMerge(it)) continue;
    const at = list.findIndex((e) => sj(e) === sj(it.incoming));
    if (at < 0) continue;
    const r = mergeText(it.current.content, it.incoming.content);
    if (!r.ok) continue;
    const rule = ruleOf(it.current), rid = ridOf(it.current), ext = it.current?.extentions ?? {};
    if (rule && rid) list[at] = { ...list[at], content: nativeContent(r.text, rule, rid), extentions: { ...(list[at].extentions ?? {}), da_rid: ext.da_rid, da_rule: ext.da_rule, ...(ext.da_easy ? { da_easy: { ...ext.da_easy, orig: { content: r.text } } } : {}) } };
    else list[at] = { ...list[at], content: r.text };
    merged++; added += r.added;
  }
  return { merged, added };
}
