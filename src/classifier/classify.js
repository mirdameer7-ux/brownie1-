import {
  PREFIXES,
  CONTENT_SIGNALS,
  DEFINITION_PATTERNS,
  BRANCH_HINTS,
  fileKind,
  isCommentOnly,
} from "./rules.js";

const AI_PATH = /(^|\/)(ai|llm|ml|agents?|rag|embeddings?)\/|gemini|openai|anthropic|claude|gpt|llm|langchain|embedding|prompt[-_]?(template|builder)|inference/i;
const SUPPORTING_DAMPING = 0.35; // docs/tests that accompany code changes
const MAX_HITS_PER_SIGNAL = 6;

const zero = () => Object.fromEntries(PREFIXES.map((p) => [p, 0]));

/** Find definitions (functions, classes, routes, tools) in a list of lines. */
export function findDefinitions(lines) {
  const out = [];
  // Calls split across lines: registerTool(\n  server,\n  "name", ...)
  const joined = lines.join("\n");
  for (const m of joined.matchAll(/\b(?:registerTool|registerAppTool|server\.tool)\(\s*(?:[\w.]+\s*,\s*)?["'`]([\w.-]+)["'`]/g)) out.push({ kind: "tool", name: m[1] });
  for (const m of joined.matchAll(/\b(?:app|router|server|api|fastify)\.(get|post|put|patch|delete)\(\s*["'`]([^"'`]+)["'`]/gi)) out.push({ kind: "route", name: `${m[1].toUpperCase()} ${m[2]}` });
  const seen = new Set(out.map((d) => `${d.kind}:${d.name}`));
  for (const line of lines) {
    for (const { kind, re } of DEFINITION_PATTERNS) {
      const m = line.match(re);
      if (!m) continue;
      const d = kind === "route" ? { kind, name: `${m[1].toUpperCase()} ${m[2]}` } : { kind, name: m[1] };
      if (!seen.has(`${d.kind}:${d.name}`)) out.push(d);
      seen.add(`${d.kind}:${d.name}`);
      break;
    }
  }
  return out;
}

/** Score one changed file. Returns per-category scores plus what was seen. */
export function scoreFile(file) {
  const kind = fileKind(file.path);
  const scores = zero();
  const signals = [];
  const lines = file.added.length + file.removed.length;
  const size = Math.log2(2 + lines);
  const add = (prefix, amount, why) => {
    if (amount <= 0) return;
    scores[prefix] += amount;
    if (why) signals.push({ prefix, why, amount });
  };

  switch (kind) {
    case "lock":
      return { file, kind, scores, signals, definitions: [], supporting: true };
    case "docs":
      add("scribble", 4 * size, "documentation file");
      return { file, kind, scores, signals, definitions: [], supporting: true };
    case "test":
      add("checkpoint", 4 * size, "test file");
      return { file, kind, scores, signals, definitions: findDefinitions(file.added), supporting: true };
    case "experiment":
      add("experiment", 4 * size, "file in an experiments/prototype folder");
      return { file, kind, scores, signals, definitions: findDefinitions(file.added), supporting: false };
    case "style":
      add("polish", 4 * size, "stylesheet");
      // A brand-new stylesheet usually belongs to the feature it ships with.
      if (file.status === "A") return { file, kind, scores, signals, definitions: [], supporting: true };
      break;
    case "asset":
      add("polish", 2, "image/font asset");
      return { file, kind, scores, signals, definitions: [], supporting: file.status === "A" };
    case "ml":
      add("brainwave", 3 * size, "ML notebook, model or training file");
      break;
    case "data":
      add("brainwave", 1, "dataset file");
      add("experiment", 0.5);
      return { file, kind, scores, signals, definitions: [], supporting: false };
    case "ui":
      add("polish", 1.5 * size, "UI component/template");
      break;
    case "config":
      if (/\.github\/workflows\/|dockerfile|compose\.ya?ml|makefile/i.test(file.path)) add("blueprint", 2 * size, "CI/build/deploy configuration");
      else add("blueprint", 0.8, "project configuration");
      break;
    default:
      break;
  }

  // AI work is often recognisable from where it lives, even without an import.
  if (["source", "ui", "ml"].includes(kind) && AI_PATH.test(file.path)) add("brainwave", 2.5 * size, "AI/LLM-related file");

  // Structural signals from git status.
  if (file.status === "R") {
    const pure = (file.similarity ?? 0) >= 90 && lines <= 6;
    add("blueprint", pure ? 4 : 2.5, pure ? "file moved/renamed without changes" : "file renamed");
  }
  if (file.status === "D" && kind !== "config") add("blueprint", 1.2 * size, "file deleted");

  const definitions = file.binary ? [] : findDefinitions(file.added);
  const removedDefs = file.binary ? [] : findDefinitions(file.removed);
  const removedNames = new Set(removedDefs.map((d) => d.name));
  const newDefs = definitions.filter((d) => !removedNames.has(d.name));

  if (["source", "ui", "ml", "style"].includes(kind) || kind === "config") {
    if (file.status === "A" && ["source", "ui", "ml"].includes(kind)) add("whack", 2 * size, "new source file");

    const toolsOrRoutes = newDefs.filter((d) => ["tool", "route", "command"].includes(d.kind));
    if (toolsOrRoutes.length) add("whack", 3 + 2 * toolsOrRoutes.length, `new ${toolsOrRoutes[0].kind}: ${toolsOrRoutes[0].name}`);
    const fnDefs = newDefs.filter((d) => ["function", "class"].includes(d.kind));
    if (fnDefs.length) add("whack", Math.min(fnDefs.length, 5) * 1.2, `new ${fnDefs[0].kind}: ${fnDefs[0].name}`);

    // Content signals on added lines. Comment-only additions count as docs.
    const code = file.added.filter((l) => !isCommentOnly(l));
    const comments = file.added.length - code.length;
    const hits = new Map();
    for (const line of code) {
      for (const sig of CONTENT_SIGNALS) {
        if (sig.re.test(line)) {
          const k = `${sig.prefix}|${sig.label}`;
          hits.set(k, (hits.get(k) ?? 0) + 1);
        }
      }
    }
    // Fix wording often lives in comments ("// fix: ...").
    for (const line of file.added) {
      if (isCommentOnly(line) && /\b(fix(es|ed)?|bug|workaround)\b/i.test(line)) {
        hits.set("unbreak|fix wording", (hits.get("unbreak|fix wording") ?? 0) + 1);
      }
    }
    for (const [k, n] of hits) {
      const [prefix, label] = k.split("|");
      // Brand-new files cannot fix a bug; error handling there is just good code.
      if (prefix === "unbreak" && file.status === "A") continue;
      const capped = Math.min(n, MAX_HITS_PER_SIGNAL);
      add(prefix, capped * (prefix === "checkpoint" ? 0.8 : 1), `${label} (${n} line${n > 1 ? "s" : ""})`);
    }

    if (code.length === 0 && comments > 0 && file.removed.every(isCommentOnly)) {
      add("scribble", 3 * size, "only comments/docstrings changed");
    }

    // Shape of a modification: small balanced edits look like fixes,
    // large balanced edits with no new definitions look like refactors.
    if (file.status === "M" && ["source", "ui", "ml"].includes(kind)) {
      const a = code.length;
      const r = file.removed.filter((l) => !isCommentOnly(l)).length;
      const balance = Math.min(a, r) / Math.max(a, r, 1);
      if (a + r > 0 && a + r <= 12 && newDefs.length === 0) add("unbreak", 1.5, "small targeted change to existing code");
      if (a + r > 30 && balance > 0.6 && newDefs.length <= 1) add("blueprint", 1.5 * size, "large balanced rewrite of existing code");
      if (r > 0 && a === 0) add("blueprint", 1.2 * size, "code removed");
    }
  }

  return { file, kind, scores, signals, definitions: newDefs, supporting: false };
}

/**
 * Classify a set of changed files into the wHACKiest convention.
 * @param {Array} files from parseChanges()
 * @param {{branch?: string}} options
 */
export function classifyChanges(files, { branch = "" } = {}) {
  const perFile = files.map(scoreFile);
  const hasPrimaryWork = perFile.some((f) => !f.supporting && Object.values(f.scores).some((v) => v > 0));

  const totals = zero();
  for (const f of perFile) {
    const damp = f.supporting && hasPrimaryWork ? SUPPORTING_DAMPING : 1;
    for (const p of PREFIXES) totals[p] += f.scores[p] * damp;
  }

  const reasons = [];
  const hint = BRANCH_HINTS.find((h) => h.re.test(branch));
  const rawTotal = Object.values(totals).reduce((a, b) => a + b, 0);
  if (hint && rawTotal > 0) {
    totals[hint.prefix] += rawTotal * 0.2;
    reasons.push(`branch name "${branch}" suggests ${hint.prefix}`);
  }

  const total = Object.values(totals).reduce((a, b) => a + b, 0);
  const ranked = PREFIXES.map((prefix) => ({
    prefix,
    score: round(totals[prefix]),
    share: total ? totals[prefix] / total : 0,
  }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || PREFIXES.indexOf(a.prefix) - PREFIXES.indexOf(b.prefix));

  // Per-file primary category, for split suggestions and secondary aspects.
  const byFile = perFile.map((f) => {
    const best = PREFIXES.map((p) => [p, f.scores[p]]).sort((a, b) => b[1] - a[1])[0];
    return { path: f.file.path, kind: f.kind, prefix: best[1] > 0 ? best[0] : null, supporting: f.supporting };
  });

  if (!ranked.length) {
    const onlyLocks = perFile.length > 0 && perFile.every((f) => f.kind === "lock");
    return {
      prefix: "blueprint",
      confidence: 0,
      ranked: [],
      ambiguous: true,
      mixed: false,
      groups: {},
      reasons: [onlyLocks ? "only lockfiles changed (dependency update)" : "no recognisable signals in the staged changes"],
      perFile,
      byFile,
    };
  }

  const top = ranked[0];
  const second = ranked[1];
  const ambiguous = Boolean(second && second.share >= 0.28 && top.share - second.share < 0.15);

  const groups = {};
  for (const f of byFile) {
    if (!f.prefix) continue;
    (groups[f.prefix] ??= []).push(f.path);
  }
  // "Mixed" means unrelated primary work, not a feature plus its tests/docs.
  const primaryGroups = Object.entries(groups).filter(([prefix, paths]) => {
    const share = ranked.find((r) => r.prefix === prefix)?.share ?? 0;
    const allSupporting = paths.every((p) => byFile.find((b) => b.path === p)?.supporting);
    return share >= 0.2 && !allSupporting;
  });
  const mixed = primaryGroups.length >= 2;

  // Strongest few reasons for the winning category.
  const topSignals = perFile
    .flatMap((f) => f.signals.filter((s) => s.prefix === top.prefix).map((s) => ({ ...s, path: f.file.path })))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 4)
    .map((s) => `${s.why} — ${s.path}`);
  reasons.unshift(...topSignals);

  return { prefix: top.prefix, confidence: top.share, ranked, ambiguous, mixed, groups, reasons, perFile, byFile };
}

const round = (n) => Math.round(n * 100) / 100;
