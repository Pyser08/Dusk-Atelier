// 2.5.7 끝난 분석은 전송·리롤 때 다시 하지 않는다 · 생성 중지 뒤엔 저절로 이어지지 않는다 · 밀린 기록 재시도
import test from "node:test";
import assert from "node:assert/strict";
import { wait, until, SCRIPT, harness } from "./turn-harness.mjs";
import { stopAll, __resetAiStop } from "../src/engine/aistop.js";
import { auxSlots } from "../src/engine/auxslots.js";
import { setReplyWaitMs } from "../src/data/genstate.js";
setReplyWaitMs(0);
const turnOf = (p) => /\[(T\d+)\]/.exec(p.slice(p.lastIndexOf('"newest"')))?.[1];
const good = (p) => `scene|요약-${turnOf(p)}|샬레-${turnOf(p)}||yes\nwho|하야세 유우카|한일-${turnOf(p)}|3\n@|하야세 유우카\nnone`;
async function setup({ model } = {}) {
  __resetAiStop(); delete globalThis.__duskStopAt; delete globalThis.__duskAuxSlots;
  const h = harness({ model: { other: (rec) => /You are the memory recorder/.test(rec.prompt) ? (model?.(rec, turnOf(rec.prompt)) ?? good(rec.prompt)) : undefined } });
  await h.mem.store.updateIndex((i) => { i.settings.flow.on = true; i.settings.recorder = "dusk"; i.settings.flow.mode = "fast"; i.settings.edited = [...(i.settings.edited ?? []), "flow.mode"]; i.settings.debounceSec = 0.05; i.settings.minChars = 10; i.settings.inject = { ...(i.settings.inject ?? {}), autoFill: false }; });
  await h.mem.start();
  h.idle = async () => { await wait(300); await until(async () => !h.mem.flow.runtime()?.auto.scopeBusy("0:0") && !h.mem.flow.runtime()?.auto.processingKeys.size); await wait(350); };
  h.send = async (u) => { if (u) h.chat.message.push({ role: "user", data: u, chatId: "u" + h.chat.message.length }); await h.hooks["r:beforeRequest"]([{ role: "system", content: "샬레" }, { role: "user", content: u || "x" }], "model"); };
  h.reply = async (t, id = "a" + t) => { const idx = h.chat.message.length; h.chat.message.push({ role: "char", data: SCRIPT[t].text, chatId: id }); h.hooks["c:output"]?.({ characterIndex: 0, chatIndex: 0, messageIndex: idx, chat: structuredClone(h.chat), char: await h.api.getCharacterFromIndex(0) }); };
  // 이 동안 모델을 부른 응답들(예: ["T1"])
  h.asked = async (fn) => { const c = h.calls.length; await fn(); await h.idle(); return h.calls.slice(c).map((x) => turnOf(x.prompt) ?? /\[(T\d+)\]/.exec(x.prompt)?.[1] ?? "?"); };
  h.run3 = async () => { await h.send("하나"); await h.reply("T1"); await h.send("둘"); await h.idle(); await h.reply("T2"); await h.send("셋"); await h.idle(); await h.reply("T3"); };
  return h;
}
test("리롤·턴 삭제 뒤 전송: 끝난 응답은 다시 부르지 않는다", async () => {
  const h = await setup(); await h.run3();
  assert.deepEqual(await h.asked(async () => { h.chat.message.pop(); await h.send(); }), []);
  await h.reply("T5", "a3b"); assert.deepEqual(await h.asked(async () => { h.chat.message.pop(); await h.send(); }), [], "또 리롤");
  assert.deepEqual(await h.asked(async () => { h.chat.message.splice(2); await h.send("다르게"); }), [], "두 턴 지우고 전송");
});
test("끝난 응답에 삽화 표식만 붙어도 다시 하지 않는다(내용을 고치면 다시 한다)", async () => {
  const h = await setup(); await h.run3();
  h.chat.message[3].data += "\n{{inlay::abc}}";
  assert.deepEqual(await h.asked(async () => { h.chat.message.pop(); await h.send(); }), []);
  h.chat.message[3].data = h.chat.message[3].data.replace("낮잠을", "늦은 낮잠을");
  assert.deepEqual(await h.asked(() => h.send()), ["T2"]);
});
test("‘마지막 응답만 분석’은 위키까지 한 번에 끝내고, 그 뒤 전송 때 다시 하지 않는다", async () => {
  const h = await setup(); await h.send("하나"); await h.reply("T1");
  assert.deepEqual(await h.asked(() => h.mem.runner.analyzeLatest(0, 0)), ["T1"]);
  assert.ok((await h.folder()).scenes.some((x) => /T1/.test(x.sum)));
  assert.deepEqual(await h.asked(() => h.send("둘")), []);
});
test("커서가 다른 응답을 가리켜도 끝난 응답은 다시 분석하지 않는다", async () => {
  const h = await setup(); await h.run3();
  await h.mem.store.updateFolder("ba", "t1", (f) => { const s = f.scenes.find((x) => /T1/.test(x.sum)); f.cursor = { at: s.at, mid: s.mid ?? null, h: s.h }; });
  assert.equal(await h.mem.runner.analyzeAt(0, 0, [3]), "done");
});
test("실패한 기록: 리롤 때는 안 하고, 다음 턴에 한 번 함께 다시 해서 제자리에 들어간다", async () => {
  let bad = true; const h = await setup({ model: (_r, t) => (t === "T1" && bad ? "형식 틀림" : undefined) });
  await h.send("하나"); await h.reply("T1");
  assert.ok((await h.asked(() => h.send("둘"))).length <= 2);
  assert.deepEqual(await h.asked(() => h.send()), [], "리롤");
  bad = false; await h.reply("T2");
  assert.deepEqual((await h.asked(() => h.send("셋"))).sort(), ["T1", "T2"]);
  const at = Object.fromEntries((await h.folder()).scenes.map((x) => [x.at, x.sum]));
  assert.match(at[3] ?? "", /T2/, JSON.stringify(at)); assert.match(at[1] ?? "", /T1/, JSON.stringify(at));
  const rec = Object.values(h.mem.flow.runtime().wiki.snapshot().automation.records);
  assert.ok(rec.filter((r) => r.messageIndex === 1).some((r) => r.status === "completed"));
  await h.reply("T3"); assert.deepEqual(await h.asked(() => h.send("넷")), ["T3"]);
});
test("생성 중지: 뒷일을 새로 시작하지 않고, 리롤·다음 전송 때 그 응답을 다시 하지 않는다", async () => {
  let slow = true; const h = await setup({ model: async (r) => { if (slow) await wait(1200); return good(r.prompt); } });
  await h.send("하나"); await h.reply("T1"); await h.send("둘");
  assert.ok(await until(async () => h.calls.length > 0)); stopAll(); slow = false;
  assert.equal(auxSlots().take("profile"), false, "중지한 턴에는 뒷일 자리가 없다");
  const n = h.calls.length; await wait(3300);
  assert.equal(h.calls.length, n, "3초 막음이 풀린 뒤에도 새로 부르지 않는다");
  assert.deepEqual(await h.asked(() => h.send()), [], "리롤");
  await h.reply("T2"); assert.deepEqual(await h.asked(() => h.send("셋")), ["T2"]);
  const r1 = Object.values(h.mem.flow.runtime().wiki.snapshot().automation.records).find((r) => r.messageIndex === 1);
  assert.equal(r1.errorCode, "stopped");
});
