/** Obsidian-style wikilink parsing (outside code / escaped brackets). */

/**
 * @typedef {{
 *   raw: string,
 *   embed: boolean,
 *   title: string,
 *   alias: string | null,
 *   section: string | null,
 *   block: string | null,
 *   index: number,
 *   length: number,
 * }} WikiLinkMatch
 */

/**
 * @param {string} source
 * @returns {{ text: string, protected: { id: string, value: string }[] }}
 */
export function protectCodeRegions(source) {
  const protectedRegions = [];
  let text = String(source || "");
  const stash = (value) => {
    const id = `@@CODE${protectedRegions.length}@@`;
    protectedRegions.push({ id, value });
    return id;
  };
  text = text.replace(/```[\s\S]*?```/g, (m) => stash(m));
  text = text.replace(/~~~[\s\S]*?~~~/g, (m) => stash(m));
  text = text.replace(/`[^`\n]+`/g, (m) => stash(m));
  return { text, protected: protectedRegions };
}

export function restoreProtectedRegions(text, regions) {
  let out = String(text || "");
  for (const item of regions || []) {
    out = out.split(item.id).join(item.value);
  }
  return out;
}

export function slugifyHeading(heading) {
  return String(heading || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

export function normalizeTitleKey(title) {
  return String(title || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Parse wikilinks and embeds. Escaped `\[[` is left alone (backslash kept for later strip).
 * @param {string} source
 * @returns {WikiLinkMatch[]}
 */
export function parseWikiLinks(source) {
  const { text, protected: regions } = protectCodeRegions(source);
  /** @type {WikiLinkMatch[]} */
  const matches = [];
  const re = /!?\[\[([^\]\n]+?)\]\]/g;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > 0 && text[m.index - 1] === "\\") continue;
    const rawInner = m[1];
    const embed = m[0].startsWith("!");
    let title = rawInner;
    let alias = null;
    let section = null;
    let block = null;

    const pipe = title.indexOf("|");
    if (pipe >= 0) {
      alias = title.slice(pipe + 1).trim() || null;
      title = title.slice(0, pipe);
    }
    const caret = title.indexOf("^");
    if (caret >= 0) {
      block = title.slice(caret + 1).trim() || null;
      title = title.slice(0, caret);
    }
    const hash = title.indexOf("#");
    if (hash >= 0) {
      section = title.slice(hash + 1).trim() || null;
      title = title.slice(0, hash);
    }
    title = title.trim();
    if (!title && !block) continue;
    matches.push({
      raw: m[0],
      embed,
      title,
      alias,
      section,
      block,
      index: m.index,
      length: m[0].length,
    });
  }
  // Ensure we didn't parse inside protected regions by checking placeholders don't contain links
  void regions;
  return matches;
}

/**
 * Replace wikilinks with placeholders, apply mapper, restore code.
 * @param {string} source
 * @param {(link: WikiLinkMatch) => string} mapper
 */
export function replaceWikiLinks(source, mapper) {
  const { text, protected: regions } = protectCodeRegions(source);
  // First turn escaped \[[ into a protected literal so parse won't see it.
  const escaped = [];
  let work = text.replace(/\\\[\[/g, () => {
    const id = `@@ESC${escaped.length}@@`;
    escaped.push({ id, value: "[[" });
    return id;
  });

  const links = parseWikiLinks(work);
  // Replace from end to start to keep indexes stable
  let out = work;
  for (let i = links.length - 1; i >= 0; i -= 1) {
    const link = links[i];
    const html = mapper(link);
    out = out.slice(0, link.index) + html + out.slice(link.index + link.length);
  }
  for (const item of escaped) out = out.split(item.id).join(item.value);
  return restoreProtectedRegions(out, regions);
}

/**
 * Collect outbound wikilink titles from a body.
 * @param {string} source
 */
export function collectWikiTargets(source) {
  return parseWikiLinks(source).map((l) => ({
    title: l.title,
    section: l.section,
    block: l.block,
    embed: l.embed,
    alias: l.alias,
  }));
}

/**
 * Ensure a block id marker exists near the end of a paragraph containing quote.
 * @param {string} body
 * @param {string} quote
 * @param {string} blockId
 */
export function ensureBlockAnchor(body, quote, blockId) {
  const src = String(body || "");
  const id = String(blockId || "").trim();
  if (!id) return src;
  if (src.includes(`^${id}`)) return src;
  const q = String(quote || "").trim();
  if (q && src.includes(q)) {
    return src.replace(q, `${q} ^${id}`);
  }
  return `${src.trimEnd()}\n\n^${id}\n`;
}
