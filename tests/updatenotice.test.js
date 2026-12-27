import test from "node:test";
import assert from "node:assert/strict";
import { createHostToast } from "../src/ui/toast.js";
import { applyCore, clearStaleUpdateToast, coreLine, createCoreNotice, verJosa } from "../src/ui/hostupdate.js";

const fakeDoc = () => {
  const styles = [], mk = () => { const n = { kids: [] }; n.setAttribute = async () => {}; n.setStyleAttribute = async (s) => { styles.push(s); }; n.setInnerText = async () => {}; n.setInnerHTML = async (s) => { n.html = s; }; n.setTextContent = async (t) => { n.text = t; };
    n.addEventListener = async () => {}; n.appendChild = async (c) => { n.kids.push(c); }; n.remove = async () => {}; n.setStyle = async () => {}; return n; };
  const body = mk();
  return { styles, body, doc: { querySelector: async (s) => (s === "body" ? body : null), createElement: async () => mk() } };
};

test("업데이트 알림은 작게(너비 300·낮은 여백), 다른 알림은 그대로", async () => {
  const a = fakeDoc(), t = createHostToast(() => a.doc);
  assert.equal(await t.show({ title: "새로고침해 주세요", text: "x", compact: true, ms: 1 }), true);
  assert.ok(a.styles[0].includes("width:300px") && a.styles[1].includes("padding:8px"));
  const b = fakeDoc(), t2 = createHostToast(() => b.doc);
  await t2.show({ title: "새 봇", text: "y", ms: 1 });
  assert.ok(b.styles[0].includes("width:340px"));
});

test("알림이 떠 있는 채로 업데이트해도 켜질 때 남은 알림을 지운다", async () => {
  let left = 2;
  const root = { querySelector: async (s) => (s === '[x-dusk-update-toast="1"]' && left > 0 ? { remove: async () => { left--; } } : null) };
  let got = null; assert.equal(await clearStaleUpdateToast({ getRootDocument: async () => root }, (d) => { got = d; }), 2); assert.equal(got, root);
  got = null; await clearStaleUpdateToast({ requestPluginPermission: async () => false, getRootDocument: async () => root }, (d) => { got = d; }); assert.equal(got, null);
  assert.equal(left, 0);
});

// ── 본체 자동 업데이트 알림(2.8.0) ──
const S0 = { running: "2.8.0", builtin: "2.8.0", next: "2.8.0", latest: "", pending: "", fell: "", phase: "idle", error: "", checkedAt: 0 };
const noticeOf = (o = {}) => { const said = [], calls = []; const up = { apply: async () => { calls.push("apply"); return o.apply ?? true; }, check: async (x) => { calls.push(["check", x]); return { phase: "pending" }; }, clearFell: async () => { calls.push("clearFell"); }, onChange: () => () => {}, status: () => S0 };
  return { said, calls, up, n: createCoreNotice(up, { say: async (x) => { said.push(x); return o.shown ?? true; }, inside: (t) => said.push(t), on: async () => o.on ?? true, busy: () => !!o.busy }) }; };
const tick = () => new Promise((r) => setTimeout(r, 5));

test("새 본체를 받아 두면 버전마다 한 번만 알리고, 누르면 바로 바꾼다", async () => {
  const { said, calls, n } = noticeOf(), s = { ...S0, phase: "pending", pending: "2.8.1" };
  await n.see(s); await n.see(s);
  assert.equal(said.length, 1); assert.match(said[0].title, /v2\.8\.1을 받아 뒀어요/);
  said[0].onClick(); await tick();
  assert.deepEqual(calls, ["apply"]);
});

test("AI가 일하는 중이면 바꾸지 않고, 리스가 다시 켜지 못하면 새로고침을 알려 준다", async () => {
  const b = noticeOf({ busy: true }); await b.n.see({ ...S0, phase: "pending", pending: "2.8.1" }); b.said[0].onClick(); await tick();
  assert.deepEqual(b.calls, []); assert.match(b.said[1].text, /끝난 뒤/);
  assert.match(await applyCore({ apply: async () => false }, () => false), /새로고침/);
});

test("알림을 끄면 조용하지만, 앞 버전으로 돌아온 것은 알리고 한 번으로 끝낸다", async () => {
  const { said, calls, n } = noticeOf({ on: false });
  await n.see({ ...S0, phase: "pending", pending: "2.8.1" }); assert.equal(said.length, 0);
  await n.see({ ...S0, fell: "2.8.1" }); assert.equal(said.length, 1); assert.match(said[0].title, /v2\.8\.0으로 되돌렸어요/); assert.deepEqual(calls, ["clearFell"]);
});

test("리스 화면에 띄울 수 없으면 Dusk 안에서 알린다", async () => {
  const { said, n } = noticeOf({ shown: false }); await n.see({ ...S0, phase: "reinstall", latest: "2.9.0" });
  assert.equal(typeof said[1], "string"); assert.match(said[1], /\+/);
});

test("버전 뒤 조사와 상태 한 줄", () => {
  assert.equal(verJosa("2.8.2", "을", "를"), "2.8.2를"); assert.equal(verJosa("2.8.10", "으로", "로"), "2.8.10으로"); assert.equal(verJosa("2.8.1", "으로", "로"), "2.8.1로"); assert.equal(verJosa("2.8.3", "으로", "로"), "2.8.3으로");
  assert.equal(coreLine({ ...S0, phase: "pending", pending: "2.8.1", next: "2.8.1" }).go, "apply");
  const back = coreLine({ ...S0, running: "2.8.1", next: "2.8.0", phase: "latest" }); assert.equal(back.go, "apply"); assert.match(back.t, /2\.8\.0으로 되돌려/);
  assert.equal(coreLine({ ...S0, phase: "downloading", latest: "2.8.1" }).wait, true);
  assert.equal(coreLine({ ...S0, phase: "reinstall", latest: "2.9.0" }).go, "");
});

test("쓰지 않는 틈에 바뀌면 받아 둔 것은 따로 알리지 않고, 바뀐 뒤에 한 번 알린다", async () => {
  const said = []; let opened = 0; const n = createCoreNotice({ onChange: () => () => {}, clearFell: async () => {} }, { say: async (x) => { said.push(x); return true; }, idle: async () => true, open: async () => { opened++; }, busy: () => false });
  await n.see({ ...S0, phase: "pending", pending: "2.8.1" }); assert.equal(said.length, 0);
  await n.see({ ...S0, running: "2.8.1", next: "2.8.1", fresh: true, phase: "idle" }); await n.see({ ...S0, running: "2.8.1", next: "2.8.1", fresh: true, phase: "latest" }); assert.equal(said.length, 1); assert.match(said[0].title, /v2\.8\.1로 바뀌었어요/); said[0].onClick(); assert.equal(opened, 1);
  assert.match(coreLine({ ...S0, phase: "pending", pending: "2.8.1", next: "2.8.1" }, true).s, /쓰지 않는 틈/);
});
