import test from "node:test";
import assert from "node:assert/strict";
import { FEATURES, findByWords, findFeatures, resolveFeature, wordHit } from "../src/engine/featurefind.js";
import { DEFS } from "../src/ui2/settings/defs.js";
import { TABS, SUBNAMES } from "../src/ui/tabs.js";

test("‘생리’로 찾으면 월경·임신 기록과 그 위치가 나온다", () => {
  const r = findFeatures("생리");
  assert.equal(r[0].t, "월경·임신 기록");
  assert.match(r[0].path, /성인 항목/);
});

test("띄어쓰기·가운뎃점이 달라도 찾는다", () => {
  assert.equal(findFeatures("월경 임신")[0].t, "월경·임신 기록");
  assert.equal(findFeatures("서사 관계")[0].t, "서사관계 전용 모드 · 자동 기록 세부");
  assert.ok(findFeatures("api 키").some((f) => /AI 모델/.test(f.t)));
  assert.ok(findFeatures("장기 기억 옮기기").some((f) => /장기 기억 옮기기/.test(f.t)), "11-19 제보: 기억 이사 메뉴 찾기");
});

test("이름에 든 낱말이 다른 말에만 든 것보다 먼저 나온다", () => {
  const r = findFeatures("호감");
  assert.equal(r[0].t, "호감 점수");
});

test("모든 낱말이 맞아야 한다 · 빈 검색은 빈 결과", () => {
  assert.deepEqual(findFeatures("월경 테마"), []);
  assert.deepEqual(findFeatures("   "), []);
});

test("꺼진 애드온의 기능은 off로 표시하고 맨 뒤로 보낸다", () => {
  // 2.2.9: Erosync 항목이 빠져서 장기기억 애드온을 끈 경우로 같은 규칙을 본다
  const r = findFeatures("관계도", FEATURES, { has: (id) => id !== "memory" });
  assert.ok(r.some((f) => f.addon === "memory" && f.off === true), "꺼진 애드온 기능은 off");
  const firstOff = r.findIndex((f) => f.off);
  assert.ok(firstOff >= 0 && r.slice(firstOff).every((f) => f.off), "꺼진 것은 맨 뒤");
});

test("모든 항목은 실제 탭·하위 화면을 가리키고 이름·위치가 있다", () => {
  const tabs = new Set(TABS.map((t) => t.id));
  for (const f of FEATURES) {
    assert.ok(f.t && f.path, JSON.stringify(f));
    assert.ok(tabs.has(f.tab), `${f.t}: 없는 탭 ${f.tab}`);
    if (f.sub) assert.ok(SUBNAMES[f.tab]?.[f.sub], `${f.t}: 없는 하위 화면 ${f.sub}`);
  }
  assert.equal(new Set(FEATURES.map((f) => f.t)).size, FEATURES.length);
});

test("2.2.6 게이지 배수·관계도 이전 턴을 찾는다", () => {
  assert.equal(findFeatures("게이지 배수")[0].t, "게이지 배수 (오를 때 · 내릴 때)");
  assert.ok(findFeatures("이전 턴").some((f) => f.t === "인물 관계도"));
  assert.equal(findFeatures("성인 항목 무작위")[0].t, "처음 등장 때 성인 항목 무작위로");
  assert.equal(findFeatures("장르 로어")[0].t, "성적 취향 장르 로어");
  assert.equal(findFeatures("버셀")[0].t, "Jev 재정렬 (선택)");
});
test("‘동시 처리’로 찾으면 지난 대화 분석 속도 설정이 나온다 (2.2.11)", () => {
  const r = findFeatures("동시 처리");
  assert.equal(r[0].t, "지난 대화 분석 속도 (묶음 크기·동시 처리)");
});

test("‘플러그인 허용’으로 찾으면 Dusk 기능 허용(플러그인 › 연동 설정)이 나온다", () => {
  const r = findFeatures("플러그인 허용");
  const f = r.find((x) => x.t === "다른 플러그인의 Dusk 기능 허용");
  assert.ok(f, "결과에 있어야 함");
  assert.equal(f.tab, "plugins"); assert.equal(f.sub, "interop");
});

test("장기기억 0.3.20 갈래 보기를 찾는다", () => {
  const f = findFeatures("분기").find((x) => x.t === "갈래 보기");
  assert.ok(f && f.tab === "branches" && f.addon === "memory");
});

test("인간다움: ‘묘사 지침’·‘캘린더’로 찾는다", () => {
  assert.ok(findFeatures("묘사 지침").some((f) => /묘사 지침/.test(f.t)));
  assert.ok(findFeatures("생일 약속").some((f) => /캘린더/.test(f.t)));
  assert.ok(findFeatures("겉과 속").some((f) => /섞인 마음/.test(f.t)));
  assert.ok(findFeatures("복합 감정").some((f) => /섞인 마음/.test(f.t)));
  assert.ok(findFeatures("클리셰").some((f) => /버릇 교정/.test(f.t)));
  assert.ok(findFeatures("BL").some((f) => /연애 범위/.test(f.t)));
  assert.ok(findFeatures("영어").some((f) => /기록은 한국어로/.test(f.t)));
  assert.ok(findFeatures("제미나이 4 캐시").some((f) => /이어붙이기/.test(f.t)));
});

test("찾기 판(2.5.7): 화면 글과 다른 말로 쳐도 지금 있는 자리로 잇는다", () => {
  const sets = DEFS.map((d) => ({ id: d.id, title: d.title, sub: d.sub ?? "" })), at = (q) => findByWords(q, sets);
  assert.ok(at("생리").some((r) => r.jump === "pot")); assert.ok(at("백필").some((r) => r.jump === "tools" && r.f.t === "지난 대화 분석"));
  assert.ok(at("취함").some((r) => sets.find((s) => s.id === r.set)?.title === "상태이상")); assert.ok(at("이성애").some((r) => /^dev\.romance/.test(r.set ?? "")));
  assert.ok(at("느려").some((r) => r.f.sub === "sizemeter")); assert.ok(at("어둡게").some((r) => r.f.tab === "settings" && r.f.sub === "theme")); assert.ok(at("토큰 아끼기").length);
  assert.deepEqual(at("가"), []); assert.deepEqual(at("장기설정화면"), []); assert.deepEqual(findByWords("생리", sets, { has: () => false }), []);
});
test("찾기 판: 옛 설정 항목은 모두 새 설정 칸이나 기억 탭 안쪽으로 이어진다", () => {
  const sets = DEFS.map((d) => ({ id: d.id, title: d.title, sub: d.sub ?? "" }));
  for (const f of FEATURES.filter((x) => x.mem && x.mem.homeSub)) { const r = resolveFeature(f, sets); assert.ok(r.set || r.jump, f.t); }
  assert.ok(FEATURES.filter((f) => resolveFeature(f, sets).set).length >= 30);
  assert.ok(wordHit("옛 대화 자르기", "대화 옛")); assert.ok(!wordHit("옛 대화", "옛 기억"));
});
