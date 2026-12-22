// 12-14 본체 기능(이야기 시간·공정 판정·답변 길이·페르소나·이미지 태그·로어북 기록·턴 정보)도 모듈이 메인 모델을 따로 부른 요청에는 손대지 않게 한다.
// 판정은 engine/maincall.js. 훅마다 하나씩 만든다(앞 훅이 글을 더해 머리가 달라지므로 서로 나눠 쓰지 않는다). 못 읽으면 예전처럼 본 대화로 본다
import { createMainGate, hasMemo } from "../engine/maincall.js";
const reads = new WeakMap();   // 같은 요청을 훅 여러 개가 잇달아 볼 때 채팅을 한 번만 읽는다
function chatNow(api, ci, ti) {
  const r = reads.get(api); if (r && r.ci === ci && r.ti === ti && Date.now() - r.at < 300) return r.p;
  const p = Promise.resolve(api.getChatFromIndex(ci, ti)); reads.set(api, { ci, ti, at: Date.now(), p }); return p;
}
export function createSideCheck(api) {
  const gate = createMainGate();
  return async (messages, type) => {
    if ((type && type !== "model") || !Array.isArray(messages)) return false;
    try {
      const [ci, ti] = await Promise.all([Promise.resolve().then(() => api.getCurrentCharacterIndex()), Promise.resolve().then(() => api.getCurrentChatIndex())]); if (!(ci >= 0) || !(ti >= 0)) return false;   // 12-21 같이 물음
      return gate(messages, hasMemo(messages) ? null : await chatNow(api, ci, ti), `${ci}|${ti}`) === "side";
    } catch { return false; }
  };
}
