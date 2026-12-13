// 영문·한글 이름이 같은 사람인지 소리로 견주기 (순수, 12-13 신고 #182): 'Tak Sebin (탁세빈)' 봇에서 탁세빈·세빈·Tak Sebin이 다른 사람으로 갈라졌다.
// 한 이름 안에 둘 다 적혀 있으면(괄호) 자동으로 같은 사람, 따로 적힌 이름은 소리만 같은 다른 사람일 수 있어 '같은 사람 같아요' 제안에만 쓴다.
import { hangulReadings } from "./useralias.js";
import { KO_SURNAMES, sameKoreanPerson } from "./namekr.js";
const CHO = "g kk n d tt r m b pp s ss  j jj ch k t p h".split(" "), JUNG = "a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i".split(" "), JONG = " k k k n n n t l k m l l l p l m p p t t ng t t k t p t".split(" ");
const LATIN = /^[a-z][a-z' .-]*$/i, HANGUL = /^[가-힣][가-힣 ]*$/, nk = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "");
const roman = (s) => [...nk(s)].map((ch) => { const n = ch.charCodeAt(0) - 0xac00; return CHO[Math.floor(n / 588)] + JUNG[Math.floor(n / 28) % 21] + JONG[n % 28]; }).join("");
// 표기 흔들림(g/k, eo/o/u 없는 쪽, ee/i, h 꼬리)을 한 모양으로. 세빈/수빈처럼 모음이 다른 이름은 갈린다
const fold = (s) => nk(s).replace(/[^a-z]/g, "").replace(/oo|ou/g, "u").replace(/ee/g, "i").replace(/eo/g, "o").replace(/eu/g, "u").replace(/ae/g, "e").replace(/sh/g, "s").replace(/ch|j/g, "c").replace(/h(?![aeiou])/g, "").replace(/[yw]/g, "")
  .replace(/[gq]/g, "k").replace(/d/g, "t").replace(/b/g, "p").replace(/r/g, "l").replace(/(.)\1+/g, "$1");
const SUR = { lee: "이", yi: "이", rhee: "이", park: "박", pak: "박", choi: "최", lim: "임", rim: "임", im: "임", jung: "정", chung: "정", noh: "노", roh: "노", no: "노", ryu: "류", yoo: "유", you: "유" };
const sameWord = (latin, ko) => fold(latin) === fold(roman(ko)) || hangulReadings(latin).some((r) => nk(r) === nk(ko));
const sameSur = (latin, ko) => SUR[nk(latin)] === ko || fold(latin) === fold(roman(ko));
function latinKo(la, ko) {
  const k = nk(ko), words = la.trim().split(/\s+/); if (k.length < 2 || nk(la).length < 3) return false;
  if (sameWord(la, k)) return true;
  const sur = k.length >= 3 && KO_SURNAMES.has(k[0]) ? k[0] : "", given = sur ? k.slice(1) : "";
  if (words.length === 1) return !!given && sameWord(la, given);                    // Sebin · 탁세빈
  for (const [s, g] of [[words[0], words.slice(1).join("")], [words.at(-1), words.slice(0, -1).join("")]]) {   // 성 이름 · 이름 성
    if (sur && sameSur(s, sur) && sameWord(g, given)) return true;                   // 성까지 있으면 성도 같아야(김세빈 · Tak Sebin은 다른 사람)
    if (k.length === 2 && KO_SURNAMES.has(Object.entries(SUR).find(([x]) => x === nk(s))?.[1] ?? [...KO_SURNAMES].find((x) => fold(s) === fold(roman(x))) ?? "") && sameWord(g, k)) return true;   // Tak Sebin · 세빈
  }
  return false;
}
// 'Tak Sebin (탁세빈)' → ["Tak Sebin", "탁세빈"]. 괄호 안이 이름의 다른 글자 표기일 때만('Mina (엄마)'·'Sebin (학생)'은 [])
export function nameForms(name) {
  const m = String(name ?? "").trim().match(/^([^()（）]+?)\s*[(（]\s*([^()（）]+?)\s*[)）]$/); if (!m) return [];
  return soundAlike(m[1], m[2]) ? [m[1], m[2]] : [];
}
// 한쪽은 영문, 한쪽은 한글인데 소리가 같은가. 괄호로 둘 다 적힌 이름은 그 안의 이름끼리도 본다
export function soundAlike(a, b) {
  const x = String(a ?? "").trim(), y = String(b ?? "").trim(); if (!x || !y) return false;
  if (LATIN.test(x) && HANGUL.test(y)) return latinKo(x, y);
  if (HANGUL.test(x) && LATIN.test(y)) return latinKo(y, x);
  if (!/[(（]/.test(x + y)) return false;
  const fx = nameForms(x), fy = nameForms(y); if (!fx.length && !fy.length) return false;
  return (fx.length ? fx : [x]).some((p) => (fy.length ? fy : [y]).some((q) => nk(p) === nk(q) || sameKoreanPerson(p, q) || soundAlike(p, q)));
}
