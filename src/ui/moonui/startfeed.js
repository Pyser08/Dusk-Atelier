// '달' 첫 설정과 둘러보기의 데이터 쪽: 지금 값을 읽고, 고른 것을 이전 시작 안내(onboarding.js)와 같은 곳에 저장한다.
//   저장 시점: 색·글자·이야기 도우미는 고르는 즉시, 기억은 그 단계를 떠날 때, 화면(새/이전)은 마지막 단추에서.
import { simpleTheme } from "../theme.js";
import { sizeOf } from "../lookparts.js";
import { memoryGlobalOn } from "../../engine/memoryswitch.js";
import { potInstalled } from "../../engine/firstrun.js";
import { loadFairOn, loadDiceOn, DICE_KEY } from "../../data/fairplay.js";
import { loadStoryTimeOn } from "../../data/storytime.js";
import { readCocoa } from "../../engine/cocoamigrate.js";
import { chatKeyOf } from "../../engine/chatkey.js";

const NEED = ["memory", "manage"];   // 처음 온 사람에게 알아서 받아 주는 기능(onboarding.js의 추천과 같다)
const INJ = { human: "human", cool: "cool", lie: "beliefs" };

export function createStartFeed(ctx) {
  const A = () => ctx.addons, M = () => ctx.memory, kv = ctx.api.pluginStorage;
  const setup = () => import("../screens/memory/setup.js");
  const ui = () => ctx.prefs.ui ?? {};
  const got = async () => (A() ? A().getIndex().catch(() => ({})) : {});
  let mem = null;
  const theme = (patch) => { ctx.prefs.noteUi?.({ theme: simpleTheme({ ...ui().theme, ...patch }) }); ctx.applyTheme?.(); return ctx.prefs.saveUi({ theme: ui().theme }); };
  // 받은 기능이 하나도 없으면 추천만 받는다. 이미 쓰던 사람 것은 건드리지 않는다
  async function auto() {
    if (!A() || Object.keys(await A().getIndex()).some((id) => id !== "hello")) return;
    const man = await A().loadManifest();
    for (const id of NEED) if (man.some((a) => a.id === id) && !(await A().getIndex())[id]) await A().install(id);
  }
  async function read() {
    const m = M(), S = m?.store ? await m.store.getIndex().catch(() => null) : null, inj = S?.settings?.inject ?? {};
    const [fair, dice, time] = await Promise.all([loadFairOn(ctx.api).catch(() => false), loadDiceOn(ctx.api).catch(() => false), loadStoryTimeOn(ctx.api).catch(() => false)]);
    if (S && !mem) { const b = await (await setup()).readMemorySetup(ctx).catch(() => ({ kind: "risuai", provider: "openai", model: "", baseUrl: "", level: "basic" })); mem = { ...b, on: memoryGlobalOn(S), on0: memoryGlobalOn(S) }; }
    const z = ui().theme?.zoom ?? 100;
    return { canMem: !!A() || !!S, hasMem: !!S, mem: { kind: "risuai", provider: "openai", model: "", baseUrl: "", key: "", level: "basic", on: true, ...mem, touched: false }, zoom: z >= 125 ? "130" : z >= 105 ? "110" : z <= 92 ? "90" : "100",
      help: { fair, bias: dice, time, ...(ctx.imgFix ? { tag: !!ctx.imgFix.isOn?.() } : {}), ...(S ? { human: inj.human !== false, cool: inj.cool !== false, lie: inj.beliefs === true } : {}) }, adv: ctx.prefs.uiMode === "advanced", fresh: !!A() && !Object.keys(await got()).some((id) => id !== "hello") };
  }
  async function found() {
    const out = [];
    try { const d = await M()?.hypa?.detect(); if (d?.chats?.length) out.push({ k: "hypa", n: "HypaPlus", d: `채팅 ${d.chats.length}개의 요약을 기억으로 옮겨요`, det: d, on: true }); } catch { /* 없음 */ }
    try { if (ctx.skills) { const r = readCocoa(await ctx.skills.readCocoaRaw()); if (r.library.sets.length) out.push({ k: "cocoa", n: "코코아전트", d: `스킬 ${r.library.sets.length}개를 옮겨요`, sets: r.library.sets, on: true }); } } catch { /* 없음 */ }
    try { const db = await ctx.api.getDatabase(["plugins"], { include: { plugins: ["name", "displayName", "enabled"] } }); if (potInstalled(db?.plugins)) out.push({ k: "pot", n: "RisuPot 끄기", d: "같은 기능이 두 번 돌지 않게 리스의 플러그인 설정에서 꺼 주세요", note: true }); } catch { /* 없음 */ }
    return out;
  }
  return {
    providers: async () => { const s = await setup(); return { list: s.PROVIDERS, url: [...s.NEEDS_URL] }; },
    read, found, auto, need: () => (A() ? NEED : []),
    zoom: (v) => theme({ zoom: +v, size: sizeOf(+v) }),
    // 기억: 켜기로 했는데 장기기억이 아직 없으면 먼저 받는다
    async memory(m) {
      if (m.on && !M()?.store) { if (!A()) throw new Error("이 환경에서는 장기 기억을 받을 수 없어요"); await A().install("memory"); }
      const x = M(); if (!x?.store) return;
      if (x.isReady && !x.isReady()) await Promise.race([x.ready().catch(() => {}), new Promise((r) => setTimeout(r, 20000))]);
      const was = memoryGlobalOn(await x.store.getIndex());
      if (m.on !== was) await x.switches.setMemoryEverywhere(m.on);
      if (m.on && (m.touched || !was)) await (await setup()).applyMemorySetup(ctx, m);
      mem = { ...m, on0: m.on, key: "" };
    },
    async help(k, v) {
      const put = (o, key) => (o ? o.set(v) : kv.setItem(key, v ? "on" : "off"));
      if (k === "fair") return put(ctx.fairPlay, "dusk.ui.fairPlay");
      if (k === "bias") { await (ctx.fairPlay ? ctx.fairPlay.setDice(v) : kv.setItem(DICE_KEY, v ? "on" : "off")); if (v) await put(ctx.fairPlay, "dusk.ui.fairPlay"); return; }
      if (k === "time") return put(ctx.storyTime, "dusk.ui.storyTime");
      if (k === "tag") return ctx.imgFix?.set(v);
      if (INJ[k]) return M().store.updateIndex((x) => { x.settings.inject ??= {}; x.settings.inject[INJ[k]] = v; });
    },
    async take(f) {
      if (f.k === "hypa") {
        const x = M(), cur = await x.injector.current().catch(() => null);   // 지금 열린 채팅은 메시지에 이어서 넣는다(가져오기 창과 같다)
        const r = await x.hypa.importAll(f.det.chats, { messagesFor: async (a, c) => (cur && String(cur.character.chaId) === String(a) && chatKeyOf(cur.chat, cur.ti ?? 0) === String(c) ? cur.chat.message ?? [] : null) });
        return `채팅 ${r.chats}개에서 기억 ${r.records}개를 옮겼어요${r.unreadable ? `. ${r.unreadable}개는 읽지 못했어요` : ""}`;
      }
      const have = new Set((await ctx.skills.getLibrary()).sets.map((x) => x.name.toLowerCase())); let n = 0;
      for (const s of f.sets) if (!have.has(s.name.toLowerCase()) && (await ctx.skills.importSet(s, "new")).changed) n++;
      return n ? `스킬 ${n}개를 옮겼어요` : "이미 다 옮겨 왔어요";
    },
    adv: (v) => ctx.prefs.setUiMode(v ? "advanced" : "simple"),
    look: (v) => theme({ look: v === "old" ? "classic" : "moon" }),
    seen: (k) => !!ui().moonSeen?.[k], see: (k) => ctx.prefs.saveUi({ moonSeen: { ...ui().moonSeen, [k]: 1 } }).catch(() => {}),
  };
}
