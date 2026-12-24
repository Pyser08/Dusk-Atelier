// 응답 아래 표시 (1.8.3, 순수): 주사위 결과 · 모델 호출 정보. 리스 메시지 안이라 인라인 style만 쓴다.
import { DEFAULT_CUTS } from "./fairplay.js";
import { hard, hardName } from "./hardtext.js";
import { skin } from "./boxskin.js";

export const VERDICTS = ["대실패", "실패", "애매", "성공", "대성공"];
const COLOR = { 대실패: "#ffa8a0", 실패: "#ffc0a0", 애매: "#f2dfb4", 성공: "#8fe0b4", 대성공: "#9fd6ff" };   // 밤하늘 바탕(boxskin) 위에서 읽히는 색
const CUTS = [["easy", "쉬움"], ["normal", "보통"], ["hard", "어려움"], ["extreme", "극악"]];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// 굴림 − 목표치. 20 이상 대성공 · 5 이상 성공 · ±5 안 애매 · −25 초과 실패 · 그 이하 대실패. 1은 늘 대실패, 100은 늘 대성공.
export function judgeRoll(roll, cutoff) {
  if (roll <= 1) return "대실패";
  if (roll >= 100) return "대성공";
  const d = roll - cutoff;
  if (d >= 20) return "대성공";
  if (d >= 5) return "성공";
  if (d > -5) return "애매";
  if (d > -25) return "실패";
  return "대실패";
}
export function estimateTokens(text) {
  const s = String(text ?? ""); let n = 0;
  // 12-21 가볍게: 글자(코드 포인트)마다 이터레이터를 만들지 않고 번호로 돈다. 짝 맞은 서로게이트는 예전처럼 한 글자(0.8)
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 128) { n += 0.27; continue; }
    n += 0.8;
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) { const d = s.charCodeAt(i + 1); if (d >= 0xdc00 && d <= 0xdfff) i++; }
  }
  return Math.ceil(n);
}
export const fmtTokens = (n) => n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n);
export const fmtSec = (ms) => `${(Math.max(0, ms) / 1000).toFixed(1)}초`;

const anim = (i) => `animation:dusk-dice-roll .7s ease-out ${i * 0.18}s both`;

// 주사위: 응답에 판정 표식이 있으면 실제 행동·난이도·판정, 없으면 굴림값 + 난이도 4개마다 '목표 vs 실제 → 판정'
const DIFF_KO = { easy: "쉬움", normal: "보통", hard: "어려움", extreme: "극악" };
const RESULT_KO = { success: "성공", partial: "부분 성공", fail: "실패" };
export function diceHtml(rec, marks = []) {
  // 신고 #170: 턴 기록이 없으면 표식만으로 — 그때의 난이도 설정은 모르므로 확률·계산 판정은 적지 않는다
  const known = !!rec?.dice?.rolls?.length, d = known ? rec.dice : { rolls: (marks ?? []).map((m) => m.roll) }; if (!d.rolls.length) return "";
  const cuts = d.cuts ?? DEFAULT_CUTS;
  const { P, T, SMALL, pill } = skin();
  // 주사위: 면이 보이는 보석 모양. 나온 수가 그대로 적힌다
  const die = (v, i, size = 46, num = true) => `<span style="position:relative;flex:none;display:inline-block;width:${size}px;height:${size}px;${anim(i)}"><span aria-hidden="true" style="position:absolute;inset:0;background:${P.sky3};clip-path:polygon(50% 0,97% 37%,97% 62%,50% 100%,3% 62%,3% 37%)"></span><span aria-hidden="true" style="position:absolute;inset:0;background:linear-gradient(150deg,rgba(255,255,255,.34),rgba(255,255,255,.08) 60%);clip-path:polygon(50% 0,80% 60%,50% 78%,20% 60%)"></span>${num ? `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:${size > 40 ? 17 : 14}px;font-weight:700;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6);font-variant-numeric:tabular-nums">${v}</span>` : ""}</span>`;
  let body;
  if (marks?.length) {
    body = marks.map((m, i) => { const target = cuts[m.diff] ?? 50, v = judgeRoll(m.roll, target); return `<div style="display:flex;gap:14px;align-items:center;padding:11px 0;border-top:1px solid ${T.line}">${die(m.roll, i)}<div style="flex:1 1 auto;min-width:0"><div style="font-size:15px;font-weight:600">${esc(m.act)}</div><div style="${SMALL}">${DIFF_KO[m.diff]}${known ? ` 성공 ${101 - target}%` : ""}, AI 판정 ${esc(RESULT_KO[m.result] ?? m.result)}</div></div>${known ? `<b style="flex:none;font-size:15px;font-weight:600;color:${COLOR[v]}">${v}</b>` : ""}</div>`; }).join("");
  } else {
    body = d.rolls.map((r, i) => `<div style="display:flex;gap:14px;align-items:center;padding:11px 0;border-top:1px solid ${T.line}">${die(r, i)}<div style="flex:1 1 auto;min-width:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px 6px;text-align:center">${CUTS.map(([k, t]) => { const v = judgeRoll(r, cuts[k]); return `<div><div style="${SMALL};white-space:nowrap">${t} ${101 - cuts[k]}%</div><div style="font-size:14px;font-weight:600;white-space:nowrap;color:${COLOR[v]}">${v}</div></div>`; }).join("")}</div></div>`).join("");
  }
  const note = marks?.length ? (known ? "AI가 응답 끝에 남긴 판정 표식 기준이에요." : "AI가 응답 끝에 남긴 판정 표식만으로 보여 줘요. 이 응답의 기록을 찾지 못해 성공 확률은 적지 않았어요.") : "AI가 행동마다 난이도를 고르고, 굴림은 순서대로 한 번씩 써요. 굴림이 목표 수치 이상이면 성공이에요(성공 확률은 위 %).";
  const first = marks?.length ? marks[0] : null, fv = first && known ? judgeRoll(first.roll, cuts[first.diff] ?? 50) : "";
  const label = first ? `${first.roll}${fv ? `, ${fv}` : ""}${marks.length > 1 ? ` 외 ${marks.length - 1}` : ""}` : `주사위 ${d.rolls.join(", ")}`;
  return pill("dice", die(d.rolls[0], 0, 24, false), label, `<div style="padding:10px 0 11px;font-size:17px;font-weight:600">주사위 ${d.rolls.join(", ")}</div>${body}<div style="${SMALL};padding-top:8px;border-top:1px solid ${T.line}">${note}</div>`);
}

// 모델 호출: 접힌 줄에 요약, 펼치면 상세 + 들어간 로어북
export function callHtml(rec, lore = null) {
  if (!rec) return "";
  const total = (rec.lastAt ?? 0) - (rec.startAt ?? rec.at ?? 0);
  const wait = rec.firstAt ? rec.firstAt - (rec.startAt ?? rec.at ?? 0) : 0;
  const kind = rec.aux ? "보조" : "메인";
  const side = Array.isArray(rec.side) ? rec.side : [];
  const sideN = side.reduce((a, x) => a + (x.n || 0), 0), sideIn = side.reduce((a, x) => a + (x.inTok || 0), 0), sideOut = side.reduce((a, x) => a + (x.outTok || 0), 0);
  const { T, item, pill, glyph } = skin();
  const sum = [rec.inTok != null ? `입력 약 ${fmtTokens(rec.inTok)}` : "", rec.outTok != null ? `출력 약 ${fmtTokens(rec.outTok)}` : "", rec.real ? `캐시 ${realPct(rec.real)}%${coldNote(rec)}` : "", rec.cache ? `앞부분 같음 ${Math.round(rec.cache.ratio * 100)}%` : "", sideN ? `보조 ${sideN}회` : ""].filter(Boolean).join(", ");
  const row = (k, v) => item(k, v);
  const sideRow = sideN ? row("보조 호출", `${sideN}회 · 입력 ${fmtTokens(sideIn)} · 출력 ${fmtTokens(sideOut)}${side.some((x) => x.est) ? " (일부는 글자 수로 어림)" : ""}<br>${side.map((x) => `${esc(x.label)} ${x.n}회 · 입력 ${fmtTokens(x.inTok)} · 출력 ${fmtTokens(x.outTok)}`).join("<br>")}`) : "";
  const names = (lore?.entries ?? []).map((e) => hardName(e.n)).filter(Boolean);
  const clock = glyph(`<span style="position:absolute;inset:0;border-radius:50%;box-shadow:inset 0 0 0 2px ${T.sub}"></span><span style="position:absolute;left:10px;top:5px;width:2px;height:7px;border-radius:2px;background:${T.gold}"></span><span style="position:absolute;left:10px;top:10px;width:6px;height:2px;border-radius:2px;background:${T.gold}"></span>`);
  return pill("turn", clock, `${kind} ${fmtSec(total)}${sideN ? `, 보조 ${sideN}회` : ""}`, `<div style="padding:10px 0 11px"><div style="font-size:17px;font-weight:600">${esc(rec.model || "모델 알 수 없음")}</div>${sum ? `<div style="font-size:14px;color:${T.sub}">${sum}</div>` : ""}</div>${row("구분", `${kind} 모델`)}${row("모델", esc(rec.model || "알 수 없음"))}${row("걸린 시간", `첫 글자까지 ${fmtSec(wait)} (추론·대기) · 출력 ${fmtSec(Math.max(0, total - wait))} · 합계 ${fmtSec(total)}`)}${row("예상 토큰", `입력 약 ${fmtTokens(rec.inTok ?? 0)} · 출력 약 ${fmtTokens(rec.outTok ?? 0)} (글자 수로 어림)`)}${rec.parts?.length ? row("입력 내역", rec.parts.map((p) => `${esc(p.label)} ${fmtTokens(p.tok)}`).join(" · ")) : ""}${(rec.real ? row("실제 캐시", `${realPct(rec.real)}% · 입력 ${fmtTokens(rec.real.input)} 중 ${fmtTokens(rec.real.cached)} 토큰을 캐시에서 읽음${rec.real.cached ? "" : " (공급자가 캐시 토큰을 안 알려 주면 0으로 보여요)"}`) : "")}${rec.cache ? row("앞부분 비교", esc(cacheLine(rec.cache)) + (rec.cache?.cause ? `<br>${esc(rec.cache.cause.text)}${rec.cache.cause.prev || rec.cache.cause.cur ? `<br><span style="opacity:.75">이전: ${rec.cache.cause.prev ? hard(rec.cache.cause.prev) : "(없음)"}<br>이번: ${rec.cache.cause.cur ? hard(rec.cache.cause.cur) : "(없음)"}</span>` : ""}` : "")) : ""}${sideRow}${row("로어북", names.length ? `${names.length}개 · ${names.join(", ")}` : "들어간 로어북이 없어요")}`);
}

// ── 입력 내역 (2.1.4): 메인 프롬프트를 출처별로 나눠 어림한다. 무엇이 입력을 키웠는지 보이게. ──
// Dusk·리수폿이 넣는 블록은 표식으로 가르고, 나머지는 역할로(system = 봇 설정·로어북 등, user/assistant = 채팅 기록).
const WIKI = ["<!-- RISUPOT_WIKI_REFERENCE_START -->", "<!-- RISUPOT_WIKI_REFERENCE_END -->"];
const NOTE = ["<!-- RISUPOT_DIRECTOR_NOTE_START -->", "<!-- RISUPOT_DIRECTOR_NOTE_END -->"];
const HEAD = [["[Dusk Memory", "장기 기억"], ["[Dusk · module images]", "모듈 호환 안내"], ["[Dusk · bot default persona]", "봇 기본 페르소나"], ["[Dusk Fairness]", "공정한 전개"], ["[Dusk Dice]", "주사위"], ["[Dusk Time]", "이야기 시간"], ["[Dusk · image tag", "이미지 태그 알림"], ["[USER ADDED RULES", "내 프롬프트"]];
const SYS = "시스템·봇 설정·로어북", CHAT = "채팅 기록";
function cutBlock(text, [a, b], label, add) {
  let out = "", i = 0;
  for (;;) {
    const s = text.indexOf(a, i); if (s < 0) break;
    const e = text.indexOf(b, s + a.length), end = e < 0 ? text.length : e + b.length;
    add(label, text.slice(s, end)); out += text.slice(i, s); i = end;
  }
  return out + text.slice(i);
}
export function promptParts(messages) {
  const sums = new Map(), add = (label, t) => { const n = estimateTokens(t); if (n) sums.set(label, (sums.get(label) ?? 0) + n); };
  for (const m of Array.isArray(messages) ? messages : []) {
    if (!m || typeof m !== "object") continue;
    let t = flat(m.content); if (!t) continue;
    t = cutBlock(t, WIKI, "인물 위키", add);
    t = cutBlock(t, NOTE, "정리 노트", add);
    const head = t.trimStart(), hit = HEAD.find(([k]) => head.startsWith(k));
    add(hit ? hit[1] : m.role === "system" ? SYS : CHAT, t);
  }
  return [...sums].map(([label, tok]) => ({ label, tok })).sort((x, y) => y.tok - x.tok);
}

// ── 캐시 적중 어림 (1.8.3): 직전 메인 요청과 앞부분이 어디까지 같은지. 프롬프트 캐시는 '앞부분이 글자까지 같은 만큼'만 다시 쓴다. ──
const DUSK_SRC = [["[Dusk Fairness]", "공정한 전개"], ["[Dusk Dice]", "유저 편향 주사위"], ["[Dusk Time]", "이야기 시간"], ["[Dusk · image tag", "이미지 태그 알림"], ["# Dusk Memory Section", "장기 기억"], ["[USER ADDED RULES", "내 프롬프트"], ["bardwiki-plugin-context", "BardWiki"]];
const flat = (c) => typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => typeof p === "string" ? p : p?.text ?? "").join("") : String(c ?? "");
const duskOf = (m) => { const t = flat(m?.content); const hit = DUSK_SRC.find(([k]) => t.includes(k)); return hit ? hit[1] : null; };
// 12-07 신고 #118: 앞 메인 요청과 COLD_GAP 넘게 떨어진 턴은 자동 캐시가 이미 사라졌을 때라 0%가 정상 — 버그로 오해하지 않게 '식음'을 붙인다
export const COLD_GAP = 5 * 60e3;
export const isCold = (rec) => rec?.gap >= COLD_GAP && !(rec?.real?.cached > (rec?.real?.input ?? 0) * 0.1);
export const coldNote = (rec) => (isCold(rec) ? ` (캐시 식음 · 앞 요청 ${Math.round(rec.gap / 60e3)}분 전)` : "");
export const realPct = (r) => r?.input > 0 ? Math.round((r.cached / r.input) * 100) : 0;
export function prefixInfo(prev, cur) {
  if (!Array.isArray(prev) || !Array.isArray(cur) || !prev.length) return null;
  const ser = (m) => `${m?.role ?? ""}\n${flat(m?.content)}`;
  let same = 0, total = 0, breakAt = -1;
  for (const m of cur) total += estimateTokens(ser(m));
  for (let i = 0; i < cur.length; i++) {
    const a = i < prev.length ? ser(prev[i]) : null, b = ser(cur[i]);
    if (a === b) { same += estimateTokens(b); continue; }
    breakAt = i;
    if (a != null) { let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++; same += estimateTokens(b.slice(0, k)); }
    break;
  }
  const dusk = breakAt < 0 ? null : (duskOf(cur[breakAt]) ?? duskOf(prev[breakAt]));
  return { same, total, ratio: total ? same / total : 1, breakAt, at: breakAt < 0 ? cur.length : breakAt, of: cur.length, dusk };
}
export function cacheLine(p) {
  if (!p) return "비교할 직전 요청이 없어요";
  const pct = Math.round(p.ratio * 100);
  const where = p.breakAt < 0 ? "전부 같음" : `${p.of}개 중 ${p.breakAt + 1}번째 메시지부터 달라짐`;
  return `앞부분 약 ${pct}% 같음 (${fmtTokens(p.same)} 토큰) · ${where}${p.dusk ? ` · Dusk '${p.dusk}'에서 달라졌어요` : ""}`;
}

// 주사위 기록 통계: 굴림 수·평균, '보통' 목표 기준 판정 개수(AI가 고른 난이도는 알 수 없어 보통 기준으로 센다)
export function diceStats(entries) {
  const verdicts = Object.fromEntries(VERDICTS.map((v) => [v, 0])); let n = 0, sum = 0;
  for (const e of entries ?? []) for (const r of e?.rolls ?? []) { n++; sum += r; verdicts[judgeRoll(r, (e.cuts ?? DEFAULT_CUTS).normal)]++; }
  return { n, avg: n ? Math.round(sum / n) : 0, verdicts };
}

// 캐시 진단: 어디서·왜 앞부분이 달라졌는지 어림한다. 깨지지 않았으면(뒤에 새 글만 붙음) null.
// kind: dusk(Dusk 기능 블록) · dropped(옛 대화가 빠짐) · prompt(앞쪽 프롬프트·로어북 변화) · edited(대화 글 수정·리롤)
const CAUSE_TEXT = {
  dropped: "옛 대화가 빠졌어요(옛 대화 빼고 보내기·리스 최대 컨텍스트로 잘림). 매 턴 일어나면 캐시가 계속 깨져요.",
  prompt: "앞쪽 프롬프트가 바뀌었어요. 키워드로 켜지는 로어북, 시간·랜덤 매크로, 상태 변수가 앞쪽에 있으면 매 턴 깨져요. 그런 항목은 프롬프트 뒤쪽(최근 대화 근처)으로 옮기세요.",
  edited: "대화 글이 바뀌었어요(옛 메시지 수정·리롤·삭제). 가끔이면 자연스러운 일이에요.",
};
function snippet(s, k, w = 60) { const t = String(s ?? ""); if (!t) return ""; const a = Math.max(0, k - 20); return (a ? "…" : "") + t.slice(a, a + w).replace(/\s+/g, " ") + (a + w < t.length ? "…" : ""); }
export function cacheCause(prev, cur, pi) {
  if (!pi || pi.breakAt < 0 || !Array.isArray(prev) || pi.breakAt >= prev.length) return null;
  const i = pi.breakAt, a = flat(prev[i]?.content), b = flat(cur[i]?.content);
  let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++;
  const out = { at: i, prev: snippet(a, k), cur: snippet(b, k) };
  if (pi.dusk) return { ...out, kind: "dusk", text: `Dusk ‘${pi.dusk}’ 블록이 앞쪽에서 바뀌었어요. 이 기능이 넣는 글이 매 턴 바뀌면 캐시가 깨져요.` };
  const key = (m) => `${m?.role ?? ""}\n${flat(m?.content)}`, ck = key(cur[i]);
  if (prev.slice(i + 1).some((m) => key(m) === ck)) return { ...out, kind: "dropped", text: CAUSE_TEXT.dropped };
  const role = cur[i]?.role;
  if (role === "system") return { ...out, kind: "prompt", text: CAUSE_TEXT.prompt };
  return { ...out, kind: "edited", text: CAUSE_TEXT.edited };
}
