// 이슈 #33: 캐시를 약 8천 토큰 묶음으로만 늘려 주는 연결에서 잘 이어지는 중에도 '멈춤'(#293)으로 보고 이어붙이기를 껐고,
// 끄고 켤 때마다 같은 지침·로어북이 한 벌씩 더 쌓였다(13만 → 16만 → 21만 토큰)
import test from "node:test";
import assert from "node:assert/strict";
import { createGemTail, STUCK_GROW, APPEND_STUCK_TTL } from "../src/data/gemtail.js";
import { insertBlock } from "../src/engine/memoryinject.js";

const S = (c) => ({ role: "system", content: c }), MODEL = "deepseek-v4-pro:cloud", tick = () => new Promise((r) => setTimeout(r, 1));
const para = (tag, n) => Array.from({ length: n }, (_, i) => `${tag} 지침 ${i}: 이 문단은 ${tag}의 ${i}번째 규칙이고 장면을 어떻게 쓰는지 자세히 정한다. 값은 ${(i * 7919) % 1000}이다.`).join("\n\n");
const PRESET = para("PRESET", 400), LORE = para("LORE", 350), STYLE = para("STYLE", 120), MAIN = para("MAIN", 60);
function world(usage) {   // usage(턴) → [입력, 캐시]
  const h = { t: 1.79e12, sent: [], info: [], store: new Map(), n: 0, chat: { message: [] } };
  const api = { requestPluginPermission: async () => true, getFetchLogs: async () => h.sent, bardWiki: { getDocuments() {} }, pluginStorage: { getItem: async (k) => h.store.get(k) ?? null, setItem: async (k, v) => { h.store.set(k, v); } } };
  h.open = () => { h.g = createGemTail(api, { now: () => h.t, onSent: (e) => h.info.push(e.append) }); };
  h.open(); const info = { model: MODEL, maxContext: 400000 };
  for (let n = 0; n < 6; n++) h.chat.message.push({ role: "user", data: `지난 말 ${n} ` + "가나다 ".repeat(80), chatId: `u${n}` }, { role: "char", data: `지난 답 ${n} ` + "라마바 ".repeat(200), chatId: `a${n}`, generationInfo: info });
  h.turn = async () => {
    const k = h.n++; h.chat.message.push({ role: "user", data: `이번 말 ${k} ` + "사아자 ".repeat(60), chatId: `U${k}` });
    const talk = h.chat.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId }));
    const out = await h.g.apply(insertBlock([S(MAIN), ...talk, S(PRESET), S(`${LORE}\n\n지금 장면 ${k}`), S(STYLE)], `[Dusk Memory]\n기억 ${k}`, "end"), h.chat, "b|c", { autoFit: true }), at = h.t;
    const [input, cached] = usage(k), all = out.map((m) => m.content).join("\n"), copies = ["PRESET", "LORE", "STYLE"].map((x) => all.split(`${x} 지침 5:`).length - 1);
    h.sent.unshift({ url: "https://ollama.com/v1/chat/completions", body: JSON.stringify({ model: MODEL, messages: out.map(({ role, content }) => ({ role, content })) }), response: JSON.stringify({ model: MODEL, usage: { prompt_tokens: input, completion_tokens: 500, prompt_tokens_details: { cached_tokens: cached } } }), timestamp: at + 10 });
    await tick(); await h.g.read("b|c", at);
    h.chat.message.push({ role: "char", data: `답 ${k} ` + "차카타 ".repeat(200), chatId: `A${k}`, generationInfo: info }); h.t += 90e3;
    return { on: h.info.at(-1)?.on, copies, all };
  };
  return h;
}
const ONE = [1, 1, 1];
test("제보된 숫자(적중 93~95%, 캐시 121,216에서 몇 턴 그대로)로는 끄지 않는다", async () => {
  const seen = [[126865, 121216], [128787, 121216], [130017, 121216], [131500, 121216], [133100, 121216]], h = world((k) => seen[k]);
  for (let i = 0; i < seen.length; i++) { const r = await h.turn(); assert.equal(r.on, true, `${i + 1}턴`); assert.deepEqual(r.copies, ONE); }
});
test("낮은 적중률이라도 캐시 묶음보다 적게 늘어난 동안은 기다린다", async () => {
  const h = world((k) => [80000 + k * 1500, 49537]); for (let i = 0; i < 6; i++) assert.equal((await h.turn()).on, true);
});
test("정말 멈추면 끄고, 끌 때도 다시 켤 때도 지침·로어북은 한 벌만 남는다", async () => {
  const h = world((k) => [80000 + k * (STUCK_GROW / 2), 49537]), on = [];
  for (let i = 0; i < 10; i++) { const r = await h.turn(); on.push(r.on); assert.deepEqual(r.copies, ONE, `${i + 1}턴`); assert.match(r.all, /지난 말 0/); assert.match(r.all, new RegExp(`이번 말 ${i} `)); assert.match(r.all, new RegExp(`지금 장면 ${i}`)); }
  assert.deepEqual(on, [true, true, true, false, false, false, true, true, true, true]);
});
test("꺼 둔 6시간이 지나 다시 켤 때도(그사이 앱을 다시 열어도) 한 벌만 남는다", async () => {
  for (const reopen of [false, true]) {
    const h = world((k) => (k < 4 ? [80000 + k * 9000, 49537] : [100000 + k * 1000, 90000 + k * 1000]));   // 끈 뒤 캐시가 나아졌다 → 6시간 꺼 둔다
    let off = 0; for (let i = 0; i < 8; i++) { const r = await h.turn(); off += r.on ? 0 : 1; assert.deepEqual(r.copies, ONE); } assert.ok(off >= 4, `꺼진 턴 ${off}`);
    if (reopen) { await h.g.flush(); h.open(); } h.t += APPEND_STUCK_TTL;
    for (let i = 0; i < 3; i++) { const r = await h.turn(); assert.equal(r.on, true); assert.deepEqual(r.copies, ONE, `다시 연 앱 ${reopen} · ${i + 1}턴`); }
  }
});
