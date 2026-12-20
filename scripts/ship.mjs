import { spawnSync } from "node:child_process"

const message = process.argv.slice(2).join(" ").trim() || "update"
const win = process.platform === "win32"
const git = (...args) => spawnSync("git", args, { encoding: "utf8" })
const gitShow = (...args) => spawnSync("git", args, { stdio: "inherit" })

const changed = git("status", "--porcelain").stdout.split("\n").filter((l) => l.trim() && !l.includes("docker-compose.yml"))
const ahead = Number(git("rev-list", "--count", "@{u}..HEAD").stdout.trim() || 0)
if (changed.length === 0 && ahead === 0) {
  console.log("Nothing to push. Everything is already on GitHub.")
  process.exit(0)
}

console.log("Changed files:\n" + changed.join("\n"))
console.log("\nBuilding to make sure the site works...\n")
const build = spawnSync(win ? "npm.cmd" : "npm", ["run", "build"], { stdio: "inherit", shell: win })
if (build.status !== 0) {
  console.log("\nBUILD FAILED - nothing was pushed. Paste the error to Claude.")
  process.exit(1)
}

git("add", "-A")
git("reset", "-q", "--", "docker-compose.yml")
const secrets = git("diff", "--cached", "--name-only").stdout.split("\n").filter((f) => /(^|\/)\.env/.test(f) && !/\.example/.test(f))
if (secrets.length) {
  git("reset", "-q")
  console.log("\nSTOPPED: a secret file was about to be committed:\n" + secrets.join("\n"))
  process.exit(1)
}

if (git("diff", "--cached", "--name-only").stdout.trim()) {
  const commit = gitShow("commit", "-m", message)
  if (commit.status !== 0) process.exit(1)
}
const push = gitShow("push")
if (push.status !== 0) {
  console.log("\nPUSH FAILED. Paste the message above to Claude.")
  process.exit(1)
}
console.log("\nPushed. Open your project in Vercel > Deployments and wait for Ready.")
