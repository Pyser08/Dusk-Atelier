// 신고 #176·#177: 모듈 호환을 켜면 감정 에셋 모듈의 표정이 모두 normal로 나옴
import test from "node:test";
import assert from "node:assert/strict";
import { buildContext, prepareDisplay, protectOutput, runChain, resolveName, unwrap } from "../src/engine/modcompat.js";
const A = (...n) => n.map((x) => [x, "", "png"]), P = ["Lee Hae-ju", "Kim Ji-woo", "Yoon Na-kyung"], E = ["normal", "angry", "smile", "sad", "shy"], IN = '<img="([^"|]+)\\|([^"]+)">';
const mod = { id: "m", name: "감정 에셋", assets: A(...P.flatMap((p) => E.map((e) => `${p}_${e}`))) };
const ctxOf = (out, { re = IN, bot = A("bg"), more = [], modules = [mod], triggers = [] } = {}) => buildContext({ botAssets: bot, modules, triggers, botScripts: [...more, ...(out ? [{ type: "editdisplay", in: re, out }] : [])] });
const T = (p, e) => `<img="${p}|${e}">`, seen = (tag, ctx) => runChain(prepareDisplay(tag, ctx), ctx.scripts, "editdisplay");
test("무표정을 먼저 깔고 표정을 얹는 봇: 표정이 그대로 나오고 글도 안 바뀐다", () => {
  const ctx = ctxOf('<img src="{{raw::$1_normal}}"><img src="{{raw::$1_$2}}">');
  for (const p of P) for (const e of E) { assert.equal(prepareDisplay(T(p, e), ctx), T(p, e)); assert.equal(protectOutput(T(p, e), ctx).text, T(p, e)); assert.ok(seen(T(p, e), ctx).includes(`{{raw::${p}_${e}}}`)); }
});
test("목록에 없으면 normal인 봇: 모듈 표정을 목록에 넣고, 자리마다 자기 이름을 쓴다", () => {
  const ctx = ctxOf('{{#if {{not::{{contains::{{assetlist}}::$1_$2}}}}}}<img src="{{raw::$1_normal}}">{{/if}}{{#if {{contains::{{assetlist}}::$1_$2}}}}<img src="{{raw::$1_$2}}">{{/if}}');
  const s = prepareDisplay(T("Kim Ji-woo", "smile"), ctx); assert.ok(s.includes('{{raw::Kim Ji-woo_normal}}') && s.includes('{{raw::Kim Ji-woo_smile}}')); assert.ok(s.includes('"Kim Ji-woo_smile"')); assert.ok(!s.includes("assetlist"));
  const t = prepareDisplay(T("Kim Ji-woo", "smiel"), ctx); assert.ok(t.includes('"Kim Ji-woo_smiel"') && t.includes("{{raw::Kim Ji-woo_smile}}"), "오타도 목록에 있는 것으로 보고 맞는 표정을 그린다");
});
test("초상화와 표정을 함께 부르는 봇: 저장되는 글의 이름을 normal로 바꾸지 않는다", () => {
  const ctx = ctxOf('<div style="background:url({{raw::$1}})">{{img::$1_$2}}</div>'); assert.equal(protectOutput(T(P[0], "sad"), ctx).text, T(P[0], "sad")); assert.ok(seen(T(P[0], "sad"), ctx).includes("{{img::Lee Hae-ju_sad}}"));
});
test("봇 정규식이 표정 이름을 바꿔 주면(분노 → angry) 먼저 손대지 않는다", () => {
  const one = '<img src="{{raw::$1}}">', re = '<img="([^"]+)">', tag = '<img="Lee Hae-ju_분노">';
  const d = ctxOf(one, { re, more: [{ type: "editdisplay", in: "_분노", out: "_angry" }] }); assert.equal(protectOutput(tag, d).text, tag); assert.ok(seen(tag, d).includes("Lee Hae-ju_angry"));
  const o = ctxOf(one, { re, more: [{ type: "editoutput", in: "_분노", out: "_angry" }] }); assert.equal(runChain(protectOutput(tag, o).text, o.scripts, "editoutput"), '<img="Lee Hae-ju_angry">');
});
test("모르는 표정은 화면에만 대신 그리고 저장된 글은 그대로, 오타만 고쳐 저장한다", () => {
  const ctx = ctxOf('<img src="{{raw::$1}}">', { re: '<img="([^"]+)">' });
  for (const e of ["슬픔", "분노", "furious screaming"]) { assert.equal(protectOutput(`<img="Lee Hae-ju_${e}">`, ctx).text, `<img="Lee Hae-ju_${e}">`); assert.ok(prepareDisplay(`<img="Lee Hae-ju_${e}">`, ctx).includes("Lee Hae-ju_normal")); }
  assert.equal(unwrap(protectOutput('<img="Lee Hae-ju_angy">', ctx).text), '<img="Lee Hae-ju_angry">'); assert.equal(resolveName("Lee Hae-ju_angy", ctx.reg).far, false);
});
test("Lua가 그리는 봇·모듈: 모르는 이름은 Lua에 맡긴다", () => {
  const triggers = [{ effect: [{ type: "triggerlua", code: 'listenEdit("editDisplay", function() end)' }] }], tag = '<img="Lee Hae-ju_분노">';
  assert.equal(prepareDisplay(tag, ctxOf("", { triggers })), tag); assert.equal(prepareDisplay(tag, ctxOf("", { modules: [{ ...mod, trigger: triggers }] })), tag);
  assert.equal(prepareDisplay('<img="Lee Hae-ju_angry">', ctxOf("", { triggers })), "{{img::Lee Hae-ju_angry}}"); assert.equal(prepareDisplay(tag, ctxOf("")), "{{img::Lee Hae-ju_normal}}");
});
