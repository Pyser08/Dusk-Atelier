import test from "node:test";
import assert from "node:assert/strict";
import { trimCovered } from "../src/engine/historytrim.js";

const chat = [];
for (let i = 0; i < 30; i++) chat.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"} 메시지 번호 ${i} 입니다. 충분히 긴 본문이 여기에 이어져요.` });
const req = () => [{ role: "system", content: "시스템 프롬프트" }, ...chat.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data })), { role: "assistant", content: "프리필" }];

test("분석된 옛 대화만 빼고, 최근 N턴·시스템·처음 보는 글은 남긴다", () => {
  const r = trimCovered(req(), chat, { keepTurns: 5, coveredAt: 29 });
  assert.equal(r.dropped, 20, "15턴 중 최근 5턴(10개) 남김");
  assert.equal(r.messages[0].content, "시스템 프롬프트");
  assert.equal(r.messages.at(-1).content, "프리필");
  assert.match(r.messages[1].content, /번호 20 /);
});
test("분석이 안 된 부분은 빼지 않는다", () => {
  const r = trimCovered(req(), chat, { keepTurns: 5, coveredAt: 9 });
  assert.equal(r.dropped, 10);
  assert.match(r.messages[1].content, /번호 10 /);
});
test("분석 기록이 없거나 턴이 적으면 그대로", () => {
  assert.equal(trimCovered(req(), chat, { keepTurns: 5, coveredAt: -1 }).dropped, 0);
  assert.equal(trimCovered(req(), chat, { keepTurns: 50, coveredAt: 29 }).dropped, 0);
});
test("요청 글이 조금 바뀌어도(앞뒤 공백·이름 치환 뒤 글) 앞부분이 같으면 찾는다", () => {
  const q = req(); q[3].content = "  " + q[3].content + "\n";
  assert.equal(trimCovered(q, chat, { keepTurns: 5, coveredAt: 29 }).dropped, 20);
});
test("묶음 빼기(step): 빼는 경계가 step턴마다만 움직여 요청 앞부분이 그대로 유지된다(캐시)", () => {
  const mk = (n) => { const c = []; for (let i = 0; i < n * 2; i++) c.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"} 메시지 번호 ${i} 입니다. 충분히 긴 본문이 여기에 이어져요.` }); return c; };
  const rq = (c) => c.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data }));
  const first = (n) => { const c = mk(n); return trimCovered(rq(c), c, { keepTurns: 5, step: 5, coveredAt: c.length - 1 }); };
  assert.equal(first(9).dropped, 0, "keep+step 미만이면 안 뺌");
  assert.equal(first(10).dropped, 10, "10턴이 되면 5턴을 한 번에 뺌");
  const a = first(11), b = first(14);
  assert.equal(a.dropped, 10); assert.equal(b.dropped, 10, "다음 묶음까지 경계 고정");
  assert.equal(a.messages[0].content, b.messages[0].content);
  assert.equal(first(15).dropped, 20);
});
test("묶음 빼기: 분석이 덜 된 경계는 이전 묶음으로 물러난다", () => {
  const c = []; for (let i = 0; i < 30; i++) c.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"} 메시지 번호 ${i} 입니다. 충분히 긴 본문이 여기에 이어져요.` });
  const rq = c.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data }));
  assert.equal(trimCovered(rq, c, { keepTurns: 5, step: 5, coveredAt: 15 }).dropped, 10, "경계 20 대신 10");
  assert.equal(trimCovered(rq, c, { keepTurns: 5, step: 5, coveredAt: 8 }).dropped, 0);
});

// 2.2.11: 요청 글 맞추기 대신 리스 처리 단계(process)에서 메시지 번호로 뺀다(HypaPlus 방식) — 글 모양이 바뀌어도 빠진다
import { trimUntil, gateProcess } from "../src/engine/historytrim.js";
test("trimUntil: 빼는 마지막 메시지 번호를 trimCovered와 같은 규칙으로 구한다", () => {
  assert.equal(trimUntil(chat, { keepTurns: 5, coveredAt: 29 }), 19);
  assert.equal(trimUntil(chat, { keepTurns: 5, coveredAt: 9 }), 9);
  assert.equal(trimUntil(chat, { keepTurns: 5, coveredAt: -1 }), -1);
  assert.equal(trimUntil(chat, { keepTurns: 50, coveredAt: 29 }), -1);
});
test("요청 글이 정규식·이름표로 바뀌어 trimCovered가 못 맞춰도, 번호 기준은 그대로 뺀다", () => {
  const q = req().map((m) => (m.role === "user" ? { ...m, content: `[유저] ${m.content.replace("나 ", "")}` } : m));
  assert.equal(trimCovered(q, chat, { keepTurns: 5, coveredAt: 29 }).dropped < 20, true, "글 맞추기는 유저 글을 놓침");
  assert.equal(trimUntil(chat, { keepTurns: 5, coveredAt: 29 }), 19);
});
test("gateProcess: 번호 조건으로 감싸고, 첫 메시지(-1)는 남긴다", () => {
  assert.equal(gateProcess("본문", 0), "본문");
  const g = gateProcess("본문", 20);
  assert.match(g, /\{\{#if \{\{greater_equal::\{\{chat_index\}\}::20\}\}\}\}\n본문\n\{\{\/if\}\}/);
  assert.match(g, /less::\{\{chat_index\}\}::0/);
});

// 11-22 버그리포트: 대화를 본문(<Immediate> 블록 등)에 "user: …", "assistant: …" 글로 넣는 프리셋(역할은 모두 system)에서 옛 대화가 하나도 안 빠졌다
test("trimCovered: system 메시지 안에 글로 들어간 옛 대화도 뺀다(최근 턴은 남김)", async () => {
  const { trimCovered: tc } = await import("../src/engine/historytrim.js");
  const chat = []; for (let i = 0; i < 8; i++) { chat.push({ role: "user", data: `유저 말 ${i}번째: 오늘은 어디로 갈까 생각하며 길을 걷는다 ${i}` }); chat.push({ role: "char", data: `캐릭터 답 ${i}번째: 그녀는 잠시 생각하다가 바닷가로 가자고 했다 ${i}` }); }
  const body = chat.map((m) => `${m.role === "user" ? "user" : "assistant"}: ${m.data}`).join("\n\n");
  const req = [{ role: "system", content: "규칙 글" }, { role: "system", content: `<Immediate>\n${body}\n</Immediate>` }, { role: "user", content: "새 입력" }];
  const r = tc(req, chat, { keepTurns: 3, coveredAt: chat.length - 1 });
  const out = r.messages[1].content;
  assert.ok(r.dropped >= 8, `빠진 수 ${r.dropped}`);
  assert.ok(!out.includes("유저 말 0번째") && !out.includes("캐릭터 답 0번째"), "옛 대화는 빠짐");
  assert.ok(out.includes("유저 말 7번째") && out.includes("캐릭터 답 6번째"), "최근 턴은 남음");
  assert.ok(out.startsWith("<Immediate>") && out.trimEnd().endsWith("</Immediate>"), "블록 틀은 그대로");
  assert.equal(r.messages[0].content, "규칙 글");
});

// 11-22 버그리포트2: 'system으로 보내기' 프리셋 — 턴마다 따로 된 system 메시지, 같은 머리말 응답, 처리 단계 정규식이 머리말을 지움
test("trimCovered: 턴 하나짜리 system 메시지·같은 머리말 응답·처리 정규식으로 바뀐 글도 뺀다", () => {
  const HEAD = "<Stage of Tales> Saga: 긴 머리말이 모든 응답 앞에 똑같이 붙어요. 아주 길어요.";
  const ch = [];
  for (let i = 0; i < 30; i++) ch.push(i % 2
    ? { role: "char", data: `${HEAD}\n봇이 ${i}번째로 길게 대답하는 본문 첫 줄이에요.\n두 번째 줄 ${i} 이야기가 이어져요.\n[상태: ${i}]` }
    : { role: "user", data: `안녕 ${i}번` });
  const req = [{ role: "system", content: "규칙" },
    ...ch.map((m) => ({ role: "system", content: m.role === "user" ? `user: ${m.data}` : `assistant: ${m.data.replace(HEAD + "\n", "").replace(/\n\[상태: \d+\]/, "")}` })),
    { role: "user", content: "새 입력" }];
  const r = trimCovered(req, ch, { keepTurns: 5, coveredAt: 29 });
  assert.equal(r.dropped, 20, "옛 10턴(20개) 빠짐");
  assert.equal(r.messages[0].content, "규칙");
  assert.match(r.messages[1].content, /안녕 20번/);
  assert.equal(r.messages.at(-1).content, "새 입력");
});

test("trimSaved: 빼기 전·뒤 토큰 차이를 구한다", async () => {
  const { trimSaved } = await import("../src/engine/historytrim.js");
  const r = trimCovered(req(), chat, { keepTurns: 5, coveredAt: 29 });
  const s = trimSaved(req(), r.messages);
  assert.ok(s > 100, String(s));
  assert.equal(trimSaved(req(), req()), 0);
});

// 2.2.42 버그리포트: 수천 단어짜리 옛 메시지를 정규식으로 만들다 스택이 넘쳤다(모바일 Firefox 'too much recursion')
test("trimCovered: 아주 긴 옛 메시지가 본문에 들어 있어도 넘치지 않고 뺀다(공백 모양이 달라도)", () => {
  const long = (i) => Array.from({ length: 12000 }, (_, k) => `단어${i}_${k}`).join(" ");
  const c = []; for (let i = 0; i < 30; i++) c.push({ role: i % 2 ? "char" : "user", data: i < 4 ? long(i) : `${i % 2 ? "봇" : "나"} 메시지 번호 ${i} 입니다. 충분히 긴 본문이 여기에 이어져요.` });
  const body = c.map((m, i) => `${m.role === "user" ? "user" : "assistant"}: ${i === 1 ? m.data.replace(/ /g, "  \n") : m.data}`).join("\n");
  const req = [{ role: "system", content: `<Immediate>\n${body}\n</Immediate>` }, { role: "user", content: "새 입력" }];
  const r = trimCovered(req, c, { keepTurns: 5, coveredAt: 29 });
  const out = r.messages[0].content;
  assert.ok(!out.includes("단어0_5") && !out.includes("단어1_5") && !out.includes("단어3_11999"));
  assert.match(out, /번호 29 /);
  assert.match(out, /<\/Immediate>$/);
});
test("신고 #107: 처리 단계 정규식이 쉼표를 빼고 따옴표를 바꿔도 옛 대화를 찾아 뺀다", () => {
  const c = []; for (let i = 0; i < 30; i++) c.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"} ${i}번, 그녀는 웃었다, 조용히, 천천히 "안녕" 하고 말했다.\n둘째 줄 ${i}, 바람이 불고, 해가 지고, 밤이 왔다.` });
  // 소악마 모듈 '쉼표' 정규식: (?<=,.*),(?=\s*[가-힣]) — 줄마다 첫 쉼표 뒤의 쉼표를 지운다 + 둥근따옴표
  const proc = (t) => t.replace(/(?<=,.*),(?=\s*[가-힣])/g, "").replace(/"([^"]*)"/g, "“$1”");
  const q = c.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: proc(m.data) }));
  assert.notEqual(q[0].content, c[0].data);
  assert.equal(trimCovered(q, c, { keepTurns: 5, coveredAt: 29 }).dropped, 20);
  // 대화를 본문 글로 넣는 프리셋(system 한 덩어리)에서도
  const body = [{ role: "system", content: c.map((m) => `${m.role}: ${proc(m.data)}`).join("\n") }, ...q.slice(-4)];
  const r = trimCovered(body, c, { keepTurns: 5, coveredAt: 29 });
  assert.ok(r.dropped >= 20); assert.doesNotMatch(r.messages[0].content, /나 0번/); assert.match(r.messages[0].content, /봇 29번/);
});
// 12-10: 경계가 끝쪽 지킴(최근 4칸) 안에 들면, 본문 글 빼기가 걸러 낸 번호로 끝쪽을 봐서 지켜야 할 응답을 빈 글로 보냈다
test("끝쪽 지킴 칸은 본문 글 빼기에서도 비우지 않는다", () => {
  const long = "충분히 긴 본문이에요 ".repeat(150), msgs = [];
  for (let i = 0; i < 21; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"}의 말 ${i}번째 — ${long}` });
  const req = [{ role: "system", content: "sys" }, ...msgs.map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data }))];
  const t = trimCovered(req, msgs, { keepTurns: 2, coveredAt: 22, until: 17 });
  assert.ok(t.messages.every((m) => m.content.length > 0), "빈 칸 없음");
  assert.equal(t.messages[1].content, msgs[17].data, "지킨 응답은 그대로");
});
