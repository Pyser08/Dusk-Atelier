// 긴 채팅·대화를 system으로 보내는 프리셋의 캐시 시뮬(12-13 신고 #171·#174·#175). 실제 캐시 맞춤(data/gemtail)을 여러 턴 돌려 직전 요청이 이번 요청 앞부분으로 얼마나 남는지 본다.
// 사용: node tools/sim/long-chat.mjs <trim|system|system-old|system-all|bigcut|wrap|rename|plain> [처음 메시지 수] [턴 수]   RELOAD=새로고침할 턴 · BIG=응답 글 배수 · V=1(턴마다 출력)
// trim: 지난 내 말 끝의 15자를 떼는 정규식 · system: 최근 RANGE개를 뺀 나머지 대신 최근 쪽만 system(리스 sendChatAsSystem, memo 지워짐)
import { createGemTail } from "../../src/data/gemtail.js";
import { insertBlock, HEADER } from "../../src/engine/memoryinject.js";
export async function run({ mode = "trim", start = 380, turns = 30, reload = 0, big = 1, range = 10, memo = false, guard = true } = {}) {
  const kv = new Map(); let t = 1e12;
  const api = { requestPluginPermission: async () => true, getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, getDatabase: async () => ({}) };
  const mk = () => createGemTail(api, { now: () => t, guard }); let g = mk(); const chat = []; const rows = [];
  const add = (role, id, data) => chat.push({ role, chatId: id, data, ...(role === "char" ? { generationInfo: { model: "gemini-4-neon" } } : {}) });
  add("char", "a0", "첫 인사 장면이다. ".repeat(10));
  const SUF = "\n<n>123456</n>.";   // 15자
  const cell = (m, last, i) => { const u = m.role === "user", age = chat.length - 1 - i;
    // bigcut: 6개보다 오래된 응답의 큰 블록(글의 40%)을 떼는 정규식 · wrap: 8개보다 오래된 내 말에 번호 태그 · rename: 중간에 이름을 바꿔 모든 글이 바뀜
    if (mode === "bigcut" && !u) return { role: "assistant", content: age > 6 ? m.data : `${m.data}<상태>${"체력 10 ".repeat(Math.ceil(m.data.length * 0.12))}</상태>`, memo: m.chatId };
    if (mode === "wrap" && u) return { role: "user", content: age > 8 ? `<past>${m.data}</past>` : m.data, memo: m.chatId };
    // digits(12-16): 봇 Lua·정규식이 옛 응답의 숫자 표시(‘N턴 전’·시간)를 매 턴 고침 — 최근 응답 DIG개(기본 6)에 붙은 카운터
    if (mode === "digits" && !u) { const dig = Number(process.env.DIG || 6); return { role: "assistant", content: age <= dig * 2 ? `${m.data}\n[${age}턴 전 · 남은 시간 ${99 - age}분]` : m.data, memo: m.chatId }; }
    if (mode === "rename") return { role: u ? "user" : "assistant", content: chat.length > start + 20 ? m.data.replaceAll("그녀", "민지") : m.data, memo: m.chatId };
    const body = mode === "trim" && u ? (last ? m.data + SUF : m.data) : m.data; return { role: u ? "user" : "assistant", content: body, memo: m.chatId }; };
  const sysz = (c) => ({ role: "system", content: `${c.role}: ${c.content}`, ...(memo ? { memo: c.memo } : {}) });
  let prev = null, n = 0, last = null;
  const total = Math.floor(start / 2) + turns;
  for (let k = 1; k <= total; k++) {
    add("user", "u" + k, `내 말 ${k}: 그녀에게 다가가 오늘은 무슨 일이 있었는지 천천히 물어본다. 그리고 ${k}번째 이야기를 꺼낸다`);
    let cells = chat.map((m, i) => cell(m, i === chat.length - 1, i));
    // sysvar(12-16 허브 #632·#647·#658): 시스템 글 2번째 줄이 매 턴 바뀜(시각·턴 수 등). AF=1이면 자동 맞춤
    const head = [{ role: "system", content: mode === "sysvar" ? `PRESET 시스템 프롬프트\n현재 턴 ${k} · ${String(k * 7 % 60).padStart(2, "0")}분\n` + "규칙 줄 ".repeat(200) : "PRESET 시스템 프롬프트 ".repeat(200) }];
    let req;
    if (mode === "system") { const last = cells.at(-1), past = cells.slice(0, -1); req = [...head, { role: "user", content: "<Immediate>" }, ...past.slice(0, -range), ...past.slice(-range).map(sysz), { role: "user", content: "</Immediate>\n\n---\n위 대화를 잇는다." }, last]; }
    else if (mode === "system-old") { const last = cells.at(-1), past = cells.slice(0, -1); req = [...head, { role: "user", content: "<Immediate>" }, ...past.slice(0, -range).map(sysz), ...past.slice(-range), { role: "user", content: "</Immediate>\n\n---\n위 대화를 잇는다." }, last]; }
    else if (mode === "system-all") { const last = cells.at(-1), past = cells.slice(0, -1); req = [...head, { role: "user", content: "<Immediate>" }, ...past.map(sysz), { role: "user", content: "</Immediate>\n\n---\n위 대화를 잇는다." }, last]; }
    // depth(12-16): 프리셋·로어북이 뒤에서 DEPTH번째 자리에 고정 글을 끼워 넣음(ROLE=system|user, 대화가 늘면 한 칸씩 밀림). VAR=1이면 글에 턴 번호
    else if (mode === "depth") { const D = Number(process.env.DEPTH || 4), at = Math.max(0, cells.length - D), body = `<지침>${"장면 묘사를 감각 위주로 길게 쓴다. ".repeat(30)}${process.env.VAR ? ` (턴 ${k})` : ""}</지침>`; req = [...head, ...cells.slice(0, at), { role: process.env.ROLE || "system", content: body }, ...cells.slice(at)]; }
    // posttail(12-16): 프리셋이 최신 내 말 뒤에 짧은 꼬리 user 칸(약 200자)을 붙임 — Gemini가 이어진 user 칸을 합치면 직전 요청 마지막 칸이 끝만 준다. LEARN=1이면 배운 상태
    else if (mode === "posttail") { req = [...head, ...cells, { role: "user", content: "(Describe the story from third person deep POV.)\n(NOTE: Should not craft the user's speech or actions.)\n\nAlright. Go ahead." }]; }
    else req = [...head, ...cells];
    req = insertBlock(req, `${HEADER}\n- 미나: 기록 ${k}\n` + Array.from({ length: 60 }, (_, i) => `- 사실 ${i}: ${i < 55 ? "그대로인 기억 줄" : `바뀐 기억 ${k}`}`).join("\n"), "end");
    if (reload && k === Math.floor(start / 2) + reload) { await new Promise((r) => setTimeout(r, 1000)); g = mk(); }
    const out = await g.apply(req, { message: chat }, "c|t", { append: true, autoFit: !!process.env.AF }); t += 60e3;
    last = out; const v = out.map((m) => `${m.role}\u0001${m.content}`);
    if (prev) { let i = 0; while (i < prev.length && prev[i] === v[i]) i++; const rest = prev.slice(i).reduce((a, s) => a + s.length, 0);
      if (k > start / 2) { rows.push({ k, chats: chat.length, at: i, rest, hit: rest <= 2050, len: v.join("").length, why: g.why?.("c|t") }); if (process.env.V) console.log(k, "말", chat.length, "깨진 칸", i, "/", prev.length, "남은 글", rest, JSON.stringify((v[i] ?? "").slice(0, 60))); } }
    prev = v; n++;
    add("char", "a" + k, `응답 ${k}: ` + `그녀는 ${k}번째로 대답했다. `.repeat(40 * big));
  }
  await new Promise((r) => setTimeout(r, 900));
  return { rows, last, chat, hit: rows.filter((r) => r.hit).length, total: rows.length, saved: String(kv.get("dusk-cache-ledger") ?? "").length };
}
if (process.argv[1]?.endsWith("long-chat.mjs")) { const r = await run({ mode: process.argv[2] || "trim", start: Number(process.argv[3] || 380), turns: Number(process.argv[4] || 30), reload: Number(process.env.RELOAD || 0), big: Number(process.env.BIG || 1), memo: !!process.env.MEMO, guard: !process.env.NOGUARD, range: Number(process.env.RANGE || 10) }); console.log(`${process.argv[2] || "trim"}: 캐시될 수 있는 턴 ${r.hit}/${r.total} · 저장 ${r.saved}자 · 마지막 입력 ${r.rows.at(-1)?.len}자`); }
