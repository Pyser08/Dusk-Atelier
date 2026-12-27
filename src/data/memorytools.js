// 인물 AI 도구(7단계 B): 리수폿 컨트롤러를 한 묶음으로 만든다. 턴 흐름이 켜져 있고 그 채팅이 열려 있어야 쓸 수 있다.
//   field   항목 하나를 AI로 작성   command  직접 지시로 변경안   metric  수치 변경안   refresh 인물 전체 다시 정리(표준·꼼꼼)
//   writer  수동 Writer(RP 본문을 붙여넣어 분석 → 변경안 검토 → 반영)  summary 인물·위키 요약 정리   recovery 모델 원문 JSON 붙여넣어 강제 반영   persona  내 이름(페르소나)   orphan  고아 정리
import { PeopleFieldController } from "../engine/pot/people-field.js";
import { PeopleCommandController } from "./pot/people-command.js";
import { PeopleMetricAIController } from "./pot/people-metric-ai.js";
import { PersonRefreshController } from "./pot/person-thorough-refresh.js";
import { WriterRecoveryController } from "./pot/writer-recovery.js";
import { PersonaNameController } from "../engine/pot/persona-name.js";
import { SummaryController } from "./pot/summary-controller.js";
import { WriterController } from "./pot/writer-controller.js";
import { PeopleImportController } from "./pot/people-import.js";
import { loreSlimmer } from "./loreslim.js";

const busyOf = (list) => () => list.some((c) => c && (c.status().running || ["running", "applying"].includes(c.status().phase)));

export function makeTools({ api, rt, sourceLibrary, llmCall }) {
  const base = { api, settingsStore: rt.settings, keyStore: rt.keys, wikiController: rt.wiki, traceStore: rt.trace };
  const llm = llmCall ? { llmCall } : {};
  const field = new PeopleFieldController({ ...base, ...llm });
  const command = new PeopleCommandController({ ...base, sourceLibrary, ...llm });
  const sourceReader = (settings, person) => field.sources(settings, person);
  const metric = new PeopleMetricAIController({ ...base, sourceReader, ...llm });
  const refresh = new PersonRefreshController({ ...base, sourceLibrary, sourceReader, ...llm });
  const summary = new SummaryController({ ...base });
  const writer = new WriterController({ ...base, sourceLibrary, ...llm });
  // 신고 #365: 로어북이 아주 많은 봇에서도 기본 성격을 만들 수 있게(그 인물과 상관없는 글은 빼고 읽는다)
  const slim = loreSlimmer(api), importer = new PeopleImportController({ ...base, api: slim.api }), runCharacters = importer.runCharacters.bind(importer);
  importer.runCharacters = (ids, opt) => { const docs = rt.wiki.snapshot?.()?.documents ?? {}; return slim.only((ids ?? []).flatMap((id) => [docs[id]?.title, ...(docs[id]?.aliases ?? [])]).filter(Boolean), () => runCharacters(ids, opt)); };
  const all = [field, command, metric, refresh, summary, writer, importer];
  const recovery = new WriterRecoveryController({ ...base, sourceLibrary, isBusy: busyOf([...all, rt.auto]) });
  const persona = new PersonaNameController({ api, settingsStore: rt.settings, wikiController: rt.wiki, isBusy: busyOf(all) });
  const dispose = () => { for (const c of [...all, recovery, persona]) { try { (c.dispose ?? c.destroy)?.call(c); } catch {} } };
  return { field, command, metric, refresh, summary, writer, importer, recovery, persona, busy: busyOf(all), dispose };
}
