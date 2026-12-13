// 12-13 깨진 모양(사용자 결정: 새로운 형태가 있으면 허브로): 캐시가 깨진 자리를 정해진 이름 여섯 개로만 줄인다. 대화·프롬프트 글, 태그 이름, 정확한 길이는 넣지 않는다.
// 서버(server/dusk-hub/hub.cjs SHAPE)도 같은 이름만 받고, 처음 보는 모양인지는 서버가 가린다.
import { isWarm, MISS_PCT } from "../engine/cachestats.js";
const KIND = { "dusk-tail": "dusk", dusk: "dusk", wiki: "wiki", tag: "tag", "system:": "sys", empty: "empty", text: "text" };
// d: cacheview.cacheDiagOf 결과, before: 같은 채팅 앞 턴의 깨진 칸 번호. 반환 "자리.역할.바뀐 방식.글 종류.움직임.대화 크기" 또는 ""
export function breakShape(r, d, before = null) {
  const b = d?.brk; if (!r || !isWarm(r) || !(r.input > 0) || (r.cached / r.input) * 100 >= MISS_PCT || !b) return "";
  const cells = d.diff?.msgs?.[1] ?? 0, size = cells >= 400 ? "c400" : cells >= 150 ? "c150" : cells >= 50 ? "c50" : "c0";
  if (!(b.at >= 0)) return `none.none.same.none.none.${size}`;
  const at = /시스템/.test(b.cell ?? "") ? "sys" : b.keep < 10 ? "front" : b.keep < 50 ? "early" : b.keep < 85 ? "mid" : "tail";
  const role = /\((system|user|assistant|model)\)/.exec(b.cell ?? "")?.[1] ?? "none", len = Number(/:break\(([+-]\d+)\)/.exec(b.cells?.[0] ?? "")?.[1]) || 0;
  const how = b.swap ? "swap" : len < 0 ? "shorter" : len > 0 ? "longer" : "edited", kind = KIND[String(b.kind ?? "").split("→")[1]] ?? "none";
  const move = before == null || before < 0 ? "none" : b.at === before ? "still" : b.at > before ? (b.at - before <= 6 ? "step" : "jump") : "back";
  return [at, role === "model" ? "assistant" : role, how, kind, move, size].join(".");
}
// recs: [{ at, mv, shape }] → [{ mv, k, n }]
export function shapeRows(recs) {
  const m = new Map(); for (const r of recs) { if (!r?.shape) continue; const mv = /^\d+(\.\d+){1,3}(\+\d+(\.\d+){1,3})?$/.test(String(r.mv ?? "")) ? String(r.mv) : "?", id = `${mv}|${r.shape}`; m.set(id, (m.get(id) ?? 0) + 1); }
  return [...m].map(([id, n]) => ({ mv: id.split("|")[0], k: id.split("|")[1], n })).sort((a, b) => b.n - a.n).slice(0, 20);
}
