// 12-14 등급 다시 매기기 실행: AI 호출은 저장 잠금 밖에서 하고, 받은 만큼만 한 번에 저장한다. 중간에 멈추거나 실패해도 받은 몫은 남는다.
import { runAITask } from "../engine/runai.js";
import { gradeMessages, parseGrades } from "../engine/bardwikiadapt.js";
import { applyRegrade, REGRADE_BATCH } from "../engine/regrade.js";
import { PERSON_CAP } from "../engine/memorygrade.js";

export async function regradeFolder(api, { store, chaId, chatId, model, plan, signal, onProgress = () => {}, ask = runAITask }) {
  const grades = new Map(); let error = null, missed = 0;
  for (let i = 0; i < plan.items.length; i += REGRADE_BATCH) {
    const part = plan.items.slice(i, i + REGRADE_BATCH);
    onProgress(Math.floor(i / REGRADE_BATCH) + 1, plan.calls);
    try {
      const got = parseGrades(await ask("기억 중요도 매기기", api, gradeMessages(part), model, signal));
      for (const it of part) { if (got[it.id]) grades.set(it.key, got[it.id]); else missed++; }
    } catch (e) { error = e; break; }
  }
  if (!grades.size) { if (error) throw error; throw new Error("AI가 등급을 돌려주지 않았어요. 다른 모델로 다시 해 주세요."); }
  const res = await store.updateFolder(chaId, chatId, (f, idx) => applyRegrade(f, grades, { cap: idx?.settings?.personCap ?? PERSON_CAP }));
  return { ...res, missed, error };
}
