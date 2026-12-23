import test from "node:test";
import assert from "node:assert/strict";
import { applyShape, chatKeys, colOut, openShape, settleShape, shapeDirty } from "../src/engine/botshape.js";
import { SCOPE_FIELD } from "../src/engine/chatkey.js";
import { bodyOf, isManaged, ruleOf } from "../src/engine/lorerules.js";

const msg = (n) => Array.from({ length: n * 2 }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `${i}`, time: 1e12 + i }));
const bot = () => ({
  chaId: "c1", name: "루나", desc: "사서", firstMessage: "안녕", alternateGreetings: ["둘"], groupOnlyGreetings: ["모두", "더"], tags: ["판타지"], defaultVariables: "하늘=낮\n식=a=b", backgroundHTML: "", unknown: { keep: 1 },
  globalLore: [
    { key: "folder:x", comment: "장소", mode: "folder", content: "", insertorder: 100, secondkey: "", alwaysActive: false, selective: false },
    { key: "서가", secondkey: "", comment: "서가", content: "높다", mode: "normal", insertorder: 100, alwaysActive: false, selective: false, folder: "folder:x", extentions: { risu_case_sensitive: true } },
    { key: "", secondkey: "", comment: "규칙", content: "늘", mode: "constant", insertorder: 5, alwaysActive: true, selective: false },
    { key: "열쇠", secondkey: "", comment: "열쇠", content: "녹슨", mode: "normal", insertorder: 100, alwaysActive: false, selective: false }],
  customscript: [{ comment: "접기", in: "a", out: "b", type: "editdisplay", flag: "gi<move_top><order 3>", ableFlag: true, extra: 1 }, { comment: "끔", in: "c", out: "", type: "disabled" }],
  triggerscript: [{ comment: "루아", type: "output", conditions: [], effect: [{ type: "triggerlua", code: "x", y: 1 }] }, { comment: "브이투", type: "manual", conditions: [], effect: [{ type: "v2SetVar", indent: 0 }] }],
  chats: [{ id: "a", name: "가", message: msg(3), note: "n" }, { name: "번호로만", message: msg(1) }, { id: "c", name: "다", message: msg(2), folderId: "f1", bindedPersona: "p1" }], chatFolders: [{ id: "f1", name: "만약", color: "purple", folded: true }], chatPage: 2,
});
const run = (sh, fresh) => { const r = applyShape(fresh, sh); settleShape(sh, r); return r.out; };

test("읽기만 하면 달라진 것이 없다", () => {
  const b = bot(), s = openShape(b); assert.equal(shapeDirty(s), false);
  assert.equal(applyShape(b, s).changed.length, 0);
  assert.deepEqual(s.item.chat.map((x) => [x[0], x[1], x[3].now]), [["가", 3, 0], ["번호로만", 1, 0], ["다", 2, 1]]);
  assert.deepEqual(s.item.vars, [["하늘", "낮"], ["식", "a=b"]]);
  Object.assign(s.item.lore[0][4], { p: 100, keep: 0, gap: 3, ord: 100, scan: 0, cond: [] }); assert.equal(shapeDirty(s), false, "칸을 열기만 해서 채워진 기본값은 바뀐 것이 아니다");
});
test("채팅 순서: 보던 채팅과 기억의 열쇠가 따라간다", () => {
  const b = bot(), s = openShape(b), L = s.item.chat; L.reverse(); const o = run(s, b);
  assert.deepEqual(o.chats.map((c) => c.name), ["다", "번호로만", "가"]); assert.equal(o.chatPage, 0);
  assert.equal(o.chats[1][SCOPE_FIELD], "1", "번호로 찾던 기억을 이름표로 남긴다"); assert.equal(o.chats[2].message.length, 6); assert.equal(o.chats[2].note, "n");
  assert.equal(shapeDirty(s), false); L.push(L.shift()); const o2 = run(s, o); assert.deepEqual(o2.chats.map((c) => c.name), ["번호로만", "가", "다"]); assert.equal(o2.chatPage, 2); assert.deepEqual(chatKeys(o2.chats), ["1", "a", "c"]);
});
test("채팅: 폴더, 복사, 지우기와 되돌리기", () => {
  const b = bot(), s = openShape(b), L = s.item.chat; L[0][3].f = "f1"; s.item.chf.push({ id: "f2", n: "새", col: "#5cc7a5", open: true });
  let o = run(s, b); assert.equal(o.chats[0].folderId, "f1"); assert.deepEqual(o.chatFolders, [{ id: "f1", name: "만약", color: "purple", folded: true }, { id: "f2", name: "새", color: "green", folded: false }]);
  const cp = structuredClone(L[0]); cp[0] = "가 2"; cp[3].now = 0; L.splice(1, 0, cp); o = run(s, o); assert.equal(o.chats[1].name, "가 2"); assert.notEqual(o.chats[1].id, "a"); assert.equal(o.chats[1].message.length, 6); assert.equal(o.chatPage, 3);
  const [x] = L.splice(0, 1); o = run(s, o); assert.equal(o.chats.length, 3); L.unshift(x); o = run(s, o); assert.equal(o.chats[0].id, "a"); assert.equal(o.chats[0].message.length, 6);
});
test("채팅이 그 사이 늘었으면 덮지 않는다", () => { const b = bot(), s = openShape(b); s.item.chat.reverse(); const f = bot(); f.chats.unshift({ id: "z", name: "새", message: [] }); assert.throws(() => applyShape(f, s), /채팅 목록/); });
test("보는 채팅을 리스에서 바꾼 뒤 순서만 옮기면 그 채팅을 지킨다", () => { const b = bot(), s = openShape(b); s.item.chat.reverse(); const f = bot(); f.chatPage = 0; assert.equal(applyShape(f, s).out.chatPage, 2); });
test("로어북: 달라진 줄만, 모르는 칸은 그대로", () => {
  const b = bot(), s = openShape(b), L = s.item.lore; assert.deepEqual(L.map((x) => x[3]), ["key", "on", "key"]); L[2][2] = "빛난다"; let o = run(s, b);
  assert.equal(o.globalLore[3].content, "빛난다"); assert.equal(o.globalLore[1].extentions.risu_case_sensitive, true); assert.deepEqual(o.globalLore.map((l) => l.comment), ["장소", "서가", "규칙", "열쇠"]); assert.equal(b.globalLore[3].content, "녹슨");
  L[2][3] = "off"; o = run(s, o); assert.equal(o.globalLore[3].enabled, false); assert.match(o.globalLore[3].content, /^@@dont_activate\n/); L[2][3] = "key"; o = run(s, o); assert.equal(o.globalLore[3].content, "빛난다"); assert.equal("enabled" in o.globalLore[3], false);
});
test("로어북: 조건은 Dusk 규칙으로, 다시 읽어도 같다", () => {
  const b = bot(), s = openShape(b), L = s.item.lore; Object.assign(L[2][4], { rep: "gap", gap: 5, p: 40, cond: [{ k: "var", a: "호감", b: ">= 3" }, { k: "turn", a: "3~9" }], with: "서가", setv: "문=열림, 수+=1", pos: "depth", dep: 2 });
  const o = run(s, b), l = o.globalLore[3], r = ruleOf(l); assert.ok(isManaged(l)); assert.equal(bodyOf(l.content), "녹슨");
  assert.deepEqual([r.once, r.cool, r.prob, r.at, r.depth], ["cooldown", 5, 40, "depth", 2]); assert.deepEqual(r.cond, [{ t: "keys" }, { t: "var", name: "호감", op: ">=", val: "3" }, { t: "turn", min: 3, max: 9 }]);
  assert.deepEqual(r.set, [{ name: "문", op: "=", val: "열림" }, { name: "수", op: "+", val: "1" }]); assert.equal(r.chain[0].rid, o.globalLore[1].extentions.da_rid);
  const x = openShape(o).item.lore[2]; assert.equal(x[2], "녹슨"); assert.equal(x[4].with, "서가"); assert.equal(x[4].setv, "문=열림, 수+=1"); assert.deepEqual(x[4].cond.map(({ k, a, b: c }) => [k, a, c]), [["var", "호감", ">= 3"], ["turn", "3~9", undefined]]);
});
test("로어북: 폴더에 넣기, 새 폴더, 폴더 지우기", () => {
  const b = bot(), s = openShape(b), it = s.item; it.lore[2][4].f = "folder:x"; it.lof.push({ id: "fz", n: "사람", col: "#e2b04a", open: true }); it.lore[1][4].f = "fz";
  let o = run(s, b); assert.equal(o.globalLore.find((l) => l.comment === "열쇠").folder, "folder:x"); const f = o.globalLore.find((l) => l.comment === "사람"); assert.equal(o.globalLore.find((l) => l.comment === "규칙").extentions.da_parent, f.extentions.da_folder.id); assert.equal(it.lore[1][4].f, it.lof[1].id);
  it.lore.forEach((x) => { if (x[4].f === "folder:x") x[4].f = ""; }); it.lof.splice(0, 1); o = run(s, o); assert.equal(o.globalLore.length, 4); assert.ok(o.globalLore.every((l) => l.folder == null));
});
test("정규식과 트리거", () => {
  const b = bot(), s = openShape(b), { rx, tr } = s.item; assert.deepEqual([rx[0].fl, rx[0].cf, rx[0].ord], ["gi", ["move_top"], "3"]); assert.deepEqual([tr[0].k, tr[1].k], ["lua", "v2"]);
  rx[0].t = "시험 글"; assert.equal(shapeDirty(s), false); rx[0].on = 0; tr[0].code = "y"; let o = run(s, b); assert.equal(o.customscript[0].type, "disabled"); assert.equal(o.customscript[0].extra, 1); assert.deepEqual(o.triggerscript[0].effect, [{ type: "triggerlua", code: "y", y: 1 }]); assert.deepEqual(o.triggerscript[1], b.triggerscript[1]);
  rx[0].on = 1; rx.reverse(); o = run(s, o); assert.deepEqual(o.customscript.map((r) => [r.comment, r.type]), [["끔", "disabled"], ["접기", "editdisplay"]]);
});
test("글, 변수, 그룹 인사말", () => { const b = bot(), s = openShape(b), it = s.item; it.desc = "새 글"; it.ghi = "여러분"; it.vars.push(["문", "열림"], ["", ""]); it.name = "달"; const { out, changed } = applyShape(b, s); assert.deepEqual(changed.sort(), ["defaultVariables", "desc", "groupOnlyGreetings", "name"]); assert.deepEqual(out.groupOnlyGreetings, ["여러분", "더"]); assert.equal(out.defaultVariables, "하늘=낮\n식=a=b\n문=열림"); const f = bot(); f.desc = "남이 고침"; assert.throws(() => applyShape(f, s), /다시 읽었어요/); });
test("모듈", () => { const m = { id: "m1", name: "학교", description: "d", lorebook: [], regex: [], trigger: [], customModuleToggle: "=학교=group\nclub=동아리\ngrade=학년=select=1,2\n==groupEnd", assets: [["a", "b", "png"]] }, s = openShape(m, { mod: true }), o0 = applyShape(m, s); assert.equal(o0.changed.length, 0); s.item.tg[1][1] = "동아리 활동"; s.item.lore.push(["새", "낱말", "글", "key"]); const o = run(s, m); assert.equal(o.customModuleToggle, "=학교=group\nclub=동아리 활동\ngrade=학년=select=1,2\n==groupEnd"); assert.equal(o.lorebook[0].key, "낱말"); assert.deepEqual(o.assets, m.assets); });
test("폴더 색은 리스의 여덟 색 중 가까운 것", () => { assert.equal(colOut("#ef8a6a"), "red"); assert.equal(colOut("#5cc7a5"), "green"); assert.equal(colOut("#8f98b8"), "default"); });
test("저장에 실패해도 다시 하면 그대로 되고, 저장하는 사이 고친 것도 남는다", () => {
  const b = bot(), s = openShape(b), it = s.item; it.chat.reverse(); const cp = structuredClone(it.chat[2]); cp[3].now = 0; cp[0] = "복사"; it.chat.push(cp); it.lore.push(["새", "", "글", "on"]);
  applyShape(b, s); const r = applyShape(b, s); assert.deepEqual(r.out.chats.map((c) => c.name), ["다", "번호로만", "가", "복사"]); assert.equal(r.out.chats[1][SCOPE_FIELD], "1"); assert.equal(r.out.chats[3].message.length, 6); assert.equal(r.out.globalLore.at(-1).content, "글"); assert.equal(r.out.globalLore.length, 5);
  it.desc = "사이에 고침"; settleShape(s, r); assert.ok(shapeDirty(s)); assert.equal(applyShape(r.out, s).out.desc, "사이에 고침"); assert.deepEqual(applyShape(r.out, s).changed, ["desc"]);
});
