// 켤 때 읽는 설정(답변 길이·공정한 전개·이야기 시간·이미지 태그). 12-31: "4천~6천으로 맞춰 두면 자주 0~끝없이로 바뀐다"
// 전에는 시작할 때 한 번만 읽고, 리스 저장소가 그때 답을 못 주면 '꺼짐'으로 시작해 새로고침할 때까지 그대로였다(저장된 값은 남아 있는데도).
// → 못 읽은 것은 '꺼짐'이 아니라 '아직 모름'으로 둔다: 읽힐 때까지 뒤에서 다시 읽고, 그 사이 사용자가 바꾼 칸(touch)은 덮지 않는다.
export const RETRY_MS = [2e3, 4e3, 8e3, 15e3, 30e3];   // 마지막 간격으로 계속
const SLOW_MS = 3e3, HANG_MS = 30e3;

// keys: 읽을 칸들 · take(key, raw): 읽은 값 받기(없으면 null) · after(): 한 바퀴 돌 때마다(훅 걸기). 첫 읽기가 3초 넘게 걸려도 한 번 부른다
export function createLateLoad(api, { keys, take, after = () => {}, waits = RETRY_MS, slow = SLOW_MS, hang = HANG_MS, log = () => {} }) {
  const left = new Set(keys), subs = new Set();
  let run = null, tries = 0, step = 0, timer = null;   // step: 저절로 다시 읽은 횟수. 화면·요청이 부른 것(ensure)은 세지 않는다(셌더니 화면을 몇 번 열면 다음 간격이 30초로 뛰었다)
  const wait = (ms, f) => { const t = setTimeout(f, ms); t?.unref?.(); return t; };
  const read = async (k) => {
    if (typeof api?.pluginStorage?.getItem !== "function") return null;   // 저장소가 없는 환경: 다시 읽어도 소용없다
    let t = null; const late = new Promise((_, no) => { t = wait(hang, () => no(new Error("저장소가 답하지 않아요"))); });
    try { return await Promise.race([api.pluginStorage.getItem(k), late]); } finally { clearTimeout(t); }
  };
  const ready = (k) => (k ? !left.has(k) : !left.size);
  async function pass() {
    clearTimeout(timer); timer = null;
    if (!left.size) return;
    let bad = null; const first = !tries++, t = first ? wait(slow, () => Promise.resolve().then(after).catch(() => {})) : null;
    await Promise.all([...left].map(async (k) => { try { const raw = await read(k); if (left.delete(k)) take(k, raw); } catch (e) { bad = e; } }));
    clearTimeout(t); await after();
    if (left.size) { const ms = waits[Math.min(step, waits.length - 1)]; if (first) log("저장된 설정을 아직 읽지 못했어요. 읽힐 때까지 다시 읽어요", bad?.message ?? bad); timer = wait(ms, () => { step++; start().catch(() => {}); }); }
    else { if (!first) log("저장된 설정을 읽었어요"); for (const f of subs) { try { f(); } catch { /* 화면만 */ } } }
  }
  const start = () => (run ??= pass().finally(() => { run = null; }));
  // 지금 다시 읽어 보고 ms까지만 기다린다. 다 읽었으면 true
  async function ensure(ms = 1500) { if (!left.size) return true; let t; await Promise.race([start().catch(() => {}), new Promise((r) => { t = wait(ms, r); })]); clearTimeout(t); return !left.size; }
  return { start, ensure, ready, touch: (...ks) => { for (const k of ks) left.delete(k); }, onLoaded: (f) => { subs.add(f); return () => subs.delete(f); } };
}
