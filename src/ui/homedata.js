// 홈이 보여 주는 정보(화면과 분리): 옛 홈(screens/home.js)과 새 홈(ui2/screens/home2)이 함께 쓴다 → 같은 글·같은 숫자.
import { readState } from "./screens/homestate.js";
import { castCount, injectLine, injectedCount, usageOf } from "../engine/memoryusage.js";
import { openItems } from "../engine/openitems.js";
import { memoryGlobalOn } from "../engine/memoryswitch.js";
import { injectReasonText } from "../engine/tokens.js";
import { mem } from "./memstate.js";

export const hhmm = (ms) => ms ? new Date(ms).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false }) : "";
export const recentOf = (folder, n = 3) => {
  // 신고 #377: 기억 1만 개를 모두 새로 만들어 줄 세우지 않고 가장 최근 n개만 들고 있는다(같은 시각이면 먼저 나온 것이 앞 — 줄 세운 것과 같음)
  const top = [];
  if (n > 0) for (const p of Object.values(folder?.people ?? {})) for (const r of p.records ?? []) {
    if (r.orphan) continue; const ms = r.at_ms ?? 0; if (top.length >= n && !(ms > top.at(-1).ms)) continue;
    let i = top.length; while (i > 0 && ms > top[i - 1].ms) i--;
    top.splice(i, 0, { who: p.name, ms, act: r.act, g: r.g }); if (top.length > n) top.pop();
  }
  return top;
};

// 장기 기억 상태 줄: kind = off | err | on | prep (kit.statusCard와 같은 이름)
export function memoryStatus(s) {
  if (!s.cur) return { kind: "off", text: "채팅을 열면 여기에 기억 상태가 보여요." };
  const { sw, idx, last } = s;
  if (!sw?.memory?.on) return { kind: "off", text: sw?.memory?.reason === "global-off" ? "모든 채팅에서 꺼져 있어요." : "이 채팅에서는 꺼져 있어요." };
  if (s.lost) return { kind: "err", text: "저장된 기억을 지금 읽지 못했어요. 리스를 새로고침해 주세요." };   // 신고 #362
  if (idx?.bots?.[s.cur.chaId]?.paused) return { kind: "err", text: "연속으로 실패해서 자동 기록이 멈췄어요. 기억을 껐다 켜면 다시 시작해요." };
  if (!last) return { kind: "prep", text: "켜져 있어요. 평소처럼 채팅하면 AI가 지난 일을 알아서 기억해요." };
  return { kind: last?.injected ? "on" : "prep", text: injectLine(last, last ? hhmm(last.at) : "", injectReasonText(last?.reason)) };
}
export const CACHE_HINT = { on: "캐싱만 쓰려면 이 스위치만 꺼 주세요. 장기기억 애드온을 지우면 캐싱도 꺼져요.", off: "기억 기능만 꺼졌고 캐싱은 그대로예요. 장기기억 애드온은 지우지 마세요." };

// 한 번에 읽기: 머리·숫자·최근 기록·이어서 하기
export async function homeData(ctx) {
  let s = { M: null };
  try { s = await readState(ctx); } catch { /* 열린 채팅 없음 */ }
  let globalOn = null;
  if (s.M?.switches) { try { globalOn = memoryGlobalOn(s.idx ?? await s.M.store.getIndex()); } catch { globalOn = null; } }
  const people = Object.entries(s.folder?.people ?? {}).filter(([, p]) => !p.orphan);
  const nums = s.cur ? {
    n1: usageOf(s.folder).total, n2: injectedCount(s.last), n3: castCount(s.folder),
    n4: (() => { try { return openItems(s.folder ?? {}).length; } catch { return 0; } })(),
  } : null;
  return {
    s, globalOn, nums, people,
    title: s.cur ? [s.cur.botName || "이름 없는 봇", s.cur.chatName ? ` · ${s.cur.chatName}` : ""].join("") : "열린 채팅이 없어요",
    status: memoryStatus(s),
    recent: s.cur ? recentOf(s.folder, 8) : [],
    whoRecent: [...new Set(recentOf(s.folder, 12).map((r) => r.who).filter(Boolean))].slice(0, 2),
    canAnalyze: !!(s.cur && s.M),
  };
}
// 장기 기억 '모든 채팅' 켜고 끄기 — 알림 글까지 옛 홈과 같게
export async function setMemoryEverywhere(ctx, s, v) {
  try {
    await s.M.switches.setMemoryEverywhere(v);
    ctx.toast(v ? "모든 채팅에서 장기 기억을 켰어요. 다음 응답부터 기록돼요." : "모든 채팅에서 장기 기억을 껐어요. 쌓인 기억은 그대로예요.");
    return true;
  } catch (e) { ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); return false; }
}
// 인물 위키(기록 보기)로 가기: name이 없으면 전체
export function openWiki(ctx, d, name) {
  const m = mem(ctx);
  m.botId = d.s.cur?.chaId ?? m.botId; m.chatIndex = d.s.cur?.ti ?? m.chatIndex; m.tab = "people";
  m.personKey = name ? (d.people.find(([, p]) => p.name === name)?.[0] ?? "") : ""; m.page = "detail";
  ctx.go("memory");
}
// 홈 숫자·'전체 보기'에서 기억 탭 안쪽 화면으로 바로(memory/index.js의 m.jump). jump: story | open | people …
export const openMem = (ctx, jump) => { mem(ctx).jump = jump; ctx.go("memory"); };
// '지난 대화 분석': 다 분석된 채팅이면 첫 화면엔 단추가 없어서, 늘 분석 칸이 있는 도구 화면으로 보낸다
export const openAnalyze = (ctx) => openMem(ctx, "tools");
