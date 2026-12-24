// 신고 #315: 인자 없는 getDatabase()는 봇 전체를 통째로 받아, 봇이 많은 크롬 계열에서 플러그인이 죽고 입력이 멈춘다. 다시 들어오지 않게 막는다
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { writeToDatabase, newTheme } from "../src/data/themes.js";

const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(path.join(d, e.name)) : /\.jsx?$/.test(e.name) && !/gen\.js$/.test(e.name) ? [path.join(d, e.name)] : []);
test("소스에 인자 없는 getDatabase() 호출이 없다", () => {
  const bad = files("src").filter((f) => fs.readFileSync(f, "utf8").split("\n").some((l) => /getDatabase(\?\.)?\(\s*\)/.test(l.replace(/\/\/.*$/, ""))));
  assert.deepEqual(bad, []);
});
test("테마 저장은 바꿀 칸만 읽고, 바꾸기 전 값을 그대로 돌려준다", async () => {
  const db = { customCSS: "old", guiHTML: "h", theme: "classic", characters: [1] }; let asked = null, set = null;
  const api = { getDatabase: async (k) => { asked = k; return Object.fromEntries(k.map((x) => [x, db[x]])); }, setDatabaseLite: async (p) => { set = p; } };
  const before = await writeToDatabase(api, { ...newTheme("risu", "시험"), html: "<b>x</b>" });
  assert.ok(Array.isArray(asked) && asked.includes("theme") && !asked.includes("characters"));
  assert.equal(before.theme, "classic"); assert.equal(before.css, "old"); assert.equal(before.html, "h"); assert.equal(set.theme, "customHTML");
});
