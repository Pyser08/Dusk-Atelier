// 신고 #323-2·3·4, #321, #324-1: 캐시 상자의 숫자·짝·원인
import test from "node:test";
import assert from "node:assert/strict";
import { matchBox, picksOf } from "../src/engine/boxmatch.js";
import { headKey, matchRecord, midKey, tailKey } from "../src/engine/lorelog.js";
import { pickUsage, PM_NAME } from "../src/engine/providerusage.js";
import { cacheInner, diffLines, reportText, verdict } from "../src/engine/cacheview.js";
import { createCacheView } from "../src/data/cacheview.js";

const FRAME = "<div>[상태창] 이름 유리아 · 장소 학교 옥상 · 날씨 맑음 · 시간 오후 세 시 · 기분 보통 · 소지품 없음 · 동행 미나</div>\n", END = "\n[선택지] 계속하기 / 그만두기 / 다른 곳으로 가기 / 아무것도 하지 않기 / 상대에게 말 걸기 · 매번 똑같은 안내 문구입니다";
const body = (k) => Array.from({ length: 40 }, (_, i) => `${k}번 답의 ${i}번째 문장에서 ${"가나다라마바사"[(i + k) % 7]}씨가 ${i * k + 3}걸음을 걸었다.`).join(" ");
const rec = (id, text, prev = "") => ({ id, head: headKey(text), tail: tailKey(text), mid: midKey(text), picks: picksOf(text, prev) });
const A = FRAME + body(1) + END, B = FRAME + body(2) + END, C = FRAME + body(3) + END;

test("#323-3 답마다 같은 머리·꼬리가 붙어도 자기 기록만 찾는다", () => {
  const recs = [rec("a", A), rec("b", B, A)];
  assert.equal(matchBox(recs, A)?.id, "a"); assert.equal(matchBox(recs, B)?.id, "b");
  assert.equal(matchBox(recs, C), null, "새 답에 옛 상자가 붙지 않는다"); assert.equal(matchBox([recs[0]], C), null, "기록이 하나뿐이어도");
});
test("#323-3 짧은 답·조각 없는 옛 기록·정규식이 앞을 지운 글도 찾는다", () => {
  const short = "응, 알겠어. 내일 보자."; assert.equal(matchBox([rec("s", short), rec("a", A)], short)?.id, "s");
  const old = ({ picks, ...r }) => r; assert.equal(matchBox([old(rec("a", A)), old(rec("b", B))], C), null); assert.equal(matchBox([old(rec("x", body(7))), old(rec("b", B))], body(7))?.id, "x");
  assert.equal(matchBox([rec("a", A), rec("b", B, A)], body(2).slice(300))?.id, "b");
});
test("#323-2 답 도중 끝난 보조 요청은 크기·모델이 다르면 본 답변으로 보지 않는다", () => {
  const T = Date.now() - 60000, done = T + 30000, aux = (o) => ({ sender: PM_NAME, requestId: "x", step: 1, attempt: 0, startedAt: T + 200, endedAt: done - 1000, mode: "auxiliary:memory", model: "gemini-4-neon", ok: true, input: 40000, cached: 38000, out: 900, ...o });
  const pick = (u, o) => { globalThis.__duskProviderUsage = [u]; try { return pickUsage(T, Infinity, { near: 120e3, doneAt: done, ...o }); } finally { globalThis.__duskProviderUsage = []; } };
  assert.equal(pick(aux(), { size: 42000, model: "gemini-4-neon" })?.cached, 38000, "표식이 지워진 본 답변");
  assert.equal(pick(aux({ input: 6000, cached: 0 }), { size: 42000 }), null, "훨씬 작은 요청"); assert.equal(pick(aux({ model: "google/gemini-3.7-flash" }), { size: 42000, model: "gemini-4-neon" }), null, "다른 모델");
  assert.equal(pick(aux({ model: "google/gemini-4-neon" }), { size: 42000, model: "gemini-4-neon" })?.input, 40000); assert.equal(pick(aux(), {})?.input, 40000, "크기를 모르면 예전처럼");
});
test("#321·#323-4 프로바이더 경로도 어느 글부터 달라졌는지 말한다", () => {
  const r = { hook: true, input: 60000, cached: 0, own: { same: 12000, rest: 40000, at: 5, role: "user" } };
  assert.match(verdict(r, { ownHead: "현재 시각 12시" })[1], /6번째 칸\(‘현재 시각 12시’\)부터/); assert.match(verdict({ hook: true, input: 60000, cached: 0 }, {})[1], /비교할 첫 요청/);
});

// 신고 #323-3 상황 표: 답이 나오는 도중까지 실제 상자 코드로. 턴마다 캐시 값이 달라 어느 상자인지 가려진다
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function view({ quietMs = 25 } = {}) {
  const hooks = {}, h = { hooks, reads: [] }; let n = 0;
  const api = { pluginStorage: { getItem: async () => null, setItem: async () => {} }, addRisuScriptHandler: async (k, f) => { hooks[k] = f; }, removeRisuScriptHandler: async () => {} };
  const tail = { setOnSent: (f) => { h.sent = f; }, read: async (key, at) => { h.reads.push(at); return { input: 10000, cached: at * 1000, info: {} }; }, denied: () => false, viaPlugin: () => false };
  h.v = createCacheView(api, { tail, quietMs, retry: [0, 2], docWait: 2, wireRetry: [0], ensureDoc: async () => ({ querySelector: async () => null }) }); await h.v.start();
  h.send = () => h.sent({ key: "c", sentAt: ++n, n }); h.out = (t) => hooks.output(t); h.done = () => wait(quietMs + 45);
  h.box = async (t) => { const o = await hooks.display(t), m = /캐시 (\d+)%/.exec(o); return m ? Number(m[1]) / 10 : /x-dusk="cache"/.test(o) ? "새 자리" : "없음"; };
  return h;
}
test("#323-3 상태창이 앞뒤로 똑같이 붙는 채팅: 나오는 중에도 새 답은 새 자리, 옛 답은 제 상자", async () => {
  const h = await view(), T = [0, 1, 2, 3, 4].map((k) => FRAME + body(k) + END);
  h.send(); await h.out(T[1]); await h.done(); h.send(); await h.out(T[2]); await h.done(); assert.deepEqual([await h.box(T[1]), await h.box(T[2])], [1, 2]);
  h.send(); for (const cut of [400, 900, T[3].length]) { const now = T[3].slice(0, cut); await h.out(now); assert.equal(await h.box(now), "새 자리", `나오는 중 ${cut}자`); assert.deepEqual([await h.box(T[1]), await h.box(T[2])], [1, 2], `옛 답 ${cut}자`); }
  await h.done(); assert.deepEqual([await h.box(T[1]), await h.box(T[2]), await h.box(T[3])], [1, 2, 3]); assert.equal(await h.box(T[4]), "없음", "기록이 없는 답엔 붙지 않는다"); await h.v.stop();
});
test("#323-3 앞 답을 이어 쓰는 동안은 새 자리, 끝나면 이어 쓴 답의 상자", async () => {
  const h = await view(), a = FRAME + body(1), b = FRAME + body(2), more = b + "\n" + body(5);
  h.send(); await h.out(a); await h.done(); h.send(); await h.out(b); await h.done();
  h.send(); for (const cut of [b.length + 60, b.length + 500, more.length]) { const now = more.slice(0, cut); await h.out(now); assert.equal(await h.box(now), "새 자리", `${cut - b.length}자 이어 씀`); assert.equal(await h.box(a), 1); }
  await h.done(); assert.equal(await h.box(more), 3); assert.equal(await h.box(a), 1); await h.v.stop();
});
test("#323-3 답이 멈췄다 이어져도 옛 답은 제 상자, 긴 생각·꼬리가 지워진 글과 첫 줄만 남은 번역도 제 상자", async () => {
  const h = await view(), think = "<Thoughts>" + Array.from({ length: 60 }, (_, i) => `생각 ${i} 계획을 세운다`).join(" ") + "</Thoughts>\n", data = "\n" + Array.from({ length: 60 }, (_, i) => `자료${i * 17}값`).join(" ");
  const line = (k) => `${k}번째 밤, 폭풍이 지나간 등대 아래에서 두 사람이 나눈 약속 ${k * 31}`, T = (k) => think + line(k) + "\n" + body(k) + data;
  h.send(); await h.out(T(1)); await h.done(); h.send(); await h.out(T(2).slice(0, 1400)); await h.done(); await h.out(T(2)); await wait(10);
  assert.equal(await h.box(T(1)), 1); assert.equal(await h.box(line(1) + "\n" + body(1)), 1, "생각·꼬리가 지워진 글"); await h.v.stop();
  const g = await view(), U = (k) => line(k) + "\n" + body(k); g.send(); await g.out(U(1)); await g.done(); g.send(); await g.out(U(2)); await g.done();
  assert.equal(await g.box(line(1) + "\n" + "The lighthouse keeper walked down the stairs. ".repeat(12)), 1, "본문은 번역되고 첫 줄만 그대로"); await g.v.stop();
});
test("#323-12 답이 나오는 내내 요청 기록을 되풀이해 읽지 않는다", async () => {
  const h = await view({ quietMs: 400 }), t = body(3); h.send(); for (let i = 1; i <= 30; i++) { await h.out(t.slice(0, 40 + i * 30)); await wait(20); }
  assert.equal(h.reads.length, 0, "글이 계속 나오는 동안"); await wait(180); assert.equal(h.reads.length, 1, "멎었을 때 한 번"); await h.v.stop();
});
test("#323-3 로어북 단추·주사위 상자도 똑같이 붙는 머리·꼬리에 속지 않고 제 턴의 것을 찾는다", () => {
  const recs = [1, 2, 3].map((k) => rec(k, FRAME + body(k) + END)); for (const k of [1, 2, 3]) assert.equal(matchRecord(recs, FRAME + body(k) + END)?.id, k);
  const same = [1, 2].map((k) => ({ id: k, head: "똑같은머리말이에요", tail: "똑같은꼬리말이에요" })); assert.equal(matchRecord(same, "똑같은 머리말이에요 … 똑같은 꼬리말이에요")?.id, 2, "가릴 수 없으면 예전처럼 새 기록");
});
test("#319 원인에 적는 글 조각은 표시 정규식에 걸리지 않고, 글을 뺀 보고에는 들어가지 않는다", () => {
  const r = { id: "a", at: 1, n: 3, hook: true, input: 60000, cached: 0, model: "gemini-4-neon", own: { same: 12000, rest: 40000, at: 5, role: "user" } }, d = { ownHead: "# 응답 비밀" };
  const html = cacheInner(r, d); assert.ok(!html.includes("# 응답 비밀"), "그대로 넣으면 '# 응답.*' 같은 규칙이 닫는 태그까지 지운다"); assert.ok(html.replace(/# 응답.*/g, "").endsWith("</details>"));
  assert.match(diffLines(r, d)[0] + diffLines(r, d).join(), /# 응답 비밀/); assert.doesNotMatch(reportText([[r, d]], { withText: false }), /비밀/);
});
