// v1.6.4 4단계 — 턴 흐름 시험: 가짜 리스 api + 가짜 모델로 "요청 직전 → 응답 뒤 기록하기"를 실제 리수폿 컨트롤러째 돌린다.
// 예제는 블루 아카이브(샬레 예산 회의): 유우카·호시노·노아.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createMemory } from "../src/data/memory.js";
import { createMemoryStoreV3 } from "../src/data/memorystore3.js";
import { personKey } from "../src/data/memorystore.js";
import { createPotStorage, scopeIdsOf } from "../src/data/potstorage.js";
import { stageOf, promptKeysOf } from "../src/data/memoryturn.js";
import { SECTION_MARK } from "../src/engine/duskwriter.js";
import { setReplyWaitMs } from "../src/data/genstate.js";
setReplyWaitMs(0);   // 신고 #307 대기(본 답변 첫 출력)는 tests/memoryrunner.test.js에서 따로 본다
const legacy = (st) => { st.updateIndex((i) => { i.settings.staged = false; }); return st; };   // 이 시험은 한 번 호출(예전 방식)을 전제로 한다

const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await wait(15); } return false; };

// 장면 대본: 문자열 표식 [T1]… 이 AI 글에 들어 있고, 가짜 모델이 그 표식을 보고 답한다.
const PAD = " 샬레 사무실에는 비 오는 소리가 낮게 깔려 있었고, 서류 넘기는 소리만이 이어졌다. 선생님은 조용히 상황을 지켜보았다.";
const SCRIPT = {
  T1: { text: "[T1] 유우카가 예산 장부에서 누락된 항목을 발견하고 호시노에게는 말하지 않기로 결심했다." + PAD, doc: { key: "yuuka", title: "하야세 유우카", aliases: ["유우카"], text: "밀레니엄 세미나 회계. 샬레 예산 장부의 누락을 발견함." },
    dusk: { people: [{ name: "하야세 유우카", act: "장부 누락을 발견하고 호시노에게 말하지 않기로 함", p: 3, s: 3, r: 2, know: ["유우카"] }], scene: { sum: "비 오는 샬레, 예산 회의", facts: ["장부 누락"], place: "샬레", who: ["유우카", "선생님"], changed: true },
      open: { add: [{ text: "장부 누락의 진짜 원인", kind: "question", who: ["유우카"] }], close: [] } } },
  T2: { text: "[T2] 호시노는 옥상에서 낮잠을 자다 선생님의 발소리에 눈을 떴다." + PAD, doc: { key: "hoshino", title: "타카나시 호시노", aliases: ["호시노"], text: "아비도스 대책위원회 소속. 낮잠을 즐김." },
    dusk: { people: [{ name: "타카나시 호시노", act: "옥상에서 낮잠을 자다 깨어남", p: 1, s: 1, r: 1 }], scene: { sum: "옥상의 호시노", facts: [], place: "옥상", who: ["호시노", "선생님"], changed: true } } },
  T3: { text: "[T3] 유우카는 끝내 장부 이야기를 꺼내지 못하고 커피만 내려놓았다." + PAD, dusk: { people: [{ name: "하야세 유우카", act: "장부 이야기를 꺼내지 못하고 커피만 내려놓음", p: 1, s: 1, r: 1 }], scene: null } },
  T4: { text: "[T4] 노아가 조용히 문을 열고 들어와 유우카의 안색을 살폈다." + PAD, doc: { key: "noa", title: "이치죠 노아", aliases: ["노아"], text: "유우카의 동료. 눈치가 빠름." },
    dusk: { people: [{ name: "이치죠 노아", act: "유우카의 안색을 살피며 걱정함", p: 1, s: 2, r: 1 }], scene: { sum: "사무실에 노아가 합류", facts: [], place: "샬레", who: ["유우카", "노아"], changed: true }, rel: [{ from: "노아", to: "유우카", d: "걱정이 깊어짐", dir: "+" }] } },
  T5: { text: "[T5] 노아는 아무것도 묻지 않고 유우카 옆자리에 앉았다." + PAD, dusk: { people: [], scene: null } },
  T6: { text: "[T6] 호시노가 사무실에 들러 간식을 찾으며 서성였다." + PAD, dusk: { people: [{ name: "타카나시 호시노", act: "간식을 찾아 사무실을 서성임", p: 1, s: 1, r: 1 }], scene: { sum: "호시노가 사무실에 들름", facts: [], place: "샬레", who: ["호시노", "유우카"], changed: true } } },
  T7: { text: "[T7] 유우카는 장부를 서랍 깊숙이 넣고 열쇠를 잠갔다." + PAD, dusk: { people: [{ name: "하야세 유우카", act: "장부를 서랍에 넣고 잠금", p: 2, s: 2, r: 1, know: ["유우카", "노아"] }], scene: null } },
  T8: { text: "[T8] 비가 그치고 구름 사이로 저녁 빛이 스며들었다." + PAD, dusk: { people: [], scene: null } },
  T9: { text: "[T9] 노아가 유우카에게 차 한 잔을 건네며 말없이 곁을 지켰다." + PAD, dusk: { people: [{ name: "이치죠 노아", act: "유우카에게 차를 건네며 곁을 지킴", p: 1, s: 2, r: 1 }], scene: null } },
  T11: { text: "[T11] 유우카는 장부 누락을 발견했지만 끝내 입을 열지 못하고 커피만 내려놓았다." + PAD, doc: { key: "yuuka", title: "하야세 유우카", aliases: ["유우카"], text: "밀레니엄 세미나 회계. 샬레 예산 장부의 누락을 발견함." }, dusk: { people: [{ name: "하야세 유우카", act: "장부 누락을 알고도 말을 못 하고 커피만 내려놓음", p: 2, s: 2, r: 1 }], scene: null } },
  T10: { text: "[T10] 선생님이 유우카에게 내일 다시 이야기하자고 말했다." + PAD, dusk: { people: [{ name: "하야세 유우카", act: "선생님과 내일 이야기하기로 약속함", p: 2, s: 2, r: 1 }], scene: null, open: { add: [{ text: "선생님과 내일 장부 이야기를 하기로 함", kind: "promise", who: ["유우카", "선생님"] }], close: [] } } }
};

function harness({ model = {} } = {}) {
  const m = new Map(), hooks = {}, calls = [];
  const chat = { id: "t1", name: "예산 회의", message: [] };
  const character = { chaId: "ba", name: "샬레", chats: [chat] };
  const known = new Set(); // 이미 위키에 만든 문서
  const key = (prompt) => /\[T(\d+)\]/.exec(prompt.split("# Current Writer Run Data")[1] ?? prompt)?.[0]?.slice(1, -1);
  const api = {
    pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); }, keys: async () => [...m.keys()] },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacter: async () => character,
    getCharacterFromIndex: async () => character, getChatFromIndex: async () => chat, setChatToIndex: async (_c, _t, nc) => { Object.assign(chat, nc); },
    addRisuScriptHandler: async (n, f) => { hooks[n] = f; }, addRisuReplacer: async (n, f) => { hooks["r:" + n] = f; }, removeRisuReplacer: async (n, f) => { if (hooks["r:" + n] === f) delete hooks["r:" + n]; },
    addRisuChatListener: async (n, f) => { hooks["c:" + n] = f; }, removeRisuChatListener: async (n, f) => { if (hooks["c:" + n] === f) delete hooks["c:" + n]; },
    requestPluginPermission: async () => true,
    runLLMModel: async (opts) => {
      const prompt = opts.messages.map((x) => x.content).join("\n");
      const kind = /Writer output guide/.test(prompt) ? "writer" : /Router v1 Output Contract/.test(prompt) ? "router" : /Director/.test(prompt) && /"pass"|Director/.test(prompt) && !/private memory recorder/.test(prompt) ? "director" : /private memory recorder/.test(prompt) ? "dusk" : "other";
      const rec = { kind, prompt, turn: key(prompt) }; calls.push(rec);
      if (model[kind]) { const r = await model[kind](rec); if (r !== undefined) return r; }
      const s = SCRIPT[rec.turn];
      if (kind === "writer") {
        const ref = /"request_ref":"(req:[^"]+)"/.exec(prompt)[1], docs = [], run0 = prompt.split("# Current Writer Run Data")[1] ?? prompt;
        if (s?.doc && !run0.includes(`"title":"${s.doc.title}"`)) { docs.push({ document_ref: "new:" + s.doc.key, operation: "create", type: "character", title: s.doc.title, aliases_add: s.doc.aliases, aliases_remove: [], tags_add: [], tags_remove: [], event_context: null, entries: [{ operation: "upsert", entry_ref: null, slot_id: "core.identity", target_refs: [], context_key: null, label: "기본정보", assertion: "fact", text: s.doc.text, evidence_refs: ["source:rp"], links: [], reason: "RP에서 처음 등장한 인물" }] }); }
        // 계약대로: 검토 대상으로 준 기존 문서(doc:…)마다 "변화 없음"을 남긴다.
        const run = prompt.split("# Current Writer Run Data")[1] ?? prompt, refs = [...new Set([...run.matchAll(/"(doc:[a-z0-9]+)"/g)].map((x) => x[1]))];
        const issues = refs.map((r) => ({ code: "no_canonical_change", document_ref: r, detail: "변화 없음" }));
        if (!docs.length && !refs.length) issues.push({ code: "no_canonical_change", document_ref: null, detail: "변화 없음" });
        const body = { schema_version: 1, request_ref: ref, documents: docs, metric_ops: [], people_ops: [], issues };
        if (prompt.includes(SECTION_MARK) && s?.dusk) body.dusk = s.dusk;
        return JSON.stringify(body);
      }
      // 2.2.30 리수폿 기록 방식을 없앴다 → 기록은 늘 Dusk 기록기. 시험용 기본 답(SCRIPT의 장면·인물·새 문서)
      if (kind === "other" && /You (are the memory recorder|update the memory of)/.test(prompt)) {
        const t = /"newest":"\[(T\d+)\]/.exec(prompt)?.[1] ?? /\[(T\d+)\]/.exec(prompt)?.[1], sc = SCRIPT[t];
        if (/You are the memory recorder/.test(prompt)) {
          if (!sc) return "scene|조용한 사무실|샬레||no";
          const ppl = (sc.dusk?.people ?? []).map((x) => `who|${x.name}|${x.act}|${x.p ?? 1}`);
          if (sc.doc && !ppl.some((l) => l.startsWith(`who|${sc.doc.title}|`))) ppl.push(`who|${sc.doc.title}|${sc.doc.text.slice(0, 40)}|2`);
          if (sc.doc) ppl.push(`new|${sc.doc.title}|${sc.doc.text.slice(0, 60)}`);
          return [`scene|${sc.dusk?.scene?.sum ?? sc.text.slice(5, 40)}|${sc.dusk?.scene?.place ?? "샬레"}||${sc.doc ? "yes" : "no"}`, ...ppl].join("\n");
        }
        const line = (n) => (sc?.doc && n === sc.doc.title ? `id|${sc.doc.text}` : "none");
        if (/SEVERAL/.test(prompt)) return [...prompt.matchAll(/"name":"([^"]+)"/g)].map((m) => `@|${m[1]}\n${line(m[1])}`).join("\n");
        return line(/"focus":"([^"]+)"/.exec(prompt)?.[1]);
      }
      if (kind === "dusk") return JSON.stringify(SCRIPT[/\[T(\d+)\]/.exec(prompt)?.[0]?.slice(1, -1)]?.dusk ?? { people: [], scene: null });
      return "{}";
    }
  };
  const mem = createMemory(api, { potLibrary: LIB });
  mem.injector?.gemTail?.setFit?.(false);   // 12-10 #147: 캐시 맞춤은 판정 없이 토글만 → 이 시험은 기억 글 내용만 보므로 끈다
  const say = async (user, turnKey, { requestOnly = false } = {}) => {
    chat.message.push({ role: "user", data: user, chatId: "u" + chat.message.length });
    const req = [{ role: "system", content: "샬레 세계관" }, ...chat.message.slice(-7).map((x) => ({ role: x.role === "char" ? "assistant" : "user", content: x.data }))];  // 실제 리스 요청처럼 최근 대화가 같이 들어간다
    const out = await hooks["r:beforeRequest"](req, "model");
    if (requestOnly) return { out };
    const text = SCRIPT[turnKey].text, idx = chat.message.length;
    chat.message.push({ role: "char", data: text, chatId: "a" + idx });
    hooks["c:output"]?.({ characterIndex: 0, chatIndex: 0, messageIndex: idx, chat: structuredClone(chat), char: character });
    hooks.output?.(text);
    const done = await until(async () => mem.runner.session().tick?.at_msg === idx && mem.runner.session().tick?.result && !mem.flow.runtime()?.auto.scopeBusy("0:0") && !mem.flow.runtime()?.auto.processingKeys.size);
    assert.ok(done, `${turnKey} 처리가 끝나지 않음: ${JSON.stringify(mem.runner.session().tick)}`);
    return { out, idx };
  };
  const folder = () => mem.store.getFolder("ba", "t1");
  return { api, chat, hooks, calls, mem, say, folder, m };
}
const turnOn = async (h, mode = "fast") => {
  await h.mem.store.updateIndex((i) => { i.settings.flow.on = true; i.settings.recorder = h.recorder ?? "pot"; i.settings.flow.mode = mode; i.settings.edited = [...(i.settings.edited ?? []), "flow.mode"]; i.settings.confirm = "now"; i.settings.staged = false; i.settings.potStore = { ...i.settings.potStore, confirm: "now" }; i.settings.debounceSec = 0.05; i.settings.minChars = 10; });
  assert.equal(await h.mem.start(), "local");
  assert.equal(h.mem.flow.isOn(), true);
};
// 2.2.30: 리수폿 기록 방식(기록하기 호출에 Dusk 구획 합치기 등)을 없애며 그 길만 보던 시험 4개를 뺐다
const isRec = (c) => /You are the memory recorder/.test(c.prompt);   // 2.2.30: 기록하기 = Dusk 기록기 1단계 호출
const systemTexts = (out) => out.filter((x) => x.role === "system").map((x) => String(x.content));

test("흐름이 꺼져 있으면(기본) 기존 v1.6.2 경로 그대로: 훅 2개, 위키 없음", async () => {
  const h = harness();
  assert.equal(await h.mem.start(), "local");
  assert.equal(h.mem.flow.isOn(), false);
  assert.ok(h.hooks.output && h.hooks["r:beforeRequest"]);
  assert.equal(h.hooks["c:output"], undefined);
});

test("켜면 요청 직전 훅은 하나(이중 주입 방지)이고 출력 훅 두 개가 붙음", async () => {
  const h = harness(); await turnOn(h);
  assert.ok(h.hooks["r:beforeRequest"] && h.hooks["c:output"] && h.hooks.output);
  await h.mem.flow.stop();
  assert.equal(h.mem.flow.isOn(), false);
  assert.equal(h.hooks["c:output"], undefined, "리수폿 출력 훅이 내려감");
  assert.ok(h.hooks["r:beforeRequest"], "Dusk 주입 훅이 다시 올라감");
});

test("요청 직전: 위키 참고와 [Dusk Memory] 블록이 한 번씩, 고른 인물은 장면에 없어도 블록에 들어감", async () => {
  const h = harness(); await turnOn(h);
  for (let n = 1; n <= 5; n++) await h.say(`계속하자 (${n})`, "T" + n);
  const { out } = await h.say("유우카, 장부 얘기 좀 해 봐.", "T6", { requestOnly: true });
  const sys = systemTexts(out);
  assert.equal(sys.filter((t) => t.startsWith("[Dusk Memory")).length, 1, "Dusk 블록은 한 번만");
  assert.ok(sys.some((t) => /하야세 유우카/.test(t) && !t.startsWith("[Dusk Memory")), "위키 참고에 유우카가 들어감");
  const block = sys.find((t) => t.startsWith("[Dusk Memory"));
  assert.match(block, /- 하야세 유우카:/, "T5 장면(노아·유우카)과 별개로 고른 인물 기록이 블록에 있음");
  assert.ok(h.mem.flow.last().focus.includes("하야세 유우카"), "고른 인물에 유우카: " + h.mem.flow.last().focus);
});

test("리롤: 같은 자리의 응답이 바뀌면 Dusk 기록은 새 글 기준으로 교체되고 위키 문서는 중복되지 않음", async () => {
  const h = harness(); await turnOn(h);
  const { idx } = await h.say("시작", "T1");
  const before = await h.folder();
  assert.equal(before.people[personKey("하야세 유우카")].records.filter((r) => !r.orphan).length, 1);
  // 같은 위치에 다른 응답(리롤): T11 대본(같은 인물이 다시 등장)을 그 자리에 둔다
  const text = SCRIPT.T11.text; h.chat.message[idx] = { role: "char", data: text, chatId: "a-reroll" };
  h.hooks["c:output"]({ characterIndex: 0, chatIndex: 0, messageIndex: idx, chat: structuredClone(h.chat), char: h.api.getCharacter && { chaId: "ba", name: "샬레" } });
  h.hooks.output(text);
  assert.ok(await until(async () => (await h.folder()).cursor?.h !== before.cursor.h && !h.mem.flow.runtime().auto.scopeBusy("0:0") && !h.mem.flow.runtime().auto.processingKeys.size), "리롤 처리가 끝나지 않음");
  const after = await h.folder();
  const live = after.people[personKey("하야세 유우카")].records.filter((r) => !r.orphan);
  assert.equal(live.length, 1, "이전 응답의 기록은 고아로 밀려나고 새 기록 1개만 살아 있음");
  assert.match(live[0].act, /커피/);
  assert.equal(Object.keys(after.wiki.documents).length, 1, "위키 문서가 두 번 만들어지지 않음");
});

test("정확하게 모드: 응답 앞 호출은 정리 노트 한 번(관련 인물 찾기는 그 안의 pick으로)", async () => {
  const h = harness(); await turnOn(h);
  for (let n = 1; n <= 4; n++) await h.say(`계속하자 (${n})`, "T" + n);
  await h.mem.store.updateIndex((i) => { i.settings.flow.mode = "accurate"; i.settings.staged = false; });
  await h.mem.flow.apply();
  const before = h.calls.length;
  await h.say("유우카, 아까 그 장부 말이야.", "T5", { requestOnly: true });
  const req = h.calls.slice(before);
  assert.ok(!req.some((c) => c.kind === "router"), "12-11: 관련 인물 찾기 호출은 따로 없다");
  const dir = req.filter((c) => /You help direct the NEXT response/.test(c.prompt));   // 2.2.30: 정리 노트는 늘 Dusk 방향 호출
  assert.equal(dir.length, 1, "정리 노트 호출 한 번");
  // 2.2.30: Dusk 회상은 정리 노트 입력이 아니라 본편 요청의 [Dusk Memory] 블록으로 들어간다(위 ‘요청 직전’ 시험)
});

test("프롬프트 라이브러리 키·단계 이름 보조 함수", () => {
  assert.ok(promptKeysOf(LIB).length > 5);
  assert.equal(stageOf("Router"), "router");
  assert.equal(stageOf("Director pass 1"), "director");
  assert.equal(stageOf("Writer batch 1/1"), "writer");
  assert.equal(stageOf(""), "writer");
});

test("저장소 어댑터: 설정·카탈로그·위키는 Dusk v3 저장소로, 나머지는 pluginStorage로", async () => {
  const m = new Map();
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); }, keys: async () => [...m.keys()] } };
  const store = legacy(createMemoryStoreV3(api)), st = createPotStorage(api, store);
  assert.equal(await st.getItem("risupot.settings"), null);
  await st.setItem("risupot.settings", { schemaVersion: 9, revision: 3, settings: { a: 1 } });
  assert.equal((await store.getIndex()).pot.settings.revision, 3);
  await st.setItem("risupot.wiki.catalog.v1", { revision: 1, scopes: {} });
  assert.equal((await store.getIndex()).pot.catalog.revision, 1);
  const k = `risupot.wiki.v1:${encodeURIComponent("ba")}:${encodeURIComponent("t:1")}`;
  assert.deepEqual(scopeIdsOf(k), ["ba", "t:1"]);
  assert.equal(await st.getItem(k), null);
  await st.removeItem(k);
  assert.equal(await store.getFolder("ba", "t:1"), null, "없던 폴더를 지우려다 새로 만들지 않음");
  await st.setItem(k, { revision: 2, scope: { characterId: "ba", chatKey: "t:1", characterName: "샬레", chatName: "예산" }, documents: { a: { title: "x" } } });
  assert.equal((await store.getFolder("ba", "t:1")).botName, "샬레");
  assert.equal((await st.getItem(k)).revision, 2);
  assert.ok((await st.keys()).includes(k));
  await st.setItem("risupot.trace.x", { a: 1 });
  assert.deepEqual(m.get("risupot.trace.x"), { a: 1 }, "그 밖의 키는 그대로 pluginStorage");
  await st.removeItem(k);
  assert.equal((await st.getItem(k)), null);
  assert.ok(!(await st.keys()).includes(k));
});

test("리스 기본 메모리(Hypa) 참고는 흐름을 켜면 항상 꺼진다 — Dusk 장기기억이 대신함", async () => {
  const h = harness();
  await turnOn(h);
  const snap = (await h.mem.flow.settings()).rawSnapshot();
  assert.equal(snap.hypaReferenceEnabled, false);
  assert.equal(snap.hypaPlusReferenceEnabled, false);
});

test("다음 입력 때 확정(기본): 응답 직후엔 기록하지 않고, 리롤은 건드리지 않으며, 다음 말을 보낼 때 직전 응답을 기록", async () => {
  const h = harness();
  await h.mem.store.updateIndex((i) => { i.settings.flow.on = true; i.settings.recorder = h.recorder ?? "pot"; i.settings.flow.mode = "fast"; i.settings.edited = [...(i.settings.edited ?? []), "flow.mode"]; i.settings.debounceSec = 0.05; i.settings.minChars = 10; });  // confirm은 기본(next)
  assert.equal(await h.mem.start(), "local");
  const request = (user) => { h.chat.message.push({ role: "user", data: user, chatId: "u" + h.chat.message.length }); return h.hooks["r:beforeRequest"]([{ role: "system", content: "샬레 세계관" }, { role: "user", content: user }], "model"); };
  const reply = async (text, id) => { const idx = h.chat.message.length; h.chat.message.push({ role: "char", data: text, chatId: id }); h.hooks["c:output"]?.({ characterIndex: 0, chatIndex: 0, messageIndex: idx, chat: structuredClone(h.chat), char: await h.api.getCharacterFromIndex(0) }); h.hooks.output?.(text); return idx; };
  const idle = () => !h.mem.flow.runtime()?.auto.scopeBusy("0:0") && !h.mem.flow.runtime()?.auto.processingKeys.size;
  await request("시작하자");
  const i1 = await reply(SCRIPT.T1.text, "a1");
  await wait(400);
  assert.equal(h.calls.length, 0, "응답 직후에는 기록하지 않는다");
  await request("계속하자");  // 두 번째 입력 → T1 확정
  assert.ok(await until(async () => (await h.folder())?.cursor?.at === i1 && idle()), "T1이 확정돼 기록돼야 함: " + JSON.stringify(h.mem.runner.session().tick));
  assert.equal(h.calls.filter((c) => isRec(c)).length, 1);
  assert.equal(h.calls.filter((c) => c.kind === "dusk").length, 0, "기록하기 호출에 Dusk 구획이 실려 따로 부르지 않는다");
  const n1 = h.calls.length;   // 2.2.30: 기록기는 한 응답에 여러 번 묻는다(장면 + 인물)
  await reply(SCRIPT.T2.text, "a2"); h.chat.message.pop(); const i3 = await reply(SCRIPT.T3.text, "a3");  // 리롤
  await wait(400);
  assert.equal(h.calls.length, n1, "리롤되는 응답은 기록하지 않는다");
  await request("그다음은?");
  assert.ok(await until(async () => (await h.folder())?.cursor?.at === i3 && idle()), "리롤된 최종 응답이 확정돼 기록돼야 함: " + JSON.stringify(h.mem.runner.session().tick));
  assert.equal(h.calls.filter((c) => isRec(c)).length, 2);
  const f = await h.folder();
  assert.equal(Object.values(f.wiki.documents).filter((d) => d.title === "하야세 유우카").length, 1, "문서가 중복되지 않는다");
});

test("화면이 저장소에 직접 쓴 위키 문서(위키 없는 인물 만들기)가 런타임 위키 사본에 곧 반영된다", async () => {
  const { createBlankPerson } = await import("../src/engine/wikiedit.js");
  const h = harness(); await turnOn(h);
  await h.say("계속하자 (1)", "T1");
  const rt = () => h.mem.flow.runtime();
  const titles = () => Object.values(rt().wiki.snapshot().documents).map((d) => d.title);
  assert.ok(!titles().includes("새 인물"));
  let notified = 0; h.mem.store.onWikiWritten(() => { notified++; });
  await h.mem.store.updateFolder("ba", "t1", (f) => { f.wiki = createBlankPerson(f.wiki, "새 인물"); });  // 인물 위키 화면의 commit과 같은 경로
  assert.equal(notified, 1, "화면의 직접 쓰기는 알린다");
  assert.ok(await until(async () => titles().includes("새 인물")), "런타임 사본이 방금 만든 문서를 알아야 한다: " + titles().join(","));
  const before = notified;
  await h.say("계속하자 (2)", "T2");  // 런타임 자신의 저장(자동 기록)은 알리지 않는다
  assert.equal(notified, before, "런타임이 자기 사본을 저장할 땐 알리지 않는다");
});

// ── v1.7.0 2단계: 봇별 리수폿 끄기 · 기록 시점 분리 ──
test("이 봇에서 리수폿만 끄면: 위키 호출·기록은 없고 Dusk 기억은 따로 계속 쌓인다 → 다시 켜면 위키가 쌓인다", async () => {
  const h = harness(); await turnOn(h);
  await h.mem.store.updateIndex((i) => { i.potBots = { ba: false }; });
  await h.say("시작하자", "T1");
  assert.equal(h.calls.filter((c) => isRec(c)).length, 0, "리수폿 기록하기 호출이 없다");
  assert.ok(h.calls.filter((c) => c.kind === "dusk").length >= 1, "Dusk 기억은 따로 호출해서 쌓는다");
  let f = await h.folder();
  assert.ok(f.people[personKey("하야세 유우카")]?.records.length >= 1, "기억은 쌓였다");
  assert.equal(Object.keys(f.wiki?.documents ?? {}).length, 0, "위키 문서는 만들어지지 않았다");
  await h.mem.switches.setPot("ba", true);
  await h.say("계속하자", "T2");
  f = await h.folder();
  assert.ok(h.calls.some((c) => isRec(c)), "다시 켜면 기록하기가 돈다");
  assert.ok(Object.keys(f.wiki.documents).length >= 1, "위키 문서가 쌓인다");
});
test("기록 시점이 따로: 리수폿은 응답 직후(now), 기억은 다음 입력 때(next)로 둘 수 있다", async () => {
  const h = harness();
  await h.mem.store.updateIndex((i) => { i.settings.flow.on = true; i.settings.recorder = h.recorder ?? "pot"; i.settings.flow.mode = "fast"; i.settings.edited = [...(i.settings.edited ?? []), "flow.mode"]; i.settings.confirm = "next"; i.settings.potStore = { backend: "auto", confirm: "now" }; i.settings.debounceSec = 0.05; i.settings.minChars = 10; });
  assert.equal(await h.mem.start(), "local");
  const idx = h.chat.message.length; h.chat.message.push({ role: "user", data: "시작하자", chatId: "u0" });
  await h.hooks["r:beforeRequest"]([{ role: "system", content: "샬레 세계관" }, { role: "user", content: "시작하자" }], "model");
  h.chat.message.push({ role: "char", data: SCRIPT.T1.text, chatId: "a1" });
  h.hooks["c:output"]?.({ characterIndex: 0, chatIndex: 0, messageIndex: idx + 1, chat: structuredClone(h.chat), char: await h.api.getCharacterFromIndex(0) });
  assert.ok(await until(async () => h.calls.some((c) => isRec(c))), "리수폿은 응답 직후 바로 기록한다(now)");
});

test("기억 방식 기본은 더 정확하게: 손대지 않은 예전 fast는 따라가고, 직접 고른 fast는 지킨다", async () => {
  const { followDefaults, DUSK_FOLLOW } = await import("../src/engine/defaultfollow.js");
  const { DEFAULT_SETTINGS } = await import("../src/data/memorystore.js");
  assert.equal(DEFAULT_SETTINGS.flow.mode, "accurate");
  const old = { flow: { mode: "fast" } };
  followDefaults(old, DEFAULT_SETTINGS, undefined, DUSK_FOLLOW);
  assert.equal(old.flow.mode, "accurate", "기록이 없는 예전 fast는 새 기본을 따른다");
  const kept = { flow: { mode: "fast" } };
  followDefaults(kept, DEFAULT_SETTINGS, ["flow.mode"], DUSK_FOLLOW);
  assert.equal(kept.flow.mode, "fast", "직접 고른 빠르게는 그대로");
});

// 2.0.0 Dusk 기록기: 리수폿 Writer 프롬프트(11만 자+)를 보내지 않고 짧은 단계별 질문으로 기록 → 리수폿 위키·Dusk 기록 둘 다 쌓인다
test("Dusk 기록기(기본): 거대한 Writer 지침 없이 짧은 질문으로 위키·호감도·Dusk 기록이 같이 쌓이고, 사망은 최신 상태로 남는다", async () => {
  const LINES = {
    T1: "scene|유우카가 장부 누락을 발견하고 숨기기로 했다|샬레|비 오는 날|yes\nwho|하야세 유우카|장부 누락을 발견하고 호시노에게 말하지 않기로 함|3\nnew|하야세 유우카|밀레니엄 세미나 회계",
    T2: "scene|호시노가 옥상에서 낮잠을 자다 깼다|옥상|낮|yes\nwho|타카나시 호시노|낮잠을 자다 깨어남|1",
    T3: "scene|유우카가 커피만 내려놓았다|샬레|저녁|no\nwho|하야세 유우카|장부 이야기를 꺼내지 못함|1\nstate|타카나시 호시노|사망|커피만 내려놓았다",
  };
  const h = harness({ model: { other: (rec) => {
    const turn = /"newest":"\[(T\d+)\]/.exec(rec.prompt)?.[1];
    const YUUKA0 = "like|+2|커피만 내려놓았다\nnow|선생님에게 비밀을 털어놓지 못해 미안해한다\nid|밀레니엄 세미나 회계\nfirst|믿을 만한 선생님\nknow|장부에 누락이 있다";
    if (/You are the memory recorder/.test(rec.prompt)) {
      const p1 = LINES[turn] ?? "scene|조용한 사무실|샬레||no";
      if (!/PART 2/.test(rec.prompt)) return p1;
      // 12-11 한 번에(개요+인물): part-1 줄 뒤에 인물 묶음
      const who = [...p1.matchAll(/^(?:who|new)\|([^|]+)/gm)].map((m) => m[1]);
      return [p1, ...[...new Set(who)].map((n) => `@|${n}\n${n === "하야세 유우카" ? YUUKA0 : "id|아비도스 대책위원회\nnone"}`)].join("\n");
    }
    // 2.1.4: 두 명 이상이면 한 번에 묻는다(@|이름 묶음). 한 명이면 이름은 데이터의 focus로 온다.
    const YUUKA = "like|+2|커피만 내려놓았다\nnow|선생님에게 비밀을 털어놓지 못해 미안해한다\nid|밀레니엄 세미나 회계\nfirst|믿을 만한 선생님\nknow|장부에 누락이 있다", OTHER = "id|아비도스 대책위원회\nnone";
    if (/You update the memory of SEVERAL characters/.test(rec.prompt)) { const names = [...rec.prompt.matchAll(/"name":"([^"]+)"/g)].map((m) => m[1]); return names.map((n) => `@|${n}\n${n === "하야세 유우카" ? YUUKA : OTHER}`).join("\n"); }
    if (/You update the memory of ONE character/.test(rec.prompt) && /"focus":"하야세 유우카"/.test(rec.prompt)) return YUUKA;
    if (/You update the memory of ONE character/.test(rec.prompt)) return "id|아비도스 대책위원회\nnone";
    return undefined;
  } } });
  h.recorder = "dusk";
  await turnOn(h, "fast");
  for (const n of [1, 2, 3]) await h.say(`계속 (${n})`, "T" + n);
  assert.ok(await until(async () => (await h.folder())?.scenes?.length >= 2));
  assert.equal(h.calls.filter((c) => /Writer output guide/.test(c.prompt)).length, 0, "리수폿 Writer 지침은 보내지 않는다");
  const longest = Math.max(...h.calls.map((c) => c.prompt.length));
  assert.ok(longest < 26000, "한 호출 지침+입력이 짧다: " + longest);   // 12-11 개요+인물을 한 호출로(예전 두세 호출 합)
  const s = await h.mem.flow.runtime().wiki.snapshot(), docs = Object.values(s.documents);
  const yuuka = docs.find((d) => d.title === "하야세 유우카");
  assert.ok(yuuka, "위키 문서가 만들어짐");
  assert.ok(yuuka.sections.some((x) => /미안해한다/.test(x.body)), "관계 칸이 채워짐");
  assert.ok((yuuka.metrics ?? []).some((m) => m.slotId === "affinity.score" && m.value > 0), "호감도 게이지가 움직임");
  const f = await h.folder();
  assert.ok(f.scenes.some((x) => /장부 누락/.test(x.sum)), "Dusk 장면 요약");
  assert.equal(h.mem.runner.session().calls, 0, "Dusk 기록은 기록기 결과를 그대로 씀(따로 호출 없음)");
  const hoshino = Object.values(f.people).find((p) => p.name === "타카나시 호시노");
  assert.ok(hoshino.records.some((r) => r.attr?.c === "status" && r.attr.v === "사망"), "사망이 상태 기록으로 남음");
  const rec = h.mem.flow.lastRecord();
  assert.ok(rec && !rec.error, "최근 기록 결과가 남음");
});

test("Dusk 정리 노트(기본, 정확하게 모드): 8만 자 지침 없이 저장값 정리표 + 짧은 방향 1번, 본편 요청에 그대로 들어감", async () => {
  const h = harness({ model: { other: (rec) => /You help direct the NEXT response/.test(rec.prompt) ? "focus|하야세 유우카|장부 이야기를 꺼낼지 망설인다\navoid|유우카가 갑자기 모든 걸 털어놓는 것" : undefined } });
  await turnOn(h);
  for (let n = 1; n <= 4; n++) await h.say(`계속하자 (${n})`, "T" + n);
  await h.mem.store.updateIndex((i) => { i.settings.flow.mode = "accurate"; i.settings.staged = false; i.settings.recorder = "dusk"; });
  await h.mem.flow.apply();
  const before = h.calls.length;
  const { out } = await h.say("유우카, 아까 그 장부 말이야.", "T5", { requestOnly: true });
  const req = h.calls.slice(before);
  assert.equal(req.filter((c) => c.kind === "director").length, 0, "리수폿 정리 노트 지침은 보내지 않음");
  const dirCalls = req.filter((c) => /You help direct the NEXT response/.test(c.prompt));
  assert.equal(dirCalls.length, 1, "방향 호출 1번");
  assert.ok(dirCalls[0].prompt.length < 12000, "짧은 지침: " + dirCalls[0].prompt.length);
  const sent = out.map((m) => String(m.content)).join("\n");
  assert.match(sent, /Dusk 정리 노트/); assert.doesNotMatch(sent, /◆ 하야세 유우카|\[\[\/?dusk-dup\]\]/, '신고 #83 3-4: 위키 참고와 겹치는 인물 칸은 빼고 표식도 안 남김'); assert.match(sent, /"title":"하야세 유우카"/); assert.match(sent, /■ 지킬 것/); assert.match(sent, /장부 이야기를 꺼낼지 망설인다/);
  assert.ok(h.mem.flow.lastNote()?.people >= 1);
});

test("다시 요청(메인 모델이 끊겨 같은 말을 다시 보냄): 고르기·정리 노트·기록을 다시 부르지 않는다", async () => {
  const h = harness({ model: { other: (rec) => /You help direct the NEXT response/.test(rec.prompt) ? "focus|하야세 유우카|망설인다" : undefined } });
  await turnOn(h);
  for (let n = 1; n <= 3; n++) await h.say(`계속하자 (${n})`, "T" + n);
  await h.mem.store.updateIndex((i) => { i.settings.flow.mode = "accurate"; i.settings.recorder = "dusk"; });
  await h.mem.flow.apply();
  h.chat.message.push({ role: "user", data: "유우카, 장부 말이야.", chatId: "u-retry" });
  const req = () => [{ role: "system", content: "샬레 세계관" }, ...h.chat.message.slice(-7).map((x) => ({ role: x.role === "char" ? "assistant" : "user", content: x.data }))];
  const first = h.calls.length;
  const out1 = await h.hooks["r:beforeRequest"](req(), "model"); await wait(300);
  const before = h.calls.length;
  assert.ok(h.calls.slice(first).some((c) => c.kind === "router" || /You help direct/.test(c.prompt)), "첫 요청엔 보조 호출이 있었다(시험이 실제로 무언가를 봄)");
  // 그사이 직전 응답 기록이 끝나 위키 개정 번호가 올라가도(리수폿 캐시는 여기서 놓쳤다) 같은 요청이면 다시 부르지 않는다
  const out2 = await h.hooks["r:beforeRequest"](req(), "model"); await wait(300);
  // 12-04 캐시: 다시 보낸 같은 요청은 메인 요청 글도 한 글자까지 같아야 한다(정리 노트 겹침 빼기 포함)
  const txt = (o) => (Array.isArray(o) ? o : o?.messages ?? []).map((m) => m.role + ":" + String(m.content)).join("\n");
  assert.ok(txt(out1).includes("Dusk 정리 노트"), "정리 노트가 들어간 요청을 비교한다");
  assert.equal(txt(out2), txt(out1), "같은 요청이면 메인 요청 글이 같다");
  const again = h.calls.slice(before).filter((c) => c.kind === "router" || /You help direct|You are the memory recorder|You update the memory/.test(c.prompt));
  assert.equal(again.length, 0, "다시 요청 때 보조 호출: " + again.map((c) => c.kind).join(","));
});

test("2.1.4: Dusk 기록기가 끝내 실패해도 기본은 리수폿 Writer 전체 지침을 다시 보내지 않는다(실패·다시 시도) · 2.2.2: 옛 설정(potFallback)이 남아 있어도 대신하지 않는다", async () => {
  for (const fallback of [false, true]) {
    const h = harness({ model: { other: (rec) => /You are the memory recorder/.test(rec.prompt) ? "죄송하지만 형식을 못 맞추겠어요" : undefined } });
    h.recorder = "dusk";
    await turnOn(h, "fast");
    if (fallback) await h.mem.store.updateIndex((i) => { i.settings.potFallback = true; });
    await h.say("계속", "T1");
    assert.ok(await until(async () => !!h.mem.flow.lastRecord()?.error), "기록기 실패가 남음");
    await wait(300);
    const writer = h.calls.filter((c) => /Writer output guide/.test(c.prompt)).length;
    assert.equal(writer, 0, "큰 지침을 보내지 않는다(설정을 없앴다)");
    assert.equal(h.mem.flow.lastRecord().fallback, undefined);
  }
});

// 2.1.4 확인: 다음 응답이 끊겨 다시 생성해도(출력 없음·잘린 응답이 지워짐·플러그인 다시 시작) 장기기억·리수폿이 이전 대화를 다시 정리하지 않는다
for (const mode of ["fast", "accurate"]) for (const variant of ["no-output", "partial-then-removed", "restart"]) test("끊긴 생성 뒤 다시 생성(" + mode + " · " + variant + "): 이미 정리한 이전 대화를 다시 정리하지 않는다", async () => {
  const h = harness();
  await h.mem.store.updateIndex((i) => { i.settings.flow.on = true; i.settings.recorder = "pot"; i.settings.flow.mode = mode; i.settings.edited = [...(i.settings.edited ?? []), "flow.mode"]; i.settings.debounceSec = 0.05; i.settings.minChars = 10; });
  assert.equal(await h.mem.start(), "local");
  const send = (user) => h.hooks["r:beforeRequest"]([{ role: "system", content: "샬레" }, { role: "user", content: user }], "model");
  const request = (user) => { h.chat.message.push({ role: "user", data: user, chatId: "u" + h.chat.message.length }); return send(user); };
  const reply = async (text, id) => { const idx = h.chat.message.length; h.chat.message.push({ role: "char", data: text, chatId: id }); h.hooks["c:output"]?.({ characterIndex: 0, chatIndex: 0, messageIndex: idx, chat: structuredClone(h.chat), char: await h.api.getCharacterFromIndex(0) }); return idx; };
  const idle = () => !h.mem.flow.runtime()?.auto.scopeBusy("0:0") && !h.mem.flow.runtime()?.auto.processingKeys.size;
  await request("시작하자"); const i1 = await reply(SCRIPT.T1.text, "a1");
  await request("계속하자");
  assert.ok(await until(async () => (await h.folder())?.cursor?.at === i1 && idle()));
  await wait(500);
  const n0 = h.calls.length;
  if (variant === "partial-then-removed") { await reply(SCRIPT.T2.text.slice(0, 40), "a2p"); await wait(200); h.chat.message.pop(); }
  if (variant === "restart") { await h.mem.stop?.(); assert.equal(await h.mem.start(), "local"); }
  await send("계속하자");   // 다시 생성(같은 입력)
  await wait(1500);
  assert.equal(h.calls.length, n0, "이전 대화를 다시 정리하지 않는다");
});

// 신고 #5(3차): 응답 뒤 settle — 호감도·월경 주기 동기화가 캐릭터·채팅을 통째로 읽지 않고도 같은 채팅에만 적힌다
async function settleSetup() {
  const h = harness(); await turnOn(h);
  await h.say("시작", "T1"); await h.say("계속", "T2");
  const rt = h.mem.flow.runtime(), st = rt.wiki.requireStore();
  await h.mem.store.updateFolder("ba", "t1", (f) => { f.emo = { k: { from: "하야세 유우카", to: "{{user}}", tags: { affection: 8, trust: 7, attraction: 5 }, log: [] } }; });
  const aff = () => Object.values(rt.wiki.snapshot().documents).find((d) => d.title === "하야세 유우카").metrics.find((x) => x.slotId === "affinity.score").value;
  const before = aff(); await wait(50); assert.equal(aff(), before);
  return { h, rt, aff, st, before };
}
const countReads = (h) => { const n = { c: 0 }, a = h.api.getCharacterFromIndex, b = h.api.getChatFromIndex; h.api.getCharacterFromIndex = async (...x) => { n.c++; return a(...x); }; h.api.getChatFromIndex = async (...x) => { n.c++; return b(...x); }; return n; };

test("settle: 호감도를 계산해 저장하고, 캐릭터·채팅을 통째로 읽지 않는다", async () => {
  const { h, aff, before } = await settleSetup();
  const n = countReads(h); assert.equal(await h.mem.link.settle(0, 0), true);
  assert.ok(aff() > before + 50, `${before}→${aff()}`);
  assert.equal(n.c, 0);
  const saved = await h.folder(); assert.equal(Object.values(saved.wiki.documents).find((d) => d.title === "하야세 유우카").metrics.find((x) => x.slotId === "affinity.score").value, aff(), "저장까지 됨");
});
test("settle: 사용자가 다른 채팅을 열어도 그 채팅의 감정으로 앞 채팅 위키를 고치지 않는다", async () => {
  const { h, aff, before } = await settleSetup();
  // 다른 채팅 t2: 유우카를 아주 싫어하는 감정
  const t2 = { id: "t2", name: "다른 채팅", message: [] };
  await h.mem.store.updateFolder("ba", "t2", (f) => { f.emo = { k: { from: "하야세 유우카", to: "{{user}}", tags: { hostility: 10, fear: 10 }, log: [] } }; });
  h.api.getCurrentChatIndex = async () => 1; h.api.getChatFromIndex = async (_c, i) => (i === 1 ? t2 : h.chat);
  await h.mem.link.settle(0, 0);
  assert.ok(aff() >= before, "t2의 적대감이 t1 위키에 섞이지 않음: " + aff());
  const f2 = await h.mem.store.getFolder("ba", "t2"); assert.ok(!Object.keys(f2.wiki?.documents ?? {}).length, "t2 위키는 그대로");
});
test("settle: 폴더를 읽는 사이 위키 범위가 바뀌면 쓰지 않는다", async () => {
  const { h, rt, aff, before } = await settleSetup(); const real = rt.wiki.snapshot.bind(rt.wiki); let moved = false;
  // 12-21: settle은 폴더를 읽기 전용(peekFolder)으로 읽는다 — 두 길 다 가로챈다
  const g = h.mem.store.getFolder, pk = h.mem.store.peekFolder; h.mem.store.getFolder = async (...a) => { const r = await g(...a); moved = true; return r; }; h.mem.store.peekFolder = async (...a) => { const r = await pk(...a); moved = true; return r; };
  rt.wiki.snapshot = () => { const s = real(); return moved && s ? { ...s, scope: { ...s.scope, chatKey: "t9" } } : s; };
  await h.mem.link.settle(0, 0); rt.wiki.snapshot = real; h.mem.store.getFolder = g; h.mem.store.peekFolder = pk;
  assert.equal(moved, true); assert.equal(aff(), before);
});
test("settle: 동거 인물의 월경 주기 동기화 기록이 그 채팅 폴더에 남는다", async () => {
  const { h, st } = await settleSetup(); const { formatCycleBody, CYCLE_HEADING, parseCycleBody } = await import("../src/engine/pot/cycle-tracking.js");
  const body = (start) => formatCycleBody({ start, date: "2024-03-20", length: 28, conception: "", partner: "", known: false });
  assert.equal(parseCycleBody(body("2024-03-02"))?.date, "2024-03-20");
  st.replace((w) => { const docs = { ...w.documents }; let i = 0; for (const d of Object.values(docs)) if (["하야세 유우카", "타카나시 호시노"].includes(d.title)) docs[d.id] = { ...d, sections: [...d.sections, { ...d.sections[0], id: "cyc" + i, heading: CYCLE_HEADING, body: body(i++ ? "2024-03-12" : "2024-03-02") }] }; return { ...w, documents: docs, revision: w.revision + 1 }; });
  await st.flush();
  await h.mem.store.updateFolder("ba", "t1", (f) => { f.extra = { cohabit: [{ key: "yh", a: "하야세 유우카", b: "타카나시 호시노" }], cycleSync: {} }; });
  await h.mem.link.settle(0, 0);
  assert.equal((await h.folder()).extra.cycleSync.yh, "2024-03-20");
});

test("12-14 모듈이 메인 모델을 부른 요청은 기록이 끝나길 기다리지 않고 그대로 나간다(헌터넷 멈춤)", async () => {
  let hold = null; const h = harness({ model: { other: async (rec) => (hold && /You are the memory recorder/.test(rec.prompt) ? hold : undefined) } }); await turnOn(h);
  await h.say("예산 회의를 시작하자", "T1");
  let free; hold = new Promise((r) => { free = r; });
  h.chat.message.push({ role: "user", data: "옥상으로 가 보자", chatId: "u9" }, { role: "char", data: SCRIPT.T2.text, chatId: "a9" });
  h.hooks["c:output"]?.({ characterIndex: 0, chatIndex: 0, messageIndex: 3, chat: structuredClone(h.chat), char: { chaId: "ba", name: "샬레", chats: [h.chat] } }); h.hooks.output?.(SCRIPT.T2.text); await wait(150);
  const n = h.calls.length, q = [{ role: "user", content: "너는 게시판 글을 만드는 도구다" }, ...h.chat.message.slice(-2).map((x) => ({ role: x.role === "char" ? "assistant" : "user", content: x.data }))], t = Date.now();
  const out = await h.hooks["r:beforeRequest"](structuredClone(q), "model");
  assert.deepEqual(out, q); assert.ok(Date.now() - t < 1000, `${Date.now() - t}ms`); assert.ok(h.calls.slice(n).every((c) => c.kind !== "router" && c.kind !== "director"));
  hold = null; free("scene|옥상|옥상||no"); await h.mem.flow.stop();
});
