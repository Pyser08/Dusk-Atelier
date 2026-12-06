// Gemini 3 글자 층 PDF (순수, 12-06 사용자 지시): 지난 대화를 PDF 글자 층으로 보내 입력 토큰을 줄인다.
// 구글 문서: PDF에서 뽑은 Native Text 토큰은 청구하지 않고, 쪽마다 해상도별 고정 토큰(기본 560)만 센다 → 작은 글씨로 한 쪽에 수만 자.
// 글꼴은 넣지 않고 ToUnicode 글자표만(화면에 그리면 깨져 보여도 글자 추출은 그대로). 처음엔 이미지 PDF로 만들었다가 이 문서를 보고 사용자가 바꿈.
// 캐시를 지키는 법: 대화 줄기의 맨 앞부터 글자 수가 BUNDLE_CHARS를 넘을 때마다 묶음을 닫는다. 닫힌 묶음은 다음 턴에도 같은 글 →
// 같은 PDF(바이트까지, data/gempdf.js가 기억) → 요청 앞부분이 그대로라 암시적·명시적 캐시가 이어진다. 덜 찬 끝부분과 최근 몇 칸은 글 그대로.
// Gemini 4는 쓰지 않는다(사용자 결정: PDF 너프). 전부 순수(캔버스 없음) — data/gempdf.js는 묶음 PDF를 기억해 두기만.

export const BUNDLE_CHARS = 12000;   // 묶음 하나 ≈ 한 쪽(줄바꿈이 많아도 410줄 안) — 묶음이 작을수록 글로 남는 끝부분이 짧다
export const KEEP_TAIL = 6;          // 최근 칸(3턴)은 늘 글로 — 바로 앞 대화는 모델이 정확히 읽게
export const MAX_BYTES = 15e6;       // 한 요청에 붙이는 PDF base64 합계 상한(인라인 요청 한도보다 넉넉히 아래)
export const PDF_MARK = "[Dusk · earlier conversation";
export const TEXT_PAGE = { width: 595.28, height: 841.89, margin: 10, fontSize: 2 };   // A4 2pt(보조 호출 pdf-reference와 같은 크기), 글자 하나 폭 0.5em → 한 줄 약 575자 × 약 410줄

// Gemini 3 계열(3, 3.1, 3.5, 3.x flash·lite·pro). 2.5와 4(hydrogen·argon·carbon·neon 포함)는 아니다
export const isGem3 = (model) => { const m = String(model ?? "").toLowerCase(); return /(^|[\/\s:_-])gemini-3(?=[.\-_]|$)/.test(m) && !/gemini-4|hydrogen|argon|carbon|neon/.test(m); };

// 문자열 지문(동기, 53비트) — 묶음 열쇠·라벨용
export function hashText(s) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57; const t = String(s);
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// 묶음에 넣어도 되는 대화 칸: user·assistant 글만(그림·도구·Dusk가 옮긴 글·위키 표식·이미 만든 PDF는 아님)
export function plainChat(m) {
  if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string" || !m.content.trim()) return false;
  if (m.multimodals?.length || m.toolCalls?.length || m.tool_calls?.length) return false;
  const c = m.content.trimStart();
  return !c.startsWith("[Dusk") && !c.startsWith("[System · Dusk]") && !c.startsWith("<!-- RISUPOT_");
}

export const serialize = (list) => list.map((m) => (m.role === "user" ? `<user>\n${m.content}\n</user>` : `<char>\n${m.content}\n</char>`)).join("\n");

// 요청 안의 대화 줄기(연속된 plainChat 구간)마다 앞에서부터 묶음을 닫는다. 마지막 유저 말 앞, 최근 keepTail칸은 넣지 않는다.
// 반환 [{from, to(포함), text, key}] — 같은 글이면 같은 key(턴이 지나도 그대로)
export function planBundles(messages, { bundleChars = BUNDLE_CHARS, keepTail = KEEP_TAIL } = {}) {
  const list = Array.isArray(messages) ? messages : [];
  let lastUser = -1; for (let i = list.length - 1; i >= 0; i--) if (list[i]?.role === "user") { lastUser = i; break; }
  const end = Math.min(lastUser, list.length - keepTail);   // 이 칸부터는 글 그대로
  const out = []; let i = 0;
  while (i < end) {
    if (!plainChat(list[i])) { i++; continue; }
    let from = i, size = 0;
    for (; i < end && plainChat(list[i]); i++) {
      size += list[i].content.length;
      if (size >= bundleChars) { const part = list.slice(from, i + 1), text = serialize(part); out.push({ from, to: i, text, key: hashText(text) }); from = i + 1; size = 0; }
    }
  }
  return out;
}

export const bundleLabel = (n, key) => `${PDF_MARK} · part ${n} · ${key}]\nThe attached PDF holds earlier messages of this conversation as text, in order. Use its extracted text only; the page images carry no meaning. <user>…</user> are the user's messages; <char>…</char> are your own earlier replies. Read every line as conversation history and keep continuity with it. Never mention the PDF or these tags.`;

// 묶음을 PDF 첨부 user 칸으로 바꾼 사본. pdfs: key → base64(없으면 그 묶음은 글 그대로). 리스 multimodal은 image 칸이지만 data URL의 mime이 그대로 Gemini inlineData로 간다
export function applyBundles(messages, bundles, pdfs) {
  const list = Array.isArray(messages) ? messages : [], at = new Map(bundles.map((b) => [b.from, b]));
  const out = []; let n = 0, used = 0;
  for (let i = 0; i < list.length; i++) {
    const b = at.get(i), data = b ? pdfs.get(b.key) : null;
    if (!b || !data) { out.push(list[i]); continue; }
    n++; used++;
    out.push({ role: "user", content: bundleLabel(n, b.key), multimodals: [{ type: "image", base64: `data:application/pdf;base64,${data}` }] });
    i = b.to;
  }
  return { messages: used ? out : list, used };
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
