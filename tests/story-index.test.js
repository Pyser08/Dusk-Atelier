import test from "node:test";
import assert from "node:assert/strict";
import { storyIndex } from "../src/engine/historytrim.js";

test("신고 #95: 줄거리는 지침(user 칸) 뒤, 남긴 첫 대화 바로 앞", () => {
  const chat = [{ role: "user", data: "아주 오래된 첫 대화입니다 이건 빠졌어요" }, { role: "char", data: "남긴 첫 대화: 봇치가 기타를 들고 들어왔다." }, { role: "user", data: "안녕 반가워 오늘은 뭐 해" }];
  const send = [{ role: "system", content: "시스템" }, { role: "user", content: "# Basic Guideline 아주 긴 지침" }, { role: "user", content: "# Additional Guidelines" }, { role: "assistant", content: "남긴 첫 대화: 봇치가 기타를 들고 들어왔다." }, { role: "user", content: "안녕 반가워 오늘은 뭐 해" }];
  assert.equal(storyIndex(send, chat, 0), 3);
  // 못 찾으면 마지막 user 칸 앞
  assert.equal(storyIndex(send, [{ role: "user", data: "x" }, { role: "char", data: "요청에 없는 글이에요 정말로요" }], 0), 4);
});
