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
test("12-10: 남긴 첫 대화의 앞부분이 요청에서 바뀌어도(상태창 제거) 그 칸 앞을 찾는다", () => {
  const body = "그녀는 창밖을 바라보며 천천히 숨을 내쉬었다. ".repeat(6);
  const chat = [{ role: "user", data: "옛 말" }, { role: "char", data: `<status>HP 3 장소 학교 시간 아침 기분 좋음</status>\n${body}` }, { role: "user", data: "지금 말이에요" }];
  const send = [{ role: "system", content: "S" }, { role: "assistant", content: body }, { role: "user", content: "지금 말이에요" }];
  assert.equal(storyIndex(send, chat, 0), 1);
});
import { placeholderBeforeChat } from "../src/data/memoryinject.js";
test("12-10: [Dusk.memory]가 대화보다 앞인지", () => {
  assert.equal(placeholderBeforeChat([{ role: "system", content: "규칙\n[Dusk.memory]" }, { role: "user", content: "안녕" }, { role: "assistant", content: "응" }]), true);
  assert.equal(placeholderBeforeChat([{ role: "system", content: "규칙" }, { role: "user", content: "안녕" }, { role: "system", content: "[Dusk.memory]" }]), false);
  assert.equal(placeholderBeforeChat([{ role: "system", content: "규칙" }, { role: "user", content: "안녕" }]), false);
});
