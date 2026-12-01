import fs from "node:fs";
import path from "node:path";
import { listFiles, readTexts, readJson } from "./scan.js";
import { TECH, LANGUAGES, PROJECT_CATEGORIES } from "./knowledge.js";
import { tryGit } from "../git.js";

const PROBLEM_FILES = [
  "PROBLEM_STATEMENT.md", "problem_statement.md", "problem-statement.md", "PROBLEM.md", "HACKATHON.md",
  "docs/PROBLEM_STATEMENT.md", "docs/problem-statement.md", "docs/problem.md", ".github/PROBLEM_STATEMENT.md",
  ".whackiest/problem.md",
];
const IGNORED_ENV = new Set(["NODE_ENV", "PATH", "HOME", "CI", "PWD", "USER", "SHELL", "TERM", "TMPDIR", "PORT_FALLBACK", "GITHUB_ACTIONS", "DEBUG"]);

/**
 * Analyse a repository and return the facts the README is built from.
 * Every fact here comes from a file in the repository; nothing is invented.
 */
export function analyzeRepo(root, options = {}) {
  root = path.resolve(root);
  const files = listFiles(root);
  const texts = readTexts(root, files);
  const config = readJson(texts.get(".whackiest.json") ?? "") ?? {};

  const problem = readProblemStatement(root, texts, options.problemStatement ?? config.problemStatement);
  const existingReadme = texts.get(options.readmePath ?? "README.md") ?? "";
  const manifests = readManifests(files, texts);
  const languages = detectLanguages(files);
  const technologies = detectTechnologies(manifests, files, texts);
  const tags = new Set(technologies.flatMap((t) => t.tags));

  const facts = {
    root,
    name: options.title ?? config.title ?? projectName(root, manifests, existingReadme, problem),
    tagline: tagline(manifests, problem, existingReadme),
    problem,
    repoUrl: repoUrl(root),
    files,
    languages,
    technologies,
    manifests,
    features: extractFeatures(files, texts, manifests),
    env: extractEnv(texts),
    scripts: extractScripts(manifests, files, texts),
    tests: detectTests(files, manifests, technologies),
    docker: detectDocker(files, texts),
    integrations: detectIntegrations(files, texts, tags),
    ml: detectMl(files, texts, technologies),
    finance: detectFinance(files, texts),
    securityEvidence: detectSecurity(files, texts, technologies),
    disclaimers: extractDisclaimers(texts),
    license: detectLicense(files, texts),
    structure: buildStructure(files),
  };
  facts.categories = detectCategories(facts, existingReadme, options.category ?? config.category);
  return facts;
}

function readProblemStatement(root, texts, explicit) {
  const candidates = explicit ? [explicit] : PROBLEM_FILES;
  for (const c of candidates) {
    const p = path.resolve(root, c);
    if (!fs.existsSync(p)) {
      // `explicit` may be the statement itself (action input), not a path.
      if (explicit && c === explicit && !/\.(md|txt)$/i.test(c) && c.length > 40) return { source: "input", text: c.trim() };
      continue;
    }
    const text = fs.readFileSync(p, "utf8").replace(/^﻿/, "").replace(/<!--[\s\S]*?-->/g, "").trim();
    const body = text.replace(/^#.*$/m, "").trim();
    if (body.length > 20) return { source: path.relative(root, p).replace(/\\/g, "/"), text };
  }
  // A "Problem Statement" section in the existing README also counts.
  const readme = texts.get("README.md") ?? "";
  const m = readme.match(/^#{1,3}\s*(?:the\s+)?problem(?:\s+statement)?\s*$([\s\S]*?)(?=^#{1,3}\s)/im);
  if (m && m[1].trim().length > 20) return { source: "README.md", text: m[1].trim() };
  return null;
}

function readManifests(files, texts) {
  const packages = [];
  for (const f of files.filter((f) => /(^|\/)package\.json$/.test(f)).slice(0, 12)) {
    const json = readJson(texts.get(f) ?? "");
    if (json) packages.push({ path: f, dir: path.posix.dirname(f), json });
  }
  const python = [];
  for (const f of files.filter((f) => /(^|\/)(requirements[\w.-]*\.txt|pyproject\.toml|Pipfile|setup\.py)$/.test(f)).slice(0, 8)) {
    python.push({ path: f, dir: path.posix.dirname(f), deps: pythonDeps(f, texts.get(f) ?? ""), text: texts.get(f) ?? "" });
  }
  const other = [];
  const goMod = files.find((f) => /(^|\/)go\.mod$/.test(f));
  if (goMod) other.push({ kind: "go", path: goMod, dir: path.posix.dirname(goMod), deps: [...(texts.get(goMod) ?? "").matchAll(/^\s*([\w./-]+\.[\w./-]+)\s+v[\d.]+/gm)].map((m) => m[1]) });
  const cargo = files.find((f) => /(^|\/)Cargo\.toml$/.test(f));
  if (cargo) other.push({ kind: "rust", path: cargo, dir: path.posix.dirname(cargo), deps: sectionKeys(texts.get(cargo) ?? "", "dependencies") });
  const pub = files.find((f) => /(^|\/)pubspec\.yaml$/.test(f));
  if (pub) other.push({ kind: "dart", path: pub, dir: path.posix.dirname(pub), deps: ["flutter", ...yamlKeys(texts.get(pub) ?? "", "dependencies")] });
  const pom = files.find((f) => /(^|\/)pom\.xml$/.test(f));
  if (pom) other.push({ kind: "java", path: pom, dir: path.posix.dirname(pom), deps: [...(texts.get(pom) ?? "").matchAll(/<artifactId>([^<]+)<\/artifactId>/g)].map((m) => m[1]) });
  return { packages, python, other };
}

function pythonDeps(file, text) {
  if (/requirements|Pipfile/.test(file)) {
    return text
      .split("\n")
      .map((l) => l.replace(/#.*/, "").trim())
      .filter((l) => l && !l.startsWith("-") && !l.startsWith("["))
      .map((l) => l.split(/[<>=!~;\s\[]/)[0].toLowerCase())
      .filter(Boolean);
  }
  return [...text.matchAll(/["']([A-Za-z][\w.-]*)\s*(?:[<>=!~\[][^"']*)?["']/g)].map((m) => m[1].toLowerCase());
}

function sectionKeys(toml, section) {
  const m = toml.match(new RegExp(`^\\[${section}\\]\\s*$([\\s\\S]*?)(?=^\\[|$(?![\\s\\S]))`, "m"));
  return m ? [...m[1].matchAll(/^([\w-]+)\s*=/gm)].map((x) => x[1]) : [];
}

function yamlKeys(yaml, section) {
  const m = yaml.match(new RegExp(`^${section}:\\s*$([\\s\\S]*?)(?=^\\S)`, "m"));
  return m ? [...m[1].matchAll(/^ {2}([\w-]+):/gm)].map((x) => x[1]) : [];
}

function allDeps(manifests) {
  const deps = [];
  for (const p of manifests.packages) {
    for (const k of ["dependencies", "devDependencies", "peerDependencies"]) {
      for (const name of Object.keys(p.json[k] ?? {})) deps.push({ name, dev: k === "devDependencies", where: p.path });
    }
  }
  for (const p of manifests.python) for (const name of p.deps) deps.push({ name, dev: false, where: p.path });
  for (const o of manifests.other) for (const name of o.deps) deps.push({ name, dev: false, where: o.path });
  return deps;
}

function matchTech(name) {
  const lower = name.toLowerCase();
  for (const [key, label, tags] of TECH) {
    const hit = key.endsWith("/") ? lower.startsWith(key) : lower === key;
    if (hit) return label ? { name: label, tags } : { skip: true };
  }
  return null;
}

function detectTechnologies(manifests, files, texts) {
  const found = new Map();
  for (const d of allDeps(manifests)) {
    const t = matchTech(d.name);
    if (!t || t.skip) continue;
    const e = found.get(t.name) ?? { name: t.name, tags: t.tags, deps: new Set(), dev: true };
    e.deps.add(d.name);
    e.dev = e.dev && d.dev;
    found.set(t.name, e);
  }
  // Signals without a dependency entry.
  const extra = (name, tags, cond) => cond && !found.has(name) && found.set(name, { name, tags, deps: new Set(), dev: false });
  extra("Docker", ["deploy"], files.some((f) => /(^|\/)Dockerfile$/.test(f)));
  extra("GitHub Actions", ["devtool"], files.some((f) => f.startsWith(".github/workflows/")));
  extra("Solidity", ["blockchain"], files.some((f) => f.endsWith(".sol")));
  extra("Jupyter", ["data"], files.some((f) => f.endsWith(".ipynb")));
  extra("Node.js test runner", ["testing"], [...texts.values()].some((t) => /from ["']node:test["']/.test(t)));
  return [...found.values()].map((t) => ({ ...t, deps: [...t.deps] })).sort((a, b) => a.name.localeCompare(b.name));
}

function detectLanguages(files) {
  const counts = {};
  for (const f of files) {
    const ext = f.split(".").pop().toLowerCase();
    const lang = LANGUAGES[ext];
    if (lang && !/\.d\.ts$/.test(f)) counts[lang] = (counts[lang] ?? 0) + 1;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, n]) => ({ name, files: n, share: n / total }));
}

function projectName(root, manifests, readme, problem) {
  const h1 = readme.match(/^#\s+(.+)$/m)?.[1]?.replace(/[*_`]|!\[.*?\]\(.*?\)|<[^>]+>/g, "").trim();
  if (h1) return h1;
  const rootPkg = manifests.packages.find((p) => p.dir === ".");
  if (rootPkg?.json.name) return titleCase(rootPkg.json.name.replace(/^@[^/]+\//, ""));
  const ps = problem?.text.match(/^#\s+(.+)$/m)?.[1]?.trim();
  if (ps && !/^problem statement$/i.test(ps)) return ps;
  return titleCase(path.basename(root));
}

const titleCase = (s) => s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

function firstSentence(text) {
  const clean = text
    .replace(/^#.*$/gm, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>]/g, "")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .find((p) => p.length > 30 && !/^(\||-|\d+\.)/.test(p));
  if (!clean) return "";
  const m = clean.match(/^(.{30,220}?[.!?])(\s|$)/);
  return (m ? m[1] : clean.slice(0, 200)).trim();
}

function tagline(manifests, problem, readme) {
  const rootPkg = manifests.packages.find((p) => p.dir === ".") ?? manifests.packages[0];
  if (rootPkg?.json.description) return rootPkg.json.description;
  const fromReadme = firstSentence(readme);
  if (fromReadme) return fromReadme;
  if (problem) return firstSentence(problem.text);
  return "";
}

function repoUrl(root) {
  if (process.env.GITHUB_REPOSITORY) return `https://github.com/${process.env.GITHUB_REPOSITORY}`;
  const remote = tryGit(["remote", "get-url", "origin"], { cwd: root });
  if (!remote) return null;
  const m = remote.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/);
  return m ? `https://github.com/${m[1]}` : null;
}

const codeFiles = (texts) => [...texts.entries()].filter(([f]) => /\.(m?[jt]sx?|cjs|py|go|rs|rb|php|java|kt)$/.test(f) && !/\.(test|spec)\./.test(f) && !/(^|\/)(tests?|__tests__)\//.test(f));

function extractFeatures(files, texts, manifests) {
  const tools = [];
  const routes = [];
  const commands = [];
  const pages = [];
  for (const [f, t] of codeFiles(texts)) {
    for (const m of t.matchAll(/\b(registerTool|registerAppTool|server\.tool)\(\s*(?:\w+\s*,\s*)?["'`]([\w.-]+)["'`]\s*,\s*([\s\S]{0,900}?)(?:\n\s*\}\s*,|\binputSchema\b|async\s*\()/g)) {
      const body = m[3];
      const title = body.match(/\btitle\s*:\s*["'`]([^"'`]+)["'`]/)?.[1];
      const description = body.match(/\bdescription\s*:\s*["'`]([^"'`]+)["'`]/)?.[1];
      if (!tools.some((x) => x.name === m[2])) tools.push({ name: m[2], title, description, file: f, app: m[1] === "registerAppTool" });
    }
    for (const m of t.matchAll(/@mcp\.tool\([^)]*\)\s*\n\s*(?:async\s+)?def\s+(\w+)\s*\([^)]*\)[^:]*:\s*(?:"""([\s\S]*?)""")?/g)) {
      tools.push({ name: m[1], description: m[2]?.trim().split("\n")[0], file: f });
    }
    for (const m of t.matchAll(/\b(?:app|router|server|api|fastify)\.(get|post|put|patch|delete)\(\s*["'`]([^"'`]+)["'`]/gi)) {
      routes.push({ method: m[1].toUpperCase(), path: m[2], file: f });
    }
    for (const m of t.matchAll(/@\w+\.(get|post|put|patch|delete)\(\s*["']([^"']+)["']/g)) routes.push({ method: m[1].toUpperCase(), path: m[2], file: f });
    for (const m of t.matchAll(/@\w+\.route\(\s*["']([^"']+)["'](?:[^)]*methods\s*=\s*\[([^\]]+)\])?/g)) {
      const methods = m[2] ? m[2].replace(/["'\s]/g, "").split(",") : ["GET"];
      for (const method of methods) routes.push({ method: method.toUpperCase(), path: m[1], file: f });
    }
    if (/(^|\/)(bin|cli)\//.test(f) || /\bprocess\.argv\b|argparse|click\.|typer\./.test(t)) {
      for (const m of t.matchAll(/\.command\(\s*["'`]([\w:-]+)/g)) commands.push({ name: m[1], file: f });
      for (const m of t.matchAll(/add_parser\(\s*["']([\w-]+)["']/g)) commands.push({ name: m[1], file: f });
      if (/(^|\/)(bin|cli)\//.test(f)) for (const m of t.matchAll(/^\s*case\s+["']([a-z][\w-]*)["']\s*:/gm)) commands.push({ name: m[1], file: f });
    }
  }
  for (const f of files) {
    const next = f.match(/(?:^|\/)app\/(.*)\/?page\.(?:tsx|jsx|js|ts)$/);
    if (next) pages.push("/" + next[1].replace(/\/$/, "").replace(/\([^)]*\)\/?/g, ""));
    const nextApi = f.match(/(?:^|\/)app\/(api\/.*)\/route\.(?:ts|js)$/);
    if (nextApi) routes.push({ method: "ANY", path: "/" + nextApi[1], file: f });
    const pagesDir = f.match(/(?:^|\/)pages\/(?!_)(.*)\.(?:tsx|jsx|vue)$/);
    if (pagesDir && !pagesDir[1].startsWith("api/")) pages.push("/" + pagesDir[1].replace(/index$/, ""));
  }
  const bins = [];
  for (const p of manifests.packages) {
    const bin = p.json.bin;
    if (typeof bin === "string") bins.push({ name: p.json.name, path: bin });
    else if (bin) for (const [name, target] of Object.entries(bin)) bins.push({ name, path: target });
  }
  const uniq = (arr, key) => [...new Map(arr.map((x) => [key(x), x])).values()];
  return {
    tools,
    routes: uniq(routes, (r) => `${r.method} ${r.path}`).slice(0, 40),
    commands: uniq(commands, (c) => c.name).filter((c) => !["help", "default"].includes(c.name)).slice(0, 30),
    pages: [...new Set(pages)].sort().slice(0, 30),
    bins,
  };
}

function extractEnv(texts) {
  const vars = new Map();
  const add = (name, file) => {
    if (!/^[A-Z][A-Z0-9_]{2,}$/.test(name) || IGNORED_ENV.has(name)) return;
    const e = vars.get(name) ?? { name, files: new Set(), example: null };
    e.files.add(file);
    vars.set(name, e);
  };
  for (const [f, t] of texts) {
    if (/\.env\.example$|\.env\.sample$|\.env\.template$/.test(f)) {
      for (const m of t.matchAll(/^\s*([A-Z][A-Z0-9_]+)\s*=\s*(.*)$/gm)) {
        add(m[1], f);
        const e = vars.get(m[1]);
        if (e) e.example = m[2].replace(/^["']|["']$/g, "").slice(0, 60) || null;
      }
      continue;
    }
    if (!/\.(m?[jt]sx?|cjs|py|go|rs|rb|php|ya?ml|toml)$/.test(f) || /(^|\/)(tests?|__tests__)\//.test(f)) continue;
    for (const m of t.matchAll(/process\.env(?:\.([A-Z][A-Z0-9_]+)|\[\s*["']([A-Z][A-Z0-9_]+)["']\s*\])/g)) add(m[1] ?? m[2], f);
    for (const m of t.matchAll(/import\.meta\.env\.([A-Z][A-Z0-9_]+)/g)) add(m[1], f);
    for (const m of t.matchAll(/os\.(?:environ(?:\.get)?\(?\[?\s*|getenv\(\s*)["']([A-Z][A-Z0-9_]+)["']/g)) add(m[1], f);
    for (const m of t.matchAll(/os\.Getenv\(\s*"([A-Z][A-Z0-9_]+)"/g)) add(m[1], f);
  }
  return [...vars.values()]
    .map((v) => ({ ...v, files: [...v.files], secret: /(KEY|TOKEN|SECRET|PASSWORD|PASS|CREDENTIAL|PRIVATE)/.test(v.name) }))
    .filter((v) => !v.name.startsWith("GITHUB_") && !v.name.startsWith("RUNNER_") && !v.name.startsWith("INPUT_"))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function packageManager(dir, files) {
  const at = (n) => files.includes(dir === "." ? n : `${dir}/${n}`);
  if (at("pnpm-lock.yaml")) return "pnpm";
  if (at("yarn.lock")) return "yarn";
  if (at("bun.lockb")) return "bun";
  return "npm";
}

function extractScripts(manifests, files, texts) {
  const out = [];
  for (const p of manifests.packages) {
    const pm = packageManager(p.dir, files);
    for (const [name, cmd] of Object.entries(p.json.scripts ?? {})) {
      if (/no test specified/.test(cmd) || /^(pre|post)/.test(name)) continue;
      out.push({ dir: p.dir, name, command: cmd, run: pm === "npm" && (name === "start" || name === "test") ? `npm ${name}` : `${pm} run ${name}`, pm });
    }
  }
  const make = files.find((f) => f === "Makefile");
  if (make) for (const m of (texts.get(make) ?? "").matchAll(/^([a-z][\w-]*):(?!=)/gm)) out.push({ dir: ".", name: m[1], command: `make ${m[1]}`, run: `make ${m[1]}`, pm: "make" });
  for (const [f, t] of texts) {
    if (f.endsWith(".py") && /if __name__ == ["']__main__["']/.test(t) && !/(^|\/)(tests?)\//.test(f) && f.split("/").length <= 3) {
      out.push({ dir: ".", name: f, command: `python ${f}`, run: `python ${f}`, pm: "python" });
    }
  }
  return out;
}

function detectTests(files, manifests, technologies) {
  const testFiles = files.filter((f) => /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.[a-z]+$|(^|\/)test_[\w]+\.py$|_test\.(py|go)$/.test(f));
  const frameworks = technologies.filter((t) => t.tags.includes("testing")).map((t) => t.name);
  const commands = [];
  for (const p of manifests.packages) {
    const s = p.json.scripts ?? {};
    for (const name of Object.keys(s)) {
      if (/^test(:|$)/.test(name) && !/no test specified/.test(s[name])) {
        commands.push(`${p.dir === "." ? "" : `cd ${p.dir} && `}${packageManager(p.dir, files)} ${name === "test" ? "test" : `run ${name}`}`);
      }
    }
  }
  if (!commands.length && frameworks.includes("pytest")) commands.push("pytest");
  return { files: testFiles, count: testFiles.length, frameworks, commands };
}

function detectDocker(files, texts) {
  const dockerfiles = files.filter((f) => /(^|\/)Dockerfile$/.test(f));
  const compose = files.find((f) => /(^|\/)(docker-)?compose\.ya?ml$/.test(f));
  const services = compose ? [...(texts.get(compose) ?? "").matchAll(/^ {2}([\w-]+):\s*$/gm)].map((m) => m[1]) : [];
  return dockerfiles.length || compose ? { dockerfiles, compose, services } : null;
}

function detectIntegrations(files, texts, tags) {
  const out = [];
  const workflows = files.filter((f) => /^\.github\/workflows\/.+\.ya?ml$/.test(f));
  if (workflows.length) {
    const names = workflows.map((f) => (texts.get(f) ?? "").match(/^name:\s*["']?(.+?)["']?\s*$/m)?.[1] ?? path.posix.basename(f));
    out.push({ name: "GitHub Actions", detail: names.join(", "), files: workflows });
  }
  if (files.some((f) => /^action\.ya?ml$/.test(f))) out.push({ name: "GitHub Action (reusable)", detail: "usable from other repositories with `uses:`", files: ["action.yml"] });
  if (tags.has("mcp")) out.push({ name: "Model Context Protocol", detail: "exposes tools to MCP hosts such as Claude Desktop and MCP Inspector", files: [] });
  if (files.some((f) => /^\.pre-commit-hooks\.yaml$/.test(f))) out.push({ name: "pre-commit framework", detail: "hooks listed in .pre-commit-hooks.yaml", files: [".pre-commit-hooks.yaml"] });
  if (files.some((f) => /(^|\/)\.husky\//.test(f))) out.push({ name: "Husky git hooks", detail: "", files: [] });
  if (files.some((f) => /(^|\/)vercel\.json$/.test(f))) out.push({ name: "Vercel", detail: "deployment config", files: ["vercel.json"] });
  if (files.some((f) => /(^|\/)netlify\.toml$/.test(f))) out.push({ name: "Netlify", detail: "deployment config", files: ["netlify.toml"] });
  if (files.some((f) => /(^|\/)(firebase\.json|\.firebaserc)$/.test(f))) out.push({ name: "Firebase", detail: "hosting/functions config", files: [] });
  for (const [f, t] of texts) {
    if (/(^|\/)package\.json$/.test(f) && /"contributes"\s*:/.test(t)) out.push({ name: "VS Code extension", detail: f, files: [f] });
  }
  return out;
}

function detectMl(files, texts, technologies) {
  const modelFiles = files.filter((f) => /\.(pt|pth|onnx|h5|keras|pkl|joblib|safetensors|tflite|gguf|ckpt)$/.test(f));
  const notebooks = files.filter((f) => f.endsWith(".ipynb"));
  const datasets = files.filter((f) => /\.(csv|tsv|parquet|jsonl|feather|npy|npz)$/.test(f) || /(^|\/)(data|datasets?)\/[^/]+\.json$/.test(f));
  const training = files.filter((f) => /(^|\/)(train|training|finetune|fine_tune)[\w-]*\.(py|ipynb|js|ts)$/.test(f));
  const inference = files.filter((f) => /(^|\/)(predict|inference|infer|serve)[\w-]*\.(py|js|ts)$/.test(f));
  const metrics = new Set();
  const llmModels = new Set();
  const metricRe = /\b(accuracy|precision|recall|f1(?:[_-]score)?|roc[_-]?auc|auc|rmse|mae|mse|r2[_-]score|bleu|rouge|perplexity|iou|mAP|confusion[_ ]matrix)\b/gi;
  for (const [f, t] of texts) {
    if (!/\.(py|ipynb|m?[jt]sx?|md)$/.test(f) || /README/i.test(f)) continue;
    for (const m of t.matchAll(metricRe)) metrics.add(m[1].toLowerCase().replace(/[_ ]/g, "-").replace(/^f1-score$/, "f1"));
    for (const m of t.matchAll(/["'`]((?:gpt-[\w.-]+|claude-[\w.-]+|gemini-[\w.-]+|llama-?[\w.-]*|mistral[\w.-]*|text-embedding-[\w.-]+))["'`]/g)) llmModels.add(m[1]);
  }
  const libs = technologies.filter((t) => t.tags.some((g) => ["ml", "ai", "llm", "nlp", "vision"].includes(g))).map((t) => t.name);
  return { modelFiles, notebooks, datasets: datasets.slice(0, 20), training, inference, metrics: [...metrics].sort(), llmModels: [...llmModels].sort(), libs };
}

function detectFinance(files, texts) {
  const re = /\b(payment|transaction|transfer|upi|wallet|ledger|invoice|refund|merchant|checkout|payout|settlement|kyc|beneficiary|account(?:Number)?|ifsc|vpa)\b/gi;
  const terms = new Map();
  const touchpoints = [];
  for (const [f, t] of codeFiles(texts)) {
    let n = 0;
    for (const m of t.matchAll(re)) {
      const k = m[1].toLowerCase();
      terms.set(k, (terms.get(k) ?? 0) + 1);
      n++;
    }
    if (n >= 3) touchpoints.push({ file: f, mentions: n });
  }
  touchpoints.sort((a, b) => b.mentions - a.mentions);
  return {
    terms: [...terms.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 10),
    touchpoints: touchpoints.slice(0, 8),
  };
}

function detectSecurity(files, texts, technologies) {
  const out = [];
  const tech = new Set(technologies.map((t) => t.name));
  for (const n of ["Zod", "Joi", "Yup", "Pydantic"]) if (tech.has(n)) out.push(`Input validation with ${n}.`);
  for (const n of ["JWT", "bcrypt", "Passport", "NextAuth"]) if (tech.has(n)) out.push(`Authentication uses ${n}.`);
  if (tech.has("Helmet")) out.push("HTTP security headers set with Helmet.");
  if (tech.has("express-rate-limit")) out.push("Rate limiting on the HTTP API (express-rate-limit).");
  const gi = texts.get(".gitignore") ?? "";
  if (/^\.env\b/m.test(gi)) out.push("`.env` files are git-ignored, so secrets stay out of the repository.");
  const redaction = files.filter((f) => /redact/i.test(f) && !/test/i.test(f));
  if (redaction.length) out.push(`Sensitive data redaction in \`${redaction[0]}\`.`);
  const guard = files.filter((f) => /(prompt[-_]?guard|injection)/i.test(f) && !/test/i.test(f));
  if (guard.length) out.push(`Prompt-injection screening in \`${guard[0]}\`.`);
  if ([...texts.values()].some((t) => /\bcrypto\.(createHash|createCipheriv|randomBytes|subtle)|hashlib\./.test(t))) out.push("Uses standard cryptographic primitives (hashing/encryption) from the platform library.");
  return out;
}

function extractDisclaimers(texts) {
  const out = new Set();
  for (const [f, t] of codeFiles(texts)) {
    for (const m of t.matchAll(/\bdisclaimer\s*:\s*\n?\s*["'`]([^"'`]{20,240})["'`]/g)) out.add(m[1].trim());
  }
  return [...out].slice(0, 8);
}

function detectLicense(files, texts) {
  const f = files.find((x) => /^(LICENSE|LICENCE)(\.\w+)?$/i.test(x));
  if (!f) return null;
  const t = texts.get(f) ?? "";
  const name =
    (/MIT License/i.test(t) && "MIT") ||
    (/Apache License/i.test(t) && "Apache-2.0") ||
    (/GNU GENERAL PUBLIC LICENSE/i.test(t) && "GPL") ||
    (/BSD/i.test(t) && "BSD") ||
    (/Mozilla Public License/i.test(t) && "MPL-2.0") ||
    "custom";
  return { file: f, name };
}

const DIR_NOTES = {
  src: "Source code", lib: "Library code", app: "Application code", bin: "Command-line entry points",
  test: "Tests", tests: "Tests", __tests__: "Tests", spec: "Tests", docs: "Documentation", doc: "Documentation",
  examples: "Usage examples", example: "Usage examples", scripts: "Helper scripts", public: "Static assets",
  assets: "Images and other assets", static: "Static assets", components: "UI components", pages: "Pages/routes",
  api: "API handlers", server: "Server code", client: "Client code", web: "Web frontend", frontend: "Frontend",
  backend: "Backend", models: "Models", notebooks: "Jupyter notebooks", data: "Data files", datasets: "Datasets",
  contracts: "Smart contracts", ".github": "GitHub workflows and templates", config: "Configuration",
  engines: "Detection engines", hooks: "Hooks", utils: "Utilities", services: "Services", routes: "Routes",
  android: "Android project", ios: "iOS project", migrations: "Database migrations", prisma: "Database schema",
};

function buildStructure(files) {
  const top = new Map();
  for (const f of files) {
    const parts = f.split("/");
    const head = parts[0];
    const e = top.get(head) ?? { name: head, dir: parts.length > 1, count: 0, children: new Map() };
    e.count++;
    if (parts.length > 2) {
      const c = e.children.get(parts[1]) ?? { name: parts[1], count: 0 };
      c.count++;
      e.children.set(parts[1], c);
    } else if (parts.length === 2) {
      e.children.set(parts[1], e.children.get(parts[1]) ?? { name: parts[1], count: 1, file: true });
    }
    top.set(head, e);
  }
  const entries = [...top.values()].sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name));
  return entries
    .filter((e) => e.dir || /^(package\.json|pyproject\.toml|requirements\.txt|Dockerfile|action\.ya?ml|Makefile|go\.mod|Cargo\.toml)$/.test(e.name))
    .slice(0, 16)
    .map((e) => ({
      name: e.name,
      dir: e.dir,
      count: e.count,
      note: DIR_NOTES[e.name.toLowerCase()] ?? null,
      children: [...e.children.values()]
        .filter((c) => !c.file)
        .sort((a, b) => b.count - a.count)
        .slice(0, 6)
        .map((c) => ({ name: c.name, count: c.count, note: DIR_NOTES[c.name.toLowerCase()] ?? null })),
    }));
}

/** Keyword evidence: breadth (distinct keywords) matters more than repetition. */
function keywordScore(text, words) {
  const lower = ` ${text.toLowerCase()} `;
  let total = 0;
  let distinct = 0;
  for (const w of words) {
    const re = new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(s|es)?([^a-z]|$)`, "g");
    const n = (lower.match(re) ?? []).length;
    total += n;
    if (n) distinct++;
  }
  return distinct * 2 + Math.min(total, 20) * 0.5;
}

/** Score each category from the problem statement, docs, technologies and paths. */
export function detectCategories(facts, readme, forced) {
  const problemText = facts.problem?.text ?? "";
  const descText = [facts.tagline, readme.slice(0, 6000), ...facts.manifests.packages.map((p) => `${p.json.description ?? ""} ${(p.json.keywords ?? []).join(" ")}`)].join("\n");
  const tagCounts = {};
  for (const t of facts.technologies) if (!t.dev || t.tags.includes("devtool")) for (const g of t.tags) tagCounts[g] = (tagCounts[g] ?? 0) + 1;

  const scores = Object.entries(PROJECT_CATEGORIES).map(([id, cat]) => {
    const kwProblem = keywordScore(problemText, cat.keywords);
    const kwDesc = keywordScore(descText, cat.keywords);
    let tagScore = 0;
    for (const [g, w] of Object.entries(cat.tags)) tagScore += Math.min(tagCounts[g] ?? 0, 3) * w;
    const pathHits = Math.min(facts.files.filter((f) => cat.paths.some((re) => re.test(f))).length, 10);
    const score = 2 * kwProblem + 1 * kwDesc + 1.5 * tagScore + 0.6 * pathHits;
    return { id, label: cat.label, score: Math.round(score * 10) / 10, evidence: { problemKeywords: kwProblem, docKeywords: kwDesc, tagScore, pathHits } };
  }).sort((a, b) => b.score - a.score);

  if (forced && PROJECT_CATEGORIES[forced]) {
    const f = scores.find((s) => s.id === forced);
    return { primary: f, secondary: scores.filter((s) => s.id !== forced && s.score >= (f.score || 1) * 0.5).slice(0, 2), scores, forced: true };
  }
  const primary = scores[0].score > 0 ? scores[0] : { id: "web-app", label: "Software Project", score: 0, evidence: {} };
  const secondary = scores.slice(1).filter((s) => s.score > 0 && s.score >= primary.score * 0.45).slice(0, 2);
  return { primary, secondary, scores, forced: false };
}
