// 신고 #349: 배포했던 애드온이 목록에서 빠져 아무도 받을 수 없었다 → 만들어 둔 애드온은 목록에 있거나, 일부러 뺀 것이어야 한다
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
const list = JSON.parse(readFileSync(new URL("../addons/addons.src.json", import.meta.url), "utf8")).addons, dir = new URL("../addons/", import.meta.url);
const OUT = new Set(["erosync", "hello", "risuskin"]);
test("만들어 둔 애드온이 목록에서 빠지지 않는다", () => {
  const made = readdirSync(dir).filter((d) => existsSync(new URL(`${d}/index.js`, dir)) && !OUT.has(d)), ids = new Set(list.map((a) => a.id));
  assert.deepEqual(made.filter((d) => !ids.has(d)), []);
});
test("화면이 받으라고 안내하는 이름과 목록의 이름이 같다", () => {
  assert.equal(list.find((a) => a.id === "sdstudio")?.name, "SD 스튜디오"); assert.ok(readFileSync(new URL("../src/ui/moonui/parts/pixlive.js", import.meta.url), "utf8").includes("‘SD 스튜디오’ 애드온"));
});
