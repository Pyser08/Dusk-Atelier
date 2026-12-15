// 채팅 메뉴 정리(순수 로직): 리스 채팅 입력창 ☰ 메뉴 항목의 순서·숨김을 계산한다. 화면·api 없음. (메뉴에 Dusk 토글을 다는 건 data/chatmenu.js)
// 항목은 보이는 글(언어별 문구)로 알아본다. 설정 { order: [글…], hidden: [글…] }.
export const keyOf = (text) => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
export const UNKNOWN_BASE = 1000;   // 설정에 없는 새 항목은 원래 순서대로 맨 뒤

export function normCfg(c) {
  const list = (a) => [...new Set((Array.isArray(a) ? a : []).map(keyOf).filter(Boolean))].slice(0, 100);
  return { order: list(c?.order), hidden: list(c?.hidden) };
}
export const isDefault = (c) => !c.order.length && !c.hidden.length;

// labels(지금 메뉴에 보이는 순서) → 항목마다 { order, hidden }. 설정이 비어 있으면 아무것도 바꾸지 않는다(order "").
export function planMenu(labels, cfg) {
  const c = normCfg(cfg), pos = new Map(c.order.map((k, i) => [k, i])), hid = new Set(c.hidden);
  return (labels ?? []).map((t, i) => {
    const k = keyOf(t);
    if (!k) return { key: k, order: "", hidden: false };   // 글 없는 항목(구분선 등)은 그대로
    return { key: k, order: isDefault(c) ? "" : String(pos.has(k) ? pos.get(k) : UNKNOWN_BASE + i), hidden: hid.has(k) };
  });
}
// 본 적 있는 항목 목록에 새 항목을 더한다(바뀌었으면 새 배열, 아니면 null)
export function mergeSeen(seen, labels) {
  const out = [...(seen ?? [])], has = new Set(out);
  for (const t of labels ?? []) { const k = keyOf(t); if (k && !has.has(k)) { has.add(k); out.push(k); } }
  return out.length !== (seen ?? []).length ? out.slice(0, 100) : null;
}
// 설정 화면에 보일 순서: 설정 순서 → 그 밖에 본 항목
export function displayList(cfg, seen) {
  const c = normCfg(cfg), out = [...c.order];
  for (const k of seen ?? []) if (!out.includes(k)) out.push(k);
  return out.map((k) => ({ key: k, hidden: c.hidden.includes(k) }));
}
export function move(list, i, d) {
  const j = i + d; if (i < 0 || j < 0 || j >= list.length) return list;
  const a = [...list]; [a[i], a[j]] = [a[j], a[i]]; return a;
}
