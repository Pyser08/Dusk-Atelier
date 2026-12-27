// 12-10: 선언하지 않은 이름을 부르는 코드 찾기(드물게 도는 길에서만 ReferenceError가 나 시험으로 잘 안 잡혔다 — 기록 고치기 catPage, 호감도 HUD 디자인 적용 tryDo)
// 줄 주석이 한 줄짜리 식 뒷부분을 삼켜 함수 선언이 식이 되는 실수도 여기서 잡힌다
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as acorn from "acorn";
import { analyze } from "eslint-scope";
const root = path.resolve(import.meta.dirname, "..");
const ALLOW = new Set(Object.getOwnPropertyNames(globalThis).concat(("window document navigator location localStorage sessionStorage fetch Blob File FileReader URL URLSearchParams Image HTMLElement Element Node Event CustomEvent " +
  "MutationObserver ResizeObserver IntersectionObserver requestAnimationFrame cancelAnimationFrame getComputedStyle alert confirm prompt indexedDB IDBKeyRange crypto performance TextEncoder TextDecoder AbortController AbortSignal " +
  "DOMParser XMLSerializer Worker caches CompressionStream DecompressionStream Response Request Headers FormData WebSocket history screen matchMedia innerWidth innerHeight devicePixelRatio __VERSION__ __DUSK_BUILTIN__ __ADDON_VERSION__ __CACHE_VERSION__ __CHANGELOG__ " +
  "OffscreenCanvas createImageBitmap ImageData HTMLCanvasElement SpeechSynthesisUtterance speechSynthesis Audio DataTransfer ClipboardItem getSelection scrollTo open close self top parent frames name origin visualViewport " +
  "Notification BroadcastChannel risuai Risuai CSS FontFace NodeFilter addEventListener removeEventListener ActiveXObject Bun Deno Pebble scheduler").split(" ")));
const files = []; const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (!/vendor|node_modules|[\\/]dist$|moonui[\\/]parts$/.test(p)) walk(p); } else if (/\.m?js$/.test(f) && !/\.gen\.js$/.test(f)) files.push(p); } };
walk(path.join(root, "src")); walk(path.join(root, "addons"));
files.splice(0, files.length, ...files.filter((f) => f !== path.join(root, "addons", "core.js")));   // 코어 애드온(2.8.2)은 src를 묶은 빌드물이다
test("src·addons에 선언하지 않은 이름을 부르는 곳이 없다", () => {
  const bad = [];
  for (const f of files) {
    const ast = acorn.parse(fs.readFileSync(f, "utf8"), { ecmaVersion: "latest", sourceType: "module", locations: true, ranges: true, allowHashBang: true });
    const seen = new Set();
    for (const ref of analyze(ast, { ecmaVersion: 2022, sourceType: "module" }).globalScope.through) { const n = ref.identifier.name; if (ALLOW.has(n) || seen.has(n)) continue; seen.add(n); bad.push(`${path.relative(root, f)}:${ref.identifier.loc.start.line} ${n}`); }
  }
  assert.deepEqual(bad, []);
});
