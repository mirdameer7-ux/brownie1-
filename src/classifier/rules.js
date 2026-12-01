// wHACKiest commit convention and the signals used to recognise each category.

export const CATEGORIES = {
  whack: { purpose: "New features", verb: "add" },
  unbreak: { purpose: "Bug fixes", verb: "fix" },
  polish: { purpose: "UI/UX improvements", verb: "improve" },
  brainwave: { purpose: "AI/ML implementations", verb: "implement" },
  experiment: { purpose: "Experiments and prototypes", verb: "prototype" },
  blueprint: { purpose: "Architecture and refactoring", verb: "refactor" },
  scribble: { purpose: "Documentation", verb: "update" },
  tune: { purpose: "Performance improvements", verb: "optimize" },
  checkpoint: { purpose: "Testing and validation", verb: "add tests for" },
};

export const PREFIXES = Object.keys(CATEGORIES);

// Conventional Commits types mapped onto the wHACKiest convention, so a
// developer's habit ("fix: ...") is translated instead of rejected.
export const CONVENTIONAL_MAP = {
  feat: "whack",
  feature: "whack",
  fix: "unbreak",
  bugfix: "unbreak",
  hotfix: "unbreak",
  style: "polish",
  ui: "polish",
  ux: "polish",
  ai: "brainwave",
  ml: "brainwave",
  exp: "experiment",
  spike: "experiment",
  poc: "experiment",
  refactor: "blueprint",
  chore: "blueprint",
  build: "blueprint",
  ci: "blueprint",
  arch: "blueprint",
  docs: "scribble",
  doc: "scribble",
  perf: "tune",
  test: "checkpoint",
  tests: "checkpoint",
};

const CODE_EXT =
  /\.(m?[jt]sx?|cjs|py|go|rs|java|kt|kts|swift|rb|php|cs|cpp|cc|c|h|hpp|scala|dart|lua|ex|exs|sh|bash|ps1|sol|r|jl)$/i;
const UI_EXT = /\.(vue|svelte|astro|html?|jsx|tsx)$/i;
const STYLE_EXT = /\.(css|scss|sass|less|styl|pcss)$/i;
const ASSET_EXT = /\.(svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|eot)$/i;
const ML_EXT = /\.(ipynb|pt|pth|onnx|h5|keras|pkl|pickle|joblib|safetensors|tflite|pb|gguf|ckpt)$/i;
const DOC_EXT = /\.(md|mdx|rst|adoc|txt)$/i;
const DATA_EXT = /\.(csv|tsv|parquet|feather|arrow|jsonl|npy|npz)$/i;
const LOCK_FILES =
  /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb|poetry\.lock|Pipfile\.lock|Cargo\.lock|go\.sum|composer\.lock|Gemfile\.lock|pubspec\.lock|uv\.lock)$/;

/**
 * Decide what kind of file a path is. The order matters: an experiment
 * notebook is an experiment, a test fixture written in Markdown is a test.
 */
export function fileKind(path) {
  const p = path.replace(/\\/g, "/");
  const lower = p.toLowerCase();
  const base = lower.split("/").pop();

  if (LOCK_FILES.test(p)) return "lock";
  if (/(^|\/)(experiments?|sandbox|playground|prototypes?|scratch|poc|spikes?|labs?)\//.test(lower)) return "experiment";
  if (
    /(^|\/)(tests?|__tests__|spec|specs|e2e|cypress|__mocks__|fixtures)\//.test(lower) ||
    /\.(test|spec)\.[a-z0-9]+$/.test(base) ||
    /^test_.*\.py$/.test(base) ||
    /_test\.(py|go|rb|exs)$/.test(base) ||
    /[-_]test\.(m?[jt]sx?)$/.test(base) ||
    /^(jest|vitest|playwright|cypress|karma)\.config\./.test(base) ||
    /^(pytest\.ini|conftest\.py|\.mocharc.*)$/.test(base)
  ) return "test";
  if (
    DOC_EXT.test(base) ||
    /(^|\/)docs?\//.test(lower) ||
    /^(license|licence|changelog|contributing|authors|code_of_conduct|security|notice)(\.|$)/.test(base)
  ) return "docs";
  if (ML_EXT.test(base)) return "ml";
  if (
    /(^|\/)(ml|training|notebooks?|inference|pipelines?|nlp|vision)\//.test(lower) ||
    /^(train|training|predict|inference|evaluate|eval|finetune|fine_tune)[\w-]*\.py$/.test(base)
  ) return "ml";
  if (STYLE_EXT.test(base) || /^(tailwind|postcss)\.config\./.test(base) || /(^|\/)(styles?|themes?)\//.test(lower) && !CODE_EXT.test(base)) return "style";
  if (ASSET_EXT.test(base)) return "asset";
  if (DATA_EXT.test(base)) return "data";
  if (
    /(^|\/)\.github\/workflows\//.test(lower) ||
    /^(dockerfile|docker-compose\.ya?ml|compose\.ya?ml|makefile|procfile|vercel\.json|netlify\.toml|\.gitignore|\.dockerignore|\.editorconfig|\.env\.example|\.nvmrc|\.npmrc)$/.test(base) ||
    /^(tsconfig|jsconfig|vite|webpack|rollup|babel|eslint|\.eslintrc|prettier|\.prettierrc|next|nuxt|svelte|astro|turbo|nx)[\w.-]*\.(json|js|cjs|mjs|ts|ya?ml)$/.test(base) ||
    /^\.?(eslintrc|prettierrc|babelrc)(\.\w+)?$/.test(base) ||
    /^(package\.json|pyproject\.toml|setup\.cfg|setup\.py|requirements[\w.-]*\.txt|cargo\.toml|go\.mod|pom\.xml|build\.gradle(\.kts)?|composer\.json|gemfile|pubspec\.yaml|action\.ya?ml)$/.test(base)
  ) return "config";
  if (UI_EXT.test(base) && (/(^|\/)(components?|ui|views?|pages|screens?|layouts?|widgets?|app)\//.test(lower) || /\.(vue|svelte|astro|html?)$/.test(base))) return "ui";
  if (CODE_EXT.test(base) || UI_EXT.test(base)) return "source";
  return "other";
}

/** Signals found in added lines of code. Each regex adds weight to a category. */
export const CONTENT_SIGNALS = [
  // AI / ML
  { prefix: "brainwave", label: "ML/AI library", re: /\b(?:import|from)\s+(?:torch|tensorflow|keras|sklearn|transformers|xgboost|lightgbm|catboost|langchain|llama_index|openai|anthropic|google\.generativeai|onnxruntime|spacy|nltk)\b/ },
  { prefix: "brainwave", label: "ML/AI library", re: /(?:require\(|from\s+)["'](?:openai|@anthropic-ai\/sdk|@google\/generative-ai|@google\/genai|@langchain\/[\w-]+|langchain|@tensorflow\/[\w-]+|onnxruntime[\w-]*|@huggingface\/[\w-]+|ollama|ai)["']/ },
  { prefix: "brainwave", label: "model call", re: /\b(?:model\.(?:fit|predict|train|eval|generate|compile)|fit_transform|train_test_split|chat\.completions|messages\.create|generateContent|embeddings?\.create|from_pretrained|pipeline\(\s*["'])/ },
  { prefix: "brainwave", label: "ML terminology", re: /\b(?:embedding|tokeni[sz]er|inference|neural|llm|prompt_template|system_prompt|fine-?tun\w*|epochs?|learning_rate|logits|classifier|regressor|gemini|gpt-[\w.]+|claude-[\w.-]+)\b/i },

  // Performance
  { prefix: "tune", label: "caching", re: /\b(?:cache|cached|memoi[sz]e\w*|useMemo|useCallback|lru_cache|functools\.cache|React\.memo)\b/ },
  { prefix: "tune", label: "concurrency/batching", re: /\b(?:Promise\.all(?:Settled)?|asyncio\.gather|worker_threads|ThreadPoolExecutor|batch(?:ed|ing|Size)?|bulk(?:Write|Insert)|debounce|throttle|requestIdleCallback|prefetch|preload|lazy\(|virtuali[sz]\w*)\b/ },
  { prefix: "tune", label: "performance wording", re: /\b(?:optimi[sz]\w*|perf(?:ormance)?\b|faster|latency|benchmark|O\(n(?:\s*log\s*n)?\)|CREATE\s+INDEX|\.explain\(|profil(?:e|ing))\b/i },

  // Bug fixing
  { prefix: "unbreak", label: "fix wording", re: /\b(?:fix(?:es|ed)?|bug|crash(?:es|ed)?|regression|hotfix|workaround|race condition|off[- ]by[- ]one|edge case)\b/i },
  { prefix: "unbreak", label: "null/undefined guard", re: /(?:\?\.|\?\?|[!=]==?\s*(?:null|undefined)\b|\bis not None\b|\bis None\b|if\s*\(\s*!\s*[\w.]+\s*\)\s*(?:return|throw|\{)|\bif not \w+:)/ },
  { prefix: "unbreak", label: "error handling", re: /(?:\btry\s*[{:]|\bcatch\s*\(|\bexcept\b[\w\s,()]*:|\.catch\(|\bfinally\s*[{:]|\brecover\(\)|\bif err != nil)/ },
  { prefix: "unbreak", label: "timeout/retry handling", re: /\b(?:timeout|timed?\s?out|retr(?:y|ies)|backoff|AbortController|AbortSignal)\b/i },

  // UI / UX
  { prefix: "polish", label: "styling", re: /\b(?:className|styled\.|style=|tw`|color:|background(?:-color)?:|margin|padding|font-(?:size|weight|family)|border-radius|box-shadow|grid-template|justify-content|align-items|transition|animation|keyframes)\b/ },
  { prefix: "polish", label: "accessibility", re: /\b(?:aria-[a-z]+|role=|alt=|tabIndex|focus-visible|sr-only|prefers-reduced-motion|prefers-color-scheme)\b/ },
  { prefix: "polish", label: "UI wording", re: /\b(?:tooltip|toast|modal|spinner|skeleton|placeholder|dark mode|theme|layout|responsive|hover)\b/i },

  // Testing
  { prefix: "checkpoint", label: "test assertions", re: /\b(?:describe|it|test)\s*\(\s*["'`]|\b(?:expect\(|assert(?:Equal|True|False|Raises)?\b|assert\.|pytest\.|unittest\.|toBe\(|toEqual\(|toHaveBeenCalled|jest\.fn|vi\.fn|mock\w*\()/ },

  // Experiment
  { prefix: "experiment", label: "experimental wording", re: /\b(?:prototype|experiment(?:al)?|proof of concept|poc|spike|playground|try(?:ing)? out|WIP)\b/i },

  // Architecture / refactor
  { prefix: "blueprint", label: "refactor wording", re: /\b(?:refactor\w*|extract(?:ed)?\s+(?:to|into)|rename[ds]?|restructur\w*|moved? (?:to|into)|decouple|abstraction|dependency injection)\b/i },
  { prefix: "blueprint", label: "type/interface definitions", re: /^\s*(?:export\s+)?(?:interface|abstract\s+class|type\s+\w+\s*=|enum\s+\w+|protocol\s+\w+|trait\s+\w+)/ },
];

/** Regexes that find newly defined things (functions, classes, routes, tools). */
export const DEFINITION_PATTERNS = [
  { kind: "tool", re: /\b(?:registerTool|registerAppTool|server\.tool)\(\s*(?:\w+\s*,\s*)?["'`]([\w.-]+)["'`]/ },
  { kind: "route", re: /\b(?:app|router|server|api|fastify)\.(get|post|put|patch|delete)\(\s*["'`]([^"'`]+)["'`]/i },
  { kind: "route", re: /@\w+\.(get|post|put|patch|delete|route)\(\s*["']([^"']+)["']/i },
  { kind: "command", re: /\.command\(\s*["'`]([\w:-]+)/ },
  { kind: "class", re: /^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_]\w*)/ },
  { kind: "function", re: /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/ },
  { kind: "function", re: /^\s*(?:export\s+)?(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=]+)?=>/ },
  { kind: "function", re: /^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/ },
  { kind: "function", re: /^\s*func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/ },
  { kind: "function", re: /^\s*(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)/ },
];

export function isCommentOnly(line) {
  const t = line.trim();
  return t.length > 0 && /^(\/\/|#(?!include|!)|\/\*|\*|"""|'''|<!--|--\s)/.test(t);
}

export const BRANCH_HINTS = [
  { re: /^(feat|feature|features|whack)[/_-]/i, prefix: "whack" },
  { re: /^(fix|bugfix|hotfix|bug|unbreak)[/_-]/i, prefix: "unbreak" },
  { re: /^(ui|ux|style|design|polish)[/_-]/i, prefix: "polish" },
  { re: /^(ml|ai|model|brainwave)[/_-]/i, prefix: "brainwave" },
  { re: /^(exp|experiment|spike|poc|proto|prototype)[/_-]/i, prefix: "experiment" },
  { re: /^(refactor|arch|chore|blueprint)[/_-]/i, prefix: "blueprint" },
  { re: /^(docs?|scribble)[/_-]/i, prefix: "scribble" },
  { re: /^(perf|tune|optimi[sz]e)[/_-]/i, prefix: "tune" },
  { re: /^(tests?|checkpoint|qa)[/_-]/i, prefix: "checkpoint" },
];
