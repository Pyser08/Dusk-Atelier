/* ── 같이 켤 수 없는 것 ──
   보내는 방식은 하나뿐이다. 달이 하나라서 캐싱과 PDF가 같이 켜질 수 없다. 어디서 켜든(빠른 설정·설정 첫 화면·찾기) 이 규칙을 지난다 */
const KEEP = "cache.keepAlive", PDF = "cache.geminiPdf", SENDK = [...FIT5, KEEP, PDF];
const send = () => cfg[PDF] ? "pdf" : cfg["cache.fit"] ? "cache" : "off", snap = () => Object.fromEntries(SENDK.map((k) => [k, cfg[k]])); let back = null;
function oneOf(id, v, was, msg) { const five = (x) => FIT5.forEach((k) => { cfg[k] = x; }); let sw = false;
  if (id === PDF && v) { if (was["cache.fit"] || was[KEEP]) { back = was; sw = true; msg.push("캐싱은 끄고 PDF로 보내요"); } else msg.push("이제 PDF로 보내요. Gemini 3에서만 써 주세요"); five(false); cfg[KEEP] = false; }
  else if (id === PDF) { if (back) { Object.assign(cfg, back, { [PDF]: false }); back = null; msg.push("PDF를 끄고 다시 캐싱으로 보내요"); } else msg.push("이제 그대로 보내요"); }
  else if (v && was[PDF] && (id === "cache.all" || SENDK.includes(id))) { cfg[PDF] = false; back = null; five(true); sw = true; msg.unshift(id === KEEP ? "PDF 대신 캐싱으로 보내고, 캐시도 지켜요" : "PDF는 끄고 캐싱으로 보내요"); }
  else if (id === KEEP && v && !cfg["cache.fit"]) { five(true); msg.unshift("캐싱도 같이 켰어요"); }
  if (!cfg["cache.fit"] && cfg[KEEP]) { cfg[KEEP] = false; msg.unshift("캐싱을 꺼서 캐시 지키기도 껐어요"); }
  return sw; }
const setSend = (w) => { if (w === send()) return; if (w === "pdf") return setCfg(PDF, true); if (w === "cache") return setCfg("cache.all", true); back = null; setCfg(send() === "pdf" ? PDF : "cache.all", false); };
/* 다른 것이 꺼져 있어 지금은 움직이지 않는 설정: 켜진 것처럼 보이지 않게 흐리게 두고 까닭을 적는다 */
const REC4 = ["confirm", "startTurn", "everyN", "minChars"], needInj = (id) => /^(inject\.|mem\.inject\.(plus|stage3))/.test(id) || id === "cache.targetTokens" || id === "cache.capTokens";
const REST = (id) => ["cache.append", "cache.liftPost"].includes(id) && !cfg["cache.fit"] ? "‘Gemini 캐시 맞춤’을 켜면 움직여요" : id === "cache.fixedFront" && !(cfg["cache.fit"] && cfg["cache.append"]) ? "이어붙이기를 켜면 움직여요" : (id === "cache.fx" || id === "cache.ahead" || id === "chat.cacheAlert") && send() !== "cache" ? "캐싱으로 보낼 때만 움직여요"
  : ["bardwiki", "off"].includes(cfg.backend) && (REC4.includes(id) || id === "autoRecord" || id === "personCap" || id === "mem.inject.on" || needInj(id)) ? (cfg.backend === "off" ? "기억 저장소를 켜면 움직여요" : "BardWiki가 대신 기억하고 있어요") : REC4.includes(id) && !cfg.autoRecord ? "‘전체 자동 기록’을 켜면 움직여요" : needInj(id) && !cfg["mem.inject.on"] ? "‘기억을 대화에 넣기’를 켜면 움직여요" : "";
const whyT = (t) => `<span class="sub why">${ic("moon")}${t}</span>`;
function syncRest() { $$("li[data-cid]").forEach((li) => { const t = REST(li.dataset.cid), w = $(".why", li); if (!!t === li.classList.contains("rs") && (!t || w?.textContent === t)) return; li.classList.toggle("rs", !!t); li.inert = !!t; w?.remove(); if (t) $(".tx", li)?.insertAdjacentHTML("beforeend", whyT(t)); }); }
/* 달 하나가 세 자리를 옮겨 다닌다 */
const ONE = [["cache", "캐싱", "zap", "cache.all"], ["pdf", "PDF", "file-text", PDF], ["off", "그대로", "message-circle", ""]], ONES = { cache: "이미 읽은 글을 싸게 다시 써요.<br>대부분 이걸로 충분해요.", pdf: "지침과 지난 대화를 PDF 한 장으로 줄여요.<br>모델이 Gemini 3일 때만 써 주세요.", off: "매번 처음부터 새로 읽어요.<br>값이 더 들어요." };
const oneI = () => ONE.findIndex((x) => x[0] === send());
const oneB = () => `<div class="one" role="radiogroup" aria-label="보내는 방식, 하나만" style="--i:${oneI()}"><i class="orb" aria-hidden="true"></i><i class="om" aria-hidden="true"><i class="md"></i></i>${ONE.map(([k, n, i, c]) => `<button role="radio" aria-checked="${k === send()}" data-send="${k}"${c ? ` data-cid="${c}"` : ""}><span class="sk">${ic(i)}</span><b>${n}</b></button>`).join("")}</div>`;
function syncOne() { const L = $$(".one:not(.tri)"); const to = oneI(); if (L.length) { $$(".one [data-send]").forEach((b) => b.setAttribute("aria-checked", b.dataset.send === send())); const from = SP.get("one")?.x ?? to, d = to - from; const f = (x) => { const t = d ? Math.min(1, Math.max(0, (x - from) / d)) : 1; for (const e of L) { e.style.setProperty("--i", x.toFixed(4)); e.style.setProperty("--up", (4 * t * (1 - t) * Math.min(1, Math.abs(d))).toFixed(3)); } }; spring("one", to, f, { from, k: 210, c: 19 }); } const s = $("#osay"); if (s && s.innerHTML !== ONES[send()]) { s.innerHTML = ONES[send()]; if (!calm.matches) s.animate([{ opacity: .1 }, { opacity: 1 }], 220); } }
