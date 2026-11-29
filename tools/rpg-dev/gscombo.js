// 대검 입력 → 기술 판정. 기준: docs/monhun/gs-moveset.md (사용자 확정 사양)
// 일반 공격 = 좌클릭(M0), 특수 공격 = 우클릭(M2), 이동 = WASD 입력 중, 가드 = R
export const CHARGE_STEP = .8, OVERCHARGE = 2.6; // 모으기 한 단계 시간(초). 2단계를 한참 넘기면 1단계로 약해짐
const BOTH = .12, MOVE = ["KeyW", "KeyA", "KeyS", "KeyD"];
const FAMILY = /^(release|release2|release3|release3s)$/; // 모아베기 계통
export class GSCombo {
  constructor(player, held) { this.p = player; this.held = held; this.stage = 1; this.lv = 0; this.holdT = 0; this.pend = null; this.opt = { offsetOK: true, soft: false }; this.log = []; this.after = { name: "", t: 0 }; this.tk = null; }
  get cur() { return this.p.cur; }
  moving() { return MOVE.some((k) => this.held.has(k)); }
  say(n) { this.log.unshift(n); this.log.length = Math.min(this.log.length, 6); }
  play(n) { this.p.play(n); this.say(n); this.after = { name: n, t: 0 }; this.onFace?.(); }
  isCharging() { return /^(chargeIn|chargeHold|charge2In|charge2Hold|charge3In|charge3Hold)$/.test(this.cur); }
  inTackle() { return /^tackle/.test(this.cur); }
  k() { return this.p.clipLen ? this.p.t / this.p.clipLen : 1; }
  free() { const c = this.cur; if (/^(idle|drawnIdle|guardHold)$/.test(c)) return true; return !this.p.busy && !this.isCharging() && !/^(offsetIn|offsetHold)$/.test(c); }
  // 이어치기 창: 지금 동작의 타격 뒤부터, 끝난 뒤 잠깐까지
  canChain() { if (this.free() && this.cur !== "drawnIdle") return true; if (this.cur === "drawnIdle") return true; return this.k() > .5 && !this.isCharging(); }
  // 모아베기 계통 직후인가(타격 뒤 ~ 끝나고 0.35초)
  afterFamily() { const a = this.after.name; if (!FAMILY.test(a)) return false; if (FAMILY.test(this.cur)) return true; return this.cur === "drawnIdle" && this.after.t < 2.1; }
  nextStage(s) { return Math.min(3, s + 1); }
  down(code) {
    const H = this.held, drawn = this.p.drawn, mv = this.moving();
    if (code === "ShiftLeft" && H.has("M4")) { if (/^(pierce|pierceDraw)$/.test(this.cur)) return this.play("pierceEnd"); if (drawn ? this.canChain() : this.free()) return this.play(drawn ? "pierce" : "pierceDraw"); return; }
    if (code === "KeyR") { if (!drawn && this.free()) { return this.play("guardIn"); } if (drawn && (this.canChain() || this.inTackle())) return this.play("guardIn"); return; } // 납도 중이면 발도하며 가드
    if (code === "M0" && /^(guardIn|guardHold)$/.test(this.cur)) return this.play("guardKick");
    if (code === "M2" && this.cur === "guardKick") return this.tackle(1, 0, true); // 킥 → 태클(1단계 판정)
    if (code === "M2" && this.isCharging()) return this.tackle(this.stage, this.curLv(), false); // 모으는 중 태클: 단계별 위력
    if (this.inTackle()) { // 태클 중: 이동+일반 = 다음 모아베기, 이동+특수 = 뛰어들어 베어넘기기
      if (code === "M0" && mv) return this.startCharge(this.tk?.family ? this.nextStage(this.tk.stage) : 2);
      if (code === "M2" && mv) { this.relLv = this.tk?.lv ?? 1; return this.play("leapWide"); }
      return; }
    if (drawn && this.afterFamily()) { // 모아베기 계통 직후
      if (code === "M0") { if (mv) { this.chainStage = this.nextStage(this.stageOf(this.after.name)); this.pend = { code, at: performance.now(), chain: true }; return; } this.pend = { code, at: performance.now(), side: true }; return; }
      if (code === "M2") { if (!this.pend) { this.pend = { code, at: performance.now(), fam: true }; } else if (this.pend.code === "M0") { this.pend = null; return this.both(); } return; } }
    if (code === "M0" || code === "M2") { if (this.pend && this.pend.code !== code && performance.now() - this.pend.at < BOTH * 1000) { this.pend = null; return this.both(); } this.pend = { code, at: performance.now() }; return; }
    if ((code === "KeyE" || code === "ShiftLeft") && drawn && this.free() && !H.has("M4")) return this.play("sheathe");
  }
  dodgeTackle() { if (this.p.drawn) this.tackle(1, 0, true); } // 발도 회피 중 특수 공격
  stageOf(n) { return n === "release" ? 1 : n === "release2" ? 2 : 3; }
  curLv() { return this.holdT > OVERCHARGE ? 1 : Math.min(2, Math.floor(this.holdT / CHARGE_STEP)); }
  tackle(stage, lv, fromOther) { this.tk = { stage, lv: fromOther ? 1 : max1(lv), family: !fromOther }; this.relLv = this.tk.lv; this.play("tackleC"); }
  up(code) {
    if (code === "KeyR" && /^(guardIn|guardHold)$/.test(this.cur)) return this.play("guardOut");
    if ((code === "M0" || code === "M2") && this.pend?.code === code) { if (this.ready(this.pend)) this.resolve(this.pend, true); else this.pend.tapped = true; return; } // 동작 중이면 입력을 잠깐 쥐고 있다가(선입력) 이어친다
    if (code === "M0" && this.isCharging()) this.release();
    if ((code === "M0" || code === "M2") && /^(offsetIn|offsetHold)$/.test(this.cur)) { this.play("offsetUp"); this.offsetPending = this.opt.offsetOK; }
  }
  both() { if (!this.p.drawn) return; if (!this.canChain()) { this.pend = { code: "BOTH", at: performance.now(), both: true, tapped: true }; return; } this.bothAt = performance.now(); this.play("upswing"); this.bothHold = true; }
  // 한쪽만 눌렸을 때: 짧게 떼면 탭, 계속 누르면 모으기
  resolve(pd, tapped) { this.pend = null; const code = pd.both ? "M0" : pd.code, drawn = this.p.drawn, mv = this.moving();
    if (code === "M0") {
      if (pd.both) return this.both();
      if (pd.side) return this.play("sideBlow");
      if (pd.chain) { return tapped ? (this.startCharge(this.chainStage), this.release()) : this.startCharge(this.chainStage); } // 이동+일반: 다음 단계 모아베기(탭이면 바로 베기)
      if (!drawn) { if (!this.free()) return; if (!mv) { this.p.play("draw"); this.say("draw"); this.after = { name: "draw", t: 0 }; return; } if (tapped) return this.play("drawSlash"); return this.startCharge(1); } // 납도: 일반 = 발도, 이동+일반 = 종베기
      if (!this.canChain()) return; if (tapped) return this.play("vslash"); return this.startCharge(1); }
    if (code === "M2") { if (!drawn) { if (this.free()) { this.p.play("draw"); this.say("draw"); } return; } if (!this.canChain() && !pd.fam) return;
      if (pd.fam) return this.play("sweep"); // 모아베기 계통 직후 = 가로베기
      return this.play("wide"); } } // 베어넘기기(올려베기 뒤에도)
  ready(pd) { if (pd.chain || pd.fam || pd.side) return !FAMILY.test(this.cur) || this.k() > .14; if (!this.p.drawn) return this.free(); return this.canChain(); }
  startCharge(stage) { this.stage = stage; this.holdT = 0; this.lv = 0; this.over = false; this.play(["chargeIn", "charge2In", "charge3In"][stage - 1]); }
  release() { const lv = this.curLv(); this.relLv = lv; const st = this.stage; if (st === 3) return this.play(this.opt.soft ? "release3s" : "release3"); this.play(st === 1 ? "release" : "release2"); }
  update(dt) {
    const H = this.held; this.after.t += dt;
    if (this.pend) { const pd = this.pend, age = performance.now() - pd.at; if (age > 700) this.pend = null; else if ((pd.tapped || age > BOTH * 1000 + 90) && this.ready(pd)) this.resolve(pd, !!pd.tapped && !H.has(pd.code)); }
    if (this.isCharging()) { this.holdT += dt; const lv = this.curLv(); if (lv !== this.lv) { const dropped = lv < this.lv; this.lv = lv; this.onLevel?.(dropped ? 0 : lv); } if (!H.has("M0") && !this.pend) this.release(); }
    if (this.cur === "upswing" && this.bothHold) { if (H.has("M0") && H.has("M2")) { if (performance.now() - this.bothAt > 280) { this.bothHold = false; this.play("offsetIn"); } } else this.bothHold = false; }
    if (this.offsetPending && this.cur === "offsetUp" && this.p.t > .5) { this.offsetPending = false; this.play("crossSlash"); }
  }
}
const max1 = (v) => Math.max(0, v);
