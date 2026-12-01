import { CATEGORIES, fileKind } from "./rules.js";

const MAX_SUBJECT = 72;

/** "fetchUserProfile" / "fetch_user-profile" -> "fetch user profile" */
export function humanize(name) {
  return String(name)
    .replace(/\.(test|spec)$/i, "")
    .replace(/^test_/i, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function stem(path) {
  const base = path.split("/").pop();
  if (/^readme(\.(md|mdx|rst|txt|adoc))?$/i.test(base)) return "README";
  const s = base.replace(/^\./, "").replace(/\.[^.]+$/, "").replace(/\.(test|spec|config|d)$/i, "").replace(/^test_|_test$/i, "");
  return s || base.replace(/^\./, "");
}

const GENERIC_STEMS = new Set(["index", "main", "mod", "init", "__init__", "app", "lib", "utils", "util", "helpers", "common"]);

const DIR_NOUNS = { bin: "CLI", cli: "CLI", api: "API", ui: "UI", docs: "docs", doc: "docs", examples: "examples", components: "components", hooks: "hooks", styles: "styles", workflows: "CI workflows" };
const GENERIC_DIRS = new Set(["", ".", "src", "lib", "app", "test", "tests", "__tests__", "spec"]);

const size = (f) => f.added.length + f.removed.length;

/** One readable name per file: its folder's noun, or the file name for generic folders. */
function areaName(f) {
  const parts = f.path.split("/");
  const dir = parts.length > 1 ? parts[parts.length - 2] : "";
  if (!GENERIC_DIRS.has(dir.toLowerCase())) return DIR_NOUNS[dir.toLowerCase()] ?? humanize(dir);
  const s = stem(f.path);
  return s === "README" ? s : humanize(s);
}

function joinList(names) {
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** A human topic for a set of files: function name, file name or folder. */
function topicFor(files) {
  if (!files.length) return "project";
  const named = [...files].sort((a, b) => size(b) - size(a)).map((f) => {
    const s = stem(f.path);
    if (GENERIC_STEMS.has(s.toLowerCase())) return areaName(f);
    return s === "README" ? s : humanize(s);
  });
  // Prefer specific names ("gemini engine") over generic ones ("index").
  const isGeneric = (n) => GENERIC_STEMS.has(n) || ["src", "lib", "app"].includes(n);
  const unique = [...new Set(named)].sort((a, b) => Number(isGeneric(a)) - Number(isGeneric(b)));
  if (unique.length <= 2) return joinList(unique);

  // Many files: name the biggest areas (folders, or files in generic folders).
  const areas = new Map();
  for (const f of files) {
    const a = areaName(f);
    areas.set(a, (areas.get(a) ?? 0) + size(f) + 1);
  }
  const ranked = [...areas.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a).filter((a) => !isGeneric(a));
  if (ranked.length === 1) return files.length > 1 && ranked[0] !== "README" ? `${ranked[0]} module` : ranked[0];
  return joinList(ranked.slice(0, 3));
}

/** Name of the function a hunk is in, from git's @@ context line. */
function enclosingName(contexts) {
  for (const c of contexts) {
    const m =
      c.match(/(?:function\*?|def|class|func|fn)\s+([A-Za-z_$][\w$]*)/) ||
      c.match(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/) ||
      c.match(/^\s*(?:public|private|protected|static|async|\s)*([A-Za-z_$][\w$]*)\s*\(/) ||
      c.match(/["'`]([\w.-]+)["'`]\s*,/);
    if (m && !["if", "for", "while", "switch", "return", "catch"].includes(m[1])) return m[1];
  }
  return null;
}

function joinNames(names, noun) {
  const u = [...new Set(names)];
  if (u.length === 1) return `${u[0]} ${noun}`;
  if (u.length === 2) return `${u[0]} and ${u[1]} ${noun}s`;
  return `${u.length} ${noun}s`;
}

function countSignal(perFile, prefix, labelRe) {
  let n = 0;
  for (const f of perFile) for (const s of f.signals) if (s.prefix === prefix && labelRe.test(s.why)) n += s.amount;
  return n;
}

/** Build the one-line description (without the prefix). */
export function describe(prefix, result) {
  const focus = result.perFile.filter((f) => {
    const b = result.byFile.find((x) => x.path === f.file.path);
    return b && b.prefix === prefix;
  });
  const files = (focus.length ? focus : result.perFile).map((f) => f.file);
  const defs = (focus.length ? focus : result.perFile).flatMap((f) => f.definitions);
  const ctxName = enclosingName(files.flatMap((f) => f.contexts));
  const topic = topicFor(files);
  const where = ctxName ? `${ctxName}` : topic;

  switch (prefix) {
    case "whack": {
      const tools = defs.filter((d) => d.kind === "tool").map((d) => d.name);
      if (tools.length) return `add ${joinNames(tools, "tool")}`;
      const routes = defs.filter((d) => d.kind === "route").map((d) => d.name);
      if (routes.length) return routes.length === 1 ? `add ${routes[0]} endpoint` : `add ${routes.length} API endpoints`;
      const cmds = defs.filter((d) => d.kind === "command").map((d) => d.name);
      if (cmds.length) return `add ${joinNames(cmds, "command")}`;
      const classes = defs.filter((d) => d.kind === "class").map((d) => d.name);
      const fns = defs.filter((d) => d.kind === "function").map((d) => d.name);
      const isComponent = (n, f) => /^[A-Z]/.test(n) && files.some((x) => /\.(jsx|tsx|vue|svelte)$/.test(x.path));
      if (classes.length === 1 && fns.length <= 3) return `add ${classes[0]} ${isComponent(classes[0]) ? "component" : "class"}`;
      if (fns.length === 1) return `add ${fns[0]}${isComponent(fns[0]) ? " component" : ""}`;
      if (files.some((f) => f.status === "A")) return `add ${topic}`;
      return `add ${topic} support`;
    }
    case "unbreak": {
      if (countSignal(result.perFile, "unbreak", /timeout/)) return `resolve ${where} timeout handling`;
      if (countSignal(result.perFile, "unbreak", /null\/undefined/) >= 2) return `handle missing values in ${where}`;
      if (countSignal(result.perFile, "unbreak", /error handling/) >= 2) return `handle errors in ${where}`;
      return `fix ${where}`;
    }
    case "polish": {
      if (countSignal(result.perFile, "polish", /accessibility/) >= 2) return `improve ${topic} accessibility`;
      if (files.every((f) => /\.(css|scss|sass|less|styl)$/.test(f.path))) return `improve ${topic} styles`;
      if (files.every((f) => /\.(svg|png|jpe?g|gif|webp|ico)$/.test(f.path))) return `update ${topic} visuals`;
      return `improve ${topic} layout`;
    }
    case "brainwave": {
      const lib = detectLibrary(files);
      const subject = defs.find((d) => d.kind === "function" || d.kind === "class")?.name;
      const what = subject ? humanize(subject) : topic;
      return lib && !what.toLowerCase().includes(lib.toLowerCase()) ? `implement ${what} with ${lib}` : `implement ${what}`;
    }
    case "experiment":
      return `prototype ${topic}`;
    case "blueprint": {
      const renames = files.filter((f) => f.status === "R");
      if (renames.length === 1 && files.length === 1) {
        const to = renames[0].path.split("/").slice(0, -1).join("/") || "root";
        return `move ${stem(renames[0].oldPath)} to ${to}`;
      }
      if (renames.length > 1) return `restructure ${topicFor(renames)}`;
      if (files.every((f) => /\.github\/workflows\//.test(f.path))) return "update CI workflow";
      if (files.every((f) => /dockerfile|compose\.ya?ml/i.test(f.path))) return "update Docker setup";
      if (files.every((f) => /(package\.json|requirements.*\.txt|pyproject\.toml|go\.mod|cargo\.toml|lock)/i.test(f.path))) return "update dependencies";
      if (files.every((f) => f.status === "D")) return `remove ${topic}`;
      if (files.every((f) => fileKind(f.path) === "config")) return `update ${topic} config`;
      return `refactor ${where}`;
    }
    case "scribble": {
      const docFiles = files.filter((f) => fileKind(f.path) === "docs");
      if (!docFiles.length) return `document ${where}`;
      if (docFiles.some((f) => /(install|setup|getting[-_ ]started|quick[-_ ]?start)/i.test(f.path))) return "update installation guide";
      const verb = docFiles.every((f) => f.status === "A") ? "add" : "update";
      const t = topicFor(docFiles);
      if (t === "README" || / and /.test(t) || /docs|examples/.test(t)) return `${verb} ${t}`;
      return `${verb} ${t} docs`;
    }
    case "tune": {
      if (countSignal(result.perFile, "tune", /caching/)) return `cache ${where} results`;
      if (countSignal(result.perFile, "tune", /concurrency|batching/)) return `parallelize ${where}`;
      return `optimize ${where}`;
    }
    case "checkpoint": {
      const subjects = [...new Set([...files].sort((a, b) => size(b) - size(a)).map((f) => humanize(stem(f.path))))].filter((n) => !/^(fixtures?|helpers?|setup|conftest|utils?)$/.test(n));
      const t = subjects.length && subjects.length <= 3 ? joinList(subjects) : subjects.length ? `${subjects.length} modules` : topicFor(files);
      return files.every((f) => f.status === "A") ? `add tests for ${t}` : `extend ${t} tests`;
    }
    default:
      return `${CATEGORIES[prefix]?.verb ?? "update"} ${topic}`;
  }
}

function detectLibrary(files) {
  const text = files.flatMap((f) => f.added).join("\n");
  const libs = [
    [/\bsklearn\b|scikit-learn/, "scikit-learn"],
    [/\btorch\b/, "PyTorch"],
    [/\btensorflow\b|\bkeras\b|@tensorflow/, "TensorFlow"],
    [/\btransformers\b|@huggingface/, "Hugging Face Transformers"],
    [/@anthropic-ai\/sdk|\banthropic\b/, "Claude"],
    [/\bopenai\b/, "OpenAI"],
    [/@google\/gen(?:erative-)?ai|google\.generativeai|\bgemini\b/i, "Gemini"],
    [/\blangchain\b/, "LangChain"],
    [/\bxgboost\b/, "XGBoost"],
  ];
  return libs.find(([re]) => re.test(text))?.[1] ?? null;
}

/** Secondary aspects worth listing in the commit body. */
export function secondaryAspects(result, prefix) {
  const lines = [];
  for (const [p, paths] of Object.entries(result.groups)) {
    if (p === prefix) continue;
    const share = result.ranked.find((r) => r.prefix === p)?.share ?? 0;
    if (share < 0.05 && p !== "checkpoint" && p !== "scribble") continue;
    const sub = { ...result, byFile: result.byFile.map((b) => ({ ...b })) };
    lines.push(`${describe(p, sub)} (${p})`);
  }
  return lines;
}

/** Full suggestion: subject line + body bullets. */
export function buildMessage(result, prefix = result.prefix) {
  let description = describe(prefix, result);
  let subject = `${prefix}: ${description}`;
  if (subject.length > MAX_SUBJECT) subject = subject.slice(0, MAX_SUBJECT - 1).replace(/\s+\S*$/, "") + "…";
  const aspects = secondaryAspects(result, prefix);
  const body = aspects.length ? aspects.map((a) => `- also: ${a}`).join("\n") : "";
  return { subject, body, message: body ? `${subject}\n\n${body}` : subject };
}
