// 12-18 홈 3차: '캐시·PDF' 상자를 데이터로(새 홈이 직접 그림). 옛 상자(cacherows.js·guidesui.js)와 같은 저장값·같은 연동 규칙.
//   - 캐싱 켜기: 맞춤 계열 넷 + 캐시 맞춤을 한 번에, 켤 때 옛 대화 자르기도 켬(끌 땐 그대로)
//   - 자동 맞춤 켜면 필요한 것(캐시 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로)도 켬, 그중 하나 끄면 자동 맞춤도 끔
// 애드온 안에 둔다(코어는 ext "data"/"home.cache"로만 받는다).
import { autoFitDefault, liftPostDefault } from "../../../engine/cachedefaults.js";
import { setRisuSubPdf } from "../../../data/wikipdf.js";
import { cacheAllOn } from "../../../engine/cachedefaults.js";

export const CACHE_TEXT = {
  warn: "캐시 맞춤이 꺼져 있어요. 매 턴 바뀌는 Dusk 글(기억·위키)이 통째로 맨 뒤에 붙어 캐시가 덜 걸려요. 시험 중이 아니면 켜 두세요.",
  all: ["캐싱 켜기", "캐시 효율을 높이는 관련 설정을 한 번에 모두 켜요. 프롬프트 구성이 바뀌어 응답이 조금 달라질 수 있어요."],
  fit: ["Gemini 캐시 맞춤", "매 턴 바뀌는 Dusk 기억 글을 캐시가 잘 이어지는 위치로 옮겨 보내요. 끄면 관련 캐시 기능도 함께 쉬며, Gemini 외 모델에서 응답이 이상하면 꺼 보세요."],
  autoFit: ["자동 맞춤", "프리셋·모듈·로어북이 바뀌어도 앞부분을 유지하고 바뀐 내용만 뒤에 모아 보내 캐시 깨짐을 줄여요."],
  append: ["Gemini 4 캐시 이어붙이기", "기억·위키 글을 각 턴 자리에 남겨 Gemini 4 캐시가 이어지게 해요. 프롬프트 순서가 바뀌어 응답이 조금 달라질 수 있어요."],
  fixedFront: ["학습식 유동 지침", "반복되는 큰 시스템 지침을 대화 앞으로 옮겨 Gemini 4 캐시를 이어 줘요. 이어붙이기가 켜져 있을 때만 동작해요."],
  liftPost: ["Gemini 4: 내 말 뒤 바뀌는 글 앞으로", "내 말 뒤에 매 턴 바뀌는 글을 앞으로 옮겨 Gemini 4 캐시가 깨지지 않게 해요. 일부 프리셋에서는 응답 형식이 흐트러질 수 있어요."],
  box: ["응답 아래 ⚡ 캐시·비용 상자", "응답 아래에 캐시 적중률과 비용 상자를 보여 줘요. 꺼도 캐시 맞춤은 그대로 작동해요."],
  ahead: ["캐시 새로 시작 예고", "다음 턴에 캐시가 새로 시작될 것 같으면 마지막 응답 아래에 미리 알려요. 토글이나 작가의 노트를 바꾸기 좋은 때예요."],
  fx: ["캐시 적중 이펙트", "캐시 적중률이 60% 이상일 때 화면에 불꽃 이펙트가 터지고, 연속으로 맞히면 콤보가 쌓여요."],
  geminiPdf: ["Gemini 3 PDF 모드", "프롬프트·로어북·지난 대화를 PDF 한 장으로 보내 입력 비용을 크게 줄여요. PDF를 읽는 모델(Gemini 3)에서만 켜 주세요."],
  wikiPdf: ["장기기억 PDF (보조 모델)", "위키 기록·인물 고르기·연출 요청을 PDF로 보내 보조 모델 입력 비용을 줄여요. 보조 모델이 Gemini 3일 때만 켜 주세요."],
};
const KEY = { append: "appendCache", fixedFront: "fixedFront", liftPost: "liftPost", autoFit: "autoFit" };
const NEEDS = ["fit", "append", "fixedFront", "liftPost"];

export function cacheData(ctx, memory) {
  if (!memory?.store?.getIndex) return null;
  const V = () => ctx?.memory?.cacheView ?? memory.cacheView;
  const save = (fn) => memory.store.updateIndex((i) => { i.settings.inject ??= {}; fn(i.settings.inject, i.settings); });
  const read = async () => {
    const inj = (await memory.store.getIndex())?.settings?.inject ?? {}, v = V();
    const fitOn = v?.fitOn?.();
    return {
      fitOff: fitOn === false, all: cacheAllOn(inj, fitOn),
      fit: fitOn !== false, autoFit: autoFitDefault(inj), append: inj.appendCache !== false, fixedFront: inj.fixedFront !== false, liftPost: liftPostDefault(inj),
      box: v?.boxOn?.() !== false, fx: v?.fxOn?.() === true, ahead: v?.aheadOn?.() === true, geminiPdf: inj.geminiPdf === true, wikiPdf: inj.wikiPdf === true,
      has: { fit: !!v?.setFit, box: !!v?.setBox, fx: !!v?.setFx },
    };
  };
  const turn = async (k, on) => { if (k === "fit") await V()?.setFit?.(on); else await save((inj) => { inj[KEY[k]] = on; }); };
  // 바꾸고 알림 글 목록을 돌려준다(화면은 read()로 다시 읽음)
  const set = async (key, v) => {
    const before = await read(), msg = [];
    if (key === "all") {
      await save((inj) => { for (const k of ["autoFit", "appendCache", "fixedFront", "liftPost"]) inj[k] = v; if (v) inj.trimOld = true; });
      await V()?.setFit?.(v);
      msg.push(v ? "캐싱을 모두 켰어요. 다음 요청부터 적용돼요." : "캐시 맞춤을 껐어요(옛 대화 자르기는 그대로예요).");
    } else if (key in KEY || key === "fit") {
      await turn(key, v);
      if (key === "fit") msg.push(v ? "다음 요청부터 캐시에 맞춰 보내요" : "다음 요청부터 글 자리를 바꾸지 않아요");
      else msg.push("저장했어요. 다음 요청부터 적용돼요.");
      if (key === "autoFit" && v) { for (const k of NEEDS) await turn(k, true); msg.push("자동 맞춤에 필요한 캐시 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로도 켰어요"); }
      if (NEEDS.includes(key) && !v) { await turn("autoFit", false); if (before.autoFit) msg.push("자동 맞춤은 이 설정이 있어야 해서 같이 껐어요"); }
    } else if (key === "box") { await V()?.setBox?.(v); msg.push(v ? "응답 아래에 캐시 상자를 보여요" : "캐시 상자를 숨겼어요"); }
    else if (key === "ahead") { await V()?.setAhead?.(v); msg.push(v ? "캐시가 새로 시작될 턴을 미리 알려요" : "예고를 껐어요"); }
    else if (key === "fx") { await V()?.setFx?.(v); msg.push(v ? "캐시가 터지면 화면도 터져요" : "캐시 이펙트를 껐어요"); if (v) V()?.fxTest?.(97); }
    else if (key === "geminiPdf") { await save((inj) => { inj.geminiPdf = v; }); msg.push(v ? "Gemini 3 PDF 모드를 켰어요. 다음 요청부터 PDF로 보내요." : "Gemini 3 PDF 모드를 껐어요. 다음 요청부터 글로 보내요."); }
    else if (key === "wikiPdf") { await save((inj) => { inj.wikiPdf = v; }); setRisuSubPdf(v); msg.push(v ? "장기기억 PDF를 켰어요. 다음 위키 기록부터 PDF로 보내요. 보조 모델이 Gemini 3인지 확인해 주세요." : "장기기억 PDF를 껐어요."); }
    return msg;
  };
  return { text: CACHE_TEXT, read, set, fxTest: () => V()?.fxTest?.(97) };
}
