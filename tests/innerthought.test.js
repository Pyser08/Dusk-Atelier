import test from "node:test";
import assert from "node:assert/strict";
import { normSettings, hintText, parseThoughts, stripThoughts, renderThoughts, pickImage, imageTag, detectStyle, collectFromMessages, thoughtsFor, cardTabHtml, emotionWords, summary } from "../src/engine/innerthought.js";

test("설정: 최소 ≤ 최대, 0~5로 자름", () => {
  assert.deepEqual(normSettings({ on: true, min: 3, max: 1 }), { on: true, min: 3, max: 3, image: true, lock: false });
  assert.deepEqual(normSettings({ min: -2, max: 9 }), { on: false, min: 0, max: 5, image: true, lock: false });
  assert.equal(summary(normSettings({ on: true, min: 1, max: 2 })), "켜짐 · 인물당 1~2번");
  assert.equal(summary(normSettings({ on: true, lock: true })), "켜짐 · 인물당 0~1번 · 잠김");
});

test("안내: 꺼짐·최대 0이면 없음, 켜면 횟수·감정 목록", () => {
  assert.equal(hintText(normSettings({ on: false })), "");
  assert.equal(hintText(normSettings({ on: true, max: 0 })), "");
  const h = hintText(normSettings({ on: true, min: 1, max: 2 }), { emos: ["웃음", "울음"], user: "준" });
  assert.match(h, /1~2번/); assert.match(h, /웃음, 울음/); assert.match(h, /준 제외/); assert.match(h, /<dusk-thought name=/);
});

const msg = `시로코가 고개를 돌렸다.\n<dusk-thought name="시로코" emo="부끄러움">들킨 건 아니겠지…</dusk-thought>\n"별로."`;
test("파싱·빼기", () => {
  assert.deepEqual(parseThoughts(msg), [{ name: "시로코", emo: "부끄러움", text: "들킨 건 아니겠지…" }]);
  assert.ok(!stripThoughts(msg).includes("dusk-thought") && stripThoughts(msg).includes("별로"));
});

test("화면: 그 행동·대사 끝에 💭 아이콘, 누르면(details) 풍선 + 이미지", () => {
  const out = renderThoughts(msg, () => "{{emotion::shy}}");
  assert.ok(!out.includes("<dusk-thought"));
  assert.match(out, /고개를 돌렸다\. <details x-dusk=thoughts[^>]*display:inline-block;[^>]*><summary[^>]*>💭<span[^>]*border-radius:50%/, "같은 줄 끝에 생각풍선(꼬리 점)");
  assert.match(out, /<\/summary><span style=display:block;width:min&#40;480px,calc&#40;100vw&#32;-&#32;64px&#41;&#41;/, "펼친 풍선은 폭을 잡고 아래로(찌그러짐 방지)");
  assert.ok(out.indexOf("<details") < out.indexOf("별로"), "본문 맨 아래가 아니라 그 자리");
  assert.match(out, /data-dusk=thought /); assert.match(out, /\{\{emotion::shy\}\}/);
  assert.match(renderThoughts(`본문 <dusk-thought name="시로코" emo="기쁨">반쯤`), /^본문 <details[\s\S]*반쯤/);
  const two = renderThoughts('"가자." <dusk-thought name="A">하나</dusk-thought>\n"응." <dusk-thought name="B">둘</dusk-thought>');
  assert.equal((two.match(/<details/g) ?? []).length, 2);
});

test("모델이 고르는 이미지: img 속성 읽기 + 안내에 인물별 실제 이미지 목록", async () => {
  const { buildAssetIndex } = await import("../src/engine/imgtagfix.js");
  const { assetList } = await import("../src/engine/innerthought.js");
  assert.equal(parseThoughts('<dusk-thought name="A" emo="기쁨" img="Hoshino_smile">x</dusk-thought>')[0].img, "Hoshino_smile");
  const list = assetList(buildAssetIndex(["Hoshino_smile", "Hoshino_cry", "Shiroko_blush"]));
  assert.match(list, /Hoshino: Hoshino_smile, Hoshino_cry/); assert.match(list, /Shiroko: Shiroko_blush/);
  const h = hintText(normSettings({ on: true }), { assets: list });
  assert.match(h, /img="이미지 이름"/); assert.match(h, /Shiroko_blush/); assert.match(h, /행동이나 대사 바로 뒤/);
  assert.ok(!hintText(normSettings({ on: true, image: false }), { assets: list }).includes("img="));
});

test("감정 이미지 고르기: 이름+감정, 동의어, 다른 인물 이미지는 피함", () => {
  const imgs = { emotions: ["shy", "happy", "angry"], assets: ["호시노_shy", "시로코_blush"] };
  assert.deepEqual(pickImage(imgs, "시로코", "부끄러움", { botName: "시로코" }), { kind: "asset", name: "시로코_blush" });
  assert.deepEqual(pickImage(imgs, "아로나", "기쁨", { botName: "시로코" }), { kind: "emotion", name: "happy" });
  assert.equal(pickImage(imgs, "시로코", "질투"), null);
});

test("출력 방식대로 태그", () => {
  assert.equal(detectStyle(['<img="a_b">']), "imgeq");
  assert.equal(detectStyle(["{{asset::x}}"]), "asset");
  assert.equal(detectStyle(["그냥 글"]), "imgeq");
  assert.equal(imageTag({ kind: "asset", name: "a" }, "imgeq"), '<img="a">');
  assert.equal(imageTag({ kind: "asset", name: "a" }, "img"), "{{img::a}}");
  assert.equal(imageTag({ kind: "emotion", name: "a" }, "imgeq"), "{{emotion::a}}");
});

test("상태창 탭: 인물별로 모아 최근 것이 위", () => {
  const by = collectFromMessages([{ role: "char", data: msg }, { role: "user", data: '<dusk-thought name="시로코">x</dusk-thought>' }, { role: "char", data: '<dusk-thought name="시로코" emo="기쁨">좋아</dusk-thought>' }]);
  const l = thoughtsFor(by, ["Shiroko", "시로코"]);
  assert.equal(l.length, 2);
  const html = cardTabHtml(l);
  assert.ok(html.indexOf("좋아") < html.indexOf("들킨"));
});

test("감정 낱말: 인물 이름 빼고 겹침 없이", () => {
  assert.deepEqual(emotionWords(["시로코_happy", "시로코 sad", "happy"], ["시로코"]), ["happy", "sad"]);
});

test("상태창: 속마음이 있으면 ‘속마음’ 탭(성인 아님도 탭 상자)", async () => {
  const { statusCardHtml } = await import("../src/engine/namecard.js");
  const f = { people: {}, wiki: { documents: {} } }, d = { id: "d1", type: "Character", title: "시로코" };
  const plain = statusCardHtml(f, d, { adult: false });
  assert.ok(!plain.includes("속마음"));
  const withT = statusCardHtml(f, d, { adult: false, thoughts: "<i>좋아</i>" });
  assert.match(withT, /data-tab="t"/); assert.match(withT, />속마음</); assert.match(withT, /좋아/); assert.match(withT, /data-tab="g"/);
});

// 12-12 속마음이 안 나오거나 깨지던 것
const T = (body, attrs = ' name="시로코" emo="불안"') => `"응." <dusk-thought${attrs}>${body}`;
test("봇 정규식이 따옴표·이름·괄호를 꾸며도 풍선 태그의 속성은 바뀌지 않는다", () => {
  const html = renderThoughts(T("무섭다.</dusk-thought>")), tags = html.match(/<[^>]+>/g).join("");
  assert.doesNotMatch(tags, /["'()“”]|시로코|속마음/);
});
test("닫는 태그를 빠뜨리거나 틀려도 보이고 뒤 본문이 남는다", () => {
  for (const end of ["", "</dusk-thou", "</dusk-thought", "</thought>", "</dusk-thought\n\n다음 문단.", "</thought>\n\n다음 문단.", "\n\n다음 문단."]) {
    const t = T(`무섭다.${end}`), h = renderThoughts(t);
    assert.deepEqual(parseThoughts(t).map((x) => x.text), ["무섭다."], end); assert.match(h, /<details/, end);
    assert.equal(/다음 문단/.test(end), /<\/details>\s*다음 문단\.$/.test(h), end);
  }
});
test("여는 태그 따옴표가 안 맞아도 뒤 본문을 지우지 않는다", () => {
  for (const a of [` name='시로코 emo='불안'`, ` name="시로코 emo="불안"`, ` name="시로코" emo='불안`]) {
    const t = T("무섭다.</dusk-thought>\n\n다음 문단.", a), [p] = parseThoughts(t);
    assert.equal(p.name, "시로코", a); assert.equal(p.emo, "불안", a); assert.match(renderThoughts(t), /다음 문단\.$/);
  }
  assert.match(renderThoughts(`본문 <dusk-thought name="A\n\n다음 문단.`), /다음 문단\.$/);
});
test("생각 속 빈 줄이 풍선을 가르지 않고, 태그 이름만 말한 글은 그대로 남는다", () => {
  assert.match(renderThoughts(T("무섭다.\n\n도망칠까.</dusk-thought>")), /무섭다\. 도망칠까\./);
  assert.equal(renderThoughts("<Thoughts>계획 <dusk-thought> 태그를 쓴다</Thoughts>\n\n본문."), "<Thoughts>계획  태그를 쓴다</Thoughts>\n\n본문.");
});

test("속마음 잠금: 자물쇠만 보이고, 글·그림·이름은 화면 HTML에 아예 없다", async () => {
  const { lockIcon, lockedTabHtml } = await import("../src/engine/innerthought.js");
  const kept = [], out = renderThoughts(msg, () => "{{emotion::shy}}", (t) => t.emo, { lock: true, keep: (make) => { kept.push(make); return "dusk-tlk-a1"; } });
  assert.match(out, /고개를 돌렸다\. <span data-dusk=thought-lock class=dusk-tlk-a1 role=img /, "그 행동·대사 끝 그 자리에");
  assert.ok(out.includes("🔒") && !out.includes("💭") && !/<details|<summary/.test(out), "여는 상자가 아니다");
  for (const w of ["들킨", "{{emotion", "부끄러움", "dusk-thought"]) assert.ok(!out.includes(w), w);
  assert.ok(out.includes('"별로."'), "뒤 본문은 그대로");
  assert.match(kept[0](), /<details[\s\S]*들킨 건 아니겠지/, "풀 때 되살릴 것은 애드온이 맡는다");
  assert.ok(!renderThoughts(`본문 <dusk-thought name="시로코" emo="기쁨">반쯤`, () => "", undefined, { lock: true }).includes("반쯤"), "쓰는 중에도 안 보인다");
  assert.ok(renderThoughts(msg).includes("들킨"), "끄면 예전 그대로");
  assert.match(lockIcon("", { pop: true }), /animation:dkTlk/); assert.ok(!lockIcon().includes("animation"));
  assert.equal(lockedTabHtml(0), ""); assert.match(lockedTabHtml(3), /🔒[\s\S]*3개/);
});
test("속마음 잠금: 이미 만든 상태창도 잠그면 다시 만든다", async () => {
  const { createNameLinks } = await import("../src/data/namelinks.js");
  let lock = false, rev = 0;
  const folder = { wiki: { documents: { p1: { id: "p1", type: "Character", title: "시로코", aliases: [], sections: [] } } } };
  const memory = { store: { getIndex: async () => ({ settings: { inject: {} }, folders: {} }), getFolder: async () => folder }, switches: { currentChat: async () => ({ chaId: "c", chatId: "t", ci: 0, ti: 0 }) } };
  const nl = createNameLinks(memory, { getChatFromIndex: async () => ({ message: [{ role: "char", data: say("살짝") }, { role: "char", data: say("크게") }] }) }, { thoughts: () => ({ rev: () => rev, tabFor: () => (lock ? "잠김🔒" : "들킨 건 아니겠지") }) });
  const say = (x) => `시로코가 ${x} 웃었다. ` + "창밖으로 노을이 천천히 번졌다. ".repeat(20), card = (x) => nl.scene(say(x));
  const open = await card("살짝"); lock = true; rev++;
  const shut = await card("크게"); nl.stop();
  assert.ok(open.includes("들킨"), open.slice(0, 200)); assert.ok(shut.includes("잠김🔒") && !shut.includes("들킨"));
});
