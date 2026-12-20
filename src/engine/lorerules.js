// Dusk 로어북 규칙 (DA Lore Rules v1)
// 규칙은 각 로어북 항목의 extentions에 들어간다. 카드(.charx·PNG)와 .risum으로 내보내도 그대로 따라간다.
//   extentions.da_rid  : 항목 식별자 (연쇄·조건이 서로를 가리킬 때 씀. 이름이 바뀌어도 유지)
//   extentions.da_rule : 규칙 객체 (아래 defaultRule 모양)
// 동작 방식 (리스 엔진을 그대로 쓴다):
//   관리 항목의 내용은 '@@activate' + 'CBS 문' 모양으로 맞춘다.
//     @@activate
//     @@unrecursive
//     {{#if {{getvar::da_xxxx}}}}
//     본문 (작성자의 CBS·변수·#if 그대로)
//     {{/if}}
//   사용자가 입력하면(프롬프트 조립 전) Dusk가 규칙을 평가해 채팅 변수 da_xxxx를 1/0으로 쓴다.
//   그러면 리스가 평소처럼 CBS를 파싱하고 배치·토큰 계산까지 한다. 꺼진 항목은 빈 내용이라 토큰을 안 먹는다.
//   플러그인이 없는 사용자에게는 변수가 비어 있어 이 항목들이 꺼진 것처럼 보일 뿐, 봇이 깨지지 않는다.

import { newId } from "./util.js";

import { WARM_WORDS, COLD_WORDS } from "./affwords.js";
export const RULE_VERSION = 1;
export const DONT_ACTIVATE = "@@dont_activate";
export const STATE_VAR = "da_state";
export const SET_OPS = [["=", "로 정하기"], ["+", "더하기"], ["-", "빼기"], ["*", "곱하기"], ["/", "나누기"], ["expr", "수식"]];
export const MAX_HIST = 50;
export const gateVar = (rid) => "da_" + String(rid ?? "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 12);
const GATE_OPEN = /^\{\{#if \{\{getvar::da_[a-zA-Z0-9]+\}\}\}\}$/;
const GATE_CLOSE = "{{/if}}";
// Dusk가 관리하는 머리 장식 줄 (배치는 규칙에서 정한다)
const OWNED_DECO = /^@@(activate|dont_activate|unrecursive|depth|reverse_depth|role)(\s|$)/;

export const COND_TYPES = [
  ["keys", "이 항목의 키가 최근 대화에 있음"],
  ["text", "특정 단어가 최근 대화에 있음"],
  ["notext", "특정 단어가 최근 대화에 없음"],
  ["var", "채팅 변수 (이상·이하·초과·미만·같음·글자 비교)"],
  ["turn", "턴 범위"],
  ["count", "단어가 대화 전체에 N번 이상 나옴 (누적)"],
  ["times", "항목이 지금까지 N번 이상 켜짐 (누적)"],
  ["with", "다른 항목이 이번 턴에 켜짐"],
  ["without", "다른 항목이 이번 턴에 안 켜짐"]
];
export const VAR_OPS = ["=", "!=", ">", "<", ">=", "<=", "포함", "미포함", "있음", "없음"];
// 화면에 보이는 이름 (저장값은 위 기호/말 그대로라 예전 규칙도 그대로 동작)
export const VAR_OP_LABEL = { "=": "같음 (=)", "!=": "다름 (≠)", ">": "초과 (>)", "<": "미만 (<)", ">=": "이상 (≥)", "<=": "이하 (≤)", "포함": "글자가 들어 있음", "미포함": "글자가 안 들어 있음", "있음": "값이 있음", "없음": "값이 없음" };

export function defaultRule() {
  return { v: RULE_VERSION, on: true, mode: "all", cond: [{ t: "keys" }], prob: 100, once: "none", cool: 3, group: "", at: "top", depth: 4, role: "system", scan: 4, hold: 0, set: [], chain: [] };
}

// 찾는 범위를 태그 안으로 좁히기(2.2.68, 신고 #30): scanTag가 "status"면 <status …>…</status> 안의 글에서만 키를 찾는다. 태그가 없는 메시지는 빈 글.
export const cleanTag = (t) => String(t ?? "").trim().replace(/^<\/?|>$/g, "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
export function tagOnly(text, tag) {
  const t = cleanTag(tag);
  if (!t) return String(text ?? "");
  const re = new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, "gi");
  const out = [];
  for (const m of String(text ?? "").matchAll(re)) out.push(m[1]);
  return out.join("\n");
}
export function ruleOf(entry) {
  const r = entry?.extentions?.da_rule;
  if (!r || typeof r !== "object") return null;
  return { ...defaultRule(), ...r, cond: Array.isArray(r.cond) ? r.cond : [], chain: Array.isArray(r.chain) ? r.chain : [], set: Array.isArray(r.set) ? r.set : [] };
}
export const ridOf = (entry) => entry?.extentions?.da_rid || null;

// ---------- Dusk 폴더 · 소속 · 장소 ----------
// 폴더도 로어북 항목이다 (키·내용 없음 → 리스는 건너뜀). 중첩은 Dusk 데이터로만 표현한다.
//   extentions.da_folder = { id, color?, aff? }   폴더
//   extentions.da_parent = 폴더 id                들어 있는 폴더 (리스 순정 폴더는 entry.folder)
//   aff = { def: 기본 %, max: 최대 N명(''=제한 없음), prob: { rid: % } }   소속 폴더 (규칙이 켜진 관리 항목)
//   extentions.da_place = { links: [폴더 id] }    장소 항목
// 소속 폴더 안의 항목은 하위 폴더까지 전부 구성원이다 (게헨나 ⊃ 선도부 ⊃ 히나 → 히나는 둘 다).
// 소속 켜짐: 소속 키(규칙 조건) · 바로 그 안(가장 가까운 소속)이거나 연결된 장소가 켜짐 (장소는 상위 소속까지 올라가지 않는다) · 구성원이 자기 키로 켜짐
// 소속이 켜지면 구성원마다 확률을 굴리고, 통과한 사람 중 무작위로 최대 N명을 켠다. 자기 키로 켜진 구성원은 제한 무관.
export const AFF_PREFIX = "[소속] ";
export const PLACE_PREFIX = "[장소] ";
export const folderIdOf = (e) => e?.extentions?.da_folder?.id || (e?.mode === "folder" ? e.key : null);
export const isFolder = (e) => !!folderIdOf(e);
export const isDuskFolder = (e) => !!e?.extentions?.da_folder?.id;
export const parentOf = (e) => e?.extentions?.da_parent || e?.folder || null;
export function affOf(entry) {
  const a = entry?.extentions?.da_folder?.aff;
  if (!a || typeof a !== "object") return null;
  return {
    prob: a.prob && typeof a.prob === "object" ? a.prob : {},
    def: a.def === void 0 || a.def === "" || a.def === null ? 100 : Number(a.def),
    max: a.max === void 0 || a.max === "" || a.max === null ? "" : Number(a.max),
    // 하위 소속 고르기 (2.4.0): 이 소속이 켜지면 바로 아래 하위 소속 중 n개만 확률 비율로 고른다. 없으면 예전처럼 하위 소속은 고르지 않는다
    pick: pickOf(a.pick)
  };
}
export const isAff = (e) => !!affOf(e);
// ---------- 인물별 호감도 (2.4.0) ----------
// 인물 항목(da_kind 'person' 또는 da_aff가 있는 항목)은 기본으로 채팅 변수 $aff_이름을 갖는다. 범위·기본값은 호감도 HUD와 같다(-100~300, 시작 0, 5씩).
// 변수 이름은 만들 때 da_aff.var에 고정해 두면 이름을 바꿔도 그대로다. 봇 캐릭터 본인은 da_aff.var = "aff"(HUD와 같은 변수).
// Dusk 장기기억이 이 인물의 위키 호감도를 맞춰 주면 $<변수>_w = 1을 써 두고, 그동안 낱말 감지는 쉰다(위키 값이 우선).
export const AFF_RANGE = { min: -100, max: 300, start: 0, step: 5 };
export const affVarName = (name) => "aff_" + String(name ?? "").replace(/^\[(소속|장소)\]\s*/, "").trim().replace(/[\s:{}|]+/g, "_").slice(0, 40);
export function personAff(entry) {
  const x = entry?.extentions, a = x?.da_aff;
  if (a && typeof a === "object" && a.off) return null;
  if (!(a && typeof a === "object") && x?.da_kind !== "person") return null;
  const n = (v, d) => (v === void 0 || v === null || v === "" || !Number.isFinite(Number(v)) ? d : Number(v));
  const v = String(a?.var ?? "").trim() || affVarName(entry.comment || entry.key);
  if (v === "aff_") return null;
  return { var: v, min: n(a?.min, AFF_RANGE.min), max: n(a?.max, AFF_RANGE.max), start: n(a?.start, AFF_RANGE.start), step: n(a?.step, AFF_RANGE.step) };
}
// 고르기 설정 { n } (n개만). 잘못된 값이면 null = 고르기 안 함
// 이벤트 덱 (2.4.0): 폴더 da_folder.deck = { every, n, prob }. every턴마다 바로 안의 항목 중 n개를 비율로 뽑고, 이번 바퀴에 나온 것은 다시 안 뽑는다
export function deckOf(folder) {
  const d = folder?.extentions?.da_folder?.deck; if (!d || typeof d !== "object" || d.off) return null;
  const int = (v, def) => { const n = Math.floor(Number(v)); return n >= 1 ? n : def; };
  return { every: int(d.every, 1), n: int(d.n, 1), prob: d.prob && typeof d.prob === "object" ? d.prob : {} };
}
export const pickOf = (p) => { const n = Math.floor(Number(p?.n)); return p && n >= 1 ? { n } : null; };
// 가중치 비율로 n개 뽑기 (뽑힌 것은 빼고 다시 계산). 30·50 → 37.5%·62.5%. 가중치 0 이하는 후보에서 뺀다. Lua 엔진의 pickN과 같은 순서로 난수를 쓴다
export function pickWeighted(pool, n, rng = Math.random) {
  const out = [], rest = pool.filter((x) => x.w > 0);
  while (out.length < n && rest.length) {
    let total = 0; for (const x of rest) total += x.w;
    let r = rng() * total, i = 0;
    for (; i < rest.length - 1; i++) { r -= rest[i].w; if (r < 0) break; }
    out.push(rest[i].it); rest.splice(i, 1);
  }
  return out;
}
export const isPlace = (e) => !!e?.extentions?.da_place;
export const placeLinks = (e) => Array.isArray(e?.extentions?.da_place?.links) ? e.extentions.da_place.links.filter(Boolean) : [];
export const affName = (e) => String(e?.comment ?? "").replace(/^\[(소속|장소)\]\s*/, "");
export const defaultAff = () => ({ def: 100, max: "", prob: {} });
// 폴더 id → 폴더 항목
export function folderMap(entries) {
  const m = new Map();
  for (const e of entries ?? []) {
    const id = folderIdOf(e);
    if (id && !m.has(id)) m.set(id, e);
  }
  return m;
}
// 조상 폴더들 (가까운 것부터). 순환은 끊는다
export function ancestorsOf(e, fmap) {
  const out = [];
  const seen = new Set();
  let p = parentOf(e);
  while (p && fmap.has(p) && !seen.has(p)) {
    seen.add(p);
    const f = fmap.get(p);
    out.push(f);
    p = parentOf(f);
  }
  return out;
}
// 이 항목이 속한 소속 폴더들 (가까운 것부터)
export const affsOf = (e, fmap) => ancestorsOf(e, fmap).filter(isAff);
export const isManaged = (entry) => !!ruleOf(entry) && ruleOf(entry).on !== false;

// ---------- 내용의 @@dont_activate 다루기 ----------
const DECO_LINE = /^@@@?[a-z_]+(?:\s.*)?$/;
export function hasDontActivate(content) {
  for (const line of String(content ?? "").split("\n")) {
    const t = line.trim();
    if (!t) continue;
    if (!DECO_LINE.test(t)) return false;
    if (t === DONT_ACTIVATE) return true;
  }
  return false;
}
export function addDontActivate(content) {
  return hasDontActivate(content) ? content : `${DONT_ACTIVATE}\n${content ?? ""}`;
}
export function removeDontActivate(content) {
  const lines = String(content ?? "").split("\n");
  const i = lines.findIndex((l) => l.trim() === DONT_ACTIVATE);
  if (i < 0) return content;
  // 머리 장식 줄 안에 있을 때만 지운다
  if (lines.slice(0, i).some((l) => l.trim() && !DECO_LINE.test(l.trim()))) return content;
  lines.splice(i, 1);
  return lines.join("\n");
}
// 프롬프트에 넣을 본문: 머리의 @@ 장식 줄은 뺀다
function splitHead(content) {
  const lines = String(content ?? "").split("\n");
  let i = 0;
  while (i < lines.length && (!lines[i].trim() || DECO_LINE.test(lines[i].trim()))) i++;
  return { head: lines.slice(0, i).map((l) => l.trim()).filter(Boolean), rest: lines.slice(i) };
}
// 12-19 로어북 이름 겹침 막기 신고: 다른 도구(SGU 등)·리스바드 업데이트로 Dusk 문 앞뒤에 글이 붙으면 문을 못 알아봐 본문으로 여기고 한 겹 더 감쌌다
//   (안에 @@activate가 글로 들어가거나 문이 두 겹) → 짝이 맞는 닫힘을 세어 찾고, 문 밖에 붙은 글은 본문에 넣고, 안쪽에 겹친 Dusk 문은 벗긴다
const ifDepth = (line) => (line.match(/\{\{#if[\s:]/g) ?? []).length - (line.match(/\{\{\/if\}\}/g) ?? []).length;
function unwrap(rest) {
  const r = [...rest];
  while (r.length && !r[r.length - 1].trim()) r.pop();
  if (r.length >= 2 && GATE_OPEN.test(r[0].trim()) && r[r.length - 1].trim() === GATE_CLOSE && (closeOf(r, 0) === r.length - 1 || closeOf(r, 0) < 0)) {
    const inner = r.slice(1, -1);
    return { gated: true, body: inner.length && GATE_OPEN.test(inner[0].trim()) ? unwrap(inner).body : inner.join("\n") };   // 두 겹으로 감싼 것은 안쪽 문도 벗긴다
  }
  const o = r.findIndex((l) => GATE_OPEN.test(l.trim()));
  const c = o >= 0 ? closeOf(r, o) : -1;
  if (o < 0 || c < 0 || r[c].trim() !== GATE_CLOSE) return { gated: false, body: r.join("\n") };
  const pre = r.slice(0, o).filter((l) => !OWNED_DECO.test(l.trim())), post = r.slice(c + 1);
  return { gated: true, body: [...pre, unwrap(r.slice(o + 1, c)).body, ...post].join("\n").replace(/^\n+|\n+$/g, "") };
}
// 문 줄(o)과 짝이 맞는 {{/if}} 줄 번호. 못 찾으면 -1
function closeOf(r, o) {
  let d = 0;
  for (let i = o; i < r.length; i++) { d += ifDepth(r[i]); if (d <= 0) return i > o ? i : -1; }
  return -1;
}
export const isWrapped = (content) => unwrap(splitHead(content).rest).gated;
export function bodyOf(content) {
  return unwrap(splitHead(content).rest).body.trim();
}
// 규칙에 맞게 내용 머리와 CBS 문을 다시 만든다. 본문과 작성자의 다른 장식(@@probability 등)은 그대로 둔다.
export function nativeContent(content, rule, rid) {
  const { head, rest } = splitHead(content);
  const body = unwrap(rest).body;
  const keep = head.filter((l) => !OWNED_DECO.test(l));
  const place = [];
  if (rule.at === "depth") place.push(`@@depth ${Math.max(0, Number(rule.depth) || 0)}`);
  else if (rule.at === "bottom") place.push("@@depth 0");
  if (rule.role && rule.role !== "system") place.push(`@@role ${rule.role}`);
  return ["@@activate", "@@unrecursive", ...place, ...keep, `{{#if {{getvar::${gateVar(rid)}}}}}`, body, GATE_CLOSE].join("\n");
}
// 규칙을 끌 때: Dusk가 붙인 머리·CBS 문을 걷어 낸다
export function plainContent(content) {
  const { head, rest } = splitHead(content);
  const { gated, body } = unwrap(rest);
  if (!gated) return content;
  const keep = head.filter((l) => !/^@@(activate|unrecursive)(\s|$)/.test(l));
  return [...keep, body].join("\n");
}
export const isNativeSynced = (entry) => {
  const r = ruleOf(entry);
  return !r || entry.content === nativeContent(entry.content, r, ridOf(entry));
};
// 평가 결과 → 채팅 변수 (관리 항목 전부를 1/0으로)
export function gateValues(items, fired) {
  const on = new Set(fired.map((a) => a.rid));
  return Object.fromEntries(items.map((it) => [gateVar(it.rid), on.has(it.rid) ? "1" : "0"]));
}
// 간단한 CBS: {{char}}·{{bot}}·{{user}}·{{// 주석}}만 바꾼다
export function cbsLite(text, { char = "", user = "" } = {}) {
  return String(text ?? "")
    .replace(/\{\{\/\/[\s\S]*?\}\}/g, "")
    .replace(/\{\{comment:[\s\S]*?\}\}/gi, "")
    .replace(/\{\{(char|bot)\}\}/gi, char)
    .replace(/\{\{user\}\}/gi, user);
}

// ---------- 매칭 ----------
const norm = (s) => String(s ?? "").toLowerCase().replace(/\{\{\/\/[\s\S]*?\}\}/g, "");
function splitKeys(s) {
  return String(s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
}
// 이름 경계: '김민'이 '김민수'에는 안 걸리고 '김민이·김민에게'에는 걸린다.
// 앞 글자가 한글·영문·숫자면 안 걸린다 ('얀'↛'하얀', '시하'↛'지시하는'). 뒤에는 조사·호칭·서술격 어미만 붙을 수 있다.
const PARTICLE = "(?:에게서|한테서|으로서|으로써|이라고|이라는|이라면|이었다|이었어|이었고|였다|였어|였고|이에요|이예요|예요|이야|이다|이고|이며|이나|이든|이랑|이란|이라|으로|에게|한테|께서|에서|부터|까지|처럼|보다|하고|마저|조차|밖에|라고|라는|라면|네|쪽|군|양|님|씨|은|는|이|가|을|를|의|에|와|과|도|로|만|께|랑|야|아|여|서|나|든|며|고|란|라|다|요)";
// 서술격(이다) 활용: 이 어간 뒤에는 어떤 어미가 와도 된다 ('얀이었는데', '시하였지만', '하나예요')
const COPULA = "(?:이었|였|이에|이어|이예|예요|이야|이라|이랑|이지|이죠|이니|이네|이면|이므|이라서|이어서)";
// 전역 기본값 (설정 탭): "off" 규칙별 설정만 | "short" 한글 1~2글자 키는 자동으로 | "all" 모든 키
let BOUNDARY = "short";
export function setBoundaryMode(m) {
  BOUNDARY = m === "off" || m === "all" ? m : "short";
}
const autoWhole = (k) => BOUNDARY === "all" || BOUNDARY === "short" && /^[가-힣]{1,2}$/.test(k);
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function wholeRe(k) {
  return new RegExp(`(?<![가-힣A-Za-z0-9])${escRe(k)}(?=$|[^가-힣A-Za-z0-9]|${PARTICLE}{1,3}(?![가-힣])|${COPULA})`, "i");
}
// 흔한 낱말 이름 ('하늘'·'유리'처럼 일반 낱말과 같은 이름): 이름 경계로 걸리고, 다음 중 하나가 있을 때만 인정
//   ① 부르는 말: 하늘아 · 하늘야 · 하늘 씨 · 하늘님   ② 확인 단어(성·별명·직업 등)가 찾는 범위 안에 있음
//   ③ 최근 3턴 안에 이 항목이 켜진 적 있음 (이미 등장한 인물이면 대화를 이어 감)
const VOC = "(?:\\s?(?:씨|님|양|군|선배|후배|언니|오빠|누나|형)|아|야|이여|여)";
function commonHit(k, texts, { confirm = [], recent = false } = {}) {
  const re = wholeRe(k);
  if (!texts.some((t) => re.test(String(t ?? "")))) return false;
  if (recent) return true;
  const voc = new RegExp(`(?<![가-힣A-Za-z0-9])${escRe(k)}${VOC}${PARTICLE}{0,3}(?![가-힣])`, "i");
  if (texts.some((t) => voc.test(String(t ?? "")))) return true;
  return confirm.some((w) => texts.some((t) => norm(t).replace(/ /g, "").includes(norm(w).replace(/ /g, ""))));
}
function keyHit(keys, texts, { regex = false, all = false, whole = false, common = null } = {}) {
  if (!keys.length) return false;
  const test = (k) => {
    if (!regex && common?.keys.has(k.trim())) return commonHit(k.trim(), texts, common);
    if (!regex && (whole || autoWhole(k.trim()))) {
      const re = wholeRe(k.trim());
      return texts.some((t) => re.test(String(t ?? "")));
    }
    if (regex) {
      const m = /^\/(.*)\/([a-z]*)$/s.exec(k);
      if (!m) return false;
      try {
        const re = new RegExp(m[1], m[2]);
        return texts.some((t) => {
          re.lastIndex = 0;
          return re.test(t);
        });
      } catch {
        return false;
      }
    }
    const kk = norm(k).replace(/ /g, "");
    return kk && texts.some((t) => norm(t).replace(/ /g, "").includes(kk));
  };
  return all ? keys.every(test) : keys.some(test);
}
function cmp(a, op, b) {
  if (op === "있음") return a !== void 0 && a !== null && String(a) !== "" && String(a) !== "null";
  if (op === "없음") return a === void 0 || a === null || String(a) === "" || String(a) === "null";
  if (op === "포함") return String(b ?? "") !== "" && String(a ?? "").includes(String(b));
  if (op === "미포함") return !String(a ?? "").includes(String(b ?? ""));
  const na = Number(a), nb = Number(b);
  const numeric = String(a ?? "").trim() !== "" && String(b ?? "").trim() !== "" && !isNaN(na) && !isNaN(nb);
  switch (op) {
    case "=": return numeric ? na === nb : String(a ?? "") === String(b ?? "");
    case "!=": return numeric ? na !== nb : String(a ?? "") !== String(b ?? "");
    case ">": return numeric && na > nb;
    case "<": return numeric && na < nb;
    case ">=": return numeric && na >= nb;
    case "<=": return numeric && na <= nb;
  }
  return false;
}

// ---------- 모으기 ----------
// 여러 출처(캐릭터·채팅·모듈)의 로어북에서 관리 항목만 모은다. 같은 rid가 여럿이면 먼저 나온 것을 쓴다.
export function collectManaged(entries) {
  const out = [];
  const seen = new Set();
  for (const e of entries ?? []) {
    if (!e || e.mode === "folder" || e.enabled === false) continue;
    const rule = ruleOf(e);
    if (!rule || rule.on === false) continue;
    const rid = ridOf(e) || `name:${e.comment ?? ""}`;
    if (seen.has(rid)) continue;
    seen.add(rid);
    out.push({ rid, entry: e, rule });
  }
  // 폴더·소속·장소 정보
  const fmap = folderMap(entries);
  for (const it of out) {
    it.affs = affsOf(it.entry, fmap).map(folderIdOf);
    it.fid = isAff(it.entry) ? folderIdOf(it.entry) : null;
    it.aff = it.fid ? affOf(it.entry) : null;
    it.place = isPlace(it.entry) ? placeLinks(it.entry) : null;
    it.affv = personAff(it.entry);
    const pf = fmap.get(parentOf(it.entry)), dk = pf ? deckOf(pf) : null;
    if (dk) { const w = dk.prob[it.rid]; it.deck = { fid: folderIdOf(pf), name: affName(pf) || pf.comment || "", every: dk.every, n: dk.n, w: w === void 0 || w === "" || isNaN(Number(w)) ? 100 : Number(w) }; }
  }
  return out;
}

// ---------- 켜질 때 변수 ----------
// 규칙의 set: [{ name, op: '='|'+'|'-'|'*'|'/'|'expr', val }]. 새로 켜진 항목(지속으로 이어진 것은 제외)이 순서대로 채팅 변수를 바꾼다.
// expr(수식): 숫자·변수 이름·+ - * / % ^ ( )·min max abs floor ceil round clamp rand·turn(턴). eval은 쓰지 않고 직접 해석한다.
const IDENT = /[A-Za-z_가-힣][A-Za-z0-9_가-힣]*/y;
const NUM = /(?:\d+\.?\d*|\.\d+)/y;
function tokenize(src) {
  const out = [];
  let i = 0;
  const str = String(src ?? "");
  while (i < str.length) {
    const ch = str[i];
    if (/\s/.test(ch)) { i++; continue; }
    NUM.lastIndex = i;
    let m = NUM.exec(str);
    if (m) { out.push({ k: "n", v: Number(m[0]) }); i += m[0].length; continue; }
    IDENT.lastIndex = i;
    m = IDENT.exec(str);
    if (m) { out.push({ k: "id", v: m[0] }); i += m[0].length; continue; }
    if ("+-*/%^(),".includes(ch)) { out.push({ k: ch }); i++; continue; }
    throw new Error(`'${ch}'는 수식에서 쓸 수 없어요`);
  }
  return out;
}
const FUNCS = { min: (a) => Math.min(...a), max: (a) => Math.max(...a), abs: (a) => Math.abs(a[0]), floor: (a) => Math.floor(a[0]), ceil: (a) => Math.ceil(a[0]), round: (a) => Math.round(a[0]), clamp: (a) => Math.min(Math.max(a[0], a[1]), a[2]) };
const ARITY = { min: [1, 99], max: [1, 99], abs: [1, 1], floor: [1, 1], ceil: [1, 1], round: [1, 1], clamp: [3, 3], rand: [0, 2] };
// 수식 계산. ctx: { get(이름) → 값, turn, rng }. 오류면 Error
export function evalExpr(src, ctx = {}) {
  const t = tokenize(src);
  if (!t.length) throw new Error("수식이 비어 있어요");
  let p = 0;
  const peek = () => t[p]?.k;
  const eat = (k) => {
    if (t[p]?.k !== k) throw new Error(k === ")" ? "괄호가 닫히지 않았어요" : `'${k}'가 있어야 해요`);
    return t[p++];
  };
  const num = (v) => {
    const n = Number(v);
    return v === void 0 || v === null || v === "" || isNaN(n) ? 0 : n;
  };
  const expr = () => {
    let v = term();
    while (peek() === "+" || peek() === "-") v = t[p++].k === "+" ? v + term() : v - term();
    return v;
  };
  const term = () => {
    let v = power();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const k = t[p++].k, r = power();
      if ((k === "/" || k === "%") && r === 0) throw new Error("0으로 나눌 수 없어요");
      v = k === "*" ? v * r : k === "/" ? v / r : v % r;
    }
    return v;
  };
  const power = () => {
    const b = unary();
    return peek() === "^" ? (p++, Math.pow(b, power())) : b;
  };
  const unary = () => peek() === "-" ? (p++, -unary()) : peek() === "+" ? (p++, unary()) : primary();
  const primary = () => {
    const x = t[p];
    if (!x) throw new Error("수식이 중간에 끝났어요");
    if (x.k === "n") { p++; return x.v; }
    if (x.k === "(") { p++; const v = expr(); eat(")"); return v; }
    if (x.k === "id") {
      p++;
      if (peek() === "(") {
        const name = x.v.toLowerCase();
        if (!(name in ARITY)) throw new Error(`'${x.v}' 함수는 없어요`);
        p++;
        const args = [];
        if (peek() !== ")") {
          args.push(expr());
          while (peek() === ",") { p++; args.push(expr()); }
        }
        eat(")");
        const [lo, hi] = ARITY[name];
        if (args.length < lo || args.length > hi) throw new Error(`${x.v}()의 값 개수가 맞지 않아요`);
        if (name === "rand") {
          const r = (ctx.rng ?? Math.random)();
          if (!args.length) return r;
          const a = Math.min(args[0], args[1] ?? args[0]), b = Math.max(args[0], args[1] ?? args[0]);
          return a + Math.floor(r * (Math.floor(b) - Math.ceil(a) + 1));
        }
        return FUNCS[name](args);
      }
      if (x.v === "turn" || x.v === "턴") return Number(ctx.turn) || 0;
      return num(ctx.get?.(x.v));
    }
    throw new Error(`'${x.k}'가 여기 올 수 없어요`);
  };
  const v = expr();
  if (p < t.length) throw new Error(`'${t[p].k === "n" ? t[p].v : t[p].v ?? t[p].k}'를 해석할 수 없어요`);
  if (!isFinite(v)) throw new Error("계산 결과가 숫자가 아니에요");
  return v;
}
// 쓸 수 있는 수식인지 확인 (이름은 아무 값이나 넣어 본다). 오류 글 또는 null
export function checkExpr(src) {
  try {
    evalExpr(src, { get: () => 1, turn: 1, rng: () => 0.5 });
    return null;
  } catch (e) {
    return e.message;
  }
}
const fmtNum = (v) => String(Math.round(v * 1e6) / 1e6);
// 이 규칙들이 매번 다른 결과를 낼 수 있나(확률·고르기·덱·수식 확률·소속 확률/최대 인원). 리롤 대비 계산을 다시 쓸지 정한다.
// 플러그인 런타임(data/lorerules.js)과 봇 Lua 데이터(lorelua.js)가 같은 판단을 쓰도록 한 곳에 둔다.
export function hasRandom(items) {
  return items.some((it) => {
    if (Number(it.rule.prob ?? 100) < 100 || (it.rule.chain ?? []).some((c) => Number(c.prob ?? 100) < 100)) return true;
    if (pickOf(it.rule.chainPick) && (it.rule.chain ?? []).length > 1) return true;
    if (it.deck) return true;
    const isExpr = (p) => p !== void 0 && p !== null && p !== "" && typeof p !== "number" && isNaN(Number(p));
    if (isExpr(it.rule.prob) || (it.rule.chain ?? []).some((c) => isExpr(c.prob))) return true; // 연쇄 고르기는 대상이 둘 이상이면 매번 다를 수 있다
    const a = affOf(it.entry);
    return !!a && (!!a.pick || a.max !== "" || a.def < 100 || Object.values(a.prob).some((p) => p !== "" && Number(p) < 100));
  });
}

export const setTargets = (items) => [...new Set(items.flatMap((it) => [...(it.rule.set ?? []).map((x) => String(x.name ?? "").trim()).filter(Boolean), ...(it.affv ? [it.affv.var, it.affv.var + "_d"] : [])]))];
// 인물별 호감도 기본 동작(낱말 감지): 방금 내 말에 그 인물이 나오고 따뜻한 말만 있으면 +step, 차가운 말만 있으면 -step(둘 다면 그대로).
// 처음엔 시작값을 써 둔다. 규칙(set)이 같은 턴에 바꾼 값 위에 더한다. out에 바로 쓴다(applySets 결과와 같은 모양). Lua의 applyAffinity와 같은 계산.
export function applyAffinity(items, messages, vars, out) {
  const get = (n) => (n in out ? out[n] : vars?.["$" + n]);
  const last = [...(messages ?? [])].reverse().find((m) => m.role === "user");
  const text = String(last?.data ?? ""), low = text.replace(/[A-Z]/g, (c) => c.toLowerCase()); // Lua string.lower와 같게 영문만 소문자로
  const warm = WARM_WORDS.some((w) => low.includes(w)), cold = COLD_WORDS.some((w) => low.includes(w));
  for (const it of items) {
    const a = it.affv; if (!a) continue;
    if (String(vars?.["$" + a.var + "_w"] ?? "") === "1") continue;
    const raw = get(a.var), cur = raw === void 0 || raw === null || raw === "" || isNaN(Number(raw)) ? null : Number(raw);
    const said = !!text && !it.entry.useRegex && keyHit(splitKeys(it.entry.key), [text], { whole: !!it.rule.whole });
    const d = said ? (warm && !cold ? a.step : cold && !warm ? -a.step : 0) : 0;
    if (cur === null) out[a.var] = fmtNum(Math.max(a.min, Math.min(a.max, a.start + d)));
    else if (d) out[a.var] = fmtNum(Math.max(a.min, Math.min(a.max, cur + d)));
    if (said) out[a.var + "_d"] = fmtNum(d);
  }
  return out;
}
// vars: scriptstate 모양({ '$이름': 값 }). 반환: { 이름: 새 값(문자열) } (바뀐 것만). 계산할 수 없는 항목(0으로 나누기·수식 오류)은 건너뛴다.
export function applySets(fired, vars, { turn = 0, rng = Math.random } = {}) {
  const out = {};
  const get = (n) => n in out ? out[n] : vars?.["$" + n];
  const asNum = (v) => {
    const n = Number(v);
    return v === void 0 || v === null || v === "" || isNaN(n) ? 0 : n;
  };
  for (const a of fired) {
    if (a.why === "지속") continue;
    for (const x of a.rule.set ?? []) {
      const n = String(x.name ?? "").trim();
      if (!n) continue;
      // 게이지(2.4.0): every턴마다만, 결과는 min~max 안으로
      const ev = Math.floor(Number(x.every)); if (ev > 1 && turn % ev !== 0) continue;
      try {
        const cur = asNum(get(n)), d = asNum(x.val);
        switch (x.op) {
          case "+": out[n] = fmtNum(cur + d); break;
          case "-": out[n] = fmtNum(cur - d); break;
          case "*": out[n] = fmtNum(cur * d); break;
          case "/":
            if (d === 0) continue;
            out[n] = fmtNum(cur / d);
            break;
          case "expr": out[n] = fmtNum(evalExpr(x.val, { get, turn, rng })); break;
          default: out[n] = String(x.val ?? "");
        }
        const lo = x.min === void 0 || x.min === "" ? NaN : Number(x.min), hi = x.max === void 0 || x.max === "" ? NaN : Number(x.max), cv = Number(out[n]);
        if (out[n] !== "" && !isNaN(cv) && (!isNaN(lo) || !isNaN(hi))) out[n] = fmtNum(Math.min(isNaN(hi) ? Infinity : hi, Math.max(isNaN(lo) ? -Infinity : lo, cv)));
      } catch {
      }
    }
  }
  return out;
}

// ---------- 평가 ----------
// messages: [{ role: 'user'|'char', data }] (채팅 순서). turn: 사용자 메시지 수.
// state: { f: { rid: [turn, ...] } 켜진 턴 기록, t: { rid: [turn, ...] } 새로 켜진(지속 제외) 턴 기록 }. 현재 턴 이상 기록은 무시(다시 생성·되돌리기 대응).
// 반환: { fired: [{ rid, entry, rule, why }], state(새 기록), trace(항목별 왜 켜지고 안 켜졌는지) }
export function evaluate({ items, messages = [], turn = 0, state = {}, vars = {}, rng = Math.random, ignoreProb = false }) {
  const pick = (src) => {
    const o = {};
    for (const [rid, turns] of Object.entries(src ?? {})) {
      const t = (Array.isArray(turns) ? turns : []).filter((x) => typeof x === "number" && x < turn);
      if (t.length) o[rid] = t;
    }
    return o;
  };
  const hist = pick(state?.f);
  const trig = pick(state?.t);
  const byRid = new Map(items.map((x) => [x.rid, x]));
  const nameOf = (rid) => byRid.get(rid)?.entry.comment || rid || "?";
  const textsFor = (scan, who = "any", tag = "") => {
    if (who === "input") { const last = messages.findLast((m) => m.role === "user"); return last ? [tagOnly(last.data ?? "", tag)] : []; }  // 방금 입력: 가장 최근 내 말 하나
    const n = Math.max(1, Number(scan) || 4);
    return messages.slice(-n).filter((m) => who === "any" || m.role === who).map((m) => tagOnly(m.data ?? "", tag));
  };
  const commonOf = (it) => {
    if (!it.rule.common) return null;
    const ks = splitKeys(it.rule.commonKeys);
    const keys = new Set(ks.length ? ks : splitKeys(it.entry.key).slice(0, 1));
    const h = hist[it.rid] ?? [];
    return { keys, confirm: splitKeys(it.rule.commonWords), recent: h.some((t) => turn - t <= 3) };
  };
  const holdOf = (it) => Math.max(0, Math.floor(Number(it.rule.hold) || 0));
  const blocked = (it) => {
    const h = hist[it.rid];
    if (!h?.length) return false;
    if (it.rule.once === "chat") return true;
    if (it.rule.once === "cooldown") return turn - Math.max(...h) <= Math.max(1, Number(it.rule.cool) || 1);
    return false;
  };
  // 확률: 숫자 또는 수식(2.4.0, 예: aff_히나 / 3 · 변수·turn·rand 사용). 수식이 틀리면 0. 확률 값을 먼저 정한 뒤 굴린다(Lua와 같은 순서)
  const probVal = (p) => {
    if (p === void 0 || p === null || p === "") return 100;
    const n = Number(p);
    if (typeof p === "number" || (!isNaN(n) && String(p).trim() !== "")) return n;
    try { const v = evalExpr(String(p), { get: (k) => vars?.["$" + k], turn, rng }); return Number.isFinite(v) ? v : 0; } catch { return 0; }
  };
  const roll = (p) => { if (ignoreProb) return true; const pv = probVal(p); return rng() * 100 < pv; };
  const active = new Map();
  const rolled = new Map();
  // 지속: 새로 켜진 뒤 N턴 동안(켜진 턴 포함) 조건·확률 없이 계속 켜 둔다
  for (const it of items) {
    const n = holdOf(it);
    if (n > 1 && (trig[it.rid] ?? []).some((t) => turn - t < n)) active.set(it.rid, { ...it, why: "지속" });
  }
  const countHits = (it, c) => {
    const who = c.in || "any", keys = splitKeys(c.keys);
    return messages.filter((m) => who === "any" || m.role === who).filter((m) => keyHit(keys, [m.data ?? ""], { regex: !!c.regex, whole: !!it.rule.whole })).length;
  };
  const inRange = (n, c) => n >= (c.min === void 0 || c.min === "" ? 1 : Number(c.min)) && (c.max === void 0 || c.max === "" || n <= Number(c.max));
  const condOk = (it, c) => {
    switch (c.t) {
      case "keys": {
        const e = it.entry;
        const texts = textsFor(it.rule.scan, "any", it.rule.scanTag);
        const o = { regex: !!e.useRegex, whole: !!it.rule.whole, common: commonOf(it) };
        if (!keyHit(splitKeys(e.key), texts, o)) return false;
        if (e.selective && splitKeys(e.secondkey).length) return keyHit(splitKeys(e.secondkey), texts, o);
        return true;
      }
      case "notext":
        return !keyHit(splitKeys(c.keys), textsFor(c.scan ?? it.rule.scan, c.in || "any", it.rule.scanTag), { regex: !!c.regex, all: !!c.all, whole: !!it.rule.whole });
      case "text":
        return keyHit(splitKeys(c.keys), textsFor(c.scan ?? it.rule.scan, c.in || "any", it.rule.scanTag), { regex: !!c.regex, all: !!c.all, whole: !!it.rule.whole });
      case "var":
        return cmp(vars[c.name] ?? vars["$" + c.name], c.op || "=", c.val);
      case "turn":
        return (c.min === void 0 || c.min === "" || turn >= Number(c.min)) && (c.max === void 0 || c.max === "" || turn <= Number(c.max));
      case "count":
        return splitKeys(c.keys).length > 0 && inRange(countHits(it, c), c);
      case "times":
        return inRange((hist[c.rid || it.rid] ?? []).length, c);
      case "with":
        return active.has(c.rid);
      case "without":
        return !active.has(c.rid);
    }
    return true;
  };
  const condsOk = (it) => {
    const cs = it.rule.cond ?? [];
    if (!cs.length) return true;
    return it.rule.mode === "any" ? cs.some((c) => condOk(it, c)) : cs.every((c) => condOk(it, c));
  };
  const add = (it, why) => {
    active.set(it.rid, { ...it, why });
    return true;
  };
  // 소속: 장소나 구성원 때문에 켜질 때의 이유 (없으면 null)
  const affItems = items.filter((it) => it.aff);
  const inAff = (x, fid) => (x.affs ?? []).includes(fid);
  const affTrig = (it) => {
    if (!it.aff) return null;
    for (const [rid, a] of active) {
      const x = byRid.get(rid);
      if (!x || rid === it.rid) continue;
      if (x.place && (x.affs?.[0] === it.fid || x.place.includes(it.fid))) return `장소 '${affName(x.entry) || rid}' 켜짐`;
    }
    for (const [rid, a] of active) {
      const x = byRid.get(rid);
      if (!x || x.place || rid === it.rid || !inAff(x, it.fid)) continue;
      // 다른 소속 때문에 켜진 구성원은 세지 않는다 (소속끼리 줄줄이 켜지는 것 방지)
      if (!String(a.why).startsWith("소속")) return `구성원 '${nameOf(rid)}' 켜짐`;
    }
    return null;
  };
  const expanded = new Set();
  const affMiss = new Map();
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (const it of items) {
      const cur = active.get(it.rid);
      if (cur && cur.why !== "지속") continue;
      if (blocked(it)) continue;
      const why = condsOk(it) ? "조건" : affTrig(it);
      if (!why) continue;
      if (!rolled.has(it.rid)) rolled.set(it.rid, roll(it.rule.prob));
      if (rolled.get(it.rid)) changed = add(it, why === "조건" ? "조건" : `소속 켜짐: ${why}`) || changed;
    }
    // 이벤트 덱: 덱마다 한 번(첫 차례). every턴마다 n개를 비율로, 이번 바퀴(멤버 수 ÷ n 차례)의 뽑기 턴에 이미 켜진 항목은 빼고. 다 나왔으면 새 바퀴
    if (pass === 0) {
      const decks = new Map();
      for (const it of items) if (it.deck) { if (!decks.has(it.deck.fid)) decks.set(it.deck.fid, []); decks.get(it.deck.fid).push(it); }
      for (const [, mem] of decks) {
        const dk = mem[0].deck; if (turn < dk.every || turn % dk.every !== 0) continue;
        const per = Math.max(1, Math.ceil(mem.length / dk.n)), draw = turn / dk.every, start = (Math.floor((draw - 1) / per) * per + 1) * dk.every;
        const used = (it) => (hist[it.rid] ?? []).some((t) => t >= start && t < turn && t % dk.every === 0);
        let cands = mem.filter((it) => !active.has(it.rid) && !blocked(it) && !used(it));
        if (!cands.length) cands = mem.filter((it) => !active.has(it.rid) && !blocked(it));
        const got = ignoreProb ? cands : pickWeighted(cands.map((it) => ({ it, w: it.deck.w })), dk.n, rng);
        for (const it of got) changed = add(it, `덱: ${dk.name}`) || changed;
      }
    }
    // 켜진 소속 → 구성원 (소속마다 한 번만 굴린다. 장소·하위 소속 폴더는 굴리지 않는다)
    for (const g of affItems) {
      const ga = active.get(g.rid);
      if (!ga || expanded.has(g.rid)) continue;
      // 구성원(또는 하위 소속)이 먼저 켜져서 따라 켜진 소속은 정보만 들어오고, 다른 구성원·소속을 데려오지 않는다.
      // 소속 자신의 키·연결된 장소로 켜졌을 때만 구성원을 뽑는다.
      if (String(ga.why).startsWith("소속 켜짐: 구성원")) { expanded.add(g.rid); continue; }
      expanded.add(g.rid);
      const a = g.aff;
      const gname = affName(g.entry) || g.rid;
      let pass2 = [];
      for (const tgt of items) {
        // 하위 소속 고르기가 켜진 소속은 바로 들어 있는 구성원만 굴린다 (하위 소속 구성원은 뽑힌 하위 소속이 데려온다)
        if (tgt.place || tgt.aff || !(a.pick ? tgt.affs?.[0] === g.fid : inAff(tgt, g.fid)) || active.has(tgt.rid) || blocked(tgt)) continue;
        const p = a.prob[tgt.rid] === void 0 || a.prob[tgt.rid] === "" ? a.def : Number(a.prob[tgt.rid]);
        if (roll(p)) pass2.push(tgt);
        else affMiss.set(tgt.rid, `소속 '${gname}'에서 확률 ${p}%에 안 뽑혔어요`);
      }
      const max = Number(a.max);
      if (a.max !== "" && max >= 0 && pass2.length > max) {
        for (let i = pass2.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [pass2[i], pass2[j]] = [pass2[j], pass2[i]];
        }
        for (const x of pass2.slice(max)) affMiss.set(x.rid, `소속 '${gname}'에서 최대 ${max}명에 안 들었어요`);
        pass2 = pass2.slice(0, max);
      }
      for (const tgt of pass2) changed = add(tgt, `소속: ${gname}`) || changed;
      // 하위 소속 고르기: 바로 아래 하위 소속 중 n개를 확률 비율로 → 뽑힌 하위 소속은 다음 차례에 자기 구성원을 펼친다
      if (a.pick) {
        const subs = affItems.filter((x) => x.affs?.[0] === g.fid && !active.has(x.rid) && !blocked(x));
        const pool = subs.map((x) => ({ it: x, w: a.prob[x.rid] === void 0 || a.prob[x.rid] === "" ? a.def : Number(a.prob[x.rid]) || 0 }));
        const got = ignoreProb ? subs : pickWeighted(pool, a.pick.n, rng);
        for (const x of subs) if (!got.includes(x)) affMiss.set(x.rid, `소속 '${gname}'의 하위 소속 중 ${a.pick.n}개만 골라서 안 뽑혔어요`);
        for (const x of got) changed = add(x, `소속 켜짐: 상위 소속 '${gname}'에서 뽑힘`) || changed;
      }
    }
    // 같이 켜기(연쇄): 켜진 항목이 지정한 항목을 확률로 같이 켠다 (항목 쌍마다 한 번만 굴린다)
    for (const a of [...active.values()]) {
      // 구성원 때문에 따라 켜진 소속(몇 단계 중첩이든)은 정보만 들어오고 연쇄도 내보내지 않는다
      if (String(a.why).startsWith("소속 켜짐: 구성원")) continue;
      // 연쇄 고르기 (2.4.0): 대상 중 n개만 확률 비율로 고른다 (켜진 항목마다 한 번만)
      const cp = pickOf(a.rule.chainPick);
      if (cp) {
        const key = `${a.rid}>*`;
        if (rolled.has(key)) continue;
        rolled.set(key, true);
        const seen = new Set(), pool = [];
        for (const c of a.rule.chain ?? []) { const tgt = byRid.get(c.rid); if (!tgt || seen.has(tgt.rid) || active.has(tgt.rid) || blocked(tgt)) continue; seen.add(tgt.rid); pool.push({ it: tgt, w: probVal(c.prob) || 0 }); }
        const got = ignoreProb ? pool.map((x) => x.it) : pickWeighted(pool, cp.n, rng);
        for (const tgt of got) changed = add(tgt, `연쇄: ${a.entry.comment || a.rid}`) || changed;
        continue;
      }
      for (const c of a.rule.chain ?? []) {
        const tgt = byRid.get(c.rid);
        if (!tgt || active.has(tgt.rid) || blocked(tgt)) continue;
        const key = `${a.rid}>${tgt.rid}`;
        if (rolled.has(key)) continue;
        rolled.set(key, roll(c.prob));
        if (rolled.get(key)) changed = add(tgt, `연쇄: ${a.entry.comment || a.rid}`) || changed;
      }
    }
    if (!changed) break;
  }
  // 'without' 조건은 최종 결과로 다시 확인 (나중에 켜진 항목 때문에 무효가 된 경우)
  for (const a of [...active.values()]) {
    if (a.why !== "조건") continue;
    if ((a.rule.cond ?? []).some((c) => c.t === "without") && !condsOk(a)) active.delete(a.rid);
  }
  // 그룹: 같은 그룹은 한 턴에 하나만 (삽입 순서가 큰 것, 같으면 먼저 나온 것)
  const groups = new Map();
  for (const a of active.values()) {
    const g = String(a.rule.group ?? "").trim();
    if (!g) continue;
    const cur = groups.get(g);
    if (!cur || (Number(a.entry.insertorder) || 0) > (Number(cur.entry.insertorder) || 0)) groups.set(g, a);
  }
  // 같은 항목을 여러 소속에 복사해 둔 경우: 이름과 본문이 같으면 한 번만 넣는다
  const seenBody = new Map();
  const dup = new Map();
  const fired = [...active.values()].filter((a) => {
    const g = String(a.rule.group ?? "").trim();
    if (g && groups.get(g) !== a) return false;
    const k = `${String(a.entry.comment ?? "").trim()}\u0000${bodyOf(a.entry.content)}`;
    if (seenBody.has(k)) {
      dup.set(a.rid, seenBody.get(k));
      return false;
    }
    seenBody.set(k, a);
    return true;
  });
  const f = { ...hist }, t = { ...trig };
  for (const a of fired) {
    f[a.rid] = [...(f[a.rid] ?? []), turn].slice(-MAX_HIST);
    if (a.why !== "지속") t[a.rid] = [...(t[a.rid] ?? []), turn].slice(-MAX_HIST);
  }
  // 시험·로그용: 항목마다 왜 켜졌고 왜 안 켜졌는지
  const label = (it, c) => {
    switch (c.t) {
      case "keys": return `키 일치(${String(it.entry.key ?? "").trim() || "키 없음"})`;
      case "text": return `'${c.keys ?? ""}' 있음`;
      case "notext": return `'${c.keys ?? ""}' 없음`;
      case "var": return `변수 ${c.name ?? "?"} ${VAR_OP_LABEL[c.op || "="] ?? c.op} ${c.val ?? ""}`.trim() + ` (지금 ${vars[c.name] ?? vars["$" + c.name] ?? "없음"})`;
      case "turn": return `턴 ${c.min ?? ""}~${c.max ?? ""} (지금 ${turn}턴)`;
      case "count": return `'${c.keys ?? ""}' ${c.min || 1}번 이상 (지금 ${countHits(it, c)}번)`;
      case "times": return `'${c.rid ? nameOf(c.rid) : "이 항목"}' ${c.min || 1}번 이상 켜짐 (지금 ${(hist[c.rid || it.rid] ?? []).length}번)`;
      case "with": return `'${nameOf(c.rid)}' 켜짐`;
      case "without": return `'${nameOf(c.rid)}' 안 켜짐`;
    }
    return c.t;
  };
  const firedSet = new Set(fired.map((a) => a.rid));
  const trace = items.map((it) => {
    const name = it.entry.comment || it.rid;
    if (firedSet.has(it.rid)) return { rid: it.rid, name, on: true, why: active.get(it.rid).why };
    let why;
    if (dup.has(it.rid)) why = `같은 이름·내용의 항목이 이미 들어가요 (${dup.get(it.rid).why})`;
    else if (active.has(it.rid)) why = `같은 그룹 '${String(it.rule.group).trim()}'의 다른 항목이 먼저 켜졌어요`;
    else if (blocked(it)) why = it.rule.once === "chat" ? "이미 켜져서 쉬는 중 (채팅에서 한 번만)" : `쿨다운 중 (${Math.max(1, Number(it.rule.cool) || 1)}턴 쉬기)`;
    else if (affMiss.has(it.rid)) why = affMiss.get(it.rid);
    else if (!condsOk(it)) {
      const bad = (it.rule.cond ?? []).filter((c) => !condOk(it, c)).map((c) => label(it, c));
      why = `${it.rule.mode === "any" ? "맞는 조건이 없어요" : "안 맞는 조건"}: ${bad.join(" / ")}`;
    } else if (rolled.get(it.rid) === false) why = `조건은 맞았지만 확률 ${it.rule.prob}%에서 안 켜졌어요`;
    else why = "다른 항목이 바뀌어 조건이 맞지 않게 됐어요";
    return { rid: it.rid, name, on: false, why };
  });
  return { fired, state: { f, t }, trace };
}

// ---------- 배치 ----------
// formated: 리스가 보내려는 메시지 배열(OpenAIChat[]). fired의 내용을 규칙의 위치에 넣는다.
export function inject(formated, fired, { char = "", user = "" } = {}) {
  const out = [...formated];
  if (!fired.length) return out;
  const firstChat = (() => {
    const i = out.findIndex((m) => m.role !== "system");
    return i < 0 ? out.length : i;
  })();
  let end = out.length;
  if (end > firstChat && out[end - 1].role === "assistant" && end - 1 > firstChat) {
    // 마지막이 미리 채우기(prefill)면 그 앞까지를 대화 끝으로 본다
    const prev = out[end - 2];
    if (prev?.role === "user") end -= 1;
  }
  const slots = new Map();
  for (const a of fired) {
    const r = a.rule;
    let idx;
    if (r.at === "bottom") idx = end;
    else if (r.at === "depth") idx = Math.max(firstChat, end - Math.max(0, Number(r.depth) || 0));
    else idx = firstChat;
    const role = ["system", "user", "assistant"].includes(r.role) ? r.role : "system";
    const k = `${idx}|${role}`;
    if (!slots.has(k)) slots.set(k, { idx, role, parts: [] });
    slots.get(k).parts.push({ order: Number(a.entry.insertorder) || 0, text: cbsLite(bodyOf(a.entry.content), { char, user }) });
  }
  const list = [...slots.values()].sort((a, b) => b.idx - a.idx);
  for (const s of list) {
    const content = s.parts.sort((a, b) => b.order - a.order).map((p) => p.text).filter(Boolean).join("\n\n");
    if (!content) continue;
    out.splice(s.idx, 0, { role: s.role, content, memo: "dusk-lore" });
  }
  return out;
}

// ---------- 검증 ----------
// lorebook 배열을 보고 문제 목록을 돌려준다: [{ level: 'err'|'warn', index, msg }]
export function validateRules(lorebook) {
  const out = [];
  const list = lorebook ?? [];
  const rids = new Map();
  list.forEach((l, i) => {
    const rid = ridOf(l);
    if (!rid) return;
    if (rids.has(rid)) out.push({ level: "err", index: i, msg: `로어북 '${l.comment || i + 1}': 규칙 식별자가 '${list[rids.get(rid)].comment || rids.get(rid) + 1}'와 같아요 (복제한 항목이면 규칙을 껐다 켜 주세요)` });
    else rids.set(rid, i);
  });
  const name = (l, i) => `로어북 '${l.comment || i + 1}'`;
  list.forEach((l, i) => {
    const r = ruleOf(l);
    if (!r || r.on === false || l.mode === "folder") return;
    const n = name(l, i);
    if (!isNativeSynced(l)) out.push({ level: "warn", index: i, msg: `${n}: 내용 머리(@@activate·{{#if}})가 규칙과 달라요. 저장하면 자동으로 맞춰져요` });
    if (!bodyOf(l.content) && !isAff(l)) out.push({ level: "warn", index: i, msg: `${n}: 넣을 내용이 비어 있어요` });
    const p = Number(r.prob);
    if (isNaN(p) || p < 0 || p > 100) out.push({ level: "err", index: i, msg: `${n}: 확률은 0~100이어야 해요` });
    if (r.once === "cooldown" && !(Number(r.cool) >= 1)) out.push({ level: "err", index: i, msg: `${n}: 쿨다운 턴 수는 1 이상이어야 해요` });
    if (r.at === "depth" && !(Number(r.depth) >= 0)) out.push({ level: "err", index: i, msg: `${n}: 깊이는 0 이상이어야 해요` });
    if (!(r.cond ?? []).length && !(r.chain ?? []).length && p >= 100 && r.once === "none") out.push({ level: "warn", index: i, msg: `${n}: 조건이 없어 매 턴 켜져요` });
    for (const c of r.cond ?? []) {
      if (c.t === "keys" && !splitKeys(l.key).length) out.push({ level: "warn", index: i, msg: `${n}: '키' 조건이 있지만 활성화 키가 비어 있어요` });
      if ((c.t === "text" || c.t === "notext") && !splitKeys(c.keys).length) out.push({ level: "warn", index: i, msg: `${n}: 단어 조건에 단어가 없어요` });
      if (c.t === "var" && !String(c.name ?? "").trim()) out.push({ level: "err", index: i, msg: `${n}: 변수 조건에 변수 이름이 없어요` });
      if (c.t === "count" && !splitKeys(c.keys).length) out.push({ level: "warn", index: i, msg: `${n}: 누적 단어 조건에 단어가 없어요` });
      if (c.t === "times" && c.rid && !rids.has(c.rid)) out.push({ level: "err", index: i, msg: `${n}: '켜진 횟수' 조건이 가리키는 항목이 없어요` });
      if ((c.t === "count" || c.t === "times") && c.min !== void 0 && c.min !== "" && !(Number(c.min) >= 0)) out.push({ level: "err", index: i, msg: `${n}: 횟수는 0 이상이어야 해요` });
      if ((c.t === "with" || c.t === "without") && !rids.has(c.rid)) out.push({ level: "err", index: i, msg: `${n}: 조건이 가리키는 항목이 없어요 (규칙이 꺼졌거나 지워짐)` });
      if ((c.t === "with" || c.t === "without") && c.rid === ridOf(l)) out.push({ level: "err", index: i, msg: `${n}: 조건이 자기 자신을 가리켜요` });
      if (((c.t === "text" || c.t === "notext") && c.regex) || (c.t === "keys" && l.useRegex)) {
        for (const k of splitKeys(c.t === "keys" ? l.key : c.keys)) {
          const m = /^\/(.*)\/([a-z]*)$/s.exec(k);
          try {
            if (!m) throw new Error("/패턴/플래그 모양이어야 해요");
            new RegExp(m[1], m[2]);
          } catch (e) {
            out.push({ level: "err", index: i, msg: `${n}: 정규식 '${k}' 오류 — ${e.message}` });
          }
        }
      }
    }
    if (r.hold !== void 0 && r.hold !== "" && !(Number(r.hold) >= 0)) out.push({ level: "err", index: i, msg: `${n}: 유지 턴 수는 0 이상이어야 해요` });
    for (const x of r.set ?? []) {
      if (!String(x.name ?? "").trim()) out.push({ level: "err", index: i, msg: `${n}: '켜질 때' 변수 이름이 비어 있어요` });
      if (["+", "-", "*", "/"].includes(x.op) && (String(x.val ?? "").trim() === "" || isNaN(Number(x.val)))) out.push({ level: "err", index: i, msg: `${n}: '${x.name}'의 값은 숫자여야 해요 (변수를 쓰려면 '수식'을 고르세요)` });
      if (x.op === "/" && Number(x.val) === 0) out.push({ level: "err", index: i, msg: `${n}: '${x.name}'를 0으로 나눌 수 없어요` });
      if (x.op === "expr") {
        const er = checkExpr(x.val);
        if (er) out.push({ level: "err", index: i, msg: `${n}: '${x.name}' 수식 오류 — ${er}` });
      }
      if (String(x.name ?? "").startsWith("da_")) out.push({ level: "warn", index: i, msg: `${n}: 변수 '${x.name}'는 Dusk가 쓰는 이름(da_)이에요. 다른 이름을 쓰세요` });
    }
    const af = affOf(l);
    if (af) {
      for (const [m, mp] of Object.entries(af.prob)) {
        if (mp !== void 0 && mp !== "" && (isNaN(Number(mp)) || Number(mp) < 0 || Number(mp) > 100)) out.push({ level: "err", index: i, msg: `${n}: 구성원 확률은 0~100이어야 해요` });
      }
      if (isNaN(af.def) || af.def < 0 || af.def > 100) out.push({ level: "err", index: i, msg: `${n}: 기본 확률은 0~100이어야 해요` });
      if (af.max !== "" && !(af.max >= 0)) out.push({ level: "err", index: i, msg: `${n}: 최대 인원은 0 이상이어야 해요` });
    }
    for (const c of r.chain ?? []) {
      const ti = rids.get(c.rid);
      if (ti === undefined) out.push({ level: "err", index: i, msg: `${n}: 연쇄 대상 항목이 없어요` });
      else if (!isManaged(list[ti])) out.push({ level: "warn", index: i, msg: `${n}: 연쇄 대상 '${list[ti].comment || ti + 1}'은 규칙이 꺼져 있어 켜지지 않아요` });
      if (c.rid === ridOf(l)) out.push({ level: "err", index: i, msg: `${n}: 연쇄가 자기 자신을 가리켜요` });
      const cp = Number(c.prob);
      if (isNaN(cp) || cp < 0 || cp > 100) out.push({ level: "err", index: i, msg: `${n}: 연쇄 확률은 0~100이어야 해요` });
    }
  });
  // 복사본 어긋남: 이름이 같은데 내용이 다른 항목 (여러 소속에 같은 인물을 복사해 둔 경우)
  const byName = new Map();
  list.forEach((l, i) => {
    if (isFolder(l) || l.mode === "folder") return;
    const nm = String(l.comment ?? "").trim();
    if (!nm) return;
    if (!byName.has(nm)) byName.set(nm, []);
    byName.get(nm).push(i);
  });
  for (const [nm, idx] of byName) {
    if (idx.length < 2) continue;
    const bodies = new Set(idx.map((k) => bodyOf(list[k].content)));
    if (bodies.size > 1) out.push({ level: "warn", index: idx[0], sync: idx, msg: `로어북 '${nm}': 같은 이름의 항목 ${idx.length}개의 내용이 서로 달라요 (복사본이면 한쪽을 고친 뒤 '내용 맞추기'로 맞추세요)` });
  }
  // 키 중복: 관리 항목끼리 같은 키 (이름·내용이 같은 복사본끼리는 한 번만 들어가므로 빼요)
  const keyOwner = new Map();
  const sameCopy = (a, b) => String(list[a].comment ?? "").trim() === String(list[b].comment ?? "").trim() && bodyOf(list[a].content) === bodyOf(list[b].content);
  list.forEach((l, i) => {
    if (!isManaged(l)) return;
    for (const k of splitKeys(l.key).map((x) => x.toLowerCase())) {
      if (keyOwner.has(k) && keyOwner.get(k) !== i && sameCopy(keyOwner.get(k), i)) continue;
      if (keyOwner.has(k) && keyOwner.get(k) !== i) out.push({ level: "warn", index: i, msg: `${name(l, i)}: 키 '${k}'를 '${list[keyOwner.get(k)].comment || keyOwner.get(k) + 1}'도 써요 (그룹으로 묶으면 하나만 켜져요)` });
      else keyOwner.set(k, i);
    }
  });
  return out;
}

// 항목에 Dusk 규칙을 켠다 (소속 구성원으로 넣을 때 등). 이미 켜져 있으면 식별자만 확인한다
export function enableRule(l, lorebook) {
  l.extentions = { ...(l.extentions ?? {}) };
  l.extentions.da_rid ||= newId();
  if ((lorebook ?? []).some((x) => x !== l && ridOf(x) === l.extentions.da_rid)) l.extentions.da_rid = newId();
  if (isManaged(l)) return l.extentions.da_rid;
  const nr = { ...(ruleOf(l) ?? defaultRule()), on: true };
  if ((l.alwaysActive && !l.extentions?.da_aa) || l.mode === "constant") nr.cond = [];
  l.extentions.da_rule = nr;
  l.content = nativeContent(l.content, nr, l.extentions.da_rid);
  return l.extentions.da_rid;
}
// 여러 항목의 규칙을 한 번에 바꾼다(2.2.68, 신고 #30). patch에 있는 칸만 바꾸고, 규칙이 없던 항목은 켠 뒤 바꾼다.
// 값이 null이면 그 칸을 지운다(태그·그룹 비우기). 반환: 바꾼 항목 수
export const BULK_RULE_KEYS = ["prob", "once", "cool", "hold", "scan", "scanTag", "whole", "common", "group", "at", "depth", "role"];
export function bulkRule(entries, patch, lorebook) {
  const keys = BULK_RULE_KEYS.filter((k) => k in (patch ?? {}));
  let n = 0;
  for (const l of entries ?? []) {
    if (!l || isFolder(l) && !isAff(l)) continue;
    enableRule(l, lorebook);
    const r = { ...l.extentions.da_rule };
    for (const k of keys) { if (patch[k] === null) delete r[k]; else r[k] = patch[k]; }
    l.extentions = { ...l.extentions, da_rule: r };
    l.content = nativeContent(l.content, ruleOf(l), ridOf(l));
    n++;
  }
  return n;
}
export function disableRule(l) {
  l.extentions = { ...(l.extentions ?? {}) };
  delete l.extentions.da_rule;
  if (l.extentions.da_aa) {
    l.alwaysActive = false;
    delete l.extentions.da_aa;
  }
  l.content = plainContent(l.content);
}
