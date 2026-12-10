// 12-10 루네 점검 × 장기기억: 본체 루네 점검(data/runedoctor)이 장기기억 상태를 보고 Dusk 설정을 고칠 수 있게 넘겨주는 통로(globalThis.__duskDoctorExtra).
// 대화 본문은 넘기지 않는다(기록 수·위치·설정·캐시 기록 구조만).
// 본체 모듈(engine/runedoctor)에 기대지 않는다 — 기대면 장기기억이 새 본체를 요구해 본체를 안 올린 사람은 이 애드온 수정도 못 받는다. 값 검사는 본체 루네 점검이 먼저 한다
const ALLOWED = new Set(["cache.fit", "inject.on", "inject.position", "inject.wikiPosition", "inject.trimOld", "inject.trimLimit", "inject.appendCache", "inject.liftPost", "inject.geminiPdf", "inject.wikiPdf", "inject.raw", "inject.lang"]);
const getPath = (o, p) => String(p).split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);
const setPath = (o, p, v) => { const ks = String(p).split("."); let x = o; for (const k of ks.slice(0, -1)) { if (x[k] == null || typeof x[k] !== "object") x[k] = {}; x = x[k]; } x[ks.at(-1)] = v; };
export function createDoctorExtra(api, memory, cacheView) {
  async function current() {
    try { const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex(); if (!(ci >= 0) || !(ti >= 0)) return null; const ch = await api.getCharacterFromIndex(ci), chat = await api.getChatFromIndex(ci, ti); return ch && chat ? { chaId: String(ch.chaId), chatId: chat.id ?? String(ti), msgs: (chat.message ?? []).length } : null; } catch { return null; }
  }
  async function get() {
    const idx = await memory.store.getIndex().catch(() => null), s = idx?.settings ?? {};
    const settings = { inject: { ...(s.inject ?? {}) }, cache: { fit: cacheView?.fitOn?.() !== false } };
    const other = [];
    other.push(`기억 기록: ${s.backend === "off" ? "꺼짐" : "켜짐"} · 기억 넣기 ${s.inject?.on === false ? "꺼짐" : "켜짐"} · 흐름 ${s.flow?.on === false ? "꺼짐" : s.flow?.mode ?? "켜짐"}`);
    const cur = await current();
    if (cur) {
      const f = await memory.store.peekFolder?.(cur.chaId, cur.chatId).catch?.(() => null);
      if (f) { const recs = Object.values(f.people ?? {}).reduce((n, p) => n + (p?.records?.length ?? 0), 0);
        other.push(`이 채팅 기억: 인물 ${Object.keys(f.people ?? {}).length} · 기록 ${recs} · 장면 ${(f.scenes ?? []).length} · 위키 문서 ${Object.keys(f.wiki?.documents ?? {}).length} · 정리된 위치 ${f.cursor?.at ?? "-"} / 메시지 ${cur.msgs}`); }
      else other.push("이 채팅 기억: 아직 없음");
      const bot = idx?.bots?.[cur.chaId], chatOff = idx?.chats?.[`${cur.chaId}::${cur.chatId}`]?.on === false; if (bot?.on === false || chatOff) other.push(`이 ${bot?.on === false ? "봇" : "채팅"}은 장기기억이 꺼져 있음`);
    }
    try { const lr = memory.injector?.lastRequest?.(); if (lr) other.push(`마지막 요청: 기억 ${lr.injected ? `넣음(${String(lr.text ?? "").length}자)` : `안 넣음(${lr.reason || "이유 없음"})`}${lr.dropped ? ` · 옛 대화 ${lr.dropped}개 뺌(약 ${lr.saved ?? "?"}토큰)` : ""}`); } catch { /* 없음 */ }
    try { const o = await api.pluginStorage?.getItem?.("dusk.ui.outLen"); if (o) other.push(`출력량 설정: ${String(o).slice(0, 80)}`); } catch { /* 없음 */ }
    const cache = (globalThis.__duskCacheDiag?.() ?? []).filter(Boolean).map((r) => `- ${new Date(r.at).toLocaleTimeString()} ${r.model} 입력 ${r.input} 캐시 ${r.pct ?? "?"}% · 간격 ${Math.round((r.gap ?? 0) / 1000)}초 · 맞춤 ${r.moved ? "켬" : "끔"}${r.append ? ` · 이어붙이기 ${r.append.on ? `켬(블럭 ${r.append.blocks}${r.append.reset ? `, 새로 시작: ${r.append.why}` : ""}${r.append.postStuck ? `, 내 말 뒤 큰 글 ${r.append.postStuck}토큰` : ""})` : "끔"}` : ""}${r.brk ? ` · 깨진 곳: ${r.brk.cell ?? "?"} ${r.brk.line ?? ""}줄 (${r.brk.kind ?? ""}${r.brk.digitsOnly ? ", 숫자만 바뀜" : ""}) · 이어진 몫 ${r.brk.keep}% · 바뀐 칸 ${(r.brk.cells ?? []).slice(0, 8).join(", ")}` : ""}${r.info ? ` · ${r.info.host}${r.info.provider ? `/${r.info.provider}` : ""}` : ""}${r.unread ? ` · 못 읽음: ${r.why ?? ""}` : ""}`);
    return { settings, other, fails: (globalThis.__duskMemLog?.items ?? []).slice(-12), events: (globalThis.__duskMemLogAll?.items ?? []).slice(-25), extra: cache.length ? { "최근 캐시 기록(⚡ 상자)": cache } : null };
  }
  // Dusk 설정 고치기(루네 점검 '적용'·'되돌리기'). 반환: 바꾸기 전 값
  async function setSetting(path, value) {
    if (!ALLOWED.has(path)) throw new Error(`고칠 수 없는 설정(${path})`);
    if (path === "cache.fit") { const before = cacheView?.fitOn?.() !== false; await cacheView?.setFit?.(value !== false); return before; }
    let before; await memory.store.updateIndex((i) => { i.settings ??= {}; before = getPath(i.settings, path); setPath(i.settings, path, value); });
    return before;
  }
  return { get, setSetting };
}
