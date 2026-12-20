// 12-19 로어북 이름 겹침 막기 신고: 다른 도구·리스바드 업데이트로 Dusk 문 앞뒤에 글이 붙거나 본문이 바뀌어도 내용이 사라지지 않는다
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";
import { nativeContent, bodyOf, plainContent, isWrapped, defaultRule } from "../src/engine/lorerules.js";
import { convertEntry, revertEntry } from "../src/engine/easylore.js";

const rule = { ...defaultRule(), whole: true, scan: 4 };
const W = (body, rid = "r1") => nativeContent(body, rule, rid);
const count = (s, x) => s.split(x).length - 1;

test("감싼 글을 다시 감싸도 한 겹", () => {
  const once = W("마리는 열일곱 살이다.");
  assert.equal(W(once), once);
});

test("Dusk 닫힘 뒤에 붙은 줄은 본문으로 들어가고 문은 한 겹", () => {
  const ext = W("마리는 열일곱 살이다.") + "\n새로 더한 줄";
  assert.equal(isWrapped(ext), true);
  assert.equal(bodyOf(ext), "마리는 열일곱 살이다.\n새로 더한 줄");
  const again = W(ext);
  assert.equal(count(again, "{{#if {{getvar::da_"), 1);
  assert.ok(again.includes("새로 더한 줄"));
});

test("앞에 붙은 줄이 있어도 @@activate가 본문 글로 들어가지 않는다", () => {
  const ext = "앞에 더한 줄\n" + W("본문");
  const again = W(ext);
  assert.equal(count(again, "@@activate"), 1);
  assert.equal(count(again, "{{#if {{getvar::da_"), 1);
  assert.equal(bodyOf(again), "앞에 더한 줄\n본문");
});

test("본문 안의 사용자 if 문은 그대로", () => {
  const body = "{{#if {{getvar::x}}}}\nA\n{{/if}}\nB";
  assert.equal(bodyOf(W(body)), body);
});

test("되돌리기: 다른 도구로 본문이 바뀌었으면 새 본문을 지킨다", () => {
  const e0 = { key: "마리", comment: "마리", content: "마리는 열일곱 살이다." };
  const conv = convertEntry(e0, { common: [], confirm: [] }, "r1");
  const updated = { ...conv, content: "마리는 열여덟 살이다. 새 설정." };   // 바깥 도구가 맨글로 덮음, 확장 정보는 남음
  assert.equal(revertEntry(updated).content, "마리는 열여덟 살이다. 새 설정.");
  assert.equal(revertEntry(conv).content, e0.content);   // 그대로면 원본으로
});

test("이미 감싼 글이 확장 정보 없이 들어와 다시 막기를 켜도 원본엔 문이 없다", () => {
  const stray = { key: "마리", comment: "마리", content: W("마리 본문", "old") };
  const conv = convertEntry(stray, { common: [], confirm: [] }, "r2");
  assert.equal(isWrapped(conv.extentions.da_easy.orig.content), false);
  assert.equal(revertEntry(conv).content.includes("{{#if"), false);
  assert.equal(plainContent(conv.content).includes("getvar::da_"), false);
});

let T;
before(async () => {
  const out = join(await mkdtemp(join(tmpdir(), "dusk-lorewrap-")), "tideplan.mjs");
  await build({ entryPoints: [new URL("../src/engine/tideplan.js", import.meta.url).pathname], bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "silent" });
  T = await import(out);
});
test("업데이트 합치기: 감싼 내 글 + 맨글 새 버전 → 새 줄이 들어가고 Dusk 규칙은 남는다", () => {
  const ext = { da_rid: "r1", da_rule: rule };
  const mod = (content, extentions) => ({ name: "M", description: "", lorebook: [{ key: "마리", comment: "마리", content, mode: "normal", insertorder: 100, ...(extentions ? { extentions } : {}) }] });
  const base = T.modFingerprint(T.modFields(mod("A\nB\nC")));
  const cur = T.modFields(mod(W("A\nZ\nC"), ext)), inc = T.modFields(mod("A\nB\nC\nD"));
  const plan = T.makePlan("m", cur, inc, base);
  const it = plan.items.find(T.canMerge); assert.ok(it);
  const choices = new Map([[it.id, "merge"]]);
  const out = T.applyPlan(cur, inc, plan, T.keepSet(plan, choices, true));
  assert.equal(T.applyMerges(out, plan, choices).merged, 1);
  const got = out.globalLore[0];
  assert.equal(bodyOf(got.content), "A\nZ\nC\nD");
  assert.equal(count(got.content, "{{#if {{getvar::da_"), 1);
  assert.equal(got.extentions?.da_rid, "r1");
});
