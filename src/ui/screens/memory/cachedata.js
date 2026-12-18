// 12-18 홈 3차: '캐시·PDF' 상자를 데이터로(새 홈이 직접 그림). 옛 상자(cacherows.js·guidesui.js)와 같은 저장값·같은 연동 규칙.
//   - 캐싱 켜기: 맞춤 계열 넷 + 캐시 맞춤을 한 번에, 켤 때 옛 대화 자르기도 켬(끌 땐 그대로)
//   - 자동 맞춤 켜면 필요한 것(캐시 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로)도 켬, 그중 하나 끄면 자동 맞춤도 끔
// 애드온 안에 둔다(코어는 ext "data"/"home.cache"로만 받는다).
import { autoFitDefault, liftPostDefault } from "../../../engine/cachedefaults.js";
import { setRisuSubPdf } from "../../../data/wikipdf.js";
import { cacheAllOn } from "./guidesui.js";

export const CACHE_TEXT = {
  warn: "캐시 맞춤이 꺼져 있어요. 매 턴 바뀌는 Dusk 글(기억·위키)이 통째로 맨 뒤에 붙어 캐시가 덜 걸려요. 시험 중이 아니면 켜 두세요.",
  all: ["캐싱 켜기", "켜면 캐시가 가장 잘 이어지는 설정을 한 번에 모두 켜요: 캐시 맞춤·자동 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로·옛 대화 자르기. 모델이 예전 글과 새 글을 함께 보게 되어 응답이 조금 달라질 수 있어요. 끄면 글 자리를 바꾸지 않고 재기만 해요."],
  fit: ["Gemini 캐시 맞춤", "켜면 어떤 모델이든 매 턴 바뀌는 Dusk 글(기억·위키 등)을 캐시가 이어지는 자리로 옮겨요(모델을 따로 확인하지 않아요). 끄면 글 자리를 전혀 바꾸지 않고 재기만 하고, 이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로도 같이 쉬어요(다음 요청부터). Gemini가 아닌 모델에서 응답이 이상하면 꺼 보세요."],
  autoFit: ["자동 맞춤", "프리셋·모듈·로어북 글이 바뀌어도 앞부분은 지난번 그대로 두고, 바뀐 글만 내 말 바로 앞에 모아 보내요(‘앞의 것을 대신함’·‘이제 적용 안 됨’ 표시). 다른 캐시 맞춤이 못 잡는 깨짐까지 줄여요. 모델은 예전 글과 새 글을 함께 보게 돼요. 바뀐 글이 많이 쌓이거나, 지난 대화를 고치거나, 캐시가 식으면 한 번 새로 시작해요. 외부 모델은 쓰지 않아요."],
  append: ["Gemini 4 캐시 이어붙이기", "Gemini 4는 지난 요청 전체가 이어질 때만 캐시돼요. 켜면 기억·위키 같은 Dusk 글을 그 턴 자리에 남겨 다음 요청이 앞 요청에 덧붙기만 하게 해요. Dusk 글은 새로 생기거나 바뀐 줄만 더하지만, 매 턴 바뀌는 프리셋·로어북 글은 통째로 남아 요청이 빨리 커질 수 있어요. 매 턴 똑같은 큰 프리셋 지침은 대화 앞으로 한 번만 옮겨요. 프롬프트 정규식이 지난 내 말이나 AI 응답을 매 턴 빼거나 바꾸면 캐시가 이어지게 전에 보낸 글을 쓰다가 20개가 모이면 한꺼번에 적용하고 ⚡ 상자에 알려요(채팅 원본은 그대로). 켜 두면 모델 이름과 관계없이 적용돼요(Gemini 3 PDF가 붙는 요청만 빼요). 프롬프트 순서가 바뀌어 답이 조금 달라질 수 있어요."],
  fixedFront: ["학습식 유동 지침", "매 턴 똑같은 큰 시스템 지침을 배워서 대화 앞으로 옮겨 Gemini 4 캐시를 이어요. 봇마다 기억해 새 채팅에도 바로 써요. 이어붙이기가 켜져 있을 때만 쓰이고, 답이 조금 달라질 수 있어요."],
  liftPost: ["Gemini 4: 내 말 뒤 바뀌는 글 앞으로", "대화를 태그로 감싸는 프리셋에서 내 말 뒤에 매 턴 바뀌는 큰 글(상태 로어북 등)이 있으면 Gemini 4 캐시가 매 턴 걸리지 않아요. 켜면 그 글을 내 말 바로 앞으로 옮겨 캐시가 이어지게 해요. 프리셋이 내 말 뒤에 둔 지시가 앞으로 가서 응답 형식이 흐트러질 수 있어요. 이 경우가 생기면 ⚡ 캐시 상자에 알려 드려요."],
  box: ["응답 아래 ⚡ 캐시·비용 상자", "응답마다 아래에 캐시 비율·비용 상자를 붙여요. 끄면 상자와 ‘캐시가 이어지지 않았어요’ 알림이 안 떠요. 캐시 맞춤과 기록은 그대로라 장기 기억 → 전체 기록에서 볼 수 있어요. 이미 그려진 응답은 다시 그릴 때 사라져요."],
  fx: ["캐시 적중 이펙트", "캐시가 이어진 턴마다 적중률만큼 리스 화면 위로 불꽃이 터져요. 60% 미만은 안 터지고, 60~69% 반짝 · 70~80% 폭죽 · 81~90% 금화 비 · 91~99% LEGENDARY · 100% PERFECT로 커져요. 연달아 맞히면 콤보가 쌓이고, 캐시가 깨지면 COMBO BREAKER가 떠요. 보이기만 하고 캐시에는 영향이 없어요."],
  geminiPdf: ["Gemini 3 PDF 모드", "프롬프트·로어북·지난 대화를 통째로 PDF 한 장으로 보내 입력 비용을 크게 줄여요(PDF 글자는 청구되지 않고 쪽 값만). Gemini 3만, 지시를 조금 덜 따를 수 있어요."],
  wikiPdf: ["장기기억 PDF (보조 모델)", "위키 기록·인물 고르기·연출 요청을 통째로(지침 포함) PDF로 보내 보조 모델 입력 비용을 줄여요. 리스 보조 모델이 Gemini 3일 때만 켜 주세요(다른 모델은 기록이 실패할 수 있어요)."],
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
      box: v?.boxOn?.() !== false, fx: v?.fxOn?.() === true, geminiPdf: inj.geminiPdf === true, wikiPdf: inj.wikiPdf === true,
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
    else if (key === "fx") { await V()?.setFx?.(v); msg.push(v ? "캐시가 터지면 화면도 터져요" : "캐시 이펙트를 껐어요"); if (v) V()?.fxTest?.(97); }
    else if (key === "geminiPdf") { await save((inj) => { inj.geminiPdf = v; }); msg.push(v ? "Gemini 3 PDF 모드를 켰어요. 다음 요청부터 PDF로 보내요." : "Gemini 3 PDF 모드를 껐어요. 다음 요청부터 글로 보내요."); }
    else if (key === "wikiPdf") { await save((inj) => { inj.wikiPdf = v; }); setRisuSubPdf(v); msg.push(v ? "장기기억 PDF를 켰어요. 다음 위키 기록부터 PDF로 보내요. 보조 모델이 Gemini 3인지 확인해 주세요." : "장기기억 PDF를 껐어요."); }
    return msg;
  };
  return { text: CACHE_TEXT, read, set, fxTest: () => V()?.fxTest?.(97) };
}
