// 꾸미기 파일의 화면 짓기(look.screens)와 이름표(.ui-…): 만들 때마다 다른 화면이 나오고, 리스를 못 쓰게 만들지는 못한다
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PLACE, ICON_KEYS } from "../src/data/risuskin-place.js";
import { parseKit, kitSkin, kitLayout, checkCss } from "../src/data/risukit.js";
import { SCREENS, UI, NOTE_KEYS, boost, mapUi } from "../src/data/risuskin-make.js";
const SKILL = readFileSync(new URL("../docs/risu-skin/SKILL.md", import.meta.url), "utf8"), BLOCKS = [...SKILL.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1]);
const IMG = { images: { m: "<svg viewBox='0 0 24 24'><path d='M2 2h20v20H2z'/></svg>", n: "<svg viewBox='0 0 24 24'><path d='M4 4h16v16H4z'/></svg>" } };
const kit = (look, more = {}) => parseKit({ risukit: 1, name: "시험", look: { colors: { bg: "#10161c", text: "#e6edf2", accent: "#f0b567" }, ...look }, ...more });
const css = (look, more) => { const r = kit(look, more); assert.deepEqual(r.errors, []); return kitSkin(r.kit).css; };

test("설명서의 예는 경고 없이 통과하고, 고를 수 있는 값과 이름표가 설명서에 모두 있다", () => {
  const last = parseKit(BLOCKS.at(-1)); assert.deepEqual([last.errors, last.warns], [[], []]); assert.equal(Object.keys(last.kit.look.screens).length, 7);
  const S = JSON.parse(`{${BLOCKS.find((b) => b.startsWith('"screens"'))}}`), PIC = "<svg viewBox='0 0 24 24'><path d='M2 2h20v20H2z'/></svg>", mid = kit(S, { images: Object.fromEntries([...JSON.stringify(S).matchAll(/image:([a-z0-9-]+)/g)].map((m) => [m[1], PIC])) }); assert.deepEqual([mid.errors, mid.warns], [[], []]);
  for (const [k, o] of Object.entries(SCREENS)) for (const [n, v] of Object.entries(o)) { assert.ok(SKILL.includes(`\`${n}\``), `${k}.${n}`); if (Array.isArray(v)) for (const x of v) assert.ok(SKILL.includes(x), `${k}.${n} = ${x}`); }
  for (const n of Object.keys(UI)) assert.ok(SKILL.includes(`\`.ui-${n}\``), n); for (const n of Object.keys(NOTE_KEYS)) if (n !== "easy") assert.ok(SKILL.includes(`${n}(`), n);
  assert.ok(!/"settings":\s*"(?:book|album|chat)"/.test(SKILL), "틀 하나를 고르게 하면 모두 같은 화면이 된다");
});
test("재료가 다르면 화면도 다르고, 틀 이름만 적은 파일에는 알려 준다", () => {
  for (const [k, o] of Object.entries(SCREENS)) for (const [n, v] of Object.entries(o)) if (Array.isArray(v)) for (const x of v) if (x !== "image:") css({ screens: { [k]: { [n]: x } } });
  assert.match(kit({ settings: "book" }).warns.join(), /견본과 같은/); assert.match(kit({ screens: { settings: { flow: "grid" } } }).warns.join(), /chat, input, side, home, window, control/);
  assert.equal(kit({ settings: { flow: "grid" } }).kit.look.screens.settings.flow, "grid");   // settings에 바로 적어도 받아 준다
});
test("틀린 재료는 쓸 수 있는 값을 알려 주고, 글은 CSS를 깨지 못한다", () => {
  const e = kit({ screens: { settings: { flow: "없음", frame: "image:없는그림", tone: "red" }, 홈: {} } }).errors; assert.equal(e.length, 4); assert.match(e.join(), /grid/);
  assert.equal(kit({ screens: { settings: { flow: "row", at: "left" } } }).kit.look.screens.settings.at, undefined);
  const c = css({ screens: { settings: { text: "left", number: '"}{n}</', heading: "a\";}*{color:red", notes: { bot: "\\\"}b{" } }, input: { say: "\"}" } } });
  assert.ok(!c.replace(/"(?:\\.|[^"\\])*"/g, "").includes("*{color:red") && !c.includes("</"));
  assert.equal([...c.replace(/"(?:\\.|[^"\\])*"/g, "")].reduce((n, x) => n + (x === "{") - (x === "}"), 0), 0);
});
test("이름표로 리스를 숨기거나 옮기거나 막을 수 없고, 꾸미는 것은 된다", () => {
  for (const s of [".ui-send{display:none}", ".ui-send{opacity:.2}", ".ui-send{transform:translate(400px,0)}", ".ui-send{transform:translate(50vw)}", ".ui-send{position:fixed}", ".ui-set-item{width:0}", ".ui-set-item{pointer-events:none}", ".ui-set-item{font-size:1px}", ".ui-set-item{clip-path:inset(50%)}", ".ui-set-page{padding:900px}", ".ui-text{color:transparent}", ".ui-text{color:rgba(0,0,0,.1)}", ".ui-window ~ button{visibility:hidden}", ".ui-side{--dn-s:transparent}", ".ui-없음{color:red}", ".ui-zzz{color:red}", ".ui-send{filter:opacity(0)}", ".ui-send{scale:0}", ".ui-send{dis\\play:none}", "@media all{.ui-send{display:none}}", ".ui-send{background:url(https://x)}"]) assert.ok(checkCss(s).length, s);
  for (const s of [".ui-set-item:hover{transform:rotate(-1.5deg) scale(1.03)}", ".ui-window{border:3px dashed var(--dn-ac);padding:24px}", '.ui-set-title::after{content:"";display:block;height:12px;background:var(--dk-img-rope) 0 50%/48px repeat-x}', ".ui-card,.ui-input{border-radius:99px 4px;box-shadow:0 4px 0 #000}", ".ui-text{letter-spacing:.01em;line-height:1.9}"]) assert.deepEqual(checkCss(s), [], s);
});
test("이름표는 진짜 고르개로 바뀌고 앞의 꾸밈을 이긴다. 가상 요소는 누르기를 가로채지 않는다", () => {
  const c = mapUi('.a{color:red}@media(min-width:9px){.ui-send:hover{color:blue}}.ui-card::before{content:"{;}";inset:0}'); assert.ok(!c.includes(".ui-")); assert.ok(c.includes(".a{color:red}")); assert.match(c, /@media\(min-width:9px\)\{#app#app#app :is\(\.risu-chat-input-bar>\.button-icon-send\):hover\{color:blue!important\}\}/); assert.match(c, /content:"\{;\}"!important;inset:0!important;pointer-events:none!important/);
  assert.equal(boost("@keyframes a{from{opacity:0}to{opacity:1}}.b,.c:is(.d,.e){color:red}"), "@keyframes a{from{opacity:0}to{opacity:1}}#app#app .b,#app#app .c:is(.d,.e){color:red!important}");
});
test("tone: 그 부위만 다른 바탕을 주면 글자색도 함께 바뀐다", () => {
  const c = css({ screens: { side: { tone: "#fff8e8" } } }), m = /\.sidebar-layout-slot\{--color-bgcolor:#fff8e8[^}]*--color-textcolor:(#\w{6})/.exec(c); assert.ok(m); assert.ok(parseInt(m[1].slice(1, 3), 16) < 90, m[1]);
});
test("point·fill: 짙은 판에서 쓸 강조색과 글 쓰는 칸의 색을 따로 고르고, 안 적으면 예전 그대로다", () => {
  const D = "#1d5a55", A = "#ffc766", acc = (c) => /\.sidebar-layout-slot\{[^}]*--dn-ac:(#\w{6})/.exec(c)?.[1];
  const on = css({ screens: { side: { tone: D, point: A }, input: { dock: true, tone: D, point: A, fill: "#ffe3a6" } } }), off = css({ screens: { side: { tone: D } } });
  assert.equal(acc(on), A); assert.notEqual(acc(off), A);
  assert.match(on, /\.risu-chat-input-bar::before\{[^}]*background:#1d5a55/); assert.match(on, /textarea\{[^}]*background:#ffe3a6/);
  const ph = /risu-chat-input-bar>textarea::placeholder\{color:(#\w{6})/.exec(on); assert.ok(ph); assert.ok(parseInt(ph[1].slice(1, 3), 16) < 130, `안내 글이 밝은 칸에서 읽혀야 한다 ${ph[1]}`); assert.ok(!off.includes("bar>textarea::placeholder"));
  for (const host of ["pocket", "bard"]) { const r = kit({ screens: { input: { fill: "#ffe3a6" } } }); assert.ok(kitSkin(r.kit, { host }).css.includes("#ffe3a6"), host); }
  assert.ok(kit({ screens: { side: { point: "red" } } }).errors.length);
});
test("본가의 스티커 버튼은 보내기 자리를 옮겨도 글과 겹치지 않게 따라간다", () => {
  const S = ".risu-chat-input-bar>div:first-child:not(.risu-chat-menu){left:";
  for (const place of ["right", "swap", "outside", "stack", "wide"]) assert.ok(css({ screens: { input: { place } } }).includes(S), place);
  assert.ok(!css({ screens: { input: { place: "inside" } } }).includes(S)); assert.ok(!kitSkin(kit({ screens: { input: { place: "right" } } }).kit, { host: "bard" }).css.includes(S));
});
test("떠 있는 플러그인 버튼이 있으면 옆 판 버튼과 윗줄의 시계가 비켜선다", () => {
  const part = (where) => ({ id: where, where, title: "판", items: [{ t: "text", text: "가" }] }), c = css({}, { parts: [part("right"), part("top")] });
  assert.match(c, /:has\(>div>\.fixed\.top-4\.right-4\.z-50>button,>button\.fixed\.z-50\.cursor-move\)\{--dk-fab:-76px\}/); assert.match(c, /\.x-risu-dk-tab\{transform:translateX\(var\(--dk-fab,0px\)\)\}/); assert.match(c, /--dk-pf:140px/);
  assert.ok(!css({}, { parts: [part("home")] }).includes("cursor-move"));
});
test("설정 메뉴: 정해진 모양은 없고, 직접 그린 그림이 차례로 메뉴가 된다", () => {
  const old = kit({ screens: { settings: { menu: "shelf" } } }); assert.deepEqual(old.errors, []); assert.match(old.warns.join(), /정해진 메뉴 모양은 없어요/); assert.equal(old.kit.look.screens.settings.menu, undefined); assert.ok(!SCREENS.settings.menu);
  assert.ok(!/`(?:shelf|drawers|folders|timeline|honeycomb)`/.test(SKILL), "완성된 모양을 적어 두면 물건에 안 맞아도 골라 쓴다");
  const s = { flow: "row", item: ["m", "image:n"], on: "image:n", ink: "#111111", tall: 160, text: "down" }, r = kit({ screens: { settings: s } }, IMG), c = kitSkin(r.kit).css; assert.deepEqual(r.errors, []); assert.deepEqual(r.kit.look.screens.settings.item, ["image:m", "image:n"]);
  assert.match(c, /button\.flex::before\{[^}]*--dk-img-m/); assert.match(c, /button\.flex:nth-of-type\(2n\+2\)::before\{[^}]*--dk-img-n/); assert.match(c, /text-textcolor:nth-of-type\(n\)::before\{[^}]*--dk-img-n/); assert.ok(!c.replace(/"(?:\\.|[^"\\])*"/g, "").includes("${"), "계산되지 않은 값이 그대로 나갔다");
  const seen = new Set(SCREENS.settings.flow.flatMap((flow) => ["center", "bottom", "below", "down"].flatMap((text) => ["fill", "edge"].map((draw) => css({ screens: { settings: { flow, text, draw, item: "image:m", ink: "#111111" } } }, IMG))))); assert.equal(seen.size, 24);
});
test("설정 메뉴: 크기는 누를 수 있는 만큼만 받고, 그림과 글자색이 빠지면 알려 준다", () => {
  const r = kit({ screens: { settings: { tall: 10, wide: 9999, item: "image:m", pad: [1, 2, 3, 400] } } }, IMG), s = r.kit.look.screens.settings; assert.deepEqual([s.tall, s.wide, s.pad], [44, 300, [1, 2, 3, 80]]); assert.match(r.warns.join(), /ink/);
  assert.equal(kit({ screens: { settings: { item: ["m", "없는그림"] } } }, IMG).errors.length, 1); assert.equal(kit({ screens: { settings: { pad: 3 } } }).errors.length, 1); assert.equal(kit({ screens: { settings: { cols: "둘" } } }).errors.length, 1);
});
test("버튼 자리: 고른 값마다 CSS가 다르고, 리스 버튼을 숨기지 않는다. 설명서에 모두 적혀 있다", () => {
  const base = css({ screens: { chat: {} } }) , seen = new Set();
  for (const [k, o] of Object.entries(PLACE)) for (const [n, v] of Object.entries(o)) if (Array.isArray(v)) for (const x of v) { const c = css({ screens: { [k]: { [n]: x === "image:" ? "image:m" : x } }, mark: "m" }, { images: { m: "<svg viewBox='0 0 24 24'><path d='M2 2h20v20H2z'/></svg>" } }); if (x === v[0]) continue; assert.ok(!seen.has(c), `${k}.${n}=${x}`); seen.add(c); const own = c.slice(c.indexOf("#app#app")); assert.ok(!/(?:button|dn-t|risu-btn|risu-chat-row)[^{}]*\{[^{}]*(?:display:none|visibility:hidden|pointer-events:none)/.test(own.replace(/[^{}]*::(?:before|after)[^{}]*\{[^{}]*\}/g, "")), `${k}.${n}=${x}`); }
  assert.ok(base.length); for (const n of Object.keys(ICON_KEYS)) assert.ok(new RegExp(`\\b${n}\\b`).test(SKILL), n);
});
test("직접 그린 버튼 그림: 없는 버튼은 알려 주고, 없는 그림은 막는다", () => {
  const im = { images: { m: "<svg viewBox='0 0 24 24'><path d='M2 2h20v20H2z'/></svg>" } }, r = kit({ screens: { control: { icons: { edit: "m", send: "image:m", 없는것: "m" } } } }, im);
  assert.deepEqual(r.errors, []); assert.deepEqual({ ...r.kit.look.screens.control.icons }, { edit: "m", send: "m" }); assert.match(r.warns.join(), /없는것/); assert.match(kitSkin(r.kit).css, /svg\.lucide-pencil\{[^}]*--dk-img-m/);
  assert.equal(kit({ screens: { control: { icons: { edit: "없음" } } } }, im).errors.length, 1);
});
test("일곱 화면을 다 적어도 버튼이 늘 있던 자리면 알려 주고, 설정 메뉴를 안 그린 것도 알려 준다", () => {
  const all = { settings: { flow: "grid" }, chat: { char: "none" }, input: { frame: "box" }, side: { row: "card" }, home: { card: "line" }, window: { frame: "line" }, control: { button: "raised" } }, w = kit({ screens: all }).warns.join("\n");
  assert.match(w, /자리가 거의 기본/); assert.match(w, /작은 버튼/); assert.match(w, /item에 넣어/);
  const good = kit({ screens: { ...all, settings: { item: "image:m", ink: "#111111" }, chat: { tools: "plate", head: "center" }, input: { place: "stack" }, side: { rail: "bottom" }, control: { button: "leaf", tool: "ring" } } }, IMG).warns.join("\n"); assert.equal(good, "");
});
test("사람이 옮긴 버튼만 움직이고 나머지는 꾸미기의 배치를 지킨다. 처음 자리 그대로면 한 글자도 안 바뀐다", () => {
  const at = { ax: "r", ay: "b", x: 40, y: 200 };
  for (const place of ["right", "swap", "outside", "stack", "crown", "wide"]) for (const host of ["risu", "pocket", "bard"]) {
    const k = kit({ screens: { input: { place } } }).kit, base = kitLayout(k); assert.equal(kitSkin(k, { host, pos: base }).css, kitSkin(k, { host }).css, `${place} ${host}`);
    const pos = structuredClone(base); pos.s.send = pos.l.send = at; const mine = kitSkin(k, { host, pos }).css; assert.match(mine, /position:fixed!important;right:calc\(40px\)!important/); assert.notEqual(mine, kitSkin(k, { host }).css);
  }
  const k = kit({ screens: { input: { place: "outside" } } }).kit, plain = kitSkin(k).css, pos = kitLayout(k); pos.l.menu = at; const css = kitSkin(k, { pos }).css, n = (t) => t.split("right:24px;left:auto;bottom:calc(16px").length; assert.equal(n(css), n(plain));   // 보내기는 넓은 화면에서 제자리
  const flip = kitLayout(k); flip.l.send = "L"; assert.ok(!kitSkin(k, { pos: flip }).css.includes("margin-top:28px"));
});
test("렉: 답이 늘거나 글을 쓸 때 채팅 전체를 다시 살피게 하는 찾기가 없다", () => {
  for (const host of ["risu", "pocket", "bard"]) { const r = kit({ screens: { input: { dock: true, tone: "#111111", place: "outside" }, side: { rail: "left" } } }), css = kitSkin({ ...r.kit, parts: [] }, { host }).css, has = [...css.matchAll(/:has\(/g)].map((m) => { let d = 1, j = m.index + 5; while (d) { if (css[j] === "(") d++; if (css[j] === ")") d--; j++; } return css.slice(m.index + 5, j - 1); });
    assert.ok(has.length > 5); assert.ok(!css.includes(":first-of-type .dn") && !css.includes("container:first-of-type"), host); for (const a of has) { assert.ok(!a.includes("[style"), `${host}: ${a}`); assert.ok(a !== "*" && !/^\s*\.default-chat-screen/.test(a), `${host}: ${a}`); }
    // 채팅을 감싸는 칸의 :has는 그 칸 자신만 바꾼다(아래를 바꾸면 답이 늘 때마다 화면 전체를 다시 계산한다)
    const full = kitSkin(kit({ screens: { input: { dock: true, tone: "#111111" } } }, { parts: ["left", "right", "top"].map((where) => ({ id: where, where, title: "판", items: [{ t: "text", text: "가" }] })) }).kit, { host }).css;
    assert.ok(!/(?:risu-main-stage|isolate\.grow\):not\(\._\)|relative\.z-0\):not\(\._\))(?::not\()?:has\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\)?[ >+~]/.test(full), host); }
});
test("판에 색을 따로 준 꾸미기: 그 안에서 열리는 메뉴는 창의 글자색을 쓴다", () => {
  const css = kitSkin(kit({ screens: { input: { dock: true, tone: "#101010" }, side: { tone: "#101010" } } }).kit).css, i = css.lastIndexOf(":is(.risu-chat-menu,.risu-sidebar-popout"); assert.ok(i > 0); assert.ok(css.includes("--risu-theme-textcolor"));
});
test("고른 채팅 줄의 작은 버튼: 바탕을 깐 모양이면 그림이 바탕에 묻히지 않는 색이 된다", () => {
  const at = (tool) => /risu-chat-row\.bg-selected>div\.grow svg\{color:var\(--risu-theme-textcolor\)/.test(css({ screens: { side: { chosen: "ribbon" }, control: { tool } } }, IMG)); assert.ok(at("image:m")); assert.ok(at("square")); assert.ok(!at("ring"));
});

const sides = (side, host = "risu", images = IMG.images) => { const r = kit({ screens: { side } }, { images }); return { ...r, css: kitSkin(r.kit, { host }).css }; };
test("옆 목록의 모양: 판·옆선·위아래 그림·얼굴 줄이 세 리스에서 모두 달라지고, 버튼을 숨기지 않는다", () => {
  for (const host of ["risu", "pocket", "bard"]) {
    const plain = sides({ row: "plain" }, host).css, seen = new Set([plain]);
    for (const side of [...SCREENS.side.frame.filter((x) => !["none", "image:"].includes(x)).map((frame) => ({ frame })), ...SCREENS.side.edge.slice(1).map((edge) => ({ edge })), ...SCREENS.side.strip.slice(1, 4).map((strip) => ({ strip })), { frame: "image:m" }, { strip: "image:m" }, { head: "image:m" }, { tail: "image:m" }, { gap: 12 }, { row: "image:m", ink: "#ffffff" }, { chosen: "image:n", inkOn: "#ffffff" }, { heading: "지나온 길" }, { stripTone: "#7a2f24", strip: "card" }, { open: "drop" }]) {
      const css = sides(side, host).css; assert.ok(!seen.has(css), `${host} ${JSON.stringify(side)}`); seen.add(css); assert.ok((css.match(/display:none/g) ?? []).length <= (plain.match(/display:none/g) ?? []).length, JSON.stringify(side));
    }
  }
});
test("옆 목록의 위아래 그림은 목록을 내려도 제자리에 있다(투명한 테두리 자리의 바탕)", () => { const { css } = sides({ head: "image:m", headTall: 72, tail: "image:n" }); assert.match(css, /border-top:72px solid transparent!important/); assert.match(css, /background-origin:border-box,border-box,padding-box/); assert.match(css, /border-top:60px solid transparent!important/); });
test("옆 목록: 서로 안 맞는 재료는 알려 주고, 판 안에서 뜨는 메뉴는 잘리지 않는다", () => {
  const w = (s) => sides(s).warns.join("\n"); assert.match(w({ frame: "image:m", head: "image:n" }), /side\.head/); assert.match(w({ frame: "torn", edge: "wave" }), /side\.edge/); assert.match(w({ frame: "stack", edge: "wave" }), /그림자/); assert.match(w({ row: "image:m" }), /side\.ink/);
  for (const s of [{ edge: "wave" }, { frame: "cut" }, { frame: "torn" }]) assert.match(sides(s).css, /\.setting-area:has\(\.fixed\)\{-webkit-mask:none!important;mask:none!important;clip-path:none/);
  assert.ok(!/setting-area:has\(\.fixed\)|dkm-turn \.46s/.test(sides({ face: "round" }).css), "모양을 안 적으면 예전 그대로다");
});
test("왼쪽 위 메뉴의 플러그인 항목: 이름을 알면 그 이름, 모르면 ‘플러그인’", () => { for (const host of ["risu", "pocket", "bard"]) { const { css } = sides({}, host); assert.match(css, /\.ico(?::not\(\[x-dk-name\]\))?:has\(>div\)::after\{content:"플러그인"/); assert.match(css, /\.ico\[x-dk-name\]::after\{content:attr\(x-dk-name\)/); } });

test("내 말의 글자색: 바탕이 깔리면 그 위의 색, 안 깔리면 화면의 색", () => {
  const css = (talk, chat) => kitSkin(parseKit(JSON.stringify({ risukit: 1, name: "x", look: { talk, colors: { bg: "#ffffff", text: "#111111", accent: "#c03020", me: "#101820", meText: "#ffffff", act: "#556066" }, screens: { chat } } })).kit).css, em = (s) => [...s.matchAll(/\.dn-user \.chattext em\{color:([^!]+)!/g)].at(-1)[1];
  assert.equal(em(css("novel", {})), "#556066"); assert.equal(em(css("bubble", { me: "none" })), "#556066"); assert.notEqual(em(css("bubble", {})), "#556066"); assert.notEqual(em(css("novel", { me: "line" })), "#556066");
  assert.match(css("novel", { me: "line" }), /\.dn-user :is\(\.chattext,\.chattext p,\.chattext strong\)\{color:#ffffff!important\}/);
});
