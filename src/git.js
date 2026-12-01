import { execFileSync } from "node:child_process";

const MAX_LINES_PER_FILE = 4000;

export function git(args, { cwd = process.cwd(), input } = {}) {
  return execFileSync("git", ["-c", "core.quotepath=false", ...args], {
    cwd,
    input,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
  });
}

export function tryGit(args, opts) {
  try {
    return git(args, opts).trim();
  } catch {
    return "";
  }
}

export function currentBranch(cwd) {
  return tryGit(["rev-parse", "--abbrev-ref", "HEAD"], { cwd });
}

export function commentChar(cwd) {
  const c = tryGit(["config", "core.commentChar"], { cwd });
  return c && c !== "auto" ? c[0] : "#";
}

/** Changes staged for the next commit. */
export function stagedChanges(cwd) {
  const nameStatus = git(["diff", "--cached", "--name-status", "-M", "-z"], { cwd });
  const patch = git(["diff", "--cached", "-M", "-U0", "--no-color", "--no-ext-diff"], { cwd });
  return parseChanges(nameStatus, patch);
}

/** Changes introduced by an existing commit (used by `classify --commit`). */
export function commitChanges(rev, cwd) {
  const nameStatus = git(["show", "--format=", "--name-status", "-M", "-z", rev], { cwd });
  const patch = git(["show", "--format=", "-M", "-U0", "--no-color", "--no-ext-diff", rev], { cwd });
  return parseChanges(nameStatus, patch);
}

export function commitSubject(rev, cwd) {
  return tryGit(["log", "-1", "--format=%s", rev], { cwd });
}

/**
 * Turn `git diff --name-status -z` and a `-U0` patch into one record per file:
 * { path, oldPath, status, added: string[], removed: string[], contexts: string[], binary, similarity }
 */
export function parseChanges(nameStatusZ, patch) {
  const files = new Map();
  const parts = nameStatusZ.split("\0").filter((s) => s.length);
  for (let i = 0; i < parts.length; ) {
    const code = parts[i++];
    const status = code[0];
    let oldPath = null;
    let path;
    if (status === "R" || status === "C") {
      oldPath = parts[i++];
      path = parts[i++];
    } else {
      path = parts[i++];
    }
    if (!path) break;
    files.set(path, {
      path,
      oldPath,
      status,
      similarity: status === "R" || status === "C" ? Number(code.slice(1)) || 0 : null,
      added: [],
      removed: [],
      contexts: [],
      binary: false,
    });
  }

  let current = null;
  let oldName = null;
  for (const line of patch.split("\n")) {
    if (line.startsWith("diff --git ")) {
      current = null;
      oldName = null;
      continue;
    }
    if (line.startsWith("--- ")) {
      oldName = stripPrefix(line.slice(4));
      continue;
    }
    if (line.startsWith("+++ ")) {
      const newName = stripPrefix(line.slice(4));
      const key = newName ?? oldName;
      current = files.get(key) ?? null;
      continue;
    }
    if (line.startsWith("Binary files ")) {
      const m = line.match(/ and (?:b\/)?(.+) differ$/);
      const key = m && m[1] !== "/dev/null" ? m[1] : null;
      const f = key && files.get(key);
      if (f) f.binary = true;
      continue;
    }
    if (!current) continue;
    if (line.startsWith("@@")) {
      const ctx = line.replace(/^@@[^@]*@@\s?/, "").trim();
      if (ctx) current.contexts.push(ctx);
      continue;
    }
    if (line.startsWith("+") && current.added.length < MAX_LINES_PER_FILE) current.added.push(line.slice(1));
    else if (line.startsWith("-") && current.removed.length < MAX_LINES_PER_FILE) current.removed.push(line.slice(1));
  }
  return [...files.values()];
}

function stripPrefix(name) {
  let n = name.trim();
  if (n.startsWith('"') && n.endsWith('"')) n = n.slice(1, -1);
  if (n === "/dev/null") return null;
  return n.replace(/^[ab]\//, "");
}
