import crypto from "node:crypto";

/**
 * Optional: ask Claude to write the Overview paragraph from the analysed facts.
 * Only runs when ANTHROPIC_API_KEY is set. Any failure falls back to the
 * deterministic overview, so the Action never fails because of the API.
 */
export function overviewFacts(facts) {
  return {
    name: facts.name,
    tagline: facts.tagline,
    problemStatement: facts.problem?.text?.slice(0, 3000) ?? null,
    category: facts.categories.primary.label,
    secondaryCategories: facts.categories.secondary.map((s) => s.label),
    languages: facts.languages.slice(0, 4).map((l) => l.name),
    technologies: facts.technologies.map((t) => t.name),
    tools: facts.features.tools.map((t) => ({ name: t.name, description: t.description })),
    routes: facts.features.routes.slice(0, 15).map((r) => `${r.method} ${r.path}`),
    commands: facts.features.commands.map((c) => c.name),
    limitations: facts.disclaimers,
  };
}

export function factsHash(obj) {
  return crypto.createHash("sha256").update(JSON.stringify(obj)).digest("hex").slice(0, 12);
}

export async function llmOverview(facts, { apiKey = process.env.ANTHROPIC_API_KEY, model = process.env.WHACKIEST_MODEL || "claude-sonnet-5-5", fetchImpl = globalThis.fetch } = {}) {
  if (!apiKey || !fetchImpl) return null;
  const input = overviewFacts(facts);
  try {
    const res = await fetchImpl("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        max_tokens: 500,
        system:
          "You write the Overview section of a GitHub README. Use only the facts in the JSON you are given. " +
          "Two short paragraphs: what problem the project addresses and for whom, then what it does and how. " +
          "Plain, specific language. No headings, no bullet lists, no marketing adjectives, no claims beyond the facts.",
        messages: [{ role: "user", content: JSON.stringify(input) }],
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
    return text && !/^#/.test(text) ? text : null;
  } catch {
    return null;
  }
}
