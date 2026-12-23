// 12-10 모든 기록 고치기 (사용자 요청, 순수): 장기기억 폴더에 저장된 모든 칸을 '칸 → 줄 → 값'으로 펴서 보여 주고 고친다.
// 칸마다 화면을 따로 두지 않고 저장된 모양을 그대로 읽는다 → 처음 보는 칸도 빠지지 않는다(이름표가 없으면 원래 키로 보임).
// 고친 줄은 잠근다: 기록·장면·감정·기대는 칸별 잠금(lock = {칸: true}, 기록기가 칸마다 확인), 나머지는 통째 잠금(lock = true).
// 시스템 칸(cursor·revision·영수증 등)은 보이지 않는다.

import { normalizeWikiScope } from "./pot/wiki-schema.js";
// 12-10 인물 위키(wiki.*)는 리수폿 위키 규칙이 엄격하다: 모르는 항목(lock·edited_ms)이 붙으면 위키 전체를 읽지 못했다(2.4.12) → 잠금·시각을 붙이지 않고, 고친 뒤 규칙으로 검사해 틀리면 저장하지 않는다
const WIKI = (k) => String(k) === "wiki" || String(k).startsWith("wiki.");
const WIKI_RO = new Set(["id", "createdAt", "updatedAt", "version", "type"]);
export const WIKI_EXTRA = ["lock", "edited_ms"];
// 위키 문서에 붙은 기록 고치기 흔적을 뗀다(이미 붙은 데이터 복구용). 바꿨으면 true
export function stripWikiEdits(wiki) {
  let ch = false; for (const d of Object.values(wiki?.documents ?? {})) if (d && typeof d === "object") for (const k of WIKI_EXTRA) if (k in d) { delete d[k]; ch = true; }
  return ch;
}
function wikiInvalid(folder) { if (!folder?.wiki) return ""; try { normalizeWikiScope(folder.wiki); return ""; } catch (e) { return `인물 위키 규칙에 맞지 않아 저장하지 않았어요: ${e?.message ?? e}`; } }

// ── 칸 이름표 ──
const SYSTEM = new Set(["v", "chaId", "chatId", "botName", "chatName", "chatIndex", "cursor", "undo", "revision", "writerReceipts", "bodySnaps", "failedBackfill", "automation", "tempSeq", "tomb", "provenance", "runs", "push", "done", "error", "modifiedAt", "size", "emoConv", "filter", "history", "sets", "order", "idx", "uid", "mode", "on", "tpl", "editAll", "grain"]);
// 안을 펴서 칸 여러 개로 보이는 묶음(값이 칸들의 모음인 것)
const CONTAINERS = new Set(["extra", "wiki", "life", "nsfw", "romance"]);
export const CAT_LABEL = {
  scenes: "장면", "people.records": "인물별 한 일·한 말", people: "인물 목록·이름", emo: "감정", exp: "기대 차이", talk: "호칭·말투", faces: "표정·버릇",
  bonds: "둘만의 추억", rifts: "갈등", beliefs: "오해", lovers: "애인", open: "열린 항목", rels: "관계 변화", tlUser: "직접 적은 전환점",
  gauge: "게이지", drive: "성욕·끌림", arc: "좌절·전환점", ripples: "사건의 여파", routine: "인물의 하루", hints: "기록 힌트", longTermPatterns: "오래 가는 패턴", userCycle: "주기(나)", ignore: "무시 목록",
  identityRedirects: "이름 합치기", userAliases: "나의 다른 이름", persona: "페르소나", userAdult: "나의 성인 정보", adultLore: "성인 로어", meDoc: "나 위키 문서",
  positions: "체위", zones: "성감대", intim: "친밀도", lore: "로어", members: "구성원", personas: "지난 페르소나", faces2: "표정",
  "wiki.documents": "인물 위키 문서", "extra.ties": "관계 종류", "extra.goals": "목표", "extra.rumors": "소문", "extra.cal": "달력", "extra.marks": "몸 흔적", "extra.status": "상태이상",
  "extra.diary": "일기", "extra.outfit": "옷차림", "extra.outfits": "옷차림", "extra.race": "종족", "extra.bday": "생일", "extra.climate": "기후", "extra.world": "세계",
  "romance.firsts": "처음 한 일", "romance.pairs": "연애 흐름", "life.cycles": "월경 주기", "nsfw.profiles": "성인 프로필",
};
export const CAT_GROUP = (key) => {
  const k = key.split(".")[0];
  if (["scenes", "open", "rels", "tlUser", "hints", "ripples", "routine"].includes(k)) return "이야기";
  if (["people", "talk", "faces", "lovers", "identityRedirects", "userAliases", "persona", "personas", "members"].includes(k) || key === "extra.ties") return "인물";
  if (["emo", "exp", "bonds", "rifts", "beliefs", "longTermPatterns", "romance", "arc"].includes(k)) return "마음";
  if (["gauge", "drive", "intim"].includes(k)) return "수치";
  if (["life", "nsfw", "userCycle", "userAdult", "adultLore", "positions", "zones"].includes(k)) return "몸과 마음";
  if (k === "extra") return "세계·추가 정보";
  if (k === "wiki" || k === "meDoc") return "위키";
  if (k === "ignore") return "관리";
  return "기타";
};
export const GROUP_ORDER = ["인물", "이야기", "마음", "수치", "몸과 마음", "세계·추가 정보", "위키", "관리", "기타"];
const FIELD_LABEL = {
  sum: "무슨 일", place: "장소", iso: "날짜", when: "언제", act: "한 일·한 말", g: "등급", at: "응답 번호", who: "누구", from: "누가", to: "누구에게", a: "인물 A", b: "인물 B",
  call: "부르는 말", tone: "말투", moment: "추억", hook: "떠올릴 계기", about: "무엇 때문에", state: "상태", grudge: "앙금", thinks: "잘못 아는 것", truth: "실제로는",
  open: "아직 열림", text: "내용", kind: "종류", name: "이름", title: "제목", aliases: "다른 이름", note: "메모", goal: "목표", prog: "진행", status: "상태",
  tags: "감정 수치", affection: "호감", attraction: "끌림", hostility: "적대", fear: "두려움", dependence: "의존", possess: "소유욕", exclusive: "독점욕", trust: "신뢰",
  alone: "둘이 있을 때", public: "남들 앞에서", change: "변화", val: "내용", value: "값", pin: "고정", user: "내가 한 일", body: "본문", content: "내용", type: "종류",
  pat: "패턴", since: "언제부터", why: "이유", place2: "장소", date: "날짜", label: "이름표", desc: "설명", reason: "이유", how: "어떻게", by: "누가", with: "누구와",
  ae: "A의 기대", be: "B의 기대", as: "A가 말로 함", bs: "B가 말로 함", moments: "순간", log: "변화 기록", stage: "단계", hp: "체력", mood: "기분", d: "자세히", s: "짧게",
};
export const labelOfField = (k) => FIELD_LABEL[k] ?? k;
const HIDE = new Set(["id", "at_ms", "orphan", "lock", "h", "v", "edited_ms", "key", "pk", "digested", "user"]);
const READONLY = new Set(["at"]);
const MAIN_KEYS = ["sum", "act", "text", "moment", "about", "thinks", "call", "note", "val", "value", "change", "goal", "pat", "title", "name", "content", "body", "desc", "label", "s", "d"];
const PERSON_KEYS = ["who", "from", "to", "a", "b", "name", "title", "owner", "target", "with", "by"];
const FIELD_LOCK = new Set(["people.records", "scenes", "emo", "exp"]);   // 칸별 잠금을 쓰는 칸
const LONG = new Set(["sum", "act", "text", "moment", "body", "content", "desc", "note", "d", "truth", "thinks"]);

const isObj = (v) => v != null && typeof v === "object" && !Array.isArray(v);
const isPrim = (v) => v == null || ["string", "number", "boolean"].includes(typeof v);
const getPath = (o, path) => path.split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);
function setPath(o, path, v) { const ks = path.split("."); let x = o; for (const k of ks.slice(0, -1)) { if (!isObj(x[k])) x[k] = {}; x = x[k]; } x[ks.at(-1)] = v; }
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

// 아직 한 번도 기록되지 않은 칸도 직접 더할 수 있게: 기록기가 쓰는 모양(필수 칸만)
export const TEMPLATES = {
  bonds: { shape: "list", item: { a: "", b: "", moment: "", hook: "" } },
  rifts: { shape: "list", item: { a: "", b: "", about: "", state: "open", grudge: "none" } },
  beliefs: { shape: "list", item: { who: "", thinks: "", truth: "", open: true } },
  tlUser: { shape: "list", item: { kind: "note", a: "", b: "", when: "", note: "" } },
  open: { shape: "list", item: { kind: "", text: "", who: "" } },
  talk: { shape: "map", item: { from: "", to: "", call: "", tone: "" } },
  faces: { shape: "map", item: { who: "", to: "", alone: "", public: "" } },
  exp: { shape: "map", item: { a: "", ae: "", b: "", be: "" } },
};
// 값 모양: list(객체 배열) · plist(글 배열) · map(키 → 객체) · single(글·숫자 모음 하나)
function shapeOf(v) {
  if (Array.isArray(v)) return v.every(isPrim) ? "plist" : "list";
  if (isObj(v)) { const vals = Object.values(v); if (!vals.length) return "map"; return vals.every(isPrim) ? "single" : vals.every((x) => isObj(x)) ? "map" : "single"; }
  return "prim";
}

// 칸 목록 [{key, label, group, shape, count}]
export function categoriesOf(folder, { withEmpty = false } = {}) {
  const out = [];
  const push = (key, v) => {
    const shape = key === "people.records" ? "records" : shapeOf(v); if (shape === "prim") return;
    const count = shape === "records" ? Object.values(folder.people ?? {}).reduce((n, p) => n + (p?.records?.length ?? 0), 0) : shape === "list" || shape === "plist" ? v.length : shape === "map" ? Object.keys(v).length : 1;
    out.push({ key, label: CAT_LABEL[key] ?? (key.includes(".") ? `${CAT_LABEL[key.split(".")[0]] ?? key.split(".")[0]} › ${key.split(".").slice(1).join(".")}` : key), group: CAT_GROUP(key), shape, count });
  };
  for (const [k, v] of Object.entries(folder ?? {})) {
    if (SYSTEM.has(k) || v == null) continue;
    if (TEMPLATES[k] && shapeOf(v) !== TEMPLATES[k].shape && !(Array.isArray(v) && !v.length) && !(isObj(v) && !Object.keys(v).length)) { push(k, v); continue; }
    if (k === "people") { push("people", v); push("people.records", null); continue; }
    if (CONTAINERS.has(k) && isObj(v)) { for (const [k2, v2] of Object.entries(v)) if (!SYSTEM.has(k2) && v2 != null && typeof v2 === "object") push(`${k}.${k2}`, v2); continue; }
    push(k, v);
  }
  if (withEmpty) for (const [k, t] of Object.entries(TEMPLATES)) if (!out.some((c) => c.key === k)) out.push({ key: k, label: CAT_LABEL[k] ?? k, group: CAT_GROUP(k), shape: t.shape, count: 0 });
  return out.sort((x, y) => GROUP_ORDER.indexOf(x.group) - GROUP_ORDER.indexOf(y.group) || x.label.localeCompare(y.label, "ko"));
}

// 줄 목록 [{id, item, main, person?}] — id: list는 번호(또는 item.id), map은 키, records는 'pk#recId'
const shapeAt = (folder, catKey) => { const v = getPath(folder, catKey), t = TEMPLATES[catKey]; if (t && (v == null || (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length))) return t.shape; return shapeOf(v); };
export function rowsOf(folder, catKey) {
  if (catKey === "people.records") return Object.entries(folder?.people ?? {}).flatMap(([pk, p]) => (p?.records ?? []).map((r) => ({ id: `${pk}#${r.id}`, item: r, main: mainOf(r), person: p.name })));
  const v = getPath(folder, catKey), shape = shapeAt(folder, catKey);
  if (v == null) return [];
  if (shape === "list") return v.map((item, i) => ({ id: item?.id != null ? `#${item.id}` : String(i), item: isObj(item) ? item : { value: item }, main: mainOf(item) }));
  if (shape === "plist") return v.map((x, i) => ({ id: String(i), item: { value: x }, main: String(x ?? "") }));
  if (shape === "map") return Object.entries(v).map(([k, item]) => ({ id: k, item, main: mainOf(item) || k, key: k }));
  if (shape === "single") return [{ id: "_", item: v, main: Object.entries(v).slice(0, 3).map(([k, x]) => `${labelOfField(k)} ${x}`).join(" · ") }];
  return [];
}
export function mainKeyOf(item) { if (!isObj(item)) return "value"; for (const k of MAIN_KEYS) if (typeof item[k] === "string") return k; return null; }
export function mainOf(item) {
  if (!isObj(item)) return String(item ?? "");
  for (const k of MAIN_KEYS) if (typeof item[k] === "string" && item[k].trim()) return item[k];
  const s = Object.entries(item).find(([k, x]) => !HIDE.has(k) && typeof x === "string" && x.trim()); return s ? s[1] : "";
}
function locate(folder, catKey, id) {
  if (catKey === "people.records") { const [pk, rid] = String(id).split("#"); const list = folder?.people?.[pk]?.records; const i = list ? list.findIndex((r) => String(r.id) === rid) : -1; return i < 0 ? null : { holder: list, k: i }; }
  const v = getPath(folder, catKey), shape = shapeAt(folder, catKey); if (v == null) return null;
  if (shape === "list" || shape === "plist") { const i = String(id).startsWith("#") ? v.findIndex((x) => isObj(x) && `#${x.id}` === id) : Number(id); return i >= 0 && i < v.length ? { holder: v, k: i, plist: shape === "plist" } : null; }
  if (shape === "map") return id in v ? { holder: v, k: id } : null;
  if (shape === "single") return { holder: folder, path: catKey, single: true };
  return null;
}
export function itemAt(folder, catKey, id) { const l = locate(folder, catKey, id); if (!l) return null; return l.single ? getPath(folder, catKey) : l.plist ? { value: l.holder[l.k] } : l.holder[l.k]; }

// 고칠 수 있는 칸 [{path, label, type: text|area|num|bool|list|json, value, ro}] — 한 겹 안의 글·숫자 묶음은 펴서(tags.affection)
export function fieldsOf(item, catKey = "") {
  const out = [];
  for (const [k, v] of Object.entries(isObj(item) ? item : { value: item })) {
    if (HIDE.has(k) || k.endsWith("_ms") || (catKey === "people" && k === "records") || (WIKI(catKey) && k === "provenance")) continue;
    const ro = READONLY.has(k) || (WIKI(catKey) && (WIKI_RO.has(k) || k === "provenance"));
    if (typeof v === "string") out.push({ path: k, label: labelOfField(k), type: LONG.has(k) || v.length > 60 || v.includes("\n") ? "area" : "text", value: v, ro });
    else if (typeof v === "number") out.push({ path: k, label: labelOfField(k), type: "num", value: v, ro });
    else if (typeof v === "boolean") out.push({ path: k, label: labelOfField(k), type: "bool", value: v, ro });
    else if (v == null) out.push({ path: k, label: labelOfField(k), type: "text", value: "", ro });
    else if (Array.isArray(v) && v.every(isPrim)) out.push({ path: k, label: labelOfField(k), type: "list", value: v.map((x) => String(x ?? "")).join(", "), ro });
    else if (isObj(v) && Object.values(v).every(isPrim) && Object.keys(v).length <= 24) for (const [k2, v2] of Object.entries(v)) out.push({ path: `${k}.${k2}`, label: `${labelOfField(k)} · ${labelOfField(k2)}`, type: typeof v2 === "number" ? "num" : typeof v2 === "boolean" ? "bool" : "text", value: v2 ?? "", ro });
    else out.push({ path: k, label: labelOfField(k), type: "json", value: JSON.stringify(v, null, 2), ro });
  }
  return out;
}
// 입력값(글)을 원래 종류로. json이 틀리면 오류
export function parseField(f, raw) {
  if (f.type === "num") { const n = Number(String(raw).trim()); if (!Number.isFinite(n)) throw new Error(`${f.label}: 숫자를 넣어 주세요`); return n; }
  if (f.type === "bool") return raw === true || raw === "true" || raw === "on";
  if (f.type === "list") return String(raw).split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  if (f.type === "json") { try { return JSON.parse(raw); } catch (e) { throw new Error(`${f.label}: 형식이 맞지 않아요 (${e.message})`); } }
  return String(raw ?? "");
}
function lockItem(catKey, item, paths) {
  if (!isObj(item)) return;
  if (FIELD_LOCK.has(catKey)) { const top = new Set(paths.map((p) => p.split(".").pop())); item.lock = { ...(isObj(item.lock) ? item.lock : {}), ...Object.fromEntries([...top].map((p) => [p, true])) }; }
  else item.lock = true;
}
export const isLocked = (item) => !!(isObj(item) && (item.lock === true || (isObj(item.lock) && Object.keys(item.lock).length)));

// 고치기: values = {path: 입력 글}. 바뀐 칸만 쓰고, 바뀐 게 있으면 잠근다. → {ok, changed, why}
export function applyEdit(folder, catKey, id, values, now = Date.now()) {
  const l = locate(folder, catKey, id); if (!l) return { ok: false, why: "고치려던 항목이 그 사이 바뀌었거나 지워졌어요. 다시 열어 주세요." };
  const item = l.single ? getPath(folder, catKey) : l.plist ? { value: l.holder[l.k] } : l.holder[l.k];
  const fields = fieldsOf(item, catKey), changed = [];
  for (const f of fields) {
    if (f.ro || !(f.path in values)) continue;
    const nv = parseField(f, values[f.path]), ov = getPath(item, f.path);
    if (JSON.stringify(nv) === JSON.stringify(ov ?? (f.type === "text" ? "" : ov))) continue;
    setPath(item, f.path, nv); changed.push(f.path);
  }
  if (!changed.length) return { ok: true, changed };
  if (l.plist) { l.holder[l.k] = item.value; return { ok: true, changed }; }
  if (WIKI(catKey)) { const why = wikiInvalid(folder); return why ? { ok: false, why } : { ok: true, changed }; }   // 위키는 잠금·시각 없이(리수폿 규칙)
  if (!l.single) { lockItem(catKey, item, changed); item.edited_ms = now; if (catKey === "people.records") item.user = true; }   // 신고 #320-6: 정리·망각은 user만 본다
  return { ok: true, changed };
}
export function toggleLock(folder, catKey, id) {
  const l = locate(folder, catKey, id); if (!l || l.single || l.plist) return false;
  const item = l.holder[l.k]; if (!isObj(item) || WIKI(catKey)) return false;   // 위키 문서는 잠그지 않는다(리수폿 고정은 인물 위키 화면의 고정 버튼)
  const rec = catKey === "people.records";
  if (isLocked(item)) { delete item.lock; if (rec) { item.user = false; delete item.manual; } return false; }
  if (rec) item.user = true;
  lockItem(catKey, item, fieldsOf(item, catKey).filter((f) => !f.ro).map((f) => f.path)); return true;
}
export function deleteRow(folder, catKey, id) {
  const l = locate(folder, catKey, id); if (!l || l.single) return false;
  if (WIKI(catKey)) { const before = clone(folder.wiki); if (Array.isArray(l.holder)) l.holder.splice(l.k, 1); else delete l.holder[l.k]; if (wikiInvalid(folder)) { folder.wiki = before; return false; } return true; }
  if (Array.isArray(l.holder)) l.holder.splice(l.k, 1); else delete l.holder[l.k];
  return true;
}
const RECORD_ITEM = { act: "", g: "B" };   // 인물별 한 일·한 말의 모양(내용 act · 등급 g)
// 새 줄: 같은 칸의 마지막 줄 모양(값은 비움)을 본뜬다. 빈 칸이면 {text}. map은 키가 필요하다
export function blankOf(folder, catKey) {
  const rows = rowsOf(folder, catKey), last = rows.at(-1)?.item ?? clone(TEMPLATES[catKey]?.item);
  if (catKey === "people.records" && !rows.length) return { ...RECORD_ITEM };   // 신고 #323-8: 첫 기록이 { text }로 들어가 기록으로 못 읽혔다
  if (!isObj(last)) return { text: "" };
  const b = {}; for (const [k, v] of Object.entries(last)) { if ((catKey === "people" && k === "records") || HIDE.has(k) || k.endsWith("_ms") || READONLY.has(k)) continue; b[k] = typeof v === "string" ? "" : typeof v === "number" ? 0 : typeof v === "boolean" ? false : Array.isArray(v) ? [] : isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => isPrim(x)).map(([k2, x]) => [k2, typeof x === "number" ? 0 : typeof x === "boolean" ? false : ""])) : null; }
  return b;
}
const rid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export function addRow(folder, catKey, values, { key = "", person = "", now = Date.now() } = {}) {
  if (WIKI(catKey)) return { ok: false, why: "인물 위키 문서는 인물 위키 화면에서 더해 주세요(위키 규칙에 맞는 모양이 필요해요)." };
  const blank = blankOf(folder, catKey), fields = fieldsOf(blank, catKey), item = clone(blank);
  for (const f of fields) if (f.path in values) setPath(item, f.path, parseField(f, values[f.path]));
  item.id = rid("u"); item.edited_ms = now; lockItem(catKey, item, fields.map((f) => f.path));
  if (catKey === "people.records") {
    const pk = Object.keys(folder.people ?? {}).find((k) => folder.people[k]?.name === person); if (!pk) return { ok: false, why: "어느 인물의 기록인지 골라 주세요." };
    item.at ??= folder.cursor?.at ?? 0; item.user = true; if (!String(item.g ?? "").trim()) item.g = RECORD_ITEM.g; folder.people[pk].records = [...(folder.people[pk].records ?? []), item]; return { ok: true, id: `${pk}#${item.id}` };
  }
  if (TEMPLATES[catKey] && getPath(folder, catKey) == null) setPath(folder, catKey, TEMPLATES[catKey].shape === "list" ? [] : {});
  const v = getPath(folder, catKey), shape = shapeAt(folder, catKey);
  if (shape === "list") { v.push(item); return { ok: true, id: `#${item.id}` }; }
  if (shape === "plist") { v.push(String(values.value ?? values.text ?? "")); return { ok: true, id: String(v.length - 1) }; }
  if (shape === "map") { const k = String(key || "").trim(); if (!k) return { ok: false, why: "새 항목의 이름(키)을 넣어 주세요." }; if (k in v) return { ok: false, why: "같은 이름의 항목이 이미 있어요." }; delete item.id; v[k] = item; return { ok: true, id: k }; }
  return { ok: false, why: "이 칸은 줄을 더할 수 없어요. 원본(JSON)으로 고쳐 주세요." };
}
// 칸 전체 원본 바꾸기(JSON). 모양이 바뀌면 거절
export function replaceRaw(folder, catKey, text) {
  let v; try { v = JSON.parse(text); } catch (e) { return { ok: false, why: `형식이 맞지 않아요: ${e.message}` }; }
  if (catKey === "people.records") return { ok: false, why: "인물별 기록은 인물 목록 칸의 원본에서 고쳐 주세요." };
  const old = getPath(folder, catKey);
  if (Array.isArray(old) !== Array.isArray(v) || typeof old !== typeof v) return { ok: false, why: "원래 모양(목록/묶음)과 달라요. 모양은 그대로 두고 값만 고쳐 주세요." };
  setPath(folder, catKey, v);
  if (WIKI(catKey)) { const why = wikiInvalid(folder); if (why) { setPath(folder, catKey, old); return { ok: false, why }; } }
  return { ok: true };
}
export const snapshot = (folder, catKey) => clone(catKey === "people.records" ? folder?.people : getPath(folder, catKey));
export function restore(folder, catKey, snap) { if (catKey === "people.records") folder.people = clone(snap); else setPath(folder, catKey, clone(snap)); }

// ── 인물별 ──
const nk = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "");
export const USER = "{{user}}";
export function peopleOf(folder) {
  const names = new Map();
  for (const p of Object.values(folder?.people ?? {})) if (p?.name) names.set(nk(p.name), p.name);
  for (const d of Object.values(folder?.wiki?.documents ?? {})) if (d?.type === "Character" && d.title && !names.has(nk(d.title))) names.set(nk(d.title), d.title);
  names.delete(nk(USER));
  return [...names.values(), USER];
}
// 이 줄에 그 인물이 들어 있나(이름·별칭·{{user}}는 내 이름들도)
export function involves(row, catKey, person, { aliases = [], userNames = [] } = {}) {
  const want = new Set([person, ...aliases, ...(person === USER ? userNames : [])].map(nk).filter(Boolean));
  if (row.person && want.has(nk(row.person))) return true;
  if (catKey === "people.records") return false;
  const it = row.item;
  if (isObj(it)) for (const k of PERSON_KEYS) { const v = it[k]; if (typeof v === "string" && want.has(nk(v))) return true; if (Array.isArray(v) && v.some((x) => typeof x === "string" && want.has(nk(x)))) return true; }
  if (row.key) return String(row.key).split(/[>|+:,→]/).some((p) => want.has(nk(p)));
  if (catKey === "wiki.documents" && isObj(it) && want.has(nk(it.title))) return true;
  return false;
}
export function aliasesOf(folder, person) {
  const p = Object.values(folder?.people ?? {}).find((x) => nk(x?.name) === nk(person)), d = Object.values(folder?.wiki?.documents ?? {}).find((x) => nk(x?.title) === nk(person));
  return [...(p?.aliases ?? []), ...(d?.aliases ?? [])].filter((x) => typeof x === "string");
}
// 찾기: 줄 안의 글 어디에든 있으면
export const matches = (row, q) => !q || JSON.stringify(row.item).toLowerCase().includes(String(q).toLowerCase()) || String(row.key ?? "").toLowerCase().includes(String(q).toLowerCase());
