// What the analyzer knows about technologies and project categories.

/** dependency name (exact, or prefix ending in "/" or "*") -> technology */
export const TECH = [
  // Frontend
  ["react", "React", ["frontend"]], ["react-dom", null], ["next", "Next.js", ["frontend", "backend"]],
  ["vue", "Vue", ["frontend"]], ["nuxt", "Nuxt", ["frontend"]], ["svelte", "Svelte", ["frontend"]],
  ["@sveltejs/kit", "SvelteKit", ["frontend", "backend"]], ["@angular/core", "Angular", ["frontend"]],
  ["astro", "Astro", ["frontend"]], ["solid-js", "SolidJS", ["frontend"]], ["preact", "Preact", ["frontend"]],
  ["tailwindcss", "Tailwind CSS", ["styling"]], ["@mui/material", "Material UI", ["styling"]],
  ["vite", "Vite", ["build"]], ["webpack", "webpack", ["build"]], ["typescript", "TypeScript", ["language"]],
  ["three", "Three.js", ["frontend", "graphics"]], ["chart.js", "Chart.js", ["dataviz"]], ["d3", "D3.js", ["dataviz"]],
  ["recharts", "Recharts", ["dataviz"]],
  // Backend
  ["express", "Express", ["backend"]], ["fastify", "Fastify", ["backend"]], ["koa", "Koa", ["backend"]],
  ["hono", "Hono", ["backend"]], ["@nestjs/core", "NestJS", ["backend"]], ["socket.io", "Socket.IO", ["backend", "realtime"]],
  ["flask", "Flask", ["backend"]], ["django", "Django", ["backend"]], ["fastapi", "FastAPI", ["backend"]],
  ["uvicorn", null], ["streamlit", "Streamlit", ["frontend", "data"]], ["gradio", "Gradio", ["frontend", "ai"]],
  ["github.com/gin-gonic/gin", "Gin", ["backend"]], ["actix-web", "Actix Web", ["backend"]],
  ["spring-boot-starter-web", "Spring Boot", ["backend"]],
  // Data stores
  ["prisma", "Prisma", ["db"]], ["@prisma/client", null], ["mongoose", "MongoDB (Mongoose)", ["db"]],
  ["mongodb", "MongoDB", ["db"]], ["pg", "PostgreSQL", ["db"]], ["mysql2", "MySQL", ["db"]],
  ["sqlite3", "SQLite", ["db"]], ["better-sqlite3", "SQLite", ["db"]], ["redis", "Redis", ["db"]], ["ioredis", "Redis", ["db"]],
  ["sqlalchemy", "SQLAlchemy", ["db"]], ["psycopg2", "PostgreSQL", ["db"]], ["psycopg2-binary", "PostgreSQL", ["db"]],
  ["firebase", "Firebase", ["db", "backend"]], ["firebase-admin", "Firebase", ["db", "backend"]],
  ["@supabase/supabase-js", "Supabase", ["db", "backend"]], ["drizzle-orm", "Drizzle ORM", ["db"]],
  // AI / ML
  ["openai", "OpenAI API", ["ai", "llm"]], ["@anthropic-ai/sdk", "Claude API", ["ai", "llm"]], ["anthropic", "Claude API", ["ai", "llm"]],
  ["@google/generative-ai", "Gemini API", ["ai", "llm"]], ["@google/genai", "Gemini API", ["ai", "llm"]],
  ["google-generativeai", "Gemini API", ["ai", "llm"]], ["langchain", "LangChain", ["ai", "llm"]],
  ["@langchain/", "LangChain", ["ai", "llm"]], ["llama-index", "LlamaIndex", ["ai", "llm"]], ["ollama", "Ollama", ["ai", "llm"]],
  ["ai", "Vercel AI SDK", ["ai", "llm"]], ["transformers", "Hugging Face Transformers", ["ai", "ml"]],
  ["@huggingface/", "Hugging Face", ["ai", "ml"]], ["torch", "PyTorch", ["ml"]], ["torchvision", null],
  ["tensorflow", "TensorFlow", ["ml"]], ["@tensorflow/", "TensorFlow.js", ["ml"]], ["keras", "Keras", ["ml"]],
  ["scikit-learn", "scikit-learn", ["ml"]], ["sklearn", "scikit-learn", ["ml"]], ["xgboost", "XGBoost", ["ml"]],
  ["lightgbm", "LightGBM", ["ml"]], ["opencv-python", "OpenCV", ["ml", "vision"]], ["ultralytics", "YOLO (Ultralytics)", ["ml", "vision"]],
  ["spacy", "spaCy", ["ml", "nlp"]], ["nltk", "NLTK", ["ml", "nlp"]], ["sentence-transformers", "Sentence Transformers", ["ml", "nlp"]],
  ["onnxruntime", "ONNX Runtime", ["ml"]], ["chromadb", "Chroma", ["ai", "db"]], ["pinecone-client", "Pinecone", ["ai", "db"]],
  ["@pinecone-database/pinecone", "Pinecone", ["ai", "db"]], ["faiss-cpu", "FAISS", ["ai"]],
  // Data
  ["pandas", "pandas", ["data"]], ["numpy", "NumPy", ["data"]], ["polars", "Polars", ["data"]],
  ["matplotlib", "Matplotlib", ["dataviz", "data"]], ["seaborn", "seaborn", ["dataviz", "data"]], ["plotly", "Plotly", ["dataviz", "data"]],
  ["jupyter", "Jupyter", ["data"]], ["apache-airflow", "Airflow", ["data"]], ["pyspark", "PySpark", ["data"]],
  // Payments / fintech
  ["stripe", "Stripe", ["payments"]], ["@stripe/stripe-js", "Stripe", ["payments"]], ["razorpay", "Razorpay", ["payments"]],
  ["plaid", "Plaid", ["payments"]], ["paypal-rest-sdk", "PayPal", ["payments"]], ["@paypal/", "PayPal", ["payments"]],
  ["yfinance", "yfinance", ["payments", "data"]], ["alpaca-trade-api", "Alpaca", ["payments"]],
  // Blockchain
  ["ethers", "ethers.js", ["blockchain"]], ["web3", "web3", ["blockchain"]], ["hardhat", "Hardhat", ["blockchain"]],
  ["@solana/web3.js", "Solana", ["blockchain"]], ["wagmi", "wagmi", ["blockchain"]], ["viem", "viem", ["blockchain"]],
  ["@openzeppelin/contracts", "OpenZeppelin", ["blockchain"]],
  // Mobile
  ["react-native", "React Native", ["mobile"]], ["expo", "Expo", ["mobile"]], ["flutter", "Flutter", ["mobile"]],
  ["@capacitor/core", "Capacitor", ["mobile"]], ["@ionic/core", "Ionic", ["mobile"]],
  // Developer tooling / integrations
  ["@modelcontextprotocol/sdk", "Model Context Protocol", ["mcp", "devtool"]], ["@modelcontextprotocol/server", "Model Context Protocol", ["mcp", "devtool"]],
  ["@modelcontextprotocol/", "Model Context Protocol", ["mcp", "devtool"]], ["mcp", "Model Context Protocol", ["mcp", "devtool"]],
  ["fastmcp", "FastMCP", ["mcp", "devtool"]], ["commander", "Commander.js", ["cli"]], ["yargs", "yargs", ["cli"]],
  ["click", "Click", ["cli"]], ["typer", "Typer", ["cli"]], ["@actions/core", "GitHub Actions toolkit", ["devtool"]],
  ["@octokit/", "Octokit", ["devtool"]], ["electron", "Electron", ["desktop"]], ["@tauri-apps/api", "Tauri", ["desktop"]],
  ["vscode", "VS Code API", ["devtool"]], ["@types/vscode", "VS Code API", ["devtool"]],
  // Security
  ["jsonwebtoken", "JWT", ["security", "auth"]], ["bcrypt", "bcrypt", ["security", "auth"]], ["bcryptjs", "bcrypt", ["security", "auth"]],
  ["passport", "Passport", ["auth"]], ["next-auth", "NextAuth", ["auth"]], ["helmet", "Helmet", ["security"]],
  ["express-rate-limit", "express-rate-limit", ["security"]], ["zod", "Zod", ["validation"]], ["joi", "Joi", ["validation"]],
  ["yup", "Yup", ["validation"]], ["pydantic", "Pydantic", ["validation"]], ["cryptography", "cryptography", ["security"]],
  // Testing
  ["jest", "Jest", ["testing"]], ["vitest", "Vitest", ["testing"]], ["mocha", "Mocha", ["testing"]],
  ["pytest", "pytest", ["testing"]], ["@playwright/test", "Playwright", ["testing"]], ["cypress", "Cypress", ["testing"]],
  ["tsx", null], ["dotenv", null], ["python-dotenv", null], ["nodemon", null], ["eslint", null], ["prettier", null],
];

export const LANGUAGES = {
  ts: "TypeScript", tsx: "TypeScript", mts: "TypeScript", cts: "TypeScript",
  js: "JavaScript", jsx: "JavaScript", mjs: "JavaScript", cjs: "JavaScript",
  py: "Python", ipynb: "Jupyter Notebook", go: "Go", rs: "Rust", java: "Java", kt: "Kotlin",
  swift: "Swift", rb: "Ruby", php: "PHP", cs: "C#", cpp: "C++", cc: "C++", c: "C", dart: "Dart",
  sol: "Solidity", vue: "Vue", svelte: "Svelte", html: "HTML", css: "CSS", scss: "SCSS", sh: "Shell",
};

/**
 * Project categories. Keywords are matched in the problem statement (strong),
 * the existing README and package descriptions (weaker); tags come from TECH.
 */
export const PROJECT_CATEGORIES = {
  "ai-ml": {
    label: "AI / Machine Learning",
    keywords: ["machine learning", "deep learning", "neural network", "dataset", "training data", "train a model", "prediction", "predict", "classification model", "llm", "large language model", "gpt", "nlp", "natural language", "computer vision", "embedding", "artificial intelligence", "ai-powered", "ai powered", "generative ai", "chatbot", "recommendation", "gemini", "transformer", "rag", "retrieval"],
    tags: { ai: 2, ml: 3, llm: 2, nlp: 2, vision: 2 },
    paths: [/\.ipynb$/, /(^|\/)(models?|notebooks?|training|datasets?)\//, /(^|\/)(train|predict|inference)\w*\.py$/],
  },
  fintech: {
    label: "Fintech",
    keywords: ["payment", "upi", "bank", "banking", "transaction", "wallet", "fintech", "finance", "financial", "loan", "credit", "invoice", "ledger", "kyc", "money", "rupee", "expense", "budget", "savings", "trading", "stock", "investment", "insurance", "remittance", "merchant", "checkout", "refund"],
    tags: { payments: 4 },
    paths: [/(payment|transaction|wallet|ledger|invoice|upi)/i],
  },
  security: {
    label: "Security",
    keywords: ["security", "fraud", "scam", "phishing", "malware", "threat", "vulnerability", "attack", "encryption", "privacy", "authentication", "spam", "cyber", "suspicious", "prompt injection", "redaction", "risk score", "risk assessment", "detection", "anomaly"],
    tags: { security: 2, auth: 1 },
    paths: [/(security|fraud|scam|threat|phish|guard|redact)/i],
  },
  "web-app": {
    label: "Web Application",
    keywords: ["web app", "web application", "website", "dashboard", "portal", "platform", "frontend", "full-stack", "full stack", "user interface", "browser", "landing page", "e-commerce", "marketplace", "social"],
    tags: { frontend: 2, backend: 1, styling: 1 },
    paths: [/(^|\/)(pages|public|components|views|routes)\//, /(^|\/)index\.html$/],
  },
  "dev-tool": {
    label: "Developer Tool",
    keywords: ["developer", "developers", "cli", "command line", "command-line", "sdk", "library", "plugin", "extension", "git ", "github", "ci/cd", "pre-commit", "automation", "mcp", "model context protocol", "tooling", "hook", "workflow", "api client", "linter", "code review", "repository", "commit"],
    tags: { devtool: 3, cli: 3, mcp: 1 },
    paths: [/^bin\//, /^action\.ya?ml$/, /^\.pre-commit-hooks\.yaml$/, /(^|\/)cli\//],
  },
  mobile: {
    label: "Mobile App",
    keywords: ["mobile app", "android", "ios", "app store", "play store", "react native", "flutter", "smartphone"],
    tags: { mobile: 4 },
    paths: [/^android\//, /^ios\//, /pubspec\.yaml$/, /app\.json$/],
  },
  data: {
    label: "Data / Analytics",
    keywords: ["data analysis", "analytics", "visualization", "visualisation", "etl", "data pipeline", "big data", "insights", "statistics", "data science", "report", "forecast"],
    tags: { data: 2, dataviz: 2 },
    paths: [/\.(csv|parquet)$/, /(^|\/)(data|analysis|reports?)\//],
  },
  blockchain: {
    label: "Blockchain / Web3",
    keywords: ["blockchain", "smart contract", "web3", "nft", "ethereum", "solana", "defi", "decentralized", "decentralised", "dao", "on-chain", "crypto wallet"],
    tags: { blockchain: 4 },
    paths: [/\.sol$/, /(^|\/)contracts\//, /hardhat\.config/],
  },
};

/** Sections each category leads with, in order. Common sections are added by the generator. */
export const CATEGORY_SECTIONS = {
  "ai-ml": ["models", "datasets", "training", "evaluation"],
  fintech: ["use-case", "transaction-workflow", "security-considerations"],
  security: ["how-it-works", "security-considerations", "limitations"],
  "web-app": ["architecture", "api"],
  "dev-tool": ["commands", "integrations"],
  mobile: ["platforms"],
  data: ["datasets", "notebooks"],
  blockchain: ["smart-contracts", "security-considerations"],
};

/** Heading synonyms, used to recognise sections a human already wrote. */
export const SECTION_SYNONYMS = {
  overview: ["overview", "about", "introduction", "description", "what is this", "summary"],
  problem: ["problem statement", "problem", "the problem", "motivation", "challenge"],
  features: ["features", "key features", "what it does", "highlights", "capabilities", "functionality", "tools"],
  "use-case": ["use case", "financial use case", "use cases", "who is it for"],
  "transaction-workflow": ["transaction workflow", "payment flow", "transaction flow", "workflow"],
  "security-considerations": ["security considerations", "security", "safety", "safety by design", "privacy and security", "privacy"],
  "how-it-works": ["how it works", "architecture", "detection pipeline", "design", "system design"],
  architecture: ["architecture", "how it works", "system design", "design"],
  limitations: ["limitations", "known limitations", "current limitations", "disclaimer", "caveats"],
  models: ["models", "model", "model architecture"],
  datasets: ["datasets", "dataset", "data", "data sources"],
  training: ["training", "training and inference", "inference"],
  evaluation: ["evaluation", "evaluation metrics", "metrics", "results", "performance"],
  notebooks: ["notebooks", "analysis"],
  commands: ["commands", "cli", "cli reference", "command reference", "usage"],
  integrations: ["integrations", "integration", "supported hosts", "ci integration"],
  api: ["api", "api reference", "endpoints", "rest api"],
  platforms: ["platforms", "supported platforms"],
  "smart-contracts": ["smart contracts", "contracts"],
  "tech-stack": ["tech stack", "technologies", "built with", "stack", "technology"],
  "getting-started": ["getting started", "installation", "install", "setup", "quick start", "quickstart", "running locally"],
  usage: ["usage", "how to use", "running", "run", "examples"],
  configuration: ["configuration", "environment variables", "environment", "config", "settings"],
  structure: ["project structure", "folder structure", "directory structure", "repository structure", "structure", "repository layout"],
  testing: ["testing", "tests", "running tests"],
  deployment: ["deployment", "deploy", "docker"],
  license: ["license", "licence"],
};
