import test from "node:test";
import assert from "node:assert/strict";
import { extraFrom, applyExtra } from "../src/engine/memextra.js";
import { rippleStage, rippleSection } from "../src/engine/ripple.js";
import { plusOpts, plusStage1 } from "../src/engine/storyplus.js";
import { recordTurn } from "../src/engine/recorder.js";
const rep = (raw) => extraFrom(raw, (n) => n, { world: false, ripple: true });
const R = "ripple|빵집|불이 나 문을 닫음|마을 사람들|2|mood|빵집은 잿더미가 되었다";
test("여파: 날짜를 따라 회복하고, 끝나면 사라짐. 다시 말해도 처음으로 안 돌아감", () => {
  const f = {}; applyExtra(f, rep(R), { turn: 4, when: "2026-01-01" }); const r = f.ripples[0];
  assert.deepEqual(["01", "05", "08", "12", "20"].map((d) => rippleStage(r, 10, `2026-01-${d}`)), ["fresh", "linger", "recover", "over", null]);
  applyExtra(f, rep(R), { turn: 8, when: "2026-01-05" }); assert.equal(f.ripples.length, 1); assert.equal(f.ripples[0].when, "2026-01-01");
  assert.equal(rippleStage({ at: 0, days: 2 }, 13), "over", "날짜가 없으면 턴으로"); assert.equal(rippleStage({ at: 0, days: 0 }, 300), "normal");
  applyExtra(f, rep("mended|빵집|다시 문을 열었다"), { turn: 10, when: "2026-01-06" }); assert.equal(rippleStage(f.ripples[0], 12), "over"); assert.equal(rippleStage(f.ripples[0], 40), null);
});
test("여파: 장면과 닿는 것만, 큰 여파는 늘. 같은 단계면 글이 같음", () => {
  const f = {}; applyExtra(f, rep(R), { turn: 4, when: "2026-01-01" }); const s = (o) => rippleSection(f, { turn: 5, when: "2026-01-01", ...o });
  assert.equal(s({ recent: "학교에서" }), ""); assert.match(s({ recent: "빵집 앞에서" }), /빵집/); assert.equal(s({ recent: "빵집 앞" }), s({ recent: "빵집 뒤", when: "2026-01-02", turn: 9 }));
  f.ripples[0].lv = 3; assert.match(s({ recent: "학교" }), /빵집/);
  const a = s({}).split("\n")[1], b = s({ when: "2026-01-06" }).split("\n")[1]; assert.notEqual(a, b); assert.equal(a.split(":")[0], b.split(":")[0], "이름표는 같아야 새 줄이 앞 줄을 대신한다");
});
test("좌절·전환점·여파를 켜도 기록 호출 수는 같고, 지침은 턴이 달라도 같은 글", async () => {
  const count = async (inj, rp) => { const sys = []; const call = async (m) => { sys.push(m[0].content); return /memory recorder/.test(m[0].content) ? `scene|일이 있었다|성|밤|yes\nwho|민지|지켜봤다|2\nnew|민지|검사\nsetback|민지|왕|직위를 잃음|3|hiding|직위를 잃었다\nturning|민지|몰락|밝음|조용함|웃음|now|직위를 잃었다\n${R.replace("빵집은 잿더미가 되었다", "직위를 잃었다")}` : "none"; };
    const rec = await recordTurn(call, { rp, recent: "", user: "", userNames: ["현우"], docs: [], slots: new Map(), missingProfiles: new Set() }, { plus: plusOpts(inj), group: true }); return { n: sys.length, sys: sys[0], ex: rec.stage1?.extra ?? [] }; };
  const off = await count({ arc: false, ripple: false }, "민지는 직위를 잃었다."), on = await count({}, "민지는 직위를 잃었다."), on2 = await count({}, "다음 날, 민지는 직위를 잃었다.");
  assert.equal(on.n, off.n); assert.equal(on.sys, on2.sys); assert.equal(off.ex.filter((x) => ["setback", "turning", "ripple"].includes(x.kind)).length, 0);
  assert.equal(on.ex.filter((x) => ["setback", "turning", "ripple"].includes(x.kind)).length, 3);
});
test("여파: 회복 일수는 종류·크기로 코드가 정하고, 모르는 값은 영구가 안 됨", () => {
  const d = (k, lv) => rep(`ripple|시장|불탐|상인|${lv}|${k}|인용`)[0].days;
  assert.deepEqual([d("mood", 1), d("supply", 2), d("damage", 3), d("rule", 3), d("gone", 2), d("", 2), d("0", 2)], [5, 20, 90, 0, 0, 14, 1]);
});
