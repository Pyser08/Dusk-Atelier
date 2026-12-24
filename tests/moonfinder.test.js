// '달' 찾기: 찾을 수 있는 기능은 모두 비슷한 말로도 나와야 한다(12-24 요청)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ADDW, PLACES, SAME, SETW, flat, pick, rank, wordsOf } from "../src/ui/moonui/finder.js";
import { DEFS } from "../src/ui2/settings/defs.js";

const PARTS = new URL("../src/ui/moonui/parts/", import.meta.url), read = (f) => readFileSync(new URL(f, PARTS), "utf8");
const CTX = readFileSync(new URL("../src/ui2/settings/ctxdefs.js", import.meta.url), "utf8");
const place = ([n, w]) => ({ n, w }), names = (q) => pick(q, PLACES, place).map((x) => x[1][0]);

test("설정 줄마다 그 설정만의 다른 말이 있다", () => {
  const ids = [...DEFS.filter((d) => d.type !== "note").map((d) => d.id), ...[...CTX.matchAll(/id: "([a-z]+\.[\w.]+)"/g)].map((m) => m[1])];
  assert.ok(ids.length > 110);
  assert.deepEqual(ids.filter((id) => wordsOf(id).split(" ").length < 2), []);
});

test("갈 수 있는 곳마다 이름·다른 말·아이콘·갈 자리가 있고 이름이 겹치지 않는다", () => {
  for (const [n, w, i, a] of PLACES) { assert.ok(n && i, n); assert.ok(w.split(" ").length >= 3, `${n}: 다른 말이 모자라요`); assert.match(a, /^data-(go|fx|sp)="/, n); }
  assert.equal(new Set(PLACES.map((x) => x[0])).size, PLACES.length);
});

test("왼쪽 메뉴에 있는 화면은 모두 찾기에 있다", () => {
  const src = read("src.js"), k = /const KIDS = (\{.*?\]) \};/s.exec(src)[1], all = PLACES.map((x) => x[3]).join(" ");
  const ids = [...k.matchAll(/\["(\w+)", "[^"]+"/g)].map((m) => m[1]);
  assert.ok(ids.length > 15);
  assert.deepEqual([...new Set(ids)].filter((t) => t !== "memory" && !new RegExp(`(data-go="|spt:)${t}\\b`).test(all)), []);
});

test("찾기가 여는 동작과 탭이 화면 코드에 있다", () => {
  const code = readdirSync(PARTS).filter((f) => f.endsWith(".js")).map(read).join("\n");
  for (const [n, , , a] of PLACES) {
    const fx = /data-fx="([^"]+)"/.exec(a)?.[1]; if (!fx) continue;
    if (!fx.startsWith("spt:")) { assert.ok(code.includes(`FX.${fx} =`), `${n}: FX.${fx}`); continue; }
    const [s, t, k] = fx.slice(4).split("|");
    if (t) assert.ok(new RegExp(`scrn\\("${s}"[\\s\\S]{0,400}\\["${t}", "`).test(code) || code.includes(`["${t}", "기억할 것"]`), `${n}: ${s} 화면의 ${t} 탭`);
    if (k) assert.ok(code.includes(`data-fx="${k}`) || code.includes(`FX.${k.split(":")[0]} =`), `${n}: ${k} 버튼`);
  }
});

test("애드온도 다른 말이 있다", () => { const an = /const AN = \{(.*?)\};/s.exec(read("set.js"))[1]; for (const m of an.matchAll(/(\w+): \["/g)) assert.ok(ADDW[m[1]], m[1]); });

test("비슷한 말로 찾는다", () => {
  for (const [q, want] of [["구름바다", "디자인 바꾸기"], ["달밤", "디자인 바꾸기"], ["스킨", "디자인 바꾸기"], ["배경화면", "디자인 바꾸기"], ["다크모드", "색 바꾸기"], ["글씨체", "글자 크기와 글꼴"], ["서체", "글자 크기와 글꼴"], ["폰트 바꾸는 법", "글자 크기와 글꼴"],
    ["세이브", "백업하기"], ["복구", "백업하기"], ["렉", "용량 보기"], ["떡밥", "안 풀린 이야기"], ["캘린더", "이야기 달력"], ["아이템", "물건 보기"], ["페르소나", "내 캐릭터 만들기"], ["사진 안 나와요", "안 나오는 그림 고치기"], ["튜토리얼", "처음 둘러보기"],
    ["에러", "문제 알려 주기"], ["브랜치", "나뉜 채팅"], ["하이파", "HypaPlus·리수폿에서 가져오기"], ["적중률", "턴마다 보기"], ["몰래", "다른 앱처럼 위장하기"], ["중복 인물", "같은 인물 합치기"], ["옛날 화면", "화면 고르기"], ["벡터", "뜻으로 찾기와 임베딩"], ["백필", "빈칸 채우기"], ["돈 너무 많이 나와요", "캐시·비용"]])
    assert.ok(names(q).slice(0, 4).includes(want), `${q} → ${names(q).slice(0, 5).join(", ") || "없음"}`);
});

test("뜻이 같은 말의 어느 쪽으로 적어도 같은 기능이 나온다", () => {
  assert.ok(rank("컬러", { n: "색 바꾸기" }) < 3); assert.ok(rank("서체", { n: "글자 크기" }) < 3); assert.ok(rank("삭제", { n: "기억 지우기" }) < 3); assert.ok(rank("글꼴을", { n: "폰트" }) < 3);
  for (const G of SAME) for (const g of G) assert.equal(flat(g), g, `${g}: 소문자로, 띄어쓰기 없이`);
});

test("엉뚱한 것은 나오지 않는다", () => {
  assert.equal(rank("지도", { n: "유지 도움" }), 9); assert.equal(rank("색", { n: "검색" }), 9); assert.equal(rank("월경", { n: "백업하기", w: "저장 복구" }), 9);
  assert.equal(rank("폰트", { n: "옛 대화 자르기", w: "최대 컨텍스트" }), 9); assert.deepEqual(names("ㅁㄴㅇㄻㄴㅇㄹ"), []); assert.ok(rank("거짓말 추적", { n: "변경 추적" }) === 9);
});

test("초성과 틀린 철자는 마지막에 찾는다", () => {
  assert.ok(names("ㅂㅇㅎㄱ").includes("백업하기")); assert.ok(names("케싱").length > 0); assert.ok(names("구름바타").includes("디자인 바꾸기"));
  assert.ok(pick("케싱", Object.entries(SETW), ([, w]) => ({ n: w })).some(([, [id]]) => id === "cache.all"));
});

test("구름바다에서는 큰 제목 아래 글의 줄바꿈이 사라지므로 <br> 뒤에 띄어쓰기가 있다(‘여기에그 채팅이’)", () => {
  const bad = readdirSync(PARTS).filter((f) => f.endsWith(".js")).flatMap((f) => read(f).split("\n").flatMap((l, i) => (l.includes("hero") ? [...l.matchAll(/[가-힣]<br>[가-힣]/g)].map((m) => `${f}:${i + 1} ${m[0]}`) : [])));
  assert.deepEqual(bad, []); assert.ok(read("man2.js").includes("여기에<br> 그 채팅이"));
});
