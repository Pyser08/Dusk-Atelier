// 12-15 요청 정규식이 로어북 속 작업 노트 태그 글자까지 잘라 내면 원래 로어북 글로 되돌린다(대화 말은 그대로)
import test from "node:test";
import assert from "node:assert/strict";
import { restoreCuts } from "../src/engine/loreguard.js";
// 실제 받은 정규식(📜: 작업 노트 제거, editprocess)
const RX = /<(?:prewriting|reason(?:ing)?|thoughts?)\b[^>]*>[\s\S]*?(?:<\/(?:prewriting|reason(?:ing)?|thoughts?)\s*>|$)\r?\n*/g;
const cut = (l) => l.map((m) => ({ ...m, content: m.content.replace(RX, "") }));
const A = "# 출력 형식\n1. 먼저 <prewriting> 태그 안에 이번 장면 계획을 쓴다.\n2. 본문은 한국어로 2000자.\n# 금지\n- 사용자 대사를 쓰지 않는다";
const B = "계획을 다 쓰면 </prewriting> 로 닫고 본문을 시작한다.\n# 문체\n- 섬세하게, 감각 묘사 위주";
const EX = "형식 예시를 따른다:\n<prewriting>\n장면 계획 한 줄\n</prewriting>\n본문은 그 아래에 쓴다.\n# 길이\n- 1500자 이상";
const chat = [{ role: "user", content: "안녕 <thoughts>속마음</thoughts> 반가워", memo: "u1" }, { role: "assistant", content: "<prewriting>\n노트\n</prewriting>\n본문 응답", memo: "a1" }];

test("다른 칸: 여는 태그만 든 로어북은 끝까지 잘린 것을, 예시가 든 로어북은 가운데 잘린 것을 되돌린다", () => {
  const orig = [{ role: "system", content: "프리셋 머리" }, { role: "system", content: A }, { role: "system", content: B }, { role: "system", content: EX }, ...chat];
  const r = restoreCuts(cut(orig), [{ text: A, name: "A" }, { text: B, name: "B" }, { text: EX, name: "EX" }]);
  assert.equal(r.messages[1].content, A); assert.equal(r.messages[2].content, B); assert.equal(r.messages[3].content, EX);
  assert.equal(r.messages[5].content, "본문 응답", "AI 응답 속 작업 노트는 그대로 지워짐"); assert.equal(r.messages[4].content, "안녕  반가워");
  assert.deepEqual(r.fixed.map((f) => f.how).sort(), ["end", "inside"]);
});

test("같은 칸: A의 여는 태그부터 B의 닫는 태그까지 지워진 것을 A·B로 되돌린다", () => {
  const orig = [{ role: "system", content: `프롬프트 앞\n\n${A}\n\n${B}\n\n끝 지시` }, ...chat];
  const c = cut(orig); assert.ok(!c[0].content.includes("2000자"));
  const r = restoreCuts(c, [{ text: A, name: "A" }, { text: B, name: "B" }]);
  assert.ok(r.messages[0].content.includes(A) && r.messages[0].content.includes(B) && r.messages[0].content.includes("끝 지시"), r.messages[0].content);
});

test("안 잘렸거나 원본과 다르면 손대지 않는다", () => {
  const orig = [{ role: "system", content: "그냥 지시문입니다. 태그 없음." }, ...chat];
  const r = restoreCuts(orig, [{ text: A, name: "A" }]); assert.equal(r.messages, orig); assert.equal(r.fixed.length, 0);
  const other = [{ role: "system", content: "# 출력 형식\n1. 먼저 다른 글" }];
  assert.equal(restoreCuts(other, [{ text: A, name: "A" }]).fixed.length, 0);
});

// 장기기억 훅 끝까지: 봇 로어북(토글 CBS)이 정규식에 잘린 요청 → 지금 토글 값으로 계산한 글로 되돌림
import { createMemoryInjector } from "../src/data/memoryinject.js";
import { createMemoryStore } from "../src/data/memorystore.js";
test("훅 끝까지: 토글로 갈리는 로어북도 지금 토글 값 그대로 되돌리고, 무작위가 든 로어북은 건드리지 않는다", async () => {
  const LORE = "# 출력 형식\n이번 응답은 {{#when::{{equal::{{getglobalvar::toggle_note}}::1}}}}먼저 <prewriting> 태그에 {{user}}의 계획을 쓴다.\n{{/when}}{{#when::{{not::{{equal::{{getglobalvar::toggle_note}}::1}}}}}}바로 본문을 쓴다.\n{{/when}}# 금지\n- 대사 대신 쓰지 않기";
  const RAND = "무작위 {{random::가::나}} 앞글 <thoughts> 뒤글 지시";
  const kv = new Map(), chat = { id: "t", message: [{ role: "user", data: "안녕", chatId: "u1" }], localLore: [] }, char = { chaId: "c", name: "미나", globalLore: [{ key: "형식", comment: "형식 로어", content: LORE }, { key: "r", comment: "무작위", content: RAND }] }; let rep = null;
  const api = { getDatabase: async (k) => ({ plugins: [], globalChatVariables: { toggle_note: "1" }, username: "유리아", personas: [{ name: "유리아" }], modules: [], enabledModules: [] }), requestPluginPermission: async () => true, getFetchLogs: async () => [],
    pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v), removeItem: async (k) => void kv.delete(k) },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => char, getChatFromIndex: async () => chat, addRisuReplacer: async (n, f) => { rep = f; } };
  const store = createMemoryStore(api), inj = createMemoryInjector(api, { store, log: () => {} }); await inj.start();
  const RX = /<(?:prewriting|reason(?:ing)?|thoughts?)\b[^>]*>[\s\S]*?(?:<\/(?:prewriting|reason(?:ing)?|thoughts?)\s*>|$)\r?\n*/g;
  const rendered = "# 출력 형식\n이번 응답은 먼저 <prewriting> 태그에 유리아의 계획을 쓴다.# 금지\n- 대사 대신 쓰지 않기";   // 리스처럼 블록 안 끝 줄바꿈은 빠진다
  const randR = "무작위 가 앞글 <thoughts> 뒤글 지시";
  const req = [{ role: "system", content: rendered.replace(RX, "") }, { role: "system", content: randR.replace(RX, "") }, { role: "user", content: "안녕", memo: "u1" }];
  const out = await rep(req, "model");
  assert.ok(out.some((m) => m.content === rendered), JSON.stringify(out.map((m) => m.content)));
  assert.ok(out.some((m) => m.content === "무작위 가 앞글"), "무작위 로어북은 그대로(되돌리지 않음)");
});
