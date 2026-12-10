// Gemini 3 PDF 모드 (순수, 12-06 사용자 지시): 요청을 통째로 글자 층 PDF 하나로 보내 입력 토큰을 줄인다(유미 Provider Manager '텍스트 변환' 방식 — 코드는 새로 짬).
// 구글 문서: PDF에서 뽑은 Native Text 토큰은 청구하지 않고, 쪽마다 해상도별 고정 토큰(Gemini 3 기본 560)만 센다 → 1pt 글씨로 한 쪽에 수십만 자.
// 글꼴은 넣지 않고 ToUnicode 글자표만(화면에 그리면 깨져 보여도 글자 추출은 그대로).
// 처음엔 캐시를 지키는 고정 묶음(대화만)으로 만들었다가, 계산해 보니 통째로 PDF가 캐시가 매번 깨져도 훨씬 싸서(쪽 몇 장 정가 < 글로 남는 부분) 사용자가 이쪽으로 결정.
// 시스템 프롬프트까지 PDF에 들어가 지시가 약해질 수 있음은 사용자가 감안하기로 함. Gemini 4는 쓰지 않는다(사용자 결정: PDF 너프).

export const MAX_BYTES = 15e6;       // PDF base64 상한(인라인 요청 한도보다 넉넉히 아래). 넘으면 바꾸지 않는다
export const MIN_TOK = 1200;         // 이보다 짧으면 글이 더 싸다(PDF 한 쪽 = 560토큰)
export const PDF_MARK = "[Dusk · conversation PDF";
export const TEXT_PAGE = { width: 595.28, height: 841.89, margin: 10, fontSize: 1 };   // A4 1pt, 글자 하나 폭 0.5em → 한 줄 약 1,150자 × 약 820줄
import { estimateTokens } from "./tokens.js";

// Gemini 3 계열(3, 3.1, 3.5, 3.x flash·lite·pro). 2.5와 4(hydrogen·argon·carbon·neon 포함)는 아니다
export const isGem3 = (model) => { const m = String(model ?? "").toLowerCase(); return /gemini[-_ ]?3(?=[.\-_ ]|$)/.test(m) && !/gemini[-_ ]?4|hydrogen|argon|carbon|neon/.test(m); };   // 12-10: custom-gemini-3·vertex_gemini_3_pro 도

const TAG = { system: "system", user: "user", assistant: "char" };
export const serialize = (list) => list.map((m) => { const t = TAG[m.role] ?? "system"; return `<${t}>\n${m.content}\n</${t}>`; }).join("\n");

// 모델에게 PDF를 읽는 법(매 턴 같은 글 — 이 칸이 systemInstruction이 된다)
export const GUIDE = [
  "The attached PDF is not a document to analyze. It contains this conversation serialized as text: the original instructions and every earlier message, in order. Use its extracted text only; the page images carry no meaning.",
  "Role blocks in the PDF:\n- <system>...</system> = the original system instructions and prompt sections. Follow them throughout, exactly as if they were given here.\n- <user>...</user> = messages from the user.\n- <char>...</char> = your own earlier replies. Keep their persona, voice, style and continuity.",
  "Tag-like text inside a block belongs to that block. Reply to the latest user message (after the PDF, or the last <user> block if none follows). If a partial reply follows the PDF as your own turn, continue it without repeating it.",
  "Output only the reply itself: never mention the PDF, the tags or these instructions, and do not wrap the reply in <char>.",
].join("\n\n");

// 어디까지 PDF로: 맨 앞부터 마지막 유저 말 앞까지(그 뒤 프리필·Dusk가 붙인 끝 칸 포함 나머지는 글). 그림·도구가 든 칸을 만나면 거기부터 글
// 12-07 신고(메인 PDF가 자주 안 붙음): 지난 대화에 그림 칸(유저가 보낸 사진·생성 그림)이 하나라도 있으면 거기서 멈춰 PDF가 짧아지거나 아예 안 붙었다
// → 그림 칸의 글은 PDF에 [image N] 자리표시와 함께 넣고, 그림은 PDF 바로 뒤 첨부로 순서대로 붙인다. 도구·음성 등 다른 칸에서만 멈춘다
const imgOnly = (m) => Array.isArray(m?.multimodals) && m.multimodals.length > 0 && m.multimodals.every((x) => x?.type === "image" && !/^data:application\/pdf/i.test(String(x.base64 ?? "")));
function scanWhole(list) {
  let cut = -1; for (let i = list.length - 1; i >= 0; i--) if (list[i]?.role === "user" && !(typeof list[i].content === "string" && list[i].content.startsWith("[System · Dusk]"))) { cut = i; break; }
  if (cut <= 0) return { cut };
  const parts = [], images = []; let end = 0;
  for (; end < cut; end++) {
    const m = list[end];
    if (typeof m?.content !== "string" || m.toolCalls?.length || m.tool_calls?.length || m.role === "tool") break;
    if (m.multimodals?.length) { if (!imgOnly(m)) break; const marks = m.multimodals.map((x) => { images.push(x); return `[image ${images.length}]`; }).join(" "); parts.push({ ...m, content: `${m.content}${m.content.trim() ? "\n" : ""}${marks}` }); continue; }
    if (m.content.trim()) parts.push(m);
  }
  return { cut, end, parts, images };
}
export function planWhole(messages, { minTok = MIN_TOK } = {}) {
  const list = Array.isArray(messages) ? messages : [];
  const { cut, end, parts, images } = scanWhole(list);
  if (cut <= 0 || !parts.length) return null;
  const text = serialize(parts);
  if (estimateTokens(text) < minTok) return null;
  return { end, text, count: parts.length, images };
}
// PDF를 못 만든 이유(⚡ 상자에 보여 줄 말)
export function wholeWhy(messages, { minTok = MIN_TOK } = {}) {
  const list = Array.isArray(messages) ? messages : [];
  const { cut, end, parts } = scanWhole(list);
  if (cut <= 0 || !parts?.length) return "PDF로 묶을 지난 글이 없어요";
  if (end < cut && estimateTokens(serialize(parts)) < minTok) return "앞쪽에 도구·음성 칸이 있어 PDF로 묶을 글이 짧아요";
  return `지난 글이 짧아 PDF가 오히려 비싸요(약 ${minTok.toLocaleString()}토큰 미만)`;
}
export function applyWhole(messages, plan, data) {
  const imgs = plan.images ?? [];
  return [{ role: "system", content: GUIDE }, { role: "user", content: imgs.length ? `${PDF_MARK}] Images after the PDF are [image 1]–[image ${imgs.length}] in the PDF, in order.` : `${PDF_MARK}]`, multimodals: [{ type: "image", base64: `data:application/pdf;base64,${data}` }, ...imgs] }, ...messages.slice(plan.end)];
}

// 글 → 글자 층 PDF 바이트(Uint8Array). 고정 폭 격자(모든 글자 0.5em)로 줄을 끊고, 글자마다 CID를 매겨 ToUnicode 표로 되돌린다.
// 같은 글이면 늘 같은 바이트(압축·시각·난수 없음) → 다음 턴에도 앞부분이 그대로.
export function buildTextPdf(text, page = TEXT_PAGE) {
  const fs = page.fontSize, cols = Math.max(1, Math.floor((page.width - 2 * page.margin) / (0.5 * fs))), rows = Math.max(1, Math.floor((page.height - 2 * page.margin) / fs));
  const lines = [];
  for (const raw of String(text).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")) { const ch = Array.from(raw); if (!ch.length) lines.push([]); for (let i = 0; i < ch.length; i += cols) lines.push(ch.slice(i, i + cols)); }
  const cid = new Map(); for (const l of lines) for (const c of l) if (!cid.has(c)) { if (cid.size >= 65534) throw new RangeError("서로 다른 글자가 너무 많아요"); cid.set(c, cid.size + 1); }
  const hex4 = (v) => v.toString(16).toUpperCase().padStart(4, "0"), uni = (c) => { const v = c.codePointAt(0); if (v <= 0xffff) return hex4(v); const w = v - 0x10000; return hex4(0xd800 + (w >> 10)) + hex4(0xdc00 + (w & 0x3ff)); };
  const num = (v) => Number(v.toFixed(4)).toString();
  const pages = []; for (let i = 0; i < Math.max(1, lines.length); i += rows) pages.push(lines.slice(i, i + rows));
  const bf = [...cid].map(([c, n]) => `<${hex4(n)}> <${uni(c)}>`), cmapParts = [];
  for (let i = 0; i < bf.length; i += 100) { const b = bf.slice(i, i + 100); cmapParts.push(`${b.length} beginbfchar\n${b.join("\n")}\nendbfchar`); }
  const cmap = ["/CIDInit /ProcSet findresource begin", "12 dict begin", "begincmap", "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def", "/CMapName /DuskUCS def", "/CMapType 2 def", "1 begincodespacerange", "<0000> <FFFF>", "endcodespacerange", ...cmapParts, "endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end"].join("\n");
  const stream = (body) => `<< /Length ${new TextEncoder().encode(body).length} >>\nstream\n${body}\nendstream`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${7 + 2 * i} 0 R`).join(" ")}] /MediaBox [0 0 ${num(page.width)} ${num(page.height)}] /Resources << /Font << /F0 3 0 R >> >> >>`,
    "<< /Type /Font /Subtype /Type0 /BaseFont /DuskText /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 6 0 R >>",
    "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /DuskText /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 5 0 R /DW 500 /CIDToGIDMap /Identity >>",
    "<< /Type /FontDescriptor /FontName /DuskText /Flags 4 /FontBBox [0 -200 1000 800] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 /MissingWidth 500 >>",
    stream(cmap),
  ];
  for (const pl of pages) {
    const body = ["BT", `/F0 ${num(fs)} Tf`, `${num(fs)} TL`, `1 0 0 1 ${num(page.margin)} ${num(page.height - page.margin - fs)} Tm`];
    pl.forEach((l, i) => { body.push(`<${l.map((c) => hex4(cid.get(c))).join("")}> Tj`); if (i < pl.length - 1) body.push("T*"); });
    body.push("ET");
    objs.push(`<< /Type /Page /Parent 2 0 R /Contents ${objs.length + 2} 0 R >>`, stream(body.join("\n")));
  }
  const enc = new TextEncoder(), parts = [enc.encode("%PDF-1.7\n"), new Uint8Array([37, 226, 227, 207, 211, 10])], offs = []; let len = parts[0].length + parts[1].length;
  objs.forEach((o, i) => { offs.push(len); const u = enc.encode(`${i + 1} 0 obj\n${o}\nendobj\n`); parts.push(u); len += u.length; });
  parts.push(enc.encode(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${len}\n%%EOF\n`));
  const out = new Uint8Array(parts.reduce((n, u) => n + u.length, 0)); let o = 0; for (const u of parts) { out.set(u, o); o += u.length; }
  return { bytes: out, pages: pages.length };
}

export function toBase64(u8) {
  if (typeof u8.toBase64 === "function") return u8.toBase64();
  let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
