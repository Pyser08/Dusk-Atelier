import test from "node:test";
import assert from "node:assert/strict";
import { createProtLink } from "../src/data/protlink.js";
import { realmId, realmFile } from "../src/data/realmlink.js";

const ID = "2f6062d9-e4ba-44c1-ac18-5f9581c1116a";
test("릴름 주소 알아보기", () => {
  assert.equal(realmId(`https://realm.risuai.net/character/${ID}`), ID);
  assert.equal(realmId(`https://risuai.xyz/?realm=${ID}`), ID);
  assert.equal(realmId("https://drive.proton.me/urls/ABC#x"), "");
  assert.equal(realmId(`http://realm.risuai.net/character/${ID}`), "");
  assert.equal(realmId("https://evil.net/character/abcdefg"), "");
});
test("바뀜 표시: 올린 시각·이미지·설명이 바뀌면 uid가 바뀜, 이름 칸은 그대로", () => {
  const a = realmFile({ id: ID, name: "잉곳", date: 100, img: "i", desc: "v1", type: "charx" });
  assert.equal(a.name, "잉곳.charx"); assert.equal(a.modifiedAt, 6000000);
  assert.equal(realmFile({ id: ID, name: "잉곳", date: 100, img: "i", desc: "v1", type: "charx" }).uid, a.uid);
  assert.notEqual(realmFile({ id: ID, name: "잉곳", date: 101, img: "i", desc: "v1", type: "charx" }).uid, a.uid);
  assert.notEqual(realmFile({ id: ID, name: "잉곳", date: 100, img: "i", desc: "v2", type: "charx" }).uid, a.uid);
});

function env() {
  const mem = new Map(), st = { info: { id: ID, name: "잉곳", date: 100, img: "i", desc: "v1", type: "charx" }, body: new Uint8Array([80, 75]), ctype: "application/charx", imported: [], calls: [] };
  const res = (status, body, ctype) => ({ status, headers: { get: () => ctype }, json: async () => body, arrayBuffer: async () => body.buffer.slice(0) });
  const api = { pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => { mem.set(k, v); } },
    getDatabase: async () => ({ characters: [{ chaId: "c1", name: "잉곳" }], modules: [] }),
    nativeFetch: async (u) => { st.calls.push(u); if (u.includes("/hub/info/")) return st.info ? res(200, st.info) : res(404, {}); return res(200, st.body, st.ctype); } };
  const driver = { PZ: () => ({}), Ln: (e) => String(e?.message ?? e), G3: () => ({ open: async () => { throw new Error("Proton을 부르면 안 됨"); }, drop: () => {} }) };
  const pl = createProtLink(api, { driver, originalProbe: async () => false, startDelay: 1, hooks: { importFiles: async (f, t) => { st.imported.push([f.map((x) => x.name), t]); } } });
  return { pl, st };
}
test("릴름 링크: 열기 → 연결 → 바뀌면 알림 → 받아서 업데이트로 넘김", async () => {
  const { pl, st } = env();
  const url = `https://realm.risuai.net/character/${ID}`;
  const r = await pl.inspect(url);
  assert.equal(r.status, "ready"); assert.equal(r.rootName, "잉곳"); assert.deepEqual(r.files.map((f) => f.name), ["잉곳.charx"]);
  const s = await pl.add({ url, name: "잉곳", kind: "module", target: { id: "c1", name: "잉곳" }, files: r.files });
  assert.equal(s.kind, "character"); assert.equal(s.fileCount, 1);
  assert.equal((await pl.check(s.id)).update, false);
  st.info = { ...st.info, date: 200, desc: "v2" };
  const c = await pl.check(s.id);
  assert.equal(c.update, true); assert.deepEqual(c.pending, ["잉곳.charx"]);
  const a = await pl.apply(s.id);
  assert.deepEqual(st.imported[0], [["잉곳.charx"], { kind: "character", id: "c1" }]);
  assert.equal(a.summary.update, false);
  assert.equal((await pl.check(s.id)).update, false);
  assert.ok(st.calls.some((u) => u.startsWith("https://realm.risuai.net/api/v1/download/dynamic/")));
});
test("옛 방식 JSON 카드는 .json으로 넘기고 릴름 id를 붙임", async () => {
  const { pl, st } = env();
  st.ctype = "application/json"; st.body = new TextEncoder().encode(JSON.stringify({ card: { spec: "chara_card_v3", data: { name: "잉곳", extensions: {} } }, img: "x" }));
  const r = await pl.inspect(`https://realm.risuai.net/character/${ID}`);
  const s = await pl.add({ url: `https://realm.risuai.net/character/${ID}`, kind: "character", target: null, files: r.files });
  await pl.apply(s.id, { files: r.files });
  assert.deepEqual(st.imported[0][0], ["잉곳.json"]);
});
test("지워진 릴름 캐릭터는 알아듣는 오류", async () => {
  const { pl, st } = env(); st.info = null;
  await assert.rejects(pl.inspect(`https://realm.risuai.net/character/${ID}`), /찾지 못했어요/);
});
