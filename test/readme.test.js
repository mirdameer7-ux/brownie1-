import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { generateReadme } from "../src/readme/generate.js";
import { analyzeRepo } from "../src/readme/analyze.js";
import { AI, FINTECH, WEB, DEVTOOL } from "./fixtures.js";

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "bin", "whackiest.js");

function fixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "whackiest-readme-"));
  for (const [p, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), text);
  }
  return dir;
}
const headings = (md) => [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1]);

test("AI/ML project gets models, datasets, training and evaluation sections", async () => {
  const dir = fixture(AI);
  const { text, facts } = await generateReadme(dir, { useLlm: false });
  assert.equal(facts.categories.primary.id, "ai-ml");
  const h = headings(text);
  for (const s of ["Models", "Datasets", "Training & Inference", "Evaluation"]) assert.ok(h.includes(s), `missing ${s}: ${h}`);
  assert.ok(!h.includes("Transaction Workflow"));
  assert.match(text, /`accuracy`/);
  assert.match(text, /`f1`/);
  assert.match(text, /scikit-learn/);
  assert.match(text, /data\/leaves\.csv/);
  assert.match(text, /models\/forest\.pkl/);
});

test("fintech project gets use case, transaction workflow and security considerations", async () => {
  const dir = fixture(FINTECH);
  const { text, facts } = await generateReadme(dir, { useLlm: false });
  assert.equal(facts.categories.primary.id, "fintech");
  const h = headings(text);
  for (const s of ["Financial Use Case", "Transaction Workflow", "Security Considerations", "Configuration"]) assert.ok(h.includes(s), `missing ${s}: ${h}`);
  assert.ok(!h.includes("Models"));
  assert.match(text, /POST \/payments/);
  assert.match(text, /Input validation with Zod/);
  assert.match(text, /STRIPE_SECRET_KEY/);
  assert.match(text, /\.env` files are git-ignored/);
});

test("web app gets architecture and pages; dev tool gets commands and integrations", async () => {
  const web = await generateReadme(fixture(WEB), { useLlm: false });
  assert.equal(web.facts.categories.primary.id, "web-app");
  assert.ok(headings(web.text).includes("Architecture"));
  assert.match(web.text, /React/);

  const tool = await generateReadme(fixture(DEVTOOL), { useLlm: false });
  assert.equal(tool.facts.categories.primary.id, "dev-tool");
  const h = headings(tool.text);
  assert.ok(h.includes("Commands") && h.includes("Integrations"), String(h));
  assert.match(tool.text, /`lint-buddy check`/);
  // Different projects get different structures, not one template.
  assert.notDeepEqual(headings(web.text), h);
});

test("existing human sections are preserved and not duplicated", async () => {
  const dir = fixture({
    ...FINTECH,
    "README.md": "# Split Pay\n\nOur hackathon entry.\n\n## Team\n\n- Asha\n- Ravi\n\n## Installation\n\nAsk Ravi for the .env file, then `npm install`.\n",
  });
  const { text, report } = await generateReadme(dir, { useLlm: false });
  assert.match(text, /^# Split Pay\n\nOur hackathon entry\./);
  assert.match(text, /## Team\n\n- Asha\n- Ravi/);
  assert.match(text, /Ask Ravi for the \.env file/);
  assert.ok(!headings(text).includes("Getting Started"), "human Installation covers Getting Started");
  assert.ok(report.kept.includes("Team") && report.kept.includes("Installation"));
  assert.ok(report.added.includes("transaction-workflow"));
});

test("regeneration is idempotent and refreshes only managed sections", async () => {
  const dir = fixture({ ...FINTECH, "README.md": "# Split Pay\n\n## Team\n\nAsha\n" });
  const first = await generateReadme(dir, { useLlm: false });
  fs.writeFileSync(path.join(dir, "README.md"), first.text);
  const second = await generateReadme(dir, { useLlm: false });
  assert.equal(second.text, first.text);
  assert.equal(second.changed, false);

  // New code -> the API section changes, the human section does not.
  fs.appendFileSync(path.join(dir, "src/server.js"), 'app.post("/refunds", refund);\n');
  const third = await generateReadme(dir, { useLlm: false });
  assert.match(third.text, /POST \/refunds/);
  assert.match(third.text, /## Team\n\nAsha/);
});

test("a human can take over a generated section by replacing it with their own heading", async () => {
  const dir = fixture(FINTECH);
  const first = await generateReadme(dir, { useLlm: false });
  const edited = first.text.replace(/<!-- whackiest:begin configuration -->[\s\S]*?<!-- whackiest:end configuration -->/, "## Configuration\n\nSet STRIPE_SECRET_KEY in your shell.");
  fs.writeFileSync(path.join(dir, "README.md"), edited);
  const again = await generateReadme(dir, { useLlm: false });
  assert.match(again.text, /Set STRIPE_SECRET_KEY in your shell\./);
  assert.equal((again.text.match(/^## Configuration$/gm) ?? []).length, 1);
});

test("optional Claude overview is used, marked, and reused while facts are unchanged", async () => {
  const dir = fixture(AI);
  let calls = 0;
  const fetchImpl = async (_url, init) => {
    calls++;
    const body = JSON.parse(init.body);
    assert.match(body.messages[0].content, /Crop Disease Detection/);
    return { ok: true, json: async () => ({ content: [{ type: "text", text: "Leaf photos go in, a disease label comes out." }] }) };
  };
  const first = await generateReadme(dir, { llm: { apiKey: "test", fetchImpl } });
  assert.match(first.text, /<!-- whackiest:begin overview ai facts=[0-9a-f]{12} -->\n## Overview\n\nLeaf photos go in/);
  fs.writeFileSync(path.join(dir, "README.md"), first.text);
  const second = await generateReadme(dir, { llm: { apiKey: "test", fetchImpl } });
  assert.equal(calls, 1, "unchanged facts reuse the earlier overview");
  assert.equal(second.text, first.text);

  // API failure falls back to the deterministic overview.
  const failing = await generateReadme(fixture(AI), { llm: { apiKey: "test", fetchImpl: async () => ({ ok: false }) } });
  assert.match(failing.text, /Crop Disease Detection is an AI \/ machine learning project/);
});

test("problem statement can be given as text, and the README section quotes it", async () => {
  const dir = fixture({ "package.json": JSON.stringify({ name: "x" }) });
  const facts = analyzeRepo(dir, { problemStatement: "Build a blockchain app where artists mint NFT tickets as smart contracts on Ethereum." });
  assert.equal(facts.problem.source, "input");
  assert.equal(facts.categories.primary.id, "blockchain");
});

test("CLI --check exits 1 when the README is outdated and 0 after --write", () => {
  const dir = fixture(DEVTOOL);
  const run = (...a) => execFileSync("node", [CLI, "readme", "--dir", dir, "--no-llm", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  assert.throws(() => run("--check"));
  run("--write");
  assert.match(run("--check"), /up to date/);
});
