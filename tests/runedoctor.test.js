// 12-10 루네 점검: 요약·답 읽기·동작 검증·적용·되돌리기
import test from "node:test";
import assert from "node:assert/strict";
import { buildSnapshot, parseDoctor, checkAction, loreToggle, regexToggle, describeAction, REGEX_OFF } from "../src/engine/runedoctor.js";
import { createRuneDoctor, requestCells } from "../src/data/runedoctor.js";

const char = () => ({ chaId: "c1", name: "미나", desc: "설명", firstMessage: "안녕", globalLore: [{ comment: "날씨", key: "비,눈", secondkey: "", content: "날씨 설명 sk-abcdefghijklmnopqrstuvwxyz", alwaysActive: false, insertorder: 100, mode: "normal", selective: false }],
  customscript: [{ comment: "상태창 지우기", in: "<status>.*?</status>", out: "", type: "editrequest" }], modules: [] });
const chat = () => ({ id: "t1", name: "채팅", message: [{ role: "user", data: "안녕" }, { role: "char", data: "응", generationInfo: { model: "custom-gemini-3-pro", inputTokens: 50000, maxContext: 128000 } }], localLore: [], modules: [] });

test("요약: 번호표·키 가리기·고칠 수 없는 것 안내", () => {
  const s = buildSnapshot({ char: char(), chat: chat(), db: { temperature: 80, maxContext: 128000, maxResponse: 4000 }, modules: [{ id: "m1", name: "모듈", lorebook: [{ comment: "a", key: "k", content: "x" }], regex: [] }], enabledModules: ["m1"], dusk: { settings: { inject: { position: "end" }, cache: { fit: true } } }, gen: [{ at: 1, model: "custom-gemini-3-pro" }] });
  assert.equal(s.refs.L1.kind, "lore"); assert.equal(s.refs.R1.kind, "regex"); assert.equal(s.refs.M1.kind, "module");
  assert.ok(!s.text.includes("sk-abcdefghij"), "키는 가림"); assert.match(s.text, /플러그인이 볼 수 없음/); assert.match(s.text, /cache\.fit = true/);
});
test("답 읽기: 허용된 동작만 남기고 나머지는 이유와 함께 버린다", () => {
  const { refs } = buildSnapshot({ char: char(), chat: chat() });
  const r = parseDoctor("```json\n" + JSON.stringify({ summary: "요약", causes: [{ text: "원인", sure: "high" }], actions: [
    { type: "lore", id: "L1", op: "off", why: "w" }, { type: "dusk", path: "cache.fit", value: true }, { type: "dusk", path: "settings.backend", value: "off" },
    { type: "lore", id: "L9", op: "off" }, { type: "lore", id: "L1", op: "set", field: "content", value: "바꿈" }, { type: "risu", key: "maxContext", value: 64000 }] , manual: ["프리셋에서 …"], report: false }) + "\n```", refs);
  assert.deepEqual(r.actions.map((a) => `${a.type}:${a.id ?? a.path ?? a.key}`), ["lore:L1", "dusk:cache.fit", "risu:maxContext"]);
  assert.equal(r.dropped.length, 3, "고칠 수 없는 설정·없는 번호·글 내용 바꾸기는 버림");
  assert.equal(checkAction({ type: "module", id: "L1", op: "off", scope: "chat" }, refs).ok, false);
});
test("로어북 끄기·켜기는 원래대로 돌아온다(enabled 칸이 없는 리스에서도 키를 비워 끔)", () => {
  const e = { comment: "c", key: "a,b", secondkey: "x", content: "본문", alwaysActive: true, mode: "constant", insertorder: 5 };
  const off = loreToggle(e, false); assert.equal(off.enabled, false); assert.equal(off.key, ""); assert.equal(off.alwaysActive, false); assert.equal(off.mode, "normal");
  assert.deepEqual(loreToggle(off, true), e);
  const s = { comment: "r", in: "x", out: "y", type: "editoutput" }; const so = regexToggle(s, false); assert.equal(so.type, REGEX_OFF + "editoutput"); assert.deepEqual(regexToggle(so, true), s);
  assert.match(describeAction({ type: "lore", id: "L1", op: "off" }, {}, { L1: "'날씨'(캐릭터)" }), /'날씨'.*끄기/);
});
test("요청 본문 칸 읽기(OpenAI·Gemini)", () => {
  assert.deepEqual(requestCells(JSON.stringify({ messages: [{ role: "system", content: "s" }, { role: "user", content: "u" }] })).map((c) => c.role), ["system", "user"]);
  assert.deepEqual(requestCells({ systemInstruction: { parts: [{ text: "S" }] }, contents: [{ role: "user", parts: [{ text: "u" }] }] }).map((c) => c.role), ["system(지시)", "user"]);
});
test("점검 → 적용 → 되돌리기, 그사이 항목이 바뀌면 적용하지 않는다", async () => {
  let ch = char(); const ct = chat(), kv = new Map(); let db = { temperature: 80, maxContext: 128000, maxResponse: 4000, modules: [], enabledModules: [], plugins: [], personas: [] };
  const api = { getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => JSON.parse(JSON.stringify(ch)), getChatFromIndex: async () => JSON.parse(JSON.stringify(ct)),
    setCharacterToIndex: async (i, c) => { ch = c; }, setChatToIndex: async () => {}, getDatabase: async (keys) => Object.fromEntries((keys ?? Object.keys(db)).map((k) => [k, db[k]])), setDatabaseLite: async (o) => { db = { ...db, ...o }; },
    getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } };
  const run = async () => JSON.stringify({ summary: "날씨 로어북이 매 턴 바뀌어요", causes: [], actions: [{ type: "lore", id: "L1", op: "off", why: "끄면 앞부분이 안 바뀜" }, { type: "risu", key: "maxContext", value: 64000, why: "w" }], manual: [] });
  const doc = createRuneDoctor(api, { run });
  const res = await doc.diagnose({ question: "캐시가 안 돼요", focus: "cache" });
  assert.equal(res.cards.length, 2); assert.match(res.cards[0].text, /'날씨'.*끄기/);
  await doc.apply(res.cards[0]); assert.equal(ch.globalLore[0].enabled, false); assert.equal(ch.globalLore[0].key, "");
  await doc.apply(res.cards[1]); assert.equal(db.maxContext, 64000);
  assert.equal((await doc.history()).length, 2);
  await doc.undo(); assert.equal(db.maxContext, 128000, "최근 것부터 되돌림");
  await doc.undo(); assert.equal(ch.globalLore[0].key, "비,눈"); assert.equal("enabled" in ch.globalLore[0], false);
  // 점검 뒤 항목 글이 바뀌면 적용 거부
  const res2 = await doc.diagnose({ question: "다시" }); ch.globalLore[0].content = "사용자가 고친 글";
  await assert.rejects(() => doc.apply(res2.cards[0]), /바뀌었어요/);
});
import { DUSK_SETTINGS } from "../src/engine/runedoctor.js";
import fs from "node:fs";
test("장기기억 연결 모듈의 허용 설정 목록이 본체 목록과 같다(본체 모듈을 가져오지 않으므로 따로 맞춘다)", () => {
  const src = fs.readFileSync(new URL("../src/data/runedoctorextra.js", import.meta.url), "utf8"), list = [...src.matchAll(/"((?:cache|inject)\.[A-Za-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(list)].sort(), Object.keys(DUSK_SETTINGS).sort());
  assert.ok(!/from "\.\.\/engine\/runedoctor\.js"/.test(src));
});
import { cacheDiagOf } from "../src/data/cacheview.js";
import { createDoctorExtra } from "../src/data/runedoctorextra.js";
import { doctorMessages } from "../src/engine/runedoctor.js";
test("12-10 신고 #147: 앞부분이 이어졌는데 캐시 0이면 '업체 쪽' 판정을 루네에게 넘기고, 지침은 그때 설정 고치기를 막는다", async () => {
  const d = { diff: { ratio: 1, tokRatio: 0.98, sysSame: true, cfgSame: true, msgs: [75, 77], where: "" }, info: { host: "api.individual.githubcopilot.com" } };
  const recs = [5, 6].map((n) => ({ id: "r" + n, at: 1e6 + n, n, model: "gemini-4-carbon", input: 19000, cached: 0, gap: 70e3 }));
  const o = cacheDiagOf(recs[0], d); assert.equal(o.verdict, "model"); assert.match(o.why, /서버 쪽/);
  const keep = globalThis.__duskCacheDiag; globalThis.__duskCacheDiag = () => recs.map((r) => cacheDiagOf(r, d));
  try {
    const ex = createDoctorExtra({ getCurrentCharacterIndex: async () => -1, pluginStorage: { getItem: async () => null } }, { store: { getIndex: async () => ({ settings: {} }) } }, null);
    const x = await ex.get(); assert.ok(x.other.some((l) => /업체·서버 쪽/.test(l)), x.other.join("\n")); assert.match(x.extra["최근 캐시 기록(⚡ 상자)"][0], /판정 model/);
  } finally { globalThis.__duskCacheDiag = keep; }
  const sys = doctorMessages("요약", { focus: "cache" })[0].content; assert.match(sys, /판정이 model/); assert.match(sys, /sure를 high로 하지 마/);
});

// 12-15 신고 #202: 캐릭터·채팅에 연결돼 켜진 모듈을 '전체'만 끄는 제안은 받지 않는다(그대로 켜져 있다)
import { checkAction as checkAction1215 } from "../src/engine/runedoctor.js";
test("바인딩으로도 켜진 모듈은 한 범위만 끄는 제안을 막는다", () => {
  const refs = { M1: { kind: "module", moduleId: "m", on: ["global", "character"] }, M2: { kind: "module", moduleId: "n", on: ["global"] } };
  assert.equal(checkAction1215({ type: "module", id: "M1", op: "off", scope: "global" }, refs).ok, false);
  assert.match(checkAction1215({ type: "module", id: "M1", op: "off", scope: "global" }, refs).why, /캐릭터 연결/);
  assert.equal(checkAction1215({ type: "module", id: "M2", op: "off", scope: "chat" }, refs).ok, false, "켜져 있지 않은 범위");
  assert.equal(checkAction1215({ type: "module", id: "M2", op: "off", scope: "global" }, refs).ok, true);
  assert.equal(checkAction1215({ type: "module", id: "M1", op: "on", scope: "chat" }, refs).ok, true, "켜기는 그대로");
});
