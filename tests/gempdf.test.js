globalThis.__duskPdfGate = true;   // 12-18 예전 판정(모델·연결 확인) 시험. 실제 동작은 켜면 늘 PDF(report-275-pdf.test.js)
import test from "node:test";
import assert from "node:assert/strict";
import { isGem3, planWhole, applyWhole, buildTextPdf, toBase64, serialize, PDF_MARK, GUIDE, wholeWhy } from "../src/engine/gempdf.js";
import { createGemPdf } from "../src/data/gempdf.js";
import { createGemTail } from "../src/data/gemtail.js";
import { insertBlock } from "../src/engine/memoryinject.js";

const S = (c) => ({ role: "system", content: c }), U = (c) => ({ role: "user", content: c }), A = (c) => ({ role: "assistant", content: c });
const chat = (n, len = 1000) => Array.from({ length: n }, (_, i) => [U(`유저${i} ` + "가".repeat(len)), A(`답${i} ` + "나".repeat(len))]).flat();

test("Gemini 3 판정: 3.x만, 2.5·4(내부 이름 포함)·다른 모델은 아님", () => {
  for (const m of ["gemini-3.8-flash", "google/gemini-3.1-pro-preview", "gemini-3-flash", "gemini-3.5-flash-lite", "models/gemini-3.6-flash"]) assert.ok(isGem3(m), m);
  for (const m of ["gemini-2.5-pro", "gemini-4-hydrogen", "google/gemini-4-neon", "gemini-30", "gpt-5", "", "claude-opus-5", "gemma-3-27b"]) assert.ok(!isGem3(m), m);
});

test("통째로: 맨 앞부터 마지막 내 말 앞까지 PDF, 마지막 내 말·그 뒤는 글, 맨 앞은 읽는 법 system", () => {
  const msgs = [S("봇 설정"), S("로어북 " + "가".repeat(3000)), ...chat(3, 500), U("끝"), A("프리필")], p = planWhole(msgs);
  assert.equal(p.end, msgs.length - 2); assert.equal(p.count, msgs.length - 2); assert.ok(p.text.startsWith("<system>\n봇 설정\n</system>") && p.text.includes("<char>"));
  const out = applyWhole(msgs, p, "QUJD");
  assert.equal(out[0].role, "system"); assert.equal(out[0].content, GUIDE); assert.equal(out[1].role, "user"); assert.ok(out[1].content.startsWith(PDF_MARK));
  assert.equal(out[1].multimodals[0].base64, "data:application/pdf;base64,QUJD"); assert.deepEqual(out.slice(2), [U("끝"), A("프리필")]);
});
test("통째로: 그림 칸도 PDF에 넣고(그림은 PDF 뒤 첨부), 도구 칸부터 글, 짧으면 안 바꿈, Dusk가 옮긴 끝 칸은 마지막 내 말로 안 봄", () => {
  const img = { role: "user", content: "그림", multimodals: [{ type: "image", base64: "data:image/png;base64,x" }] };
  const p = planWhole([S("설정 " + "가".repeat(3000)), ...chat(2, 10), img, ...chat(2, 10), U("끝")]); assert.equal(p.end, 10, "12-07 그림 칸에서 멈추지 않는다"); assert.equal(p.images.length, 1); assert.match(p.text, /그림\n\[image 1\]/);
  const out = applyWhole([S("설정"), ...chat(2, 10), img, ...chat(2, 10), U("끝")], p, "AAAA"); assert.equal(out[1].multimodals.length, 2); assert.equal(out[1].multimodals[1].base64, "data:image/png;base64,x"); assert.match(out[1].content, /\[image 1\]/); assert.equal(out.at(-1).content, "끝");
  const tool = { role: "assistant", content: "", toolCalls: [{ id: 1 }] };
  assert.equal(planWhole([S("설정 " + "가".repeat(3000)), ...chat(2, 10), tool, ...chat(2, 10), U("끝")]).end, 5, "도구 칸부터 글");
  assert.equal(planWhole([S("짧음"), U("끝")]), null); assert.equal(planWhole([U("끝")]), null);
  assert.match(wholeWhy([S("짧음"), U("끝")]), /짧아/); assert.match(wholeWhy([U("끝")]), /없어요/); assert.match(wholeWhy([S("짧음"), tool, S("가".repeat(3000)), U("끝")]), /도구/);
  const t = planWhole([S("설정 " + "가".repeat(3000)), U("말"), { role: "user", content: "[System · Dusk]\n기억" }]); assert.equal(t.end, 1, "마지막 진짜 유저 말 앞까지");
});
test("글자 층 PDF: 같은 글이면 같은 바이트, xref 위치가 맞고, 글꼴 없이 글자표(ToUnicode)로 한글·이모지·줄바꿈을 되돌린다", () => {
  const text = "<user>\n안녕 😀 abc\n\n</user>\n" + "가".repeat(2000);
  const a = buildTextPdf(text), b = buildTextPdf(text), s = Buffer.from(a.bytes).toString("latin1");
  assert.deepEqual(a.bytes, b.bytes); assert.equal(toBase64(a.bytes), Buffer.from(a.bytes).toString("base64"));
  assert.ok(s.startsWith("%PDF-1.7")); assert.ok(s.endsWith("%%EOF\n")); assert.match(s, /\/ToUnicode 6 0 R/); assert.ok(!/FontFile|\/Image/.test(s), "글꼴·그림 없음");
  const start = Number(s.match(/startxref\n(\d+)/)[1]); assert.ok(s.slice(start).startsWith("xref"));
  [...s.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].forEach((m, i) => assert.ok(s.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`), `obj ${i + 1}`));
  const map = new Map([...s.matchAll(/<([0-9A-F]{4})> <([0-9A-F]+)>/g)].map((m) => [m[1], String.fromCharCode(...m[2].match(/.{4}/g).map((h) => parseInt(h, 16)))]));
  const lines = [...s.matchAll(/<([0-9A-F]*)> Tj/g)].map((m) => (m[1].match(/.{4}/g) ?? []).map((h) => map.get(h)).join(""));
  assert.deepEqual(lines.slice(0, 4), ["<user>", "안녕 😀 abc", "", "</user>"]); assert.equal(lines.slice(4).join(""), "가".repeat(2000)); assert.ok(lines.length > 5, "긴 줄은 쪽 폭에서 끊김");
  assert.equal(a.pages, 1); assert.ok(buildTextPdf("가".repeat(1000000)).pages >= 2);
  for (const m of s.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) { const st = m.index + m[0].length; assert.ok(s.slice(st + Number(m[1])).startsWith("\nendstream"), "Length"); }
});
test("변환 런타임: 정보에 칸·쪽·글 토큰, 같은 글이면 같은 base64", async () => {
  const g = createGemPdf(), msgs = [S("본문"), ...chat(30), U("끝")], a = await g.convert(msgs), b = await g.convert(msgs);
  assert.equal(a.info.used, 1); assert.equal(a.info.cells, msgs.length - 1); assert.equal(a.info.pages, 1); assert.ok(a.info.textTok > 30000);
  assert.equal(JSON.stringify(a.messages), JSON.stringify(b.messages)); assert.equal(a.messages.length, 3);
});
test("serialize: 역할 표시", () => { assert.equal(serialize([S("s"), U("a"), A("b")]), "<system>\ns\n</system>\n<user>\na\n</user>\n<char>\nb\n</char>"); });

// 캐시 맞춤 연결: 토글이 켜지고 기록이 Gemini 3(원래 Gemini 요청 모양)일 때만 바꾼다
const MEM = "[Dusk Memory]\n기억", G3 = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:streamGenerateContent";
function host(url, o = {}) {
  const h = { t: 1e6, sent: [], calls: 0 };
  const pdfMaker = { convert: async (m) => { h.calls++; return { messages: [U(`${PDF_MARK}]`), ...m, U("PDF됨")], info: { used: 1, textTok: 5000 } }; } };
  h.g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => h.sent.slice(), ...(o.aiModel ? { getDatabase: async () => ({ aiModel: o.aiModel }) } : {}), ...(o.kv ? { pluginStorage: { getItem: async (k) => o.kv.get(k) ?? null, setItem: async (k, v) => { o.kv.set(k, v); } } } : {}) }, { now: () => h.t, pdfMaker });
  h.turn = async (pdf) => { const req = insertBlock([S("본문"), ...chat(4, 10), U("끝")], MEM, "end"), out = await h.g.apply(req, {}, "c", { pdf }); h.sent.unshift({ url, body: o.body ? o.body(out) : JSON.stringify({ contents: out, generationConfig: {} }), response: o.response ?? '{"promptTokenCount":100,"cachedContentTokenCount":80}', status: o.status ?? 200, timestamp: h.t + 10 }); h.t += 60e3; await new Promise((r) => setTimeout(r, 1)); return out; };
  return h;
}
test("토글 켬 + Gemini 3 → PDF 사본, 토글 끔이면 그대로", async () => {
  const h = host(G3); await h.turn(true); await h.turn(true); const on = await h.turn(true);
  assert.equal(on.at(-1).content, "PDF됨"); const before = h.calls; const off = await h.turn(false); assert.notEqual(off.at(-1).content, "PDF됨"); assert.equal(h.calls, before);
});
test("모르면 글(12-08), Gemini 4·2.5로 확인되면 그 뒤로도 안 바꾼다", async () => {
  for (const m of ["gemini-4-hydrogen", "gemini-2.5-pro"]) { const h = host(G3.replace("gemini-3.8-flash", m)); assert.notEqual((await h.turn(true)).at(-1).content, "PDF됨", "첫 턴은 모델을 몰라 글"); for (let i = 0; i < 3; i++) { const out = await h.turn(true); assert.notEqual(out.at(-1).content, "PDF됨", m); } assert.equal(h.calls, 0); }
});
test("PDF를 붙였는데 실제 본문에 없으면 그 채팅은 끈다", async () => {
  const h = host(G3); await h.turn(true); await h.turn(true); await h.turn(true); assert.ok(h.calls >= 1);
  // 마지막 기록 본문엔 application/pdf가 없다(가짜 변환은 글만 붙임) → 12-07 두 번 연속이면 꺼진다(한 번은 일시 문제일 수 있음)
  await h.g.read("c", h.t - 60e3); let n = h.calls; await h.turn(true); assert.equal(h.calls, n + 1, "한 번은 다시 시도");
  await h.g.read("c", h.t - 60e3); n = h.calls; await h.turn(true); assert.equal(h.calls, n, "두 번째에 끔");
});

// 12-06 경로별: 리스 기본 OpenRouter(채팅 완성 모양)도 Gemini 3이면 싣고, 플러그인 프로바이더(유미 등)는 싣지 않는다
const OR = "https://openrouter.ai/api/v1/chat/completions";
const orBody = (model, pdf = true) => (out) => JSON.stringify({ model, route: "fallback", stream: true, messages: out.map((m) => ({ role: m.role, content: m.content })), ...(pdf ? { x: "data:application/pdf;base64,AAAA" } : {}) });
const orRes = (input) => `data: {"usage":{"prompt_tokens":${input},"prompt_tokens_details":{"cached_tokens":0}},"provider":"Google AI Studio"}`;
test("OpenRouter Gemini 3 → PDF, OpenRouter Gemini 2.5·GPT는 그대로", async () => {
  const h = host(OR, { body: orBody("google/gemini-3.8-flash"), response: orRes(900) }); await h.turn(true); await h.turn(true); assert.equal((await h.turn(true)).at(-1).content, "PDF됨");
  for (const m of ["google/gemini-2.5-pro", "openai/gpt-5"]) { const x = host(OR, { body: orBody(m), response: orRes(900) }); await x.turn(true); for (let i = 0; i < 3; i++) assert.notEqual((await x.turn(true)).at(-1).content, "PDF됨", m); assert.equal(x.calls, 0, m + " (12-08: 모델 확인 전엔 PDF 없음)"); }
});
test("플러그인 프로바이더(유미 등)로 가면 Dusk PDF를 싣지 않는다(그 프로바이더가 첨부를 버림)", async () => {
  for (const aiModel of ["custom", "pluginmodel:::Yumi"]) { const h = host(G3, { aiModel }); for (let i = 0; i < 3; i++) assert.notEqual((await h.turn(true)).at(-1).content, "PDF됨", aiModel); assert.equal(h.calls, 0); }
  const d = host(G3, { aiModel: "gemini-3.8-flash" }); await d.turn(true); await d.turn(true); assert.equal((await d.turn(true)).at(-1).content, "PDF됨", "리스 직결은 그대로 PDF");
});
test("PDF 턴이 거절되거나 입력이 줄지 않으면 그 채팅은 글로 되돌리고, 새로고침 뒤에도 기억", async () => {
  for (const o of [{ status: 400, response: '{"error":{"message":"bad"}}', strikes: 1 }, { response: orRes(6000), strikes: 2 }]) {
    const kv = new Map(), h = host(OR, { ...o, kv, body: orBody("google/gemini-3.8-flash") }); await h.turn(true); await h.turn(true); await h.turn(true); assert.ok(h.calls >= 1);
    for (let i = 1; i < o.strikes; i++) { await h.g.read("c", h.t - 60e3); await h.turn(true); }
    await h.g.read("c", h.t - 60e3); const n = h.calls; await h.turn(true); assert.equal(h.calls, n, JSON.stringify(o));
    await new Promise((r) => setTimeout(r, 900)); assert.match(String(kv.get("dusk-cache-ledger") ?? [...kv.values()].join("")), /pdfBlocked/);
  }
  const ok = host(OR, { body: orBody("google/gemini-3.8-flash"), response: orRes(900) }); await ok.turn(true); await ok.turn(true); await ok.turn(true); await ok.g.read("c", ok.t - 60e3); const n = ok.calls; await ok.turn(true); assert.equal(ok.calls, n + 1, "줄었으면 계속 PDF");
});

// 캐시 상자: PDF 모드 표시·실제 값
import { cacheInner, costLines, pdfSavedTok, pdfPageTok } from "../src/engine/cacheview.js";
import { docTokens, readLogs } from "../src/engine/gemtail.js";
test("DOCUMENT 토큰 읽기·기록에 실림", () => {
  const res = 'data: {"usageMetadata":{"promptTokenCount":9000,"promptTokensDetails":[{"modality":"TEXT","tokenCount":2280},{"modality":"DOCUMENT","tokenCount":6720}]}}';
  assert.equal(docTokens(res), 6720); assert.equal(docTokens("{}"), null);
  assert.equal(docTokens('{"promptTokensDetails":[{"tokenCount":1120,"modality":"IMAGE"}]}'), 1120, "구글 문서상 PDF 쪽은 IMAGE로 적힘");
  const r = readLogs([{ url: G3, body: '{"contents":[],"generationConfig":{},"x":"[Dusk Memory]"}', response: res, timestamp: 5 }], 0); assert.equal(r.docTok, 6720); assert.equal(r.native, true);
});
test("캐시 상자에 PDF 모드 배지·설명, 아낀 토큰은 글 토큰 − 쪽 토큰", () => {
  const pdf = { cells: 40, pages: 12, textTok: 20000, docTok: 6720, saved: 0.0133 };
  assert.equal(pdfPageTok(pdf), 6720); assert.equal(pdfSavedTok(pdf), 13280); assert.equal(pdfPageTok({ pages: 2 }), 1120);
  const r = { id: "x1", at: 1, n: 3, input: 9000, cached: 6000, out: 300, pdf, price: { total: 0.01, input: 0.008, output: 0.002, saved: 0.001, model: "google/gemini-3.8-flash" } };
  const html = cacheInner(r, null); assert.ok(html.includes("📄 PDF 12쪽") && html.includes("PDF 모드") && html.includes("실제 입력 토큰"));
  assert.ok(costLines(r).some((l) => l.startsWith("PDF 모드") && l.includes("12쪽") && l.includes("40칸")));
  assert.ok(!cacheInner({ ...r, pdf: undefined }, null).includes("PDF 모드"));
});
test("첫 요청부터: 모르면 글(12-08), 최근 확인 모델이 Gemini 3이면 PDF, Gemini 4면 안 실음", async () => {
  const kv = new Map(), t = { v: 1e6 }, logs = [];
  const pdfMaker = { convert: async (m) => ({ messages: [...m, U("PDF됨")], info: { used: 1 } }) };
  const mk = () => createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice(), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } }, { now: () => t.v, pdfMaker });
  const req = () => insertBlock([S("본문"), ...chat(4, 10), U("끝")], MEM, "end");
  const a = mk(); assert.notEqual((await a.apply(req(), {}, "c", { pdf: true })).at(-1).content, "PDF됨", "12-08 아무것도 모를 땐 글(플러그인 프로바이더일 수 있음)");
  logs.unshift({ url: G3, body: JSON.stringify({ contents: req(), generationConfig: {} }), response: "", timestamp: t.v + 5 }); t.v += 60e3;
  await a.apply(req(), {}, "c", { pdf: true }); await new Promise((r) => setTimeout(r, 5));
  assert.equal((await a.apply(req(), {}, "새 채팅", { pdf: true })).at(-1).content, "PDF됨", "같은 인스턴스 새 채팅");
  const b = mk(); assert.equal((await b.apply(req(), {}, "또 새 채팅", { pdf: true })).at(-1).content, "PDF됨", "새로고침 뒤 새 채팅 첫 요청");
  t.v += 13 * 3600e3; assert.notEqual((await mk().apply(req(), {}, "오래 뒤", { pdf: true })).at(-1).content, "PDF됨", "12시간 넘으면 모르는 것 → 글(12-08)");
  logs.length = 0; logs.unshift({ url: G3.replace("gemini-3.8-flash", "gemini-4-neon"), body: JSON.stringify({ contents: req(), generationConfig: {} }), response: "", timestamp: t.v + 5 }); const d = mk(); await d.apply(req(), {}, "c4", { pdf: true }); t.v += 60e3; await d.apply(req(), {}, "c4", { pdf: true }); await new Promise((r) => setTimeout(r, 5));
  assert.notEqual((await d.apply(req(), {}, "새 채팅4", { pdf: true })).at(-1).content, "PDF됨", "최근 기록이 Gemini 4면 새 채팅 첫 요청도 안 실음");
});
test("PDF 턴: 기억 블록이 PDF 안에 들어가도(앞쪽 위치) 내 마지막 말로 요청 기록을 찾아 ⚡ 상자가 뜬다", async () => {
  let t = 1e6, sent = null; const logs = [];
  const g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice() }, { now: () => t, onSent: (s) => { sent = s; } });
  for (let turn = 0; turn < 3; turn++) {
    const out = await g.apply(insertBlock([S("본문"), ...chat(6, 800), U(`마지막 말 ${turn} 오늘은 어디 갈까`)], MEM, "start"), {}, "c", { pdf: true });
    if (turn === 0) { assert.ok(!out.some((m) => m.multimodals), "12-08 첫 턴은 모델 확인 전이라 글"); logs.unshift({ url: OR, body: JSON.stringify({ model: "google/gemini-3.8-flash", messages: out }), response: orRes(5000), status: 200, timestamp: t + 50 }); t += 60e3; continue; }
    assert.ok(out.some((m) => m.multimodals), "PDF로 감"); assert.ok(sent.needle, "PDF 턴은 찾을 글을 넘긴다");
    const msgs = out.map((m) => (m.multimodals ? { role: m.role, content: [{ type: "image_url", image_url: { url: "data:application/pdf;base64,AAA" } }, { type: "text", text: m.content }] } : { role: m.role, content: m.content }));
    assert.ok(!JSON.stringify(msgs).includes("[Dusk Memory]"), "표식은 PDF 안");
    logs.unshift({ url: OR, body: JSON.stringify({ model: "google/gemini-3.8-flash", messages: msgs }), response: orRes(1800 + turn), status: 200, timestamp: t + 50 });
    t += 30e3; assert.equal((await g.read("c", sent.sentAt, sent.needle))?.input, 1800 + turn); t += 30e3;
  }
});

// 12-07 신고: 메인 모델 PDF가 자주 안 붙음
import { routeOf, pdfVerdict } from "../src/data/gemtail.js";
test("리스 설정의 메인 모델로 바로 판정: OpenRouter·직결·커스텀 주소, 플러그인·무료 자동은 모름", () => {
  assert.deepEqual(routeOf({ aiModel: "openrouter", openrouterRequestModel: "google/gemini-3.7-flash" }), { plugin: false, model: "google/gemini-3.7-flash" });
  assert.deepEqual(routeOf({ aiModel: "openrouter", openrouterRequestModel: "risu/free" }), { plugin: false, model: "" });
  assert.deepEqual(routeOf({ aiModel: "reverse_proxy", customProxyRequestModel: "gemini-3-pro-preview" }), { plugin: false, model: "gemini-3-pro-preview" });
  assert.deepEqual(routeOf({ aiModel: "pluginmodel:::Yumi" }), { plugin: true, model: "" });
  assert.equal(pdfVerdict("google/gemini-3.7-flash"), true); assert.equal(pdfVerdict("gemini-2.5-pro"), false); assert.equal(pdfVerdict("anthropic/claude-sonnet-5"), false); assert.equal(pdfVerdict("openai/gpt-5"), false);
  assert.equal(pdfVerdict("mystery-model"), null); assert.equal(pdfVerdict(""), null);
});
test("다른 채팅에서 Gemini 4를 썼어도 리스 설정이 Gemini 3이면 첫 요청부터 PDF, 설정이 다른 모델이면 안 실음", async () => {
  const h = host(G3.replace("gemini-3.8-flash", "gemini-4-neon"), { aiModel: "gemini-3-flash-preview" }); await h.turn(true); await h.turn(true);
  assert.equal((await h.turn(true)).at(-1).content, "PDF됨", "기록은 Gemini 4여도 지금 설정이 Gemini 3");
  const x = host(G3, { aiModel: "claude-sonnet-5" }); assert.notEqual((await x.turn(true)).at(-1).content, "PDF됨"); assert.equal(x.calls, 0);
});
test("429·5xx는 PDF를 끄지 않고, 막힘은 6시간 뒤 풀리며, 토글을 껐다 켜도 풀린다", async () => {
  for (const status of [429, 503]) { const h = host(OR, { status, response: '{"error":{}}', body: orBody("google/gemini-3.8-flash") }); await h.turn(true); await h.turn(true); await h.turn(true);
    for (let i = 0; i < 3; i++) { await h.g.read("c", h.t - 60e3); const n = h.calls; await h.turn(true); assert.equal(h.calls, n + 1, `HTTP ${status}`); } }
  const h = host(OR, { status: 400, response: '{"error":{}}', body: orBody("google/gemini-3.8-flash") }); await h.turn(true); await h.turn(true); await h.turn(true);
  await h.g.read("c", h.t - 60e3); let n = h.calls; await h.turn(true); assert.equal(h.calls, n, "400이면 끔");
  await h.turn(false); n = h.calls; await h.turn(true); assert.equal(h.calls, n + 1, "껐다 켜면 다시 시도");
  await h.g.read("c", h.t - 60e3); n = h.calls; await h.turn(true); assert.equal(h.calls, n, "다시 400 → 끔");
  h.t += 6 * 3600e3 + 1; n = h.calls; await h.turn(true); assert.equal(h.calls, n + 1, "6시간 뒤 다시 시도");
});
test("PDF가 안 붙으면 이유를 ⚡ 상자에 보여 준다", async () => {
  const h = host(G3, { aiModel: "claude-sonnet-5" }); await h.turn(true);
  assert.match(h.g.pdfOffOf("c", h.t - 60e3), /Gemini 3이 아니에요\(claude-sonnet-5\)/);
  const html = cacheInner({ id: "x", at: 1, n: 3, input: 9000, cached: 0, out: 10, pdfOff: "메인 모델이 Gemini 3이 아니에요(x)" }, null); assert.ok(html.includes("PDF 안 붙음"));
  assert.ok(costLines({ input: 1, pdfOff: "이유" }).some((l) => l.includes("글로 보냈어요 — 이유")));
});
test("원본 리스(기록에 시각 없음): PDF 턴 뒤 보조 호출(내 마지막 말 포함, PDF 없음)이 더 새 기록이어도 PDF를 끄지 않고 모델도 안 바뀐다", async () => {
  let t = 1e6, sent = null; const logs = [];
  const g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice() }, { now: () => t, onSent: (s) => { sent = s; } });
  for (let turn = 0; turn < 4; turn++) {
    const last = `마지막 말 ${turn} 오늘은 어디 갈까`, out = await g.apply(insertBlock([S("본문"), ...chat(6, 800), U(last)], MEM, "start"), {}, "c", { pdf: true });
    if (turn === 0) { assert.ok(!out.some((m) => m.multimodals), "12-08 첫 턴은 모델 확인 전이라 글"); logs.unshift({ url: OR, body: JSON.stringify({ model: "google/gemini-3.8-flash", messages: out }), response: orRes(5000), status: 200 }); t += 60e3; continue; }
    assert.ok(out.some((m) => m.multimodals), `턴 ${turn} PDF로 감`);
    const msgs = out.map((m) => (m.multimodals ? { role: m.role, content: [{ type: "image_url", image_url: { url: "data:application/pdf;base64,AAA" } }, { type: "text", text: m.content }] } : { role: m.role, content: m.content }));
    logs.unshift({ url: OR, body: JSON.stringify({ model: "google/gemini-3.8-flash", messages: msgs }), response: orRes(1800 + turn), status: 200 });
    logs.unshift({ url: OR, body: JSON.stringify({ model: "google/gemini-2.5-flash", messages: [{ role: "user", content: `기록해 줘: ${last}` }] }), response: orRes(9000), status: 200 });   // 응답 뒤 보조 호출
    t += 30e3; assert.equal((await g.read("c", sent.sentAt, sent.needle))?.input, 1800 + turn, "메인 PDF 기록을 읽는다"); t += 30e3;
  }
});

// 12-08 신고 #131 등: 플러그인 프로바이더(유미 등)를 거친 요청은 리스 요청 기록에 안 남는다(리스는 aiModel도 안 준다) → PDF 턴이 기록에 없으면 그 채팅·새 채팅 모두 PDF를 멈춘다
test("PDF 턴이 요청 기록에 안 남으면(플러그인 프로바이더) 그 채팅도 새 채팅도 PDF를 멈춘다", async () => {
  let t = 1e6; const logs = [];
  const pdfMaker = { convert: async (m) => ({ messages: [...m, U("PDF됨")], info: { used: 1 } }) };
  const g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice() }, { now: () => t, pdfMaker });
  const req = (n) => insertBlock([S("본문"), ...chat(4, 10), U(`마지막 말 ${n} 오늘은 어디 갈까`)], MEM, "end");
  await g.apply(req(0), {}, "A", { pdf: true });
  logs.unshift({ url: G3, body: JSON.stringify({ contents: req(0), generationConfig: {} }), response: "", timestamp: t + 5 }); t += 60e3;   // 리스 직결로 모델 확인
  assert.equal((await g.apply(req(1), {}, "A", { pdf: true })).at(-1).content, "PDF됨", "확인된 뒤 PDF"); t += 60e3;
  // 그 뒤 유미로 바꿈: 이 PDF 턴은 기록에 남지 않는다
  assert.notEqual((await g.apply(req(2), {}, "A", { pdf: true })).at(-1).content, "PDF됨", "기록에 없던 PDF 턴 다음엔 글"); t += 60e3;
  assert.notEqual((await g.apply(req(3), {}, "B 새 채팅", { pdf: true })).at(-1).content, "PDF됨", "새 채팅도 확인 전엔 글");
});

// 12-09 신고 #124·#131: 리스가 응답 메시지에 적는 모델(generationInfo.model)로 플러그인 프로바이더를 알아본다
import { parseGenModel, msgModelOf } from "../src/engine/gemtail.js";
test("메시지 모델 이름: 유미·컵케이크·리스 직결", () => {
  assert.deepEqual(parseGenModel("pluginmodel:::[PM] gemini-3.8-flash (Vertex AI 서울)"), { raw: "pluginmodel:::[PM] gemini-3.8-flash (Vertex AI 서울)", plugin: true, model: "gemini-3.8-flash" });
  assert.equal(parseGenModel("🧁 [Gemini] gemini-3-pro-preview").model, "gemini-3-pro-preview"); assert.equal(parseGenModel("🧁 [Gemini] gemini-3-pro-preview").plugin, true);
  assert.deepEqual(parseGenModel("gemini-3.8-flash"), { raw: "gemini-3.8-flash", plugin: false, model: "gemini-3.8-flash" });
  assert.equal(parseGenModel("openrouter").model, "");
  assert.equal(msgModelOf({ message: [{ role: "char", generationInfo: { model: "gemini-2.5-pro" } }, { role: "user", data: "x" }] })?.model, "gemini-2.5-pro", "마지막 응답 것");
  assert.equal(msgModelOf({ message: [{ role: "char", data: "첫 인사" }] }), null, "적힌 게 없으면 null");
});
test("마지막 응답이 플러그인 프로바이더로 만들어진 채팅은 PDF를 붙이지 않는다", async () => {
  let t = 1e6; const logs = [];
  const pdfMaker = { convert: async (m) => ({ messages: [...m, U("PDF됨")], info: { used: 1 } }) };
  const g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice() }, { now: () => t, pdfMaker });
  const req = (n) => insertBlock([S("본문"), ...chat(4, 10), U(`마지막 말 ${n} 오늘은 어디 갈까`)], MEM, "end");
  await g.apply(req(0), {}, "A", { pdf: true });
  logs.unshift({ url: G3, body: JSON.stringify({ contents: req(0), generationConfig: {} }), response: "", timestamp: t + 5 }); t += 60e3;   // 예전엔 리스 직결로 확인됨
  const yumi = { message: [{ role: "char", data: "답", generationInfo: { model: "pluginmodel:::[PM] gemini-3.8-flash (Vertex AI)" } }] };
  assert.notEqual((await g.apply(req(1), yumi, "A", { pdf: true })).at(-1).content, "PDF됨", "유미로 만든 응답이 있으면 PDF 없음");
  const direct = { message: [{ role: "char", data: "답", generationInfo: { model: "gemini-3.8-flash" } }] };
  t += 60e3; assert.equal((await g.apply(req(2), direct, "B", { pdf: true })).at(-1).content, "PDF됨", "리스 직결 Gemini 3이면 첫 턴부터 PDF");
});
test("프로바이더 플러그인이 켜져 있으면 확인 전 새 채팅엔 PDF를 붙이지 않는다", async () => {
  let t = 1e6; const logs = [];
  const pdfMaker = { convert: async (m) => ({ messages: [...m, U("PDF됨")], info: { used: 1 } }) };
  const g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice(), getDatabase: async () => ({ plugins: [{ name: "provider-manager", displayName: "Yumi Provider Manager v1.21.0", enabled: true }] }) }, { now: () => t, pdfMaker });
  const req = (n) => insertBlock([S("본문"), ...chat(4, 10), U(`마지막 말 ${n} 오늘은 어디 갈까`)], MEM, "end");
  await g.apply(req(0), {}, "A", { pdf: true });
  logs.unshift({ url: G3, body: JSON.stringify({ contents: req(0), generationConfig: {} }), response: "", timestamp: t + 5 }); t += 60e3;
  await g.apply(req(1), {}, "A", { pdf: true }); t += 60e3;
  assert.notEqual((await g.apply(req(2), {}, "새 채팅", { pdf: true })).at(-1).content, "PDF됨");
});
