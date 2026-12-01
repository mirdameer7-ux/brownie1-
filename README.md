# wHACKiest Toolkit

Git hooks that read your staged changes and suggest a commit message in the wHACKiest convention, plus a GitHub Action that writes a README specific to each project. Built for **wHACKiest Brownie Challenge 1**. No npm dependencies; it needs Node.js 18 or newer.

```text
$ git add src/routes/login.js
$ git commit
# editor opens with:
whack: add POST /login/google endpoint

# Classification: whack (New features) — whack 100%
#   • new source file — src/routes/login.js
#   • new route: POST /login/google — src/routes/login.js
```

<!-- whackiest:begin overview -->
## Overview

Git hooks that classify staged changes into the wHACKiest commit convention, and a GitHub Action that writes a README specific to each project.

wHACKiest Toolkit is a developer tool project, written mainly in JavaScript. It exposes 9 CLI commands.
<!-- whackiest:end overview -->

<!-- whackiest:begin problem -->
## Problem Statement

> **Intelligent Commit Classification & Personalized README Generation**
>
> Git repositories often have inconsistent commit messages and generic documentation that fails to communicate what a project actually does.
>
> Build a solution that improves repository management through two key functionalities using Git pre-commit hooks and GitHub Actions.
>
> **1. Intelligent Commit Classification — Pre-commit Hooks**
>
> Build a pre-commit hook that automatically analyzes staged code changes, identifies the nature of the changes, and determines the appropriate commit type using the wHACKiest commit convention.
>
> | Prefix | Purpose |
> | --- | --- |
> | whack | New features |
> | unbreak | Bug fixes |
> | polish | UI/UX improvements |
> | brainwave | AI/ML implementations |
> | experiment | Experiments and prototypes |
> | blueprint | Architecture and refactoring |
> | scribble | Documentation |
> | tune | Performance improvements |
> | checkpoint | Testing and validation |
>
> Expected commit format: `<prefix>: <description>`
>
> The hook should:
>
> - Automatically inspect staged changes before a commit.
> - Classify changes into the appropriate wHACKiest category.
> - Generate a meaningful commit message based on the actual changes.
> - Allow developers to review, edit and approve the suggested message before committing.
> - Handle ambiguous changes or changes belonging to multiple categories appropriately.
>
> **2. Personalized …**

Full statement: [PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md)
<!-- whackiest:end problem -->

<!-- whackiest:begin features -->
## Features

Goals taken from the problem statement:

- Automatically inspect staged changes before a commit.
- Classify changes into the appropriate wHACKiest category.
- Generate a meaningful commit message based on the actual changes.
- Allow developers to review, edit and approve the suggested message before committing.
- Handle ambiguous changes or changes belonging to multiple categories appropriately.
- Understand the project's purpose using its hackathon problem statement and repository contents.
- Identify its category, technologies and key functionalities.
- Generate a README with sections relevant to that particular project.
- Adapt documentation structure based on the project type.
- Avoid generic templates and preserve relevant existing documentation.
- Automatically run when relevant changes are pushed to the repository.
<!-- whackiest:end features -->

## Quick Start

Install the hooks into any git repository:

```bash
git clone https://github.com/mirdameer7-ux/brownie1-.git
cd your-project
node ../brownie1-/bin/whackiest.js init
```

`init` installs the three hooks, adds `.github/workflows/whackiest-readme.yml`, and creates a `PROBLEM_STATEMENT.md` template if you don't have one. The toolkit is copied into `.git/whackiest/`, so the hooks keep working without a global install. Run only `install` if you want the hooks without the workflow.

Then commit as usual:

| You run | What happens |
| --- | --- |
| `git commit` | The editor opens with a suggested message and an explanation in comment lines. Save to accept, edit it, or empty it to abort. |
| `git commit -m "fix login crash"` | Your words are kept and the prefix is added: `unbreak: fix login crash`. |
| `git commit -m "feat: add search"` | Conventional Commits types are translated: `whack: add search`. |
| `node bin/whackiest.js commit` | Terminal review: accept, edit, pick another prefix, or rewrite the description. |
| `WHACKIEST_SKIP=1 git commit ...` | Skips the hooks once. |

Add the README action to any repository on GitHub:

```yaml
# .github/workflows/whackiest-readme.yml
on:
  push:
    branches: [main]
    paths-ignore: ["README.md"]
permissions:
  contents: write
jobs:
  readme:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: mirdameer7-ux/brownie1-@main
        with:
          problem-statement: PROBLEM_STATEMENT.md
          anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }} # optional
```

## How Commit Classification Works

The `pre-commit` hook reads `git diff --cached` and scores every staged file against the nine wHACKiest categories. The `prepare-commit-msg` hook turns the scores into a message. The `commit-msg` hook rejects subjects that don't follow `<prefix>: <description>`.

Signals the classifier uses:

- **Where the file lives.** Test folders and `*.test.*` → `checkpoint`. Markdown and `docs/` → `scribble`. Stylesheets and UI components → `polish`. Notebooks, model files and `ai/` folders → `brainwave`. `experiments/` and `playground/` → `experiment`. CI, Docker and build config → `blueprint`.
- **What the added lines contain.** New routes, MCP tools, CLI commands, functions and classes → `whack`. Null guards, try/catch and timeout handling → `unbreak`. Caching, `Promise.all` and batching → `tune`. ML libraries and model calls → `brainwave`. `className`, `aria-*` and CSS properties → `polish`. Assertions → `checkpoint`.
- **The shape of the change.** Pure renames → `blueprint`. A small edit inside an existing function leans `unbreak`. A large balanced rewrite with no new definitions leans `blueprint`. Comment-only changes → `scribble`.
- **The branch name.** `fix/…`, `perf/…`, `docs/…` and similar nudge the result by 20%.

The description comes from the change itself: the new endpoint or tool name, the function the edit sits in (taken from git's hunk header), the test subject, or the file and folder names. For example: `unbreak: handle missing values in itemCount`, `tune: cache buildReport results`, `blueprint: move payment to src/services`.

### Ambiguous and mixed changes

- **A feature with its own tests and docs** stays a feature. Tests and docs that accompany code count for a third, and they are listed in the body as `- also: add tests for export (checkpoint)`.
- **Close scores** are marked ambiguous, and the editor comments list the alternative messages so you can pick one.
- **Unrelated work in one commit**, such as an ML model and a CSS restyle, is flagged as mixed. The comments group the files by category and show how to unstage a group. Set `WHACKIEST_BLOCK_MIXED=1` to refuse mixed commits.

### Tried on a real repository

`whackiest classify` labels existing commits. On the ScamShield MCP project:

| Original message | wHACKiest suggestion |
| --- | --- |
| Initial ScamShield MVP with 10 MCP tools and fraud detection engine | `whack: add 10 tools` |
| feat: add Express REST API endpoints | `whack: add 3 API endpoints` |
| feat: enable Gemini AI and adaptive hybrid fraud detection | `brainwave: implement ai module with Gemini` |
| feat: add UPI payment demo as MCP App | `whack: add open_upi_payment_demo tool` |
| Fix heading formatting in README.md | `scribble: update README` |

## How the README Generator Works

1. **Reads the problem statement** from `PROBLEM_STATEMENT.md`, another common name, the action input, or a "Problem Statement" section in the existing README.
2. **Scans the repository.** It reads the manifests (`package.json`, `requirements.txt`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `pubspec.yaml`, `pom.xml`), maps dependencies to technologies, and extracts real features: MCP tools with their descriptions, HTTP routes, CLI commands, pages, environment variables, scripts, tests, Docker services, ML metrics, model and dataset files, and tool disclaimers.
3. **Scores eight categories**: ai-ml, fintech, security, web-app, dev-tool, mobile, data and blockchain. The score combines keyword breadth in the problem statement (weighted highest), the docs, the technologies and the file paths. The top category leads, and close runners-up add their sections.
4. **Picks sections for that category.** AI/ML gets Models, Datasets, Training & Inference and Evaluation. Fintech gets Financial Use Case, Transaction Workflow and Security Considerations. Security gets How It Works and Limitations. Web apps get Architecture and an API Reference. Developer tools get Commands and Integrations. Sections with no evidence are left out, except the ones a category needs; those say plainly what is missing.
5. **Merges with the existing README.** Generated sections sit between `whackiest:begin` / `whackiest:end` markers and are refreshed on each run. A section you wrote yourself, such as "Installation", stops the generated "Getting Started" from being added. Anything outside the markers is kept as written. Running the generator twice produces the same file.
6. **Optional Claude overview.** With `ANTHROPIC_API_KEY` set, Claude writes the Overview paragraph from the analysed facts only. The result is cached against a hash of those facts, so the README doesn't change on every push. Without a key, or if the call fails, a factual overview is generated instead.

Try it locally on any project:

```bash
node bin/whackiest.js readme --dir ../your-project            # print
node bin/whackiest.js readme --dir ../your-project --write    # write README.md
node bin/whackiest.js analyze --dir ../your-project           # see the detected facts as JSON
```

`examples/` has READMEs this tool generated for the ScamShield repository and for this repository's test fixtures.

<!-- whackiest:begin commands -->
## Commands

Executable: `whackiest`

| Command | Defined in |
| --- | --- |
| `whackiest hook` | `bin/whackiest.js` |
| `whackiest install` | `bin/whackiest.js` |
| `whackiest uninstall` | `bin/whackiest.js` |
| `whackiest init` | `bin/whackiest.js` |
| `whackiest suggest` | `bin/whackiest.js` |
| `whackiest classify` | `bin/whackiest.js` |
| `whackiest commit` | `bin/whackiest.js` |
| `whackiest readme` | `bin/whackiest.js` |
| `whackiest analyze` | `bin/whackiest.js` |
<!-- whackiest:end commands -->

<!-- whackiest:begin integrations -->
## Integrations

- **GitHub Actions** — CI, wHACKiest README
- **GitHub Action (reusable)** — usable from other repositories with `uses:`
- **pre-commit framework** — hooks listed in .pre-commit-hooks.yaml
<!-- whackiest:end integrations -->

<!-- whackiest:begin tech-stack -->
## Tech Stack

| Area | Technologies |
| --- | --- |
| Languages | JavaScript |
| Protocols & tooling | GitHub Actions |
| Testing | Node.js test runner |
<!-- whackiest:end tech-stack -->

<!-- whackiest:begin usage -->
## Usage

| Command | Runs |
| --- | --- |
| `npm test` | `node --test` |
| `npm run demo:classify` | `node bin/whackiest.js classify HEAD --verbose` |
<!-- whackiest:end usage -->

<!-- whackiest:begin configuration -->
## Configuration

Environment variables read by the code:

| Variable | Type | Example | Used in |
| --- | --- | --- | --- |
| `ANTHROPIC_API_KEY` | secret | — | `src/readme/llm.js` |
| `NO_COLOR` | setting | — | `bin/whackiest.js` |
| `PRE_COMMIT_COMMIT_MSG_SOURCE` | setting | — | `src/hooks.js` |
| `WHACKIEST_BLOCK_MIXED` | setting | — | `src/hooks.js` |
| `WHACKIEST_MODEL` | setting | — | `src/readme/llm.js` |
| `WHACKIEST_SKIP` | setting | — | `src/hooks.js` |
<!-- whackiest:end configuration -->

<!-- whackiest:begin structure -->
## Project Structure

```text
.github/                    # GitHub workflows and templates
  workflows/                # 2 files
bin/                        # Command-line entry points
docs/                       # Documentation
examples/                   # Usage examples
src/                        # Source code
  readme/                   # 7 files
  classifier/               # 3 files
test/                       # Tests
action.yml
package.json
```
<!-- whackiest:end structure -->

<!-- whackiest:begin testing -->
## Testing

4 test files, using Node.js test runner.

```bash
npm test
```
<!-- whackiest:end testing -->

<!-- whackiest:begin license -->
## License

MIT — see [LICENSE](LICENSE).
<!-- whackiest:end license -->

<!-- whackiest:begin footer -->
---

<sub>Sections between `whackiest:begin` / `whackiest:end` markers are regenerated from the code by the wHACKiest README action. Edit outside the markers, or replace a section with your own heading, and your text is kept.</sub>
<!-- whackiest:end footer -->
