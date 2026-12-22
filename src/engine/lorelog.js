// 로어북 로그: 이번 응답에 어떤 로어북 항목이 들어갔는지 알아낸다 (순수 함수)
// 1) 프롬프트를 볼 수 있으면(beforeRequest) 각 항목 본문이 실제 프롬프트에 들어 있는지로 판단한다 → 정확
// 2) 못 보면 키·항상 켜짐·Dusk 규칙 결과로 추정한다
import { bodyOf, cbsLite, collectManaged, ruleOf } from './lorerules.js';
import { hardName } from './hardtext.js';

export const TOGGLE = "토글";
const ws = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
// 비교용: 공백·기호를 빼고 소문자로
export const squash = (s) => String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

// {{user}}가 든 줄: 리스가 활성 페르소나 이름으로 렌더하므로 우리가 아는 이름과 다를 수 있다 → 믿을 수 없는 줄. 대조에서 맨 뒤로 미룬다.
const USER_MARK = "\uE000";
export function riskyLines(content, names = {}) {
  let t = cbsLite(bodyOf(content), { ...names, user: USER_MARK });
  for (let i = 0; i < 6 && /\{\{[^{}]*\}\}/.test(t); i++) t = t.replace(/\{\{[^{}]*\}\}/g, "\n");
  const user = names.user ?? "";
  return new Set(t.split("\n").filter((l) => l.includes(USER_MARK)).map((l) => ws(l.split(USER_MARK).join(user))));
}

// 프롬프트에 그대로 남는 줄만 고른다: CBS 태그를 걷고, 짧은 줄은 뺀다
export function probeLines(content, names = {}) {
  let t = cbsLite(bodyOf(content), names);
  for (let i = 0; i < 6 && /\{\{[^{}]*\}\}/.test(t); i++) t = t.replace(/\{\{[^{}]*\}\}/g, "\n");
  const lines = t.split("\n").map(ws).filter((l) => l.length >= 8 && !/^@@/.test(l));
  if (!lines.length) {
    const all = ws(t);
    return all.length >= 4 ? [all] : [];
  }
  const sorted = lines.sort((a, b) => b.length - a.length), risky = riskyLines(content, names);
  const solid = sorted.filter((l) => !risky.has(l));
  return (solid.length ? solid : sorted).slice(0, 3);   // 믿을 줄이 있으면 그 줄로만, {{user}} 줄뿐이면 그대로
}

// 본문의 모든 의미 있는 줄(긴 순). 비슷한 로어북끼리 겹치는 줄과 이 항목만의 줄을 가르는 데 쓴다.
export function bodyLines(content, names = {}) {
  let t = cbsLite(bodyOf(content), names);
  for (let i = 0; i < 6 && /\{\{[^{}]*\}\}/.test(t); i++) t = t.replace(/\{\{[^{}]*\}\}/g, "\n");
  return [...new Set(t.split("\n").map(ws).filter((l) => l.length >= 8 && !/^@@/.test(l)))].sort((a, b) => b.length - a.length);
}

// 신고(12-04): CBS 조건문({{#if}}·{{#when}}…{{:else}}…{{/}})이 있는 본문은 어느 분기가 켜졌는지 Dusk가 모른다(채팅 변수에 달림).
// 예전엔 분기를 다 섞은 줄 중 가장 긴 3줄만 봐서, 그 줄이 이번에 꺼진 분기에 있으면 실제로 들어갔어도 '안 들어감'으로 나왔다
// (기존 채팅과 새 채팅의 결과가 다른 이유 — 변수가 달라 켜진 분기가 다름). → 조건 밖(늘 나오는) 줄과 조건 안 줄을 나눈다.
export function branchLines(content, names = {}) {
  const t = cbsLite(bodyOf(content), names);
  let base = "", cond = "", depth = 0;
  for (let i = 0; i < t.length;) {
    if (!t.startsWith("{{", i)) { if (depth) cond += t[i]; else base += t[i]; i++; continue; }
    let d = 0, j = i; while (j < t.length) { if (t.startsWith("{{", j)) { d++; j += 2; } else if (t.startsWith("}}", j)) { d--; j += 2; if (!d) break; } else j++; }
    const tag = t.slice(i + 2, d ? t.length : j - 2).trim(); i = d ? t.length : j;
    if (tag.startsWith("#")) depth++;
    else if (tag.startsWith("/") && !tag.startsWith("//")) depth = Math.max(0, depth - 1);
    if (depth) cond += "\n"; else base += "\n";   // 태그 자리는 줄바꿈(값이 들어가는 {{getvar}} 등도 그 자리를 모르니 줄을 끊는다)
  }
  const lines = (x) => [...new Set(x.split("\n").map(ws).filter((l) => l.length >= 8 && !/^@@/.test(l)))].sort((a, b) => b.length - a.length);
  return { base: lines(base), cond: lines(cond) };
}
const isConstant = (e) => !!e.alwaysActive || e.mode === "constant";
// 리스 규칙상 스스로 켜질 수 있는 항목인가: 항상 켜짐 · 키 있음 · @@activate · Dusk 규칙. 아니면 내용이 프롬프트에 비슷하게 있어도 이 항목 때문이 아니다.
export const canFire = (e) => isConstant(e) || !!ruleOf(e) || !!String(e.key ?? "").trim() || /^\s*@@activate/m.test(e.content ?? "");

// 토글 로어북인가: 본문이 통째로 토글 조건({{#when::toggle::…}}, {{#if … getglobalvar::toggle_… }} 등) 안에 있다. 항상 켜짐·키·Dusk 규칙보다 먼저 본다.
// 제목(#)·태그 같은 껍데기만 조건 밖에 있는 것은 토글로 치고, 본문 일부만 토글이면 보통 로어북으로 친다.
export function isToggleLore(e) {
  const t = String(e?.content ?? "").replace(/^\s*@@.*$/gm, "").replace(/\{\{\/\/[\s\S]*?\}\}/g, "");
  if (!/toggle/i.test(t)) return false;
  const stack = []; let out = "", inside = "";
  for (let i = 0; i < t.length;) {
    if (!t.startsWith("{{", i)) { (stack.some(Boolean) ? (inside += t[i]) : (out += t[i])); i++; continue; }
    let d = 0, j = i; while (j < t.length) { if (t.startsWith("{{", j)) { d++; j += 2; } else if (t.startsWith("}}", j)) { d--; j += 2; if (!d) break; } else j++; }
    const tag = t.slice(i + 2, d ? t.length : j - 2).trim(); i = j;
    if (tag.startsWith("#")) stack.push(/toggle_|(^|::|\s)toggle(::|$)/i.test(tag));
    else if (tag.startsWith("/") && !tag.startsWith("//")) stack.pop();
  }
  const bare = (s) => squash(s.replace(/<[^>]*>/g, "").replace(/^\s*#{1,6}\s.*$/gm, ""));
  return bare(inside).length > 0 && bare(out).length < 8;
}
// 12-06 신고 #100: 토글 로어북이 기대는 토글이 모두 꺼져 있으면(globalChatVariables의 toggle_이름이 1이 아님) 안 들어간 것.
// 조건에 not·else가 섞였거나 토글 이름을 못 읽으면 판단하지 않는다(null)
export function toggleLoreOff(e, vars) {
  if (!vars || typeof vars !== "object") return null;
  const t = String(e?.content ?? ""), names = new Set();
  if (/\{\{\s*:?else\s*\}\}|::not::|\bnot\b|!=|equal::0/i.test(t)) return null;
  for (const m of t.matchAll(/\{\{\s*#(?:when|if|if_pure)[^}]*?(?:::|\s)toggle::([^:}\s]+)/gi)) names.add(m[1]);
  for (const m of t.matchAll(/getglobalvar::toggle_([^:}\s]+)/gi)) names.add(m[1]);
  if (!names.size) return null;
  const on = (n) => { const v = vars[`toggle_${n}`]; return v === "1" || v === 1 || v === true || v === "true"; };
  return [...names].every((n) => !on(n));
}
const reasonOf = (e, duskWhy) => {
  if (isToggleLore(e)) return TOGGLE;
  if (duskWhy) return `Dusk 규칙 · ${duskWhy}`;
  if (ruleOf(e)) return "Dusk 규칙";
  if (isConstant(e)) return "항상 켜짐";
  return "키 일치";
};

// tagged: [{ entry, src }]  promptText: 보낼 메시지 내용을 이은 글
export function detectInPrompt(tagged, promptText, { names, duskFired = {}, vars = null, scan = "" } = {}) {
  const hay = ws(promptText), haySq = squash(promptText);
  // 글자 그대로 있거나, 공백·기호를 뺀 모양이 같으면(리스·정규식이 띄어쓰기·따옴표를 조금 바꿔도) 있는 것으로 본다. 너무 짧은 줄은 그대로만
  const sq = new Map();   // 12-21 가볍게: 같은 줄을 여러 번 다듬지 않는다
  const has = (l) => { if (hay.includes(l)) return true; let q = sq.get(l); if (q === undefined) { q = squash(l); sq.set(l, q); } return q.length >= 10 && haySq.includes(q); };
  const out = [];
  const seen = new Set();
  // 줄이 몇 개 항목에 들어 있는지: 겹치는 줄(예: SFW/NSFW 두 로어북의 공통 줄)만으로는 어느 항목이 들어갔는지 알 수 없다
  const lineCount = new Map();
  const linesOf = new Map();
  for (const { entry: e } of tagged) {
    if (!e || e.mode === "folder" || e.enabled === false) continue;
    const b = branchLines(e.content, names), all = [...new Set([...b.base, ...b.cond])];
    linesOf.set(e, { ...b, all });
    for (const l of all) lineCount.set(l, (lineCount.get(l) ?? 0) + 1);
  }
  for (const { entry: e, src } of tagged) {
    if (!e || e.mode === "folder" || e.enabled === false) continue;
    if (!canFire(e)) continue;
    if (isToggleLore(e) && toggleLoreOff(e, vars) === true) continue;   // 꺼진 토글
    const L = linesOf.get(e) ?? { base: [], cond: [], all: [] }, risky = riskyLines(e.content, names);
    const solidOf = (ls) => { const s = ls.filter((l) => !risky.has(l)); return s.length ? s : ls; };   // 이름 모르는 {{user}} 줄은 믿을 줄이 없을 때만
    const ownBase = solidOf(L.base.filter((l) => lineCount.get(l) === 1)), ownCond = solidOf(L.cond.filter((l) => lineCount.get(l) === 1));
    let hit;
    if (ownBase.length || ownCond.length) {
      // 이 항목만의 줄: 조건 밖 줄(긴 순 6개) 중 하나, 또는 조건 안 줄(켜진 분기는 하나뿐이라 아무거나 하나) 중 하나가 있으면 들어간 것
      hit = ownBase.slice(0, 6).some(has) || ownCond.slice(0, 20).some(has);
    } else {
      // 전부 다른 항목과 겹치는 줄뿐: 조건 밖 줄이 있으면 그것이 모두 있어야(SFW/NSFW 구분), 조건 안 줄뿐이면 하나라도
      const probes = solidOf(L.base).slice(0, 3);
      hit = probes.length ? probes.every(has) : solidOf(L.cond).slice(0, 20).some(has);
      if (!probes.length && !L.cond.length) { const p = probeLines(e.content, names); hit = p.length > 0 && p.every(has); }
    }
    if (!hit) continue;
    const name = e.comment || ws(e.key).slice(0, 30) || "(이름 없음)";
    const k = `${src}|${name}`;
    if (seen.has(k)) continue;
    seen.add(k);
    let w = reasonOf(e, duskFired[name]);
    if (w === "키 일치" && scan) { const k = matchedKeys(e, scan); if (k.length) w = `키 일치 · ${k.join(", ")}`; }   // 12-06 신고 #101: 어떤 키워드로 켜졌는지
    out.push({ n: name, s: src, w });
  }
  return out;
}
// 최근 대화(스캔 범위)에 실제로 나온 키(1차·2차). 정규식 키는 그대로 시험, 못 읽으면 건너뜀. 최대 3개
export function matchedKeys(e, scan) {
  const hay = String(scan ?? "").toLowerCase(), out = [];
  for (const raw of [e?.key, e?.secondkey]) for (const k0 of String(raw ?? "").split(",")) {
    const k = k0.trim(); if (!k || out.includes(k)) continue;
    let hit = false;
    const re = /^\/(.+)\/([a-z]*)$/i.exec(k);
    if (re || e?.useRegex) { try { hit = new RegExp(re ? re[1] : k, re ? re[2].replace(/[^gimsuy]/g, "") : "i").test(scan); } catch { hit = false; } }
    else hit = hay.includes(k.toLowerCase());
    if (hit) out.push(k);
    if (out.length >= 3) return out;
  }
  return out;
}

// 프롬프트를 못 볼 때: 리스 방식에 가깝게 추정 (최근 depth개 메시지에서 키 찾기)
export function estimateUsed(tagged, messages, { depth = 5, duskFired = {} } = {}) {
  const texts = (messages ?? []).slice(-Math.max(1, depth)).map((m) => squash(m.data ?? m));
  const hit = (keys) => String(keys ?? "").split(",").map((k) => squash(k)).filter(Boolean).some((k) => texts.some((t) => t.includes(k)));
  const managed = new Set(collectManaged(tagged.map((x) => x.entry)).map((x) => x.entry));
  const out = [];
  for (const { entry: e, src } of tagged) {
    if (!e || e.mode === "folder" || e.enabled === false) continue;
    const name = e.comment || ws(e.key).slice(0, 30) || "(이름 없음)";
    if (managed.has(e)) {
      if (duskFired[name] !== undefined) out.push({ n: name, s: src, w: reasonOf(e, duskFired[name]) });
      continue;
    }
    if (/^\s*@@dont_activate/m.test(e.content ?? "")) continue;
    let on = isConstant(e);
    if (!on && !e.useRegex) on = hit(e.key) && (!e.selective || !String(e.secondkey ?? "").trim() || hit(e.secondkey));
    if (on) out.push({ n: name, s: src, w: reasonOf(e) });
  }
  return out;
}

// 응답 글로 기록을 찾는 열쇠: 앞부분 60자(공백·기호 제외). 화면 글에는 테마·정규식이 넣은 HTML 태그(<br>, <p> 등)가
// 섞일 수 있어 태그와 엔티티를 먼저 걷고 비교한다(안 그러면 'br' 같은 글자가 끼어 못 찾는다).
const plain = (t) => String(t ?? "").replace(/<[^>]*>/g, "").replace(/&(?:nbsp|amp|lt|gt|quot|#\d+|#x[\da-f]+);/gi, "");
// 3.0.8(채팅 속도): 같은 글을 로어북 로그·호출 표시·게이지가 저마다 걷고 눌러 쓰던 것(스트리밍 조각마다 4~5번, 화면 메시지마다 3번)을
// 마지막 몇 개만 기억해 한 번으로. 글이 같으면 결과도 같으니 안전하다.
const KEY_MAX = 8, keyMemo = new Map();
function squashedOf(text) {   // (export 안 함: 애드온이 코어 export 이름을 검사하므로, 2.0.7 코어에서도 애드온이 켜지게)
  const s = String(text ?? "");
  const hit = keyMemo.get(s);
  if (hit !== undefined) { keyMemo.delete(s); keyMemo.set(s, hit); return hit; }
  const out = squash(plain(s));
  keyMemo.set(s, out);
  while (keyMemo.size > KEY_MAX) keyMemo.delete(keyMemo.keys().next().value);
  return out;
}
export const headKey = (text) => squashedOf(text).slice(0, 60);
export const tailKey = (text) => { const t = squashedOf(text); return t.length > 40 ? t.slice(-40) : ""; };
// 가운데 열쇠(2.2.0): 다른 플러그인(이매진 동시 생성 등)이 응답 끝에 붙인 데이터를 화면에선 지우고, 앞부분도 표시 정규식이 바꾸면
// 머리·꼬리 둘 다 못 맞춘다. 글의 30% 지점 32자를 하나 더 둬서 찾는다.
export const midKey = (text) => { const t = squashedOf(text); if (t.length < 160) return ""; const at = Math.floor(t.length * 0.3); return t.slice(at, at + 32); };
export function matchRecord(recs, text) {
  const t = squashedOf(text);
  if (t.length < 4) return null;
  for (let i = recs.length - 1; i >= 0; i--) {
    const r = recs[i];
    if (!r.head || r.head.length < 4) continue;
    if (t.includes(r.head) || (r.tail && t.includes(r.tail)) || (r.mid && t.includes(r.mid)) || (r.head.length > 24 && t.includes(r.head.slice(0, 24)))) return r;
  }
  return null;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// 응답 아래에 붙일 접는 버튼 (리스 메시지 안이라 인라인 style만 쓴다)
export const isToggleEntry = (x) => x?.w === TOGGLE;
// 로어북과 토글 로어북을 따로 센다. 토글은 청록색으로 아래에 모으고, 항상 켜짐 같은 분류를 붙이지 않는다.
export function loreButtonHtml(rec) {
  const list = rec.entries ?? [], tog = list.filter(isToggleEntry), normal = list.filter((x) => !isToggleEntry(x));
  const row = (x, t) => `<div style="display:flex;gap:8px;align-items:baseline;padding:4px 0;border-top:1px solid rgba(157,153,193,.18)"><b style="flex:1;min-width:0;word-break:keep-all;color:${t ? "#4fd1c5" : "inherit"}">${hardName(x.n)}</b><span style="flex:none;font-size:11px;opacity:.7">${esc(x.s)}</span><span style="flex:none;font-size:11px;padding:1px 7px;border-radius:999px;background:${t ? "rgba(56,178,172,.18);color:#4fd1c5" : "rgba(124,92,240,.18);color:#c4b1ff"}">${esc(x.w)}</span></div>`;
  const rows = list.length ? normal.map((x) => row(x, false)).join("") + (tog.length ? `<div style="padding:6px 0 2px;font-size:11px;font-weight:700;color:#4fd1c5">토글 로어북 ${tog.length}개</div>${tog.map((x) => row(x, true)).join("")}` : "") : `<div style="padding:4px 0;opacity:.7">들어간 로어북이 없어요</div>`;
  const how = rec.method === "prompt" ? "보낸 프롬프트 기준" : "추정 (키·규칙 기준)";
  return `\n\n<details x-dusk="lore" style="margin-top:8px;font-size:13px;line-height:1.5;border:1px solid rgba(124,92,240,.35);border-radius:10px;padding:2px 10px;background:rgba(124,92,240,.06)"><summary style="cursor:pointer;padding:5px 0;font-weight:700;color:#b8acff;list-style:none">📖 로어북 ${normal.length}개${tog.length ? ` <span style="color:#4fd1c5">· 토글 ${tog.length}개</span>` : ""}</summary>${rows}<div style="padding:6px 0 4px;font-size:11px;opacity:.6">${how} · 더 보기: Dusk → 도구 → 로어북 로그</div></details>`;
}
