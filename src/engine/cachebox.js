// 응답 아래 캐시 상자의 모양 (순수, 12-23 읽기 쉽게). 글과 숫자는 cacheview.js가 만든 것을 그대로 쓴다(H로 받음).
//   닫힘 = 달(캐시만큼 찬다) · 캐시 % · 이번 값 · 캐시/입력 토큰 · 아낀 값 · 구성 막대
//   열림 = 읽기/쓰기/새로 세 숫자 → 영수증(입력·출력·이번 응답·아낀 값) → 알림 → 버튼 → 상세 정보
import { skin } from "./boxskin.js";
import { breakHtml } from "./cachebreak.js";
import { hard, hardName } from "./hardtext.js";
import { causeLine } from "./breakcause.js";
import { probeLine } from "./reqprobe.js";
import { money } from "./costcalc.js";
import { TIER_KO } from "./pricetier.js";
import { convertCost } from "./cachescore.js";

const sentBad = (x) => x?.s === "part" || x?.s === "lost";
const num = (v) => `<span style="font-variant-numeric:tabular-nums;white-space:nowrap">${v}</span>`;

// H = { n, esc, cachePct, cacheNote, costLines, diffLines, recReport, summaryOf, pdfPageTok, keepPct, noClickText }
export function cacheBox(r, d, { noClick = false } = {}, H) {
  const { T, BOX, SUM, SMALL, BTN, chevron, moon, chip, item, bill, note } = skin(), WRITE = T.info, FRESH = T.mid;
  const { n, esc } = H, pc = H.cachePct(r), pr = r?.price;
  const input = Number(r?.input) || 0, cached = Number(r?.cached) || 0, cw = Number(r?.cacheWrite) || 0, fresh = Math.max(0, input - cached - cw);
  const w = (x) => (input > 0 ? Math.max(0, Math.min(100, (x / input) * 100)) : 0).toFixed(1);
  const keep = H.keepPct?.(r), conv = r?.pdf ? null : convertCost(r);   // 12-25 프로바이더가 글을 파일로 바꾼 턴
  // 보낸 글 조각이 든 줄은 표시 정규식에 안 걸리게 적는다(#319)
  const nameOdd = !!r?.cause?.name && hardName(r.cause.name) !== r.cause.name;
  const chips = [sentBad(r?.sent) ? chip("기억이 덜 갔어요", T.warn) : "", r?.pdf ? chip(`PDF ${n(r.pdf.pages)}쪽`, T.info) : "", TIER_KO[r?.tier] ? chip(TIER_KO[r.tier], T.info) : ""].join("");
  const bar = `<span style="display:flex;gap:3px;height:9px;margin-top:9px;border-radius:999px;overflow:hidden;background:${T.well}"><span style="width:${w(cached)}%;background:${T.gold}"></span><span style="width:${w(cw)}%;background:${WRITE}"></span><span style="width:${w(fresh)}%;background:${FRESH}"></span></span>`;
  const head = `<summary aria-label="${esc(H.summaryOf(r))}" style="${SUM};align-items:flex-start">${moon(pc / 100, 40)}<span style="flex:1 1 auto;min-width:0">`
    + `<span style="display:flex;align-items:center;gap:8px;min-height:24px"><span style="flex:1 1 auto;font-size:17px;font-weight:600;white-space:nowrap">${conv ? `입력 ${conv.down}% 줄임` : `캐시 ${pc}%`}</span>${pr ? `<span style="font-size:17px;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums">${esc(money(pr.total))}</span>` : ""}${chevron}</span>`
    + `<span style="display:flex;flex-wrap:wrap;align-items:baseline;gap:0 12px;margin-top:1px;font-size:14px;color:${T.sub}"><span style="flex:1 1 auto">${conv ? `파일로 보냄 ${num(n(input))}토큰, 글이라면 약 ${num(n(r.sentTok))}` : `입력 ${num(n(input))}토큰 중 ${num(n(cached))}`}</span>${pr?.saved > 0 ? `<span style="color:${T.gold};font-weight:600;white-space:nowrap">${esc(money(pr.saved))} 아낌</span>` : ""}</span>`
    + `${chips ? `<span style="display:flex;flex-wrap:wrap;gap:6px;margin-top:7px">${chips}</span>` : ""}${bar}</span></summary>`;
  const leg = (col, t, v) => `<div style="flex:1 1 0;min-width:0"><div style="display:flex;align-items:center;gap:6px;${SMALL};white-space:nowrap"><span style="flex:none;width:8px;height:8px;border-radius:50%;background:${col}"></span>${t}</div><div style="font-size:17px;font-weight:500">${num(n(v))}</div></div>`;
  const legend = `<div style="display:flex;gap:10px;padding:2px 0 14px">${leg(T.gold, "캐시 읽기", cached)}${cw ? leg(WRITE, "캐시 쓰기", cw) : ""}${leg(FRESH, "새로", fresh)}</div>`;
  const cause = r?.cause ? note(nameOdd ? hard(causeLine(r.cause)) : esc(causeLine(r.cause))) + `<div style="height:14px"></div>` : "";
  const priced = pr?.input != null;
  const receipt = bill("입력", `${num(n(input))}토큰, 캐시 ${pc}%${keep != null ? `, 이어진 비율 ${keep}%` : ""}`, priced ? esc(money(pr.input)) : "")
    + bill("출력", `${r?.out != null ? `${num(n(r.out))}토큰` : "토큰 수를 못 받았어요"}${r?.think ? `, 생각 ${num(n(r.think))}${r.outHasThink ? " 포함" : " 따로"}` : ""}`, priced ? esc(money(pr.output)) : "")
    + bill("이번 응답", "", pr ? esc(money(pr.total)) : "가격 모름", { big: !!pr })
    + (pr && pr.saved > 0 ? bill("캐시로 아꼈어요", `캐시가 없었다면 ${esc(money(pr.total + pr.saved))}`, esc(money(pr.saved)), { col: T.gold })
      : pr && pr.saved < 0 ? bill("캐시 쓰기 값이 더 들었어요", "읽은 캐시가 적고 새로 쓴 캐시가 많아요", esc(money(-pr.saved)), { col: T.warn })
      : pr && pr.saved == null ? bill("아낀 값", "이 모델의 캐시 가격을 몰라 계산하지 않았어요", "") : "");
  const f = r?.pdf;
  const pdf = f ? note(`<b style="font-weight:600;color:${T.info}">PDF 모드</b><div>프롬프트·대화 ${n(f.cells)}칸을 ${n(f.pages)}쪽으로 보냈어요. 쪽 토큰 ${n(H.pdfPageTok(f))}${Number.isFinite(f.docTok) ? "" : "(어림)"}, 글이었다면 약 ${n(f.textTok)}토큰이에요.</div>${Number.isFinite(f.saved) && f.saved > 0 ? `<div style="color:${T.gold};font-weight:600">약 ${esc(money(f.saved))} 아낌(추정)</div>` : ""}<div style="${SMALL}">이번 응답 값은 모델이 알려 준 실제 입력 토큰(쪽 토큰 포함)으로 계산했어요. PDF 글자 층 토큰은 구글이 청구하지 않아요.</div>`, T.info) : "";
  const pdfOff = !f && r?.pdfOff ? note(`<b style="font-weight:600">PDF 안 붙음</b><div style="color:${T.sub}">${esc(r.pdfOff)}</div>`, T.sub) : "";
  const convBox = conv ? note(`<b style="font-weight:600;color:${T.info}">글을 파일로 바꿔 보냈어요</b><div style="color:${T.sub}">${esc(H.convertNote(r))}</div>`, T.info) : "";
  const src = `<div style="${SMALL};margin-top:12px">${pr ? `${pr.reported ? "OpenRouter가 알려 준 실제 값" : "OpenRouter 가격표로 계산"}${pr.model ? `, ${esc(pr.model)}` : ""}, 달러` : "이 모델의 가격을 찾지 못해 토큰만 보여 드려요"}${r?.stat ? ". 토큰은 유미가 저장한 사용량 통계에서 읽었어요" : ""}</div>`;
  const acts = noClick ? "" : `<span role="button" tabindex="0" data-dusk-copy="${esc(r.id)}" style="${BTN}">복사</span><span role="button" tabindex="0" data-dusk-rune="${esc(r.id)}" style="${BTN}">루네에게 이유 묻기</span>`;
  // 어디서 끊겼는지 그림은 캐시가 낮은 턴엔 바로, 잘 된 턴엔 상세 정보 안에
  const brk = d?.brk ? breakHtml(d.brk, r.input, true) : "", low = pc < 60;
  const isRaw = (t) => /^(모았을 때 )?(이전|이번): |^  · |“|칸\(‘/.test(t) || (nameOdd && t.startsWith("캐시를 깬 것"));
  // '이름: 내용' 줄은 이름을 위로 올려 훑어보기 쉽게. 보낸 글 조각이 든 줄은 통째로 hard()
  const line = (t) => {
    const put = isRaw(t) ? hard : esc;
    const m = /^([^:“”(]{2,22}): ([\s\S]+)$/.exec(t);
    return m ? item(put(m[1].trim()), put(m[2])) : item("", put(t));
  };
  const detail = `<details style="flex:1 1 100%;min-width:0;margin:0"><summary style="${BTN}">상세 정보${chevron}</summary><div style="margin-top:12px">${brk && !low ? `<div style="padding:4px 0 12px">${brk}</div>` : ""}${item("", esc(H.cacheNote(r)))}${H.diffLines(r, d).filter((t) => t !== H.cacheNote(r)).map(line).join("")}<div style="${SMALL};padding:10px 0;border-top:1px solid ${T.line}">모델이 알려 준 실제 값이에요. 더 보기: 장기 기억 → 설정 → 인물 위키 고급 → 캐시 진단</div><pre style="margin:0 0 2px;padding:12px 14px;max-height:180px;overflow:auto;white-space:pre-wrap;word-break:break-word;user-select:all;-webkit-user-select:all;font-size:13px;line-height:1.55;color:${T.sub};border-radius:14px;background:${T.well}">${H.recReport(r, d).split("\n").map((t) => (H.hardPre && isRaw(t) ? hard(t) : esc(t))).join("\n")}</pre></div></details>`;
  const body = `<div style="padding:4px 16px 16px">${legend}${cause}${receipt}${pdf}${convBox}${pdfOff}${sentBox(r?.sent, esc)}${brk && low ? `<div style="margin-top:14px">${brk}</div>` : ""}${src}<div style="display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;margin-top:12px">${acts}${detail}</div>${noClick ? `<div style="${SMALL};margin-top:10px">${H.noClickText}</div>` : ""}<div data-dusk-rune-out="${esc(r.id)}"></div></div>`;
  const sr = `<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">${esc(H.costLines(r).join(" / "))}</span>`;
  return `<details style="${BOX}">${head}${sr}${body}</details>`;
}

// 신고 #350 예고: 마지막 답의 상자 아래 한 줄. 상자를 펼치지 않아도 보이고, 다음 말을 보내면 지운다. 그믐달 = 새로 시작
export const AHEAD_TEXT = ["다음 턴에 캐시가 새로 시작돼요", "토글이나 작가의 노트를 바꾼다면 지금이 좋아요"];
export function aheadHtml() {
  const { T, moon, P } = skin();
  return `<div role="note" style="display:flex;align-items:center;gap:12px;margin:8px 0 0;padding:11px 16px;border-radius:18px;background:${P.sky1};box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);color:${T.ink};line-height:1.45;letter-spacing:-.01em;text-align:left;word-break:keep-all">${moon(0.12, 24)}<span style="flex:1 1 auto;min-width:0"><span style="display:block;font-size:15px;font-weight:600">${AHEAD_TEXT[0]}</span><span style="display:block;font-size:13px;color:${T.sub}">${AHEAD_TEXT[1]}</span></span></div>`;
}

// 보낸 글 확인(engine/reqprobe): 기억이 프로바이더를 지나 실제로 나간 글에 있는지
export function sentBox(x, esc) {
  if (!x?.s) return "";
  const { T, note } = skin(), bad = sentBad(x);
  return note(`<b style="font-weight:600;color:${bad ? T.warn : T.ink}">${bad ? "기억이 덜 갔어요" : "기억 전달"}</b><div style="color:${T.sub}">${esc(probeLine(x))}</div>`, bad ? T.warn : x.s === "ok" ? T.ok : T.sub);
}

// 요청 기록에서 이 응답을 못 찾았을 때: 상자를 숨기지 않고 까닭을 적는다
export function unreadBox(r, H) {
  const { T, BOX, SUM, SMALL, chevron, moon, chip } = skin(), { n, esc } = H;
  const pdf = r.pdf ? `PDF ${n(r.pdf.pages)}쪽으로 보냈어요(프롬프트·대화 ${n(r.pdf.cells)}칸)` : r.pdfOff ? `PDF 안 붙음: ${r.pdfOff}` : "";
  return `<details style="${BOX}"><summary style="${SUM}">${moon(0, 40)}<span style="flex:1 1 auto;min-width:0"><span style="display:block;font-size:15px;font-weight:600">이번 응답의 실제 토큰을 못 읽었어요</span>${pdf ? `<span style="display:block;font-size:14px;color:${T.sub}">${esc(pdf)}</span>` : ""}${sentBad(r.sent) ? `<span style="display:flex;margin-top:6px">${chip("기억이 덜 갔어요", T.warn)}</span>` : ""}</span>${chevron}</summary><div style="padding:0 16px 16px">${sentBox(r.sent, esc)}<div style="font-size:14px;margin-top:10px">${esc(r.why || "요청 기록에서 이 응답을 찾지 못했어요.")}</div><div style="${SMALL};margin-top:6px">이 표시는 숫자를 못 읽었다는 뜻이에요. 캐시가 깨졌다는 뜻은 아니에요.</div></div></details>`;
}

// 루네 답 칸(판정별 색)
export function runeBox({ text = "", verdict = "", title = "", sent = null, note: tailNote = "", busy = false, fixId = "" }, esc) {
  const { T, SMALL, BTN, note } = skin();
  const [col, name] = { normal: [T.ok, "정상이에요"], setting: [T.warn, "설정으로 고칠 수 있어요"], unknown: [T.sub, "판단하기 어려워요"], bug: [T.bad, "Dusk 쪽 문제 같아요"] }[verdict] ?? [T.sub, ""];
  if (busy) return note("루네가 기록장을 넘겨 보는 중이에요…", T.gold);
  const tail = sent ? `<div style="${SMALL};margin-top:6px">설정으로 못 고치는 문제라 버그 신고를 자동으로 보냈어요(#${esc(sent)}). 설정 → 버그 신고에서 답을 볼 수 있어요.</div>` : tailNote ? `<div style="${SMALL};margin-top:6px">${esc(tailNote)}</div>` : "";
  return note(`<div style="font-size:15px;font-weight:600;color:${col};margin-bottom:3px">루네, ${esc(title || name)}</div><div style="white-space:pre-wrap;font-size:15px">${esc(text)}</div>${tail}${fixId ? `<button type="button" data-dusk-rune-fix="${esc(fixId)}" style="${BTN};margin-top:10px">루네에게 고쳐 달라기</button>` : ""}`, col);
}
