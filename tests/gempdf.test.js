import test from "node:test";
import assert from "node:assert/strict";
import { isGem3, planBundles, applyBundles, buildTextPdf, toBase64, serialize, PDF_MARK, plainChat } from "../src/engine/gempdf.js";
import { createGemPdf } from "../src/data/gempdf.js";
import { createGemTail } from "../src/data/gemtail.js";
import { insertBlock } from "../src/engine/memoryinject.js";

const S = (c) => ({ role: "system", content: c }), U = (c) => ({ role: "user", content: c }), A = (c) => ({ role: "assistant", content: c });
const chat = (n, len = 1000) => Array.from({ length: n }, (_, i) => [U(`유저${i} ` + "가".repeat(len)), A(`답${i} ` + "나".repeat(len))]).flat();

test("Gemini 3 판정: 3.x만, 2.5·4(내부 이름 포함)·다른 모델은 아님", () => {
  for (const m of ["gemini-3.8-flash", "google/gemini-3.1-pro-preview", "gemini-3-flash", "gemini-3.5-flash-lite", "models/gemini-3.6-flash"]) assert.ok(isGem3(m), m);
  for (const m of ["gemini-2.5-pro", "gemini-4-hydrogen", "google/gemini-4-neon", "gemini-30", "gpt-5", "", "claude-opus-5", "gemma-3-27b"]) assert.ok(!isGem3(m), m);
});

test("묶음: 앞에서부터 닫히고, 최근 칸·마지막 내 말은 글 그대로", () => {
  const msgs = [S("본문"), ...chat(20), U("끝")], b = planBundles(msgs, { bundleChars: 5000, keepTail: 6 });
  assert.ok(b.length >= 3);
  assert.equal(b[0].from, 1); for (let i = 1; i < b.length; i++) assert.equal(b[i].from, b[i - 1].to + 1, "이어진다");
  assert.ok(b.at(-1).to < msgs.length - 6);
  for (const x of b) assert.ok(x.text.length >= 5000 && x.text.includes("<user>") && x.text.includes("<char>"));
});

test("턴이 늘어도 닫힌 묶음은 그대로(같은 열쇠·같은 자리) — 캐시 앞부분 유지", () => {
  const one = planBundles([S("본문"), ...chat(12), U("끝")], { bundleChars: 5000 }), two = planBundles([S("본문"), ...chat(16), U("끝")], { bundleChars: 5000 });
  assert.ok(two.length > one.length);
  one.forEach((b, i) => { assert.equal(two[i].key, b.key); assert.equal(two[i].from, b.from); assert.equal(two[i].to, b.to); });
});

test("Dusk 글·그림·system이 끼면 그 자리에서 줄기가 끊기고, 줄기마다 따로 묶는다", () => {
  const msgs = [S("본문"), ...chat(6), S("<중간 지시>"), U("[Dusk Memory] x"), ...chat(6), U("끝")], b = planBundles(msgs, { bundleChars: 3000, keepTail: 2 });
  for (const x of b) for (let i = x.from; i <= x.to; i++) assert.ok(plainChat(msgs[i]), `칸 ${i}`);
  assert.ok(b.some((x) => x.from > 13));
  assert.ok(!plainChat({ role: "user", content: "그림", multimodals: [{ type: "image" }] }));
});

test("PDF로 바꾼 사본: 묶음 자리에 user 한 칸(라벨+PDF 첨부), 원본은 그대로, 없는 PDF는 글로", () => {
  const msgs = [S("본문"), ...chat(10), U("끝")], before = JSON.stringify(msgs), b = planBundles(msgs, { bundleChars: 5000 });
  const r = applyBundles(msgs, b, new Map([[b[0].key, "QUJD"]]));
  assert.equal(JSON.stringify(msgs), before); assert.equal(r.used, 1);
  const pdf = r.messages[1]; assert.equal(pdf.role, "user"); assert.ok(pdf.content.startsWith(PDF_MARK) && pdf.content.includes(b[0].key));
  assert.equal(pdf.multimodals[0].base64, "data:application/pdf;base64,QUJD"); assert.equal(pdf.multimodals[0].type, "image");
  assert.equal(r.messages.length, msgs.length - (b[0].to - b[0].from)); assert.equal(r.messages[2], msgs[b[0].to + 1]);
  assert.equal(applyBundles(msgs, b, new Map()).messages, msgs);
});

test("글자 층 PDF: 같은 글이면 같은 바이트, xref 위치가 맞고, 글꼴 없이 글자표(ToUnicode)로 한글·이모지·줄바꿈을 되돌린다", () => {
  const text = "<user>\n안녕 😀 abc\n\n</user>\n" + "가".repeat(700);
  const a = buildTextPdf(text), b = buildTextPdf(text), s = Buffer.from(a.bytes).toString("latin1");
  assert.deepEqual(a.bytes, b.bytes); assert.equal(toBase64(a.bytes), Buffer.from(a.bytes).toString("base64"));
  assert.ok(s.startsWith("%PDF-1.7")); assert.ok(s.endsWith("%%EOF\n")); assert.match(s, /\/ToUnicode 6 0 R/); assert.ok(!/FontFile|\/Image/.test(s), "글꼴·그림 없음");
  const start = Number(s.match(/startxref\n(\d+)/)[1]); assert.ok(s.slice(start).startsWith("xref"));
  [...s.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].forEach((m, i) => assert.ok(s.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`), `obj ${i + 1}`));
  const map = new Map([...s.matchAll(/<([0-9A-F]{4})> <([0-9A-F]+)>/g)].map((m) => [m[1], String.fromCharCode(...m[2].match(/.{4}/g).map((h) => parseInt(h, 16)))]));
  const lines = [...s.matchAll(/<([0-9A-F]*)> Tj/g)].map((m) => (m[1].match(/.{4}/g) ?? []).map((h) => map.get(h)).join(""));
  assert.deepEqual(lines.slice(0, 4), ["<user>", "안녕 😀 abc", "", "</user>"]); assert.equal(lines.slice(4).join(""), "가".repeat(700)); assert.ok(lines.length > 5, "긴 줄은 쪽 폭에서 끊김");
  assert.equal(a.pages, 1); assert.ok(buildTextPdf("가".repeat(300000)).pages >= 2);
  for (const m of s.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) { const st = m.index + m[0].length; assert.ok(s.slice(st + Number(m[1])).startsWith("\nendstream"), "Length"); }
});
test("묶음 하나(1만 2천 자)는 한 쪽", () => { const b = planBundles([S("본문"), ...chat(20), U("끝")]); assert.ok(b.length >= 2); assert.equal(buildTextPdf(b[0].text).pages, 1); });
test("변환 런타임: 같은 묶음은 기억해 두고 같은 base64, 정보에 쪽·글 토큰", async () => {
  const g = createGemPdf(), msgs = [S("본문"), ...chat(30), U("끝")], a = await g.convert(msgs), b = await g.convert(msgs);
  assert.ok(a.info.used >= 2); assert.equal(a.info.pages, a.info.used); assert.ok(a.info.textTok > 10000);
  assert.equal(JSON.stringify(a.messages), JSON.stringify(b.messages)); assert.equal(g.size(), a.info.bundles);
});
test("serialize: 역할 표시", () => { assert.equal(serialize([U("a"), A("b")]), "<user>\na\n</user>\n<char>\nb\n</char>"); });

// 캐시 맞춤 연결: 토글이 켜지고 기록이 Gemini 3(원래 Gemini 요청 모양)일 때만 바꾼다
const MEM = "[Dusk Memory]\n기억", G3 = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:streamGenerateContent";
function host(url) {
  const h = { t: 1e6, sent: [], calls: 0 };
  const pdfMaker = { convert: async (m) => { h.calls++; return { messages: [...m, U("PDF됨")], info: { used: 1 } }; } };
  h.g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => h.sent.slice() }, { now: () => h.t, pdfMaker });
  h.turn = async (pdf) => { const req = insertBlock([S("본문"), ...chat(4, 10), U("끝")], MEM, "end"), out = await h.g.apply(req, {}, "c", { pdf }); h.sent.unshift({ url, body: JSON.stringify({ contents: out, generationConfig: {} }), response: '{"promptTokenCount":100,"cachedContentTokenCount":80}', timestamp: h.t + 10 }); h.t += 60e3; await new Promise((r) => setTimeout(r, 1)); return out; };
  return h;
}
test("토글 켬 + Gemini 3 → PDF 사본, 토글 끔이면 그대로", async () => {
  const h = host(G3); await h.turn(true); await h.turn(true); const on = await h.turn(true);
  assert.equal(on.at(-1).content, "PDF됨"); const before = h.calls; const off = await h.turn(false); assert.notEqual(off.at(-1).content, "PDF됨"); assert.equal(h.calls, before);
});
test("Gemini 4·2.5에는 바꾸지 않는다", async () => {
  for (const m of ["gemini-4-hydrogen", "gemini-2.5-pro"]) { const h = host(G3.replace("gemini-3.8-flash", m)); for (let i = 0; i < 3; i++) { const out = await h.turn(true); assert.notEqual(out.at(-1).content, "PDF됨", m); } assert.equal(h.calls, 0); }
});
test("PDF를 붙였는데 실제 본문에 없으면 그 채팅은 끈다", async () => {
  const h = host(G3); await h.turn(true); await h.turn(true); await h.turn(true); assert.ok(h.calls >= 1);
  // 마지막 기록 본문엔 application/pdf가 없다(가짜 변환은 글만 붙임) → 읽고 나면 꺼진다
  await h.g.read("c", h.t - 60e3); const n = h.calls; await h.turn(true); assert.equal(h.calls, n);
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
  const pdf = { bundles: 3, pages: 12, textTok: 20000, docTok: 6720, saved: 0.0133 };
  assert.equal(pdfPageTok(pdf), 6720); assert.equal(pdfSavedTok(pdf), 13280); assert.equal(pdfPageTok({ pages: 2 }), 1120);
  const r = { id: "x1", at: 1, n: 3, input: 9000, cached: 6000, out: 300, pdf, price: { total: 0.01, input: 0.008, output: 0.002, saved: 0.001, model: "google/gemini-3.8-flash" } };
  const html = cacheInner(r, null); assert.ok(html.includes("📄 PDF 12쪽") && html.includes("PDF 모드") && html.includes("실제 입력 토큰"));
  assert.ok(costLines(r).some((l) => l.startsWith("PDF 모드") && l.includes("12쪽")));
  assert.ok(!cacheInner({ ...r, pdf: undefined }, null).includes("PDF 모드"));
});
test("첫 요청부터: 최근에 확인한 모델이 Gemini 3이면 새 채팅 첫 요청도 PDF(캐시 맞춤 순서는 판정 뒤)", async () => {
  const kv = new Map(), t = { v: 1e6 }, logs = [];
  const pdfMaker = { convert: async (m) => ({ messages: [...m, U("PDF됨")], info: { used: 1 } }) };
  const mk = () => createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice(), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } }, { now: () => t.v, pdfMaker });
  const req = () => insertBlock([S("본문"), ...chat(4, 10), U("끝")], MEM, "end");
  const a = mk(); assert.notEqual((await a.apply(req(), {}, "c", { pdf: true })).at(-1).content, "PDF됨", "아무것도 모를 땐 그대로");
  logs.unshift({ url: G3, body: JSON.stringify({ contents: req(), generationConfig: {} }), response: "", timestamp: t.v + 5 }); t.v += 60e3;
  await a.apply(req(), {}, "c", { pdf: true }); await new Promise((r) => setTimeout(r, 5));
  assert.equal((await a.apply(req(), {}, "새 채팅", { pdf: true })).at(-1).content, "PDF됨", "같은 인스턴스 새 채팅");
  const b = mk(); assert.equal((await b.apply(req(), {}, "또 새 채팅", { pdf: true })).at(-1).content, "PDF됨", "새로고침 뒤 새 채팅 첫 요청");
  t.v += 13 * 3600e3; assert.notEqual((await mk().apply(req(), {}, "오래 뒤", { pdf: true })).at(-1).content, "PDF됨", "12시간 넘으면 미리 보지 않음");
});
