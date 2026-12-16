import test from "node:test";
import assert from "node:assert/strict";
import { realmIdOf, appOrigin, realmLinks } from "../src/engine/realmopen.js";
test("릴름 번호: realmId, 없으면 source 주소", () => {
  assert.equal(realmIdOf({ realmId: "abc_123-X" }), "abc_123-X");
  assert.equal(realmIdOf({ source: ["https://x.y", "https://realm.risuai.net/character/zz99yy"] }), "zz99yy");
  assert.equal(realmIdOf({ realmId: "a b", source: [] }), ""); assert.equal(realmIdOf(null), "");
});
test("앱 주소: ancestorOrigins → referrer, http(s)만", () => {
  assert.equal(appOrigin({ ancestorOrigins: ["https://risuai.xyz"] }, {}), "https://risuai.xyz");
  assert.equal(appOrigin({}, { referrer: "http://localhost:5174/x?y" }), "http://localhost:5174");
  assert.equal(appOrigin({ ancestorOrigins: ["tauri://localhost"] }, { referrer: "" }), "");
});
test("링크: 앱 주소 없으면 사이트만, 이상한 번호는 거절", () => {
  assert.deepEqual(realmLinks("abcd1", "https://risuai.xyz"), { app: "https://risuai.xyz/?realm=abcd1", site: "https://realm.risuai.net/character/abcd1" });
  assert.equal(realmLinks("abcd1", "").app, ""); assert.equal(realmLinks("../x", "https://a.b"), null);
});
