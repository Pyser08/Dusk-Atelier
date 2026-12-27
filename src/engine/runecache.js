// 12-07 ⚡ 상자 '루네에게 물어보기'(순수): 이번 응답 캐시가 왜 그런지 보조 모델(루네)이 정리하고,
// 사용자 설정으로 못 고치는 경우(Dusk 쪽 문제로 보임)만 버그 신고로 보낸다. 판정 근거는 코드가 먼저 뽑은 사실(facts) + 상자 보고서.
import { cachePct, cacheText, diffLines, minTokens } from "./cacheview.js";
import { converted, convertCost } from "./cachescore.js";
// kind: normal(정상·시간 탓) · setting(사용자가 고칠 수 있음) · unknown(판단 못 함) · bug(Dusk 쪽 의심)
const LATE = 0.6, sharedOf = (x) => { const v = Number(x?.hoist?.tokRatio ?? x?.diff?.tokRatio ?? x?.diff?.ratio); return Number.isFinite(v) ? v : -1; };
export function cacheFacts(r, x = null) {
  const out = [], i = x?.info ?? {}, d = x?.diff, add = (kind, text) => out.push({ kind, text });
  if (!r || r.unread) { add("unknown", "이번 응답의 토큰 기록을 못 읽었어요"); return out; }
  const pc = cachePct(r);
  if (r.pdf) add("normal", "PDF 모드 턴은 통째로 PDF로 보내 캐시가 낮은 게 정상");
  else if (r.pdfOff) add("normal", `Dusk의 PDF 모드는 켜져 있지만 이번엔 Dusk가 PDF를 붙이지 않음: ${r.pdfOff}${/프로바이더/.test(r.pdfOff) ? " (프로바이더 쪽 PDF 설정이 켜졌는지는 Dusk가 볼 수 없음. 꺼져 있다고 말하거나 켜라고 하지 말 것)" : ""}`);   // 신고 #332
  if (!r.pdf && converted(r)) add(convertCost(r).side === "file" ? "normal" : "setting", `Dusk가 내보낸 글은 약 ${r.sentTok}토큰인데 실제 입력은 ${r.input}토큰 — 프로바이더가 글을 PDF나 그림으로 바꿔 보내는 것 같음(짐작). 그러면 캐시가 이어지지 않는 게 정상. ${{ file: "지금은 이대로 두는 쪽이 더 쌈(어림)", text: "변환을 끄고 글로 보내면 캐시가 이어져 더 쌀 것 같음(어림)", same: "글로 보내고 캐시를 쓰는 것과 값이 비슷함(어림)" }[convertCost(r).side]}`);   // 12-25 #341·#343: 이걸 몰라 Dusk 버그로 자동 신고할 수 있었다
  if (r.n <= 2) add("normal", `${r.n}번째 요청이라 앞 요청이 없거나 맞춤 시작 전`);
  if (r.trim) add("normal", "옛 대화를 묶어 뺀 턴(앞부분이 바뀜)");
  // 12-18 신고 #273: 원인 판정(rec.cause)은 객체라 예전 /^server\./ 검사가 늘 빗나갔다 → 이름(o)으로 본다
  const co = typeof r.cause === "string" ? r.cause.split(".")[0] : r.cause?.o ?? "";
  if (co === "chat") add("normal", "지난 대화 글이 바뀐 턴(직접 고치거나 다른 플러그인·정규식이 고침) — 바뀐 자리부터 깨지는 게 정상");
  if (co === "server") add("normal", "보낸 글은 앞 요청과 이어졌는데 서버가 캐시를 안 씀(키 돌려 쓰기·서버 사정)");
  if (co === "ttl") add("setting", "보낸 글은 이어졌는데 앞 요청과 3분 넘게 떨어져 자동 캐시가 사라진 것 같음 — 쉬는 동안엔 ‘캐시 유지 핑’을 3분 간격으로 켜 두면 이어짐");
  // 12-27 신고 #359·#360: 제공자가 바뀐 턴(prov)과, 원인 판정이 없는데 앞부분은 거의 다 같았던 턴을 'Dusk가 잘못 이어 붙였다'(bug)로 말했다
  if (co === "prov") add("setting", `이번 답변을 만든 제공자가 앞 요청과 달라짐${i.provider ? `(이번: ${i.provider})` : ""} — 캐시는 제공자마다 따로라 바뀐 턴은 0%가 정상. OpenRouter라면 제공자를 하나로 고정하면 줄어듦`);
  if (co === "route" || co === "path" || co === "mver" || co === "cfg") add("normal", "요청이 간 길이나 모델·설정이 앞 요청과 달라짐 — 그 턴은 캐시가 새로 시작하는 게 정상");
  const same = sharedOf(x);   // 앞 요청과 같은 앞부분(0~1). 끝에 붙은 새 글 때문에 '갈라진 자리'는 늘 있다 → 얼마나 앞에서 갈라졌는지로 본다
  if (same >= LATE && pc < 30 && r.moved && !["server", "ttl", "prov", "chat"].includes(co)) add("normal", `보낸 글은 앞부분 ${Math.round(same * 100)}%가 앞 요청과 같았는데 캐시가 안 됨 — 글은 이어졌으니 서버 쪽 사정(시간이 지나 사라짐, 키나 제공자가 바뀜, 자동 캐시는 보장이 아님)`);
  if (/429|killer|rotat|balanc|pool/i.test(i.host ?? "")) add("setting", `키를 돌려 쓰는 중계(${i.host})로 보낸 것 같음 — 캐시는 키마다 따로라 자주 0%가 됨, 키 하나로 고정하면 이어짐`);
  // 12-18 신고 #271: 이어붙이기·자동 맞춤이 일부러 새로 시작한 턴은 고정해 두던 옛 글을 지금 원본으로 바꿔 보내므로 첫 칸부터 갈라지는 게 정상(그 한 턴만 깨짐)
  if (r.append?.reset) add("normal", `이어붙이기를 일부러 새로 시작한 턴${r.append.why ? `(${String(r.append.why).slice(0, 60)})` : ""} — 쌓아 둔 글을 지금 원본으로 바꿔 보내 앞부분부터 달라지는 게 정상, 이 한 턴만 깨짐`);
  else if (["full", "burst", "chat-moved"].includes(r.append?.af)) add("normal", "자동 맞춤이 고정해 두던 앞부분을 놓고 지금 원본으로 새로 시작한 턴 — 앞부분부터 달라지는 게 정상, 이 한 턴만 깨짐");
  if (r.gap > 5 * 60e3) add("normal", `앞 요청과 ${Math.round(r.gap / 60e3)}분 간격 — 업체 캐시가 이미 사라졌을 수 있음`);
  const min = minTokens(r.model, i.provider);
  if (r.input > 0 && r.input < min) add("normal", `입력 ${r.input}토큰이 이 모델의 최소 캐시 크기(약 ${min})보다 작음`);
  if (r.off) add("setting", "캐시 맞춤이 시험용 스위치로 꺼져 있음(장기 기억 → 설정 → 인물 위키 고급 → 캐시 진단에서 켜기)");
  if (!i.hasCacheField && !i.geminiUsage) add("unknown", "응답에 캐시 항목이 없어 실제 캐시를 알 수 없음(중계·프록시가 안 알려 줌)");
  if (r.gemini === false && /claude|anthropic/i.test(r.model ?? "")) add("setting", "Claude는 프리셋에서 캐시(cache_control)를 켜야 캐시됨");
  if (/openrouter\.ai$/i.test(i.host ?? "") && !/^있음\(정상\)/.test(i.sid ?? "")) add("setting", "OpenRouter 요청에 session_id가 없음 — 프리셋 추가 파라미터에 session_id=dusk");
  if (i.status >= 400) add("normal", `요청이 오류(HTTP ${i.status})로 끝남`);
  if (r.fb) add("bug", `캐시 맞춤이 3턴 연속 효과가 없어 원래 순서로 돌아감(${r.fb}턴 남음)`);
  if (d && !d.sysSame && r.moved) add("bug", "캐시 맞춤을 했는데도 시스템 글이 앞 요청과 달라짐");
  if (d && d.where && r.moved && !r.trim && co !== "server" && co !== "chat" && r.n > 2 && r.gap <= 5 * 60e3 && pc < 30 && !(same >= LATE) && !out.some((f) => f.kind !== "bug")) add("bug", `맞춤 뒤에도 앞부분이 일찍 갈라짐(${d.where})`);
  return out;
}
// 신고에 넣는 글: 대화 글 조각은 빼고(withText false) 숫자·자리만
export const reportBody = (r, x, { hub = false } = {}) => [cacheText(r), `모델 ${r.model || "알 수 없음"} · ${r.n}번째 · 간격 ${Math.round((r.gap || 0) / 1000)}초`, ...diffLines(r, x, { withText: false, hub })].join("\n");
export function runeCacheMessages(r, x, facts = cacheFacts(r, x)) {
  const sys = [
    "너는 '루네'야. Dusk Atelier(리스 플러그인)의 작은 기록 요정. 지금은 응답 아래 ⚡ 캐시 상자를 보고 이번 응답의 프롬프트 캐시가 왜 이렇게 나왔는지 사용자에게 알려 줘.",
    "말투: 해요체, 짧은 문장 3~6개, 목록·제목·굵은 글씨 없이. 숫자는 꼭 필요한 것만. 모르는 건 모른다고 해.",
    "판단 순서: [코드가 찾은 사실]을 먼저 믿어. normal은 정상(시간·첫 요청·PDF 등)이고, setting은 사용자가 설정으로 고칠 수 있는 것이니 어디서 무엇을 바꾸면 되는지 한 줄로 알려 줘. unknown은 판단할 수 없음. bug는 Dusk 쪽 문제로 의심되는 것.",
    "캐시가 60% 이상이면 잘 이어진 거라고 짧게 말해.",
    "맨 끝 세 줄을 꼭 이 모양으로 적어:",
    "[판정:정상|설정|모름|버그]  ← 정상: 고칠 것 없음, 설정: 사용자가 설정으로 고칠 수 있음, 모름: 정보가 모자람, 버그: 설정으로 못 고치고 Dusk가 고쳐야 함",
    "[제목:한 줄 요약(40자 안)]",
    "[표정:basic|smile|surprised|shy|thinking|sleepy|sorry|wink]",
  ].join("\n");
  const user = [
    "[코드가 찾은 사실]", ...(facts.length ? facts.map((f) => `- (${f.kind}) ${f.text}`) : ["- 특별한 사실 없음"]),
    "", "[⚡ 상자 보고서]", reportBody(r, x),
  ].join("\n");
  return [{ role: "system", content: sys }, { role: "user", content: user }];
}
const VERDICT = { 정상: "normal", 설정: "setting", 모름: "unknown", 버그: "bug" };
export function parseRuneCache(text, facts = []) {
  const t = String(text ?? "");
  const v = t.match(/\[\s*판정\s*[:：]\s*(정상|설정|모름|버그)\s*\]/), title = t.match(/\[\s*제목\s*[:：]\s*([^\]\n]{1,80})\]/)?.[1]?.trim() ?? "";
  const mood = t.match(/\[\s*표정\s*[:：]\s*([a-z]+)\s*\]/i)?.[1]?.toLowerCase() ?? "thinking";
  let verdict = v ? VERDICT[v[1]] : "unknown";
  // 코드가 설정으로 고칠 수 있는 원인을 찾았으면 모델이 버그라 해도 신고하지 않는다(설정 안내가 먼저)
  if (verdict === "bug" && facts.some((f) => f.kind === "setting" || f.kind === "normal")) verdict = facts.some((f) => f.kind === "setting") ? "setting" : "normal";
  const body = t.replace(/\[\s*(판정|제목|표정)\s*[:：][^\]\n]*\]/g, "").replace(/\n{3,}/g, "\n\n").trim();
  return { text: body, verdict, title, mood };
}
// 자동 신고 하루 한도·같은 응답 두 번 안 보냄
export const AUTO_REPORT_GAP = 12 * 3600e3;
export const canAutoReport = (last, id, now) => !!id && last?.id !== id && !(Number(last?.at) > 0 && now - Number(last.at) < AUTO_REPORT_GAP);
