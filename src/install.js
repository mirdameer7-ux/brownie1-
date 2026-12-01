import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { git } from "./git.js";

const HOOKS = ["pre-commit", "prepare-commit-msg", "commit-msg"];
const MARKER = "# whackiest-managed-hook";
const TOOL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function gitPaths(cwd) {
  const gitDir = path.resolve(cwd, git(["rev-parse", "--git-common-dir"], { cwd }).trim());
  const hooksDir = path.resolve(cwd, git(["rev-parse", "--git-path", "hooks"], { cwd }).trim());
  return { gitDir, hooksDir };
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function shim(hook) {
  return `#!/bin/sh
${MARKER}
# Installed by wHACKiest. Remove with: whackiest uninstall
if [ -x "$0.pre-whackiest" ]; then "$0.pre-whackiest" "$@" || exit $?; fi
command -v node >/dev/null 2>&1 || { echo "wHACKiest: node not found, skipping ${hook}" >&2; exit 0; }
GIT_COMMON_DIR="$(git rev-parse --git-common-dir)"
exec node "$GIT_COMMON_DIR/whackiest/bin/whackiest.js" hook ${hook} "$@"
`;
}

/**
 * Install the hooks into the current repository. The toolkit is copied into
 * .git/whackiest so the hooks keep working without a global install.
 * Existing hooks are kept and run first.
 */
export function install(cwd = process.cwd()) {
  const { gitDir, hooksDir } = gitPaths(cwd);
  const toolDir = path.join(gitDir, "whackiest");
  fs.rmSync(toolDir, { recursive: true, force: true });
  for (const part of ["bin", "src"]) copyDir(path.join(TOOL_ROOT, part), path.join(toolDir, part));
  fs.copyFileSync(path.join(TOOL_ROOT, "package.json"), path.join(toolDir, "package.json"));

  fs.mkdirSync(hooksDir, { recursive: true });
  const report = [];
  for (const hook of HOOKS) {
    const target = path.join(hooksDir, hook);
    if (fs.existsSync(target) && !fs.readFileSync(target, "utf8").includes(MARKER)) {
      fs.renameSync(target, `${target}.pre-whackiest`);
      report.push(`${hook}: existing hook kept as ${hook}.pre-whackiest and chained`);
    } else {
      report.push(`${hook}: installed`);
    }
    fs.writeFileSync(target, shim(hook), { mode: 0o755 });
    fs.chmodSync(target, 0o755);
  }
  return { hooksDir, toolDir, report };
}

export function uninstall(cwd = process.cwd()) {
  const { gitDir, hooksDir } = gitPaths(cwd);
  const report = [];
  for (const hook of HOOKS) {
    const target = path.join(hooksDir, hook);
    if (fs.existsSync(target) && fs.readFileSync(target, "utf8").includes(MARKER)) {
      fs.rmSync(target);
      if (fs.existsSync(`${target}.pre-whackiest`)) {
        fs.renameSync(`${target}.pre-whackiest`, target);
        report.push(`${hook}: removed, previous hook restored`);
      } else report.push(`${hook}: removed`);
    }
  }
  fs.rmSync(path.join(gitDir, "whackiest"), { recursive: true, force: true });
  return { report };
}

const WORKFLOW = `name: wHACKiest README

on:
  push:
    branches: [main, master]
    paths-ignore:
      - "README.md"
  workflow_dispatch:

permissions:
  contents: write

jobs:
  readme:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: mirdameer7-ux/brownie1-@main
        with:
          problem-statement: PROBLEM_STATEMENT.md
          anthropic-api-key: \${{ secrets.ANTHROPIC_API_KEY }}
`;

const PROBLEM_TEMPLATE = `# Problem Statement

<!-- Paste your hackathon problem statement here. The README generator reads
     this file to understand what the project is for. -->
`;

/** `whackiest init`: hooks + README workflow + problem statement file. */
export function init(cwd = process.cwd()) {
  const res = install(cwd);
  const top = git(["rev-parse", "--show-toplevel"], { cwd }).trim();
  const wf = path.join(top, ".github", "workflows", "whackiest-readme.yml");
  if (!fs.existsSync(wf)) {
    fs.mkdirSync(path.dirname(wf), { recursive: true });
    fs.writeFileSync(wf, WORKFLOW);
    res.report.push("workflow: .github/workflows/whackiest-readme.yml created");
  } else res.report.push("workflow: already present, left unchanged");
  const ps = path.join(top, "PROBLEM_STATEMENT.md");
  if (!fs.existsSync(ps)) {
    fs.writeFileSync(ps, PROBLEM_TEMPLATE);
    res.report.push("PROBLEM_STATEMENT.md: template created — paste your problem statement into it");
  }
  return res;
}
