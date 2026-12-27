// 빌드 결과를 ASCII 글자만으로 바꾼다(12-27).
// 브라우저는 글 안에 한글이 한 자라도 있으면 전체를 글자당 2바이트로 담는다. 본체 720만 자 가운데 한글은 25만 자뿐인데도
// 그 때문에 한 벌이 7MB가 아니라 14MB였고, 리스·플러그인 상자·애드온 저장소가 저마다 한 벌씩 쥔다 → 전부 \uXXXX로 적으면 절반이 된다.
// esbuild의 charset: "ascii"는 문자열만 바꾸고 정규식과 String.raw 안은 그대로 두므로, 남은 것을 여기서 마저 바꾼다.
import { parse } from "acorn";

const WIDE = /[^\x00-\x7f]/;
const esc = (s) => s.replace(/[^\x00-\x7f]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
// 정규식: \가 처럼 앞에 쓸데없는 역빗금이 있으면 그 역빗금은 뺀다(\\uac00 이 되면 뜻이 달라진다)
const escRegex = (s) => s.replace(/((?:\\\\)*)(\\?)([^\x00-\x7f])/g, (_, pair, _slash, c) => pair + esc(c));

export function toAscii(code, { module = false, name = "" } = {}) {
  if (!WIDE.test(code)) return code;
  const edits = [], stack = [parse(code, { ecmaVersion: "latest", sourceType: module ? "module" : "script", allowHashBang: true })];
  while (stack.length) {
    const n = stack.pop();
    if (n.type === "Literal" && n.regex) { const t = code.slice(n.start, n.end); if (WIDE.test(t)) edits.push([n.start, n.end, escRegex(t)]); continue; }
    if (n.type === "TaggedTemplateExpression") {
      const raw = n.tag.type === "MemberExpression" && !n.tag.computed && n.tag.object.name === "String" && n.tag.property.name === "raw";
      for (const q of n.quasi.quasis) {
        const t = code.slice(q.start, q.end); if (!WIDE.test(t)) continue;
        if (!raw) throw new Error(`${name}: String.raw가 아닌 꼬리표 템플릿에 한글이 있어 ASCII로 바꿀 수 없어요 → ${t.slice(0, 60)}`);
        edits.push([q.start, q.end, t.replace(/[^\x00-\x7f]+/g, (s) => '${"' + esc(s) + '"}')]);   // String.raw는 끼운 값을 그대로 이어 붙인다
      }
    }
    for (const k in n) { const v = n[k]; if (k === "regex" || !v || typeof v !== "object") continue; if (Array.isArray(v)) { for (const x of v) if (x && typeof x.type === "string") stack.push(x); } else if (typeof v.type === "string") stack.push(v); }
  }
  edits.sort((a, b) => a[0] - b[0]);
  let out = "", at = 0; for (const [s, e, t] of edits) { out += code.slice(at, s) + t; at = e; } out += code.slice(at);
  const left = out.search(WIDE);
  if (left >= 0) throw new Error(`${name}: ASCII가 아닌 글자가 남았어요 → …${out.slice(Math.max(0, left - 60), left + 30)}…`);
  return out;
}
