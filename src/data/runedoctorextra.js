// 12-10 루네 점검 × 장기기억: 본체 루네 점검(data/runedoctor)이 장기기억 상태를 보고 Dusk 설정을 고칠 수 있게 넘겨주는 통로(globalThis.__duskDoctorExtra).
// 대화 본문은 넘기지 않는다(기록 수·위치·설정·캐시 기록 구조만).
// 본체 모듈(engine/runedoctor)에 기대지 않는다 — 기대면 장기기억이 새 본체를 요구해 본체를 안 올린 사람은 이 애드온 수정도 못 받는다. 값 검사는 본체 루네 점검이 먼저 한다
import { injectReasonText } from "../engine/tokens.js";
import { keepAliveLine } from "../engine/keepalive.js";
import { perPersonOf, recallCapOf, recallMaxOf } from "../engine/memoryinject.js";
const ALLOWED = new Set(["cache.fit", "inject.on", "inject.position", "inject.wikiPosition", "inject.trimOld", "inject.trimLimit", "inject.appendCache", "inject.fixedFront", "inject.liftPost", "inject.geminiPdf", "inject.wikiPdf", "inject.raw", "inject.lang", "inject.world"]);
const getPath = (o, p) => String(p).split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);
const setPath = (o, p, v) => { const ks = String(p).split("."); let x = o; for (const k of ks.slice(0, -1)) { if (x[k] == null || typeof x[k] !== "object") x[k] = {}; x = x[k]; } x[ks.at(-1)] = v; };
export function createDoctorExtra(api, memory, fixedView = null) {
  const cv = () => memory.cacheView ?? fixedView;   // 캐싱 애드온이 켜지면 바뀐다
  async function current() {
    try { const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex(); if (!(ci >= 0) || !(ti >= 0)) return null; const ch = await api.getCharacterFromIndex(ci), chat = await api.getChatFromIndex(ci, ti); return ch && chat ? { chaId: String(ch.chaId), chatId: chat.id ?? String(ti), msgs: (chat.message ?? []).length } : null; } catch { return null; }
  }
  async function get() {
    const idx = await memory.store.getIndex().catch(() => null), s = idx?.settings ?? {};
    const settings = { inject: { ...(s.inject ?? {}) }, cache: { fit: cv()?.fitOn?.() !== false } };
    const other = [];
    other.push(`기억 기록: ${s.backend === "off" ? "꺼짐" : "켜짐"} · 기억 넣기 ${s.inject?.on === false ? "꺼짐" : "켜짐"} · 흐름 ${s.flow?.on === false ? "꺼짐" : s.flow?.mode ?? "켜짐"}`);
    // 신고 #364: 장소·물건이 안 쌓인다는 질문에 루네가 '위키는 인물만 된다'고 틀리게 답했다 → 켜졌는지와 무엇을 하는 설정인지를 같이 넘긴다
    other.push(`장소·물건·단체·소문·인물 목표 기록(설정 '장소·물건·소문 기억하기', inject.world): ${s.inject?.world === true ? "켜짐" : "꺼짐(처음 값). 그래서 이것들은 기록되지 않아요. 켜면 다음 답변부터 인물위키의 장소·물건·단체·소문 칸에 모여요"}`);
    // 12-11 #153: 위키 문서가 0개인데 원인이 안 보였다(자동 기록이 꺼지면 조용히 건너뜀) → 인물 위키 켜짐·자동 기록 상태를 같이 넘긴다
    try { const raw = idx?.pot?.settings ?? await api.pluginStorage?.getItem?.("risupot.settings"), p0 = typeof raw === "string" ? JSON.parse(raw) : raw, ps = p0?.settings && typeof p0.settings === "object" ? p0.settings : p0;
      if (ps && typeof ps === "object") { const tracked = Object.values(ps.trackedCharactersByScope ?? {}).filter((x) => Array.isArray(x) && x.length).length;
        other.push(`인물 위키: ${ps.enabled ? "켜짐" : "꺼짐(위키 문서를 만들지 않음)"} · 자동 기록 ${ps.autoWriterEnabled !== false ? "켜짐" : `꺼짐(추적 인물을 고른 채팅 ${tracked}개만)`}`); } } catch { /* 없음 */ }
    const cur = await current();
    if (cur) {
      const f = await memory.store.peekFolder?.(cur.chaId, cur.chatId).catch?.(() => null);
      if (f) { const recs = Object.values(f.people ?? {}).reduce((n, p) => n + (p?.records?.length ?? 0), 0);
        other.push(`이 채팅 기억: 인물 ${Object.keys(f.people ?? {}).length} · 기록 ${recs} · 장면 ${(f.scenes ?? []).length} · 위키 문서 ${Object.keys(f.wiki?.documents ?? {}).length} · 장소 ${Object.keys(f.extra?.world?.place ?? {}).length} · 물건 ${Object.keys(f.extra?.world?.item ?? {}).length} · 정리된 위치 ${f.cursor?.at ?? "-"} / 메시지 ${cur.msgs}`); }
      else other.push("이 채팅 기억: 아직 없음");
      const bot = idx?.bots?.[cur.chaId], chatOff = idx?.chats?.[`${cur.chaId}::${cur.chatId}`]?.on === false; if (bot?.on === false || chatOff) other.push(`이 ${bot?.on === false ? "봇" : "채팅"}은 장기기억이 꺼져 있음`);
    }
    try { const lr = memory.injector?.lastRequest?.(); if (lr) { const m = lr.manifest, ex = (m?.excluded ?? []).reduce((o, x) => { o[x.reason ?? "budget"] = (o[x.reason ?? "budget"] ?? 0) + 1; return o; }, {}), st = lr.stage;
      other.push(`마지막 요청: 기억 ${lr.injected ? `넣음(${String(lr.text ?? "").length}자 · 기록 ${m?.recordIds?.length ?? "?"}건 · 예산에 맞추려고 뺀 기록 ${m?.trimmedIds?.length ?? 0}건)` : `안 넣음(${lr.reason || "이유 없음"}${injectReasonText(lr.reason) ? ` — ${injectReasonText(lr.reason)}` : ""})`}${m ? ` · 빠진 인물: 장면 밖 ${ex["not-relevant"] ?? 0} · 예산 ${ex.budget ?? 0} · 끔 ${ex.never ?? 0}` : ""}${st ? ` · 단계 시간(ms, -는 그 단계까지 못 감): 불러오기 ${st.load ?? "-"} · 임베딩 ${st.embed ?? "-"} · 만들기 ${st.build ?? "-"}` : ""}${lr.dropped ? ` · 옛 대화 ${lr.dropped}개 뺌(약 ${lr.saved ?? "?"}토큰)` : ""}`); }
      const inj = s.inject ?? {}; other.push(`기억 넣기 예산: 인물 기억(설정 이름 '인물 기억', 예전 '목표') ${inj.targetTokens ?? 2000} · 전체 상한 ${inj.capTokens ?? 8000}. 장면에 나온·고정 안 한 인물은 '인물 기억' 안에서만 들어가요(인물당 기억 ${perPersonOf(inj.targetTokens ?? 2000)}개까지, 비슷한 기억 칸 ${recallMaxOf(recallCapOf(inj.capTokens ?? 8000))}개까지). 기억이 적게 들어가면 '인물 기억'을 올리라고 안내할 것(1~2만 권장). Top-K·문턱 같은 설정은 없다`); } catch { /* 없음 */ }
    try { const k = memory.injector?.gemTail?.keepAlive?.status?.(); if (k) other.push(`캐시 유지 핑: ${k.on ? `켜짐(${k.every}분마다, ${k.idle}분 쉬면 멈춤) · ` : ""}${keepAliveLine(k)}`); } catch { /* 없음 */ }   // 신고 #363: 핑이 왜 안 나갔는지 루네가 알 길이 없었다
    try { const o = await api.pluginStorage?.getItem?.("dusk.ui.outLen"); if (o) other.push(`출력량 설정: ${String(o).slice(0, 80)}`); } catch { /* 없음 */ }
    // 12-10 #147: 루네가 캐시 원인을 짐작으로 단정하고 못 고칠 원인에 설정 고치기를 제안했다 → 기록마다 판정을 붙이고, 업체 쪽이 이어지면 한 줄로 알린다
    const diag = (globalThis.__duskCacheDiag?.() ?? []).filter(Boolean), V = { model: "보낸 글은 이어졌는데 캐시 안 됨(업체·서버 쪽, Dusk·리스 설정으로 못 고침)", provider: "처리 제공자가 바뀜(설정으로 못 고침, 프리셋에서 제공자 고정)", cold: "앞 요청과 시간이 떨어져 식음(정상)", first: "비교할 앞 요청 없음", ok: "정상", older: "직전 요청이 아니라 더 전 요청의 캐시가 우연히 맞음(다시 보내기 등) — 매 턴 캐시가 된다는 뜻이 아님",
      plugin: "프로바이더 플러그인(유미 등) 요청이라 보낸 글을 못 읽어 원인 판정 불가(버그 아님, 토큰 수만 앎 — 원인을 단정하지 말 것)", packed: "옛 대화가 메시지 하나로 합쳐져 나가 매 턴 깨짐(프리셋·다른 플러그인의 대화 합치기를 꺼야 함)", gen4tail: "문제: 직전 요청과 안 이어진 글이 커서 Gemini 4 캐시가 깨짐", gen4sys: "문제: 대화 뒤 지침 글 때문에 깨졌을 수 있음", text: "문제: 앞부분 글이 일찍 바뀜", hoist: "문제: 앞으로 모인 system 글이 바뀜", config: "요청 설정(온도·생각 등)이 바뀜", shape: "옛 대화가 잘렸거나 다른 종류 요청과 비교됨", time: "시간이 떨어져 사라졌을 수 있음", explicit: "명시적 캐시 사용 중" };
    // 12-12 #168: 25번 중 24번이 0%였는데 97% 한 번만 보고 '정상'이라고 했다 → 전체 집계를 먼저 준다. 이 기록은 모두 메인 요청이다(보조 모델 호출은 안 들어감)
    { const all = (globalThis.__duskMemLogAll?.items ?? []).filter((e) => e?.area === "Gemini 캐시").map((e) => Number(String(e.title ?? "").match(/^캐시 (\d+)%/)?.[1])).filter(Number.isFinite), p = all.length > diag.length ? all : diag.map((r) => r.pct).filter(Number.isFinite);
      if (p.length) { const low = p.filter((x) => x < 30).length; other.push(`메인 요청 캐시 집계: 최근 ${p.length}번 중 ${low}번이 30% 미만 · 60% 이상은 ${p.filter((x) => x >= 60).length}번${low > p.length / 2 ? " → 전체로는 캐시가 잘 안 되는 상태" : ""}`); } }
    { const l = diag.at(-1); if (l) other.push(`가장 최근 메인 요청: ${new Date(l.at).toLocaleTimeString()} · 바로 앞 요청과 ${((l.gap ?? 0) / 60e3).toFixed(1)}분 간격. 아래 더 오래된 기록의 긴 간격은 그때 한 번의 일이다 — 지금 원인으로 말하지 말고, 사용자가 짧은 간격으로 보낸다고 하면 최근 기록의 간격부터 확인할 것`); }   // 12-13 신고 #173
    { const cap = diag.filter((r) => r.append?.reset && /한도를 넘음/.test(r.append.why ?? "")).length; if (cap) other.push(`이어붙이기 새로 시작: 최근 ${diag.length}번 중 ${cap}번 — 쌓아 둔 글이 한도를 넘어 일부러 새로 시작한 것(그 한 턴만 캐시가 낮음). 버그가 아니고 비용상 정상이라 고칠 설정이 없어요. 그 턴만 보고 깨진다고 말하지 말 것`); }   // 12-16 #218
    const far = diag.filter((r) => r.verdict === "model").length; if (far >= 2) other.push(`캐시 판정: 최근 ${diag.length}번 중 ${far}번은 보낸 글이 앞 요청과 이어졌는데도 캐시가 안 됐어요 — 업체·서버 쪽 원인이라 Dusk·리스 설정으로는 못 고쳐요`);
    const cache = diag.map((r) => `- ${new Date(r.at).toLocaleTimeString()} ${r.model} 입력 ${r.input} 캐시 ${r.pct ?? "?"}% · 간격 ${Math.round((r.gap ?? 0) / 1000)}초 · 맞춤 ${r.moved ? "켬" : "끔"}${r.verdict ? ` · 판정 ${r.verdict}${V[r.verdict] ? `(${V[r.verdict]})` : ""}: ${r.why ?? ""}` : ""}${r.append ? ` · 이어붙이기 ${r.append.on ? `켬(블럭 ${r.append.blocks}${r.append.reset ? `, 새로 시작: ${r.append.why}` : ""}${r.append.postStuck ? `, 내 말 뒤 큰 글 ${r.append.postStuck}토큰` : ""})` : "끔"}` : ""}${r.brk ? ` · 깨진 곳: ${r.brk.cell ?? "?"} ${r.brk.line ?? ""}줄 (${r.brk.kind ?? ""}${r.brk.digitsOnly ? ", 숫자만 바뀜" : ""}) · 이어진 몫 ${r.brk.keep}% · 바뀐 칸 ${(r.brk.cells ?? []).slice(0, 8).join(", ")}` : ""}${r.info ? ` · ${r.info.host}${r.info.provider ? `/${r.info.provider}` : ""}` : ""}${r.unread ? ` · 못 읽음: ${r.why ?? ""}` : ""}`);
    return { settings, other, fails: (globalThis.__duskMemLog?.items ?? []).slice(-12), events: (globalThis.__duskMemLogAll?.items ?? []).slice(-25), extra: cache.length ? { "최근 캐시 기록(⚡ 상자)": cache } : null };
  }
  // Dusk 설정 고치기(루네 점검 '적용'·'되돌리기'). 반환: 바꾸기 전 값
  async function setSetting(path, value) {
    if (!ALLOWED.has(path)) throw new Error(`고칠 수 없는 설정(${path})`);
    if (path === "cache.fit") { const before = cv()?.fitOn?.() !== false; await cv()?.setFit?.(value !== false); return before; }
    let before; await memory.store.updateIndex((i) => { i.settings ??= {}; before = getPath(i.settings, path); setPath(i.settings, path, value); });
    return before;
  }
  return { get, setSetting };
}
