// 인물 나이 확인(순수). 원래 data/pot/people-metric-ai.js에 있던 함수(10-27 이식본)를 되살려 성인 프로필 경로가 함께 쓴다.
// 12-12: 성인(adult)으로 확인된 인물만 성인 칸을 만든다. minor·unknown이면 만들지 않는다.
import { isCharacterOverviewSection } from './pot/relationship-mode.js';

const ageName=value=>String(value||'').normalize('NFC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export function ageEvidenceStatus(text){
  const value=String(text||'');if(/미성년|underage|\bminor\b|\bchild\b|초등학생|중학생/i.test(value))return'minor';
  const marked=[...value.matchAll(/(?:나이|\bage)\s*[:：=]?\s*(?:만\s*)?(\d{1,4})/gi)].map(match=>Number(match[1])),ages=marked.length?marked:[...value.matchAll(/(?:^|[^\d])(\d{1,4})\s*(?:세|살|years?\s*old|y\/o|yo\b)/gi)].map(match=>Number(match[1]));
  if(ages.length)return ages.some(age=>age<18)?'minor':'adult';
  if(/성인(?:이|은|도)?\s*(?:아니|아님|아닌)|not\s+(?:an?\s+)?adult/i.test(value))return'unknown';
  return /성인|\badult\b/i.test(value)?'adult':'unknown';
}
/** Use only preexisting owner information, never an age assertion from the generated response. */
export function peopleMetricAdultEvidence(person,references={}){
  if(person?.type!=='Character')return{status:'unknown',refs:[]};
  const own=(person.sections||[]).filter(section=>isCharacterOverviewSection(section)||/^(?:나이|age)$/i.test(String(section.heading||'').trim())).map(section=>section.body).join('\n'),direct=ageEvidenceStatus(own);
  const names=new Set([person.title,...(person.aliases||[])].map(ageName).filter(Boolean)),matched=Object.entries(references).filter(([,source])=>names.has(ageName(source.label))),find=matched.map(([ref,source])=>({ref,status:ageEvidenceStatus(source.content)})),minor=find.filter(item=>item.status==='minor'),adult=find.filter(item=>item.status==='adult');
  // 위키 개요는 AI가 쓴 글일 수 있어, 카드·로어북에 미성년 근거가 있으면 그쪽이 먼저다(원래 함수는 개요만 봤다)
  if(direct!=='unknown'&&!(direct==='adult'&&minor.length))return{status:direct,refs:['source:person']};
  return minor.length?{status:'minor',refs:minor.map(item=>item.ref)}:adult.length?{status:'adult',refs:adult.map(item=>item.ref)}:{status:'unknown',refs:[]};
}
export const AGE_BLOCK_TEXT=Object.freeze({minor:'미성년으로 적혀 있어 성인 칸을 만들지 않아요',unknown:'나이를 확인하지 못해 성인 칸을 만들지 않아요(카드·로어북·위키 기본 정보에 성인 나이가 있어야 해요)'});
