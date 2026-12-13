// 12-14 캐싱 애드온은 장기기억에 끼워 쓰므로 켜면 장기기억도 켜진다. 사용자가 고른 건 캐싱뿐이니 기억 기능(기록·주입)은 꺼 두고 알린다.
// 장기기억을 직접 켜면 그때 기억 기능도 켠다(우리가 꺼 둔 경우에만). 원래 장기기억을 쓰던 사람은 아무것도 바뀌지 않는다
export const QUIET_KEY = "dusk.mem.quietByCache";
export const QUIET_TEXT = "캐싱에 필요해서 장기기억 애드온도 켰어요. 기억 기능은 꺼져 있어요. 쓰려면 홈에서 ‘장기 기억’을 켜 주세요.";
export function quietMemory(api, { memory, toast = () => {} }) {
  const all = (v) => memory()?.switches?.setMemoryEverywhere?.(v);
  return {
    async onPulled(id, by) {
      if (id !== "memory" || by !== "cache" || !memory()?.switches) return;
      await all(false); await api.pluginStorage.setItem(QUIET_KEY, "1"); toast(QUIET_TEXT);
    },
    async onChosen(id) {
      if (id !== "memory" || !(await api.pluginStorage.getItem(QUIET_KEY))) return;
      await all(true); await api.pluginStorage.removeItem(QUIET_KEY);
    }
  };
}
