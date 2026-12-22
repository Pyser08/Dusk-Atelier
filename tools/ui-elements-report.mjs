// UI 리뉴얼 요소 상태표: elements.json(지금 화면 요소) + status.json(요소마다 어디로 옮겼는지)을 합쳐 ELEMENTS.md를 만든다.
// status.json 칸: "화면id|종류|묶음|이름": { "to": "새 위치(예: settings2:autoRecord)" } 또는 { "drop": "뺀 이유" } 또는 { "note": "메모" }
// 실행: node tools/ui-elements-report.mjs   (요소를 새로 뽑으려면 먼저 node tools/ui-elements.mjs)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const DIR = "HandOff/ui-elements";
const { at, screens, popups } = JSON.parse(readFileSync(`${DIR}/elements.json`, "utf8"));
const status = existsSync(`${DIR}/status.json`) ? JSON.parse(readFileSync(`${DIR}/status.json`, "utf8")) : {};
export const keyOf = (sid, e) => `${sid}|${e.kind}|${e.section}|${e.label}`;
const mark = (k) => { const s = status[k]; return !s ? "⬜" : s.to ? "✅" : s.drop ? "➖" : "⬜"; };
const where = (k) => { const s = status[k]; return s?.to ?? (s?.drop ? `뺌: ${s.drop}` : s?.note ?? ""); };
const esc = (s) => String(s).replace(/\|/g, "\\|");

const all = screens.flatMap((s) => [...s.elements.map((e) => keyOf(s.id, e)), ...(s.variants ?? []).flatMap((v) => v.extra.map((e) => keyOf(v.id, e)))]);
const done = all.filter((k) => status[k]?.to).length, dropped = all.filter((k) => status[k]?.drop).length;
const stale = Object.keys(status).filter((k) => !all.includes(k));
const L = [
  `# 화면 요소 전체 기록·옮기기 상태표`, ``,
  `요소 기록: ${at} · 화면 ${screens.length}개 · 요소 ${all.length}개 · 팝업 함수 ${popups.length}개`, ``,
  `**옮김 ✅ ${done} · 뺌 ➖ ${dropped} · 남음 ⬜ ${all.length - done - dropped}**`, ``,
  `- 만드는 법: \`node tools/ui-elements.mjs\`(요소 다시 뽑기) → \`node tools/ui-elements-report.mjs\`(이 표). 상태는 \`status.json\`에만 적는다(이 파일은 손으로 고치지 않음).`,
  `- 기준: PC 1280px, 개발자·실험 모드, 애드온 모두 켬, 시험용 가짜 리스 데이터. 접이식은 모두 펼침. 시각·날짜는 {시각}·{날짜}로 바꿔 적음.`,
  stale.length ? `- ⚠ status.json에 있는데 지금 화면에 없는 요소 ${stale.length}개(이름이 바뀌었거나 사라짐): ${stale.slice(0, 5).map(esc).join(" · ")}` : `- status.json의 칸은 모두 지금 화면에 있어요.`,
  ``, `## 기록 한계(따로 확인해야 하는 것)`, ``,
  `- **데이터가 있어야 보이는 요소**: 연결·프로필이 없으면 프로바이더 화면은 '없어요' 안내만 보인다. 인물·기록 목록의 줄 하나하나는 '데이터'라 요소로 세지 않고 줄 모양만 본다.`,
  `- **팝업 창 안 요소**: 지우기·초기화 버튼을 누르지 않으려고 열지 않았다. 아래 '팝업 창' 표에 창을 여는 함수와 파일 안 입력 칸 수를 적었다 → 화면을 옮길 때 창마다 따로 열어 기록한다.`,
  `- **버튼을 눌러야 나오는 안쪽 페이지**: 장기 기억 안쪽(기록 보기·봇별·스킬·나·Erosync·인물 위키 설정 3탭)은 넣었다. 다른 탭에서 새로 찾으면 tools/ui-elements.mjs의 INNER에 더한다.`,
  `- **폰 전용 요소**: 아래 탭 막대 등은 폰 화면 사진(HandOff/ui-baseline/phone)으로 본다.`, ``,
  `## 화면별 요약`, ``, `| 화면 | 요소 | ✅ | ➖ | ⬜ |`, `|---|---:|---:|---:|---:|`,
];
for (const s of screens) {
  const ks = [...s.elements.map((e) => keyOf(s.id, e)), ...(s.variants ?? []).flatMap((v) => v.extra.map((e) => keyOf(v.id, e)))];
  const d = ks.filter((k) => status[k]?.to).length, x = ks.filter((k) => status[k]?.drop).length;
  L.push(`| [${esc(s.id)}](#${s.id.replace(/[^\p{L}\p{N}-]/gu, "").toLowerCase()}) ${esc(s.tab)}${s.sub ? " · " + esc(s.sub) : ""} | ${ks.length} | ${d} | ${x} | ${ks.length - d - x} |`);
}
for (const s of screens) {
  L.push(``, `## ${s.id}`, ``, `${s.tab}${s.sub ? " · " + s.sub : ""}${s.variants?.length ? ` — 같은 화면: ${s.variants.map((v) => v.id).join(", ")}` : ""}`, ``, `| | 종류 | 이름 | 묶음 | 새 위치 |`, `|---|---|---|---|---|`);
  for (const e of s.elements) { const k = keyOf(s.id, e); L.push(`| ${mark(k)} | ${e.kind} | ${esc(e.label)}${e.n ? ` ×${e.n}` : ""}${e.def ? ` (기본 ${e.def})` : ""} | ${esc(e.section)} | ${esc(where(k))} |`); }
  for (const v of s.variants ?? []) for (const e of v.extra) { const k = keyOf(v.id, e); L.push(`| ${mark(k)} | ${e.kind} | ${esc(e.label)} (${esc(v.id)}에만) | ${esc(e.section)} | ${esc(where(k))} |`); }
}
L.push(``, `## 팝업 창 (소스에서 찾음)`, ``, `| | 창 여는 함수 | 파일 | 파일 안 입력 칸 | 부르는 곳 |`, `|---|---|---|---:|---|`);
for (const p of popups) { const k = `popup|${p.name}`; L.push(`| ${mark(k)} | ${p.name} | ${p.file} | ${p.fieldsInFile} | ${p.usedIn.map((f) => f.replace(/^src\/ui\/screens\//, "")).join(", ") || "(같은 파일 안)"} |`); }
writeFileSync(`${DIR}/ELEMENTS.md`, L.join("\n") + "\n");
console.log(`요소 ${all.length} · 옮김 ${done} · 뺌 ${dropped} · 남음 ${all.length - done - dropped}${stale.length ? ` · 사라진 상태 칸 ${stale.length}` : ""}`);
