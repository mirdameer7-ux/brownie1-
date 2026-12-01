<!-- whackiest:begin header -->
# Crop Disease Detection

Farmers lose harvests because leaf diseases are spotted late.

![category](https://img.shields.io/badge/category-AI%20%2F%20Machine%20Learning-6f42c1) ![language](https://img.shields.io/badge/language-Python-0366d6)
<!-- whackiest:end header -->

<!-- whackiest:begin overview -->
## Overview

Farmers lose harvests because leaf diseases are spotted late.

Crop Disease Detection is an AI / machine learning project with data / analytics aspects, written mainly in Python.
<!-- whackiest:end overview -->

<!-- whackiest:begin problem -->
## Problem Statement

> Farmers lose harvests because leaf diseases are spotted late. Build a machine learning model that predicts the disease from a leaf photo, trained on a labelled dataset, and report its accuracy.

Full statement: [PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md)
<!-- whackiest:end problem -->

<!-- whackiest:begin models -->
## Models

Libraries: scikit-learn.

Model artefacts in the repository:

- `models/forest.pkl`
<!-- whackiest:end models -->

<!-- whackiest:begin datasets -->
## Datasets

- `data/leaves.csv`
<!-- whackiest:end datasets -->

<!-- whackiest:begin training -->
## Training & Inference

| Stage | File |
| --- | --- |
| Training | `train.py` |
| Inference | `predict.py` |
<!-- whackiest:end training -->

<!-- whackiest:begin evaluation -->
## Evaluation

Metrics computed or referenced in the code: `accuracy`, `f1`.
<!-- whackiest:end evaluation -->

<!-- whackiest:begin tech-stack -->
## Tech Stack

| Area | Technologies |
| --- | --- |
| Languages | Python |
| AI / ML | scikit-learn |
| Data | NumPy, pandas |
<!-- whackiest:end tech-stack -->

<!-- whackiest:begin getting-started -->
## Getting Started

**Prerequisites:** Python 3.9+

```bash
pip install -r requirements.txt
```
<!-- whackiest:end getting-started -->

<!-- whackiest:begin usage -->
## Usage

| Command | Runs |
| --- | --- |
| `python train.py` | `python train.py` |
<!-- whackiest:end usage -->

<!-- whackiest:begin structure -->
## Project Structure

```text
data/                       # Data files
models/                     # Models
requirements.txt
```
<!-- whackiest:end structure -->

<!-- whackiest:begin footer -->
---

<sub>Sections between `whackiest:begin` / `whackiest:end` markers are regenerated from the code by the wHACKiest README action. Edit outside the markers, or replace a section with your own heading, and your text is kept.</sub>
<!-- whackiest:end footer -->
