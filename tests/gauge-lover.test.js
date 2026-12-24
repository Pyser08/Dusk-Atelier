// 2.2.6: 게이지 배수(gaugemult)·애인 판정(lover)·호감 분리·관계도 이전 턴(folderAt)·Erosync 선호 글자 풀기·출발값 자동 만들기
import test from "node:test";
import assert from "node:assert/strict";
import { scaleDelta, scaleTarget, normalizeGauge, isDefaultGauge } from "../src/engine/gaugemult.js";
import { isLoverKind, loverPairs, isLover, setLover } from "../src/engine/lover.js";
import { applyEmo, EMO_LABEL, tagsFor } from "../src/engine/memoryemo.js";
import { parseTurnReply } from "../src/erosync/turnupdate.js";
import { buildRelMap, folderAt, relmapTurns } from "../src/engine/relmap.js";
import { fromStage2 } from "../src/engine/memorylines.js";
import { prefItem } from "../src/ui/screens/memory/erosyncwiki.js";
import { createErosyncTurn, normalizeTurnSettings } from "../src/data/erosyncturn.js";

test("게이지 배수: 기본은 그대로, 0배는 멈춤, 작은 배수에도 1칸은 남는다", () => {
  assert.deepEqual(normalizeGauge(null), { up: 1, down: 1, romUp: 1, romDown: 1, negUp: 1, negDown: 1, lust: 1, hostOff: false });
  assert.equal(isDefaultGauge({}), true);
  assert.equal(scaleDelta(2, null), 2);
  assert.equal(scaleDelta(2, { up: 2 }), 4);
  assert.equal(scaleDelta(-2, { up: 2, down: 0.5 }), -1);
  assert.equal(scaleDelta(1, { up: 0.3 }), 1);
  assert.equal(scaleDelta(3, { up: 0 }), 0);
  assert.equal(scaleDelta(3, { up: 3 }, { max: 3 }), 3);
  assert.deepEqual(normalizeGauge({ up: 9, down: -1 }), { up: 3, down: 0, romUp: 3, romDown: 0, negUp: 3, negDown: 0, lust: 1, hostOff: false }, "이성적 호감은 따로 정하기 전엔 따라감");
  assert.equal(scaleTarget(50, 60, { up: 0.5 }), 55);
  assert.equal(scaleTarget(50, 40, { down: 2 }), 30);
});

test("애인 판정: 연인·배우자처럼 명확한 말만, 짝사랑·전 애인은 아니다", () => {
  for (const k of ["girlfriend", "여자친구", "연인", "아내", "약혼자", "남친"]) assert.equal(isLoverKind(k), true, k);
  for (const k of ["ex-girlfriend", "전 여자친구", "전남친", "짝사랑 상대", "썸", "친구", "가짜 연인", "wants to be girlfriend", "boss"]) assert.equal(isLoverKind(k), false, k);
  const f = { ties: { "a>b": { a: "민지", b: "{{user}}", kind: "girlfriend", at: 3 }, "c>d": { a: "유나", b: "민지", kind: "rival", at: 2 } } };
  assert.equal(isLover(f, "{{user}}", "민지"), true);
  assert.equal(isLover(f, "유나", "민지"), false);
  setLover(f, "민지", "{{user}}", false);
  assert.equal(isLover(f, "민지", "{{user}}"), false);
  setLover(f, "민지", "{{user}}", null);
  setLover(f, "유나", "민지", true);
  assert.equal(loverPairs(f).length, 2);
});

test("호감 분리 + 소유욕·독점욕은 애인일 때만 움직인다, 배수도 적용", () => {
  assert.equal(EMO_LABEL.affection, "인간적 호감");
  assert.equal(EMO_LABEL.attraction, "이성적 호감");
  assert.equal(tagsFor(false).includes("possess"), false);
  assert.equal(tagsFor(true).includes("exclusive"), true);
  const f = { ties: { x: { a: "민지", b: "{{user}}", kind: "연인", at: 1 } } };
  const lover = (a, b) => isLover(f, a, b);
  applyEmo(f, [{ from: "민지", to: "{{user}}", t: { possess: 2, attraction: 2 }, why: "질투" }, { from: "유나", to: "{{user}}", t: { possess: 2, affection: 1 }, why: "x" }], { at: 1 }, 1, { isLover: lover, gauge: { up: 0.5 } });
  assert.deepEqual(f.emo["민지>{{user}}"].tags, { possess: 1, attraction: 1 });
  assert.deepEqual(f.emo["유나>{{user}}"].tags, { affection: 1 });
});

test("줄 기록: 고백은 이성적 호감, 질투 행동은 소유욕·독점욕", () => {
  const src = "널 좋아해 진짜로 말이야";
  const r = fromStage2([{ tag: "to", f: ["{{user}}", "warm", "confess", "널 좋아해"] }], "민지", { known: [{ name: "{{user}}" }], source: src });
  assert.ok(r.emo[0].t.attraction >= 2);
  const j = fromStage2([{ tag: "to", f: ["{{user}}", "same", "jealous", "널 좋아해"] }], "민지", { known: [{ name: "{{user}}" }], source: src });
  assert.deepEqual(j.emo[0].t, { possess: 1, exclusive: 1 });
});

test("Erosync 매 턴 계산도 배수를 따른다", () => {
  const t = [{ id: "p1", values: { initiative: 50 } }];
  assert.deepEqual(parseTurnReply({ characters: [{ id: "p1", changes: { initiative: 60 } }] }, t, ["initiative"], { up: 0.5 }).p1.changes, { initiative: 55 });
  assert.equal(parseTurnReply({ characters: [{ id: "p1", changes: { initiative: 60 } }] }, t, ["initiative"], { up: 0 }).p1, undefined);
});

test("관계도 이전 턴: 그 시점 뒤의 기록·관계·감정은 빠진다", () => {
  const f = {
    people: { a: { name: "민지", records: [{ act: "만남", at: 0 }, { act: "고백", at: 4 }] }, b: { name: "유나", records: [{ act: "등장", at: 5 }] } },
    rels: { "민지>유나": { from: "민지", to: "유나", items: [{ d: "싸움", dir: "-", at: 5 }] } },
    emo: { "민지>{{user}}": { from: "민지", to: "{{user}}", tags: { affection: 7 }, log: [{ t: { affection: 3 }, at: 0 }, { t: { affection: 7 }, at: 4 }] } },
    scenes: [{ at: 0, who: ["민지"] }, { at: 4, who: ["민지"] }, { at: 5, who: ["유나"] }]
  };
  assert.deepEqual(relmapTurns(f), [0, 4, 5]);
  const past = folderAt(f, 0);
  assert.equal(past.people.a.records.length, 1);
  assert.equal(past.emo["민지>{{user}}"].tags.affection, 3);
  assert.equal(f.emo["민지>{{user}}"].tags.affection, 7);   // 원본 그대로
  const m = buildRelMap(past);
  assert.deepEqual(m.nodes.map((n) => n.name), ["민지"]);
  assert.equal(buildRelMap(f).nodes.length, 2);
});

test("Erosync 선호: 글자로 저장된 JSON도 이름·좋고 싫음·확신도로 푼다", () => {
  const raw = '{"id":"casual","label":"Casual uncommitted encounters","preference":"preferred","basis":"explicit","confidence":90,"evidence":["x"],"reason":"...[truncated]';
  assert.deepEqual(prefItem(raw), { label: "Casual uncommitted encounters", preference: "preferred", confidence: 90, reason: "" });
  assert.equal(prefItem({ label: "Deep bond", preference: "disliked", confidence: 80 }).preference, "disliked");
  assert.equal(prefItem("간단한 글").label, "간단한 글");
});

test("출발값 자동 만들기: 기본 켜짐, 출발값이 없으면 그 턴 인물만 한 번 seed(전체 분석 안 함)", async () => {
  assert.equal(normalizeTurnSettings({}).autoStart, true);
  const calls = [];
  const store = new Map();
  const api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); } } };
  const erosync = { on: () => true, isRunning: () => true, read: async () => ({ ok: true, scope: { scopeKey: "s1" }, people: [] }),
    profile: async (op, ...a) => { calls.push([op, ...a]); return op === "status" ? { running: false } : { ok: true, analyzed: true }; } };
  const T = createErosyncTurn(api, { erosync });
  await T.onTurn({ key: "k1", people: [{ name: "민지" }], rp: "본문" });
  await T.onTurn({ key: "k2", people: [{ name: "민지" }], rp: "본문" });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls.filter((c) => c[0] === "start").length, 0);
  assert.deepEqual(calls.filter((c) => c[0] === "seed").map((c) => c[1].name), ["민지"]);
  assert.equal(calls.some((c) => c[0] === "turn"), false);
});

test("이성적 감정 관계도: 거리=나에게 끌림, 선=인물끼리 끌림·애인", () => {
  const f = {
    people: { a: { name: "민지", records: [{ act: "x", at: 1 }] }, b: { name: "유나", records: [{ act: "y", at: 1 }] }, c: { name: "철수", records: [{ act: "z", at: 1 }] } },
    emo: { "민지>{{user}}": { from: "민지", to: "{{user}}", tags: { attraction: 8, affection: 2 }, log: [] }, "유나>철수": { from: "유나", to: "철수", tags: { attraction: 5 }, log: [] } },
    ties: { t: { a: "민지", b: "{{user}}", kind: "girlfriend", at: 1 } }, scenes: [{ at: 1, who: [] }]
  };
  const m = buildRelMap(f, { mode: "romance" });
  assert.equal(m.romance, true);
  assert.equal(m.nodes.find((n) => n.name === "민지").aff, 80);
  assert.match(m.nodes.find((n) => n.name === "민지").uLabel, /애인/);
  const e = m.edges.find((x) => x.label === "짝사랑");   // 유나 → 철수 5, 철수는 안 끌림 = 짝사랑(점선)
  assert.ok(e && e.sp === 1);
  assert.equal(buildRelMap(f).romance, undefined);
});

import { rollAdult, seedWikiCandidates, DESIRES, KINKS } from "../src/engine/adultseed.js";
import { romanceLines, styleOf } from "../src/engine/romancecue.js";
import { seedErosyncNow, saveSeedOpt } from "../src/data/adultseed.js";
import { buildMessages } from "../src/engine/memoryprompt.js";

test("유저 편향 없애기: {{user}}를 향한 이성적 호감은 반만·두 번 쌓여야·진도 상한 안", () => {
  const f = {};
  const one = (t) => applyEmo(f, [{ from: "민지", to: "{{user}}", t, why: "x" }, { from: "민지", to: "유나", t, why: "x" }], { at: 1 }, 1, { userGuard: true, ceilingOf: () => 5 });
  one({ attraction: 3 });
  assert.equal(f.emo["민지>{{user}}"].tags.attraction, undefined);   // 3 → 반(1) → 약한 신호라 한 번엔 안 움직임
  assert.equal(f.emo["민지>유나"].tags.attraction, 3);                // 인물끼리는 그대로
  one({ attraction: 1 }); assert.equal(f.emo["민지>{{user}}"].tags.attraction, 1);   // 같은 방향 두 번째에 한 칸
  one({ attraction: 3 }); one({ attraction: 3 }); one({ attraction: 3 }); one({ attraction: 3 });
  assert.equal(f.emo["민지>{{user}}"].tags.attraction, 3);
  for (let i = 0; i < 10; i++) one({ attraction: 3 });
  assert.equal(f.emo["민지>{{user}}"].tags.attraction, 5);   // 관계 진도 상한
});

test("기록 지침: 인물끼리 끌림도 적고 {{user}}는 특별하지 않다", () => {
  const sys = buildMessages({ bot: "b", newest: { index: 0, text: "t" } })[0].content;
  assert.match(sys, /ANY two characters/);
  assert.match(sys, /\{\{user\}\} is NOT special/);
});

test("썸 행동 지침: 단계·성격에 따라 다르게, 애인은 따로", () => {
  const f = {
    emo: { a: { from: "민지", to: "{{user}}", tags: { attraction: 7 } }, b: { from: "유나", to: "철수", tags: { attraction: 3 } }, c: { from: "철수", to: "{{user}}", tags: { attraction: 0 } } },
    wiki: { documents: { d1: { title: "민지" } }, people: { profiles: { d1: { axes: { guardedness: 80, relationalInitiative: 20 } } } } }
  };
  const L = romanceLines(f);
  assert.match(L[0], /Slow burn/);
  // 12-04 겹쳐 만들기: 단계 10칸 × 둘 사이 상태 × 성격 유형(경계심↑·주도성↓ = 벽 높은 외톨이)
  assert.match(L.find((x) => x.includes("민지 →")), /stage 7\/10 "knows it".*Between them:.*벽 높은 외톨이.*wall is cracking/);
  assert.match(L.find((x) => x.includes("유나 →")), /stage 3\/10 "curious"/);
  // 연애·모순을 끄면 예전 지침 그대로
  const old = romanceLines(f, { contra: { on: false } });
  assert.match(old.find((x) => x.includes("민지")), /charged ambiguity.*denial.*waits/);
  assert.equal(L.some((x) => x.includes("철수 →")), false);
  f.ties = { t: { a: "민지", b: "{{user}}", kind: "여자친구", at: 1 } };
  assert.match(romanceLines(f).find((x) => x.includes("민지")), /lovers/);
  assert.equal(styleOf(null), "");
});

test("처음 등장 때 성인 항목 무작위: 이름마다 같고, 인물마다 다르고, 켜기 전 인물은 그대로", () => {
  assert.deepEqual(rollAdult("민지"), rollAdult("민지"));
  const names = ["민지", "유나", "서연", "하린", "지우", "예린", "수아", "다은"];
  assert.ok(new Set(names.map((n) => rollAdult(n).desires.join())).size >= 5);
  for (const n of names) { const r = rollAdult(n); assert.ok(r.desires.every((d) => DESIRES.includes(d)) && r.kinks.every((k) => KINKS.includes(k))); assert.ok(Object.values(r.sexual).every((v) => v >= 3 && v <= 97)); }
  const wiki = { documents: { old: { id: "old", type: "Character", title: "옛" }, nw: { id: "nw", type: "Character", title: "새" } },
    people: { profiles: { old: { createdAt: "2026-01-01T00:00:00Z" }, nw: { createdAt: "2026-11-16T00:00:00Z" } }, candidates: {} } };
  const seeded = [];
  assert.deepEqual(seedWikiCandidates(wiki, seeded, { since: Date.parse("2026-06-01") }), ["nw"]);
  const c = Object.values(wiki.people.candidates);
  assert.ok(c.length >= 1 && c.every((x) => x.documentId === "nw" && x.status === "approved" && ["sexual_desire", "paraphilia"].includes(x.axis)));
  assert.deepEqual(seedWikiCandidates(wiki, seeded, { since: 1 }), []);   // 한 번만
  // addon-rebuild: 넣자마자 반영 — 인물 칸에 줄로 들어간다
  const p = wiki.people.profiles.nw;
  for (const x of c) assert.ok((p[x.axis === "sexual_desire" ? "sexualDesire" : "paraphilia"]?.text ?? "").split("\n").includes(x.pattern));
});

test("Erosync 무작위 출발값: 처음 본 채팅의 기존 인물은 기준, 뒤에 생긴 인물만 넣는다", async () => {
  const store = new Map(), api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); } } };
  const edits = [], er = { profile: async (op, id, patch) => { edits.push([op, id, patch]); return {}; } };
  const snap = (people) => ({ ok: true, scope: { scopeKey: "s" }, people });
  assert.equal(await seedErosyncNow(api, er, snap([{ id: "p1", name: "민지" }])), 0);   // 꺼져 있음
  await saveSeedOpt(api, true);
  assert.equal(await seedErosyncNow(api, er, snap([{ id: "p1", name: "민지" }])), 0);   // 처음 본 채팅 = 기준
  assert.equal(await seedErosyncNow(api, er, snap([{ id: "p1", name: "민지" }, { id: "p2", name: "유나" }, { id: "p3", name: "고양이", nonPerson: true }])), 1);
  assert.equal(edits[0][0], "edit"); assert.equal(edits[0][1], "p2"); assert.ok(Number.isFinite(edits[0][2].eroticInterest));
});

test("성적 욕망 후보가 위키 저장에 덮여 사라졌으면 다시 넣는다(검토한 후보·옵션 전 인물은 그대로)", () => {
  const now = new Date().toISOString();
  const wiki = { documents: { a: { type: "Character", title: "하연" }, b: { type: "Character", title: "미오" }, c: { type: "Character", title: "옛사람" } },
    people: { profiles: { a: { createdAt: now }, b: { createdAt: now }, c: { createdAt: "2020-01-01T00:00:00Z" } }, candidates: {} } };
  const seeded = [];
  seedWikiCandidates(wiki, seeded, { since: Date.parse("2025-01-01") });
  const forB = Object.keys(wiki.people.candidates).filter((k) => k.startsWith("candidate_seed_b_"));
  wiki.people.candidates[forB[0]].status = "rejected";   // 미오는 사용자가 검토함
  for (const k of Object.keys(wiki.people.candidates)) if (k.startsWith("candidate_seed_a_")) delete wiki.people.candidates[k];   // 하연 후보는 저장 경합으로 사라짐
  const again = seedWikiCandidates(wiki, seeded, { since: Date.parse("2025-01-01") });
  assert.deepEqual(again, ["a"], "하연만 다시");
  assert.ok(Object.keys(wiki.people.candidates).some((k) => k.startsWith("candidate_seed_a_")));
  assert.ok(!Object.keys(wiki.people.candidates).some((k) => k.startsWith("candidate_seed_c_")), "옵션 켜기 전 인물은 그대로");
  assert.deepEqual(seedWikiCandidates(wiki, seeded, { since: Date.parse("2025-01-01") }), [], "있으면 다시 안 넣음");
});

test("Erosync 무작위 월경: 처음 볼 때 성별을 모르면 미뤄 두었다가 성별이 정해지면 켠다(남성이면 안 켬)", async () => {
  const store = new Map(), api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); } } };
  const edits = [], er = { profile: async (op, id, patch) => { edits.push([op, id, patch]); return {}; } };
  const snap = (people) => ({ ok: true, scope: { scopeKey: "s" }, people });
  await saveSeedOpt(api, true);
  await seedErosyncNow(api, er, snap([]));   // 처음 본 채팅(인물 없음) = 기준
  await seedErosyncNow(api, er, snap([{ id: "p2", name: "유나", gender: "u" }, { id: "p3", name: "철수" }]));   // 성별 모름(u·없음)
  assert.ok(edits.every(([, , pt]) => !pt.cycle), "성별 모를 땐 월경을 안 켬");
  edits.length = 0;
  await seedErosyncNow(api, er, snap([{ id: "p2", name: "유나", gender: "female" }, { id: "p3", name: "철수", gender: "male" }]));
  assert.deepEqual(edits.map(([, id, pt]) => [id, pt]), [["p2", { cycle: "on" }]], "성별이 정해진 뒤 여성만 월경 켬(성적 수치는 다시 안 넣음)");
  edits.length = 0;
  await seedErosyncNow(api, er, snap([{ id: "p2", name: "유나", gender: "female" }]));
  assert.equal(edits.length, 0, "한 번만");
});

import { normalizeSeedOpt, poolOf, pickable } from "../src/engine/adultseed.js";
import { normCfg, JEV_PROVIDERS, createJev } from "../src/data/jev.js";

test("무작위 설정: 고를 것 토글·끈 항목·직접 넣은 항목·분류별 묶음", () => {
  const d = normalizeSeedOpt({});
  assert.equal(d.on, false); assert.equal(d.cycle && d.sexual && d.desires && d.kinks, true);
  const o = normalizeSeedOpt({ off: ["연상에게 끌린다"], custom: [{ kind: "desire", cat: "age", text: "동갑에게 끌린다" }, { kind: "kink", cat: "zzz", text: "가죽 옷에 끌린다" }, { kind: "kink", cat: "zzz", text: "가죽 옷에 끌린다" }] });
  assert.equal(o.custom.length, 2);
  const age = poolOf(o, "desire").find((g) => g.id === "age");
  assert.deepEqual(age.on, ["연하를 챙기며 끌린다", "동갑에게 끌린다"]);
  assert.equal(poolOf(o, "kink").at(-1).label, "직접 넣은 항목");
  assert.ok(!pickable(o, "desire").includes("연상에게 끌린다"));
  // addon-rebuild: 성적 욕망·이상성향은 늘 함께 — 하나만 꺼도 둘 다 켜진 채(예전 저장값), 둘 다 꺼야 꺼지고, 켜져 있으면 이상성향은 늘 1개
  const all = rollAdult("민지");
  assert.equal(normalizeSeedOpt({ desires: false }).kinks, true); assert.equal(normalizeSeedOpt({ desires: false, kinks: false }).desires, false);
  assert.equal(all.kinks.length, 1); assert.ok(all.desires.length >= 1);
  for (const n of ["가", "나", "다", "라", "마", "바"]) assert.equal(rollAdult(n).kinks.length, 1);
  assert.deepEqual(rollAdult("민지", null, { desires: false, kinks: false }).kinks, []);
  assert.equal(rollAdult("민지", null, { sexual: false }).sexual, null);
  // 한 항목만 켜 두면 그것만 나온다
  const only = normalizeSeedOpt({ off: pickable({}, "desire").filter((t) => t !== "역할극을 좋아한다" && t !== "눈을 맞추는 것만으로 설렌다") });
  for (const n of ["가", "나", "다", "라"]) assert.ok(rollAdult(n, null, only).desires.every((x) => x === "눈을 맞추는 것만으로 설렌다"));
});

test("Erosync 월경: 여성 인물만 월경 추적을 켠다", async () => {
  const store = new Map(), api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); } } };
  const edits = [], er = { profile: async (op, id, patch) => { edits.push([id, patch]); return {}; } };
  await saveSeedOpt(api, { on: true, sexual: false });
  await seedErosyncNow(api, er, { ok: true, scope: { scopeKey: "s" }, people: [] });
  await seedErosyncNow(api, er, { ok: true, scope: { scopeKey: "s" }, people: [{ id: "a", name: "민지", gender: "f" }, { id: "b", name: "철수", gender: "m" }] });
  assert.deepEqual(edits, [["a", { cycle: "on" }]]);
});

test("Jev 공급자: 오픈라우터·Vercel, 기본 주소·모델은 공급자 따라, 키는 따로", async () => {
  assert.equal(normCfg({}).provider, "openrouter");
  const v = normCfg({ provider: "vercel", url: JEV_PROVIDERS.openrouter.url, model: JEV_PROVIDERS.openrouter.model });
  assert.equal(v.url, JEV_PROVIDERS.vercel.url); assert.equal(v.model, JEV_PROVIDERS.vercel.model);
  assert.equal(normCfg({ provider: "vercel", model: "my/model" }).model, "my/model");
  const mem = new Map(), local = { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, val) => { mem.set(k, val); } };
  mem.set("dusk.jev.cfg.v1", JSON.stringify({ cfg: { on: true }, key: "sk-or-old" }));   // 예전 저장분
  const calls = [];
  const J = createJev({ getLocalPluginStorage: async () => local, nativeFetch: async (url, o) => { calls.push([url, o.headers.Authorization]); return { ok: true, json: async () => ({ answers: { r0: { score: 3 }, r1: { score: 0 } } }) }; } }, { log: () => {} });
  await J.load(); assert.equal(J.keyValue("openrouter"), "sk-or-old");
  const s = await J.save({ provider: "vercel", key: "vck" });
  assert.equal(s.persisted, true); assert.equal(J.keyValue("openrouter"), "sk-or-old"); assert.equal(J.keyValue(), "vck");
  await J.test();
  assert.deepEqual(calls[0], [JEV_PROVIDERS.vercel.url, "Bearer vck"]);
});

import { attractionCap } from "../src/engine/memoryhuman.js";
import { seedFromTies, tieSeedOf } from "../src/engine/emoseed.js";
import { applyAnalysis } from "../src/engine/memoryapply.js";

test("이성적 호감 상한: 처음 봄 3, 큰 사건은 한 단계 위, 인간적 호감+3, 적대 6↑이면 4, 애인 10", () => {
  const f = { scenes: [] };
  assert.equal(attractionCap(f, "민지", "유나", 0), 3);
  assert.equal(attractionCap(f, "민지", "유나", 0, { big: true }), 5);
  assert.equal(attractionCap(f, "민지", "유나", 0, { big: true, tags: { affection: 1 } }), 4);
  assert.equal(attractionCap(f, "민지", "유나", 0, { big: true, tags: { hostility: 7 } }), 4);
  assert.equal(attractionCap(f, "민지", "유나", 0, { lover: true }), 10);
});

test("첫 만남에 끌림이 마구 오르지 않는다(분석 경로 전체)", () => {
  const f = { people: {}, scenes: [] };
  for (let i = 0; i < 6; i++) applyAnalysis(f, { emo: [{ from: "민지", to: "유나", t: { attraction: 2 }, why: "설렘" }] }, { at: i, h: `h${i}` }, { smooth: true });
  assert.equal(f.emo["민지>유나"].tags.attraction, 3);
});

test("관계로 처음 감정 채우기: 애인·가족·짝사랑·라이벌, 이미 있는 값은 그대로, 한 번만", () => {
  assert.deepEqual(tieSeedOf("여자친구")[1], { affection: 7, attraction: 7, trust: 6 });
  assert.equal(tieSeedOf("형사"), null);
  const f = { ties: { a: { a: "민지", b: "유나", kind: "언니", at: 1 }, b: { a: "철수", b: "민지", kind: "짝사랑", at: 1 }, c: { a: "하린", b: "{{user}}", kind: "girlfriend", at: 1 } },
    emo: { "유나>민지": { from: "유나", to: "민지", tags: { affection: 2 }, log: [] } } };
  seedFromTies(f, { at: 2 });
  assert.deepEqual(f.emo["민지>유나"].tags, { affection: 6, trust: 6 });
  assert.deepEqual(f.emo["유나>민지"].tags, { affection: 2, trust: 6 });
  assert.deepEqual(f.emo["철수>민지"].tags, { attraction: 5, affection: 5 });
  assert.equal(f.emo["민지>철수"], undefined);
  assert.equal(f.emo["하린>{{user}}"].tags.attraction, 7);
  f.emo["민지>유나"].tags.affection = 1;
  assert.equal(seedFromTies(f, { at: 3 }), 0);
  assert.equal(f.emo["민지>유나"].tags.affection, 1);
});

import { strayRisk } from "../src/engine/lover.js";
import { sourAttraction } from "../src/engine/emoseed.js";

test("호감이 바닥이면 끌림이 3턴마다 1씩 식고, 0 밑으로는 안 간다(배수 적용)", () => {
  const f = { emo: { a: { from: "민지", to: "유나", tags: { attraction: 2, hostility: 5, affection: 2 }, log: [] } } };
  for (let i = 0; i < 3; i++) sourAttraction(f);
  assert.equal(f.emo.a.tags.attraction, 1);
  for (let i = 0; i < 9; i++) sourAttraction(f);
  assert.equal(f.emo.a.tags.attraction, 0);
  const g = { emo: { a: { from: "x", to: "y", tags: { attraction: 6, hostility: 5, affection: 1 }, log: [] } } };
  for (let i = 0; i < 3; i++) sourAttraction(g, null, 1, { gauge: { down: 2 } });
  assert.equal(g.emo.a.tags.attraction, 4);
  const h = { emo: { a: { from: "x", to: "y", tags: { attraction: 6, hostility: 2, affection: 5 }, log: [] } } };
  for (let i = 0; i < 6; i++) sourAttraction(h);
  assert.equal(h.emo.a.tags.attraction, 6);   // 호감이 더 크면 그대로
});

test("바람 가능성: 애인에게 끌림이 식으면 지침에 나오고, 다른 사람에게 끌림이 쉽게 오른다", () => {
  const f = { people: {}, scenes: [], ties: { t: { a: "민지", b: "철수", kind: "남자친구", at: 0 } },
    emo: { "민지>철수": { from: "민지", to: "철수", tags: { attraction: 1, affection: 4 }, log: [] }, "민지>유나": { from: "민지", to: "유나", tags: { attraction: 3 }, log: [] } } };
  assert.equal(strayRisk(f, "민지").partner, "철수");
  const L = romanceLines(f);
  assert.ok(L.some((x) => /민지 → 철수: lovers, but the spark has faded/.test(x)));
  assert.ok(L.some((x) => /민지 → 유나: .*while still with 철수/.test(x)));
  applyAnalysis(f, { emo: [{ from: "민지", to: "유나", t: { attraction: 2 }, why: "끌림" }] }, { at: 1, h: "h1" }, { smooth: true });
  assert.equal(f.emo["민지>유나"].tags.attraction, 5);   // 처음 봄 상한 3 → 한 단계 위 5
  assert.equal(strayRisk({ ties: f.ties, emo: { "민지>철수": { tags: { attraction: 8 } } } }, "민지"), null);
});

import { applyRomance, unrequited as unreq, triangles as tris, timeline as tl, orientCap, orientFromErosync, setSecret as setSec } from "../src/engine/romance.js";

test("성적 지향: 끌리지 않는 성별이면 끌림 상한이 낮다", () => {
  const f = { scenes: [], orient: orientFromErosync({ people: [{ name: "민지", gender: "f", pref: { f: 5, m: 90, x: 5, total: 100 } }, { name: "유나", gender: "f" }, { name: "철수", gender: "m" }] }) };
  assert.equal(orientCap(f, "민지", "유나"), 1);
  assert.equal(orientCap(f, "민지", "철수"), null);
  assert.equal(orientCap(f, "민지", "{{user}}"), null);
  applyAnalysis(f, { emo: [{ from: "민지", to: "유나", t: { attraction: 3 }, why: "x" }] }, { at: 1, h: "a" }, { smooth: true });
  assert.equal(f.emo["민지>유나"].tags.attraction, 1);
});

test("고백 → 거절이면 어색한 기간, 고백 → 사귐이면 사귄 날, 헤어지면 미련이 식는다", () => {
  const f = { people: {}, scenes: [{ at: 1, who: ["민지", "철수"], iso: "2024-03-01" }] };
  applyAnalysis(f, { emo: [{ from: "민지", to: "철수", t: { attraction: 2 }, why: "좋아해", deed: "confess" }] }, { at: 1, h: "1" }, {});
  applyAnalysis(f, { emo: [{ from: "철수", to: "민지", t: {}, why: "미안", deed: "refuse" }] }, { at: 2, h: "2" }, {});
  assert.ok(f.romance.events.some((e) => e.kind === "reject" && e.by === "철수"));
  assert.ok(f.romance.awkward);
  assert.match(romanceLines(f).join("\n"), /awkward after 철수 turned down 민지/);
  applyAnalysis(f, { ties: [{ a: "민지", b: "철수", kind: "남자친구" }] }, { at: 5, h: "5" }, {});
  assert.ok(f.romance.events.some((e) => e.kind === "accept"));
  f.emo["민지>철수"].tags.possess = 4;
  applyAnalysis(f, { ties: [{ a: "민지", b: "철수", kind: "전 남자친구" }] }, { at: 6, h: "6" }, {});
  assert.ok(f.romance.events.some((e) => e.kind === "breakup"));
  for (let i = 7; i < 11; i++) applyAnalysis(f, {}, { at: i, h: String(i) }, {});
  assert.ok(f.emo["민지>철수"].tags.possess < 4);
  const T = tl(f, "민지", "철수").map((e) => e.kind);
  assert.deepEqual(T.slice(0, 1), ["met"]); assert.equal(tl(f, "민지", "철수")[0].unsure, true, "12-23 처음 만났다는 근거가 없으면 단정하지 않는다"); assert.ok(T.includes("confess") && T.includes("accept") && T.includes("breakup"));
});

test("질투·연적·짝사랑·재회·비밀 연애", () => {
  const f = { people: {}, ties: { t: { a: "민지", b: "철수", kind: "남자친구", at: 0 } }, scenes: [{ at: 0, who: ["민지", "철수"] }, { at: 20, who: ["민지", "철수", "유나"] }],
    emo: { "유나>철수": { from: "유나", to: "철수", tags: { attraction: 5 }, log: [] }, "하린>유나": { from: "하린", to: "유나", tags: { attraction: 6 }, log: [] } } };
  applyAnalysis(f, { emo: [{ from: "철수", to: "유나", t: { affection: 1 }, why: "웃음" }] }, { at: 20, h: "20" }, {});
  assert.ok((f.emo["민지>철수"].tags.possess ?? 0) >= 1);
  assert.ok(f.romance.events.some((e) => e.kind === "jealous" && e.a === "민지" && e.c === "유나"));
  assert.ok(f.romance.events.some((e) => e.kind === "reunion"));
  assert.ok(tris(f).some((t) => [t.a, t.c].sort().join() === ["민지", "유나"].sort().join()));
  assert.ok(unreq(f).some((u) => u.from === "하린"));
  setSec(f, "민지", "철수", true);
  const L = romanceLines(f).join("\n");
  assert.match(L, /secret relationship/); assert.match(L, /rivals in love/); assert.match(L, /jealous/); assert.match(L, /one-sided|unrequited/);
  const m = buildRelMap({ ...f, people: { a: { name: "민지", records: [{ act: "x", at: 20 }] }, b: { name: "철수", records: [{ act: "x", at: 20 }] }, c: { name: "유나", records: [{ act: "x", at: 20 }] }, d: { name: "하린", records: [{ act: "x", at: 20 }] } } }, { mode: "romance" });
  const labels = m.edges.map((e) => e.label);
  assert.ok(labels.includes("🤫 비밀 연애") && labels.some((l) => /^연적/.test(l)) && labels.includes("짝사랑"), labels.join("|"));
});

import { seedFirst, seedLewd, rerollWikiCandidates, applySeedCandidate, rejectAdultCandidate, deleteAdultCandidate } from "../src/engine/adultseed.js";

test("음란도·첫인상: 기본 0(무작위 끔), 켜면 이름별 무작위·범위 안", () => {
  assert.equal(seedFirst({ on: true, first: false }, "민지"), 0);
  assert.equal(seedLewd({ on: true, lewd: false }, "민지"), null);
  const vs = ["가", "나", "다", "라", "마", "바", "사", "아"].map((n) => seedFirst({ on: true, first: true }, n));
  assert.ok(vs.every((v) => v >= -3 && v <= 3) && new Set(vs).size >= 2);
  const l = seedLewd({ on: true, lewd: true }, "민지", { minimum: 0, maximum: 10 });
  assert.ok(l >= 0 && l <= 10);
  assert.notDeepEqual([1, 2, 3].map((i) => seedLewd({ on: true, lewd: true }, "민지", null, `#${i}`)), [0, 0, 0]);
});

test("위키 무작위 다시 뽑기: 무작위로 반영된 줄은 빼고 새로 뽑아 반영, 거부한 후보는 그대로", () => {
  const wiki = { documents: { d: { id: "d", type: "Character", title: "민지" } }, people: { profiles: { d: { createdAt: "2026-11-16T00:00:00Z" } }, candidates: {} } };
  seedWikiCandidates(wiki, [], {});
  const first = Object.keys(wiki.people.candidates);
  rejectAdultCandidate(wiki, first[0]);
  const old = first.slice(1).map((id) => wiki.people.candidates[id].pattern);
  rerollWikiCandidates(wiki, "d", {}, 1);
  const ids = Object.keys(wiki.people.candidates);
  assert.ok(ids.includes(first[0]) && wiki.people.candidates[first[0]].status === "rejected");
  assert.ok(first.slice(1).every((id) => !ids.includes(id)));
  const fresh = ids.filter((id) => id.includes("_1_"));
  assert.ok(fresh.length && fresh.every((id) => wiki.people.candidates[id].status === "approved"));
  const text = [wiki.people.profiles.d.sexualDesire?.text, wiki.people.profiles.d.paraphilia?.text].join("\n").split("\n");
  assert.ok(fresh.every((id) => text.includes(wiki.people.candidates[id].pattern)));
  assert.ok(old.every((t) => !text.includes(t) || fresh.some((id) => wiki.people.candidates[id].pattern === t)));
});

test("성적 욕망 후보 거부·삭제: 반영된 줄만 빼고 다른 줄은 그대로", () => {
  const wiki = { documents: { d: { id: "d", type: "Character", title: "x" } }, people: { profiles: { d: { createdAt: "2026-11-16T00:00:00Z", sexualDesire: { text: "직접 쓴 줄" } } }, candidates: {} } };
  const mk = (id, pattern) => { wiki.people.candidates[id] = { id, documentId: "d", axis: "sexual_desire", pattern, status: "review" }; applySeedCandidate(wiki, wiki.people.candidates[id]); };
  mk("a", "가"); mk("b", "나");
  assert.equal(wiki.people.profiles.d.sexualDesire.text, "직접 쓴 줄\n가\n나");
  rejectAdultCandidate(wiki, "a");
  assert.equal(wiki.people.profiles.d.sexualDesire.text, "직접 쓴 줄\n나");
  deleteAdultCandidate(wiki, "b");
  assert.equal(wiki.people.profiles.d.sexualDesire.text, "직접 쓴 줄");
  assert.ok(!wiki.people.candidates.b);
  wiki.people.profiles.d.sexualDesireEnabled = false; mk("c", "다");
  assert.equal(wiki.people.candidates.c.status, "review", "칸을 꺼 둔 인물은 검토 대기로");
});

test("애인·끌림이 있어도 입력 없이 갑자기 성적으로 굴지 않게 하는 지침", () => {
  const L = romanceLines({ emo: { a: { from: "민지", to: "{{user}}", tags: { attraction: 8 } } }, ties: { t: { a: "민지", b: "{{user}}", kind: "여자친구", at: 1 } } });
  assert.match(L.join("\n"), /NOT a reason for sexual behaviour/);
  assert.match(L.join("\n"), /everyday non-sexual/);
});

test("성적 욕망·이상성향 직접 추가는 바로 반영, 잠근 무작위 항목은 다시 뽑기에서 그대로", async () => {
  const { addManualAdult } = await import("../src/engine/adultseed.js");
  const wiki = { documents: { d: { id: "d", type: "Character", title: "민지" } }, people: { profiles: { d: { createdAt: "2026-11-16T00:00:00Z" } }, candidates: {} } };
  const id = addManualAdult(wiki, "d", "paraphilia", "눈 가리는 걸 좋아한다");
  assert.equal(wiki.people.candidates[id].status, "approved");
  assert.ok(wiki.people.profiles.d.paraphilia.text.includes("눈 가리는 걸 좋아한다"));
  assert.throws(() => addManualAdult(wiki, "zz", "paraphilia", "x"));
  seedWikiCandidates(wiki, [], {});
  const seeded = Object.keys(wiki.people.candidates).filter((k) => k.startsWith("candidate_seed_"));
  const locks = { [seeded[0]]: true };
  rerollWikiCandidates(wiki, "d", {}, 1, undefined, locks);
  const ids = Object.keys(wiki.people.candidates);
  assert.ok(ids.includes(seeded[0]), "잠근 항목은 남음"); assert.ok(seeded.slice(1).every((k) => !ids.includes(k)));
  assert.ok(ids.includes(id), "직접 추가한 항목도 그대로");
});
