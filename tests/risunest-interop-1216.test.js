// 12-16 RisuNest 호환: 플러그인마다 저장소가 따로여도 DA Interop(Risu64 난독화 같은 동작)이 채널로 이어지는지
import test from "node:test";
import assert from "node:assert/strict";
import { INTEROP_SNIPPET } from "../src/data/interopSnippet.js";
import { startInteropBridge } from "../src/data/interopbridge.js";
import { r64Messages, _resetR64 } from "../src/data/risu64link.js";

// RisuNest 흉내: 플러그인마다 저장소, 채널은 양쪽 허용일 때만 전달하고 보낸 이 이름을 붙인다
function nest({ allow = true, app = "risunest" } = {}) {
  const listeners = new Map();
  const make = (name, allowed) => {
    const m = new Map();
    return { name, pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); }, keys: async () => [...m.keys()] },
      getRuntimeInfo: async () => ({ app: { id: app, version: "1.6.0" } }),
      addPluginChannelListener: async (ch, fn) => { listeners.set(name + "|" + ch, fn); },
      postPluginChannelMessage: async (to, ch, msg) => { if (!allowed(to)) return; const fn = listeners.get(to + "|" + ch); if (fn) setTimeout(() => fn(JSON.parse(JSON.stringify(msg)), { sender: name }), 1); },
      _m: m };
  };
  return { dusk: make("dusk_atelier", () => true), r64: make("risu64", () => allow) };
}
async function runSnippet(api, run) {
  const timers = [], g = { Risuai: api, setInterval: (fn) => { const t = setInterval(fn, 5); timers.push(t); return t; } };
  const reg = new Function("globalThis", "setInterval", "document", INTEROP_SNIPPET + "\nreturn registerInterop;")(g, g.setInterval, undefined);
  await reg({ id: "risu64", pluginName: "risu64", actions: [{ key: "obfuscate", run }] });
  return () => timers.forEach(clearInterval);
}
const MSGS = [{ role: "user", content: "hello" }];

test("RisuNest: 저장소가 따로여도 채널로 이어져 Risu64 난독화가 된다", async () => {
  _resetR64(); const { dusk, r64 } = nest();
  assert.equal(await startInteropBridge(dusk), true);
  const stop = await runSnippet(r64, ({ messages }) => ({ messages: messages.map((x) => ({ ...x, content: "x" + x.content })) }));
  try {
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(dusk._m.has("da_interop:reg:risu64"), "등록이 Dusk 저장소에 옮겨짐");
    const out = await r64Messages(dusk, MSGS); assert.equal(out[0].content, "xhello");
  } finally { stop(); }
});
test("RisuNest: 다른 플러그인이 이미 이은 연동 id를 흉내 내면 받지 않는다", async () => {
  const { dusk, r64 } = nest(); await startInteropBridge(dusk);
  const evil = { ...r64 }; const stop = await runSnippet(r64, () => ({ messages: MSGS }));
  try {
    await new Promise((r) => setTimeout(r, 30));
    const before = dusk._m.get("da_interop:reg:risu64");
    await dusk.postPluginChannelMessage.call(null, "dusk_atelier", "da-interop", { k: "da_interop:reg:risu64", v: "{}" });   // 보낸 이가 dusk_atelier 자신 → 묶인 이름과 다름
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(dusk._m.get("da_interop:reg:risu64"), before);
  } finally { stop(); }
});
test("리스에선 다리를 놓지 않는다(공용 저장소)", async () => { const { dusk } = nest({ app: "risuai" }); assert.equal(await startInteropBridge(dusk), false); });
