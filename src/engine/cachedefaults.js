// 12-15 사용자 결정: 자동 맞춤은 기본 켬. 토글 연동(자동 맞춤 ↔ 캐시 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로)과 같은 기준으로
// 설정 화면(ui guidesui)과 실제 동작(data memoryinject)이 같은 값을 보게 한 곳에 둔다
export const autoFitDefault = (inj) => (inj?.autoFit === true ? true : inj?.autoFit === false ? false : inj?.appendCache !== false && inj?.fixedFront !== false);
export const liftPostDefault = (inj) => (inj?.liftPost === true ? true : inj?.liftPost === false ? false : autoFitDefault(inj));
