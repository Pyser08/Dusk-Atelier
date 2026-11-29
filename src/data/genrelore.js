// 장기기억 0.4.0 성적 취향 장르 로어 설정(pluginStorage, 모든 채팅 공용) + AI로 쓰기(메인·보조 선택).
import { GENRE_KEY, normalizeGenreOpt, genrePrompt, parseGenre } from "../engine/genrelore.js";
import { runAITask } from "../engine/runai.js";

let cache = null, at = 0;
export async function readGenreOpt(api, { fresh = false } = {}) {
  if (!fresh && cache && Date.now() - at < 3000) return cache;
  let v = null; try { v = await api.pluginStorage.getItem(GENRE_KEY); v = typeof v === "string" ? JSON.parse(v) : v; } catch { v = null; }
  cache = normalizeGenreOpt(v); at = Date.now(); return cache;
}
export async function saveGenreOpt(api, next) {
  const o = normalizeGenreOpt(next);
  await api.pluginStorage.setItem(GENRE_KEY, JSON.stringify(o));
  cache = o; at = Date.now(); return o;
}
// {label, kind, hint, items} → {keys, text}. model: "model"(메인) | "submodel"(보조)
export async function writeGenreWithAI(api, g, model = "submodel", signal) {
  const out = await runAITask("장르 로어 쓰기", api, genrePrompt(g), { mode: model === "model" ? "model" : "submodel", label: "장르 로어 쓰기" }, signal);
  return parseGenre(out);
}
