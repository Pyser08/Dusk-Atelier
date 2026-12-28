// 달 화면의 성인 탭: 기록을 읽어 만든 값(d)을 칸마다 고쳐 저장하고 다시 읽었을 때 그대로인지 본다
import test from "node:test";
import assert from "node:assert/strict";
import { readAdult, adultSlots, putAdult, candAct } from "../src/ui/screens/memory/adultfeed.js";
import { createEmptyWikiScope } from "../src/engine/pot/wiki-schema.js";
import { createBlankPerson, ensureProfile } from "../src/engine/wikiedit.js";

const J = JSON.stringify;
const make = () => {
  let w = createBlankPerson(createBlankPerson(createEmptyWikiScope({ characterId: "c", chatKey: "k" }), "세라"), "도윤");
  for (const id of Object.keys(w.documents)) w = ensureProfile(w, id);
  const [a, b] = Object.values(w.documents);
  const nsfw = { sexual: { eroticInterest: 40, sexualSpontaneity: 30, sexualOpenness: 50, sexualMomentum: 20 }, axes: { initiative: 60 }, pref: { f: 20, m: 70, x: 10 }, by: "ai", log: [], seduction: null, humor: null,
    positions: [{ label: "집", kind: "place", preference: "preferred", reason: "편해서" }, { label: "공원", kind: "place", preference: "neutral", reason: "" }], tags: { likes: ["대화"], limits: ["재촉"] }, zones: [{ part: "neck", level: 2, note: "간지럼" }], keepMe: 1 };
  const f = { wiki: w, cursor: { at: 4 }, scenes: [], people: {}, nsfw: { [a.id]: nsfw, [b.id]: structuredClone(nsfw) },
    life: { turn: 4, p: { [a.id]: { lust: 30, fat: 10, mood: { joy: 40 }, sex: { n: 2, by: { 도윤: { name: "도윤", n: 2 } } }, uses: { 산책: 2 }, trace: [] } } },
    drive: { turn: 4, rest: {}, log: [], goals: { "세라>도윤": { actor: "세라", target: "도윤", kind: "romance", rung: 1, desire: 40, want: "이야기", move: "말 걸기", last: null } } } };
  return { f, a: f.wiki.documents[a.id], b };
};
const save = (f, doc, d, fn) => { const base = new Map(adultSlots(d).map(([k, v]) => [k, J(v)])); fn(d); const dirty = adultSlots(d).filter(([k, v]) => J(v) !== base.get(k)).map(([k, v]) => [k, v, JSON.parse(base.get(k))]); putAdult(f, f.wiki.documents[doc.id], d, dirty); return [dirty.map((x) => x[0]), readAdult(f, f.wiki.documents[doc.id])]; };

test("칸마다: 고친 칸만 저장되고 다시 읽으면 그대로다", () => {
  const cases = {
    goals: [(d) => { d.goals[0].rung = 2; d.goals[0].desire = 70; d.goals[0].move = "산책 가기"; }, (d) => assert.deepEqual([d.goals[0].rung, d.goals[0].desire, d.goals[0].move], [2, 70, "산책 가기"])],
    rest: [(d) => { d.rest = 2; }, (d) => assert.ok(d.rest > 0)],
    life: [(d) => { d.life.lust = 55; }, (d) => assert.deepEqual([d.life.lust, d.life.fat], [55, 10])],
    mood: [(d) => { d.mood.anxiety = 20; }, (d) => assert.deepEqual([d.mood.joy, d.mood.anxiety], [40, 20])],
    partners: [(d) => { d.partners[0][1] = 5; }, (d) => assert.equal(d.partners[0][1], 5)],
    fert: [(d) => { d.fert.body = "large"; d.fert.contra = "pill"; }, (d) => assert.deepEqual([d.fert.body, d.fert.contra], ["large", "pill"])],
    hist: [(d) => { d.hist.push(["birth", "", ""]); }, (d) => assert.equal(d.hist.length, 1)],
    mult: [(d) => { d.mult = 15; }, (d) => assert.equal(d.mult, 15)],
    boost: [(d) => { d.boost.para = 0; }, (d) => assert.deepEqual(d.boost, { desire: 1, para: 0 })],
    num4: [(d) => { d.num4[1][1] = 77; }, (d) => assert.deepEqual(d.num4.map((x) => x[1]), [40, 77, 50, 20])],
    num: [(d) => { d.num[2][1] = 33; }, (d) => assert.deepEqual([d.num[0][1], d.num[1][1], d.num[2][1]], [60, null, 33], "안 건드린 빈칸은 빈칸")],
    mix: [(d) => { d.mix[0][1] = 70; d.mix[1][1] = 20; }, (d) => assert.deepEqual(d.mix.map((x) => x[1]), [70, 20, 10])],
    des: [(d) => { d.des.push(["함께 걷고 싶어 한다", "반영됨", "직접", 0, ""]); }, (d) => assert.equal(d.des[0][0], "함께 걷고 싶어 한다")],
    pos: [(d) => { d.hk.place.push("시장"); }, (d) => assert.deepEqual([d.lk.place, d.hk.place], [["집"], ["시장"]])],
    tags: [(d) => { d.tagN.push("거짓말"); }, (d) => assert.deepEqual([d.tagL, d.tagN], [["대화"], ["재촉", "거짓말"]])],
    bed: [(d) => { d.bed.after = "차를 마신다"; }, (d) => assert.equal(d.bed.after, "차를 마신다")],
    sed: [(d) => { d.sed.f = 40; d.sed.s.push("농담"); }, (d) => assert.deepEqual([d.sed.f, d.sed.s], [40, ["농담"]])],
    z: [(d) => { d.z.neck.lv = 3; d.z.ears = { lv: 1, dev: 0, note: "", spot: "", by: "" }; }, (d) => assert.deepEqual([d.z.neck.lv, d.z.neck.note, d.z.ears.lv], [3, "간지럼", 1])],
    mk: [(d) => { d.mk.push(["긁힌 자국", "손등", 3, 1, ""]); }, (d) => assert.deepEqual(d.mk[0].slice(0, 3), ["긁힌 자국", "손등", 3])],
  };
  for (const [k, [edit, check]] of Object.entries(cases)) { const { f, a } = make(), [dirty, d] = save(f, a, readAdult(f, a), edit); assert.deepEqual(dirty, [k], k); check(d); assert.equal(f.nsfw[a.id].keepMe, 1, `${k}: 화면에 없는 값은 남는다`); }
});
test("안 고치면 아무것도 적지 않고, 보통 장소와 까닭은 그대로 남는다", () => {
  const { f, a } = make(); assert.deepEqual(save(f, a, readAdult(f, a), () => {})[0], []);
  save(f, a, readAdult(f, a), (d) => { d.lk.place.push("도서관"); }); const P = f.nsfw[a.id].positions;
  assert.equal(P.find((p) => p.label === "집").reason, "편해서"); assert.ok(P.some((p) => p.label === "공원" && p.preference === "neutral"));
});
test("지우기, 되돌리기, 잠그기", () => {
  const { f, a } = make(); let [, d] = save(f, a, readAdult(f, a), (x) => { x.partners.splice(0, 1); }); assert.equal(d.partners.length, 0);
  [, d] = save(f, a, d, (x) => { x.partners.push(["도윤", 2, 0, "", "", 0, "도윤"]); }); assert.equal(d.partners[0][1], 2, "되돌리면 다시 살아난다");
  [, d] = save(f, a, d, (x) => { x.par.push(["비 오는 날", "반영됨", "직접", 0, ""]); }); candAct(f, a, "lock", d.par[0][4]); d = readAdult(f, f.wiki.documents[a.id]); assert.equal(d.par[0][3], 1);
  assert.throws(() => save(f, a, d, (x) => { x.par.splice(0, 1); }), /잠근/);
});
test("상대 비교와 궁합은 등록된 모든 인물을 대상으로 한다", () => {
  const { f, a } = make(); assert.equal(readAdult(f, a).fit.length, 1);
});

test("신고 #371: 새 화면에서 임신 아님을 선택하면 상대와 인지 상태도 저장본에서 지운다", () => {
  const { f, a } = make();
  a.sections.push({ id: "cycle", heading: "월경·임신", body: "주기: 28일 · 생리 시작 기준일: 미정\n날짜: 미정\n임신: 2026-03-01 수정 · 상대: 도윤 · 본인: 앎" });
  const start = readAdult(f, a);
  assert.equal(start.preg.on, 1);
  const [, status] = save(f, a, start, (d) => { d.preg.on = "0"; });
  assert.equal(status.preg.on, 0);
  assert.equal(status.preg.partner, "");
  assert.equal(status.preg.known, 0);
});
