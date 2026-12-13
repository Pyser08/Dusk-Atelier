// 동적 로어북 말고 캐시를 깰 수 있는 다른 원인을 하나씩만 넣어 잰다(12-13 사용자 질문). 실행: node tools/sim/other-causes.mjs [이름 일부]
// 로어북은 고정(가짜 글)이고 원인 하나만 매 턴 움직인다. 표의 값은 '깨진 턴/전체'(Gemini 4 · Gemini 3, 따로 보냄 · 합쳐 보냄)
import { run, sum } from "./dynlore.mjs";
const para = (tag, n) => Array.from({ length: n }, (_, k) => `- ${tag} ${k}번째 줄은 언제나 같은 설정 글이다.`).join("\n"), S = (content, o = {}) => ({ role: "system", content, ...o });
export const lore = [...["하나코", "두리안", "세찬이", "네모난", "다솜이"].map((n) => ({ key: n, comment: n, content: `### ${n}\n` + `${n}의 설정이 이어진다. `.repeat(150), insertorder: 500, alwaysActive: false })), { key: "", content: "## 세계\n" + para("세계", 200), insertorder: 900, alwaysActive: true }, { key: "", content: "## 지역\n" + para("지역", 200), insertorder: 100, alwaysActive: true }];
const state = (t) => `현재 시각 ${t % 24}시 ${t * 7 % 60}분, 호감도 ${t * 3}, 소지금 ${t * 130}원`, at = (l, i, ...m) => l.splice(i, 0, ...m), lastU = (l) => l.findLastIndex((m) => m.role === "user");
// 진짜 리스 하이파 V3: 요약 목록과 고른 번호(metrics)를 채팅에 저장하고, 요청엔 memo "supaMemory" system 한 칸
const hypa3 = (e, every) => { const n = 12 + Math.floor(e.turn / every), sums = Array.from({ length: n }, (_, k) => ({ text: `하이파 요약 ${k}: ` + `${k}번째 사건에서 둘은 다투고 화해했다. `.repeat(12) })), sim = [(e.turn * 3) % n, (e.turn * 5 + 1) % n], rnd = [(e.turn * 7 + 2) % n], rec = [n - 1, n - 2, n - 3];
  e.chat.hypaV3Data = { summaries: sums, metrics: { lastImportantSummaries: [0, 1], lastRecentSummaries: rec, lastSimilarSummaries: sim, lastRandomSummaries: rnd } };
  at(e.front, e.front.length, S("<Past Events Summary>" + [...new Set([0, 1, ...rec, ...sim, ...rnd])].sort((a, b) => a - b).map((i) => sums[i].text.trim()).join("\n\n") + "</Past Events Summary>", { memo: "supaMemory" })); };
export const CASES = {
  "하이파 V3(진짜 모양, 5턴마다 새 요약)": (e) => hypa3(e, 5),
  "기준(아무것도 안 바뀜)": () => {},
  "항상 켜진 로어북 속 값이 매 턴 바뀜": (e) => { e.front[2] = S(e.front[2].content + "\n" + state(e.turn)); },
  "작은 상태 로어북이 매 턴 바뀜": (e) => at(e.front, 3, S("[상태] " + state(e.turn))),
  "프리셋 글 속 시간·값이 매 턴 바뀜": (e) => { e.front[0] = S(e.front[0].content.replace("PRESET", "PRESET " + state(e.turn))); },
  "봇 설명 속 값이 매 턴 바뀜": (e) => { e.front[1] = S(e.front[1].content + " " + state(e.turn)); },
  "확률로 켜지는 항상 켜진 로어북": (e) => { if (e.R() < 0.5) at(e.front, 3, S("## 무작위 사건\n" + para("사건", 80))); },
  "Lua가 채팅 로어북을 매 턴 다시 씀": (e) => { const t = "## 명부\n" + state(e.turn) + "\n" + para("명부", 60 + e.turn); e.chat.localLore = [{ key: "", content: t, alwaysActive: true, comment: "명부" }]; at(e.front, 3, S(t)); },
  "리스 장기기억(하이파) 요약이 가끔 바뀜": (e) => at(e.front, e.front.length, S("<Previous Conversation>" + para("요약 " + (e.turn >> 2), 60) + "</Previous Conversation>", { memo: "supaMemory" })),
  "하이파가 매 턴 다른 요약을 고름": (e) => at(e.front, e.front.length, S("<Past Events Summary>" + para("요약 " + e.turn * 7 % 12, 60) + "</Past Events Summary>", { memo: "supaMemory" })),
  "내 마지막 말에만 지침이 붙음(정규식)": (e) => { const i = lastU(e.cells); e.cells[i] = { ...e.cells[i], content: e.cells[i].content + "\n\n[지침] " + "이번 답에서 지킬 것을 적은 글이다. ".repeat(20) }; },
  "내 마지막 말에만 큰 지침이 붙음(정규식)": (e) => { const i = lastU(e.cells); e.cells[i] = { ...e.cells[i], content: e.cells[i].content + "\n\n[지침] " + "이번 답에서 지킬 것을 적은 글이다. ".repeat(150) }; },
  "내 마지막 말 앞에 큰 지침이 붙음(정규식)": (e) => { const i = lastU(e.cells); e.cells[i] = { ...e.cells[i], content: "[지침] " + "이번 답에서 지킬 것을 적은 글이다. ".repeat(150) + "\n\n" + e.cells[i].content }; },
  "내 마지막 말의 큰 지침이 매 턴 바뀜(정규식)": (e) => { const i = lastU(e.cells); e.cells[i] = { ...e.cells[i], content: e.cells[i].content + `\n\n[지침 ${e.turn}] ` + "이번 답에서 지킬 것을 적은 글이다. ".repeat(150) }; },
  "내 마지막 말을 태그로 감싸고 큰 지침이 붙음": (e) => { const i = lastU(e.cells); e.cells[i] = { ...e.cells[i], content: "<input>\n" + e.cells[i].content + "\n</input>\n\n[지침] " + "이번 답에서 지킬 것을 적은 글이다. ".repeat(150) }; },
  "지난 응답의 상태창을 지움(정규식)": (e) => { e.cells = e.cells.map((m, i) => (m.role === "assistant" && i < e.cells.length - 4 ? { ...m, content: m.content.replace(/📚[\s\S]*$/, "") } : m)); },
  "지난 응답을 짧게 줄임(정규식)": (e) => { e.cells = e.cells.map((m, i) => (m.role === "assistant" && i < e.cells.length - 4 ? { ...m, content: m.content.slice(0, 300) } : m)); },
  "지난 말에 순번·경과가 붙음(정규식)": (e) => { e.cells = e.cells.map((m, i) => ({ ...m, content: `[${e.cells.length - i}번째 전] ` + m.content })); },
  "대화 속 무작위 값({{random}})": (e) => { if (e.cells[1]) e.cells[1] = { ...e.cells[1], content: e.cells[1].content + ` 오늘의 운세 ${Math.floor(e.R() * 1e6)}` }; },
  "끝에서 N번째에 끼는 고정 지침": (e) => { if (e.cells.length > 4) at(e.cells, e.cells.length - 3, S("[지침] " + para("깊이", 40))); },
  "끝에서 N번째에 끼는 매 턴 바뀌는 글": (e) => { if (e.cells.length > 4) at(e.cells, e.cells.length - 3, S("[상태] " + state(e.turn) + "\n" + para("깊이 " + e.turn, 40))); },
  "Lua가 요청 끝에 바뀌는 큰 글을 붙임": (e) => e.post.push(S("[의뢰 목록] " + state(e.turn) + "\n" + para("의뢰 " + e.turn, 100))),
  "프리셋이 끝에 바뀌는 큰 글(user)": (e) => e.post.push({ role: "user", content: "[지침] " + state(e.turn) + "\n" + para("지침 " + e.turn, 100) }),
  "프리셋이 대화를 한 칸으로 합침": (e) => { const l = e.cells.pop(); e.cells = [{ role: "user", content: "<기록>\n" + e.cells.map((m) => m.content).join("\n\n") + "\n</기록>" }, { role: "user", content: l.content }]; },
  "한 칸 대화(이름표·이번 말까지 한 칸)": (e) => { e.cells = [{ role: "user", content: "# 기록\n" + e.cells.map((m) => (m.role === "user" ? "User: " : "Char: ") + m.content).join("\n\n") + "\n\n위 장면을 이어 써라." }]; },
  "한 칸 대화 + 지난 상태창 지움": (e) => { const l = e.cells.pop(); e.cells = [{ role: "user", content: "<기록>\n" + e.cells.map((m, i) => (i < e.cells.length - 3 ? m.content.replace(/📚[\s\S]*$/, "") : m.content)).join("\n\n") + "\n</기록>" }, { role: "user", content: l.content }]; },
  "리스가 옛 대화를 매 턴 2개씩 자름": (e) => { if (e.turn > 12) e.cells = e.cells.slice((e.turn - 12) * 2); },
};
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [name, edit] of Object.entries(CASES)) { if (process.argv[2] && !name.includes(process.argv[2])) continue; const r = [];
    for (const model of ["gemini-4-pro", "gemini-3-pro-preview"]) for (const merged of [false, true]) { const rows = await run({ lore, vars: {}, turns: 24, churn: 0, model, merged, edit, reloadAt: +(process.env.RELOAD ?? 0) }), z = rows.slice(4), s = sum([0, 0, ...z].map((x) => x || { all: 0, hit: 0, base: 0, keyed: 0, ch: 0 })); r.push(`${s.깨진턴} ${s.적중률}${run.lost.length ? " 빠진줄!" + JSON.stringify(run.lost[0]) : ""}${run.order.length ? " 순서!" : ""}`); if (process.env.SHOW) for (const x of z.slice(0, 8)) console.log("   ", x.turn, x.pct, x.tail, x.reset, x.at); }
    console.log(name.padEnd(26), "| G4 따로", r[0], "| G4 합쳐", r[1], "| G3 따로", r[2], "| G3 합쳐", r[3]); }
  process.exit(0);
}
