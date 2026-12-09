// 12-08 신고 #130: 봇 배경 HTML(날짜·시간·장소 위젯)에 장면 상태창이 붙어 화면에 고정되던 문제
import test from "node:test";
import assert from "node:assert/strict";
import { textInMessages } from "../src/engine/scenepanel.js";
const msgs = ["{{char}}의 첫 인사", "양천우가 조심스럽게 양유진의 눈치를 살피며 보따리와 칠검을 챙겨 들었다. \"객점 주인 노인이 관아에 신고하네 마네 떠들고 있습니다.\"\n[Nu|1399년 1월 7일|아침|섬서성 종남산 기슭 객점]"];
test("응답 글(정규식으로 꾸민 표시 글)은 채팅 메시지로 본다", () => {
  const shown = `<p>양천우가 조심스럽게 <b>양유진</b>의 눈치를 살피며 보따리와 칠검을 챙겨 들었다.</p><p class="q">“객점 주인 노인이 관아에 신고하네 마네 떠들고 있습니다.”</p><div>1399년 1월 7일 · 아침 · 섬서성 종남산 기슭 객점</div>`;
  assert.equal(textInMessages(shown, msgs), true);
});
test("봇 배경 HTML(상태 위젯)은 채팅 메시지가 아니다", () => {
  const bg = `<div class="hud"><div>1399년 1월 6일 (일) · 밤</div><div class="t">20:30</div><div>섬서성 종남산 기슭 객점</div><div>강호록 건문 1년 · 은자 1냥 4전 · 무소속 낭인</div></div>`;
  assert.equal(textInMessages(bg, msgs), false);
});
test("너무 짧으면 판단하지 않는다(null)", () => { assert.equal(textInMessages("짧은 글", msgs), null); });
