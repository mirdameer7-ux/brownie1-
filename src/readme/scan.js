import fs from "node:fs";
import path from "node:path";
import { tryGit } from "../git.js";

const IGNORE_DIRS = new Set([
  ".git", "node_modules", "dist", "build", "out", ".next", ".nuxt", ".svelte-kit", "coverage",
  "__pycache__", ".venv", "venv", "env", ".tox", "target", "vendor", ".idea", ".vscode",
  ".turbo", ".cache", ".parcel-cache", "bower_components", ".pytest_cache", ".mypy_cache",
]);
const MAX_FILES = 6000;
const MAX_TEXT_BYTES = 256 * 1024;
const MAX_TOTAL_TEXT = 24 * 1024 * 1024;
const TEXT_EXT = /\.(m?[jt]sx?|cjs|py|go|rs|java|kt|swift|rb|php|cs|cpp|c|h|dart|vue|svelte|astro|html?|css|scss|md|mdx|rst|txt|json|ya?ml|toml|ini|cfg|sol|sh|ipynb|sql|graphql|prisma|env\.example|example)$/i;

/** List repository files (tracked + untracked-not-ignored), relative, with "/" separators. */
export function listFiles(root) {
  const fromGit = tryGit(["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root });
  let files;
  if (fromGit) {
    files = fromGit.split("\n").filter(Boolean);
  } else {
    files = [];
    const walk = (dir) => {
      if (files.length >= MAX_FILES) return;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) {
          if (!IGNORE_DIRS.has(e.name)) walk(path.join(dir, e.name));
        } else files.push(path.relative(root, path.join(dir, e.name)));
      }
    };
    walk(root);
  }
  return files
    .map((f) => f.replace(/\\/g, "/"))
    .filter((f) => !f.split("/").some((seg) => IGNORE_DIRS.has(seg)))
    .filter((f) => fs.existsSync(path.join(root, f)))
    .slice(0, MAX_FILES)
    .sort();
}

/** Read the text files we care about, within size limits. */
export function readTexts(root, files) {
  const texts = new Map();
  let total = 0;
  for (const f of files) {
    if (!TEXT_EXT.test(f) && !/(^|\/)(Dockerfile|Makefile|Procfile|Gemfile|\.env\.example|\.gitignore|LICENSE|LICENCE|COPYING)$/.test(f)) continue;
    if (/(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|\.min\.js)$/.test(f)) continue;
    let st;
    try {
      st = fs.statSync(path.join(root, f));
    } catch {
      continue;
    }
    if (st.size > MAX_TEXT_BYTES || total + st.size > MAX_TOTAL_TEXT) continue;
    try {
      texts.set(f, fs.readFileSync(path.join(root, f), "utf8").replace(/^﻿/, ""));
      total += st.size;
    } catch {}
  }
  return texts;
}

export function readJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
