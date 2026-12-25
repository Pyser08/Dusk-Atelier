import test from "node:test"; import assert from "node:assert/strict";
import { entries, nameThem, buttonsOf, createNamer, NAME_ATTR } from "../src/data/kitnames.js";
import { iconMarkup } from "../src/ui/icons.js";
const lu = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"></path></svg>`, btn = (x) => `<button class="ico svelte-1">${x}</button>`, plug = (x) => btn(`<div class="w-5 h-5">${x}<!----></div>`), nat = btn('<svg class="lucide-icon lucide"></svg>');
const P = [
  { name: "a", displayName: "레이어 관리", script: `const I='${lu("M1 2 L30 40")}';risuai.registerButton({name:"레이어",icon:I,iconType:"html",location:"hamburger"},()=>{})` },
  { name: "b", displayName: "방패", script: `await R.registerButton({ iconType: "html", icon: \`${lu("M7 7h9v9")}\`, location: 'hamburger', name: "방패 (켜짐)" }, f)` },
  { name: "eye", script: `const E={on:"${lu("M2 12s3 7").replace(/"/g, '\\"')}"};x.registerButton({name:pick(),icon:E.on,iconType:"html",location:"hamburger"},f)` },
  { name: "꺼짐", enabled: false, script: `x.registerButton({name:"꺼짐",icon:"${"⚙"}",location:"hamburger"},f)` },
  { name: "떠다니는 것", script: `x.registerButton({name:"FAB",icon:"⚙",location:"action"},f);"hamburger"` },
  { name: "톱니", script: `x.registerButton({name:"톱니 메뉴",icon:"⚙️",iconType:"html",location:"hamburger"},f)` },
  { name: "dusk", displayName: "Dusk Atelier", script: `var TITLE="Dusk Atelier";a.registerButton({name:TITLE,icon:ICON,iconType:"html",location:"hamburger"},f);/*M2 12s3 7 M1 2 L30 40 M7 7h9v9*/` }];
const own = [{ name: "Dusk Atelier", icon: iconMarkup("module", 20) }];
const MENU = nat + nat + nat + plug(lu("M1 2 L30 40")) + plug(lu("M7 7h9v9")) + plug(lu("M2 12s3 7")) + plug("⚙️") + plug(own[0].icon.replace(/\/>/g, "></path>")) + nat;

test("메뉴에서 플러그인이 넣은 항목만 골라낸다", () => { const e = entries(MENU); assert.equal(e.length, 9); assert.deepEqual(e.filter((x) => x.plug).map((x) => x.at), [4, 5, 6, 7, 8]); });
test("그림으로 주인을 찾아 등록한 이름을 붙인다", () => { assert.deepEqual(nameThem(entries(MENU).filter((x) => x.plug), P, own), ["레이어", "방패 (켜짐)", "eye", "톱니 메뉴", "Dusk Atelier"]); });
test("둘이 같은 그림을 쓰면 아무 이름이나 붙이지 않는다", () => { const same = [P[1], { ...P[1], name: "c", displayName: "다른 방패", script: P[1].script.replace("방패 (켜짐)", "딴것") }]; assert.deepEqual(nameThem(entries(plug(lu("M7 7h9v9")) + plug("x")).filter((x) => x.plug), same, []), ["", ""]); });
test("이름표로 적은 이름도 코드에서 찾는다. 값이 둘이면 모른다고 한다", () => { assert.equal(buttonsOf({ name: "p", script: `const N="내 메뉴";a.registerButton({name:N,icon:"",location:"hamburger"},f)` })[0].name, "내 메뉴"); assert.equal(buttonsOf({ name: "p", script: `let N="가";N="나";a.registerButton({name:N,icon:"",location:"hamburger"},f)` })[0].name, ""); });
test("메뉴가 열리면 이름을 적고, 같은 그림에는 플러그인 목록을 다시 읽지 않는다", async () => {
  let reads = 0, set = {}, open = true; const menu = { getInnerHTML: async () => MENU, querySelector: async (s) => ({ setAttribute: async (k, v) => { set[`${s}|${k}`] = v; } }) };
  const f = createNamer({ page: async () => ({ querySelector: async () => (open ? menu : null) }), plugins: async () => (reads++, P), own });
  assert.equal(await f(), 5); assert.equal(set[`.ico:nth-of-type(5)|${NAME_ATTR}`], "방패 (켜짐)"); set = {}; assert.equal(await f(), 5); assert.equal(reads, 1); open = false; assert.equal(await f(), 0);
});
