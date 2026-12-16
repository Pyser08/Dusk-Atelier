// 프로바이더 사용량 훅 받기(12-14). 리스는 양쪽 헤더가 서로를 허락한 플러그인의 메시지만 전달하고 보낸 이름(sender)을 붙여 준다. 허용 목록 밖이면 버린다
import { USAGE_CHANNEL, IPC_PLUGINS, cleanUsage, noteUsage } from "../engine/providerusage.js";
export async function startProviderHook(api, { allow = IPC_PLUGINS, log = () => {} } = {}) {
  if (typeof api?.addPluginChannelListener !== "function") return false;   // 채널이 없는 예전 리스
  const told = new Set();
  await api.addPluginChannelListener(USAGE_CHANNEL, (message, info) => {
    try {
      const sender = String(info?.sender ?? ""); if (!allow.includes(sender)) return;
      const u = cleanUsage(message, sender); if (u) noteUsage(u);
      const k = `${sender}:${!!u}`; if (!told.has(k)) { told.add(k); log(u ? `${sender}에서 사용량을 받고 있어요` : `${sender}가 보낸 사용량의 모양이 규격과 달라 쓰지 않았어요`); }
    } catch (e) { log("사용량 받기 실패", e?.message ?? e); }
  });
  return true;
}
