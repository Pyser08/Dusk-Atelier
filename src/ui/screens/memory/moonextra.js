// '달' 기억 첫 화면에 더 보여 줄 값(12-23). 모두 이미 저장된 기록에서 읽기만 한다. AI 호출 없음.
import { sceneOf } from "../../../engine/scenepanel.js";
import { openItems } from "../../../engine/openitems.js";
export function moonExtra(ctx, { cur, folder, openDetail, redraw }) {
  const f = folder ?? {}, out = {};
  try {
    const last = [...(f.scenes ?? [])].filter((x) => !x.orphan).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0];
    const s = sceneOf("", f, { seed: `${cur.chaId}|${cur.chatId}`, hint: cur.botName ?? "" });
    const t = s.forecast?.now?.t ?? s.forecast?.now?.temp;
    const d = /^(\d+)-(\d+)-(\d+)$/.exec(s.date ?? "");
    if (last || s.place || s.date) out.scene = { place: s.place || last?.place || "", date: d ? `${+d[2]}월 ${+d[3]}일` : "", time: s.time ?? "", weather: s.weather ?? "", temp: Number.isFinite(t) ? Math.round(t) : null, people: (last?.who ?? last?.people ?? []).map(String), sum: String(last?.sum ?? last?.title ?? last?.text ?? ""), open: () => openDetail("scenes") };
  } catch { /* 장면을 못 읽으면 칸을 안 보인다 */ }
  try {
    const list = openItems(f).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
    out.opens = { n: list.length, list: list.slice(0, 3).map((x) => ({ text: x.text, sub: [x.kind, (x.who ?? []).join(", ")].filter(Boolean).join(", ") })), open: () => openDetail("open") };
  } catch { /* 없음 */ }
  if (cur.chatId != null) out.move = async (all) => { try { const { openRegressHere } = await import("../regress.js"); if (await openRegressHere(ctx, { all })) redraw(); } catch (e) { ctx.toast?.(String(e?.message ?? e), { error: true }); } };
  return out;
}
