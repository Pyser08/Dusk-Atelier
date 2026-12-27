// 2.8.0~2.8.1을 쓰는 사람이 넘어오는 길. 그 버전들은 `core` 브랜치를 보고 있다:
//   core.json        한 시간마다 읽는 목록. loader가 자기보다 높으면 아무것도 받지 않고 "+ 를 한 번 눌러 달라"고 알린다
//   dusk_atelier.js  리스의 + 버튼이 받는 파일 → 새 시작점. 이것을 깔면 그다음부터는 main 브랜치를 본다
// 시작점이 바뀐 배포에서만 할 일이 있다. 목록 줄은 애드온 목록의 것(서명까지)을 그대로 옮긴다. release.mjs가 publish-addons.mjs 다음에 부른다. 옵션: --dry
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { signedOk } from "./corefile.mjs";

/** 폴더를 맞춘다. 바꿨으면 true */
export function writeBridge(dir, shell, entry, { keys } = {}) {
  const at = (f) => path.join(dir, f), had = fs.existsSync(at("dusk_atelier.js")) ? fs.readFileSync(at("dusk_atelier.js"), "utf8") : "";
  if (had === shell) return false;
  if (!(entry?.loader >= 2) || !signedOk(entry, keys)) throw new Error("서명된 코어 줄이 없어요 — 애드온을 먼저 올려 주세요");
  for (const f of fs.readdirSync(dir)) if (/^core-.*\.gz$/.test(f) || f === "installer.json") fs.rmSync(at(f));
  fs.writeFileSync(at("core.json"), `${JSON.stringify(entry, null, 2)}\n`); fs.writeFileSync(at("dusk_atelier.js"), shell);
  return true;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), dry = process.argv.includes("--dry");
  const git = (args, cwd = root) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 << 20 }).trim();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dusk-bridge-"));
  try {
    git(["fetch", "--depth=1", "origin", "addons"]); const entry = JSON.parse(git(["show", "FETCH_HEAD:addons/addons.json"])).core;
    git(["fetch", "--depth=1", "origin", "core"]); git(["worktree", "add", "--force", "--detach", dir, "FETCH_HEAD"]);
    if (dry && !entry) console.log("(--dry) 애드온 목록에 아직 코어가 없어요. 실제 배포에서는 애드온을 올린 다음에 해요.");
    else if (!writeBridge(dir, fs.readFileSync(path.join(root, "dusk_atelier.js"), "utf8"), entry)) console.log("시작점이 그대로라 할 일이 없어요.");
    else if (dry) console.log(`${git(["status", "--porcelain"], dir)}\n(--dry) 올리지 않았어요.`);
    else { git(["add", "-A"], dir); git(["commit", "-q", "-m", `Point 2.8.0-2.8.1 users to the add-on based starter (core v${entry.version})`], dir); git(["push", "-q", "origin", "HEAD:refs/heads/core"], dir); console.log("core 브랜치에 새 시작점을 올렸어요. 2.8.0~2.8.1을 쓰는 사람에게 + 버튼이 떠요."); }
  } finally { try { git(["worktree", "remove", "--force", dir]); } catch { fs.rmSync(dir, { recursive: true, force: true }); } }
}
