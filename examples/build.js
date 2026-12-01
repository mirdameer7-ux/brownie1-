// Regenerates the example READMEs from the test fixtures:
//   node examples/build.js
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateReadme } from "../src/readme/generate.js";
import { AI, FINTECH, WEB, DEVTOOL } from "../test/fixtures.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const examples = { "ai-ml-crop-disease": AI, "fintech-split-pay": FINTECH, "web-app-volunteer-hub": WEB, "dev-tool-lint-buddy": DEVTOOL };

for (const [name, files] of Object.entries(examples)) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `whackiest-${name}-`));
  for (const [p, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), text);
  }
  const { text, facts } = await generateReadme(dir, { useLlm: false });
  fs.writeFileSync(path.join(here, `${name}.md`), text);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${name}.md — ${facts.categories.primary.label}`);
}
