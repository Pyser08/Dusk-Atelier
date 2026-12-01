// 기억 화면 맨 위 띠: 임베딩이 꺼져 있거나(키 없음·연결 실패 포함) 동작하지 않으면 켜 달라고 알린다. 정상이면 아무것도 그리지 않는다.
// 임베딩이 없으면 지난 대화 원문을 찾지 못해 기억의 정확도가 크게 떨어진다. 켤 때까지 계속 보인다(닫기 없음).
import { h } from "../../dom.js";
import { btn } from "../../kit.js";
import { icon } from "../../icons.js";
import { openEmbedModal } from "./embedmodal.js";

// 순수: 상태 → 띠에 쓸 글(정상이면 null). st = embedder.status()
export function embedBannerText(st) {
  if (!st || (st.ready && !st.lastError)) return null;
  if (!st.on) return { kind: "warn", title: "임베딩을 켜 주세요", text: "지금은 지난 대화의 원문을 찾지 못해 기억이 덜 정확해요. API 키를 한 번만 넣으면 돼요.", button: "임베딩 켜기" };
  if (!st.ready) return { kind: "warn", title: "임베딩 API 키가 없어요", text: "켜져 있지만 주소·모델·키 중 빠진 것이 있어 동작하지 않아요.", button: "키 넣기" };
  return { kind: "err", title: "임베딩에 연결하지 못했어요", text: `마지막 요청이 실패했어요(${String(st.lastError).slice(0, 80)}). 그동안은 원문을 찾지 못해요.`, button: "설정 확인" };
}
export async function embedBanner(ctx, redraw) {
  const E = ctx.memory?.embedder; if (!E) return null;
  try { await E.load(); } catch { return null; }
  const t = embedBannerText(E.status()); if (!t) return null;
  return h("div", { class: ["rb-note", t.kind], id: "rb-mem-embed-banner", role: "status", style: "align-items:center;flex-wrap:wrap" }, icon("alert", 18),
    h("span", { style: "flex:1 1 220px;min-width:0" }, h("b", null, t.title), h("br"), t.text),
    btn(t.button, { kind: "primary", size: "sm", onClick: async () => { try { await openEmbedModal(ctx); } finally { redraw(); } } }));
}
