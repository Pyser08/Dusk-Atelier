// 신고 #364: ‘장소·물건·소문 기억하기’를 켜도 인물 위키 기록이 꺼져 있으면 장소·물건을 묻지도 저장하지도 않았다(위키 기록기만 물었다).
//   → 기억만 기록할 때도 첫 질문에 같은 줄을 붙여 묻고, 답에서 그 줄만 읽는다.
// memoryprompt.js에 넣지 않는다: 그 파일은 코어가 빌려줘서, 거기서 memextra.js를 쓰면 코어가 옛 버전인 사람은 장기기억 애드온이 켜지지 않는다
import { EXTRA_STAGE1, extraFrom } from "./memextra.js";
import { canonName, LINES_STAGE1_MIN } from "./memorylines.js";
import { parseJson } from "./jsonparse.js";

const JSON_ASK = "\n\nAlso add a top-level key \"world\": an array of strings, one line each in the formats below; use [] when newest shows none." + EXTRA_STAGE1.replace(/^\n?Also only when newest clearly shows it \(usually none\):/, "");
const same = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
// 응답 전체를 처음 읽는 질문인가(인물별 질문에는 overview·focus가 있다)
const isFirst = (msgs) => { try { const p = JSON.parse(msgs?.[1]?.content); return !!p?.newest?.text && !p.overview && p.focus === undefined; } catch { return false; } };

export function createWorldAsk({ known = [], ignore = [], json = false } = {}) {
  let raws = [], last = "";
  const canon = (n) => canonName(String(n ?? "").trim(), known) || String(n ?? "").trim(), off = new Set(ignore.map(same));
  return {
    first: isFirst,
    // 가장 작은 요청(답이 잘렸을 때 다시 묻는 것)에는 붙이지 않는다
    msgs: (msgs) => (!isFirst(msgs) || String(msgs[0]?.content ?? "").startsWith(LINES_STAGE1_MIN.slice(0, 60)) ? msgs : [{ ...msgs[0], content: msgs[0].content + (json ? JSON_ASK : "\n" + EXTRA_STAGE1) }, ...msgs.slice(1)]),
    see(raw) { last = String(raw ?? ""); },
    nextPart() { if (last) raws.push(last); last = ""; },
    reports() {
      this.nextPart(); const out = [];
      for (const raw of raws) {
        let t = raw; if (json || /^\s*(?:```\w*\s*)?\{/.test(raw)) { try { const w = parseJson(raw)?.world; t = Array.isArray(w) ? w.filter((x) => typeof x === "string").join("\n") : ""; } catch { t = ""; } }
        out.push(...extraFrom(t, canon, { world: true, goals: true, status: false, outfit: false, weather: false, tie: false }).filter((r) => ["told", "goal", "place", "item", "faction"].includes(r.kind) && !(["told", "goal"].includes(r.kind) && [r.name, r.from, r.to].some((n) => n && off.has(same(n))))));
      }
      raws = []; return out;
    }
  };
}
