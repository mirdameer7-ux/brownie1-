// Small fictional repositories used by the README tests and examples/build.js.

export const AI = {
  "PROBLEM_STATEMENT.md": "# Crop Disease Detection\n\nFarmers lose harvests because leaf diseases are spotted late. Build a machine learning model that predicts the disease from a leaf photo, trained on a labelled dataset, and report its accuracy.\n",
  "requirements.txt": "scikit-learn==1.5.0\npandas\nnumpy\n",
  "train.py": "from sklearn.ensemble import RandomForestClassifier\nfrom sklearn.metrics import accuracy_score, f1_score\n\nif __name__ == \"__main__\":\n    model = RandomForestClassifier().fit(X, y)\n    print(accuracy_score(y, model.predict(X)), f1_score(y, model.predict(X)))\n",
  "predict.py": "import joblib\n",
  "data/leaves.csv": "id,label\n1,healthy\n",
  "models/forest.pkl": "binary",
};

export const FINTECH = {
  "PROBLEM_STATEMENT.md": "# Split Pay\n\nStudents share rent and food bills. Build a payment app where friends split a bill, pay their share by UPI or card, and see a ledger of every transaction in their wallet.\n",
  "package.json": JSON.stringify({ name: "split-pay", description: "Split bills and settle up with friends.", scripts: { start: "node src/server.js", test: "node --test" }, dependencies: { express: "^4", stripe: "^14", zod: "^3", jsonwebtoken: "^9" } }),
  "src/server.js": 'import express from "express";\nconst app = express();\napp.post("/payments", pay);\napp.get("/transactions", list);\napp.post("/wallet/topup", topup);\nconst key = process.env.STRIPE_SECRET_KEY;\n// payment transaction ledger wallet refund\nfunction pay() {}\n',
  ".env.example": "STRIPE_SECRET_KEY=\nPORT=3000\n",
  ".gitignore": ".env\nnode_modules\n",
};

export const WEB = {
  "PROBLEM_STATEMENT.md": "# Volunteer Hub\n\nEvent organisers juggle spreadsheets. Build a web app with a dashboard where volunteers sign up for shifts in the browser and organisers see who is coming.\n",
  "package.json": JSON.stringify({ name: "volunteer-hub", scripts: { dev: "vite", build: "vite build" }, dependencies: { react: "^18", "react-dom": "^18" }, devDependencies: { vite: "^5", tailwindcss: "^3" } }),
  "index.html": "<div id=root></div>",
  "src/components/ShiftList.jsx": "export function ShiftList() { return null; }\n",
  "src/pages/Dashboard.jsx": "export default function Dashboard() { return null; }\n",
};

export const DEVTOOL = {
  "PROBLEM_STATEMENT.md": "# Lint Buddy\n\nDevelopers forget to run checks. Build a command-line tool that runs project checks before a git commit and integrates with GitHub workflows.\n",
  "package.json": JSON.stringify({ name: "lint-buddy", bin: { "lint-buddy": "bin/cli.js" }, dependencies: { commander: "^12" } }),
  "bin/cli.js": 'import { program } from "commander";\nprogram.command("check").action(() => {});\nprogram.command("init").action(() => {});\nprogram.parse(process.argv);\n',
  ".github/workflows/ci.yml": "name: CI\non: push\n",
};
