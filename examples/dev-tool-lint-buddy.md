<!-- whackiest:begin header -->
# Lint Buddy

Developers forget to run checks.

![category](https://img.shields.io/badge/category-Developer%20Tool-6f42c1) ![language](https://img.shields.io/badge/language-JavaScript-0366d6)
<!-- whackiest:end header -->

<!-- whackiest:begin overview -->
## Overview

Developers forget to run checks.

Lint Buddy is a developer tool project, written mainly in JavaScript. It exposes 2 CLI commands.
<!-- whackiest:end overview -->

<!-- whackiest:begin problem -->
## Problem Statement

> Developers forget to run checks. Build a command-line tool that runs project checks before a git commit and integrates with GitHub workflows.

Full statement: [PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md)
<!-- whackiest:end problem -->

<!-- whackiest:begin getting-started -->
## Getting Started

**Prerequisites:** Node.js 18+

```bash
npm install
```
<!-- whackiest:end getting-started -->

<!-- whackiest:begin commands -->
## Commands

Executable: `lint-buddy`

| Command | Defined in |
| --- | --- |
| `lint-buddy check` | `bin/cli.js` |
| `lint-buddy init` | `bin/cli.js` |
<!-- whackiest:end commands -->

<!-- whackiest:begin integrations -->
## Integrations

- **GitHub Actions** — CI
<!-- whackiest:end integrations -->

<!-- whackiest:begin tech-stack -->
## Tech Stack

| Area | Technologies |
| --- | --- |
| Languages | JavaScript |
| Protocols & tooling | Commander.js, GitHub Actions |
<!-- whackiest:end tech-stack -->

<!-- whackiest:begin structure -->
## Project Structure

```text
.github/                    # GitHub workflows and templates
  workflows/                # 1 files
bin/                        # Command-line entry points
package.json
```
<!-- whackiest:end structure -->

<!-- whackiest:begin footer -->
---

<sub>Sections between `whackiest:begin` / `whackiest:end` markers are regenerated from the code by the wHACKiest README action. Edit outside the markers, or replace a section with your own heading, and your text is kept.</sub>
<!-- whackiest:end footer -->
