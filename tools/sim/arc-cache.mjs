// 새 기능(좌절·전환점·화면 밖·이번 판의 결·여파·인물의 하루·우연한 일)이 캐시에 주는 영향: 같은 대화를 끈 것/켠 것으로 돌려 비교. 모델 호출 없음.
// 사용: node tools/sim/arc-cache.mjs
import { run } from "./cache-pipeline.mjs";
import { applyArc } from "../../src/engine/arc.js";
import { applyRipple } from "../../src/engine/ripple.js";
const OFF = { arc: false, offscreen: false, grain: "off", ripple: false, routine: false, chance: "off" }, ON = { arc: true, offscreen: true, grain: "normal", ripple: true, routine: true, chance: process.env.CHANCE ?? "strong" };
const doc = (id, title) => ({ id, type: "Character", title, aliases: [], sections: [], metrics: [], links: [], tags: [] });
const prof = (id, summary) => ({ documentId: id, summary, coreTraits: ["차분함", "고집"], values: ["약속"], axes: { guardedness: 70, impulsivity: 20 } });
function folder(f, t) {
  f.wiki ??= { documents: { a: doc("a", "미나"), b: doc("b", "칼릭스") }, people: { profiles: { a: prof("a", "조용하지만 고집 센 검사"), b: prof("b", "왕위를 노리는 재상") } } };
  f.extra ??= {}; f.extra.goals ??= { "칼릭스": { name: "칼릭스", list: [{ goal: "왕위 찬탈", status: "active", prog: 40, first: 1, at: 1 }] } };
  const turn = f.cursor?.at ?? 0, when = `2026-01-${String(10 + (t >> 2)).padStart(2, "0")}`; for (const s of f.scenes ?? []) s.when = `${when} ${["08:00", "13:00", "18:30", "22:00"][t % 4]}`;   // 매 턴 시간대가 바뀌는 나쁜 경우
  const key = `_t${t}`; f.simDone ??= {}; if (f.simDone[key]) return; f.simDone[key] = 1;
  if (t === 5) applyArc(f, [{ kind: "setback", name: "칼릭스", by: "{{user}}", what: "음모가 들통남", lv: 3, shown: "hiding" }], { turn });
  if (t === 7) applyArc(f, [{ kind: "setback", name: "미나", by: "칼릭스", what: "결투에서 짐", lv: 2, shown: "" }], { turn });
  if ([8, 12, 16].includes(t)) applyArc(f, [{ kind: "turning", name: "미나", what: "스승의 죽음", from: "조용함", to: "먼저 나서서 지킴", left: "말수가 적음" }], { turn });
  if (t === 6) applyRipple(f, [{ kind: "ripple", where: "학교", what: "담장이 무너짐", who: "everyone", lv: 3, days: 4 }], { turn, when });
  if (t === 10) applyRipple(f, [{ kind: "ripple", where: "시장", what: "밀값이 두 배", who: "everyone", lv: 3, days: 10 }], { turn, when });
  if (t === 18) applyRipple(f, [{ kind: "ripple", where: "성문", what: "밤에는 닫힘", who: "everyone", lv: 3, days: 0 }], { turn, when });
}
const BASE = { turns: 40, folder };
const SC = { "이어붙이기(Gemini 4)": { model: "gemini-4-pro" }, "이어붙이기+system 모음": { model: "gemini-4-pro", hoist: true }, "캐시 맞춤만(Gemini 3)": { model: "gemini-3-pro-preview", append: false }, "캐시 맞춤+system 모음": { model: "gemini-3-pro-preview", append: false, hoist: true }, "Claude": { model: "claude-sonnet-4.5", cachePoint: true, append: false }, "리롤·새로고침": { model: "gemini-4-pro", at: { 12: { regen: true }, 20: { reload: true } } }, "30% 자르기": { model: "gemini-4-pro", limit: 8000 } };
const sum = (a, k) => a.reduce((n, r) => n + (r[k] ?? 0), 0), out = {}; let worse = 0;
for (const [n, sc] of Object.entries(SC)) { const off = await run({ ...BASE, ...sc, inject: OFF }), on = await run({ ...BASE, ...sc, inject: ON });
  const b = (r) => r.filter((x) => x.brk).map((x) => x.turn).join(","); if (b(on) !== b(off)) worse++;
  out[n] = { "깨진 턴(끔)": b(off) || "-", "깨진 턴(켬)": b(on) || "-", "평균 앞부분 일치 끔": +(sum(off, "pct") / off.length).toFixed(1), "켬": +(sum(on, "pct") / on.length).toFixed(1), "턴당 재사용 토큰 끔": Math.round(sum(off, "hitTok") / off.length), " 켬": Math.round(sum(on, "hitTok") / on.length), "턴당 새로 읽음 끔": Math.round(sum(off, "newTok") / off.length), "켬 ": Math.round(sum(on, "newTok") / on.length), "마지막 요청 끔": off.at(-1).allTok, "켬  ": on.at(-1).allTok }; }
console.table(out); console.log(worse ? `✖ 깨진 턴이 달라진 경우 ${worse}개` : "✔ 깨진 턴 변화 없음");
