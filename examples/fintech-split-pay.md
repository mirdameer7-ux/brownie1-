<!-- whackiest:begin header -->
# Split Pay

Split bills and settle up with friends.

![category](https://img.shields.io/badge/category-Fintech-6f42c1) ![language](https://img.shields.io/badge/language-JavaScript-0366d6)
<!-- whackiest:end header -->

<!-- whackiest:begin overview -->
## Overview

Split bills and settle up with friends.

Split Pay is a fintech project, written mainly in JavaScript. It exposes 3 HTTP endpoints.
<!-- whackiest:end overview -->

<!-- whackiest:begin problem -->
## Problem Statement

> Students share rent and food bills. Build a payment app where friends split a bill, pay their share by UPI or card, and see a ledger of every transaction in their wallet.

Full statement: [PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md)
<!-- whackiest:end problem -->

<!-- whackiest:begin features -->
## Features

| Method | Path |
| --- | --- |
| POST | `/payments` |
| GET | `/transactions` |
| POST | `/wallet/topup` |
<!-- whackiest:end features -->

<!-- whackiest:begin use-case -->
## Financial Use Case

Students share rent and food bills. Build a payment app where friends split a bill, pay their share by UPI or card, and see a ledger of every transaction in their wallet.

Payment-related endpoints: `POST /payments`, `GET /transactions`, `POST /wallet/topup`

Financial concepts handled in the code: `wallet`, `payment`, `transaction`, `ledger`, `refund`.
<!-- whackiest:end use-case -->

<!-- whackiest:begin transaction-workflow -->
## Transaction Workflow

Code that handles payment or transaction data:

- `src/server.js`
<!-- whackiest:end transaction-workflow -->

<!-- whackiest:begin security-considerations -->
## Security Considerations

- Input validation with Zod.
- Authentication uses JWT.
- `.env` files are git-ignored, so secrets stay out of the repository.
- Secrets are read from environment variables (`STRIPE_SECRET_KEY`); never commit their values.
<!-- whackiest:end security-considerations -->

<!-- whackiest:begin tech-stack -->
## Tech Stack

| Area | Technologies |
| --- | --- |
| Languages | JavaScript |
| Backend | Express |
| Payments | Stripe |
| Security & validation | JWT, Zod |
<!-- whackiest:end tech-stack -->

<!-- whackiest:begin getting-started -->
## Getting Started

**Prerequisites:** Node.js 18+

```bash
npm install
cp .env.example .env
```
<!-- whackiest:end getting-started -->

<!-- whackiest:begin usage -->
## Usage

| Command | Runs |
| --- | --- |
| `npm start` | `node src/server.js` |
| `npm test` | `node --test` |
<!-- whackiest:end usage -->

<!-- whackiest:begin configuration -->
## Configuration

Environment variables read by the code:

| Variable | Type | Example | Used in |
| --- | --- | --- | --- |
| `STRIPE_SECRET_KEY` | secret | — | `.env.example`, `src/server.js` |
<!-- whackiest:end configuration -->

<!-- whackiest:begin structure -->
## Project Structure

```text
src/                        # Source code
package.json
```
<!-- whackiest:end structure -->

<!-- whackiest:begin testing -->
## Testing

0 test files.

```bash
npm test
```
<!-- whackiest:end testing -->

<!-- whackiest:begin footer -->
---

<sub>Sections between `whackiest:begin` / `whackiest:end` markers are regenerated from the code by the wHACKiest README action. Edit outside the markers, or replace a section with your own heading, and your text is kept.</sub>
<!-- whackiest:end footer -->
