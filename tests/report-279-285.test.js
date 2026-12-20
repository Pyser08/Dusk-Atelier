import { test } from "node:test";
import assert from "node:assert/strict";
import { linkNames } from "../src/engine/namecard.js";
import { weekdayOf, dateLabel } from "../src/engine/scenepanel.js";
import { WikiRepository } from "../src/data/pot/wiki-store.js";
import { createWikiDocument } from "../src/engine/pot/wiki-schema.js";

const people = [{ names: ["한세희"], html: "<b>카드</b>", id: "p1" }];
test("#283·#285 본문 이름에 <details>를 넣지 않는다(문단이 끊김)", () => {
  const t = "그때 한세희가 웃었다.";
  assert.equal(linkNames(t, people), t, "화면 권한이 없으면 링크 없음");
  assert.equal(linkNames("한세희가 웃었다.", people), "한세희가 웃었다.");
  const ov = linkNames(t, people, { overlay: true });
  assert.ok(ov.includes('data-dusk="nm"') && !ov.includes("<details"));
});
test("#281 가상 연호는 적힌 요일을 기준으로", () => {
  const texts = ["[신력 65년 4월 21일 (수)] 첫날"];
  assert.equal(weekdayOf("0065-06-03", null, texts), "목");
  assert.equal(dateLabel("0065-06-03", null, "목"), "65년 6월 3일 (목)");
  assert.equal(weekdayOf("0065-06-03", null, ["신력 65년 6월 3일 아침"]), "-", "기준 없으면 요일 뺌");
  assert.equal(dateLabel("0065-06-03", null, "-"), "65년 6월 3일");
  assert.equal(weekdayOf("2026-12-18", null, ["2026년 12월 18일"]), "", "서기 해는 계산");
  assert.equal(weekdayOf("2026-12-19", null, ["2026년 12월 18일 금요일"]), "토");
});
test("#279 이어받기를 끄면 빈 위키로 가른다", async () => {
  const mem = new Map(), storage = { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => { mem.set(k, v); }, removeItem: async (k) => { mem.delete(k); }, keys: async () => [...mem.keys()] };
  const repo = new WikiRepository(storage), src = { characterId: "c", chatKey: "a", characterName: "봇", chatName: "1" };
  const s = await repo.openScope(src); s.replace((w) => createWikiDocument(w, { type: "Character", title: "한세희" }), { ignorePins: true });
  assert.ok(Object.keys(s.snapshot().documents).length, "원본에 문서가 있어야 함"); await s.flush().catch(() => {});
  const f = await repo.forkScope(src, { ...src, chatKey: "b", forkedFrom: "a" }, { empty: true });
  assert.ok(f); assert.equal(Object.keys(f.snapshot().documents).length, 0);
});
