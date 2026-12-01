// 응답 아래 캐시 상자 (순수, 11-30): 모델이 알려 준 실제 토큰(요청 기록)만 보여 준다. 어림하지 않는다.
import { money } from "./costcalc.js";
const n = (v) => Math.round(Number(v) || 0).toLocaleString();
export const cachePct = (r) => (r?.input > 0 ? Math.min(100, Math.round((r.cached / r.input) * 100)) : 0);
export const cacheText = (r) => `캐시 ${cachePct(r)}% (입력 ${n(r.input)} 중 ${n(r.cached)}토큰)`;
// 낮아도 자연스러운 턴
export function cacheNote(r) {
  if (r.n <= 1) return "첫 요청은 앞 요청이 없어 낮을 수 있어요";
  if (r.n === 2) return "두 번째 요청부터 캐시에 맞춰 보내요. 이번까지는 낮을 수 있어요";
  if (r.trim) return "옛 대화를 묶어 뺀 턴이라 낮은 게 정상이에요";
  if (r.gap > 5 * 60e3) return "앞 턴과 5분 넘게 떨어져 캐시가 사라졌을 수 있어요";
  const p = cachePct(r), q = r.canTok > 0 ? r.cached / r.canTok : null;
  return (q != null && q >= 0.8 && r.cached > 0) || p >= 60 ? "이어질 수 있는 만큼 이어졌어요" : p >= 30 ? "일부만 이어졌어요" : "거의 이어지지 않았어요";
}
// 이어져야 할 턴인데 실제로 안 이어졌다(알림 기준): 4,096토큰보다 짧으면 원래 캐시되지 않는다
export const isMiss = (r) => r.n > 2 && !r.trim && r.gap > 0 && r.gap <= 5 * 60e3 && r.input >= 5000 && cachePct(r) < 30;
const color = (p) => (p >= 60 ? ["#48bb78", "72,187,120"] : p >= 30 ? ["#e0b050", "224,176,80"] : ["#a0a0b0", "160,160,176"]);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]).replace(/\{/g, "&#123;").replace(/\[/g, "&#91;");
export const minTokens = (model, provider = "") => (/^google$/i.test(provider) && /gemini-3\.(7|8)-flash|gemini-3\.1-pro|gemini-3-flash/i.test(String(model ?? "")) ? 6144 : minBase(model));   // OpenRouter의 Google = Vertex로 봄(자동 캐시 6,144)
const minBase = (model) => (/gemini-2(\.|-)/i.test(String(model ?? "")) ? 2048 : 4096);
// 판정: 같은 앞부분이 얼마나 되는지(글)와 실제 적중(모델)을 견줘 어느 쪽 문제인지 가른다
export function verdict(r, x) {
  if (x?.layout?.explicit) return ["explicit", "리스의 명시적 캐시가 쓰였어요. 자동 캐시 시험을 하려면 프리셋의 프롬프트 캐싱을 꺼 주세요"];
  if (!x?.diff) return ["first", "비교할 앞 요청이 없어 아직 판단할 수 없어요"];
  const pv = x.info?.provider, viaOR = /openrouter\.ai$/i.test(x.info?.host ?? "");
  // OpenRouter는 system을 앞으로 모으는 것으로 보이므로 모은 기준으로 판정한다
  const H = viaOR && x.hoist ? x.hoist : null, same = Math.round((H ? H.tokRatio : x.diff.tokRatio) * r.input), where = H ? H.where : x.diff.where, min = minTokens(r.model, x?.info?.provider);
  if (pv && x.prevProvider && pv !== x.prevProvider && r.cached < same * 0.6) return ["provider", `처리한 제공자가 바뀌었어요(${x.prevProvider} → ${pv}). 캐시는 제공자끼리 안 이어져요 → 프리셋에서 제공자를 하나로 고정해 주세요`];
  if (r.cached > same * 1.15 + 1000) return ["older", `앞 요청과는 약 ${n(same)}토큰만 같은데 ${n(r.cached)}토큰이 캐시됐어요 → 더 전에 보낸 비슷한 요청의 캐시를 쓴 것 같아요`];
  const hs = !H && x.hoist ? Math.round(x.hoist.tokRatio * r.input) : null;
  if (!x.diff.cfgSame) return ["config", "글 말고 요청 설정(온도·생각 등)이 앞 요청과 달라요"];
  if (same < min) return ["text", `같은 앞부분이 약 ${n(same)}토큰이라 최소 ${n(min)}토큰에 못 미쳐요 → 글이 일찍 바뀐 탓(${where})`];
  if (r.cached >= same * 0.6) return ["ok", `이어질 수 있는 약 ${n(same)}토큰 중 ${n(r.cached)}토큰이 캐시됐어요. 정상이에요${where ? `(그 뒤는 ${where}부터 새 글)` : ""}`];
  if (H && x.hoist.kind?.startsWith("모은 system")) return ["hoist", `앞으로 모인 system 글이 바뀌었어요(${where}). ${r.newVol ? `바뀐 글 ${r.newVol}개를 기억해 이번부터 뒤로 보내요. 앞 요청에 들어 있던 자리라 이번 한 번은 낮을 수 있어요` : "이 글은 옮기지 못했어요"}`];
  if (r.gap > 5 * 60e3) return ["time", `약 ${n(same)}토큰이 같은데 덜 캐시됐어요. 앞 요청과 ${Math.round(r.gap / 60e3)}분 떨어져 사라졌을 수 있어요`];
  if (hs != null && hs < min) return ["hoist", `보낸 순서로는 약 ${n(same)}토큰이 같지만, 업체가 system을 앞으로 모은다면 약 ${n(hs)}토큰뿐이에요 → 매 턴 바뀌는 system 글(${x.hoist.where})이 원인일 수 있어요`];
  return ["model", `약 ${n(same)}토큰이 앞 요청과 같은데 ${n(r.cached)}토큰만 캐시됐어요 → 글보다 모델(구글) 쪽일 가능성이 커요`];
}
const sec = (ms) => (ms >= 60e3 ? `${Math.floor(ms / 60e3)}분 ${Math.round((ms % 60e3) / 1000)}초` : `${Math.round(ms / 1000)}초`);
export function diffLines(r, x, { withText = true } = {}) {
  const d = x?.diff, L = x?.layout, i = x?.info;
  const out = [`판정: ${verdict(r, x)[1]}`, `캐시 맞춤: ${r.off ? "시험용으로 끔" : r.fb ? `효과가 없어 원래 순서로 보냄(${r.fb}턴 뒤 다시 시도)` : r.moved ? `적용함${r.wk ? " · 안 바뀌는 위키는 원래 자리" : ""}` : "적용 안 함(Gemini로 확인되지 않음)"} · ${r.n}번째 요청${r.gap > 0 ? ` · 앞 요청과 ${sec(r.gap)} 간격` : ""}${r.trim ? " · 옛 대화를 뺀 턴" : ""}${r.append?.on ? ` · 이어붙이기(Gemini 4) 블럭 ${r.append.blocks}개${r.append.reset ? " · 이번에 새로 시작" : ""}` : ""}${r.append?.lift ? ` · ${r.append.lift}` : ""}`, `뒤로 보내는 글: ${r.volN ?? 0}개 기억함${r.newVol ? ` · 이번에 새로 ${r.newVol}개` : ""}`];
  if (/openrouter\.ai$/i.test(i?.host ?? "") && r.gemini !== false && !/^있음\(정상\)/.test(i.sid ?? "")) out.push("설정 안내: OpenRouter는 session_id가 없어도 캐시가 되지만, 넣으면 첫 요청부터 같은 제공자로 보내 효과가 확실해요. 모델 프리셋(또는 커스텀 모델)의 추가 파라미터 칸에 session_id=dusk 한 줄을 넣어 주세요. 여러 채팅에 같은 값을 써도 돼요. 제공자 고정은 선택이에요");   // 12-01 OpenRouter 문서: sticky routing은 자동, provider.order는 오히려 끔
  if (d) {
    out.push(`앞 요청과 같은 앞부분: ${Math.round(d.ratio * 100)}%(약 ${n(d.tokRatio * r.input)}토큰) · 시스템 글 ${d.sysSame ? "같음" : "다름"} · 설정 ${d.cfgSame ? "같음" : "다름"} · 칸 ${d.msgs[0]}→${d.msgs[1]}`);
    if (d.where) out.push(`처음 달라진 곳: ${d.where} ${n(d.len)}자 중 ${n(d.at)}자째`);
    if (d.where && withText) out.push(`이전: ${d.prev}`, `이번: ${d.cur}`);
  }
  const H = x?.hoist;
  if (H) { out.push(`업체가 system을 앞으로 모은다면: 같은 앞부분 약 ${n(H.tokRatio * r.input)}토큰 · system ${H.sysN[0]}→${H.sysN[1]}칸(약 ${n(H.sysRatio * r.input)}토큰)${H.kind ? ` · 처음 달라진 글: 원래 ${H.where} ${n(H.at)}자째` : ""}`); if (H.kind && withText) out.push(`모았을 때 이전: ${H.prev}`, `모았을 때 이번: ${H.cur}`); }
  if (H?.tail?.length) { const t = H.tail, sum = t.reduce((m, y) => m + y.tok, 0) * r.input; out.push(`직전 요청에서 갈라진 뒤 남은 글: ${t.length}칸 약 ${n(sum)}토큰${sum > 0 ? " (Gemini 4는 이게 약 2,050토큰 이하여야 캐시돼요)" : ""}`, ...t.slice(0, 8).map((y) => `  · ${y.from} 약 ${n(y.tok * r.input)}토큰${withText ? ` “${y.head}”` : ""}`)); }
  for (const o of x?.older ?? []) out.push(`${sec(o.ago)} 전 요청과는 ${Math.round(o.ratio * 100)}% 같음(약 ${n(o.tokRatio * r.input)}토큰)`);
  if (L) out.push(`요청 모양: 시스템 글 ${n(L.sysLen)}자(지문 ${L.sysHash}, 앞 4천 자 ${L.sysHead}) · 대화 ${L.chat}칸(첫 칸 ${L.first}) · 설정 ${L.cfg}${L.explicit ? " · 명시적 캐시" : ""}`, `들어간 글: ${L.marks.length ? L.marks.join(" / ") : "표식 있는 글 없음"}`);
  if (i) out.push(`주소 ${i.host || "?"} · 처리한 제공자 ${i.provider || "안 적힘"} · 세션 고정 ${i.sid || "모름"} · 제공자 설정 ${i.order && i.order !== "null" ? i.order : "본문에 없음"}`, `본문 설정 칸: ${i.keys?.length ? i.keys.join(", ") : "모름"}`, `모델 ${i.model || "알 수 없음"} · 응답 ${i.status ?? "?"} · 생각 ${i.think ?? "-"} · 출력 ${i.out ?? "-"}${i.tier ? ` · ${i.tier}` : ""} · 캐시 항목 ${i.hasCacheField ? "있음" : "없음(0으로 봄)"} · 후보 기록 ${i.seen}개`);
  return out.map((l) => String(l).replace(/</g, "‹").replace(/>/g, "›"));   // 12-01: 원문 태그(<AOS> 등)가 봇 화면 정규식·HTML로 바뀌어 패널이 깨지던 문제
}
export function reportText(list, { withText = false, fit = true } = {}) {
  return [`Dusk 캐시 진단 · 캐시 맞춤 ${fit ? "켬" : "끔"} · ${withText ? "글 조각 포함" : "글 없음"}`, ...list.map(([r, x]) => [`── ${new Date(r.at).toLocaleTimeString()} · ${cacheText(r)}`, ...(x ? diffLines(r, x, { withText }) : ["(새로고침 전 기록이라 자세한 내용이 없어요)"])].join("\n"))].join("\n\n");
}
// 12-01 비용 줄: 토큰(입력·캐시·출력)과 이번 응답 값·캐시로 아낀 값. 값이 없는 칸은 '-'
export function costLines(r) {
  const p = r?.price, out = [];
  const inParts = [r?.cached ? `캐시 읽기 ${n(r.cached)}` : "", r?.cacheWrite ? `캐시 쓰기 ${n(r.cacheWrite)}` : "", `새로 ${n(Math.max(0, (r?.input ?? 0) - (r?.cached ?? 0) - (r?.cacheWrite ?? 0)))}`].filter(Boolean);
  out.push(`입력 ${n(r?.input)}토큰 (${inParts.join(" · ")})`);
  out.push(`출력 ${r?.out != null ? `${n(r.out)}토큰` : "-"}${r?.think ? ` (생각 ${n(r.think)}${r.outHasThink ? " 포함" : " 따로"})` : ""}`);
  if (p) {
    out.push(`이번 응답 ${money(p.total)}${p.reported ? " (OpenRouter가 알려 준 실제 값)" : " (가격표로 계산)"}${p.input != null ? ` · 입력 ${money(p.input)} · 출력 ${money(p.output)}` : ""}`);
    out.push(`캐시로 아낀 값 ${p.saved != null ? money(p.saved) : "- (이 모델의 캐시 가격을 몰라요)"}${p.saved > 0 && p.total > 0 ? ` · 캐시가 없었다면 ${money(p.total + p.saved)}` : ""}`);
    if (p.model) out.push(`가격 기준 ${p.model} (OpenRouter 가격표, 달러)`);
  } else out.push("가격: 이 모델의 가격을 찾지 못했어요(토큰만 보여 드려요)");
  return out;
}
// 복사용 글: 요약 + 상세
export const recReport = (r, d = null) => [`Dusk 응답 비용·캐시 · ${new Date(r.at).toLocaleString()} · 모델 ${r.model || "알 수 없음"}`, cacheText(r), ...costLines(r), cacheNote(r), ...(d ? ["── 상세", ...diffLines(r, d)] : [])].join("\n");
const summaryOf = (r) => `⚡ ${cacheText(r)}${r?.price ? ` · 이번 ${money(r.price.total)}${r.price.saved > 0 ? ` · 아낌 ${money(r.price.saved)}` : ""}` : ""}`;
const inner = (r, d = null) => { const p = cachePct(r), [c, rgb] = color(p), row = (t) => `<div style="padding:4px 0;border-top:1px solid rgba(157,153,193,.18);word-break:break-word">${esc(t)}</div>`;
  const copyBtn = `<span role="button" tabindex="0" data-dusk-copy="${esc(r.id)}" style="display:inline-block;margin:6px 0 2px;padding:3px 12px;border-radius:999px;border:1px solid rgba(${rgb},.5);cursor:pointer;font-size:12px;font-weight:700;color:${c};user-select:none">복사</span>`;
  const detail = `<details style="margin:4px 0 6px;border-top:1px solid rgba(157,153,193,.18)"><summary style="cursor:pointer;padding:6px 0 2px;font-size:12px;font-weight:700;opacity:.8">상세 정보</summary>${row(cacheNote(r))}${diffLines(r, d).map(row).join("")}<div style="padding:4px 0;font-size:11px;opacity:.6">모델이 알려 준 실제 값 · 더 보기: 인물 위키 설정 → 고급 → 캐시 진단</div><pre style="margin:6px 0 0;padding:6px 8px;max-height:140px;overflow:auto;white-space:pre-wrap;user-select:all;-webkit-user-select:all;font-size:11px;opacity:.75;border-radius:8px;background:rgba(0,0,0,.12)">${esc(recReport(r, d))}</pre></details>`;
  return `<details style="margin-top:8px;font-size:13px;line-height:1.5;border:1px solid rgba(${rgb},.4);border-radius:10px;padding:2px 10px;background:rgba(${rgb},.07)"><summary style="cursor:pointer;padding:5px 0;font-weight:700;color:${c};list-style:none">${esc(summaryOf(r))}</summary>${costLines(r).map(row).join("")}${copyBtn}${detail}</details>`; };
export const holderClass = (id) => `dusk-cache-${String(id).replace(/[^a-z0-9]/gi, "")}`;
export const holderHtml = (id, rec = null, diff = null) => `\n\n<div class="${holderClass(id)}" x-dusk="cache">${rec ? inner(rec, diff) : ""}</div>`;
export { inner as cacheInner };
