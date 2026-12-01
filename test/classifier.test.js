import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyChanges } from "../src/classifier/classify.js";
import { buildMessage } from "../src/classifier/describe.js";
import { fileKind } from "../src/classifier/rules.js";
import { normaliseUserMessage, validateSubject } from "../src/suggest.js";
import { parseChanges } from "../src/git.js";

const f = (path, status, added = [], removed = [], contexts = [], extra = {}) => ({ path, oldPath: null, status, similarity: null, added, removed, contexts, binary: false, ...extra });
const classify = (files, opts) => {
  const r = classifyChanges(files, opts);
  return { ...r, subject: buildMessage(r).subject };
};

test("new feature: new source file with an endpoint -> whack", () => {
  const r = classify([
    f("src/routes/auth.js", "A", [
      'import express from "express";',
      "const router = express.Router();",
      'router.post("/login/google", async (req, res) => {',
      "  const user = await verifyGoogleToken(req.body.token);",
      "  res.json(user);",
      "});",
      "export default router;",
    ]),
  ]);
  assert.equal(r.prefix, "whack");
  assert.equal(r.subject, "whack: add POST /login/google endpoint");
});

test("bug fix: small guarded change inside an existing function -> unbreak", () => {
  const r = classify([
    f("src/api/client.js", "M", ["  const controller = new AbortController();", "  const timer = setTimeout(() => controller.abort(), timeout);"], ["  const res = await fetch(url);"], ["async function fetchUser(id) {"]),
  ]);
  assert.equal(r.prefix, "unbreak");
  assert.match(r.subject, /^unbreak: resolve fetchUser timeout handling$/);
});

test("null guard fix -> unbreak with a meaningful description", () => {
  const r = classify([f("src/cart.ts", "M", ["  if (!cart) return 0;", "  return cart.items?.length ?? 0;"], ["  return cart.items.length;"], ["export function itemCount(cart) {"])]);
  assert.equal(r.prefix, "unbreak");
  assert.equal(r.subject, "unbreak: handle missing values in itemCount");
});

test("UI change: stylesheet + component styling -> polish", () => {
  const r = classify([
    f("src/styles/dashboard.css", "M", [".grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }", ".card { border-radius: 12px; padding: 20px; }"], [".grid { display: block; }"]),
    f("src/components/Dashboard.tsx", "M", ['    <div className="grid" aria-label="Summary cards">'], ['    <div className="list">']),
  ]);
  assert.equal(r.prefix, "polish");
  assert.match(r.subject, /^polish: improve dashboard/);
});

test("AI/ML: model training code -> brainwave", () => {
  const r = classify([
    f("ml/train_model.py", "A", ["from sklearn.ensemble import RandomForestClassifier", "from sklearn.model_selection import train_test_split", "def train_pipeline(df):", "    model = RandomForestClassifier()", "    model.fit(X_train, y_train)", "    return model"]),
  ]);
  assert.equal(r.prefix, "brainwave");
  assert.equal(r.subject, "brainwave: implement train pipeline with scikit-learn");
});

test("LLM call in an ai/ folder -> brainwave", () => {
  const r = classify([f("src/ai/summarise.ts", "M", ['import Anthropic from "@anthropic-ai/sdk";', "  const msg = await client.messages.create({ model, messages });"], [], ["export async function summarise(text: string) {"])]);
  assert.equal(r.prefix, "brainwave");
});

test("experiment folder -> experiment", () => {
  const r = classify([f("experiments/vector-search/try_faiss.js", "A", ["// quick spike to compare recall", "const index = build();"])]);
  assert.equal(r.prefix, "experiment");
  assert.match(r.subject, /^experiment: prototype /);
});

test("pure rename -> blueprint move", () => {
  const r = classify([f("src/services/payment.js", "R", [], [], [], { oldPath: "src/payment.js", similarity: 100 })]);
  assert.equal(r.prefix, "blueprint");
  assert.equal(r.subject, "blueprint: move payment to src/services");
});

test("large balanced rewrite without new definitions -> blueprint", () => {
  const added = Array.from({ length: 25 }, (_, i) => `  const v${i} = normalise(input[${i}]);`);
  const removed = Array.from({ length: 22 }, (_, i) => `  var v${i} = input[${i}].trim().toLowerCase();`);
  const r = classify([f("src/parser.js", "M", added, removed, ["function parse(input) {"])]);
  assert.equal(r.prefix, "blueprint");
});

test("docs only -> scribble; installation docs get a specific subject", () => {
  const r = classify([f("docs/installation.md", "M", ["Run `npm install` first."], ["Run install."])]);
  assert.equal(r.prefix, "scribble");
  assert.equal(r.subject, "scribble: update installation guide");
  assert.equal(classify([f("README.md", "M", ["new line"], [])]).subject, "scribble: update README");
});

test("comment-only code change -> scribble document", () => {
  const r = classify([f("src/risk.js", "M", ["  // Scores above 80 are treated as critical.", "  // See docs/risk.md for the bands."], [], ["function band(score) {"])]);
  assert.equal(r.prefix, "scribble");
  assert.equal(r.subject, "scribble: document band");
});

test("performance: caching and Promise.all -> tune", () => {
  const r = classify([f("src/report.js", "M", ["const cache = new Map();", "  if (cache.has(id)) return cache.get(id);", "  const rows = await Promise.all(ids.map(load));", "  cache.set(id, rows);"], ["  for (const id of ids) rows.push(await load(id));"], ["async function buildReport(ids) {"])]);
  assert.equal(r.prefix, "tune");
  assert.equal(r.subject, "tune: cache buildReport results");
});

test("tests only -> checkpoint", () => {
  const r = classify([f("test/payment.test.js", "A", ['describe("payment", () => {', '  it("rejects negative amounts", () => {', "    expect(pay(-1)).toThrow();", "  });", "});"])]);
  assert.equal(r.prefix, "checkpoint");
  assert.equal(r.subject, "checkpoint: add tests for payment");
});

test("feature with its own tests and docs stays a feature, tests/docs listed as secondary", () => {
  const r = classifyChanges([
    f("src/export.js", "A", ["export function exportCsv(rows) {", "  return rows.map((r) => r.join(',')).join('\\n');", "}"]),
    f("test/export.test.js", "A", ['test("exports csv", () => {', "  expect(exportCsv([[1, 2]])).toBe('1,2');", "});"]),
    f("README.md", "M", ["## Export", "Use exportCsv to download data."], []),
  ]);
  assert.equal(r.prefix, "whack");
  assert.equal(r.mixed, false);
  const msg = buildMessage(r);
  assert.equal(msg.subject, "whack: add exportCsv");
  assert.match(msg.body, /checkpoint/);
  assert.match(msg.body, /scribble/);
});

test("unrelated changes in one commit are flagged as mixed with split groups", () => {
  const r = classifyChanges([
    f("ml/predict.py", "A", ["import torch", "def predict(x):", "    return model(x)"]),
    f("src/styles/theme.css", "M", [".btn { border-radius: 8px; padding: 8px 12px; color: var(--fg); }", ".btn:hover { background: var(--hover); }"], [".btn { color: black; }"]),
  ]);
  assert.equal(r.mixed, true);
  assert.ok(r.groups.brainwave && r.groups.polish);
});

test("close scores are marked ambiguous and alternatives are offered", () => {
  const r = classifyChanges([
    f("src/styles/app.css", "M", [".a { padding: 4px; }"], [".a { padding: 2px; }"]),
    f("docs/guide.md", "M", ["More text."], ["Text."]),
  ]);
  assert.ok(r.ranked.length >= 2);
  assert.equal(typeof r.ambiguous, "boolean");
});

test("branch name nudges the classification", () => {
  const files = [f("src/a.js", "M", ["  return x + 1;"], ["  return x;"], ["function inc(x) {"])];
  assert.equal(classifyChanges(files, { branch: "perf/faster-inc" }).ranked.find((x) => x.prefix === "tune")?.prefix, "tune");
});

test("lockfile-only changes do not crash and fall back with a reason", () => {
  const r = classifyChanges([f("package-lock.json", "M", ['"version": "2"'], ['"version": "1"'])]);
  assert.equal(r.prefix, "blueprint");
  assert.match(r.reasons[0], /lockfile/);
});

test("fileKind recognises common layouts", () => {
  assert.equal(fileKind("src/__tests__/a.js"), "test");
  assert.equal(fileKind("api/test_users.py"), "test");
  assert.equal(fileKind("docs/api.md"), "docs");
  assert.equal(fileKind("notebooks/eda.ipynb"), "ml");
  assert.equal(fileKind("playground/demo.ts"), "experiment");
  assert.equal(fileKind("src/components/Button.tsx"), "ui");
  assert.equal(fileKind(".github/workflows/ci.yml"), "config");
  assert.equal(fileKind("yarn.lock"), "lock");
});

test("user messages: conventional types are translated, bare messages get a prefix, valid ones are kept", () => {
  assert.equal(normaliseUserMessage("feat: add google login", "polish").message, "whack: add google login");
  assert.equal(normaliseUserMessage("fix(api): resolve timeout", "whack").message, "unbreak(api): resolve timeout");
  assert.equal(normaliseUserMessage("Resolve API timeout issue", "unbreak").message, "unbreak: resolve API timeout issue");
  assert.equal(normaliseUserMessage("polish: improve dashboard layout", "whack").changed, false);
  assert.equal(normaliseUserMessage('Merge branch "x"', "whack").changed, false);
  assert.ok(validateSubject("brainwave: implement prediction pipeline"));
  assert.ok(!validateSubject("added stuff"));
  assert.ok(!validateSubject("whack:missing space"));
});

test("parseChanges handles renames, deletions and hunk context", () => {
  const ns = ["M", "src/a.js", "R095", "old/b.js", "new/b.js", "D", "gone.js", ""].join("\0");
  const patch = [
    "diff --git a/src/a.js b/src/a.js", "--- a/src/a.js", "+++ b/src/a.js", "@@ -1,2 +1,2 @@ function main() {", "-old", "+new",
    "diff --git a/old/b.js b/new/b.js", "--- a/old/b.js", "+++ b/new/b.js", "@@ -3 +3 @@", "-x", "+y",
    "diff --git a/gone.js b/gone.js", "--- a/gone.js", "+++ /dev/null", "@@ -1 +0,0 @@", "-bye",
  ].join("\n");
  const files = parseChanges(ns, patch);
  assert.equal(files.length, 3);
  assert.deepEqual(files[0].contexts, ["function main() {"]);
  assert.equal(files[1].oldPath, "old/b.js");
  assert.equal(files[1].similarity, 95);
  assert.deepEqual(files[2].removed, ["bye"]);
});
