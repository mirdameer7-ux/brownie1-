// Section builders. Each returns { title, body } or null when the repository
// gives no evidence for it. Bodies are built only from analysed facts.

const code = (s) => "`" + String(s).replace(/`/g, "'") + "`";
const bullet = (items) => items.map((i) => `- ${i}`).join("\n");
const sentence = (s) => (s && !/[.!?]$/.test(s.trim()) ? s.trim() + "." : (s ?? "").trim());
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");

function table(headers, rows) {
  return [`| ${headers.join(" | ")} |`, `| ${headers.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n");
}

function cleanProblem(text) {
  return text
    .replace(/^#\s+.*$/m, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();
}

function problemParagraphs(facts, max = 2) {
  if (!facts.problem) return [];
  return cleanProblem(facts.problem.text)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith("#") && !/^[-*|]/.test(p) && !/^\d+\./.test(p))
    .slice(0, max);
}

function primaryPackage(facts) {
  const withScripts = facts.manifests.packages.filter((p) => Object.keys(p.json.scripts ?? {}).length);
  return facts.manifests.packages.find((p) => p.dir === ".") ?? withScripts[0] ?? facts.manifests.packages[0] ?? null;
}

/** Tools whose name says they act on a payment (or, loosely, whose description does). */
function paymentTools(facts, loose) {
  const byName = facts.features.tools.filter((t) => /upi|pay|transaction|transfer|wallet|checkout/i.test(t.name));
  if (byName.length || !loose) return byName;
  return facts.features.tools.filter((t) => /\b(upi|payment|transaction|transfer)\b/i.test(t.description ?? ""));
}

export const SECTIONS = {
  overview(facts, ctx) {
    const lines = [];
    if (ctx.llmOverview) lines.push(ctx.llmOverview.trim());
    else {
      const cat = facts.categories.primary;
      const lc = (l) => l.replace(/\b([A-Z][a-z]+)\b/g, (w) => w.toLowerCase());
      const second = facts.categories.secondary.map((s) => lc(s.label));
      const what = facts.tagline ? sentence(facts.tagline) : "";
      if (what) lines.push(what);
      const kind = `${facts.name} is ${/^[AEIOU]/i.test(cat.label) ? "an" : "a"} ${lc(cat.label)} project${second.length ? ` with ${second.join(" and ")} aspects` : ""}`;
      const markup = new Set(["CSS", "SCSS", "HTML"]);
      const codeLangs = facts.languages.filter((l) => !markup.has(l.name));
      const stack = (codeLangs.length ? codeLangs : facts.languages).filter((l, i) => i === 0 || l.share >= 0.15).slice(0, 2).map((l) => l.name);
      const counts = [];
      if (facts.features.tools.length) counts.push(`${facts.features.tools.length} MCP tool${facts.features.tools.length > 1 ? "s" : ""}`);
      if (facts.features.routes.length) counts.push(`${facts.features.routes.length} HTTP endpoint${facts.features.routes.length > 1 ? "s" : ""}`);
      if (facts.features.commands.length) counts.push(`${facts.features.commands.length} CLI command${facts.features.commands.length > 1 ? "s" : ""}`);
      const list = counts.length > 1 ? `${counts.slice(0, -1).join(", ")} and ${counts.at(-1)}` : counts[0];
      lines.push(`${kind}, written mainly in ${stack.join(" and ") || "several languages"}${counts.length ? `. It exposes ${list}` : ""}.`);
    }
    return { title: "Overview", body: lines.join("\n\n") };
  },

  problem(facts) {
    if (!facts.problem) return null;
    const text = cleanProblem(facts.problem.text);
    const short = text.length > 1400 ? text.slice(0, 1400).replace(/\s+\S*$/, "") + " …" : text;
    const quoted = short
      .split("\n")
      .map((l) => {
        if (!l.trim()) return ">";
        const h = l.match(/^#+\s*(.+)$/);
        return h ? `> **${h[1].trim()}**` : `> ${l}`;
      })
      .join("\n");
    const src = facts.problem.source === "input" ? "" : `\n\nFull statement: [${facts.problem.source}](${facts.problem.source})`;
    return { title: "Problem Statement", body: quoted + (short !== text ? src : facts.problem.source !== "README.md" && facts.problem.source !== "input" ? src : "") };
  },

  features(facts) {
    const f = facts.features;
    const parts = [];
    if (f.tools.length) {
      parts.push(table(["Tool", "What it does"], f.tools.map((t) => [code(t.name) + (t.app ? " (MCP App)" : ""), t.description ?? t.title ?? "—"])));
    }
    if (f.commands.length && !facts.categories.all.includes("dev-tool")) {
      parts.push(bullet(f.commands.map((c) => code(c.name))));
    }
    if (f.routes.length && !facts.categories.all.includes("web-app")) {
      parts.push(table(["Method", "Path"], f.routes.slice(0, 12).map((r) => [r.method, code(r.path)])));
    }
    if (f.pages.length) parts.push(`Pages: ${f.pages.map(code).join(", ")}`);
    if (!parts.length) {
      const goals = facts.problem ? cleanProblem(facts.problem.text).split("\n").filter((l) => /^\s*([-*●•]|\d+\.)\s+/.test(l)).slice(0, 12) : [];
      if (!goals.length) return null;
      parts.push("Goals taken from the problem statement:\n\n" + bullet(goals.map((g) => g.replace(/^\s*([-*●•]|\d+\.)\s+/, ""))));
    }
    return { title: "Features", body: parts.join("\n\n") };
  },

  // ---------- AI / ML ----------
  models(facts) {
    const ml = facts.ml;
    const lines = [];
    if (ml.libs.length) lines.push(`Libraries: ${ml.libs.join(", ")}.`);
    if (ml.llmModels.length) lines.push(`Model identifiers referenced in code: ${ml.llmModels.map(code).join(", ")}.`);
    if (ml.modelFiles.length) lines.push(`Model artefacts in the repository:\n\n${bullet(ml.modelFiles.slice(0, 10).map(code))}`);
    if (!lines.length) lines.push("_No model files or ML libraries were found in the repository. Describe the model here._");
    return { title: "Models", body: lines.join("\n\n") };
  },
  datasets(facts) {
    const ds = facts.ml.datasets;
    if (!ds.length) return { title: "Datasets", body: "_No dataset files are committed. Document where the data comes from, its size and licence here._" };
    return { title: "Datasets", body: bullet(ds.map(code)) };
  },
  training(facts) {
    const { training, inference, notebooks } = facts.ml;
    if (!training.length && !inference.length && !notebooks.length) return null;
    const rows = [
      ...training.map((f) => ["Training", code(f)]),
      ...inference.map((f) => ["Inference", code(f)]),
      ...notebooks.slice(0, 8).map((f) => ["Notebook", code(f)]),
    ];
    return { title: "Training & Inference", body: table(["Stage", "File"], rows) };
  },
  evaluation(facts) {
    const m = facts.ml.metrics;
    if (!m.length) return { title: "Evaluation", body: "_No evaluation metrics were found in the code. Report accuracy, precision/recall or other metrics here._" };
    return { title: "Evaluation", body: `Metrics computed or referenced in the code: ${m.map(code).join(", ")}.` };
  },
  notebooks(facts) {
    if (!facts.ml.notebooks.length) return null;
    return { title: "Notebooks", body: bullet(facts.ml.notebooks.map(code)) };
  },

  // ---------- Fintech ----------
  "use-case"(facts) {
    const paras = problemParagraphs(facts, 1);
    const terms = facts.finance.terms;
    if (!paras.length && !terms.length) return null;
    const lines = [];
    if (paras.length) lines.push(paras[0]);
    const tools = paymentTools(facts, true);
    if (tools.length) lines.push("Tools that act on payment details:\n\n" + bullet(tools.map((t) => `${code(t.name)}${t.description ? ` — ${sentence(t.description)}` : ""}`)));
    const routes = facts.features.routes.filter((r) => /pay|transaction|transfer|wallet|invoice|refund|upi/i.test(r.path));
    if (routes.length) lines.push("Payment-related endpoints: " + routes.map((r) => code(`${r.method} ${r.path}`)).join(", "));
    if (terms.length) lines.push(`Financial concepts handled in the code: ${terms.map(code).join(", ")}.`);
    return { title: "Financial Use Case", body: lines.join("\n\n") };
  },
  "transaction-workflow"(facts) {
    const tp = facts.finance.touchpoints;
    if (!tp.length && !facts.features.tools.some((t) => /upi|pay|transaction/i.test(t.name))) return null;
    const payTools = paymentTools(facts, false);
    const lines = [];
    if (payTools.length) {
      const checks = payTools.map((t, i) => `  C${i}[${t.name}]`).join("\n");
      const into = payTools.map((_, i) => `  U --> C${i}`).join("\n");
      const out = payTools.map((_, i) => `  C${i} --> R`).join("\n");
      lines.push("```mermaid\nflowchart LR\n  U[Payment details entered]\n" + checks + "\n" + into + "\n" + out + "\n  R[Result shown before paying] --> D{User decides}\n```");
    }
    if (tp.length) lines.push(`Code that handles payment or transaction data:\n\n${bullet(tp.map((t) => `${code(t.file)}`))}`);
    return { title: "Transaction Workflow", body: lines.join("\n\n") };
  },

  "security-considerations"(facts) {
    const items = [...facts.securityEvidence];
    const secrets = facts.env.filter((e) => e.secret);
    if (secrets.length) items.push(`Secrets are read from environment variables (${secrets.map((e) => code(e.name)).join(", ")}); never commit their values.`);
    if (!items.length) return { title: "Security Considerations", body: "_No security controls were detected. Document how secrets, user data and inputs are protected._" };
    return { title: "Security Considerations", body: bullet(items) };
  },

  // ---------- Security ----------
  "how-it-works"(facts) {
    return SECTIONS.architecture(facts, null, "How It Works");
  },
  limitations(facts) {
    if (!facts.disclaimers.length) return null;
    return { title: "Limitations", body: "The tools state these limits in their own responses:\n\n" + bullet(facts.disclaimers.map((d) => sentence(d))) };
  },

  // ---------- Web app ----------
  architecture(facts, _ctx, title = "Architecture") {
    const nodes = [];
    const edges = [];
    const tags = new Set(facts.technologies.flatMap((t) => t.tags));
    const front = facts.technologies.filter((t) => t.tags.includes("frontend")).map((t) => t.name);
    const back = facts.technologies.filter((t) => t.tags.includes("backend")).map((t) => t.name);
    const db = facts.technologies.filter((t) => t.tags.includes("db")).map((t) => t.name);
    const ai = facts.technologies.filter((t) => t.tags.includes("llm") || t.tags.includes("ai")).map((t) => t.name);
    const pay = facts.technologies.filter((t) => t.tags.includes("payments")).map((t) => t.name);
    const engines = facts.structure.flatMap((e) => e.children.filter((c) => /engines?|services|core|detectors?/.test(c.name)).map((c) => `${e.name}/${c.name}`));
    const mcp = tags.has("mcp");
    if (mcp) {
      nodes.push("H[MCP host<br/>Claude Desktop / Inspector]", `S[MCP server<br/>${facts.features.tools.length} tools]`);
      edges.push("H -->|stdio| S");
    }
    if (front.length) { nodes.push(`F[Frontend<br/>${front.slice(0, 2).join(", ")}]`); }
    if (back.length) { nodes.push(`B[Backend<br/>${back.slice(0, 2).join(", ")}]`); if (front.length) edges.push("F --> B"); }
    const core = mcp ? "S" : back.length ? "B" : front.length ? "F" : null;
    if (engines.length && core) { nodes.push(`E[${engines.slice(0, 3).join("<br/>")}]`); edges.push(`${core} --> E`); }
    const from = engines.length ? "E" : core;
    if (db.length && from) { nodes.push(`D[(${db.slice(0, 2).join(", ")})]`); edges.push(`${core} --> D`); }
    if (ai.length && from) { nodes.push(`A[${ai.slice(0, 2).join(", ")}]`); edges.push(`${from} -.optional.-> A`); }
    if (pay.length && core) { nodes.push(`P[${pay.join(", ")}]`); edges.push(`${core} --> P`); }

    const parts = [];
    if (edges.length) parts.push("```mermaid\nflowchart LR\n" + [...nodes, ...edges].map((l) => `  ${l}`).join("\n") + "\n```");
    const dirs = facts.structure.filter((e) => e.dir && e.note && !e.name.startsWith(".")).map((e) => `${code(e.name + "/")} — ${e.note}`);
    if (dirs.length) parts.push(bullet(dirs));
    if (!parts.length) return null;
    return { title, body: parts.join("\n\n") };
  },
  api(facts) {
    const r = facts.features.routes;
    if (!r.length) return null;
    return { title: "API Reference", body: table(["Method", "Path", "Defined in"], r.map((x) => [x.method, code(x.path), code(x.file)])) };
  },

  // ---------- Developer tool ----------
  commands(facts) {
    const { commands, bins } = facts.features;
    if (!commands.length && !bins.length) return null;
    const bin = bins[0]?.name;
    const rows = commands.map((c) => [code(bin ? `${bin} ${c.name}` : c.name), code(c.file)]);
    const parts = [];
    if (bins.length) parts.push(`Executable${bins.length > 1 ? "s" : ""}: ${bins.map((b) => code(b.name)).join(", ")}`);
    if (rows.length) parts.push(table(["Command", "Defined in"], rows));
    return { title: "Commands", body: parts.join("\n\n") };
  },
  integrations(facts) {
    if (!facts.integrations.length) return null;
    return { title: "Integrations", body: bullet(facts.integrations.map((i) => `**${i.name}**${i.detail ? ` — ${i.detail}` : ""}`)) };
  },

  // ---------- Mobile / blockchain ----------
  platforms(facts) {
    const p = [];
    if (facts.files.some((f) => f.startsWith("android/"))) p.push("Android");
    if (facts.files.some((f) => f.startsWith("ios/"))) p.push("iOS");
    if (facts.files.some((f) => f.startsWith("web/") || f === "index.html")) p.push("Web");
    if (!p.length) return null;
    return { title: "Platforms", body: bullet(p) };
  },
  "smart-contracts"(facts) {
    const sol = facts.files.filter((f) => f.endsWith(".sol"));
    if (!sol.length) return null;
    return { title: "Smart Contracts", body: bullet(sol.map(code)) };
  },

  // ---------- Common ----------
  "tech-stack"(facts) {
    const rows = [];
    const langs = facts.languages.filter((l) => l.share >= 0.03).slice(0, 5).map((l) => l.name);
    if (langs.length) rows.push(["Languages", langs.join(", ")]);
    const groups = [
      ["Frontend", ["frontend", "styling"]], ["Backend", ["backend"]], ["AI / ML", ["ai", "ml", "llm", "nlp", "vision"]],
      ["Data", ["db", "data", "dataviz"]], ["Payments", ["payments"]], ["Blockchain", ["blockchain"]], ["Mobile", ["mobile"]],
      ["Protocols & tooling", ["mcp", "devtool", "cli", "desktop"]], ["Security & validation", ["security", "auth", "validation"]],
      ["Build", ["build", "deploy"]], ["Testing", ["testing"]],
    ];
    const used = new Set();
    for (const [label, tags] of groups) {
      const names = facts.technologies.filter((t) => !used.has(t.name) && t.tags.some((g) => tags.includes(g))).map((t) => t.name);
      names.forEach((n) => used.add(n));
      if (names.length) rows.push([label, names.join(", ")]);
    }
    if (rows.length <= 1 && !facts.technologies.length && !langs.length) return null;
    return { title: "Tech Stack", body: table(["Area", "Technologies"], rows) };
  },

  "getting-started"(facts) {
    const steps = [];
    const prereq = [];
    const pkg = primaryPackage(facts);
    if (facts.manifests.packages.length) {
      const engine = pkg?.json.engines?.node;
      prereq.push(`Node.js ${engine ? engine.replace(/^>=?\s*/, "") + "+" : "18+"}`);
    }
    if (facts.manifests.python.length) {
      const req = facts.manifests.python.map((p) => p.text.match(/requires-python\s*=\s*["']([^"']+)/)?.[1]).find(Boolean);
      prereq.push(`Python ${req ? req.replace(/^>=?\s*/, "") + "+" : "3.9+"}`);
    }
    for (const o of facts.manifests.other) prereq.push({ go: "Go", rust: "Rust (cargo)", dart: "Flutter SDK", java: "JDK and Maven" }[o.kind]);
    if (facts.docker) prereq.push("Docker (optional)");

    const cmds = [];
    if (facts.repoUrl) cmds.push(`git clone ${facts.repoUrl}.git`, `cd ${facts.repoUrl.split("/").pop()}`);
    for (const p of facts.manifests.packages.filter((p) => !/(^|\/)(examples?|test|fixtures)\//.test(p.path)).slice(0, 3)) {
      const pm = facts.scripts.find((s) => s.dir === p.dir)?.pm ?? "npm";
      cmds.push(p.dir === "." ? `${pm} install` : `(cd ${p.dir} && ${pm} install)`);
    }
    for (const p of facts.manifests.python.slice(0, 2)) {
      if (/requirements/.test(p.path)) cmds.push(`pip install -r ${p.path}`);
      else if (/pyproject|setup\.py/.test(p.path)) cmds.push(p.dir === "." ? "pip install -e ." : `pip install -e ${p.dir}`);
    }
    for (const o of facts.manifests.other) {
      if (o.kind === "go") cmds.push("go mod download");
      if (o.kind === "rust") cmds.push("cargo build");
      if (o.kind === "dart") cmds.push("flutter pub get");
      if (o.kind === "java") cmds.push("mvn install");
    }
    const envFile = facts.files.find((f) => /\.env\.(example|sample|template)$/.test(f));
    if (envFile) cmds.push(`cp ${envFile} ${envFile.replace(/\.(example|sample|template)$/, "")}`);
    if (!cmds.length && !prereq.length) return null;
    if (prereq.length) steps.push(`**Prerequisites:** ${prereq.filter(Boolean).join(", ")}`);
    if (cmds.length) steps.push("```bash\n" + cmds.join("\n") + "\n```");
    return { title: "Getting Started", body: steps.join("\n\n") };
  },

  usage(facts) {
    const useful = facts.scripts.filter((s) => /^(start|dev|serve|build|preview|inspect|run|demo|lint|test|[\w-]+:[\w-]+)$/.test(s.name) || s.pm === "python" || s.pm === "make");
    if (!useful.length) return null;
    const rows = useful.slice(0, 14).map((s) => [code(s.dir === "." ? s.run : `cd ${s.dir} && ${s.run}`), code(s.command.length > 70 ? s.command.slice(0, 67) + "…" : s.command)]);
    return { title: "Usage", body: table(["Command", "Runs"], rows) };
  },

  configuration(facts) {
    if (!facts.env.length) return null;
    const rows = facts.env.slice(0, 25).map((e) => [code(e.name), e.secret ? "secret" : "setting", e.example && !e.secret ? code(e.example) : "—", e.files.slice(0, 2).map(code).join(", ")]);
    return { title: "Configuration", body: "Environment variables read by the code:\n\n" + table(["Variable", "Type", "Example", "Used in"], rows) };
  },

  structure(facts) {
    if (!facts.structure.length) return null;
    const lines = [];
    for (const e of facts.structure) {
      const label = e.dir ? `${e.name}/` : e.name;
      lines.push(`${label.padEnd(28)}${e.note ? `# ${e.note}` : e.dir ? `# ${e.count} files` : ""}`.trimEnd());
      for (const c of e.children) lines.push(`  ${(c.name + "/").padEnd(26)}${c.note ? `# ${c.note}` : `# ${c.count} files`}`);
    }
    return { title: "Project Structure", body: "```text\n" + lines.join("\n") + "\n```" };
  },

  testing(facts) {
    const t = facts.tests;
    if (!t.count && !t.commands.length) return null;
    const parts = [];
    parts.push(`${t.count} test file${t.count === 1 ? "" : "s"}${t.frameworks.length ? `, using ${t.frameworks.join(", ")}` : ""}.`);
    if (t.commands.length) parts.push("```bash\n" + t.commands.join("\n") + "\n```");
    return { title: "Testing", body: parts.join("\n\n") };
  },

  deployment(facts) {
    if (!facts.docker) return null;
    const lines = [];
    if (facts.docker.compose) lines.push("```bash\ndocker compose up --build\n```" + (facts.docker.services.length ? `\n\nServices: ${facts.docker.services.map(code).join(", ")}` : ""));
    else lines.push("```bash\ndocker build -t " + facts.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + " .\n```");
    return { title: "Deployment", body: lines.join("\n\n") };
  },

  license(facts) {
    if (!facts.license) return null;
    return { title: "License", body: `${facts.license.name === "custom" ? "See" : `${facts.license.name} — see`} [${facts.license.file}](${facts.license.file}).` };
  },
};

/** Section order for a project: common head, category sections, common tail. */
export function sectionPlan(facts) {
  const head = ["overview", "problem", "features"];
  const tail = ["tech-stack", "getting-started", "usage", "configuration", "structure", "testing", "deployment", "license"];
  const catIds = [facts.categories.primary.id, ...facts.categories.secondary.map((s) => s.id)];
  const categorySpecific = [];
  for (const id of catIds) {
    for (const s of CATEGORY_ORDER[id] ?? []) if (!categorySpecific.includes(s)) categorySpecific.push(s);
  }
  // Dev tools document their commands before setup details; others keep the default order.
  if (facts.categories.primary.id === "dev-tool") {
    return [...head, "getting-started", ...categorySpecific, ...tail.filter((t) => t !== "getting-started")];
  }
  return [...head, ...categorySpecific, ...tail];
}

const CATEGORY_ORDER = {
  "ai-ml": ["models", "datasets", "training", "evaluation"],
  fintech: ["use-case", "transaction-workflow", "security-considerations"],
  security: ["how-it-works", "security-considerations", "limitations"],
  "web-app": ["architecture", "api"],
  "dev-tool": ["commands", "integrations"],
  mobile: ["platforms"],
  data: ["datasets", "notebooks"],
  blockchain: ["smart-contracts", "security-considerations"],
};
