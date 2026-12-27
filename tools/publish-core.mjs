// 본체 자동 업데이트 배포(2.8.0): 빌드 파일(dusk_atelier.js)에서 본체만 꺼내 눌러 담아 배포 전용 브랜치 core에 올린다.
// (addons 브랜치에 같이 두지 않는다: 그쪽은 jsDelivr 때문에 45MB를 넘으면 안 되는데 본체가 17MB를 차지한다)
//   core.json                 지금 버전과 확인값, 우리 열쇠로 한 서명(사용자 기기가 한 시간마다 읽는다)
//   core-<버전>-<확인값>.gz       본체. 이름에 확인값이 있어 내용이 바뀌지 않는다. 최근 KEEP개만 남긴다
//   dusk_atelier.js           리스의 + 버튼이 받는 설치용 파일. 시작점(LOADER)이 바뀐 배포에서만 새로 올린다 → 평소에는 버튼이 뜨지 않는다
// 올리는 순간 자동 업데이트를 켠 모든 사람에게 퍼진다. npm run release가 시험과 빌드 확인을 거친 뒤 부른다. 따로 돌리는 것은 다시 올릴 때만.
// 옵션: --dry (올리지 않고 바뀐 것만), --installer (LOADER가 그대로여도 설치용 파일을 새로: 자동 업데이트가 고장 났을 때 버튼을 띄우는 길)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { LOADER, parseCoreManifest } from "../src/boot/coreupdate.js";
import { cmpVer } from "../src/engine/addons.js";
import { coreOf, coreSigner, signedOk } from "./corefile.mjs";

export const KEEP = 3;
/** 빌드 파일 → 올릴 것. sign은 목록에 서명을 붙이는 함수(corefile.mjs coreSigner) */
export function packCore(file, version, sign = coreSigner()) {
  const code = coreOf(file, version);
  if (/[^\x00-\x7f]/.test(code)) throw new Error("본체에 ASCII가 아닌 글자가 있어요");
  const sha256 = createHash("sha256").update(code).digest("hex"), gz = zlib.gzipSync(code, { level: 9 });
  const manifest = sign({ version, sha256, file: `core-${version}-${sha256.slice(0, 12)}.gz`, size: code.length, gz: gz.length, loader: LOADER });
  if (!parseCoreManifest(JSON.stringify(manifest))) throw new Error("만든 목록을 시작점이 읽지 못해요");
  return { code, gz, manifest };
}
/** 배포 폴더를 새 배포로 맞춘다. 설치용 파일을 새로 올렸으면 true */
export function writeCore(dir, file, version, { installer = false, sign = coreSigner(), keys } = {}) {
  const { gz, manifest } = packCore(file, version, sign), at = (f) => path.join(dir, f), read = (f) => { try { return JSON.parse(fs.readFileSync(at(f), "utf8")); } catch { return null; } };
  fs.mkdirSync(dir, { recursive: true });
  const pub = read("core.json");
  if (pub && cmpVer(pub.version, version) > 0) throw new Error(`이미 더 새 버전(v${pub.version})이 올라가 있어요`);
  // 같은 버전을 다른 내용으로 다시 올리면 이미 받은 사람은 바뀌지 않는다 → 막는다
  if (pub?.version === version && pub.sha256 !== manifest.sha256) throw new Error(`v${version}은 이미 다른 내용으로 올라갔어요. 버전을 올려 주세요`);
  if (!fs.existsSync(at(manifest.file)) || pub?.sha256 !== manifest.sha256 || !signedOk(pub, keys)) { fs.writeFileSync(at(manifest.file), gz); fs.writeFileSync(at("core.json"), `${JSON.stringify(manifest, null, 2)}\n`); }
  const list = fs.readdirSync(dir).filter((f) => /^core-.*\.gz$/.test(f)).sort((a, b) => cmpVer(b.split("-")[1], a.split("-")[1]));
  for (const f of list.slice(KEEP)) fs.rmSync(at(f));
  const fresh = installer || !fs.existsSync(at("dusk_atelier.js")) || (read("installer.json")?.loader ?? 0) < LOADER;
  if (fresh) { fs.writeFileSync(at("dusk_atelier.js"), file); fs.writeFileSync(at("installer.json"), `${JSON.stringify({ version, loader: LOADER }, null, 2)}\n`); }
  return { manifest, installer: fresh };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), dry = process.argv.includes("--dry");
  const git = (args, cwd = root) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  execFileSync("node", ["tools/build.mjs", "--check"], { cwd: root, stdio: "inherit" });
  const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version, src = git(["rev-parse", "--short", "HEAD"]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dusk-core-"));
  try {
    // 처음 올릴 때만 빈 브랜치에서 시작한다(원격에 물어보지 못하면 여기서 멈춘다)
    if (git(["ls-remote", "--heads", "origin", "refs/heads/core"])) { git(["fetch", "--depth=1", "origin", "core"]); git(["worktree", "add", "--force", "--detach", dir, "FETCH_HEAD"]); }
    else { git(["worktree", "add", "--force", "--detach", dir]); git(["checkout", "-q", "--orphan", "dusk-core-first"], dir); git(["rm", "-rf", "--quiet", "."], dir); }
    const r = writeCore(dir, fs.readFileSync(path.join(root, "dusk_atelier.js"), "utf8"), version, { installer: process.argv.includes("--installer") });
    console.log(`본체 v${version} · ${(r.manifest.size / 1048576).toFixed(1)}MB → ${(r.manifest.gz / 1048576).toFixed(1)}MB · 시작점 ${LOADER}${r.installer ? " · 설치용 파일도 새로(리스에 업데이트 버튼이 떠요)" : ""}`);
    git(["add", "-A"], dir);
    const changed = git(["status", "--porcelain"], dir);
    if (!changed) console.log("바뀐 것이 없어요.");
    else if (dry) console.log(`${changed}\n(--dry) 올리지 않았어요.`);
    else { git(["commit", "-q", "-m", `Publish core v${version} from ${src}`], dir); git(["push", "-q", "origin", "HEAD:refs/heads/core"], dir); console.log("core 브랜치에 올렸어요."); }
  } finally {
    try { git(["worktree", "remove", "--force", dir]); } catch { fs.rmSync(dir, { recursive: true, force: true }); }
    try { git(["branch", "-D", "dusk-core-first"]); } catch { /* 처음이 아니면 없다 */ }
  }
}
