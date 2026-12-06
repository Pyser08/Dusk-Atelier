import test from "node:test";
import assert from "node:assert/strict";
import { seedWikiCandidates, applyStoryAdult, groundedAdultLines, rerollWikiCandidates, normalizeSeedOpt } from "../src/engine/adultseed.js";
import { addStoryUserAdult, rerollUserAdult, userAdultList } from "../src/engine/useradult.js";
import { nsfwFrom } from "../src/engine/recorder.js";

const mk = (desire = "", kink = "") => ({ revision: 0, documents: { a: { id: "a", type: "Character", title: "하루" } },
  people: { profiles: { a: { documentId: "a", name: "하루", createdAt: "2026-12-01T00:00:00Z", sexualDesire: { text: desire }, paraphilia: { text: kink } } }, candidates: {} } });

test("로어북에 있는 칸엔 무작위가 안 붙고, 빈 칸만 채운다", () => {
  const w = mk("뒤에서 안기는 걸 좋아한다", "미확인");
  seedWikiCandidates(w, [], {});
  assert.equal(w.people.profiles.a.sexualDesire.text, "뒤에서 안기는 걸 좋아한다");
  const k = w.people.profiles.a.paraphilia.text;
  assert.ok(k && !k.includes("미확인"), "미확인 자리는 무작위로 바뀜");
});
test("추정 줄은 근거가 아니라 무작위가 대신한다", () => {
  const w = mk("<추정> 다정한 쪽일 것", "");
  assert.equal(groundedAdultLines(w, "a", "sexual_desire").length, 0);
  seedWikiCandidates(w, [], {});
  assert.ok(!w.people.profiles.a.sexualDesire.text.includes("<추정>"));
});
test("로어북 확인 전이면 기다린다", () => {
  const w = mk(), seeded = [];
  assert.deepEqual(seedWikiCandidates(w, seeded, { ready: () => false }), []);
  assert.equal(seeded.length, 0);
  assert.deepEqual(seedWikiCandidates(w, seeded, { ready: () => true }), ["a"]);
});
test("대화에서 드러나면 바로 반영하고 그 칸의 무작위 줄은 뺀다(잠근 건 남김)", () => {
  const w = mk(); seedWikiCandidates(w, [], {});
  const seedK = Object.values(w.people.candidates).filter((c) => c.axis === "paraphilia");
  assert.ok(seedK.length);
  assert.ok(applyStoryAdult(w, "a", "paraphilia", "스타킹에 집착한다", { quote: "스타킹 신어 줘" }));
  assert.equal(w.people.profiles.a.paraphilia.text, "스타킹에 집착한다");
  assert.ok(!Object.keys(w.people.candidates).some((id) => id.startsWith("candidate_seed_a_paraphilia")));
  assert.ok(Object.values(w.people.candidates).some((c) => c.axis === "sexual_desire" && c.id.startsWith("candidate_seed_")), "다른 칸 무작위는 그대로");
  assert.equal(applyStoryAdult(w, "a", "paraphilia", "스타킹에 집착한다"), false, "같은 줄은 한 번만");
  assert.equal(rerollWikiCandidates(w, "a", normalizeSeedOpt({}), 1) >= 0, true);
  assert.ok(w.people.profiles.a.paraphilia.text.split("\n").length === 1, "다시 뽑기도 대화에서 나온 칸엔 안 붙음");
});
test("나({{user}}): 대화에서 나온 칸은 무작위가 빠지고 다시 뽑아도 안 붙음", () => {
  const f = {}; rerollUserAdult(f, "나", normalizeSeedOpt({}));
  addStoryUserAdult(f, "sexual_desire", "느리게 하는 걸 좋아한다");
  const d = userAdultList(f).filter((x) => x.axis === "sexual_desire");
  assert.deepEqual(d.map((x) => x.src), ["story"]);
  rerollUserAdult(f, "나", normalizeSeedOpt({}));
  assert.deepEqual(userAdultList(f).filter((x) => x.axis === "sexual_desire").map((x) => x.src), ["story"]);
});
test("기록기 kinkof 줄 읽기", () => {
  const r = nsfwFrom("kinkof|하루|kink|발에 끌린다|발 좀 보여줘\nkinkof|하루|desire|주도하는 걸 좋아한다|\n", ["하루"]);
  assert.deepEqual(r.map((x) => [x.kind, x.axis, x.text]), [["adultpref", "paraphilia", "발에 끌린다"]], "인용 없으면 버림");
});

import { detectInPrompt, toggleLoreOff } from "../src/engine/lorelog.js";
test("신고 #100: 꺼진 토글 로어북은 로그에 안 나온다", () => {
  const e = { comment: "음란 자기소개", key: "", alwaysActive: true, content: "{{#when::toggle::lewdintro}}처음 만난 사람에게 음란한 자기소개를 길게 늘어놓는다{{/when}}" };
  const prompt = "처음 만난 사람에게 음란한 자기소개를 길게 늘어놓는다";
  assert.equal(toggleLoreOff(e, { toggle_lewdintro: "0" }), true);
  assert.equal(detectInPrompt([{ entry: e, src: "모듈" }], prompt, { vars: { toggle_lewdintro: "0" } }).length, 0);
  assert.equal(detectInPrompt([{ entry: e, src: "모듈" }], prompt, { vars: { toggle_lewdintro: "1" } }).length, 1);
  assert.equal(detectInPrompt([{ entry: e, src: "모듈" }], prompt, {}).length, 1, "값을 모르면 예전처럼");
});
test("신고 #101: 키 일치 로어북은 어떤 키로 켜졌는지 보여 준다", () => {
  const e = { comment: "학교", key: "교실, 복도", content: "학교는 언덕 위에 있고 낡은 종탑이 하나 있다" };
  const r = detectInPrompt([{ entry: e, src: "캐릭터" }], "학교는 언덕 위에 있고 낡은 종탑이 하나 있다", { scan: "복도에서 마주쳤다" });
  assert.equal(r[0].w, "키 일치 · 복도");
});
import { isPlaceholderName } from "../src/engine/tempname.js";
test("신고 #102: 장소·소속이 붙은 가칭도 코드로 추적", () => {
  for (const n of ["사무실 여자", "사무실여자", "편의점 알바", "옆집 남자"]) assert.ok(isPlaceholderName(n), n);
  for (const n of ["윤여자", "김하은", "마이트 가이", "휴우가 네지"]) assert.ok(!isPlaceholderName(n), n);
});
