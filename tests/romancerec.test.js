// 12-04 모순 엔진: 기록기 줄 → 저장 → 리롤 되돌리기 → 모순 단계 · 다음 날 어색함 · '하필 그때' · 메인 지침(같은 상태 = 같은 글)
import test from "node:test";
import assert from "node:assert/strict";
import { fromStage2, parseLines } from "../src/engine/memorylines.js";
import { validate } from "../src/engine/memoryprompt.js";
import { applyAnalysis } from "../src/engine/memoryapply.js";
import { revertRom, romPair, romPerson, exceptCount, stepRom, interruptChance, interruptFires, seeded } from "../src/engine/romancerec.js";
import { romanceLines } from "../src/engine/romancecue.js";
import { pairState, towardMods, stage10 } from "../src/engine/romancestyle.js";

const SRC = "민지는 평소처럼 무표정했지만 \"길 미끄러워.\" 하며 선생님 손을 먼저 잡았다. 처음으로 이름을 불렀다 \"현우야.\"";
const known = [{ name: "민지" }, { name: "{{user}}" }];
const linesOf = (t) => parseLines(t);

test("기록기 줄 → 검증: 인용이 본문에 있어야 하고, 가벼운 지침은 처음들·몸의 신호만", () => {
  const raw = ["except|{{user}}|먼저 손 안 내밂|손을 먼저 잡음|길 미끄러워", "except|{{user}}|말수 적음|길게 말함|지어낸 인용", "firstact|{{user}}|이름 부르기|현우야",
    "contra|무덤덤|옆자리를 비워 둠|칭찬할 때|look", "guess|{{user}}|그냥 학생", "unsaid|{{user}}|같이 있어서 좋았어", "noted|{{user}}|시럽 두 번", "joke|{{user}}|뒷자리 요금 = 컵라면", "tell|귀가 빨개짐"].join("\n");
  const full = fromStage2(linesOf(raw), "민지", { known, source: SRC });
  assert.deepEqual(full.rom.map((x) => x.kind), ["except", "firstact", "contra", "guess", "unsaid", "noted", "joke", "tell"], "지어낸 인용의 except는 버림");
  const lite = fromStage2(linesOf(raw), "민지", { known, source: SRC, light: true });
  assert.deepEqual(lite.rom.map((x) => x.kind), ["firstact", "tell"]);
  const v = validate({ people: [], rom: full.rom });
  assert.equal(v.rom.length, 8);
});

const seedFolder = () => ({ people: {}, scenes: [{ id: "s1", at: 0, who: ["민지", "{{user}}"] }], emo: { "민지>{{user}}": { from: "민지", to: "{{user}}", tags: { attraction: 6 }, log: [] }, "{{user}}>민지": { from: "{{user}}", to: "민지", tags: { attraction: 6 }, log: [] } } });
const rom = (raw) => validate({ people: [], rom: fromStage2(linesOf(raw), "민지", { known, source: SRC }).rom }).rom;

test("저장 → 리롤로 사라진 응답의 기록은 되돌린다", () => {
  const f = seedFolder();
  applyAnalysis(f, { rom: rom("except|{{user}}|먼저 손 안 내밂|손을 먼저 잡음|길 미끄러워\ncontra|무덤덤|옆자리를 비워 둠|칭찬할 때|look\ntell|귀가 빨개짐") }, { at: 1, h: "h1", mid: "m1" });
  applyAnalysis(f, { rom: rom("guess|{{user}}|그냥 학생\ntell|귀가 빨개짐") }, { at: 2, h: "h2", mid: "m2" });
  assert.equal(exceptCount(f, "민지", "{{user}}"), 1);
  assert.equal(romPerson(f, "민지").tells[0].n, 2, "같은 신호는 횟수만");
  assert.equal(romPair(f, "민지", "{{user}}").guess.text, "그냥 학생");
  revertRom(f, (s) => s.hash !== "h2");   // 둘째 응답을 리롤
  assert.equal(romPair(f, "민지", "{{user}}").guess, null);
  assert.equal(romPerson(f, "민지").contra.look.surf, "무덤덤", "살아 있는 응답의 기록은 그대로");
  revertRom(f, () => false);
  assert.equal(exceptCount(f, "민지", "{{user}}"), 0);
  assert.equal(romPerson(f, "민지").contra.look, undefined);
});

test("모순 단계: 숨김 → 새어 나옴 → (눈치 빠른 인물이 장면에 있으면) 남이 눈치챔, 한 번에 건너뛰지 않는다", () => {
  const f = seedFolder();
  f.scenes = [{ id: "s1", at: 0, who: ["민지", "{{user}}", "호시노"] }];
  f.wiki = { documents: { h: { title: "호시노" } }, people: { profiles: { h: { axes: { perceptiveness: 82 } } } } };
  applyAnalysis(f, { rom: rom("contra|무덤덤|옆자리를 비워 둠|칭찬할 때|look\nexcept|{{user}}|먼저 손 안 내밂|손을 먼저 잡음|길 미끄러워") }, { at: 1, h: "a" });
  assert.equal(romPair(f, "민지", "{{user}}").cs.s, 1, "끌림 6이면 바로 새어 나옴");
  applyAnalysis(f, {}, { at: 2, h: "b" }, { contra: { pace: "slow" } });
  assert.equal(romPair(f, "민지", "{{user}}").cs.s, 1, "느리게: 6응답은 기다림");
  applyAnalysis(f, {}, { at: 8, h: "c" }, { contra: { pace: "slow" } });
  assert.equal(romPair(f, "민지", "{{user}}").cs.s, 2);
  assert.equal(romPair(f, "민지", "{{user}}").cs.by, "호시노");
  applyAnalysis(f, {}, { at: 9, h: "d" }, { contra: { on: false } });
  assert.equal(romPair(f, "민지", "{{user}}").cs.s, 2, "꺼 두면 판정 안 함");
});

test("하필 그때: 무르익지 않으면 0, 같은 (채팅·메시지 수)면 늘 같은 결과, 끄면 0", () => {
  const f = seedFolder();
  assert.ok(interruptChance(f, "민지", "{{user}}") > 0);
  f.emo["{{user}}>민지"].tags.attraction = 2;
  assert.equal(interruptChance(f, "민지", "{{user}}"), 0);
  f.emo["{{user}}>민지"].tags.attraction = 8;
  const a = [...Array(200).keys()].map((n) => interruptFires(f, "민지", "{{user}}", n));
  assert.deepEqual(a, [...Array(200).keys()].map((n) => interruptFires(f, "민지", "{{user}}", n)), "다시 요청해도 같다");
  assert.ok(a.some(Boolean) && !a.every(Boolean));
  assert.equal(interruptChance(f, "민지", "{{user}}", { mode: "off" }), 0);
  assert.equal(interruptChance(f, "민지", "{{user}}", { mode: "manual", pct: 30 }), 0.3);
  assert.equal(seeded("x"), seeded("x"));
});

test("다음 날 어색함: 처음 한 일 뒤 장면이 바뀌면 시드 확률로 그 장면 동안만", () => {
  let hit = 0;
  for (let i = 0; i < 40; i++) {
    const f = seedFolder(); f.scenes[0].id = "s" + i;
    applyAnalysis(f, { rom: rom("firstact|{{user}}|이름 부르기|현우야") }, { at: 1, h: "a" + i });
    f.scenes.push({ id: "n" + i, at: 2, who: ["민지", "{{user}}"] });
    applyAnalysis(f, {}, { at: 2, h: "b" + i });
    const p = romPair(f, "민지", "{{user}}");
    if (p.awk) { hit++; assert.equal(p.awk.scene, "n" + i); }
    assert.equal(p.big, undefined, "한 번만 굴린다");
  }
  assert.ok(hit > 5 && hit < 35, `약 절반 (${hit}/40)`);
});

test("메인 지침: 같은 상태면 같은 글, {{user}}의 마음 줄은 없음, 꺼 두면 예전 글", () => {
  const f = seedFolder();
  f.wiki = { documents: { d: { title: "민지" } }, people: { profiles: { d: { axes: { emotionalExpressiveness: 20, relationshipPersistence: 85, warmth: 75, selfAssurance: 35 }, axesEmpty: [] } } } };
  applyAnalysis(f, { rom: rom("contra|무덤덤|옆자리를 비워 둠|칭찬할 때|look\nguess|{{user}}|그냥 학생\nnoted|{{user}}|시럽 두 번") }, { at: 1, h: "a" });
  const opt = { contra: { interrupt: { mode: "off" } } };
  const A = romanceLines(f, { ...opt, messageCount: 10 }).join("\n"), B = romanceLines(f, { ...opt, messageCount: 11 }).join("\n");
  assert.equal(A, B, "메시지 수만 바뀌면 글이 같다(캐시)");
  assert.match(A, /stage 6\/10/); assert.match(A, /숨기는 순정파/); assert.match(A, /thinks \{\{user\}\} sees them as "그냥 학생"/);
  assert.ok(!/^- \{\{user\}\} →/m.test(A), "유저 마음 줄 없음");
  assert.match(A, /contradiction: shows "무덤덤"/);
  assert.equal(pairState(f, "민지", "{{user}}", { axes: f.wiki.people.profiles.d.axes }).key, "crossed");
  assert.equal(stage10(6)[0], "drawn");
  assert.ok(!/contradiction/.test(romanceLines(f, { contra: { on: false } }).join("\n")));
});

test("이 사람 앞에서의 성격: 너한테만 횟수만큼 경계심↓·감정 표현↑, 빈 축은 건드리지 않음", () => {
  const f = seedFolder();
  applyAnalysis(f, { rom: rom("except|{{user}}|먼저 손 안 내밂|손을 먼저 잡음|길 미끄러워") }, { at: 1, h: "a" });
  const mods = towardMods(f, { axes: { guardedness: 70, emotionalExpressiveness: 30, warmth: 50 }, axesEmpty: ["warmth"] }, "민지", "{{user}}");
  const g = mods.find((m) => m.key === "guardedness"), e = mods.find((m) => m.key === "emotionalExpressiveness");
  assert.ok(g.to < 70 && e.to > 30);
  assert.ok(!mods.some((m) => m.key === "warmth"));
  assert.equal(stepRom({}, { at: 1 }).length, 0);
});

test("인물 합치기: 모순 엔진 기록도 새 이름으로 옮기고 겹치면 합친다", async () => {
  const { relinkNames } = await import("../src/engine/memoryuser.js");
  const f = seedFolder();
  f.romance = { events: [], pairs: { "시로>{{user}}": { a: "시로", b: "{{user}}", except: [{ did: "x" }], exceptN: 1 }, "시로코>{{user}}": { a: "시로코", b: "{{user}}", except: [{ did: "y" }], exceptN: 2 } }, people: { "시로": { name: "시로", tells: [{ text: "귀" }] } } };
  relinkNames(f, ["시로"], "시로코");
  assert.deepEqual(Object.keys(f.romance.pairs), ["시로코>{{user}}"]);
  assert.equal(exceptCount(f, "시로코", "{{user}}"), 3);
  assert.equal(romPerson(f, "시로코").tells[0].text, "귀");
});

test("되돌리기용 이전 값은 한 단계만 남는다(저장이 커지지 않게)", () => {
  const f = seedFolder();
  for (let i = 0; i < 5; i++) applyAnalysis(f, { rom: rom(`guess|{{user}}|추측${i}`) }, { at: i + 1, h: "g" + i });
  const g = romPair(f, "민지", "{{user}}").guess;
  assert.equal(g.text, "추측4"); assert.equal(g.back.text, "추측3"); assert.equal(g.back.back, undefined);
});
