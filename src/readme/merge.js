import { SECTION_SYNONYMS } from "./knowledge.js";

// Generated blocks are wrapped in markers so later runs can refresh them
// without touching anything a person wrote.
export const begin = (id, attrs = "") => `<!-- whackiest:begin ${id}${attrs ? " " + attrs : ""} -->`;
export const end = (id) => `<!-- whackiest:end ${id} -->`;
const BLOCK_RE = /<!-- whackiest:begin ([\w-]+)([^>]*?) -->\n?([\s\S]*?)\n?<!-- whackiest:end \1 -->/g;

export function normaliseTitle(t) {
  return t
    .replace(/<[^>]+>/g, "")
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}️]/gu, "")
    .replace(/[*_`#:]/g, "")
    .replace(/^\s*\d+[.)]\s*/, "")
    .replace(/[^\p{L}\p{N}\s&/-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Which generated section id (if any) a human heading covers. */
export function sectionIdForTitle(title) {
  const n = normaliseTitle(title);
  for (const [id, syns] of Object.entries(SECTION_SYNONYMS)) if (syns.includes(n)) return id;
  return null;
}

/**
 * Split a README into a preamble and top-level (H2) blocks. Managed blocks keep
 * their id; human sections keep their raw text exactly.
 */
export function parseReadme(text) {
  const blocks = [];
  const src = text.replace(/\r\n/g, "\n");
  let last = 0;
  const managed = [];
  for (const m of src.matchAll(BLOCK_RE)) managed.push({ start: m.index, end: m.index + m[0].length, id: m[1], attrs: m[2].trim(), inner: m[3] });

  const pushHuman = (chunk) => {
    if (!chunk.trim()) return;
    // Split on H2 headings outside code fences.
    const lines = chunk.split("\n");
    let cur = [];
    let inFence = false;
    const flush = () => {
      if (cur.join("\n").trim()) blocks.push(humanBlock(cur.join("\n")));
      cur = [];
    };
    for (const line of lines) {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      if (!inFence && /^##\s+\S/.test(line)) flush();
      cur.push(line);
    }
    flush();
  };

  for (const m of managed) {
    pushHuman(src.slice(last, m.start));
    blocks.push({ type: "managed", id: m.id, attrs: m.attrs, raw: src.slice(m.start, m.end), inner: m.inner });
    last = m.end;
  }
  pushHuman(src.slice(last));
  return blocks;
}

function humanBlock(raw) {
  const h = raw.match(/^##\s+(.+)$/m);
  const isSection = h && raw.trimStart().startsWith("##");
  return isSection
    ? { type: "human", title: h[1].trim(), id: sectionIdForTitle(h[1]), raw: raw.replace(/\n+$/, "") }
    : { type: "preamble", raw: raw.replace(/\n+$/, "") };
}

export function renderManaged(id, content, attrs = "") {
  return `${begin(id, attrs)}\n${content.trim()}\n${end(id)}`;
}

/**
 * Merge generated sections into an existing README.
 * - managed blocks with the same id are refreshed in place;
 * - human sections that already cover a topic are kept, and the generated one is skipped;
 * - human content the generator knows nothing about is kept where it is;
 * - new sections are inserted after the closest preceding section in plan order.
 * Returns { text, kept: [titles], added: [ids], refreshed: [ids] }
 */
export function mergeReadme(existing, header, sections, footer, { mode = "merge", order } = {}) {
  const report = { kept: [], added: [], refreshed: [], removed: [] };
  const blocks = existing ? parseReadme(existing) : [];
  const genIds = sections.map((s) => s.id);

  if (mode === "replace") {
    const keepBlocks = blocks.filter((b) => b.type === "human" && /whackiest:keep/.test(b.raw));
    const parts = [renderManaged("header", header), ...sections.map((s) => renderManaged(s.id, s.markdown, s.attrs)), ...keepBlocks.map((b) => b.raw), renderManaged("footer", footer)];
    keepBlocks.forEach((b) => report.kept.push(b.title));
    report.added = genIds;
    return { text: parts.join("\n\n") + "\n", ...report };
  }

  const out = [];
  const hasHumanH1 = blocks.some((b) => b.type === "preamble" && /^#\s+\S/m.test(b.raw));
  const covered = new Set(blocks.filter((b) => b.type === "human" && b.id).map((b) => b.id));
  // "architecture" and "how-it-works" describe the same thing.
  if (covered.has("architecture")) covered.add("how-it-works");
  if (covered.has("how-it-works")) covered.add("architecture");
  const byId = new Map(sections.map((s) => [s.id, s]));
  const placed = new Set();

  // Walk existing blocks in order, refreshing managed ones.
  if (!blocks.some((b) => b.type === "managed" && b.id === "header") && !hasHumanH1) {
    out.push({ id: "header", text: renderManaged("header", header) });
  }
  for (const b of blocks) {
    if (b.type === "managed") {
      if (b.id === "header") {
        out.push({ id: "header", text: hasHumanH1 ? b.raw : renderManaged("header", header) });
        continue;
      }
      if (b.id === "footer") continue;
      const s = byId.get(b.id);
      if (!s || covered.has(b.id)) {
        report.removed.push(b.id);
        continue; // evidence gone, or a human now owns this topic
      }
      const keepOld = s.reuseIf && b.attrs.includes(s.reuseIf);
      out.push({ id: b.id, text: keepOld ? b.raw : renderManaged(b.id, s.markdown, s.attrs) });
      placed.add(b.id);
      report.refreshed.push(b.id);
    } else if (b.type === "human") {
      out.push({ id: b.id ? `human:${b.id}` : null, humanId: b.id, text: b.raw });
      report.kept.push(b.title);
    } else {
      out.push({ id: "preamble", text: b.raw });
    }
  }

  // Insert missing generated sections, anchored on the full section order so
  // they land next to related sections a person wrote (e.g. after "The Problem").
  const seq = order?.length ? [...new Set([...order, ...genIds])] : genIds;
  const has = (id) => (o) => o.id === id || o.humanId === id || (id === "architecture" && o.humanId === "how-it-works") || (id === "how-it-works" && o.humanId === "architecture");
  for (const s of sections) {
    if (placed.has(s.id) || covered.has(s.id)) continue;
    const i = seq.indexOf(s.id);
    let at = -1;
    if (i === 0) at = findLastIndex(out, (o) => o.id === "header" || o.id === "preamble" && out.indexOf(o) === 0);
    for (let j = i - 1; j >= 0 && at < 0; j--) at = findLastIndex(out, has(seq[j]));
    // Unrecognised human sections stay attached to the section before them.
    if (at >= 0) while (at + 1 < out.length && out[at + 1].id === null) at++;
    if (at < 0) {
      for (let j = i + 1; j < seq.length && at < 0; j++) {
        const k = out.findIndex(has(seq[j]));
        if (k >= 0) at = k - 1;
      }
    }
    if (at < 0) at = findLastIndex(out, (o) => o.id === "header" || o.id === "preamble");
    out.splice(at + 1, 0, { id: s.id, text: renderManaged(s.id, s.markdown, s.attrs) });
    placed.add(s.id);
    report.added.push(s.id);
  }
  out.push({ id: "footer", text: renderManaged("footer", footer) });
  return { text: out.map((o) => o.text.trim()).join("\n\n") + "\n", ...report };
}

function findLastIndex(arr, fn) {
  for (let i = arr.length - 1; i >= 0; i--) if (fn(arr[i])) return i;
  return -1;
}
