// 12-12 신고 #168: 옛 대화가 한 칸으로 합쳐진 요청을 알아보고 알려 준다
import test from "node:test";
import assert from "node:assert/strict";
import { packedChat } from "../src/engine/packedchat.js";
import { createGemTail } from "../src/data/gemtail.js";
import { verdict, cacheNote } from "../src/engine/cacheview.js";
import { createDoctorExtra } from "../src/data/runedoctorextra.js";
const say = (i) => `${i}번째 장면에서 그녀는 천천히 고개를 끄덕이며 말했다.\n"이번이 ${i}번째로군요, 잊지 않겠어요."`;
const chat = (n) => ({ message: Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "user" : "char", data: say(i), chatId: "m" + i, ...(i % 2 ? {} : { generationInfo: { model: "gemini-4-carbon" } }) })) });
const cells = (c, pack) => { const l = c.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId })), me = l.pop(); return [{ role: "system", content: "규칙" }, ...(pack ? [{ role: "assistant", memo: "m0", content: l.map((m) => m.content).join("\n\n") }] : l), me]; };
test("한 칸에 이전 말이 3개 이상이면 합쳐진 것, 따로 나가거나 짧은 채팅은 아님", () => {
  assert.ok(packedChat(cells(chat(8), true), chat(8)) >= 3); assert.equal(packedChat(cells(chat(8), false), chat(8)), 0); assert.equal(packedChat(cells(chat(2), true), chat(2)), 0); assert.equal(packedChat(null, null), 0);
  const same = { message: Array.from({ length: 8 }, () => ({ role: "user", data: "계속" })) }; assert.equal(packedChat([{ role: "user", content: "계속" }], same), 0);
});
test("캐시 맞춤 기록에 남고, Gemini 4에서만 판정·안내가 나온다", async () => {
  const kv = new Map(), g = createGemTail({ pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, getDatabase: async () => ({}) }, {}); let sent; g.setOnSent?.((x) => { sent = x; });
  await g.apply([...cells(chat(8), true).slice(0, -1), { role: "system", content: "[Dusk Memory]\n- 기억" }, cells(chat(8), true).at(-1)], chat(8), "c|t", {}); assert.ok(sent?.append?.packed >= 3, JSON.stringify(sent?.append));
  const r = { n: 5, model: "gemini-4-carbon", input: 60000, cached: 0, gap: 60e3, append: { on: true, packed: 7 } }, x = { diff: { tokRatio: .5, restRatio: .4, ratio: .5, msgs: [6, 6], cfgSame: true, sysSame: true, where: "대화 2번째(model)" } };
  assert.equal(verdict(r, x)[0], "packed"); assert.match(cacheNote(r), /합쳐져/); assert.equal(verdict({ ...r, append: { on: true } }, x)[0], "gen4tail"); assert.doesNotMatch(cacheNote({ ...r, model: "claude-sonnet-4.5" }), /합쳐져/);
});
test("루네에게 전체 집계와 판정 설명을 준다(97% 한 번에 끌려가지 않게)", async () => {
  const diag = [{ at: 1, n: 3, model: "gemini-4-carbon", input: 65177, cached: 63128, pct: 97, gap: 217073, verdict: "older", why: "" }, { at: 2, n: 8, model: "gemini-4-carbon", input: 64584, cached: 0, pct: 0, gap: 235142, verdict: "gen4tail", why: "" }], keep = [globalThis.__duskCacheDiag, globalThis.__duskMemLogAll];
  globalThis.__duskCacheDiag = () => diag; globalThis.__duskMemLogAll = { items: [...Array(24).fill("캐시 0% (입력 60,000 중 0토큰)"), "캐시 97% (입력 65,177 중 63,128토큰)"].map((title) => ({ area: "Gemini 캐시", title })) };
  try { const mem = { store: { getIndex: async () => ({ settings: {} }), peekFolder: async () => null } }, r = await createDoctorExtra({ pluginStorage: { getItem: async () => null } }, mem, null).get(), t = JSON.stringify(r);
    assert.match(t, /최근 25번 중 24번이 30% 미만/); assert.match(t, /잘 안 되는 상태/); assert.match(t, /gen4tail\(문제/); assert.doesNotMatch(t, /older\([^)]*정상/);
  } finally { [globalThis.__duskCacheDiag, globalThis.__duskMemLogAll] = keep; }
});
