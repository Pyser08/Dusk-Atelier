// 2.5.0 새 기억 홈·위키 화면을 장기기억 애드온으로 옮김: 애드온은 React를 따로 품지 않고 코어 것을 쓴다(훅이 다른 React를 보면 깨짐).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const lib = fs.readFileSync("src/addonlib.gen.js", "utf8"), mem = fs.readFileSync("addons/dist/memory.js", "utf8"), app = fs.readFileSync("src/ui/app.js", "utf8");
test("코어가 React·부품 묶음을 애드온에 넘긴다", () => {
  for (const k of ["node_modules/react/index.js", "node_modules/react/jsx-runtime.js", "ui-kit/index.js"]) assert.ok(lib.includes(JSON.stringify(k)), k);
  assert.ok(lib.includes('from "../node_modules/react/index.js"') && lib.includes('from "../ui-kit/index.js"'));
});
test("장기기억 애드온은 React를 품지 않고 코어 것을 쓴다", () => {
  assert.ok(!mem.includes("react.transitional.element") && !mem.includes("__CLIENT_INTERNALS_DO_NOT_USE"));
  assert.ok(mem.includes('__duskLib?.["node_modules/react/index.js"]'));
});
test("코어에는 기억 홈·위키 새 화면과 부품 견본 화면이 없다", () => {
  assert.ok(!/memhome\/index\.jsx|kitview\/index\.jsx/.test(app));
  assert.ok(!/memoryHome:|memoryWiki:/.test(app));
  assert.ok(!lib.includes("relstars/demo.js"));
});
