import fs from "node:fs";
import path from "node:path";
import { analyzeRepo } from "./analyze.js";
import { SECTIONS, sectionPlan } from "./sections.js";
import { mergeReadme, parseReadme } from "./merge.js";
import { llmOverview, overviewFacts, factsHash } from "./llm.js";

function badge(label, message, color) {
  const enc = (s) => encodeURIComponent(String(s).replace(/-/g, "--").replace(/_/g, "__"));
  return `![${label}](https://img.shields.io/badge/${enc(label)}-${enc(message)}-${color})`;
}

function renderHeader(facts) {
  const lines = [`# ${facts.name}`];
  if (facts.tagline) lines.push("", facts.tagline);
  const badges = [badge("category", facts.categories.primary.label, "6f42c1")];
  for (const l of facts.languages.slice(0, 2)) badges.push(badge("language", l.name, "0366d6"));
  if (facts.license) badges.push(badge("license", facts.license.name, "2ea44f"));
  lines.push("", badges.join(" "));
  return lines.join("\n");
}

function renderFooter() {
  return "---\n\n<sub>Sections between `whackiest:begin` / `whackiest:end` markers are regenerated from the code by the wHACKiest README action. Edit outside the markers, or replace a section with your own heading, and your text is kept.</sub>";
}

/**
 * Analyse a repository and produce README text.
 * @returns {Promise<{ text, facts, plan, report }>}
 */
export async function generateReadme(root, options = {}) {
  const readmePath = path.resolve(root, options.readmePath ?? "README.md");
  const existing = fs.existsSync(readmePath) ? fs.readFileSync(readmePath, "utf8").replace(/^﻿/, "") : "";
  const facts = analyzeRepo(root, options);
  facts.categories.all = [facts.categories.primary.id, ...facts.categories.secondary.map((s) => s.id)];

  // Overview: reuse an earlier AI-written overview if the facts have not changed.
  const ofHash = factsHash(overviewFacts(facts));
  const ctx = { llmOverview: null };
  const prevOverview = existing ? parseReadme(existing).find((b) => b.type === "managed" && b.id === "overview") : null;
  const prevAi = prevOverview && /\bai\b/.test(prevOverview.attrs) && prevOverview.attrs.includes(`facts=${ofHash}`);
  if (!prevAi && options.useLlm !== false) ctx.llmOverview = await llmOverview(facts, options.llm ?? {});

  let plan = sectionPlan(facts);
  if (plan.includes("how-it-works")) plan = plan.filter((id) => id !== "architecture");
  const sections = [];
  for (const id of plan) {
    const s = SECTIONS[id]?.(facts, ctx);
    if (!s || !s.body?.trim()) continue;
    const entry = { id, markdown: `## ${s.title}\n\n${s.body}` };
    if (id === "overview") {
      if (ctx.llmOverview) entry.attrs = `ai facts=${ofHash}`;
      else if (prevAi) {
        entry.attrs = `ai facts=${ofHash}`;
        entry.reuseIf = `facts=${ofHash}`;
      }
    }
    sections.push(entry);
  }

  const order = ["overview", "problem", ...plan.slice(1).filter((id) => id !== "problem")];
  const merged = mergeReadme(existing, renderHeader(facts), sections, renderFooter(), { mode: options.mode ?? "merge", order });
  return { text: merged.text, facts, plan: sections.map((s) => s.id), report: merged, readmePath, changed: merged.text !== existing };
}
