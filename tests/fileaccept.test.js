// 신고 #178: iOS 파일 창이 .charx 같은 모르는 확장자를 회색으로 막던 문제
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileAccept } from "../src/ui/fileaccept.js";
import { WORK_ACCEPT } from "../src/engine/devfile.js";
import { ADDON_ACCEPT } from "../src/engine/addons.js";
const phone = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)" }, pad = { userAgent: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", maxTouchPoints: 5 };
const pc = { userAgent: "Mozilla/5.0 (Windows NT 10.0)", platform: "Win32", maxTouchPoints: 0 }, mac = { userAgent: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", maxTouchPoints: 0 };
test("iOS에서는 모르는 확장자가 섞인 파일 창의 제한을 풀고, 다른 기기는 그대로", () => {
  for (const a of [".charx,.png,.json", ".risum", ".risup,.risupreset,.json", ".json,.dtheme", WORK_ACCEPT.character, WORK_ACCEPT.module, ADDON_ACCEPT]) { assert.equal(fileAccept(a, phone), "", a); assert.equal(fileAccept(a, pad), ""); assert.equal(fileAccept(a, pc), a); assert.equal(fileAccept(a, mac), a); }
  for (const a of ["image/*", "image/*,audio/*,video/*", ".json,application/json", ".zip,application/zip", "image/png,image/jpeg,image/webp", ""]) assert.equal(fileAccept(a, phone), a, a);
});
test("‘업데이트 가져오기’의 파일 고르기도 같은 규칙을 쓴다", () => { assert.match(fs.readFileSync(new URL("../src/ui/legacy.js", import.meta.url), "utf8"), /accept="\$\{fileAccept\(/); });
