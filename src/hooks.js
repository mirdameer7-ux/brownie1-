import fs from "node:fs";
import { commentChar } from "./git.js";
import { suggestForStaged, explanationLines, normaliseUserMessage, validateSubject } from "./suggest.js";
import { PREFIXES } from "./classifier/rules.js";

const skip = () => process.env.WHACKIEST_SKIP === "1";
const log = (...a) => process.stderr.write(`wHACKiest ▸ ${a.join(" ")}\n`);

/**
 * pre-commit: inspect the staged changes before the commit is created and
 * show the classification. Never blocks unless WHACKIEST_BLOCK_MIXED=1.
 */
export function preCommit() {
  if (skip()) return 0;
  const s = suggestForStaged();
  if (!s.files.length) return 0;
  const conf = Math.round(s.result.confidence * 100);
  log(`${s.subject}  (${s.result.prefix} ${conf}%${s.result.ambiguous ? ", ambiguous" : ""})`);
  if (s.result.mixed) {
    log("staged changes span several categories:", Object.keys(s.result.groups).join(", "));
    if (process.env.WHACKIEST_BLOCK_MIXED === "1") {
      log("commit blocked (WHACKIEST_BLOCK_MIXED=1). Split it, or commit with WHACKIEST_SKIP=1.");
      return 1;
    }
  }
  return 0;
}

/**
 * prepare-commit-msg <file> [source] [sha]
 * Plain `git commit`: write the suggestion so the developer reviews it in the editor.
 * `git commit -m`: keep their words, but make sure the prefix follows the convention.
 */
export function prepareCommitMsg(msgFile, source = "", _sha = "") {
  if (skip() || !msgFile) return 0;
  source = source || process.env.PRE_COMMIT_COMMIT_MSG_SOURCE || "";
  if (["merge", "squash", "commit"].includes(source)) return 0;

  const existing = fs.readFileSync(msgFile, "utf8");
  const cc = commentChar();
  const userText = existing
    .split("\n")
    .filter((l) => !l.startsWith(cc))
    .join("\n")
    .trim();

  let s;
  try {
    s = suggestForStaged();
  } catch (err) {
    log(`could not analyse staged changes (${err.message.split("\n")[0]}); leaving the message alone`);
    return 0;
  }
  if (!s.files.length) return 0;

  if (source === "message" || source === "template" || userText) {
    if (!userText) return 0;
    const n = normaliseUserMessage(userText, s.result.prefix);
    if (n.changed) {
      const comments = existing.split("\n").filter((l) => l.startsWith(cc)).join("\n");
      fs.writeFileSync(msgFile, n.message + "\n" + (comments ? "\n" + comments + "\n" : ""));
      log(`${n.reason}: ${n.message.split("\n")[0]}`);
    }
    return 0;
  }

  const comment = explanationLines(s).map((l) => (l ? `${cc} ${l}` : cc)).join("\n");
  fs.writeFileSync(msgFile, `${s.message}\n\n${comment}\n${existing.startsWith("\n") ? "" : "\n"}${existing}`);
  return 0;
}

/** commit-msg <file>: reject subjects that don't follow the convention. */
export function commitMsg(msgFile) {
  if (skip() || !msgFile) return 0;
  const cc = commentChar();
  const subject =
    fs
      .readFileSync(msgFile, "utf8")
      .split("\n")
      .find((l) => l.trim() && !l.startsWith(cc)) ?? "";
  if (!subject.trim()) return 0; // git aborts empty messages itself
  if (validateSubject(subject.trim())) return 0;

  let hint = "";
  try {
    hint = suggestForStaged().subject;
  } catch {}
  log(`commit message does not follow the wHACKiest convention:\n    ${subject}`);
  log(`expected "<prefix>: <description>" with one of: ${PREFIXES.join(", ")}`);
  if (hint) log(`suggestion: ${hint}`);
  log("bypass once with: WHACKIEST_SKIP=1 git commit ...");
  return 1;
}
