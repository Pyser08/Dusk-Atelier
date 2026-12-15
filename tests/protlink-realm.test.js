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

import { rankRealm, nameTokens, realmQueries } from "../src/data/realmlink.js";
import { normalizeName } from "../src/engine/match.js";
test("릴름 후보 순위: 같은 이름+제작자 > 같은 이름 > 비슷한 이름, 다른 이름은 뺌", () => {
  const r = rankRealm({ name: "시로코", creator: "냥" }, [
    { id: "a1aaaaa", name: "시로코 외전", author: "x", date: 1 }, { id: "b1bbbbb", name: "시로코", author: "남", date: 5 },
    { id: "c1ccccc", name: "시로코", author: "냥", date: 2 }, { id: "d1ddddd", name: "전혀 다름", author: "냥", date: 9 }], normalizeName);
  assert.deepEqual(r.map((c) => [c.id, c.score, c.sameAuthor]), [["c1ccccc", 3, true], ["b1bbbbb", 2, false], ["a1aaaaa", 2, false]]);
});
test("낱말로 맞추기: 버전·수정본 같은 말은 빼고, 절반 이상 겹치면 후보", () => {
  assert.deepEqual(nameTokens("【시로코】 학원물 v1.2 수정본"), ["시로코", "학원물"]);
  assert.deepEqual(realmQueries("시로코 학원물 v2"), ["시로코 학원물", "시로코", "학원물"]);
  assert.deepEqual(realmQueries("v2"), []);
  const r = rankRealm({ name: "시로코 학원물 외전편" }, [{ id: "a1aaaaa", name: "시로코의 학원물 (Shiroko)", date: 1 }, { id: "b1bbbbb", name: "다른 학원물", date: 2 }]);
  assert.deepEqual(r.map((c) => [c.id, c.score]), [["a1aaaaa", 1]]);   // 3낱말 중 2개(시로코의⊃시로코, 학원물)
});
function env2(chars) {
  const mem = new Map(), calls = [];
  const info = (id) => ({ id, name: "봇" + id.slice(0, 2), date: 100, img: "i", desc: "d", type: "charx" });
  const res = (body) => ({ status: 200, headers: { get: () => "application/json" }, json: async () => body });
  const api = { pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => { mem.set(k, v); } },
    getDatabase: async () => ({ characters: chars }),
    nativeFetch: async (u) => { calls.push(u); if (u.includes("/hub/info/")) return res(info(decodeURIComponent(u.split("/hub/info/")[1]))); if (u.includes("/realm/")) return res({ cards: [{ id: "zz00000", name: "시로코", authorname: "냥", date: 3 }] }); return res({}); } };
  const driver = { PZ: () => ({}), Ln: (e) => String(e?.message ?? e), G3: () => ({ open: async () => { throw new Error("x"); }, drop: () => {} }) };
  return { mem, calls, pl: createProtLink(api, { driver, originalProbe: async () => false, startDelay: 1e9, gapMs: 0 }) };
}
test("시작할 때 릴름 번호가 남은 봇만 자동 연결, 지워도 다시 안 붙임", async () => {
  const chars = [{ chaId: "c1", name: "옛봇", extentions: { risuRealmImportId: "aa11111" } }, { chaId: "c2", name: "시로코", creator: "냥" }];
  const e = env2(chars);
  await e.pl.boot();
  let l = (await e.pl.list()).items; assert.equal(l.length, 1); assert.equal(l[0].target.id, "c1");
  assert.equal(e.calls.some((u) => u.includes("/realm/")), false);   // 검색은 시작 때 안 함
  await e.pl.remove(l[0].id);
  const e2 = env2(chars); e2.mem.set("dusk.protlink.realmAuto.v1", e.mem.get("dusk.protlink.realmAuto.v1"));
  await e2.pl.boot(); assert.equal((await e2.pl.list()).items.length, 0);
  await e.pl.stop(); await e2.pl.stop();
});
test("찾아보기: 연결 안 된 봇·후보·직접 연결", async () => {
  const e = env2([{ chaId: "c1", name: "옛봇", extentions: { risuRealmImportId: "aa11111" } }, { chaId: "c2", name: "시로코", creator: "냥" }, { chaId: "g", name: "그룹", type: "group" }]);
  const bots = await e.pl.realmBots(); assert.deepEqual(bots.map((b) => b.id), ["c1", "c2"]);
  assert.deepEqual((await e.pl.realmCandidates(bots[0])).map((c) => [c.id, c.exact]), [["aa11111", true]]);
  const c2 = await e.pl.realmCandidates(bots[1]); assert.deepEqual(c2.map((c) => [c.id, c.score]), [["zz00000", 3]]);
  const s = await e.pl.linkRealm(bots[1], c2[0].id); assert.equal(s.target.id, "c2"); assert.equal(s.update, false);
  assert.deepEqual((await e.pl.realmBots()).map((b) => b.id), ["c1"]);
});

test("#211 4-2 ProtLink 비밀번호는 기기 전용 저장소로 옮기고 공용엔 남기지 않음", async () => {
  const { createProtLink, PL_LINKS } = await import("../src/data/protlink.js");
  const pub = new Map([[PL_LINKS, JSON.stringify([{ id: "a1", url: "https://drive.proton.me/urls/X#k", password: "secret", name: "봇", kind: "character" }])]]);
  const loc = new Map();
  const api = { pluginStorage: { getItem: async (k) => pub.get(k) ?? null, setItem: async (k, v) => { pub.set(k, v); }, removeItem: async (k) => pub.delete(k), keys: async () => [...pub.keys()] },
    getLocalPluginStorage: async () => ({ getItem: async (k) => loc.get(k) ?? null, setItem: async (k, v) => { loc.set(k, v); }, removeItem: async (k) => loc.delete(k) }) };
  const pl = createProtLink(api, { gapMs: 0 });
  await pl.list();
  assert.ok(!pub.get(PL_LINKS).includes("secret"));
  assert.equal(loc.get("dusk.protlink.pw.a1"), "secret");
  assert.match(pub.get(PL_LINKS), /"hasPw":true/);
  pl.stop?.();
});
