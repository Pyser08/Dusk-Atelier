// 신고 #329(내 말 뒤 큰 상자 · 'Dusk 새로 켜짐' 문구) · #331(리스 PC 설치판 통신 고장)
import test from "node:test";
import assert from "node:assert/strict";
import { appendLedger, createLedger, ledgerToJSON, ledgerFromJSON } from "../src/engine/appendledger.js";
import { TAIL_MARK } from "../src/engine/gemtail.js";
import { causeLine, causeKey, howText } from "../src/engine/breakcause.js";
import { explain, reportText } from "../src/data/memlog.js";
import { runAI } from "../src/engine/runai.js";
import { isolatedStorage } from "../src/data/interopbridge.js";

const est = (t) => { let n = 0; for (const c of t) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };
const words = (k, n) => Array.from({ length: Math.ceil(n / 3) }, (_, z) => "규칙" + ((z * 7 + k * 13 + z * k) % 97)).join(" ");
const S = (content) => ({ role: "system", content }), U = (content) => ({ role: "user", content }), A = (content) => ({ role: "assistant", content });
const box = (t, n) => `<State>\n${words(t, n)}\n</State>`;
// 제보 기록의 칸 모양: system 감싸개 · 큰 assistant 상자 · system 감싸개 · 짧은 user·프리필·user
function play({ turns = 10, size = () => 3800, seed = (t) => t, liftPost = true, reload = 0, role = "assistant", last = U("이어서 써 주세요") } = {}) {
  let L = createLedger(), prev = null; const tails = [], stuck = [], outs = [];
  for (let t = 1; t <= turns; t++) {
    if (t === reload) L = ledgerFromJSON(JSON.parse(JSON.stringify(ledgerToJSON(L))));
    const chat = []; for (let i = 1; i < t; i++) chat.push({ ...U(`${i}번째 말`), memo: "u" + i }, { ...A(`${i}번째 응답 ` + words(i + 50, 600)), memo: "a" + i });
    const post = [S("</Past>\n"), S("<Guide>\n지침"), { role, content: box(seed(t), size(t)) }, S("</Guide>\n끝"), U("위 상태를 반영"), A("알겠습니다"), last];
    const r = appendLedger([S("지침"), ...chat, U(`${TAIL_MARK}[출력량]\n${t % 2 ? 900 : 1200}자`), { ...U(`${t}번째 말`), memo: "u" + t }, ...post], L, { cells: true, fixedFront: true, staticRun: 1, liftPost });
    for (const c of post) assert.equal(r.messages.filter((m) => m.content === c.content && m.role === c.role).length >= 1, true, "글·역할이 그대로 있음");
    assert.equal(r.messages.at(-1).content, last.content);
    const v = r.messages.map((m) => `${m.role}:${m.content}`).join("\n§\n");
    if (prev) { let k = 0; while (k < prev.length && prev[k] === v[k]) k++; tails.push(Math.round(est(prev.slice(k)))); }
    prev = v; stuck.push(r.postStuck); outs.push(r.messages);
  }
  return { tails, stuck, outs };
}
test("#329 system 감싸개 사이의 큰 상자: 내 말 앞으로 올려 직전 요청이 이어진다(새로고침해도)", () => {
  for (const [o, from] of [[{}, 1], [{ reload: 6 }, 1], [{ role: "user" }, 3]]) { const r = play(o);   // user 상자는 처음 몇 턴 '고정 지침인지' 배운다(예전부터)
    assert.ok(r.tails.slice(from).every((x) => x < 2050), `${JSON.stringify(o)} ${r.tails}`); }
});
test("#329 상자는 이번 내 말 바로 앞에 한 번만, 지난 상자는 그 턴 자리에", () => {
  const m = play({ turns: 5 }).outs.at(-1), at = m.findIndex((x) => x.content === box(5, 3800)), u = m.findIndex((x) => x.memo === "u5");
  assert.equal(at, u - 1); assert.equal(m[at].role, "assistant"); assert.equal(m.filter((x) => x.content === box(5, 3800)).length, 1);
  assert.equal(m.findIndex((x) => x.content === box(4, 3800)), m.findIndex((x) => x.memo === "u4") - 1);
});
test("#329 한 턴 안 바뀌어도 이어진다 · 처음부터 늘 같은 상자는 쌓지 않는다 · 작은 상자는 그대로", () => {
  assert.ok(play({ seed: (t) => (t === 6 ? 5 : t) }).tails.slice(1).every((x) => x < 2050));
  assert.equal(play({ seed: () => 1 }).outs.at(-1).filter((x) => x.content === box(1, 3800)).length, 1);
  const small = play({ size: () => 400 }); assert.ok(small.tails.every((x) => x < 2050)); assert.ok(small.outs.at(-1).findIndex((x) => x.content === box(10, 400)) > small.outs.at(-1).findIndex((x) => x.memo === "u10"));
});
test("#329 ‘내 말 뒤 바뀌는 글 앞으로’를 끄면 옮기지 않고 까닭만 알린다", () => {
  const r = play({ liftPost: false }); assert.ok(r.stuck.at(-1) > 2050); const m = r.outs.at(-1);
  assert.ok(m.findIndex((x) => x.content === box(10, 3800)) > m.findIndex((x) => x.memo === "u10"));
});
test("#329 원인 문구: 플러그인이 새로 켜졌다는 말로 읽히지 않는다(허브로 가는 이름은 그대로)", () => {
  for (const o of ["dusk", "plug"]) for (const h of ["on", "off"]) assert.doesNotMatch(causeLine({ o, h }), /켜짐|꺼짐/);
  assert.match(causeLine({ o: "dusk", h: "on", r: "cont" }), /Dusk · 이번에 새 글을 넣음 · 앞 턴에 이어 또/);
  assert.match(causeLine({ o: "lorebot", h: "on" }), /새로 켜짐/); assert.equal(howText({ o: "server", h: "none" }), "");
  assert.equal(causeKey({ o: "dusk", h: "on", r: "once", p: "tail", a: "none", t: "off" }), "dusk.on.once.tail.none.off");
});
test("#331 PC 설치판 통신 고장: 이유와 할 일을 알리고 한 번만 보낸다", async () => {
  const err = '요청 에러:"missing client-config header"', x = explain(err); assert.match(x.why, /PC 설치판/); assert.match(x.todo, /내 API/); assert.match(x.todo, /직접 요청 보내기/);
  let n = 0; await assert.rejects(runAI({ runLLMModel: async () => { n++; return { type: "fail", result: err }; } }, [{ role: "user", content: "t" }], { mode: "submodel" }), /client-config/); assert.equal(n, 1);
});
test("#331 제보에 리스 종류를 적는다", async () => {
  try { await isolatedStorage({ getRuntimeInfo: async () => ({ platform: "tauri" }) }); assert.equal(globalThis.__duskHostPlatform, "tauri");
    const { envInfo } = await import("../src/ui/screens/memory/faillog.js"); assert.match(reportText({ at: 1, area: "a", title: "b", raw: "c" }, envInfo({ version: "1" })), /리스: PC 설치판/);
  } finally { delete globalThis.__duskHostPlatform; }
});
