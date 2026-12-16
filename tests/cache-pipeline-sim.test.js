// 12-10 캐시 회귀 시험: 장기기억 훅 전체를 실제 코드로 여러 턴 돌려(tools/sim/cache-pipeline.mjs) 예상 밖 깨짐이 없는지 본다.
// 깨짐 = 직전 요청이 이번 요청 앞부분으로 남는 비율이 앞 턴보다 크게 떨어짐. 허용 = 30% 자르기가 경계를 옮긴 턴·고정 지침을 처음 옮긴 턴.
import test from "node:test";
import assert from "node:assert/strict";
import { run, SCENARIOS } from "../tools/sim/cache-pipeline.mjs";
const quiet = async (f) => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
// [허용 깨짐, 최소 평균%] (12-10 5차: Gemini 4는 직전 요청 갈라진 뒤가 2,050토큰을 넘어도 깨짐으로 셈) — risuCut4: 리스가 매 턴 밀어 자르는 작은 최대 컨텍스트(자르기를 배우면 6턴마다), postVar4: 가끔 바뀌는 고정 지침(깨짐 상한 4번)
const CASES = { base3: [0, 85], base4: [0, 85], hoist4: [0, 85], depthLore4: [0, 85], frontVar4h: [0, 85], choices4: [0, 85], reload4: [0, 85], gap4: [0, 85], same4: [0, 85], depth0_4h: [0, 85], cut4: [2, 85], combo4: [4, 85], risuCut4: [4, 80], postVar4: [4, 70], wikiStay3h: [0, 70],
  retry4: [0, 85], retry3: [1, 85], wikiGap4: [0, 85], coldStatic4: [1, 80], alt4: [0, 85], prefill4: [1, 85],
  bigPostVar4: [0, 90], smallPost4: [0, 85], trailNL4: [0, 85], aux4: [0, 85], oneOff4: [0, 85], bigDepth0_4: [0, 85],
  wrap4: [0, 85], wrapRegen4: [0, 85], wrapPost4: [1, 85], wrapBigVar4: [0, 90], wrapBigVarPre4: [0, 90], wrapBigVar4off: [99, 40], custom3h: [0, 85], custom4h: [0, 85], regenPost4: [1, 85], regenPost4noOL: [1, 85],
  group4: [1, 85], depthS4_4: [2, 85], depthS4_4u: [2, 85], depthS4_3: [1, 85], depthS8_3: [1, 80], depthS2_4big: [1, 85], depthS4_claude: [1, 60], depthV4_4u: [2, 85], depthV4_4a: [2, 85], depthV4_3u: [0, 75], depthS4_4a: [2, 85], depthOn3_4: [1, 85], hypa4: [1, 85], claude4: [0, 85], swipe4: [0, 85], editPrevAi4: [0, 85] };   // 7차: 그룹 채팅·하이파·Claude 전환·스와이프·이미 보낸 응답 고치기   // 6차: 감싸개 + 내 말 뒤 큰 바뀌는 글(올리기 기본 켬)·프리필   // 5차: 내 말 뒤 큰 바뀌는 칸(Gemini 4 끝 2천 토큰 규칙)·작은 고정 지침·글 끝 줄바꿈·보조 호출·한 턴 다른 모델   // 12-10 4차: 재시도·위키 빠진 턴·쉰 뒤 고정 지침·두 채팅·프리필   // wikiStay3h: 이어붙이기 끈 Gemini 3 + system 모으는 연결, 위키가 오래 같다가 바뀜
for (const [name, [allowed, minAvg]] of Object.entries(CASES)) {
  test(`캐시 시뮬 ${name}: 예상 밖 깨짐 ${allowed}번 이하`, async () => {
    const rows = await quiet(() => run(SCENARIOS[name])), bad = rows.filter((r) => r.brk);
    const avg = rows.slice(2).reduce((a, r) => a + r.pct, 0) / Math.max(1, rows.length - 2);   // 매 턴 낮게 머무는 경우(깨짐이 '떨어짐'으로 안 잡힘)
    assert.ok(avg >= minAvg, `${name}: 평균 ${avg.toFixed(0)}% — ${rows.map((r) => r.pct).join(" ")}`);
    assert.ok(bad.length <= allowed, `${name}: ${rows.map((r) => (r.brk ? `[${r.pct}]` : r.pct)).join(" ")}\n${bad.map((r) => `턴 ${r.turn} ${r.pct}% …${r.at}…`).join("\n")}`);
  });
}

test("캐시 시뮬 seedVol4: 글 끝 공백 탓에 '바뀌는 글'로 잘못 저장된 프리셋이 식은 턴에 제자리로 돌아온다", async () => {
  const rows = await quiet(() => run(SCENARIOS.seedVol4)), f = rows.presetFront.join("");
  assert.match(f.slice(-5), /^1+$/, f);
});

test("캐시 시뮬 editPrevAi4: 이미 보낸 응답에서 사용자가 지운 문장은 다시 보내지 않는다(보낸 글 유지가 되돌리던 문제)", async () => {
  const rows = await quiet(() => run(SCENARIOS.editPrevAi4)); assert.equal(rows.editLeak[0], "응답 4:false", JSON.stringify(rows.editLeak));
});
test("캐시 시뮬 wrapBigVar4off: 옮기기 설정이 꺼져 있으면(기본) 매 턴 알림", async () => {
  const rows = await quiet(() => run(SCENARIOS.wrapBigVar4off)); assert.ok(rows.stuck.length >= 10, rows.stuck.join(","));
  const on = await quiet(() => run(SCENARIOS.wrapBigVar4)); assert.equal(on.stuck.length, 0);
});
test("12-10 신고 #148: Dusk 없이 user로 끝나는 요청을 Dusk가 assistant로 끝나게 만들지 않는다(이어쓰기·프리필 뒤 지침, Gemini 400)", async () => {
  for (const name of ["contD0_4", "contD0_3", "contD0_4h", "contWiki4", "preSys4", "preSysVar4", "preSysVar3h", "regenD0_4", "prefill4", "wrapBigVarPre4"]) {
    const rows = await quiet(() => run(SCENARIOS[name])); assert.deepEqual(rows.endModel ?? [], [], `${name}: 턴 ${(rows.endModel ?? []).join(",")}`);
  }
  const pv = await quiet(() => run(SCENARIOS.preSysVar4)); assert.ok(pv.slice(-3).every((r) => r.pct >= 85 && !r.brk), pv.map((r) => r.pct).join(" "));
});
test("12-11 배치 검사: 대화 순서가 바뀌거나 원래 글이 빠지는 턴이 없다(깊이 블록·감싸개·하이파·Claude 등)", async () => {
  for (const name of ["base4", "base3", "depthS4_4", "depthV4_4u", "depthV4_4a", "depthS8_3", "depthOn3_4", "wrapBigVar4", "hypaV3_4", "claudeCP", "sysChat4", "noMemo4", "alt4", "cut4", "risuCut4", "contD0_4", "preSysVar4", "group4", "combo4"]) {
    const rows = await quiet(() => run(SCENARIOS[name]));
    assert.deepEqual(rows.orderBad ?? [], [], `${name}: 순서 ${(rows.orderBad ?? []).join(",")}`); assert.deepEqual(rows.lost ?? [], [], `${name}: 빠짐 ${(rows.lost ?? []).join(" | ")}`);
  }
});

test("12-16 리스가 안 자르고(최대 컨텍스트 큼) 기억 분석이 크게 밀려도, Dusk가 한도를 크게 넘기 전에 잘라 요청이 끝없이 커지지 않는다", async () => {
  for (const n of ["sole4", "sole3"]) {
    const rows = await quiet(() => run(SCENARIOS[n])), bad = rows.filter((r) => r.brk), max = Math.max(...rows.map((r) => r.allTok ?? 0));
    assert.ok(max < 19000, `${n}: 요청 최대 ${max}`); assert.ok(bad.length <= 2, `${n}: 끊긴 턴 ${bad.length}`);
  }
});
