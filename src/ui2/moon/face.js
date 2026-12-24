// 봇 얼굴 그림 주소. 이미 읽어 둔 봇 목록이 있으면 그걸 쓰고, 없으면 화면이 뜬 뒤 공유 캐시로 한 번만 읽는다(봇 통째 읽기는 느리다).
import { readChar } from "../../data/apiread.js";
export async function faceUrl(ctx, chaId, ci) {
  const F = (ctx.state.faces ??= new Map());
  if (!chaId) return null;
  if (F.has(chaId)) return F.get(chaId);
  let path = (Array.isArray(ctx.state.chars) ? ctx.state.chars : []).find((c) => c?.chaId === chaId)?.image;
  if (path === undefined) {
    await new Promise((r) => setTimeout(r, 400));
    try { const i = ci ?? (await ctx.api.getCurrentCharacterIndex()), ch = i >= 0 ? await readChar(ctx.api, i) : null; if (ch?.chaId === chaId) path = ch.image; } catch { /* 못 읽으면 얼굴 없이 */ }
  }
  const url = path ? await ctx.assets.thumb(path, (/\.([a-z0-9]+)$/i.exec(path)?.[1] ?? "png").toLowerCase()).catch(() => null) : null;
  if (path !== undefined) F.set(chaId, url);
  return url;
}
