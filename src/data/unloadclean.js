// 신고 #54(본체 v2.3.1): 플러그인을 끄면 리스는 정리 함수(onUnload)를 1초만 기다리고 플러그인 창을 닫는다.
// 그래서 메인 화면에 붙인 것(떠 있는 막대·탭·알림·상단 바)을 왕복 두세 번 안에 지운다:
// 미리 받아 둔 리스 화면 문서(prime) → querySelectorAll 한 번 → 모두 동시에 remove. 문서가 없으면 잠깐만 기다려 받아 본다.
export const CLEAN_SEL = 'body > [x-dusk], body > [data-dusk], [x-dusk="fab"], [x-dusk="tab"], [x-dusk^="stealth-"]';

export function createUnloadCleaner(api, { waitMs = 400, docOf = null } = {}) {   // docOf(): 다른 곳이 이미 받아 둔 문서
  let doc = null;
  const sleep = (ms) => new Promise((r) => { const t = setTimeout(r, ms); t.unref?.(); });
  return {
    prime(d) { if (d) doc = d; },
    async clean() {
      try {
        let d = doc;
        if (!d && docOf) d = await Promise.resolve().then(docOf).catch(() => null);
        if (!d && typeof api?.getRootDocument === "function") d = await Promise.race([Promise.resolve().then(() => api.getRootDocument()).catch(() => null), sleep(waitMs).then(() => null)]);
        if (!d) return;
        const els = await d.querySelectorAll(CLEAN_SEL);
        // 리스 V3의 목록(SafeClassArray)은 원격이라 펼칠 수 없다: length()와 at(i)로만 읽는다
        const far = typeof els?.length === "function", n = far ? Number(await els.length()) || 0 : els?.length ?? 0;
        await Promise.all(Array.from({ length: n }, async (_, i) => { try { await (far ? await els.at(i) : els[i])?.remove(); } catch { /* 이미 없음 */ } }));
      } catch (e) { try { console.warn("[Dusk] 끌 때 화면 정리 실패", e?.message ?? e); } catch { /* 콘솔 없음 */ } }   // 신고 #99: 어느 단계에서 끊기는지 보이게
    },
  };
}
