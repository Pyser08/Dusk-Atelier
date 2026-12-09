// 출처: risupot 2.3.0 src/auto-wiki.mjs — 원작자 허락을 받아 이식 (addon-rebuild부터 Dusk 소스 — 직접 고침, 원본과 다른 곳은 주석)
import { automaticTrackingPolicy, trackedDocumentIds, trackingCallbackScope, trackingSelectionIds } from '../../engine/pot/auto-tracking.js';
import { extractRpAt, extractWriterRecentContext, messageText } from './chat-source.js';
import { callWriterModel } from './llm-client.js';
import { removePeopleContribution } from '../../engine/pot/people-profile.js';
import { effectiveRelationshipSettings } from '../../engine/pot/relationship-mode.js';
import { featureSettingsFor } from '../../engine/pot/settings.js';
import { collectWriterSeedSources } from '../../engine/pot/source-seed.js';
import { stageContextCount } from '../../engine/pot/stage-context.js';
import { chatTraceTurn } from './trace-turn.js';
import { failedAutoRecord, autoRetryDue, TURN_RETRY_MAX, refusedText } from '../../engine/autoretry.js';
import { loadUserActor } from '../../engine/pot/user-identity.js';
import { automaticRecordExpired, latestAssistantIndex } from '../../engine/pot/wiki-retention.js';
import { normalizeWikiScope, restoreWikiHistoryBatch } from '../../engine/pot/wiki-schema.js';
import { executeWriterBatches } from './writer-batch.js';
import { WriterCandidateHandoff } from '../../engine/pot/writer-handoff.js';
import { writerPartialMessage, writerValidationActivity } from '../../engine/pot/writer-partial.js';
import { writerReceiptHash } from './writer-receipts.js';
import { buildRouterWriterFilter } from '../../engine/pot/writer-targets.js';

async function identityHash(text) {
  try { const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(bytes)].map(v => v.toString(16).padStart(2, '0')).join(''); }
  catch { let h = 2166136261; for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const automaticSettingsState=settings=>JSON.stringify([settings.enabled,settings.autoWriterEnabled!==false,settings.trackedCharactersByScope||{},settings.routerFixedKeywordsByBot||{},settings.routerFixedOffByBot||{}]);
function classifyAutoFailure(error){const text=String(error?.message||error||'');if(text==='source-replaced')return['source-replaced','Writer 실행 중 대상 답변이 리롤되거나 삭제되어 반영하지 않았습니다. 새 답변은 따로 처리됩니다.'];if(text==='source-changed')return['source-changed','Writer 실행 중 RP 본문이 바뀌어 반영을 멈췄습니다. 이미지 플러그인 등이 본문을 고친다면 Flow의 본문 변경 검사를 OFF로 두세요.'];if(error?.name==='WriterBatchError')return['writer-batch','Writer 문서 묶음 처리에 실패했습니다.'];if(error?.name==='MetricEngineError')return['metric-policy','수치 정책 계산 또는 저장에 실패했습니다.'];if(error?.name==='WriterProposalError')return /target|대상/i.test(text)?['target-ref','대상 인물 참조를 확인할 수 없습니다.']:['json-contract','Writer 응답 형식 검증에 실패했습니다.'];if(/target|대상/i.test(text))return['target-ref','대상 인물 참조를 확인할 수 없습니다.'];if(/JSON|출력|contract/i.test(text))return['json-contract','Writer 응답 형식 검증에 실패했습니다.'];if(/인증|credential|Provider.*사용|HTTP (401|403)/i.test(text))return['credential','Writer Provider 인증 정보가 필요합니다.'];if(/Endpoint|Model.*설정|설정.*부족|지원하지 않습니다/i.test(text))return['model-config','Writer 모델 설정을 확인해주세요.'];if(/save|저장|concurrent-change/i.test(text))return['atomic-save','Wiki 저장 또는 동시 변경 검증에 실패했습니다.'];return['model-call','Writer 모델 호출에 실패했습니다.'];}
function safeFailureDetail(error){return['LlmClientError','WriterProposalError','WriterBatchError','MetricEngineError','LocalKeyError','ModelSettingsError'].includes(String(error?.name||''))?String(error.message||'').slice(0,600):'';}
function canonicalRepairDirective(error){const message=String(error?.message||error||'');const rules=[];if(/routine_dates/.test(message)){rules.push('ROUTINE_DATES: Remove routine dates, timestamps, and turn-by-turn ordering from the failing Character entry. For core.identity use no date. For core.knowledge merge facts by person or subject and use no YYYY-MM-DD or clock time; preserve who knows, believes, misunderstands, or does not know. For core.relationship retain only the present consequence of past events. For core.open_threads retain only unresolved obligations. Detailed dates already belong in Event or core.history.');}if(/over_target/.test(message))rules.push('OVER_TARGET: Rewrite the complete entry below target_chars. Remove decorative emotion repetition and obsolete intermediate steps before removing any unique fact, negation, boundary, or knowledge owner.');if(/diary_chronology/.test(message))rules.push('DIARY_CHRONOLOGY: Replace the sequence of turns with one compact statement of the current state and its still-relevant causes.');if(/duplicate_sentences/.test(message))rules.push('DUPLICATE_SENTENCES: Merge repeated facts and reactions so each fact appears once.');if(/resolved_thread/.test(message))rules.push('RESOLVED_THREAD: Remove completed, answered, cancelled, or superseded items and keep unresolved items only.');if(/event_date_order/.test(message))rules.push('EVENT_DATE_ORDER: Sort explicit Event dates from earliest to latest and merge repeated actions while preserving material causal order.');if(/바뀌지 않은 entry/.test(message))rules.push('UNCHANGED_ENTRY: Remove every unchanged upsert from documents[].entries instead of paraphrasing it.');if(/(?:^|\s)bootstrap_required Character/.test(message))rules.push('BOOTSTRAP_REQUIRED: Update the supplied existing Character document_ref. Do not create a new Character. Add at least one source:rp-supported core.current_state upsert; add other core entries only when confirmed RP supports them. A People profile is not Character Wiki state.');if(/speech_bootstrap_required/.test(message))rules.push('SPEECH_BOOTSTRAP_REQUIRED: Update the exact existing speaking Character with a target-specific core.speech upsert. Use the actual addressee and observed register or a conservative assessment. Preserve speech entries for every other target.');if(/새 Character.*core\.speech|초기 말투/.test(message))rules.push('INITIAL_SPEECH_REQUIRED: Every newly created Character needs at least one core.speech upsert for an actual conversation partner. Include companions and side characters, use actor:user only for a Character actually addressing the current user, and preserve directional asymmetry.');if(/새 문서 참조|new document|중복.*문서 참조/i.test(message))rules.push('NEW_DOCUMENT_REF: For each create operation use one unique ASCII reference matching exactly new:[A-Za-z0-9_-]+. Never reuse a new reference. For an update operation copy only an existing doc:* reference from document_catalog. Rewrite every link and target that points to a corrected new reference consistently.');if(/Writer upsert entry 필드 오류|upsert entry field/i.test(message))rules.push('UPSERT_FIELDS: Every upsert requires operation, slot_id, assertion, text, evidence_refs, and reason. Safe defaults may omit entry_ref only for a new or uniquely matched entry, target_refs when empty, context_key when null, label because JavaScript uses the trusted slot section, and links when empty. Never omit assertion, evidence_refs, or reason. Metric operations may omit target_refs only when empty and context_key only when null; init, transition, and derive still require evidence_refs and reason.');if(/entry 근거|Event 근거|근거 참조|evidence.*source/i.test(message))rules.push('EVIDENCE_REFS: For facts or changes confirmed by the completed current RP use exactly source:rp. Use a supplied source:seed_* only for an allowed stable base entry on a newly created Character or core.profile of an activated persistent Location, Faction, Item, Concept, or Other document. Never cite source:user, source:recent_context, source:metric_background, a doc:* reference, a label, or an invented source. Copy only exact allowed source_catalog keys.');
if(/mentioned Character/.test(message))rules.push('MENTIONED_CHARACTER_REVIEW: Reassess the exact existing Character refs named in mentioned_character_review. Update any changed current_state, relationship, speech, behavior, knowledge, or allowed metric. If confirmed RP truly changes nothing, return no_canonical_change issues tied to those document_ref values. Do not create a duplicate.');
if(/metric 근거 인용|metric evidence quote/i.test(message))rules.push('METRIC_EVIDENCE_QUOTE: evidence_quote must be a short exact contiguous quote copied from source:rp after ignoring whitespace and quotation marks; never paraphrase it and never copy from source:user. If no exact quote supports one metric event, remove only that event or metric operation. Preserve every valid document and People change. If no change remains, return issues:[{"code":"evidence_conflict","document_ref":null,"detail":"No exact confirmed-RP quote supports the proposed metric change."}].');
if(/누락 \[assertion\]|missing assertion/i.test(message))rules.push('ASSERTION_REQUIRED: Every upsert entry requires assertion. For an existing entry_ref copy its existing assertion exactly. For a slot whose assertions list has one value, use that sole value. Otherwise choose fact only for an objectively confirmed event/state and belief only for a character-held belief; never invent certainty.');
if(/읽기 전용|read.only/i.test(message))rules.push('READ_ONLY_DOCUMENT: Omit every update, metric operation, and People operation whose document_ref is listed in batch_contract.read_only_document_refs. Those documents are context for links and target identity only. Modify only batch_contract.writable_document_refs; a later batch will handle its own writable documents.');
if(/entry_ref.*(?:문서.*(?:slot|일치하지)|document.*slot)/i.test(message))rules.push('ENTRY_REF_MISMATCH: For an existing upsert copy the exact entry_ref belonging to the same document_ref and slot_id from document_catalog. Never edit, shorten, regenerate, or move an entry_ref between documents or slots. Use entry_ref:null only for a genuinely new entry with no matching existing entry.');
if(/silent Writer proposal|no_canonical_change.*(?:예시|상투)|mentioned Character no_canonical_change/.test(message))rules.push('SILENT_REVIEW: Reassess all document roles from confirmed RP and preserve every valid non-metric change. Never copy a generic no-change example. If mentioned_character_review.refs is nonempty and a Character truly did not change, return one no_canonical_change issue for each exact mentioned ref with a specific Korean detail naming the state, relationship, speech, behavior, knowledge, and metric aspects actually checked. Use document_ref:null only when no mentioned Character ref applies, and still explain the concrete scene fact that produced no persistent change. Never return all arrays and issues empty.');
if(/first_wiki_required/.test(message))rules.push('FIRST_WIKI_REQUIRED: The current Wiki is empty. Re-read source:rp and create at least one meaningful Character, Event, Scene, Location, or other persistent document that actually appeared. Include every required core.current_state, initial speech, metric setup, and enabled People initialization. Do not return global no_canonical_change.');
if(/required_metric_setup|intimacy trigger/.test(message))rules.push('REQUIRED_METRIC_SETUP: Emit every metric_initialization_contract.required_setups item exactly once. For a missing affinity.score, use only an evidence-supported baseline from [0,90,150,210,270,-25,-60,-100] for an established prior relationship or trusted active background; use 0 when evidence is insufficient. Never reinitialize an existing affinity value. A new confirmed-RP delta is separate. affinity taste derives from background or neutral choices. Lewdness openness init follows its required value/background rule, and a current intimacy trigger requires a separate source:rp delta. Never reinitialize an existing metric.');return rules.length?rules.join('\n'):'Rebuild every failing entry as compact current canon and obey its canonical_rule, target_chars, and compaction_reasons exactly.';}
export function repairWriterPrompt(originalPrompt, invalidOutput, error, requestRef){const compact=String(originalPrompt||'').includes('"relationship_only_mode":true'),format=compact?'Return one corrected minified single-line JSON object only, with no indentation, line breaks, or optional whitespace. Omit safe structural defaults allowed by output_contract.':'Return one corrected JSON object only under the full output_contract.';return `${originalPrompt}\n\n## OUTPUT REPAIR · CONTROL\nYour previous response failed validation. ${format} Do not explain, rename, or add fields. Preserve request_ref exactly as ${requestRef}. For canonical Character entries, replace chronology with compact current canon within target_chars while preserving unique facts, targets, negation, boundaries, and knowledge ownership. Omit every unchanged entry. Keep detailed chronology only in Event or core.history.\n\n## REQUIRED CORRECTION\n${canonicalRepairDirective(error)}\n\nValidation error: ${String(error?.message||'invalid output').slice(0,600)}\n\n<invalid_response>\n${String(invalidOutput||'').slice(0,60000)}\n</invalid_response>`;}
function retryableAutoRecords(scope){return scope?Object.values(scope.automation?.records||{}).filter(record=>!record.hidden&&(['pending','failed'].includes(record.status)||(record.status==='manual'&&record.errorCode==='rollback-conflict'))).sort((a,b)=>String(b.at).localeCompare(String(a.at))):[];}
function completedAutoRecord(scope,identity){return scope?Object.entries(scope.automation?.records||{}).find(([,record])=>record.identity===identity&&record.status==='completed')||null:null;}
// 새 응답(messageKey·identity, messageIndex 자리)을 기록하기 전에 되돌릴 옛 자동 기록 [열쇠, 기록 id] 목록(뒤 자리부터).
// 같은 자리의 다른 응답(고쳐 씀·리롤) + 이 자리부터 뒤에 있던, 지금 채팅에 없는 응답(여러 턴 삭제, 내 말·AI 말 자리가 엇갈린 경우 포함)
export function wikiRollbackTargets(automation,{messageKey,identity,messageIndex,chatIds}){
  const out=[],active=automation?.activeByMessage??{},records=automation?.records??{},same=active[messageKey];
  if(same&&same!==identity)out.push([messageKey,same]);
  for(const[key,oldId]of Object.entries(active)){const r=records[oldId];if(key!==messageKey&&r?.status==='completed'&&Number(r.messageIndex)>=messageIndex&&!chatIds.has(String(r.messageId)))out.push([key,oldId]);}
  return out.sort((x,y)=>Number(records[y[1]]?.messageIndex??0)-Number(records[x[1]]?.messageIndex??0));
}
export class AutoWikiController {
  constructor({ api, settingsStore, keyStore, wikiController, sourceLibrary, progressPanel = null, traceStore = null, scheduler = globalThis, llmCall = callWriterModel }) {
    this.api = api; this.settingsStore = settingsStore; this.keyStore = keyStore; this.wikiController = wikiController; this.sourceLibrary = sourceLibrary; this.progressPanel = progressPanel; this.traceStore=traceStore; this.scheduler = scheduler; this.llmCall = llmCall;
    this.reviewHandoff = new WriterCandidateHandoff();
    this.settingsState = automaticSettingsState(settingsStore.snapshot());
    this.activeRequests = new Map(); this.pendingWrites = new Map();
    this.phase = 'idle'; this.message = ''; this.hook = 'pending'; this.retrying=false; this.timers = new Map(); this.queues = new Map(); this.idleWaiters=new Map(); this.processingKeys = new Set(); this.generation = 0; this.disposed = false; this.listeners = new Set(); this.lastJob = null;
  }
  status() { const settings=this.settingsStore.snapshot(),trackedCount=trackedDocumentIds(settings,this.wikiController?.snapshot?.()).length;return { phase: this.phase, message: this.message, hook: this.hook, retrying:this.retrying, ready: this.hook === 'ready', autoEnabled: settings.autoWriterEnabled !== false, globalEnabled: Boolean(settings.enabled),trackedCount,trackingEnabled:trackedCount>0 }; }
  subscribe(fn) { this.listeners.add(fn); fn(this.status()); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) try { fn(this.status()); } catch {} }
  enabled(scope=undefined) { const settings=this.settingsStore.snapshot();if(!settings.enabled||this.disposed)return false;if(settings.autoWriterEnabled!==false)return true;if(scope===undefined)return Object.values(settings.trackedCharactersByScope||{}).some(ids=>Array.isArray(ids)&&ids.length);if(!scope)return false;return scope.documents?trackedDocumentIds(settings,scope).length>0:trackingSelectionIds(settings,scope).length>0; }
  syncSettings() { const settings=this.settingsStore.snapshot(),state=automaticSettingsState(settings);if(state===this.settingsState)return;this.settingsState=state;this.invalidate({releaseAsIdle:Boolean(settings.enabled)});if(this.enabled()){this.message=settings.autoWriterEnabled!==false?'다음 새 RP부터 자동 Writer와 선택한 인물 추적을 실행합니다.':'다음 새 RP부터 선택한 인물만 자동 추적합니다.';this.emit();} }
  rollbackCancelledWrite(store, pending) {
    if(this.pendingWrites.get(store)!==pending)return;
    if(store.snapshot().revision===pending.revision){
      const rolledBack=store.rollbackUnsaved(pending.before);
      // The scope already reached storage. Only retry that same saved snapshot;
      // the cancelled generation must never authorize a new automatic patch.
      if(!rolledBack&&store.scopeWrittenRevision===pending.revision)store.canPersist=()=>Boolean(this.settingsStore.snapshot().enabled)&&store.snapshot().revision===pending.revision;
    }
    this.pendingWrites.delete(store);
  }
  async persistCurrent(store, next, generation) {
    const current=()=>this.enabled(store.snapshot())&&generation===this.generation;
    if(!current())throw new Error('source-changed');
    const snapshot=store.snapshot(),previous=this.pendingWrites.get(store),before=previous?.revision===snapshot.revision?previous.before:snapshot;
    store.replace(()=>next,{canPersist:current});
    const pending={before,revision:store.snapshot().revision,generation};this.pendingWrites.set(store,pending);
    await store.flush();
    if(!current()){this.rollbackCancelledWrite(store,pending);throw new Error('source-changed');}
    if(store.status().phase!=='save-error'&&this.pendingWrites.get(store)===pending)this.pendingWrites.delete(store);
  }
  async callAutomaticModel(controller, generation, api, keys, preset, prompt, options={}) {
    if(controller.signal.aborted||!this.enabled()||generation!==this.generation)throw new Error('source-changed');
    let remove=()=>{};
    const cancelled=new Promise((_,reject)=>{const abort=()=>reject(new Error('source-changed'));controller.signal.addEventListener('abort',abort,{once:true});remove=()=>controller.signal.removeEventListener('abort',abort);});
    try{return await Promise.race([Promise.resolve().then(()=>{if(controller.signal.aborted)throw new Error('source-changed');return this.llmCall(api,keys,preset,prompt,{...options,signal:controller.signal});}),cancelled]);}
    finally{remove();}
  }
  onOutput = arg => { this.schedule(arg); };
  schedule(arg) {
    if(!this.enabled(trackingCallbackScope(arg)))return false;
    const snapshotItem = arg?.chat?.message?.[arg.messageIndex], key = `${arg?.characterIndex}:${arg?.chatIndex}:${arg?.messageIndex}:${messageText(snapshotItem)}:${this.generation}`;
    if (this.processingKeys.has(key) || this.timers.has(key)) return false; const generation = this.generation; this.lastJob = arg;
    const scopeKey = `${arg.characterIndex}:${arg.chatIndex}`;
    this.timers.set(key, this.scheduler.setTimeout(() => { this.timers.delete(key); if (!this.enabled() || generation !== this.generation){if(this.retrying&&generation===this.generation){this.retrying=false;this.emit()}this.notifyIdle(scopeKey);return} this.processingKeys.add(key); const queue = this.queues.get(scopeKey) || Promise.resolve(); const next = queue.then(() => this.process(arg, generation)).catch(() => {}).finally(() => { this.processingKeys.delete(key); if (this.queues.get(scopeKey) === next) this.queues.delete(scopeKey);if(this.retrying&&generation===this.generation){this.retrying=false;this.emit()} this.notifyIdle(scopeKey); }); this.queues.set(scopeKey, next); }, 120));return true;
  }
  async process(arg, generation) {
    let failureStore = null, failureRecordKey = '', failureIdentity = '', progressToken = null, turnTry = 0;
    const callbackScope=trackingCallbackScope(arg);if (!this.enabled(callbackScope) || generation !== this.generation) return;
    let jobStore=null;const controller=new AbortController(),isCurrent=()=>this.enabled(jobStore?jobStore.snapshot():callbackScope)&&generation===this.generation&&!controller.signal.aborted;
    this.activeRequests.set(controller,null);
    this.phase = 'running'; this.message = '확정 RP의 Wiki 변경안을 만드는 중'; this.emit();
    try {
      const chat = await this.api.getChatFromIndex(arg.characterIndex, arg.chatIndex), item = chat?.message?.[arg.messageIndex];
      if (!item || !['char', 'assistant', 'bot', 'model'].includes(String(item.role).toLowerCase())) throw new Error('not-assistant');
      const content = messageText(item); if (!content) throw new Error('empty');
      const callbackItem = arg?.chat?.message?.[arg.messageIndex], callbackContent = messageText(callbackItem), callbackId = String(callbackItem?.chatId || callbackItem?.id || `index:${arg.messageIndex}`);
      const messageId = String(item.chatId || item.id || `index:${arg.messageIndex}`), messageKey = `m_${await identityHash(messageId)}`, hash = await identityHash(`${messageId}\n${content}`), identity = `source_${hash}`;
      const sourceCheck=this.settingsStore.snapshot().writerSourceCheckEnabled===true;
      if (callbackId !== messageId) throw new Error('source-replaced');
      if (sourceCheck && callbackContent !== content) throw new Error('source-changed');
      if (!this.enabled() || generation !== this.generation) return;
      let target = await this.wikiController.scopeManager.resolveAt(arg.char, chat, arg.characterIndex, arg.chatIndex);
      if (target.duplicate) {
        const sourceMeta = { characterId: target.characterId, chatKey: target.sourceChatKey, characterName: target.characterName, chatName: target.chatName }, targetMeta = { characterId: target.characterId, chatKey: target.candidateChatKey, characterName: target.characterName, chatName: target.chatName };
        const forked = await this.wikiController.repository.forkScope(sourceMeta, targetMeta, { canWrite: () => this.enabled() && generation === this.generation }); if (!isCurrent()) return; if (!forked || !await this.wikiController.scopeManager.pin(target.characterIndex, target.chatIndex, target.chat, target.candidateChatKey)) throw new Error('fork-failed'); this.wikiController.scopeManager.completeFork(target.characterId, target.chatIndex, target.sourceChatKey); target = { ...target, available: true, chatKey: target.candidateChatKey };
      }
      if (!isCurrent()) return; if (!target.available) throw new Error('wiki-unavailable');
      const metadata = { characterId: target.characterId, chatKey: target.chatKey, characterName: target.characterName, chatName: target.chatName }, store = await this.wikiController.repository.openScope(metadata, { refresh: true }); let scope = store.snapshot();jobStore=store;if(!isCurrent()){if(generation===this.generation){this.phase='idle';this.message='이 채팅에 추적할 인물이 없습니다.';this.emit();}return;}
      if (store.status().phase === 'save-error') { await store.retry(); if (store.status().phase === 'save-error') throw new Error('target-save'); scope = store.snapshot(); if (!isCurrent()) return; }
      const completed = completedAutoRecord(scope,identity); if (completed) { this.phase = 'completed'; this.message = '이미 반영된 RP'; this.emit(); return; }
      if(automaticRecordExpired(scope,{messageIndex:arg.messageIndex,messageKey,identity,latestAssistantIndex:latestAssistantIndex(chat)})){this.phase='manual';this.message='이전 자동 기록이 정리된 범위입니다. 중복 반영을 막기 위해 자동 갱신하지 않았습니다. 필요하면 수동 Writer를 사용해주세요.';this.emit();return;}
      // 11-21 제보: 이미 알린 실패를 입력마다 다시 ‘실패’로 알리지 않는다. 시간이 지났으면 자동으로 한 번 다시 하고, 아니면 조용히 기다린다(phase 'waiting'은 알림·실패 기록을 만들지 않음)
      const failedBefore=failedAutoRecord(scope,identity,{manual:arg.manualRetry});let autoTry=0;
      // 12-06 미해결 기록: 다음 턴에 함께 다시 하는 것(catchUp)은 응답마다 TURN_RETRY_MAX번까지(시간 간격 검사는 안 함)
      if(failedBefore&&arg.catchUp){if((failedBefore.turnTry??0)>=TURN_RETRY_MAX){this.phase='waiting';this.message='이 응답의 자동 기록은 여러 번 실패했어요. 알림의 ‘다시 시도’로 다시 기록할 수 있어요.';this.emit();return;}turnTry=(failedBefore.turnTry??0)+1;}
      else if(failedBefore){if(!autoRetryDue(failedBefore)){this.phase='waiting';this.message='이 응답의 자동 기록은 실패했어요. 알림의 ‘다시 시도’로 다시 기록할 수 있어요.';this.emit();return;}autoTry=(failedBefore.autoTry??0)+1;}
      const traceMetadata={...metadata,turnNumber:chatTraceTurn(chat,arg.messageIndex)};this.traceStore?.ensurePipeline?.(traceMetadata);progressToken=this.progressPanel?.writerStart()??null;this.activeRequests.set(controller,progressToken);
      // Same message edited, or (V29) a reroll/replacement: the host gives the new answer a new chatId at the same position,
      // so a completed record at this index whose message no longer exists in the chat is superseded as well.
      const chatIds=new Set((Array.isArray(chat?.message)?chat.message:[]).map((entry,index)=>String(entry?.chatId||entry?.id||`index:${index}`)));
      // 12-09: 여러 턴을 지우고 다시 진행하면 같은 자리 하나만 되돌려 뒤쪽 응답의 변경이 남았다 → wikiRollbackTargets
      const rollbackTargets=wikiRollbackTargets(scope.automation,{messageKey,identity,messageIndex:arg.messageIndex,chatIds});
      for (const [rollbackIndex,[rollbackKey,oldIdentity]] of rollbackTargets.entries()) {
        const old = scope.automation.records[oldIdentity]; if (!old || old.status !== 'completed') throw new Error('rollback-missing');
        let rollback = normalizeWikiScope(scope),rollbackRef=rollbackIndex?`${hash}_${rollbackIndex}`:hash;
        try { rollback=restoreWikiHistoryBatch(rollback,old.historyIds,{requestRef:`req:rollback_${rollbackRef}`,batchRef:`batch:rollback_${rollbackRef}`}); }
        // 2.2.18: 그새 직접 고친 문서라 되돌릴 수 없으면 이전 응답의 변경은 그대로 두고(superseded) 새 응답은 계속 기록한다(예전엔 여기서 멈춰 새 정보가 안 들어감).
        catch { const kept = normalizeWikiScope(scope); kept.automation.records[oldIdentity].status = 'superseded'; delete kept.automation.activeByMessage[rollbackKey]; kept.revision++; kept.scope.updatedAt = new Date().toISOString(); await this.persistCurrent(store,kept,generation); if (store.status().phase === 'save-error') throw new Error('rollback-save'); scope = store.snapshot(); continue; }
        rollback=removePeopleContribution(rollback,old.identity);rollback.automation.records[oldIdentity].status = 'rolled-back';if(rollback.writerReceipts)delete rollback.writerReceipts[old.requestRef]; delete rollback.automation.activeByMessage[rollbackKey]; rollback.revision++; rollback.scope.updatedAt = new Date().toISOString();
        await this.persistCurrent(store,rollback,generation); if (store.status().phase === 'save-error') throw new Error('rollback-save'); scope = store.snapshot();
      }
      const reusable = Object.entries(scope.automation.records).find(([, record]) => record.identity === identity && ['pending','failed'].includes(record.status));
      const attempt = reusable?.[0] || `attempt_${hash.slice(0,16)}_${Date.now().toString(36)}`, requestRef = reusable?.[1].requestRef || `req:auto_${hash.slice(0,24)}_${Date.now().toString(36)}`;
      const pending = normalizeWikiScope(scope),pendingAt=new Date().toISOString(); pending.automation.records[attempt] = { identity, messageId, contentHash: hash, requestRef, batchRef: '', historyIds: [], status: 'pending', at: pendingAt, ...(autoTry ? { autoTry } : {}), ...(turnTry ? { turnTry } : {}), characterIndex: arg.characterIndex, chatIndex: arg.chatIndex, messageIndex: arg.messageIndex, messageKey, documentCount: 0 }; pending.automation.lastStatus={phase:'pending',identity:attempt,at:pendingAt}; pending.revision++; pending.scope.updatedAt = pendingAt; await this.persistCurrent(store,pending,generation); if (store.status().phase === 'save-error') throw new Error('pending-save'); scope = store.snapshot(); const pendingRevision = scope.revision, settingsRevision = this.settingsStore.status().revision; failureStore = store; failureRecordKey = attempt; failureIdentity = identity;
      const userIdentity=await loadUserActor(this.api,chat,{characterId:scope.scope.characterId,chatKey:scope.scope.chatKey,characterIndex:arg.characterIndex,chatIndex:arg.chatIndex,character:arg.char});
      const handoff=await this.reviewHandoff.match({scope:metadata,characterIndex:arg.characterIndex,chatIndex:arg.chatIndex,chat,messageIndex:arg.messageIndex,withNewCharacters:true}),candidateDocumentIds=handoff.documentIds,newCharacterCandidates=handoff.newCharacters;
      const recent = extractRpAt(chat, arg.messageIndex),recentContext=extractWriterRecentContext(chat,arg.messageIndex,{pairs:stageContextCount(this.settingsStore.snapshot(),'writer')}).content,settings=effectiveRelationshipSettings(featureSettingsFor(this.settingsStore.rawSnapshot?.()??this.settingsStore.snapshot(),scope.scope.characterId)),sameCurrent=await(async()=>{try{return await this.api.getCurrentCharacterIndex()===arg.characterIndex&&await this.api.getCurrentChatIndex()===arg.chatIndex}catch{return false}})(),seedBundle=await collectWriterSeedSources(this.api,{character:arg.char,rpText:content,wikiScope:scope,candidateDocumentIds,candidateNames:newCharacterCandidates,userIdentity,allowLore:sameCurrent,searchExistingLore:settings.writerSearchExistingLore===true,peopleProfileEnabled:settings.peopleProfileEnabled!==false,isCurrent:async()=>await this.api.getCurrentCharacterIndex()===arg.characterIndex&&await this.api.getCurrentChatIndex()===arg.chatIndex}),preset = settings.models.stages.writer.mode === 'dedicated' ? settings.models.stages.writer.preset : settings.models.shared;
      const activity=automaticTrackingPolicy(settings,scope,buildRouterWriterFilter(scope,settings)),ownerFilter=activity.ownerFilter,trackedDocumentIds=activity.trackedDocumentIds;
      const traceSkills=['core',...Object.entries(settings.features).filter(([,feature])=>feature.enabled).map(([id])=>id)],sharedBatchRef=`batch:${requestRef}`,batchResult=await executeWriterBatches({input:{sourceLibrary:this.sourceLibrary,settings,wikiScope:scope,userIdentity,ownerFilter,trackedDocumentIds,allowCreate:activity.allowCreate,candidateDocumentIds:[...new Set([...trackedDocumentIds,...candidateDocumentIds])],newCharacterCandidates:activity.allowCreate?newCharacterCandidates:[],rpText:content,sourceIdentity:{assistantId:messageId,assistantHash:await writerReceiptHash(content)},userText:recent.user?.text||'',recentContext,requestRef,seedSources:seedBundle.sources},preset,api:this.api,keyStore:this.keyStore,llmCall:(...args)=>this.callAutomaticModel(controller,generation,...args),traceStore:this.traceStore,traceScope:traceMetadata,traceSkills,batchRef:sharedBatchRef,contributionRef:identity,repairPrompt:repairWriterPrompt,onProgress:(batch,total)=>this.progressPanel?.writerBatch?.(progressToken,batch,total),isCurrent:()=>isCurrent()&&store.snapshot().revision===pendingRevision&&this.settingsStore.status().revision===settingsRevision});
      const fresh = await this.api.getChatFromIndex(arg.characterIndex, arg.chatIndex), freshItem = fresh?.message?.[arg.messageIndex]; if (!freshItem || String(freshItem.chatId || freshItem.id || `index:${arg.messageIndex}`) !== messageId) throw new Error('source-replaced'); if (sourceCheck && messageText(freshItem) !== content || !isCurrent()) throw new Error('source-changed');
      if (store.snapshot().revision !== pendingRevision || this.settingsStore.status().revision !== settingsRevision) throw new Error('concurrent-change');
      const outputDocuments=batchResult.outputs.flatMap(output=>output.documents),applied=batchResult.scope,history=applied.history.filter(event=>event.requestRef===requestRef),batchRef=sharedBatchRef,affectedIds=[...new Set(history.map(event=>event.documentId))],metricReports=batchResult.reports.map(report=>report.metric),peopleReports=batchResult.reports.map(report=>report.people),peopleAffectedIds=peopleReports.flatMap(report=>[...(report.changedDocumentIds||[])]),displayAffectedIds=[...new Set([...affectedIds,...peopleAffectedIds])];
      const summary={created:outputDocuments.filter(d=>d.operation==='create').length,updated:Math.max(0,affectedIds.length-outputDocuments.filter(d=>d.operation==='create').length),removed:0,upsertedEntries:outputDocuments.flatMap(d=>d.entries).filter(e=>e.operation==='upsert').length,removedEntries:outputDocuments.flatMap(d=>d.entries).filter(e=>e.operation==='remove').length,metricOpsApplied:metricReports.reduce((sum,report)=>sum+(report.applied||0),0),metricOpsIgnored:metricReports.reduce((sum,report)=>sum+(report.ignored||0),0)+Number(batchResult.salvagedMetricEvents||0),peopleInitialized:peopleReports.reduce((sum,report)=>sum+(report.initialized||0),0),peopleObserved:peopleReports.reduce((sum,report)=>sum+(report.observed||0),0),peopleReviewReady:peopleReports.reduce((sum,report)=>sum+(report.reviewReady||0),0),affected:displayAffectedIds.slice(0,32).map(id=>({type:applied.documents[id]?.type||'Other',title:applied.documents[id]?.title||'Untitled'})),saved:true,repairAttempted:batchResult.repairAttempted,batchCount:batchResult.batchCount}; applied.automation.records[attempt] = { ...applied.automation.records[attempt], batchRef, historyIds: history.map(event => event.id), status: 'completed', ...(writerValidationActivity(batchResult.validationSummary)?{validation:writerValidationActivity(batchResult.validationSummary)}:{}), failureDetail:writerPartialMessage(batchResult.validationSummary,batchResult.assemblies[0]?.catalog).slice(0,600), errorCode:'', failureReason:'', at: new Date().toISOString(), documentCount: affectedIds.length, summary }; if(!writerValidationActivity(batchResult.validationSummary))delete applied.automation.records[attempt].validation; for(const r of Object.values(applied.automation.records))if(r.status==='manual'&&r.errorCode==='rollback-conflict'&&r.messageIndex===arg.messageIndex)r.hidden=true; applied.automation.activeByMessage[messageKey] = attempt; applied.automation.lastStatus = { phase: 'completed', identity: attempt, at: new Date().toISOString() }; applied.revision++; applied.scope.updatedAt = new Date().toISOString();
      await this.persistCurrent(store,applied,generation); if (store.status().phase === 'save-error') throw new Error('apply-save');
      this.autoRetries=0;this.phase = 'completed'; this.message = settings.relationshipOnlyMode?(displayAffectedIds.length?`최근 확정 RP의 인물정보를 자동 반영했습니다 · 관계 Writer ${batchResult.batchCount}개 묶음`:`이번 RP에서 새로 반영할 인물관계 변화가 없었습니다 · 관계 Writer ${batchResult.batchCount}개 묶음`):affectedIds.length?`최근 확정 RP를 Wiki에 자동 반영했습니다 · Writer ${batchResult.batchCount}개 묶음`:`이번 RP에서 새로 반영할 Wiki 변경이 없었습니다 · Writer ${batchResult.batchCount}개 묶음`;
      if(batchResult.validationSummary?.rejected||batchResult.validationSummary?.normalized)this.message+=` · 일부 제외/정리 ${batchResult.validationSummary.rejected+batchResult.validationSummary.normalized}건 (Inspector 확인)`;
      this.progressPanel?.writerSuccess(progressToken,summary);
    } catch (error) { if (isCurrent()) { const[stage,reason]=classifyAutoFailure(error),detail=safeFailureDetail(error);this.phase = error?.message === 'concurrent-change' ? 'manual' : 'failed'; this.message=(this.phase==='manual'?'수동 확인 필요 · ':'')+reason+(detail?' · '+detail:'')+' Main RP는 그대로 유지됩니다.'; if(['source-changed','source-replaced'].includes(error?.message)){if(progressToken!==null)this.progressPanel?.hide(progressToken)}else if(progressToken!==null)this.progressPanel?.writerFailure(progressToken,detail||reason);const refused=refusedText(error?.message);
      // 12-06: 형식 오류 즉시 재시도(2.5초 뒤 2번)를 없앴다 — 미해결로 두고 다음 턴에 새 응답과 함께 차례로 다시 한다(memoryturn catchUp)
      if(this.phase==='failed'&&!refused&&!['source-changed','source-replaced'].includes(stage)&&turnTry<TURN_RETRY_MAX)this.message+=` · 미해결로 두고 다음 턴에 함께 다시 정리해요 (${turnTry}/${TURN_RETRY_MAX})`; if (failureStore && failureRecordKey) { try { const failed = failureStore.snapshot(), record=failed.automation.records[failureRecordKey]; if (record&&record.status!=='completed') { record.status = 'failed'; record.errorCode = stage;if(refused)record.refused=true;record.failureReason=reason;record.failureDetail=detail;if(error.validationActivity)record.validation=error.validationActivity; failed.automation.lastStatus = { phase: 'failed', identity: failureRecordKey, at: new Date().toISOString() }; failed.revision++; failed.scope.updatedAt = new Date().toISOString(); await this.persistCurrent(failureStore,failed,generation); } } catch {} } } }
    finally { this.activeRequests.delete(controller);if(generation===this.generation&&!this.enabled(jobStore?jobStore.snapshot():callbackScope)){if(progressToken!==null)this.progressPanel?.hide?.(progressToken);if(!this.activeRequests.size){this.phase='idle';this.message='이 채팅의 자동 추적을 중지했습니다.';this.emit();}} }
    if (!isCurrent()) return;
    this.emit();
  }
  async retry() {
    if (!this.enabled(this.wikiController.snapshot())||this.retrying) return false;
    const generation=this.generation;
    const scope = this.wikiController.snapshot(), record = retryableAutoRecords(scope)[0], fallback=this.lastJob;if(!record&&!fallback)return false;
    this.retrying=true;this.phase='running';this.message='자동 기록 재시도를 처리 중입니다.';this.emit();
    if (this.hook !== 'ready' && this.retryHook) { await this.retryHook(); if(!this.enabled()||generation!==this.generation)return false; if(this.hook!=='ready'){this.retrying=false;this.phase='failed';this.message='자동 기록 요청 훅을 준비하지 못했습니다.';this.emit();return false;} }
    let job=fallback;
    if(record)try { const chat = await this.api.getChatFromIndex(record.characterIndex, record.chatIndex), char = typeof this.api.getCharacterFromIndex === 'function' ? await this.api.getCharacterFromIndex(record.characterIndex) : await this.api.getCharacter(); if (chat && char) job={ char, chat, characterIndex: record.characterIndex, chatIndex: record.chatIndex, messageIndex: record.messageIndex }; } catch {}
    if(!this.enabled()||generation!==this.generation)return false;
    const scheduled=Boolean(job&&this.schedule({...job,manualRetry:true}));if(!scheduled){this.retrying=false;this.phase='failed';this.message='자동 기록 재시도 대상을 준비하지 못했습니다.';this.emit();}return scheduled;
  }
  scopeBusy(scopeKey){return this.queues.has(scopeKey)||[...this.timers.keys()].some(key=>key.startsWith(scopeKey+':'))}
  notifyIdle(scopeKey){if(this.scopeBusy(scopeKey))return;const waiters=this.idleWaiters.get(scopeKey)||[];this.idleWaiters.delete(scopeKey);for(const done of waiters)done(true)}
  waitForScope(characterIndex,chatIndex,{timeoutMs=null}={}){const key=`${characterIndex}:${chatIndex}`;if(!this.enabled()||!this.scopeBusy(key))return Promise.resolve(true);return new Promise(resolve=>{let settled=false,timer=null;const finish=value=>{if(settled)return;settled=true;if(timer!==null)this.scheduler.clearTimeout(timer);resolve(value)};if(Number.isFinite(timeoutMs)&&timeoutMs>=0)timer=this.scheduler.setTimeout(()=>finish(false),timeoutMs);const list=this.idleWaiters.get(key)||[];list.push(finish);this.idleWaiters.set(key,list)})}
  setHook(state) { this.hook = state; this.emit(); }
  invalidate({releaseAsIdle=false}={}) {
    this.reviewHandoff.clear(); this.generation++; this.lastJob=null;
    for(const[controller,token]of this.activeRequests){controller.abort();if(token!==null)this.progressPanel?.hide?.(token);}this.activeRequests.clear();
    for(const[store,pending]of this.pendingWrites){if(store.worker)void store.flush().then(()=>this.rollbackCancelledWrite(store,pending));else this.rollbackCancelledWrite(store,pending);}
    for (const timer of this.timers.values()) this.scheduler.clearTimeout(timer);this.timers.clear();this.queues.clear();this.processingKeys.clear();
    for(const list of this.idleWaiters.values())for(const done of list)done(releaseAsIdle);this.idleWaiters.clear();
    this.retrying=false;this.phase='idle';this.message='자동 Writer가 중지됐습니다.';this.emit();
  }
  dispose() { this.disposed = true; this.invalidate(); this.listeners.clear(); }
}

class AutoHookManager {
  constructor(api, controller, { scheduler = globalThis } = {}) { this.api = api; this.controller = controller; this.scheduler = scheduler; this.state = 'pending'; this.timer = null; this.worker = null; this.attemptedRetry = false; this.listener = arg => { controller.onOutput(arg); }; }
  async ensure() {
    if (this.worker) return await this.worker;
    this.worker = this.ensureOnce(); try { return await this.worker; } finally { this.worker = null; }
  }
  async ensureOnce() {
    if (this.state === 'ready' || this.state === 'disposed') return this.state;
    if (typeof this.api.addRisuChatListener !== 'function') { this.state = 'unsupported'; this.controller.setHook(this.state); return this.state; }
    try {
      if (typeof this.api.requestPluginPermission === 'function' && !await this.api.requestPluginPermission('replacer')) { this.state = 'denied'; this.controller.setHook(this.state); return this.state; }
      if (this.state === 'failed' && typeof this.api.removeRisuChatListener === 'function') try { await this.api.removeRisuChatListener('output', this.listener); } catch {}
      await this.api.addRisuChatListener('output', this.listener); this.state = 'ready';
    }
    catch { this.state = 'failed'; if (!this.attemptedRetry) { this.timer = this.scheduler.setTimeout(() => { this.timer = null; this.attemptedRetry = true; void this.ensure(); }, 750); } }
    this.controller.setHook(this.state); return this.state;
  }
  async dispose() { this.state = 'disposed'; if (this.timer !== null) this.scheduler.clearTimeout(this.timer); this.controller.dispose(); try { if (typeof this.api.removeRisuChatListener === 'function') await this.api.removeRisuChatListener('output', this.listener); } catch {} }
}
