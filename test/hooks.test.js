import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "bin", "whackiest.js");
let repo;

const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });
const gitc = (...args) => sh("git", args);
const write = (p, text) => {
  fs.mkdirSync(path.dirname(path.join(repo, p)), { recursive: true });
  fs.writeFileSync(path.join(repo, p), text);
};
const lastSubject = () => gitc("log", "-1", "--format=%s").trim();
const lastBody = () => gitc("log", "-1", "--format=%B").trim();

before(() => {
  repo = fs.mkdtempSync(path.join(os.tmpdir(), "whackiest-hooks-"));
  gitc("init", "-q", "-b", "main");
  gitc("config", "user.name", "Test");
  gitc("config", "user.email", "test@example.com");
  gitc("config", "commit.gpgsign", "false");
  write("README.md", "# Demo\n");
  gitc("add", ".");
  gitc("commit", "-q", "-m", "Initial commit");
  // An existing hook must keep working after install.
  write(".git/hooks/pre-commit", "#!/bin/sh\necho previous-hook-ran > \"$(git rev-parse --git-dir)/prev-hook-marker\"\n");
  fs.chmodSync(path.join(repo, ".git/hooks/pre-commit"), 0o755);
  sh("node", [CLI, "install"]);
});

after(() => fs.rmSync(repo, { recursive: true, force: true }));

test("install writes the three hooks, copies the toolkit and keeps the old hook", () => {
  for (const h of ["pre-commit", "prepare-commit-msg", "commit-msg"]) {
    assert.match(fs.readFileSync(path.join(repo, ".git/hooks", h), "utf8"), /whackiest-managed-hook/);
  }
  assert.ok(fs.existsSync(path.join(repo, ".git/hooks/pre-commit.pre-whackiest")));
  assert.ok(fs.existsSync(path.join(repo, ".git/whackiest/bin/whackiest.js")));
});

test("plain `git commit`: the suggestion is written for review and accepted as-is", () => {
  write("src/routes/login.js", 'import express from "express";\nconst router = express.Router();\nrouter.post("/login/google", (req, res) => res.json({ ok: true }));\nexport default router;\n');
  gitc("add", ".");
  // GIT_EDITOR=true accepts the prepared message unchanged, like pressing save.
  sh("git", ["commit", "-q"], { env: { ...process.env, GIT_EDITOR: "true" } });
  assert.equal(lastSubject(), "whack: add POST /login/google endpoint");
  assert.ok(!lastBody().includes("wHACKiest suggested"), "explanation comments are stripped");
  assert.ok(fs.existsSync(path.join(repo, ".git/prev-hook-marker")), "previous pre-commit hook still runs");
});

test("the developer can edit the suggestion in the editor before committing", () => {
  write("docs/setup.md", "# Setup\n\nRun npm install.\n");
  gitc("add", ".");
  const editor = path.join(repo, ".git", "edit.sh");
  fs.writeFileSync(editor, '#!/bin/sh\nsed -i.bak "1s/.*/scribble: write the setup guide/" "$1"\n');
  fs.chmodSync(editor, 0o755);
  // Capture what the editor was shown.
  const show = path.join(repo, ".git", "show.sh");
  fs.writeFileSync(show, `#!/bin/sh\ncp "$1" "${path.join(repo, ".git", "shown.txt")}"\n"${editor}" "$1"\n`);
  fs.chmodSync(show, 0o755);
  sh("git", ["commit", "-q"], { env: { ...process.env, GIT_EDITOR: show } });
  const shown = fs.readFileSync(path.join(repo, ".git", "shown.txt"), "utf8");
  assert.match(shown.split("\n")[0], /^scribble: /);
  assert.match(shown, /# Classification: scribble/);
  assert.equal(lastSubject(), "scribble: write the setup guide");
});

test("`git commit -m` with a Conventional Commits type is translated", () => {
  write("src/math.js", "export function add(a, b) {\n  return a + b;\n}\n");
  gitc("add", ".");
  gitc("commit", "-q", "-m", "feat: add math helpers");
  assert.equal(lastSubject(), "whack: add math helpers");
});

test("`git commit -m` without a prefix gets the classified prefix", () => {
  write("src/math.js", "export function add(a, b) {\n  if (a == null || b == null) return 0;\n  return a + b;\n}\n");
  gitc("add", ".");
  gitc("commit", "-q", "-m", "Handle missing arguments in add");
  assert.equal(lastSubject(), "unbreak: handle missing arguments in add");
});

test("commit-msg rejects a message that was edited into an invalid one", () => {
  write("src/other.js", "export const x = 1;\n");
  gitc("add", ".");
  const bad = path.join(repo, ".git", "bad.sh");
  fs.writeFileSync(bad, '#!/bin/sh\nprintf "random words\\n" > "$1"\n');
  fs.chmodSync(bad, 0o755);
  const r = spawnSync("git", ["commit", "-q"], { cwd: repo, encoding: "utf8", env: { ...process.env, GIT_EDITOR: bad } });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /does not follow the wHACKiest convention/);
  assert.match(r.stderr, /suggestion: whack: /);
  // WHACKIEST_SKIP=1 bypasses the hooks.
  const ok = spawnSync("git", ["commit", "-q", "-m", "random words"], { cwd: repo, encoding: "utf8", env: { ...process.env, WHACKIEST_SKIP: "1" } });
  assert.equal(ok.status, 0);
});

test("`whackiest suggest --json` reports classification details", () => {
  write("test/math.test.js", 'import { add } from "../src/math.js";\ntest("adds", () => { expect(add(1, 2)).toBe(3); });\n');
  gitc("add", ".");
  const out = JSON.parse(sh("node", [CLI, "suggest", "--json"]));
  assert.equal(out.prefix, "checkpoint");
  assert.equal(out.subject, "checkpoint: add tests for math");
  assert.ok(Array.isArray(out.ranked) && out.ranked.length >= 1);
  gitc("reset", "-q");
});

test("`whackiest classify` labels existing commits", () => {
  const out = sh("node", [CLI, "classify", "HEAD~1"]);
  assert.match(out, /unbreak: /);
});

test("uninstall removes the hooks and restores the previous one", () => {
  sh("node", [CLI, "uninstall"]);
  assert.ok(!fs.existsSync(path.join(repo, ".git/hooks/commit-msg")));
  assert.match(fs.readFileSync(path.join(repo, ".git/hooks/pre-commit"), "utf8"), /previous-hook-ran/);
  assert.ok(!fs.existsSync(path.join(repo, ".git/whackiest")));
});
