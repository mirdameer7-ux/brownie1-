import { classifyChanges } from "./classifier/classify.js";
import { buildMessage } from "./classifier/describe.js";
import { CATEGORIES, PREFIXES, CONVENTIONAL_MAP } from "./classifier/rules.js";
import { stagedChanges, currentBranch } from "./git.js";

export const SUBJECT_RE = new RegExp(`^(${PREFIXES.join("|")})(\\([\\w./-]+\\))?!?: \\S`);
const PASSTHROUGH_RE = /^(Merge |Revert "|fixup! |squash! |amend! |Initial commit$)/;

/** Analyse staged changes and build a suggestion. */
export function suggestForStaged(cwd = process.cwd()) {
  const files = stagedChanges(cwd);
  return suggestForFiles(files, { branch: currentBranch(cwd) });
}

export function suggestForFiles(files, { branch = "" } = {}) {
  const result = classifyChanges(files, { branch });
  const msg = buildMessage(result);
  const alternatives = result.ranked
    .slice(1, 3)
    .filter((r) => r.share >= 0.12)
    .map((r) => ({ ...r, subject: buildMessage(result, r.prefix).subject }));
  return { files, result, ...msg, alternatives };
}

const pct = (x) => `${Math.round(x * 100)}%`;

/** Comment block shown under the suggestion in the commit editor. */
export function explanationLines(s) {
  const { result } = s;
  const out = [];
  out.push("wHACKiest suggested this message from your staged changes.");
  out.push("Edit it, keep it, or delete everything to abort the commit.");
  out.push("");
  if (!s.files.length) {
    out.push("No staged changes were found.");
    return out;
  }
  const breakdown = result.ranked.slice(0, 4).map((r) => `${r.prefix} ${pct(r.share)}`).join(", ");
  out.push(`Classification: ${result.prefix} (${CATEGORIES[result.prefix].purpose})${breakdown ? ` — ${breakdown}` : ""}`);
  for (const r of result.reasons.slice(0, 4)) out.push(`  • ${r}`);
  if (result.ambiguous) {
    out.push("");
    out.push("This change is ambiguous. Close alternatives:");
    for (const a of s.alternatives) out.push(`  ${a.subject}`);
  } else if (s.alternatives.length) {
    out.push("");
    out.push("Other possible prefixes:");
    for (const a of s.alternatives) out.push(`  ${a.subject}`);
  }
  if (result.mixed) {
    out.push("");
    out.push("These changes span several categories. Consider splitting the commit:");
    for (const [prefix, paths] of Object.entries(result.groups)) {
      const shown = paths.slice(0, 4).join(", ") + (paths.length > 4 ? `, +${paths.length - 4} more` : "");
      out.push(`  ${prefix}: ${shown}`);
    }
    out.push("  (unstage a group with: git restore --staged <files>)");
  }
  out.push("");
  out.push(`Prefixes: ${PREFIXES.join(", ")}`);
  return out;
}

/**
 * Normalise a message a developer typed with `-m`: keep a valid wHACKiest
 * prefix, translate a Conventional Commits type, otherwise add the suggestion's prefix.
 */
export function normaliseUserMessage(message, suggestedPrefix) {
  const [first, ...rest] = message.split("\n");
  const subject = first.trim();
  if (!subject || SUBJECT_RE.test(subject) || PASSTHROUGH_RE.test(subject)) return { message, changed: false };
  const conv = subject.match(/^(\w+)(\([\w./-]+\))?(!)?:\s*(.+)$/);
  if (conv && CONVENTIONAL_MAP[conv[1].toLowerCase()]) {
    const mapped = CONVENTIONAL_MAP[conv[1].toLowerCase()];
    return { message: [`${mapped}${conv[2] ?? ""}${conv[3] ?? ""}: ${conv[4]}`, ...rest].join("\n"), changed: true, reason: `translated "${conv[1]}" to "${mapped}"` };
  }
  const desc = subject.charAt(0).toLowerCase() + subject.slice(1);
  return { message: [`${suggestedPrefix}: ${desc}`, ...rest].join("\n"), changed: true, reason: `added "${suggestedPrefix}" prefix` };
}

export function validateSubject(subject) {
  return SUBJECT_RE.test(subject) || PASSTHROUGH_RE.test(subject);
}
