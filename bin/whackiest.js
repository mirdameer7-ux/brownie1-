#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { preCommit, prepareCommitMsg, commitMsg } from "../src/hooks.js";
import { suggestForStaged, suggestForFiles, explanationLines } from "../src/suggest.js";
import { buildMessage } from "../src/classifier/describe.js";
import { CATEGORIES, PREFIXES } from "../src/classifier/rules.js";
import { commitChanges, commitSubject } from "../src/git.js";
import { install, uninstall, init } from "../src/install.js";
import { generateReadme } from "../src/readme/generate.js";

const pkg = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "package.json"), "utf8"));

const HELP = `wHACKiest ${pkg.version} — commit classification and README generation

Commit hooks
  whackiest init                 install hooks, add the README workflow and a PROBLEM_STATEMENT.md template
  whackiest install              install git hooks (pre-commit, prepare-commit-msg, commit-msg)
  whackiest uninstall            remove the hooks and restore any previous ones
  whackiest suggest [--json]     suggest a message for the staged changes
  whackiest commit               review, edit or pick a prefix, then commit
  whackiest classify <rev>...    classify existing commits (e.g. HEAD, a1b2c3d)

README
  whackiest readme [options]     analyse the repository and generate README.md
      --dir <path>               repository to analyse (default: .)
      --problem <path|text>      problem statement file or text
      --out <file>               README path (default: README.md in --dir)
      --category <id>            force a category: ai-ml, fintech, security, web-app, dev-tool, mobile, data, blockchain
      --mode merge|replace       merge keeps existing sections (default); replace regenerates everything
      --write | --check | --print   write the file, exit 1 if outdated, or print (default: print)
      --no-llm                   skip the optional Claude-written overview
      --json                     print the analysis instead of the README

Prefixes: ${PREFIXES.map((p) => `${p} (${CATEGORIES[p].purpose})`).join(", ")}
`;

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=");
      if (v !== undefined) out[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith("--") && ["dir", "problem", "out", "category", "mode"].includes(k)) out[k] = argv[++i];
      else out[k] = true;
    } else out._.push(a);
  }
  return out;
}

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const c = {
  bold: (s) => (color ? `\x1b[1m${s}\x1b[0m` : s),
  green: (s) => (color ? `\x1b[32m${s}\x1b[0m` : s),
  dim: (s) => (color ? `\x1b[2m${s}\x1b[0m` : s),
  yellow: (s) => (color ? `\x1b[33m${s}\x1b[0m` : s),
};

function printSuggestion(s) {
  console.log(`${c.bold("Suggested:")} ${c.green(s.subject)}`);
  if (s.body) console.log(s.body.split("\n").map((l) => "  " + l).join("\n"));
  console.log();
  for (const line of explanationLines(s).slice(3)) console.log(c.dim(line));
}

async function interactiveCommit() {
  let s = suggestForStaged();
  if (!s.files.length) {
    console.error("Nothing is staged. Stage changes with `git add` first.");
    return 1;
  }
  let message = s.message;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (;;) {
      console.log();
      printSuggestion({ ...s, subject: message.split("\n")[0], body: message.split("\n").slice(2).join("\n") });
      const ans = (await rl.question(`\n${c.bold("[a]")}ccept  ${c.bold("[e]")}dit in editor  ${c.bold("[p]")}ick prefix  ${c.bold("[w]")}rite description  ${c.bold("[q]")}uit > `)).trim().toLowerCase();
      if (ans === "" || ans === "a") {
        return runCommit(["-m", message]);
      }
      if (ans === "e") {
        rl.close();
        return runCommit(["-e", "-m", message]);
      }
      if (ans === "p") {
        PREFIXES.forEach((p, i) => console.log(`  ${i + 1}. ${p.padEnd(11)} ${c.dim(CATEGORIES[p].purpose)}`));
        const n = Number(await rl.question("prefix number > "));
        const chosen = PREFIXES[n - 1];
        if (chosen) message = buildMessage(s.result, chosen).message;
        continue;
      }
      if (ans === "w") {
        const desc = (await rl.question(`${message.split(":")[0]}: `)).trim();
        if (desc) message = `${message.split(":")[0]}: ${desc}`;
        continue;
      }
      if (ans === "q") {
        console.log("Aborted. Nothing was committed.");
        return 1;
      }
    }
  } finally {
    rl.close();
  }
}

function runCommit(args) {
  const r = spawnSync("git", ["commit", ...args], { stdio: "inherit" });
  return r.status ?? 1;
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);

  switch (cmd) {
    case "hook": {
      const [name, ...hookArgs] = rest;
      if (name === "pre-commit") return preCommit();
      if (name === "prepare-commit-msg") return prepareCommitMsg(...hookArgs);
      if (name === "commit-msg") return commitMsg(...hookArgs);
      console.error(`unknown hook: ${name}`);
      return 1;
    }
    case "install": {
      const r = install();
      r.report.forEach((l) => console.log(`✓ ${l}`));
      console.log(c.dim(`hooks in ${r.hooksDir}`));
      return 0;
    }
    case "uninstall": {
      const r = uninstall();
      (r.report.length ? r.report : ["no wHACKiest hooks found"]).forEach((l) => console.log(`✓ ${l}`));
      return 0;
    }
    case "init": {
      const r = init();
      r.report.forEach((l) => console.log(`✓ ${l}`));
      return 0;
    }
    case "suggest": {
      const s = suggestForStaged();
      if (args.json) {
        console.log(JSON.stringify({ subject: s.subject, body: s.body, prefix: s.result.prefix, confidence: s.result.confidence, ambiguous: s.result.ambiguous, mixed: s.result.mixed, ranked: s.result.ranked, groups: s.result.groups, reasons: s.result.reasons, alternatives: s.alternatives.map((a) => a.subject) }, null, 2));
      } else if (!s.files.length) console.log("Nothing is staged.");
      else printSuggestion(s);
      return 0;
    }
    case "classify": {
      const revs = args._.length ? args._ : ["HEAD"];
      for (const rev of revs) {
        // Past commits: the current branch name says nothing about them.
        const s = suggestForFiles(commitChanges(rev, process.cwd()));
        const pct = Math.round(s.result.confidence * 100);
        console.log(`${c.dim(rev.slice(0, 12).padEnd(12))} ${c.green(s.subject)} ${c.dim(`(${pct}%${s.result.ambiguous ? ", ambiguous" : ""}${s.result.mixed ? ", mixed" : ""})`)}`);
        if (args.verbose) console.log(c.dim(`             was: ${commitSubject(rev)}`));
      }
      return 0;
    }
    case "commit":
      return interactiveCommit();
    case "readme":
    case "analyze": {
      const dir = path.resolve(args.dir ?? ".");
      const out = args.out ? path.resolve(args.out) : path.join(dir, "README.md");
      const res = await generateReadme(dir, {
        problemStatement: args.problem,
        readmePath: path.relative(dir, out),
        category: args.category,
        mode: args.mode,
        useLlm: !args["no-llm"],
      });
      if (args.json || cmd === "analyze") {
        const { files, root, ...rest } = res.facts;
        console.log(JSON.stringify({ ...rest, fileCount: files.length, plan: res.plan }, null, 2));
        return 0;
      }
      if (args.check) {
        if (res.changed) {
          console.error(`${path.relative(process.cwd(), out) || "README.md"} is out of date. Run: whackiest readme --write`);
          return 1;
        }
        console.log("README is up to date.");
        return 0;
      }
      if (args.write) {
        fs.writeFileSync(out, res.text);
        const cat = res.facts.categories;
        console.error(`✓ ${path.relative(process.cwd(), out) || "README.md"} written — ${cat.primary.label}${cat.secondary.length ? ` (+ ${cat.secondary.map((s) => s.label).join(", ")})` : ""}`);
        if (res.report.added.length) console.error(`  added: ${res.report.added.join(", ")}`);
        if (res.report.refreshed.length) console.error(`  refreshed: ${res.report.refreshed.join(", ")}`);
        if (res.report.kept.length) console.error(`  kept your sections: ${res.report.kept.join(", ")}`);
        if (process.env.GITHUB_OUTPUT) {
          fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${res.changed}\ncategory=${cat.primary.id}\n`);
        }
        return 0;
      }
      process.stdout.write(res.text);
      return 0;
    }
    case "--version":
    case "-v":
      console.log(pkg.version);
      return 0;
    case undefined:
    case "help":
    case "--help":
    case "-h":
      console.log(HELP);
      return 0;
    default:
      console.error(`unknown command: ${cmd}\n`);
      console.log(HELP);
      return 1;
  }
}

main().then(
  (code) => process.exit(code ?? 0),
  (err) => {
    console.error(`wHACKiest: ${err.message}`);
    process.exit(cmd_is_hook() ? 0 : 1);
  },
);

// A crashed hook must never block a commit.
function cmd_is_hook() {
  return process.argv[2] === "hook" && process.argv[3] !== "commit-msg";
}
