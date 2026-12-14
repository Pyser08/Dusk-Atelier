// 기록 중요도 척도(한 곳에서만 고친다): 줄 형식 기록(memorylines)과 위키 등급 매기기(bardwikiadapt)가 같이 쓴다. 본체·애드온이 저마다 품는 파일(build-addons PRIVATE).
// 12-14 중요도 한 숫자(0~6) → 세 축. 예전 줄 형식은 0~3만 받아 '없음·D·C·A'로만 갔다(S·EX는 나올 길이 없고, B는 A가 넘쳐 내려올 때만). 이제 숫자 하나가 등급 하나다
export const IMPORTANCE_AXES = [[0, 0, 0], [1, 0, 1], [2, 1, 1], [2, 2, 2], [3, 2, 2], [3, 3, 2], [3, 3, 3]];
export const IMPORTANCE_SCALE = "0 nothing worth keeping. 1 small act, soon forgotten. 2 matters in this scene. 3 a later scene will need it (promise, plan, dated or personal fact). 4 clearly changes a relationship, condition or goal. 5 turning point (big secret out, love confessed and accepted, betrayal, grave loss). 6 once in a story (death, birth, marriage, the main conflict ends).";
export const IMPORTANCE_RULE = "Judge each on its own: most are 1-3, 5-6 are rare. Torn between two → the lower. Same number only if they truly matter equally.";
