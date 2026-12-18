// Risu64 연동: Risu64가 DA Interop 'obfuscate' 동작을 등록해 두면 Dusk의 모든 모델 요청 메시지를 먼저 거기로 보내 난독화한다.
import test from "node:test";
import assert from "node:assert/strict";
import { INTEROP_SNIPPET } from "../src/data/interopSnippet.js";
import { r64Messages, r64Opts, _resetR64 } from "../src/data/risu64link.js";

function fakeApi() {
  const m = new Map();
  return { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); }, keys: async () => [...m.keys()] } };
}
// Risu64처럼 스니펫을 실행하고, 동작 확인 주기를 짧게 자동으로 돌린다
async function fakeRisu64(api, run) {
  const timers = [];
  const g = { Risuai: api, setInterval: (fn, ms) => { const t = setInterval(fn, 5); timers.push(t); return t; } };
  const reg = new Function("globalThis", "setInterval", "document", INTEROP_SNIPPET + "\nreturn registerInterop;")(g, g.setInterval, undefined);
  await reg({ id: "risu64", actions: [{ key: "obfuscate", run }] });
  return () => timers.forEach(clearInterval);
}
const MSGS = [{ role: "system", content: "sys" }, { role: "user", content: "hello" }];

test("Risu64가 없으면 메시지를 그대로 돌려준다", async () => {
  _resetR64();
  assert.deepEqual(await r64Messages(fakeApi(), MSGS), MSGS);
});

test("Risu64 obfuscate 동작이 있으면 난독화된 메시지로 바꾼다", async () => {
  _resetR64();
  const api = fakeApi();
  const stop = await fakeRisu64(api, ({ messages, source }) => ({ messages: messages.map((x) => ({ ...x, content: `${source}:${x.content.toUpperCase()}` })) }));
  try {
    const out = await r64Messages(api, MSGS);
    assert.deepEqual(out.map((x) => x.content), ["dusk:SYS", "dusk:HELLO"]);
    const opts = await r64Opts(api, { messages: MSGS, mode: "submodel" });
    assert.equal(opts.mode, "submodel");
    assert.equal(opts.messages[1].content, "dusk:HELLO");
  } finally { stop(); }
});

test("동시에 여러 요청이 와도 하나씩 처리해 서로 덮지 않는다", async () => {
  _resetR64();
  const api = fakeApi();
  const stop = await fakeRisu64(api, ({ messages }) => ({ messages: messages.map((x) => ({ ...x, content: "#" + x.content })) }));
  try {
    const outs = await Promise.all(["a", "b", "c"].map((c) => r64Messages(api, [{ role: "user", content: c }])));
    assert.deepEqual(outs.map((o) => o[0].content), ["#a", "#b", "#c"]);
  } finally { stop(); }
});

test("Risu64가 이상한 결과나 오류를 주면 원래 메시지로 보낸다", async () => {
  _resetR64();
  const api = fakeApi();
  const stop = await fakeRisu64(api, () => ({ messages: "bad" }));
  try { assert.deepEqual(await r64Messages(api, MSGS), MSGS); } finally { stop(); }
  _resetR64();
  const api2 = fakeApi();
  const stop2 = await fakeRisu64(api2, () => { throw new Error("boom"); });
  try { assert.deepEqual(await r64Messages(api2, MSGS), MSGS); } finally { stop2(); }
});

test("메시지가 없는 호출은 건드리지 않는다", async () => {
  _resetR64();
  const o = { prompt: "x" };
  assert.equal(await r64Opts(fakeApi(), o), o);
});

// 11-22 제보: Risu64를 켜도 성인 프로필 자동 생성은 검열됨 — 직접 API로 보내는 보조 모델(callWriterModel)이 난독화를 안 거쳤다
test("직접 API 보조 모델(callWriterModel)도 Risu64 난독화를 거쳐 보낸다", async () => {
  _resetR64();
  const { callWriterModel } = await import("../src/data/pot/llm-client.js");
  const api = fakeApi(); let sent = "";
  api.nativeFetch = async (url, o) => { sent = o.body; return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "{\"ok\":true}" } }] }), text: async () => "" }; };
  const stop = await fakeRisu64(api, ({ messages }) => ({ messages: messages.map((x) => ({ ...x, content: `OBF(${x.content})` })) }));
  try {
    const keyStore = { has: () => true, use: async (_p, fn) => fn("k") };
    await callWriterModel(api, keyStore, { provider: "openai", baseUrl: "https://example.invalid/v1", model: "m", temperature: 0.2, maxTokens: 100 }, "비밀 원문", { stageLabel: "NSFW" }).catch(() => null);
    assert.ok(sent.includes("OBF(비밀 원문)"), sent.slice(0, 300));
  } finally { stop(); }
});

test("신고 #84: 단일 프롬프트 경로는 Risu64가 앞에 넣은 안내문과 원문을 모두 보낸다", async () => {
  const { joinR64 } = await import("../src/data/pot/llm-client.js");
  assert.equal(joinR64([{ role: "system", content: "[Inline Token Resolution] 안내" }, { role: "user", content: "본문 x" }], "원문"), "[Inline Token Resolution] 안내\n\n본문 x");
  assert.equal(joinR64([{ role: "user", content: "바뀐 본문" }], "원문"), "바뀐 본문");
  assert.equal(joinR64(null, "원문"), "원문");
});

test("점검 보고 #83: 기록기용 1단계 지침에는 tie| 정의가 한 번만(ties.js 형식)", async () => {
  const { LINES_STAGE1, LINES_STAGE1_NO_TIE } = await import("../src/engine/memorylines.js");
  assert.ok(/tie\|A\|B\|/.test(LINES_STAGE1));
  assert.ok(!/tie\|/.test(LINES_STAGE1_NO_TIE));
});

// 12-09 신고 #126: 장기기억 PDF는 글을 PDF 첨부 안에 넣어 Risu64가 난독화하지 못해 검열에 걸렸다 → Risu64가 켜져 있으면 보조 모델에 PDF를 쓰지 않는다
import { r64Active } from "../src/data/risu64link.js";
import { callWriterModel } from "../src/data/pot/llm-client.js";
import { setRisuSubPdf } from "../src/data/wikipdf.js";
import { assumePdf } from "../src/engine/pdfprobe.js";
test("12-18 장기기억 PDF를 켜면 Risu64가 켜져 있어도 PDF로 보낸다(사용자 결정)", async () => {
  assumePdf(true);
  _resetR64(); setRisuSubPdf(true);
  const prompt = "지침\n<<<RISUPOT_REFERENCE_DATA_START>>>\n" + "참고 글 ".repeat(400) + "\n<<<RISUPOT_REFERENCE_DATA_END>>>\n끝";
  const sent = [];
  const mk = (api) => Object.assign(api, { runLLMModel: async (o) => { sent.push(o.messages); return { type: "success", result: '{"ok":1}' }; } });
  const plain = mk(fakeApi());
  await callWriterModel(plain, null, { provider: "risuai" }, prompt, { stageLabel: "Writer" });
  assert.ok(sent.at(-1).some((m) => m.multimodals?.length), "Risu64가 없으면 PDF");
  _resetR64();   // 앞 호출의 "없음" 판정(5초 기억)을 비운다
  const api = mk(fakeApi()); const stop = await fakeRisu64(api, async (a) => a);
  try {
    await new Promise((r) => setTimeout(r, 30)); assert.equal(await r64Active(api), true);
    await callWriterModel(api, null, { provider: "risuai" }, prompt, { stageLabel: "Writer" });
    assert.ok(sent.at(-1).some((m) => m.multimodals?.length), "Risu64가 켜져 있어도 PDF");
  } finally { stop(); setRisuSubPdf(false); _resetR64(); }
});

test("12-16 #222~#224: 잘 되던 Risu64가 한 번 늦어도 원문으로 바꾸지 않고 같은 요청을 더 기다린다", async () => {
  _resetR64();
  const { R64_WAIT } = await import("../src/data/risu64link.js"); const o = { ...R64_WAIT }; R64_WAIT.wait = 1000; R64_WAIT.retry = 4000;
  const api = fakeApi(); let slow = false;
  const stop = await fakeRisu64(api, async ({ messages }) => { if (slow) await new Promise((r) => setTimeout(r, 1800)); return { messages: messages.map((x) => ({ ...x, content: "x" + x.content })) }; });
  try {
    assert.equal((await r64Messages(api, MSGS))[1].content, "xhello");
    slow = true; assert.equal((await r64Messages(api, MSGS))[1].content, "xhello", "늦어도 난독화 결과로");
  } finally { stop(); Object.assign(R64_WAIT, o); }
});
