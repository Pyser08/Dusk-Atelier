// 신고 #320-24·25: 요청 훅 묶기·읽기 나누기, '쓴 기록 횟수'만으로 폴더를 통째로 저장하지 않기
import test from "node:test";
import assert from "node:assert/strict";
import { createReplacerWatch } from "../src/data/replacerorder.js";
import { createReadShare, scopedReplacer } from "../src/data/hostreads.js";
import { createLastHook, LAST } from "../src/data/lasthook.js";
import { createMemoryStoreV3 } from "../src/data/memorystore3.js";

const host = () => { const reg = []; return { reg, addRisuReplacer: async (t, f) => { if (!reg.some((x) => x[0] === t && x[1] === f)) reg.push([t, f]); }, removeRisuReplacer: async (t, f) => { const i = reg.findIndex((x) => x[0] === t && x[1] === f); if (i >= 0) reg.splice(i, 1); },
  run: async (m, type = "model") => { for (const [t, f] of [...reg]) if (t === "beforeRequest") m = await f(structuredClone(m), type); return m; } }; };
const tag = (n) => async (m) => [...m, n];

test("이어서 등록된 훅은 하나로 달리고 등록 순서대로 불린다. 늦게 붙은 것은 새 묶음", async () => {
  let t = 0; const h = host(), w = createReplacerWatch(h, { join: 1000, now: () => t });
  const a = tag("a"), b = tag("b"), c = tag("c"), d = tag("d");
  await Promise.all([w.add("beforeRequest", a), w.add("beforeRequest", b)]); t = 500; await w.add("beforeRequest", c);
  assert.equal(h.reg.length, 1); await w.add("beforeRequest", b); assert.deepEqual(w.packs(), [3], "같은 훅 두 번 안 달림");
  t = 5000; h.reg.push(["beforeRequest", tag("다른플러그인")]); await w.add("beforeRequest", d);
  assert.deepEqual(await h.run([]), ["a", "b", "c", "다른플러그인", "d"]);
  await w.remove("beforeRequest", b); assert.deepEqual(await h.run([]), ["a", "c", "다른플러그인", "d"]);
  await w.remove("beforeRequest", a); await w.remove("beforeRequest", c); assert.equal(h.reg.length, 2, "빈 묶음은 뗀다");
  t = 5100; await w.add("beforeRequest", b); assert.deepEqual(await h.run([]), ["다른플러그인", "d", "b"]);
});
test("앞 훅이 들고 있는 글을 뒤 훅이 고쳐도 서로 새지 않는다 · 오류는 예전처럼 밖으로", async () => {
  const h = host(), w = createReplacerWatch(h, { join: 1000 }); let kept = null;
  await w.add("beforeRequest", async (m) => { kept = m; return m; });
  await w.add("beforeRequest", async (m) => { m[0].content = "고침"; m.push({ content: "새" }); return m; });
  const out = await h.run([{ content: "원래" }]); assert.equal(out[0].content, "고침"); assert.equal(kept[0].content, "원래"); assert.equal(kept.length, 1);
  await w.add("beforeRequest", async () => { throw new Error("멈춤"); }); await assert.rejects(h.run([{ content: "x" }]), /멈춤/);
});
test("맨 뒤 훅은 묶이지 않고 뒤로 옮겨 다닌다. 등록 실패는 다음에 다시", async () => {
  const h = host(), w = createReplacerWatch(h, { join: 1000 });
  const last = createLastHook({ addRisuReplacer: (...a) => w.add(...a), removeRisuReplacer: (...a) => w.remove(...a) }, async (m) => [...m, "끝"], { watch: (f) => w.onAdded(f), delays: [], relastMs: 5 });
  await w.add("beforeRequest", tag("a")); await last.start(); assert.equal(last.hook[LAST], true); assert.equal(h.reg.length, 2);
  await w.add("beforeRequest", tag("b")); await new Promise((r) => setTimeout(r, 30)); assert.deepEqual(await h.run([]), ["a", "b", "끝"]); await last.stop();
  let deny = true; const h2 = host(), add0 = h2.addRisuReplacer; h2.addRisuReplacer = async (...a) => { if (deny) throw new Error("거절"); return add0(...a); };
  const w2 = createReplacerWatch(h2, { join: 1000 }), a = tag("a"); await assert.rejects(w2.add("beforeRequest", a)); deny = false; await w2.add("beforeRequest", a); assert.deepEqual(await h2.run([]), ["a"]);
});
test("훅이 도는 동안은 0.3초가 지나도 같은 채팅을 다시 읽지 않고, AI를 기다린 뒤엔 새로 읽는다", async () => {
  let t = 0, n = 0; const s = createReadShare({ now: () => t }), get = s.wrap("getChatFromIndex", async () => ({ n: ++n }), { copy: true });
  await scopedReplacer(s, async (m) => { await get(0, 0); t += 900; await get(0, 0); assert.equal(n, 1); s.invalidate(); assert.equal((await get(0, 0)).n, 2); t += 3100; await get(0, 0); assert.equal(n, 3); return m; })([], "model");
  await scopedReplacer(s, async (m) => m)([], "model");
});
test("지난 요청에서 읽은 것만 미리 읽고, 다 쓴 사본은 놓는다", async () => {
  let t = 0; const jobs = [], log = [], s = createReadShare({ now: () => t, later: (f) => jobs.push(f) });
  const get = s.wrap("getChatFromIndex", async () => { log.push("chat"); return { a: 1 }; }, { copy: true });
  s.warmWith(async (used, quiet) => { log.push("warm"); if (used.has("getChatFromIndex")) await quiet(() => get(0, 0)); });
  const uses = scopedReplacer(s, async (m) => { await get(0, 0); return m; }), idle = scopedReplacer(s, async (m) => m);
  await uses([], "model"); assert.deepEqual(log, ["chat"], "처음엔 미리 읽지 않음"); t += 1000; for (const f of jobs.splice(0)) f(); assert.equal(s.stats().cached, 0);
  await uses([], "model"); assert.deepEqual(log, ["chat", "warm", "chat"], "미리 읽은 것을 나눠 씀"); t += 1000;
  await idle([], "model"); t += 1000; log.length = 0; await idle([], "model"); assert.deepEqual(log, [], "지난번에 아무것도 안 읽었으면 미리 읽지 않음");
  await uses([], "otherAx"); assert.ok(!log.includes("warm"));
});
test("쓴 횟수는 모아 두었다가 다음 저장에 함께. 읽을 땐 겹쳐 보이고, 여러 번 모이거나 flush하면 저장", async () => {
  const m = new Map(); let writes = 0; const ps = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { if (!k.includes("index")) writes++; m.set(k, v); }, removeItem: async (k) => { m.delete(k); } };
  const jobs = []; const st = createMemoryStoreV3({ pluginStorage: ps }, { storage: ps, deferMs: 5, timers: { setTimeout: (f, ms) => { jobs.push([f, ms]); return jobs.length; }, clearTimeout: (i) => { if (jobs[i - 1]) jobs[i - 1][0] = null; } } });
  const up = (f) => { f.people.a.records[0].u = (f.people.a.records[0].u ?? 0) + 1; }, uOf = async () => (await st.getFolder("b", "c")).people.a.records[0].u ?? 0;
  await st.updateFolder("b", "c", (f) => { f.people.a = { name: "a", records: [{ id: "r1", g: "B", act: "x", at: 0 }] }; }); await st.flush(); const w0 = writes;
  await st.touchFolder("b", "c", up); await st.flush(); assert.equal(await uOf(), 1); assert.equal(writes, w0 + 1);
  await st.touchFolder("b", "c", up); assert.equal(await uOf(), 1); assert.equal(st.overlay("b", "c", await st.getFolder("b", "c")).people.a.records[0].u, 2); assert.equal(writes, w0 + 1, "횟수만으로는 저장하지 않음");
  await st.updateFolder("b", "c", (f) => { assert.equal(f.people.a.records[0].u, 2); f.note = "기록"; }); await st.flush(); assert.equal(await uOf(), 2); assert.equal(writes, w0 + 2);
  for (let i = 0; i < 6; i++) await st.touchFolder("b", "c", up); await st.flush(); assert.equal(await uOf(), 8);
  await st.touchFolder("b", "c", up); await st.touchFolder("b", "다른", (f) => { f.x = 1; }); await st.flush(); assert.equal(await uOf(), 9); assert.equal(await st.getFolder("b", "다른"), null, "없는 폴더를 만들지 않음");
  await st.touchFolder("b", "c", up); await st.deleteFolder("b", "c"); await st.flush(); assert.equal(await st.getFolder("b", "c"), null, "지운 폴더가 되살아나지 않음");
});
