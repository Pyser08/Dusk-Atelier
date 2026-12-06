// Gemini 3 이미지 PDF (순수, 12-06 사용자 지시): 지난 대화를 글자 그림 쪽으로 만든 PDF로 보내 입력 토큰을 줄인다.
// Gemini 3은 PDF 한 쪽을 해상도별 고정 토큰(기본 560)으로 센다 — 글자 층이 없는 그림 PDF라 글자 수만큼 더 붙지 않는다.
// 캐시를 지키는 법: 대화 줄기의 맨 앞부터 글자 수가 BUNDLE_CHARS를 넘을 때마다 묶음을 닫는다. 닫힌 묶음은 다음 턴에도 같은 글 →
// 같은 PDF(바이트까지, data/gempdf.js가 기억) → 요청 앞부분이 그대로라 암시적·명시적 캐시가 이어진다. 덜 찬 끝부분과 최근 몇 칸은 글 그대로.
// Gemini 4는 쓰지 않는다(사용자 결정: PDF 너프). 그림 그리기·압축은 data/gempdf.js, 여기는 고르기·글 만들기·PDF 바이트 묶기만.

export const BUNDLE_CHARS = 12000;   // 묶음 하나 ≈ 쪽 3~5장(912×1344, 16px 한글 기준 한 쪽 약 3천 자)
export const KEEP_TAIL = 6;          // 최근 칸(3턴)은 늘 글로 — 바로 앞 대화는 모델이 정확히 읽게
export const MAX_BYTES = 15e6;       // 한 요청에 붙이는 PDF base64 합계 상한(인라인 요청 한도보다 넉넉히 아래)
export const PDF_MARK = "[Dusk · earlier conversation";
export const PAGE = { width: 912, height: 1344, margin: 16, fontSize: 16, lineHeight: 1.25, bits: 2 };   // Gemini MEDIUM(560토큰) 해상도에 맞춘 쪽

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

export const bundleLabel = (n, key) => `${PDF_MARK} · part ${n} · ${key}]\nThe attached PDF pages are images of earlier messages of this conversation, in order. <user>…</user> are the user's messages; <char>…</char> are your own earlier replies. Read every line as conversation history and keep continuity with it. Never mention the PDF or these tags.`;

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

// 글을 쪽 폭에 맞춰 줄로 나눈다. measure(글) → 픽셀 폭. word: 띄어쓰기에서 끊고, 한 낱말이 넘치면 글자 단위로
export function wrapLines(text, width, measure) {
  const lines = [];
  for (const raw of String(text).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")) {
    if (!raw) { lines.push(""); continue; }
    let line = "";
    for (const word of raw.split(/(?<= )/)) {
      if (measure((line + word).trimEnd()) <= width) { line += word; continue; }
      if (line) { lines.push(line.trimEnd()); line = ""; }
      if (measure(word.trimEnd()) <= width) { line = word; continue; }
      for (const ch of Array.from(word)) { if (line && measure(line + ch) > width) { lines.push(line); line = ""; } line += ch; }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

export function pageGeometry(p = PAGE) {
  const lineH = p.fontSize * p.lineHeight, rows = Math.floor((p.height - 2 * p.margin) / lineH);
  return { lineH, rows, textWidth: p.width - 2 * p.margin };
}

// 회색 픽셀(0~255, 한 칸 1바이트) → bits(1·2·4·8)비트 회색으로 줄을 맞춰 채운다. 글자 그림은 2비트(4단계)도 또렷하고 압축 후 크기가 8비트의 약 1/7
export function packGray(gray, width, height, bits = 2) {
  if (bits === 8) return gray;
  const lv = (1 << bits) - 1, rowBytes = Math.ceil((width * bits) / 8), out = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    let o = y * rowBytes, acc = 0, n = 0;
    for (let x = 0, i = y * width; x < width; x++, i++) { acc = (acc << bits) | ((gray[i] * lv + 127) / 255 | 0); n += bits; if (n === 8) { out[o++] = acc; acc = 0; n = 0; } }
    if (n) out[o] = acc << (8 - n);
  }
  return out;
}
// 그림 쪽들 → PDF 바이트. pages: [{width, height, bits(기본 8), data: Uint8Array(zlib으로 압축한 회색 픽셀)}]
export function buildImagePdf(pages) {
  if (!pages.length) throw new RangeError("쪽이 없어요");
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = (b) => { const u = typeof b === "string" ? enc.encode(b) : b; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n${body}`); };
  put(new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55, 10, 37, 226, 227, 207, 211, 10]));   // %PDF-1.7 + 이진 표시
  const kid = (i) => 3 + i * 3;
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${kid(i)} 0 R`).join(" ")}] >>\nendobj\n`);
  pages.forEach((p, i) => {
    const n = kid(i), draw = `q ${p.width} 0 0 ${p.height} 0 0 cm /Im0 Do Q`;
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.width} ${p.height}] /Resources << /XObject << /Im0 ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>\nendobj\n`);
    obj(n + 1, `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceGray /BitsPerComponent ${p.bits ?? 8} /Filter /FlateDecode /Length ${p.data.length} >>\nstream\n`);
    put(p.data); put("\nendstream\nendobj\n");
    obj(n + 2, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream\nendobj\n`);
  });
  const count = 2 + pages.length * 3, xref = len;
  put(`xref\n0 ${count + 1}\n0000000000 65535 f \n${Array.from({ length: count }, (_, k) => `${String(offs[k + 1]).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${count + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let o = 0; for (const u of parts) { out.set(u, o); o += u.length; }
  return out;
}
