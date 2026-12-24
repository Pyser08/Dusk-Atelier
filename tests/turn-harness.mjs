// 턴 흐름 시험 공용 틀(memoryturn·memoryredo): 가짜 리스 api + 가짜 모델
import assert from "node:assert/strict";
import fs from "node:fs";
import { createMemory } from "../src/data/memory.js";
import { SECTION_MARK } from "../src/engine/duskwriter.js";
export const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await wait(15); } return false; };

// 장면 대본: 문자열 표식 [T1]… 이 AI 글에 들어 있고, 가짜 모델이 그 표식을 보고 답한다.
export const PAD = " 샬레 사무실에는 비 오는 소리가 낮게 깔려 있었고, 서류 넘기는 소리만이 이어졌다. 선생님은 조용히 상황을 지켜보았다.";
export const SCRIPT = {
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

export function harness({ model = {} } = {}) {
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
