// 2.4.0 숨은 영어 이름: 위키 이름이 한글(시로코)이고 에셋·로어북이 영어(Shiroko)일 때 같은 사람으로 찾기 위한 이름.
// 화면·요청에는 쓰지 않고, 초상 자동 선택·고르기 창·상태창 사진 찾기에만 쓴다(그때마다 로어북·에셋 이름에서 새로 계산 — 저장 데이터 안 바꿈).
//  ① 로어북: 그 인물 이름이 키에 있는 항목의 다른 영어 키(키 "시로코, Shiroko, 스나오카미")
//  ② 에셋·로어북 영어 단어: 한글 읽기(hangulReadings)가 그 인물 이름과 같은 것(Shiroko → 시로코)
import { hangulReadings } from "./useralias.js";

const norm = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/[\s_.\-']+/g, "");
const LATIN = /^[A-Za-z][A-Za-z .'_-]{1,40}$/;
const keysOf = (e) => [e?.key, e?.secondkey].flatMap((k) => String(k ?? "").split(",")).map((x) => x.trim()).filter(Boolean);

export function hiddenNames(names, { entries = [], labels = [] } = {}) {
  const want = new Set(names.map(norm).filter((x) => x.length >= 2)), out = new Map();
  const add = (n) => { const k = norm(n); if (k.length >= 2 && !want.has(k) && !out.has(k)) out.set(k, String(n).trim()); };
  for (const e of entries ?? []) {
    const ks = keysOf(e);
    if (ks.some((k) => want.has(norm(k)))) for (const k of ks) if (LATIN.test(k)) add(k);
  }
  const reads = (w) => { try { return hangulReadings(w).map(norm); } catch { return []; } };
  for (const l of labels ?? []) {
    const s = String(l ?? "").trim(); if (!LATIN.test(s)) continue;
    const words = s.split(/[\s_.\-]+/).filter((w) => w.length >= 2);
    // 전체 또는 이름을 이루는 단어 하나의 읽기가 인물 이름과 같으면(Alisa_Mikhailovna_Kujou → 아리사)
    if ([s, ...words].some((w) => reads(w.replace(/[\s_.\-]+/g, "")).some((r) => want.has(r)))) add(s);
  }
  return [...out.values()].slice(0, 8);
}
// 봇 카드 → 로어북 항목·에셋 이름 앞부분(캐릭터 이름 후보)
export function loreAndLabels(character, chat = null) {
  const entries = [...(character?.globalLore ?? []), ...(chat?.localLore ?? [])];
  const labels = new Set();
  for (const x of [...(character?.emotionImages ?? []), ...(character?.additionalAssets ?? [])]) {
    const n = String(x?.[0] ?? "").replace(/\.[a-z0-9]{2,5}$/i, "");
    const head = n.includes(".") ? n.split(".")[0] : n.split(/[_\s]/)[0];
    if (head) labels.add(head);
    if (n.includes(".")) labels.add(n.split(".")[0]);
  }
  for (const e of entries) for (const k of keysOf(e)) if (LATIN.test(k)) labels.add(k);
  return { entries, labels: [...labels] };
}
