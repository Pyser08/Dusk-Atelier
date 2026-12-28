import test from "node:test";
import assert from "node:assert/strict";
import { appendLedger, createLedger, isGen4, LEDGER_HEAD, ledgerToJSON, ledgerFromJSON } from "../src/engine/appendledger.js";
import { LABEL, TAIL_MARK } from "../src/engine/gemtail.js";
import { renderWikiReference } from "../src/engine/pot/wiki-retrieval.js";
const S = (c) => ({ role: "system", content: c }), T = (c) => ({ role: "user", content: TAIL_MARK + c });
const U = (id, c) => ({ role: "user", content: c, memo: id }), A = (id, c) => ({ role: "assistant", content: c, memo: id });
// 프리셋 모양: system · <Past> · 대화 · </Past> · 프리셋 조각 · Dusk 글 · 마지막 내 말
const req = (turns, dusk) => {
  const hist = []; for (let i = 1; i < turns; i++) hist.push(U(`u${i}`, `말${i}`), A(`a${i}`, `응답${i}`));
  return [S("메인"), S("<Past conversations>"), ...hist, S("</Past conversations>"), { role: "user", content: "프리셋 조각" }, ...dusk.map(T), U(`u${turns}`, `말${turns}`)];
};
const flat = (l) => l.map((m) => `${m.role}:${m.content}`);
const prefixOf = (a, b) => { let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++; return k; };

test("Gemini 4 모델 판정", () => {
  for (const m of ["google/gemini-4-hydrogen", "gemini-4-argon", "gemini-4-neon-preview"]) assert.ok(isGen4(m), m);
  for (const m of ["google/gemini-3.8-flash", "gemini-2.5-pro", "gpt-5", ""]) assert.ok(!isGen4(m), m);
});

test("이번 턴 Dusk 글은 대화 끝(</Past> 앞)으로, 마지막 내 말은 프리셋 자리 그대로", () => {
  const out = appendLedger(req(3, ["[Dusk Memory]\n- 기억A"]), createLedger()).messages, f = flat(out);
  const at = f.findIndex((x) => x.includes(LEDGER_HEAD.trim().slice(0, 12))), past = f.indexOf("system:</Past conversations>");
  assert.equal(at, past - 1); assert.equal(f.at(-1), "user:말3"); assert.ok(f[at].includes("기억A"));
  assert.ok(!f.some((x, i) => i > past && x.includes("기억A")), "원래 자리엔 없음");
});

test("다음 턴: 직전 요청에서 갈라진 뒤에는 </Past>·프리셋 조각·내 말만 남는다(이어붙기)", () => {
  const L = createLedger();
  const o1 = flat(appendLedger(req(3, ["[Dusk Memory]\n- 기억A\n- 기억B"]), L).messages);
  const o2 = flat(appendLedger(req(4, ["[Dusk Memory]\n- 기억A\n- 기억C"]), L).messages);
  const k = prefixOf(o1, o2); assert.deepEqual(o1.slice(k), ["system:</Past conversations>", "user:프리셋 조각", "user:말3"]);
});

test("이미 앞 블럭에 있는 줄은 빼고 새 줄만, 모든 줄이 같으면 블럭 없음", () => {
  const L = createLedger(); appendLedger(req(3, ["[Dusk Memory]\n- 기억A\n- 기억B"]), L);
  const f2 = flat(appendLedger(req(4, ["[Dusk Memory]\n- 기억A\n- 기억C"]), L).messages), last = f2[f2.indexOf("system:</Past conversations>") - 1];
  assert.ok(last.includes("기억C") && !last.includes("기억A")); assert.ok(last.includes("[Dusk Memory]"));
  const f3 = flat(appendLedger(req(5, ["[Dusk Memory]\n- 기억A\n- 기억C"]), L).messages);
  assert.equal(f3[f3.indexOf("system:</Past conversations>") - 1], "assistant:응답4");
});

test("리롤(같은 마지막 말)은 이번 블럭만 바꾸고 기록이 꼬이지 않는다", () => {
  const L = createLedger(); appendLedger(req(3, ["[M]\n- 가"]), L); appendLedger(req(4, ["[M]\n- 나"]), L);
  const f = flat(appendLedger(req(4, ["[M]\n- 다"]), L).messages), last = f[f.indexOf("system:</Past conversations>") - 1];
  assert.ok(last.includes("다") && !last.includes("- 나"));
  assert.ok(f.some((x) => x.includes("- 가")), "지난 턴 블럭은 남음");
});

test("앞쪽 대화가 빠지거나 바뀌면 기록을 새로 시작한다", () => {
  const L = createLedger(); appendLedger(req(3, ["[M]\n- 가"]), L); appendLedger(req(4, ["[M]\n- 나"]), L);
  const cut = req(5, ["[M]\n- 가"]).filter((m) => m.memo !== "u1" && m.memo !== "a1");
  const r = appendLedger(cut, L); assert.equal(r.reset, true);
  const f = flat(r.messages); assert.ok(f[f.indexOf("system:</Past conversations>") - 1].includes("- 가"), "새로 시작하면 전부 다시");
});

test("Dusk 글이 없으면 그대로, 원본은 바꾸지 않는다", () => {
  const m = req(3, []); assert.equal(appendLedger(m, createLedger()).messages, m);
  const m2 = req(3, ["[M]\n- 가"]), before = JSON.stringify(m2); appendLedger(m2, createLedger()); assert.equal(JSON.stringify(m2), before);
});

test("쌓인 블럭이 한도를 넘으면 새로 시작", () => {
  // 12-12 #164: 첫 블럭은 한도에서 빼고 그 뒤로 늘어난 글만 센다
  const L = createLedger({ maxChars: 60 }); appendLedger(req(3, ["[M]\n- " + "가".repeat(200)]), L);
  assert.equal(appendLedger(req(4, ["[M]\n- " + "나".repeat(40)]), L).reset, false);
  assert.equal(appendLedger(req(5, ["[M]\n- " + "다".repeat(40)]), L).reset, true);
});

// 실기기 프리셋 모양: 대화 뒤에 감싸개·내 말·큰 고정 지침(Feedback 등)이 붙는다
const FEED = "--- # Feedback - Proactive " + "지침 문장. ".repeat(80), TAGS = "--- # Tags Guide " + "태그 규칙. ".repeat(60);
const req2 = (turns, dusk) => {
  const hist = []; for (let i = 1; i < turns; i++) hist.push(U(`u${i}`, `말${i}`), A(`a${i}`, `응답${i}`));
  return [S("메인"), { role: "user", content: "<Past conversations>" }, ...hist, { role: "user", content: "</Past conversations>" }, { role: "user", content: "<Current Input>" }, ...dusk.map(T), U(`u${turns}`, `말${turns}`), { role: "user", content: "</Current Input> Warning 짧은 경고" }, { role: "user", content: FEED }, { role: "user", content: TAGS }];
};
test("매 턴 똑같은 큰 고정 지침은 두 번째로 볼 때부터 대화 앞으로 한 번만 — 갈라진 뒤엔 작은 감싸개·내 말만", () => {
  const L = createLedger();
  appendLedger(req2(2, ["[M]\n- 0"]), L); appendLedger(req2(3, ["[M]\n- 가"]), L);   // 12-10: 세 번째로 볼 때부터(STATIC_RUN)
  const o2 = flat(appendLedger(req2(4, ["[M]\n- 나"]), L).messages);
  const past = o2.indexOf("user:<Past conversations>"); assert.ok(o2.indexOf(`user:${FEED}`) < past && o2.indexOf(`user:${TAGS}`) < past, "앞으로");
  assert.equal(o2.filter((x) => x === `user:${FEED}`).length, 1, "글은 한 번만, 빠지지 않음");
  const o3 = flat(appendLedger(req2(5, ["[M]\n- 다"]), L).messages), k = prefixOf(o2, o3), rest = o2.slice(k).join("");
  assert.ok(!rest.includes("Feedback") && !rest.includes("Tags Guide"), `남은 글에 고정 지침 없음: ${o2.slice(k)}`);
  assert.equal(o3.at(-1), "user:</Current Input> Warning 짧은 경고", "작은 칸은 제자리");
});
test("고정 지침이 바뀐 턴은 옮기지 않는다(다음 턴부터 다시)", () => {
  const L = createLedger(); appendLedger(req2(3, []), L); appendLedger(req2(3, ["[M]\n- 가"]), L);
  const changed = req2(4, ["[M]\n- 나"]).map((m) => m.content === FEED ? { ...m, content: FEED + " 고침" } : m);
  const o = flat(appendLedger(changed, L).messages); assert.ok(o.indexOf(`user:${FEED} 고침`) > o.indexOf("user:</Past conversations>"));
});
test("감싸개 태그가 붙은 칸(</Others Info> Note…)은 태그를 제자리에 두고 지침 글만 옮긴다", () => {
  const NOTE = "</Others Info> **Note:** " + "정보는 천천히. ".repeat(60), L = createLedger();
  const mk = (n, d) => req2(n, d).flatMap((m) => m.content === "</Past conversations>" ? [m, { role: "user", content: "<Others Info>" }, { role: "user", content: NOTE }] : [m]);
  appendLedger(mk(2, ["[M]\n- 0"]), L); appendLedger(mk(3, ["[M]\n- 가"]), L); const o = flat(appendLedger(mk(4, ["[M]\n- 나"]), L).messages);
  assert.ok(o.indexOf("user:</Others Info>") > o.indexOf("user:<Others Info>"), "닫는 태그는 제자리(구조 유지)"); assert.ok(o.findIndex((x) => x.includes("**Note:**")) < o.indexOf("user:<Past conversations>"), "지침 글은 앞으로"); assert.ok(o.indexOf(`user:${FEED}`) < o.indexOf("user:<Past conversations>"), "순수 지침은 옮김");
});
test("감싸개 태그로 시작하는 큰 칸은 태그만 제자리에 두고 지침 글만 앞으로(매 턴 같을 때)", () => {
  const WARN = "</Current Input> Warning: " + "규칙을 지킬 것. ".repeat(40), L = createLedger();
  const mk = (n, d) => req2(n, d).map((m) => m.content === "</Current Input> Warning 짧은 경고" ? { ...m, content: WARN } : m);
  appendLedger(mk(2, ["[M]\n- 0"]), L); appendLedger(mk(3, ["[M]\n- 가"]), L); const o = flat(appendLedger(mk(4, ["[M]\n- 나"]), L).messages);
  assert.ok(o.includes("user:</Current Input>"), "태그는 제자리"); const body = o.find((x) => x.includes("Warning: 규칙"));
  assert.ok(o.indexOf(body) < o.indexOf("user:<Past conversations>"), "지침 글은 앞으로"); assert.equal(o.join("").split("Warning:").length - 1, 1, "한 번만");
});

test("반복 안내는 처음 한 번: 앞 블럭에 있던 머리줄·블럭 머리말은 짧은 이름만", () => {
  const H = "[Dusk Memory — story so far. Newer facts win; recent messages take priority.]";
  const L = createLedger(); appendLedger(req(3, [`${H}\n- 기억A`]), L);
  const f = flat(appendLedger(req(4, [`${H}\n- 기억A\n- 기억C`]), L).messages), b = f[f.indexOf("system:</Past conversations>") - 1];
  assert.ok(b.includes("기억C") && !b.includes("Newer facts win") && b.includes("[Dusk Memory]"), b);
  assert.ok(!b.includes("earlier Dusk notes above"), "블럭 머리말도 짧게");
  const first = f.find((x) => x.includes("기억A")); assert.ok(first.includes("Newer facts win") && first.includes("earlier Dusk notes above"), "첫 블럭은 그대로");
});

test("새로고침 대비: 기록을 글로 저장했다 되살리면 다음 턴도 이어붙는다", async () => {
  const { ledgerToJSON, ledgerFromJSON } = await import("../src/engine/appendledger.js");
  const L = createLedger(); const o1 = flat(appendLedger(req(3, ["[Dusk Memory]\n- 기억A"]), L).messages);
  const R = ledgerFromJSON(JSON.parse(JSON.stringify(ledgerToJSON(L))));
  const o2 = flat(appendLedger(req(4, ["[Dusk Memory]\n- 기억A\n- 기억C"]), R).messages), k = prefixOf(o1, o2);
  assert.deepEqual(o1.slice(k), ["system:</Past conversations>", "user:프리셋 조각", "user:말3"]);
  assert.equal(ledgerFromJSON(null), null); assert.equal(ledgerFromJSON({ order: 3 }), null);
});

test("§표시는 첫 블럭에만, 머리줄 짧게 하기도 그대로", async () => {
  const { tagged } = await import("../src/engine/gemtail.js");
  const H = "[Dusk Memory — story so far. Newer facts win.]", Tn = (c) => ({ role: "user", content: tagged("note", c) });
  const mk = (n, c) => { const r = req(n, []); r.splice(-1, 0, Tn(c)); return r; };
  const L = createLedger(); const f1 = flat(appendLedger(mk(3, `${H}\n- 기억A`), L).messages);
  const f2 = flat(appendLedger(mk(4, `${H}\n- 기억A\n- 기억C`), L).messages), b = f2[f2.indexOf("system:</Past conversations>") - 1];
  assert.ok(f1.some((x) => x.includes("§3")), "첫 블럭엔 §"); assert.ok(!b.includes("§3") && b.includes("[Dusk Memory]") && b.includes("기억C") && b.includes("not the user's words"), b);
});

// 신고 #64: 지침을 앞으로 옮긴 뒤 마지막 칸이 assistant가 되면 Gemini가 400을 낸다 → 옮기지 않는다
test("신고 #64: 옮긴 뒤 끝이 assistant면 옮기지 않는다", async () => {
  const { appendLedger, createLedger } = await import("../src/engine/appendledger.js");
  const { TAIL_MARK } = await import("../src/engine/gemtail.js");
  const big = "고정 지침 ".repeat(120);
  const mk = (myMsg) => [
    { role: "system", content: "sys" },
    { role: "user", content: "안녕", memo: "u1" },
    { role: "assistant", content: "반가워", memo: "a1" },
    { role: "user", content: myMsg, memo: "u2" },
    { role: "user", content: TAIL_MARK.trim() + "\n[Dusk Memory]\n- 기억" },
    { role: "assistant", content: "알겠어요. 이어서 쓸게요." },   // 프리셋의 assistant 칸
    { role: "user", content: big },                              // 대화 뒤 큰 고정 지침
  ];
  const L = createLedger();
  appendLedger(mk("첫 말"), L);                // 첫 턴: 고정 지침을 기억
  const r = appendLedger(mk("둘째 말"), L);    // 둘째 턴: 옮길 후보
  const last = r.messages.filter((m) => m.role !== "system").at(-1);
  assert.equal(last.role, "user");
  assert.equal(last.content, big);
});

// 신고 #73: 마지막 내 말의 memo가 보낼 때(임시 id)와 다음 턴(진짜 id)에 달라지는 환경 — 글 내용으로 찾아 매 턴 새로 시작하지 않는다
test("신고 #73: memo가 바뀌어도 글이 같으면 이어붙기를 유지한다", () => {
  const reqM = (turns, dusk) => req(turns, dusk).map((m) => (m.memo === `u${turns}` ? { ...m, memo: "pending" } : m));   // 지금 보내는 말만 임시 memo
  const L = createLedger();
  const r1 = appendLedger(reqM(3, ["[Dusk Memory]\n- 기억A"]), L);
  const r2 = appendLedger(reqM(4, ["[Dusk Memory]\n- 기억A\n- 기억B"]), L);
  const r3 = appendLedger(reqM(5, ["[Dusk Memory]\n- 기억A\n- 기억B\n- 기억C"]), L);
  assert.equal(r2.reset, false); assert.equal(r3.reset, false);
  assert.equal(L.order.length, 3, "블럭이 턴마다 쌓인다");
  const o2 = flat(r2.messages), o3 = flat(r3.messages);
  assert.ok(prefixOf(o2, o3) >= o2.length - 3, "앞 요청이 거의 그대로 이어진다");
});
test("새로 시작하면 이유를 알려 준다", () => {
  const L = createLedger();
  appendLedger(req(3, ["[Dusk Memory]\n- A"]), L); appendLedger(req(4, ["[Dusk Memory]\n- B"]), L);
  const changed = req(5, ["[Dusk Memory]\n- C"]).map((m) => (m.memo === "u1" ? { ...m, memo: "x1", content: "다른 첫 말" } : m));
  const r = appendLedger(changed, L);
  assert.equal(r.reset, true); assert.match(r.why, /첫 대화/);
});

test("신고 #104-3: 지난 턴 내 말 앞에 있던 로어북 묶음을 그 자리에 그대로 다시 넣어 직전 요청이 새 요청 앞부분이 된다", async () => {
  const { appendLedger, createLedger } = await import("../src/engine/appendledger.js");
  const { TAIL_MARK } = await import("../src/engine/gemtail.js");
  const sys = { role: "system", content: "preset" }, tail = (t) => ({ role: "user", content: `${TAIL_MARK.trim()}\n[Dusk Memory]\n${t}` });
  const c = (role, t) => ({ role, content: t, memo: t });
  const lore = (n) => ({ role: "user", content: `# Additional Information/Rule\n${"로어 ".repeat(150)}${n}` });
  const L = createLedger();
  const t1 = [sys, c("user", "U1"), c("assistant", "A1"), lore(1), tail("기억 1"), c("user", "U2")];
  const r1 = appendLedger(t1, L).messages;
  const t2 = [sys, c("user", "U1"), c("assistant", "A1"), c("user", "U2"), c("assistant", "A2"), lore(2), tail("기억 2"), c("user", "U3")];
  const r2 = appendLedger(t2, L).messages;
  const flat = (m) => m.map((x) => `${x.role}:${x.content}`);
  const a = flat(r1), b = flat(r2), k = a.length - 1;   // 마지막 칸(내 말 U2)까지 같은 앞부분
  assert.deepEqual(b.slice(0, k + 1), a.slice(0, k + 1));
  assert.ok(b.some((x) => x.includes("로어 2")), "이번 로어는 그대로");
});

// 12-09 Gemini 4 캐시(#118·#120): 대화 뒤에 스스로 닫힌 큰 블록(<Rules>…</Rules>)과 매 턴 바뀌는 칸이 있으면, 예전엔 이어붙이기 기억이
// </Past conversations>에서 멈추고 큰 블록도 못 옮겨 직전 요청의 갈라진 뒤 부분이 수천 자 — Gemini 4가 봐주는 끝(약 2천 토큰)을 넘었다
test("감싸개 뒤의 큰 고정 블록·매 턴 바뀌는 칸이 있어도 직전 요청이 새 요청 앞부분에 거의 통째로 들어간다", () => {
  const C = (c) => ({ role: "user", content: c });
  const req2 = (turns) => {
    const hist = []; for (let i = 1; i < turns; i++) hist.push(U(`u${i}`, `말${i}`), A(`a${i}`, `응답${i} ` + "가".repeat(200)));
    return [S("메인"), C("<Past conversations>"), ...hist, C("</Past conversations>"), C("<Rules>\n" + "규칙을 지켜요. ".repeat(150) + "\n</Rules>"), C(`상황: ${turns}일째 아침 ` + "나".repeat(60)),
      T(`[Dusk Memory]\n- 기억${turns}`), C("<Current Input>"), U(`u${turns}`, `말${turns}`), C("</Current Input>")];
  };
  const L = createLedger(), outs = [];
  for (let n = 2; n <= 7; n++) outs.push(flat(appendLedger(req2(n), L).messages));
  for (let i = 3; i < outs.length; i++) {   // 12-10: 고정 블록은 세 번째로 볼 때 앞으로 옮긴다(그 턴까지는 갈라진 뒤에 남음)
    const a = outs[i - 1], b = outs[i], k = prefixOf(a, b), rest = a.slice(k).join("");
    assert.ok(rest.length < 200, `턴 ${i + 2}: 갈라진 뒤 ${rest.length}자 — ${a.slice(k).map((x) => x.slice(0, 30)).join(" | ")}`);
  }
  const last = outs.at(-1);
  assert.equal(last.filter((x) => x.includes("규칙을 지켜요")).length, 1, "큰 블록은 한 번만");
  assert.ok(last.some((x) => x.includes("상황: 7일째")), "이번 상황 칸은 들어 있다");
  assert.equal(last.at(-1), "user:</Current Input>"); assert.equal(last.at(-2), "user:말7");
});

// 12-09: 같은 말을 두 번 보내도("계속") 옛 말의 기록이 새 말로 옮겨 가지 않는다 — 옮겨 가면 매 턴 앞부분부터 깨졌다
test("같은 말 두 번(계속·계속): 장부가 안 헷갈리고 직전 요청이 그대로 이어진다", () => {
  const L = createLedger(), say = (i) => (i === 2 || i === 5 ? "계속" : `말${i}`);
  const rq = (turns, dusk) => { const hist = []; for (let i = 1; i < turns; i++) hist.push(U(`u${i}`, say(i)), A(`a${i}`, `응답${i}`)); return [S("메인"), S("<Past conversations>"), ...hist, S("</Past conversations>"), ...dusk.map(T), U(`u${turns}`, say(turns))]; };
  let prev = null; const bad = [];
  for (let n = 2; n <= 8; n++) { const o = flat(appendLedger(rq(n, [`[Dusk Memory]\n- 기억${n}`]), L).messages);
    if (prev) { const k = prefixOf(prev, o); if (k < prev.length - 3) bad.push(`${n}턴: ${k}/${prev.length}칸에서 갈라짐 “${prev[k]}” → “${o[k]}”`); } prev = o; }
  assert.deepEqual(bad, []);
});

// 12-09: 리롤(같은 턴 다시 보내기) — 매 턴 바뀌는 로어북 칸이 방금 보낸 요청과 같다고 '고정 지침'으로 옮겨져 캐시가 깨졌다
test("리롤: 같은 턴을 다시 보내면 직전 요청과 똑같고, 다음 턴도 이어진다", () => {
  const L = createLedger(), lore = (n) => ({ role: "user", content: `# Additional Information/Rule\n켜진 로어 ${n % 3} ` + "설정 문장. ".repeat(80) });
  const rq = (turns) => { const hist = []; for (let i = 1; i < turns; i++) hist.push(U(`u${i}`, `말${i}`), A(`a${i}`, `응답${i}`)); return [S("메인"), S("<Past conversations>"), ...hist, S("</Past conversations>"), lore(turns), T(`[Dusk Memory]\n- 기억${turns}`), U(`u${turns}`, `말${turns}`)]; };
  const send = (n) => flat(appendLedger(rq(n), L).messages);
  send(2); send(3); const a = send(4), b = send(4); assert.deepEqual(b, a, "리롤은 직전 요청과 같아야");
  const c = send(5), k = prefixOf(b, c); assert.ok(k >= b.length - 3, `다음 턴: ${k}/${b.length}칸에서 갈라짐 “${b[k]}”`);
});

// 12-09: 지난 대화 하나를 지워도(끝·중간) 통째로 새로 시작하지 않고 지운 말 기록만 버린다 — 예전엔 맨 앞 블럭부터 다시 깔려 그 턴 40%
test("지난 대화를 지우면 그 자리부터만 달라지고 앞쪽 블럭은 그대로", () => {
  const L = createLedger(), skip = new Set();
  const rq = (turns) => { const hist = []; for (let i = 1; i < turns; i++) if (!skip.has(i)) hist.push(U(`u${i}`, `말${i}`), A(`a${i}`, `응답${i}`)); return [S("메인"), S("<Past conversations>"), ...hist, S("</Past conversations>"), T(`[Dusk Memory]\n- 기억${turns}`), U(`u${turns}`, `말${turns}`)]; };
  for (let n = 2; n <= 7; n++) appendLedger(rq(n), L);
  const before = flat(appendLedger(rq(8), L).messages); skip.add(5);
  const r = appendLedger(rq(9), L), after = flat(r.messages), k = prefixOf(before, after);
  assert.equal(r.reset, false); assert.ok(after[k - 1] === "assistant:응답4" || after[k] === "user:말6" || before[k] === "user:말5", `갈라진 곳 ${k}: ${before[k]} / ${after[k]}`);
  assert.ok(after.some((x) => x.includes("기억4")), "앞쪽 블럭 유지");
});
// 12-09: Gemini 3(cells=false)은 지난 턴 로어북 칸을 다시 넣지 않는다
test("cells=false: 지난 턴 로어북 칸은 다시 안 넣음", () => {
  const L = createLedger(), lore = (n) => ({ role: "user", content: `# Additional Information/Rule\n로어 ${n} ` + "설정 문장. ".repeat(80) });
  const rq = (turns) => { const hist = []; for (let i = 1; i < turns; i++) hist.push(U(`u${i}`, `말${i}`), A(`a${i}`, `응답${i}`)); return [S("메인"), S("<Past conversations>"), ...hist, S("</Past conversations>"), lore(turns), T(`[Dusk Memory]\n- 기억${turns}`), U(`u${turns}`, `말${turns}`)]; };
  for (let n = 2; n <= 5; n++) appendLedger(rq(n), L, { cells: false });
  const o = flat(appendLedger(rq(6), L, { cells: false }).messages);
  assert.equal(o.filter((x) => x.includes("# Additional Information")).length, 1, "이번 턴 것 하나만");
  const L2 = createLedger(); for (let n = 2; n <= 5; n++) appendLedger(rq(n), L2);
  assert.ok(flat(appendLedger(rq(6), L2).messages).filter((x) => x.includes("# Additional Information")).length > 1, "Gemini 4(cells)는 다시 넣음");
});

// 12-10 시뮬 postVar: 옮긴 지침이 가끔 바뀌면 빠질 때·다시 옮길 때 두 번씩 대화 전체가 깨졌다 → 세 턴 연속 같을 때만 옮기고, 옮긴 지침이 두 번 바뀌면 더 옮기지 않는다
test("가끔 바뀌는 고정 지침: 옮김·되돌림이 몇 번에서 멈춘다(깨짐 상한)", () => {
  const L = createLedger(); let moves = 0, prevFront = null;
  for (let n = 2; n <= 30; n++) {
    const r = req2(n, [`[M]\n- ${n}`]).map((m) => m.content === FEED && n % 5 === 0 ? { ...m, content: FEED + " 특별" } : m);
    const o = flat(appendLedger(r, L).messages), past = o.indexOf("user:<Past conversations>"), front = o.slice(0, past).join("|");
    if (prevFront != null && front !== prevFront) moves++; prevFront = front;
  }
  assert.ok(moves <= 4, `대화 앞이 바뀐 횟수 ${moves}`);
});
test("예전 장부(옮긴 기록 없음)를 이어받는 첫 턴엔 옮겨 둔 지침을 그대로 둔다", () => {
  const L = createLedger(); appendLedger(req2(2, ["[M]\n- 0"]), L); appendLedger(req2(3, ["[M]\n- 가"]), L); const o4 = flat(appendLedger(req2(4, ["[M]\n- 나"]), L).messages);
  const j = ledgerToJSON(L); delete j.runs; delete j.moved; delete j.demote; j.turn = null;
  const L2 = ledgerFromJSON(JSON.parse(JSON.stringify(j))); const o5 = flat(appendLedger(req2(5, ["[M]\n- 다"]), L2).messages);
  const past4 = o4.indexOf("user:<Past conversations>"), past5 = o5.indexOf("user:<Past conversations>");
  assert.deepEqual(o5.slice(0, past5), o4.slice(0, past4), "대화 앞 그대로");
});
// 12-10: 실패 뒤 다시 불린 요청(이미 바꾼 글)이 들어와도 첫 블럭(LEDGER_HEAD)이 두 번 들어가지 않는다
test("다시 불린 요청에서도 블럭이 겹치지 않는다(첫 블럭 포함)", () => {
  const L = createLedger(); appendLedger(req2(2, ["[M]\n- 0"]), L); const o = appendLedger(req2(3, ["[M]\n- 가"]), L).messages;
  const again = appendLedger([...o.filter((m) => !m.content.startsWith(TAIL_MARK.trim())), T("[M]\n- 가")], L).messages;
  const heads = (l) => l.filter((m) => m.content.startsWith("[Dusk · notes for this turn")).length;
  assert.equal(heads(again), heads(o));
});
// 12-10 5차: 내 말 뒤에 매 턴 바뀌는 큰 user 칸 — 다음 턴 그 말 뒤에 보낸 그대로 다시 넣어 직전 요청이 앞부분으로(Gemini 4). 작거나 매 턴 같으면 넣지 않는다
test("내 말 뒤 큰 바뀌는 칸: 감싸개 없으면 그 자리에 다시, 감싸개면 설정을 켰을 때 내 말 앞으로(기본 꺼짐: 그대로 + 알림), 작은 칸은 안 쌓임", () => {
  const big = (n) => ({ role: "user", content: `상태 ${n} ` + Array.from({ length: 400 }, (_, k) => `가나다라값${k}번${n}`).join(" ") });
  const plain = (n) => { const h = []; for (let i = 1; i < n; i++) h.push(U(`u${i}`, `말${i}`), A(`a${i}`, `응답${i}`)); return [S("메인"), ...h, T(`[M]\n- ${n}`), U(`u${n}`, `말${n}`), big(n)]; };
  const L = createLedger(); let prev = null;
  for (let n = 2; n <= 6; n++) { const o = flat(appendLedger(plain(n), L).messages); if (prev) { const k = prefixOf(prev, o); assert.ok(prev.slice(k).join("").length < 300, `턴 ${n}: 갈라진 뒤 ${prev.slice(k).join("").length}자`); } prev = o; }
  // (4턴은 고정 지침 FEED·TAGS를 처음 대화 앞으로 옮기는 턴이라 5턴부터 본다) 감싸개 프리셋: 올리기(기본 켬)면 그 칸을 내 말 앞(대화 기록 끝)으로 올려 직전 요청이 앞부분이 되고, 끄면 제자리·복사본 없음
  const W = createLedger(); let pw = null;
  for (let n = 2; n <= 8; n++) { const o = flat(appendLedger([...req2(n, [`[M]\n- ${n}`]), big(n)], W, { liftPost: true }).messages); if (pw && n >= 5) { const k = prefixOf(pw, o); assert.ok(pw.slice(k).join("").length < 300, `감싸개 턴 ${n}: 갈라진 뒤 ${pw.slice(k).join("").length}자`); } pw = o; }
  const W2 = createLedger(); let lw = null; for (let n = 2; n <= 6; n++) { const r = appendLedger([...req2(n, [`[M]\n- ${n}`]), big(n)], W2); lw = flat(r.messages); if (n >= 3) assert.ok(r.postStuck > 1500, `끄면(기본) 알림: ${r.postStuck}`); }
  assert.equal(lw.filter((x) => x.startsWith("user:상태 ")).length, 1, "끄면 복사본이 안 쌓임");
  const L2 = createLedger(); let last = null; for (let n = 2; n <= 6; n++) last = flat(appendLedger([...plain(n).slice(0, -1), { role: "user", content: "짧은 지침" }], L2).messages);
  assert.equal(last.filter((x) => x === "user:짧은 지침").length, 1, "작은 칸은 쌓이지 않음");
});

// 12-10 이어쓰기: 고정 지침을 앞으로 옮기면 끝이 assistant가 되는 턴 — 옮긴 건 그대로 두고 끝에도 한 번 더(앞부분 유지, user로 끝남)
test("이어쓰기 턴에도 대화 앞으로 옮긴 고정 지침은 그대로, 끝은 user", () => {
  const RULE = "<Rules>\n" + "규칙을 지켜요. ".repeat(80) + "\n</Rules>";
  const mk = (n, cont) => { const h = []; for (let i = 1; i < n; i++) h.push(U(`u${i}`, `말${i}`), A(`a${i}`, `응답${i}`)); h.push(U(`u${n}`, `말${n}`)); if (cont) h.push(A(`a${n}`, "이어서 쓰던")); return [S("메인"), ...h, T(`[M]\n- ${n}`), { role: "user", content: RULE }]; };
  const L = createLedger(); let o; for (let n = 2; n <= 5; n++) o = flat(appendLedger(mk(n), L).messages);
  const front = (l) => l.slice(0, l.indexOf("user:말1")).join("|");
  const c = appendLedger(mk(5, true), L).messages, cf = flat(c);
  assert.equal(front(cf), front(o), "대화 앞 그대로"); assert.equal(c.filter((m) => m.role !== "system").at(-1).role, "user", "user로 끝남");
});

test("12-14 기억을 끈 채팅: 이번 턴에 옮길 글이 없어도 지난 턴에 끼워 둔 글은 그대로 남아 직전 요청이 이어진다", () => {
  const L = createLedger(), turn = (n, d) => flat(appendLedger(req(n, d), L).messages);
  const a = turn(3, ["로어북: 항구 도시"]), b = turn(4, []), c = turn(5, ["로어북: 등대"]);
  assert.ok(b.join("\n").includes("항구 도시"), "끼워 둔 글이 빠지지 않는다"); assert.ok(prefixOf(a, b) >= a.length - 3, `${prefixOf(a, b)}/${a.length}`); assert.ok(prefixOf(b, c) >= b.length - 3, `${prefixOf(b, c)}/${b.length}`);
  const r = req(3, []), L2 = createLedger(); assert.equal(appendLedger(r, L2).messages, r, "끼운 글이 없으면 원래 요청 그대로");
});

// 12-15 되돌림: 요청 크기에 맞춰 한도를 넓혔더니(캐싱 0.1.10·0.1.12) 쌓인 글이 커져 서버 쪽 캐시가 못 쓴 턴(Gemini 4의 약 30%)에 제값을 냈다 → 한도는 고정
test("쌓인 기억 글 한도는 요청 크기와 관계없이 그대로(9만 자)", () => {
  const big = "옛 대화 ".repeat(30000), fresh = (t) => `[M]\n- 새로 옮긴 설정 ${t}: ` + `가${t}`.repeat(15000);
  const run = (pad) => { const L = createLedger(), resets = []; for (let t = 3; t < 3 + 12; t++) { const r = req(t, [fresh(t)]); r[0] = S("메인" + pad); if (appendLedger(r, L).reset) resets.push(t - 2); } return resets.join(","); };
  assert.equal(run(big), run(""), "큰 요청도 작은 요청과 같은 때 새로 시작");
});

// 12-15 허브 기록 #340: 같은 턴을 다시 보낼 때 숫자만 바뀐 이 턴 블럭은 보낸 그대로
// 12-25: 그대로만 두면 직접 고친 날짜·호감도가 안 갔다 → 앞부분은 보낸 그대로 두고 바뀐 줄만 같은 칸 끝에 덧붙인다(캐시는 보낸 블럭 끝까지 이어짐)
test("같은 턴을 다시 보낼 때 숫자만 다르면 이 턴 블럭 앞부분은 그대로, 글이 다르면 새로", () => {
  const L = createLedger(); appendLedger(req(3, ["[M]\n- 기억A"]), L);
  const a = flat(appendLedger(req(4, ["[M]\n- 기억A\n- 오늘 3번째 만남, 14시"]), L).messages);
  const b = flat(appendLedger(req(4, ["[M]\n- 기억A\n- 오늘 4번째 만남, 15시"]), L).messages);
  const at = a.findIndex((x, i) => x !== b[i]); assert.ok(at > 0 && b[at].startsWith(a[at]) && b[at].includes("4번째 만남, 15시"), "보낸 블럭은 그대로, 바뀐 줄만 덧붙임"); assert.deepEqual([...b.slice(0, at), ...b.slice(at + 1)], [...a.slice(0, at), ...a.slice(at + 1)], "나머지는 같은 요청");
  const c = flat(appendLedger(req(4, ["[M]\n- 기억A\n- 오늘 새 사람을 만남"]), L).messages);
  assert.ok(c.some((x) => x.includes("새 사람")), "글이 바뀌면 새 블럭");
});
// 12-15 되돌림: 로어북 칸 한도도 고정(20만 자)
test("로어북 칸 한도는 요청 크기와 관계없이 20만 자", () => {
  const run = (pad) => { const L = createLedger(); appendLedger(req(3, ["[M]\n- 기억"]), L); appendLedger(req(4, ["[M]\n- 기억"]), L);
    L.cells.set("u3", [{ role: "assistant", content: "프리필 " + "가".repeat(250000) }]);
    const r = req(5, ["[M]\n- 기억"]); r[0] = S("메인" + pad); return appendLedger(r, L).reset; };
  assert.equal(run(""), true); assert.equal(run("옛 대화 ".repeat(40000)), true);
});

test("신고 #369: 같은 양식의 로어북 하나가 꺼져도 계속 켜진 로어북은 다시 붙이지 않는다", () => {
  const ledger = createLedger();
  const lore = (name, trait) => `### ${name}\n이름: ${name}\n성격: ${trait}\n과거: ${name}의 과거 기록`;
  const a = lore("하나", "조용함"), b = lore("둘", "활발함"), c = lore("셋", "차분함");
  for (const [turn, entries] of [[2, [a]], [3, [a, b]], [4, [a, b]], [5, [a, c]], [5, [a, c]]]) {
    appendLedger(req(turn, entries), ledger);
    if (turn === 5) {
      assert.match(ledger.blocks.get("u:u5"), /### 셋/);
      assert.doesNotMatch(ledger.blocks.get("u:u5"), /성격: 조용함/);
    }
  }
});

test("신고 #369: 줄이 그대로인 인물 설명은 반복하지 않고 되돌아온 값은 다시 붙인다", () => {
  const ledger = createLedger();
  for (const [turn, value] of [[2, 10], [3, 8], [4, 10]]) {
    appendLedger(req(turn, [`[Dusk Memory]\n- 하나: 조용한 성격\n- 하나: 호감도 ${value}`]), ledger);
  }
  const block = ledger.blocks.get("u:u4");
  assert.match(block, /호감도 10/);
  assert.doesNotMatch(block, /조용한 성격/);
});

test("신고 #369: 위키의 수치가 바뀌거나 되돌아와도 위키 설명은 다시 붙이지 않는다", () => {
  const ledger = createLedger();
  const section = { id: "profile", heading: "성격", body: "변하지 않는 설명 ".repeat(100) };
  const docs = ["하나", "둘"].map((title) => ({
    id: title, title, type: "Character", aliases: [], tags: [], links: [], sections: [section],
    metrics: [{ slotId: "affinity.score", targetRefs: [], contextKey: "", value: 10 }],
  }));
  const feature = { affinity: { enabled: true, numbers: true } };
  for (const [turn, value] of [[2, 10], [3, 8], [4, 10]]) {
    docs[0].metrics[0].value = value;
    const ref = renderWikiReference(docs, feature);
    appendLedger(req(turn, [`${LABEL.ref}\n${ref}`]), ledger);
    if (turn === 2) continue;
    const block = ledger.blocks.get(`u:u${turn}`);
    assert.match(block, new RegExp(`"of":"하나".*"value":${value}`));
    assert.doesNotMatch(block, /변하지 않는 설명|"of":"둘"/);
  }
});

test("신고 #369: 공백 숫자가 같은 구간에서 바뀌어도 Dusk 기억 줄을 다시 붙이지 않는다", () => {
  const ledger = createLedger();
  const tail = (gap) => `[Dusk Memory]\n- 하나 (back after ~${gap} messages away): 변하지 않는 기억\n[Story threads — tracked by Dusk]\n- 둘 is back after ${gap} messages away. Let them carry on.\n[Body & mood state — computed]\n- 하나: 오래 못 함(${gap}턴) / 그리움(${gap}턴 못 봄)`;
  appendLedger(req(2, [tail(94)]), ledger);
  assert.match(ledger.blocks.get("u:u2"), /back after 60\+ messages away/);
  assert.match(ledger.blocks.get("u:u2"), /오래 못 함\(60\+턴\)/);
  assert.match(ledger.blocks.get("u:u2"), /그리움\(60\+턴 못 봄\)/);
  appendLedger(req(3, [tail(96)]), ledger);
  assert.equal(ledger.blocks.get("u:u3"), "");
  appendLedger(req(4, [tail(102)]), ledger);
  assert.match(ledger.blocks.get("u:u4"), /back after 100\+ messages away/);
});
