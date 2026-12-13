// 캐싱 애드온(id cache, 12-13): 캐시 맞춤·⚡ 상자·캐시 진단 엔진. 장기기억 애드온의 자리(memory.cacheSlot)에 끼워 쓴다.
// 설정과 기록은 장기기억이 쓰던 저장 칸을 그대로 쓴다 → 켜고 꺼도 이어진다. 끄면 장기기억에 든 엔진으로 돌아간다.
import { cacheKit } from "../../src/data/cachekit.js";
export async function activate(api, ctx) {
  const log = (m) => console.log(`[Dusk 캐싱] ${m}`), slot = ctx.ext?.get?.("svc", "memory")?.cacheSlot;
  // 장기기억이 옛 버전이면 조용히 기다린다: 장기기억이 업데이트되면 본체가 이 애드온을 다시 켜 준다
  if (!slot) { log("장기기억 1.4.2 이상이 필요해요. 장기기억이 업데이트되면 저절로 켜져요."); return {}; }
  const kit = cacheKit(typeof __ADDON_VERSION__ === "string" ? __ADDON_VERSION__ : "");
  await slot.use(kit);
  return { deactivate: () => slot.drop(kit) };
}
