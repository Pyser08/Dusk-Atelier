// '달' 작업실의 데이터 쪽: 스텔스, 위젯 홈, 오토 스크롤, 모듈 호환. 이전 화면(screens/stealth.js, modcompat.js)과 애드온이 내놓는 설정 칸을 그대로 쓴다.
import { PRESETS, PRESET_IDS, mergeLabels } from "../../data/stealth.js";
import { loadStealth, saveStealth, enableStealth, disableStealth, runDiagnosis } from "../../data/stealth-apply.js";
import { syncShell, setDuskOpen } from "../../data/stealth-shell.js";

// 고른 그림을 64px PNG로 줄인다(이 기기에만 저장)
async function smallIcon(file, size = 64) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("그림을 읽지 못했어요")); i.src = url; });
    const c = document.createElement("canvas"); c.width = c.height = size;
    const k = Math.min(size / img.width, size / img.height), w = img.width * k, hh = img.height * k;
    c.getContext("2d").drawImage(img, (size - w) / 2, (size - hh) / 2, w, hh);
    return c.toDataURL("image/png");
  } finally { URL.revokeObjectURL(url); }
}
export function createCraftFeed(ctx) {
  const defs = (id) => { for (const f of ctx.ext?.list("data", "settings.defs") ?? []) { let d = null; try { d = f(ctx); } catch { /* 이 애드온은 건너뛴다 */ } if (d?.id === id) return d.rows; } return null; };
  let sl = null; const mc = () => ctx.ext?.get("svc", "modcompat")?.mc ?? null;
  const slSave = async () => { await saveStealth(ctx.api, sl); await syncShell(ctx.api, sl).catch(() => {}); }, slAgain = async () => { if (sl.active) sl = await enableStealth(ctx.api, sl.active, sl); await slSave(); };
  return {
    has: (k) => !!ctx.ext?.get("svc", k) || !!ctx.ext?.get("tab", k) || !!ctx.ext?.get("screen", k),
    // 애드온이 내놓은 설정 칸: 읽고, 같은 곳에 저장한다
    rows: async (id) => { const R = defs(id); if (!R) return null; const o = {}; for (const r of R) if (r.type !== "open") o[r.key] = await r.load(); return o; },
    row: (id, k) => defs(id)?.find((r) => r.key === k) ?? null, set: async (id, k, v) => { const r = defs(id).find((x) => x.key === k); return r.save(v); }, open: (id, k) => defs(id).find((x) => x.key === k).open(),
    // 스텔스
    sl: async () => { setDuskOpen(true); sl = await loadStealth(ctx.api); return { L: PRESET_IDS.map((id) => [id, PRESETS[id].label]), s: sl }; }, slState: () => sl, slText: (id) => mergeLabels(id, sl.labels?.[id]),
    slOn: async (id) => { sl = await enableStealth(ctx.api, id, sl); await slSave(); }, slOff: async () => { sl = await disableStealth(ctx.api, sl); await slSave(); }, slSet: async (k, v) => { sl[k] = v; await slAgain(); },
    slTx: async (id, k, v) => { sl.labels = { ...sl.labels, [id]: { ...sl.labels?.[id], [k]: v } }; sl.active === id ? await slAgain() : await slSave(); },
    slIcon: async (id, f) => { const n = { ...sl.icons }; if (f) n[id] = await smallIcon(f); else delete n[id]; sl.icons = n; await slSave(); },
    slSee: async () => { const r = await runDiagnosis(ctx.api); return { lines: r.lines ?? [], all: [`계열: ${r.target ?? "알 수 없음"}`, ...Object.entries(r.counts).map(([k, v]) => `${k}: ${v}`), ...(r.db ? [`리스 설정: 채팅 테마 ${r.db.theme || "(없음)"}, 커스텀 CSS ${r.db.cssLen}자, 채팅 HTML ${r.db.htmlLen}자`, r.db.shell, ...(r.db.layout ?? []), ...(r.db.fold ?? [])] : []), ...(r.lines ?? [])].filter(Boolean).join("\n") }; },
    // 모듈 호환
    mc: () => (mc() ? 2 : ctx.ext?.get("svc", "modcompat") ? 1 : 0), mcBots: async () => { const L = await mc().listBots(), w = await mc().where().catch(() => ({ ci: -1 })); return { L: L.map((b) => ({ ci: b.ci, id: b.chaId, n: b.name })), now: w.ci }; }, mcSee: (ci) => mc().diagnose({ ci }), mcSet: (id, p) => mc().setBotCfg(id, p), mcFree: () => mc().unwrapChat(),
  };
}
