// 12-25 허브 깨짐 기록(장기기억 1.7 이상, 서버 탓 뺀 235건)에서 본 모양. 글은 모두 지어낸 것이고 크기·칸 순서만 따랐다
const G4 = "gemini-4-pro", U = (content) => ({ role: "user", content }), Y = (content) => ({ role: "system", content }), A = (content) => ({ role: "assistant", content });
const ed = (f) => (req, t) => { const out = req.map((m) => ({ ...m })); return f(out, t) ?? out; };
const lastU = (r) => r.findLastIndex((m) => m.role === "user" && m.memo), w = (s, n) => Array.from({ length: n }, (_, i) => `${s} 항목 ${i}`).join("\n");
// 감싸개 네 칸 + 내 말 + 뒤 지침(프리필 포함) — 가장 많이 나온 모양(u6 u4 u4 u4 · 내 말 · u423 u4 u55 u445 a17 u10)
const wrapTail = (big = 445) => (r) => { const i = lastU(r); r.splice(i, 0, U("<설정>"), U("</설정>"), U("<입력>"), U("<말>")); r.push(U("</말>"), U("문체 지침 ".repeat(140)), U("</입력>"), U("짧은 지침 ".repeat(18)), U("출력 규칙 ".repeat(Math.round(big / 3))), A("알겠습니다. 이어서 쓰겠습니다."), U("이제 답을 쓴다")); };
// 큰 기억 칸: 기억 80개 중 몇 개가 매번 다른 글로(숫자만 바뀌는 게 아니라 말이 바뀜) — 다시 보낼 때마다 다시 뽑힌 기억
const WORD = ["항구", "등대", "폭풍", "편지", "약속", "골목", "축제", "거울", "숲길", "우물", "종소리", "그림자"];
const mem = { wikiText: (t) => "<!-- RISUPOT_WIKI_REFERENCE_START -->\n" + Array.from({ length: 90 }, (_, k) => `- ${WORD[k % 12]} ${k}: ${k % 9 === 0 ? `${WORD[(k + t) % 12]}에서 ${WORD[(k * 3 + t) % 12]}를 다시 떠올렸다` : "그날의 일을 자세히 적어 두었다"}. ` + `${WORD[(k * 5) % 12]} 이야기를 이어 갔다. `.repeat(4)).join("\n") };
export const HUB1225 = {
  // 내 마지막 말을 고쳐 다시 보냄 · 답을 지우고 새 말 · 다시 생성 — 앞 기억 칸이 클 때
  h25EditLast: { model: G4, turns: 14, ...mem, edit: ed(wrapTail()), at: { 2: { reroll: true, editLastUser: true }, 3: { reroll: true, editLastUser: true }, 7: { reroll: true, editLastUser: true }, 11: { reroll: true, editLastUser: true } } },
  h25DelLast: { model: G4, turns: 14, ...mem, edit: ed(wrapTail()), at: { 3: { deleteLast: true }, 7: { deleteLast: true }, 11: { deleteLast: true } } },
  h25Regen: { model: G4, turns: 14, ...mem, edit: ed(wrapTail()), at: { 2: { reroll: true }, 3: { reroll: true }, 7: { reroll: true }, 11: { reroll: true } } },
  h25MemFix: { model: G4, turns: 12, ...mem, edit: ed(wrapTail()), at: { 2: { reroll: true, memChange: true }, 6: { reroll: true, memChange: true } } },
  // 내 말 뒤 큰 지침이 바뀜 / 켜졌다 꺼짐 / 숫자만 바뀜
  h25PostEdit: { model: G4, turns: 14, edit: ed((r, t) => { wrapTail(445)(r); r.splice(-2, 0, U(`장면 지침 ${t >= 7 ? "나" : "가"}\n` + w("규칙", 260))); }) },
  h25PostVary: { model: G4, turns: 16, edit: ed((r, t) => { r.push(Y("<상태>"), A(`<표 번호="${t}">\n` + Array.from({ length: 2200 }, (_, i) => `${(i * 7 + t * 13 + i * t) % 97}`).join(" ") + "\n</표>"), Y("</상태>"), U("위 상태를 반영한다"), A("네."), U("이어서 쓴다")); }) },
  h25PostHuge: { model: G4, turns: 16, edit: ed((r, t) => { r.push(Y("<상태>"), A(`<표 번호="${t}">\n` + Array.from({ length: 9000 }, (_, i) => `${(i * 7 + t * 13 + i * t) % 97}`).join(" ") + "\n</표>"), Y("</상태>"), U("위 상태를 반영한다"), A("네."), U("이어서 쓴다")); }) },
  h25PostToggle: { model: G4, turns: 16, edit: ed((r, t) => { wrapTail()(r); if (t % 4 < 2) r.push(U("가끔 켜지는 지침\n" + w("지침", 240))); }) },
  h25PostDigits: { model: G4, turns: 14, edit: ed((r, t) => { r.push(U(`[남은 분량 ${t * 137}]\n` + w("분량 규칙", 260))); }) },
  // 요청 맨 끝에 붙는 큰 위키·연출 칸
  h25EndWiki: { model: G4, turns: 16, edit: ed((r, t) => { wrapTail()(r); r.push(U(`<!-- RISUPOT_DIRECTOR_NOTE_START -->\n연출 ${t}\n` + w(`연출 ${t}`, 420) + "\n<!-- RISUPOT_DIRECTOR_NOTE_END -->")); }) },
  // 앞쪽 지침이 내 말 뒤로 자리를 옮김 / 앞 시스템 글이 매 턴 조금씩 바뀜
  h25Move: { model: G4, turns: 14, edit: ed((r, t) => { const c = U("옮겨 다니는 지침\n" + w("지침", 260)); if (Math.floor(t / 3) % 2) r.push(c); else r.splice(1, 0, c); }) },
  h25FrontEach: { model: G4, turns: 16, edit: ed((r, t) => { r.splice(1, 0, Y(`오늘의 상태\n체력 ${t * 3 % 100}\n기분 ${["좋음", "나쁨", "보통"][t % 3]}\n` + w("고정 설명", 200))); }) },
  // 큰 칸 여러 개가 한꺼번에 바뀜(프리셋 토글)
  h25Burst: { model: G4, turns: 14, edit: ed((r, t) => { for (let k = 0; k < 6; k++) r.splice(1 + k, 0, Y(`토글 ${k} ${t >= 7 ? "나" : "가"}\n` + w(`토글 ${k} ${t >= 7 ? "나" : "가"}`, 120))); }) },
  // 매 턴 큰 로어북이 바뀌어 한도를 자주 넘음
  h25BigLore: { model: G4, turns: 40, edit: ed((r, t) => { r.splice(1, 0, Y(`장면 로어 ${t}\n` + w(`로어 ${t}`, 900))); }) },
  // 앱을 다시 켠 바로 그 턴에 앞 글이 바뀜
  h25Reload: { model: G4, turns: 14, at: { 7: { reload: true }, 11: { reload: true } }, edit: ed((r, t) => { r[0].content += `\n- 문체 ${t >= 11 ? "다" : t >= 7 ? "나" : "가"}`; }) },
  h25ReloadPost: { model: G4, turns: 14, at: { 7: { reload: true }, 11: { reload: true } }, edit: ed((r, t) => { r.push(U(`장면 지침 ${t}\n` + w(`규칙 ${t}`, 260))); }) },
  // 리스가 최대 컨텍스트로 옛 대화를 매 턴 잘라 냄(Dusk 자르기를 끈 사람 · 켠 사람)
  h25CutOff: { model: G4, turns: 40, old: 20, risuMaxTok: 30000, mcInfo: true, trimOff: true },
  h25CutOn: { model: G4, turns: 40, old: 20, risuMaxTok: 30000, mcInfo: true },
  h25CutOff70: { model: G4, turns: 40, old: 60, risuMaxTok: 70000, mcInfo: true, trimOff: true },
  // 정규식이 지난 말의 모양을 매번 다르게 바꿈(원문은 그대로)
  h25Regex: { model: G4, turns: 14, edit: ed((r, t) => r.map((m, i) => (m.memo && m.role === "assistant" && i >= r.length - 6 ? { ...m, content: m.content + `\n<상태창 ${t}>\n` + w("상태", 30) + "\n</상태창>" } : m))) },
  h25RegexOld: { model: G4, turns: 16, edit: ed((r, t) => { let k = 0; return r.map((m) => (m.memo && m.role === "assistant" ? { ...m, content: `${m.content}\n(지난 ${t - ++k}턴)` } : m)); }) },
};
const YB = { model: "[PM] gemini-4-pro", turns: 16, old: 20, wikiText: mem.wikiText };
Object.assign(HUB1225, {
  y25Norm: { ...YB }, y25Early1: { ...YB, early: (t) => t === 6 }, y25Early3: { ...YB, early: (t) => t === 4 || t === 7 || t === 10 }, y25EarlyAll: { ...YB, early: (t) => t >= 4 },
  y25SideDuring: { ...YB, side: (t) => (t >= 4 ? "during" : "") }, y25SideBetween: { ...YB, side: (t) => (t >= 4 ? "between" : "") }, y25SideSome: { ...YB, side: (t) => (t % 4 === 0 ? "during" : t % 4 === 2 ? "between" : "") },
  y25Mark: { ...YB, mark: true }, y25SysAll: { ...YB, sysAll: true }, y25SysLast: { ...YB, sysAll: "last" }, y25SysName: { ...YB, sysAll: "name" },
  y25Reload: { ...YB, sysAll: "last", at: { 5: { reload: true }, 9: { reload: true }, 13: { reload: true } } },
});
for (const [k, s] of Object.entries({ ...HUB1225 })) if (!/Cut|Big|Burst|^y25/.test(k)) HUB1225[k + "H"] = { ...s, hoist: true, router: true };   // system을 앞으로 모으는 연결
