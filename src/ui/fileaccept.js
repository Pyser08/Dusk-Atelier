// 12-13 신고 #178: iOS 파일 창은 모르는 확장자(.charx·.risum 등)를 적어 두면 그 파일을 회색으로 막는다 → 그런 확장자가 있으면 제한을 푼다(리스도 iOS에선 제한 없이 연다).
// 파일이 맞는지는 고른 뒤 읽을 때 확인한다. 사진·.json처럼 iOS가 아는 것만이면 그대로
const IOS_KNOWN = /^(?:[a-z]+\/(?:\*|json|plain|png|jpeg|webp|gif|svg\+xml|zip|csv|javascript)|\.(?:json|png|jpe?g|webp|gif|txt|zip|csv|js))$/i;
export const isIOS = (nav = globalThis.navigator) => /iPad|iPhone|iPod/.test(nav?.userAgent ?? "") || (nav?.platform === "MacIntel" && nav?.maxTouchPoints > 1);
export const fileAccept = (accept, nav) => (accept && isIOS(nav) && !accept.split(",").every((x) => IOS_KNOWN.test(x.trim())) ? "" : accept);
// dom.js에서 내보내지 않는다: 내보내는 이름이 늘면 이를 공유하는 애드온이 옛 본체에서 안 켜진다
