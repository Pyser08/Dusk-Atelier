// 애드온 배포: 빌드한 애드온(addons/dist/*.js)과 코어 애드온(addons/core.js), 목록(addons/addons.json)만 배포 전용 브랜치 `addons`에 올린다.
// 코어 애드온(2.8.2)은 목록의 addons가 아니라 core 칸에 서명과 함께 넣는다(corefile.mjs placeCore). 옛 버전은 모르는 칸을 그냥 지나친다.
// 사용자 기기는 6시간마다 그 브랜치의 목록을 읽고, 버전이 오른 애드온만 받는다 → 애드온만 고쳐서 바로 고칠 수 있다.
// 순서: 애드온 소스 수정 → addons/addons.src.json 버전 올림 → node tools/build-addons.mjs → (본체가 넘겨 줄 모듈이 바뀌었으면 본체도 내고 minCore 올림) → node tools/publish-addons.mjs
// 옵션: --dry (올리지 않고 바뀐 것만 보여 줌) · --core-only (코어만 올리고 다른 애드온은 지금 올라가 있는 그대로)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pruneModules, heldAddons } from "./addons-prune.mjs";
import { placeCore } from "./corefile.mjs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dry = process.argv.includes("--dry"), coreOnly = process.argv.includes("--core-only");
const git = (args, cwd = root) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
// 서명 열쇠는 이 프로세스만 쥐고, 아래에서 부르는 다른 명령에는 넘기지 않는다
const signKey = process.env.DUSK_CORE_KEY; delete process.env.DUSK_CORE_KEY;
for (const t of ["build-addons", "build"]) execFileSync("node", [`tools/${t}.mjs`, "--check"], { cwd: root, stdio: "inherit" });   // 빌드 결과가 소스와 같은지 먼저 확인
const src = git(["rev-parse", "--short", "HEAD"]);
// 지난번에 멈춰 남은 임시 작업 폴더가 addons 브랜치를 붙잡고 있으면 새로 꺼낼 수 없어서 먼저 치운다
try { git(["worktree", "prune"]); for (const b of git(["worktree", "list", "--porcelain"]).split("\n\n")) if (/\nbranch refs\/heads\/addons$/m.test(b)) git(["worktree", "remove", "--force", b.split("\n")[0].slice(9)]); } catch { /* 없으면 그대로 */ }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dusk-addons-"));
const cleanup = () => { try { git(["worktree", "remove", "--force", dir]); } catch { fs.rmSync(dir, { recursive: true, force: true }); } };
try {
  try { git(["fetch", "--depth=1", "origin", "addons"]); git(["worktree", "add", "--force", dir, "FETCH_HEAD"]); git(["checkout", "-B", "addons"], dir); }
  catch { git(["worktree", "add", "--force", "--detach", dir]); git(["checkout", "--orphan", "addons"], dir); git(["rm", "-rf", "--quiet", "."], dir); }
  // 내용 주소 모듈(.mjs)은 지난 것도 남겨 둔다(옛 목록을 가진 기기가 아직 받을 수 있게)
  const keep = {}, oldCore = {};
  const histPath = path.join(dir, "addons/history.json"), hist = fs.existsSync(histPath) ? fs.readFileSync(histPath) : null;
  const oldDist = path.join(dir, "addons/dist");
  if (fs.existsSync(oldDist)) for (const f of fs.readdirSync(oldDist)) if (f.startsWith("core-")) oldCore[f] = fs.readFileSync(path.join(oldDist, f)); else if (f.endsWith(".mjs")) keep[f] = fs.readFileSync(path.join(oldDist, f));
  // 버전이 그대로인 애드온은 직전 공개본을 그대로 둔다(공유 모듈 때문에 빌드만 달라진 것이 딸려 올라가지 않게)
  const pubPath = path.join(dir, "addons/addons.json"), pubAll = fs.existsSync(pubPath) ? JSON.parse(fs.readFileSync(pubPath, "utf8")) : { addons: [] }, pub = pubAll.addons;
  const pubJs = {};
  for (const a of pub) { const f = path.join(oldDist, `${a.id}.js`); if (fs.existsSync(f)) pubJs[a.id] = fs.readFileSync(f); }
  fs.rmSync(path.join(dir, "addons"), { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, "addons/dist"), { recursive: true });
  for (const [f, b] of Object.entries(keep)) fs.writeFileSync(path.join(dir, "addons/dist", f), b);
  fs.copyFileSync(path.join(root, "addons/addons.json"), path.join(dir, "addons/addons.json"));
  for (const f of fs.readdirSync(path.join(root, "addons/dist"))) if (f.endsWith(".js")) fs.copyFileSync(path.join(root, "addons/dist", f), path.join(dir, "addons/dist", f));
  // 글 요청이 주소와 상관없이 같은 응답을 주는 호스트(웹리스)용: 같은 내용을 `export default "<문자열>"` 모듈로도 올린다(jsDelivr가 자바스크립트로 내려줌)
  const mani = coreOnly ? { ...pubAll, addons: pub } : JSON.parse(fs.readFileSync(path.join(root, "addons/addons.json"), "utf8"));
  const held = coreOnly ? pub : heldAddons(mani.addons, pub, pubJs);
  // 신고 #27: 유지하는 공개본이 새 본체가 더는 넘겨 주지 않는 코어 모듈을 쓰면, 켤 때 "Dusk 코어에 …가 없어요"로 멈춘다 → 배포를 막고 버전을 올리게 한다
  const lib = fs.readFileSync(path.join(root, "src/addonlib.gen.js"), "utf8");
  //   같은 버전으로 다시 빌드된 예전 공개본(history의 .mjs)이 기기에 깔려 있을 수 있으니 그것들도 본다
  const histJ = hist ? JSON.parse(hist) : {};
  const codesOf = (id) => [String(pubJs[id] ?? ""), ...(histJ[id] ?? []).map((f) => String(keep[f] ?? ""))];
  const stale = held.flatMap((a) => [...new Set(codesOf(a.id).flatMap((c) => [...c.matchAll(/__duskLib\?\.\[\\?"(src\/[^"\\]+)\\?"\]/g)].map((m) => m[1])))].filter((p) => !lib.includes(JSON.stringify(p))).map((p) => `${a.id}: ${p}`));
  if (stale.length) throw new Error(`버전을 그대로 둔 애드온의 공개본이 새 본체에 없는 모듈을 써요 — 그 애드온 버전을 올려 다시 빌드하세요\n${stale.join("\n")}`);
  // 12-13: 장기기억엔 같은 캐시 엔진이 예비로 들어 있다 → 엔진이 바뀐 장기기억만 내면 설치된 캐싱 애드온의 낡은 엔진이 새것을 덮는다
  if (!coreOnly && held.some((a) => a.id === "cache") && !held.some((a) => a.id === "memory") && fs.readFileSync(path.join(root, "addons/dist/cache.js"), "utf8") !== String(pubJs.cache ?? ""))
    throw new Error("캐시 엔진이 바뀌었는데 캐싱 애드온 버전이 그대로예요 — addons.src.json의 cache 버전을 올려 다시 빌드하세요");
  for (const a of held) fs.writeFileSync(path.join(dir, "addons/dist", `${a.id}.js`), pubJs[a.id]);
  if (held.length) console.log(`버전이 그대로라 직전 공개본 유지: ${held.map((a) => a.id).join(", ")}`);
  const core = placeCore(path.join(dir, "addons/dist"), fs.readFileSync(path.join(root, "addons/core.js"), "utf8"), JSON.parse(fs.readFileSync(path.join(root, "addons/core.json"), "utf8")), { old: oldCore, pub: pubAll.core, ...(signKey ? { pem: signKey } : {}) });
  mani.core = core.entry;
  console.log(core.held ? `코어 애드온 v${core.entry.version}: 버전이 그대로라 올라가 있는 것을 둬요${core.changed ? " (빌드는 달라졌어요 — 내보내려면 package.json 버전을 올려 주세요)" : ""}` : `코어 애드온 v${core.entry.version}을(를) 새로 담았어요 (${(core.entry.gz / 1048576).toFixed(1)}MB)`);
  fs.writeFileSync(pubPath, `${JSON.stringify(mani, null, 2)}\n`);
  for (const a of mani.addons) {
    const code = fs.readFileSync(path.join(dir, "addons/dist", `${a.id}.js`), "utf8");
    fs.writeFileSync(path.join(dir, "addons/dist", `${a.id}.${a.sha256.slice(0, 12)}.mjs`), `export default ${JSON.stringify(code)};\n`);
  }
  if (hist) fs.writeFileSync(histPath, hist);
  const cut = pruneModules(dir, mani);
  console.log(`옛 모듈 ${cut.removed.length}개 정리 · 브랜치 ${(cut.bytes / 1048576).toFixed(1)}MB`);
  fs.writeFileSync(path.join(dir, "addons/addons.json.mjs"), `export default ${JSON.stringify(fs.readFileSync(pubPath, "utf8"))};\n`);
  fs.writeFileSync(path.join(dir, "README.md"), "# Dusk Atelier 애드온 배포 브랜치\n\n빌드 결과만 있어요. 소스는 본체 저장소의 `addons/`이고, `node tools/publish-addons.mjs`로 올려요. 직접 고치지 마세요.\n");
  git(["add", "-A"], dir);
  const changed = git(["status", "--porcelain"], dir);
  if (!changed) { console.log("바뀐 애드온이 없어요."); cleanup(); process.exit(0); }
  console.log(changed);
  if (dry) { console.log("(--dry) 올리지 않았어요."); cleanup(); process.exit(0); }
  git(["commit", "-q", "-m", `Publish add-ons from ${src}`], dir);
  git(["push", "-q", "origin", "addons"], dir);
  console.log(`addons 브랜치에 올렸어요 (소스 ${src}).`);
  // jsDelivr는 브랜치 주소를 오래 기억해서 목록 모듈만 비우도록 요청한다(실패해도 괜찮아요: 파일은 내용 주소라 영향 없음)
  try { const r = await fetch("https://purge.jsdelivr.net/gh/Pyser08/Dusk-Atelier@addons/addons/addons.json.mjs"); console.log(`jsDelivr 목록 갱신 요청: ${r.status}`); } catch { console.log("jsDelivr 목록 갱신 요청은 못 보냈어요(몇 시간 뒤 자동 반영)."); }
} finally {
  cleanup();
}
