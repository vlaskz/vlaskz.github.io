/** Render markdown with Obsidian wikilinks resolved to HTML. */

import { escapeHtml, renderMarkdown } from "./markdown.js";
import { replaceWikiLinks } from "./obsidian-parse.js";
import {
  buildWikiCatalog,
  extractTargetExcerpt,
  resolveWikiTarget,
} from "./wiki-resolve.js";
import { t } from "./i18n.js";

/**
 * @param {string} source
 * @param {{
 *   notes?: object[],
 *   documents?: object[],
 *   latex?: boolean,
 *   katex?: any,
 * }} [opts]
 */
export function renderMarkdownWithWiki(source, opts = {}) {
  const catalog = buildWikiCatalog(opts.notes || [], opts.documents || []);
  /** @type {{ id: string, html: string }[]} */
  const slots = [];
  const withPlaceholders = replaceWikiLinks(source, (link) => {
    const target = resolveWikiTarget(catalog, link.title);
    const label = escapeHtml(link.alias || link.title || link.block || "link");
    let html;
    if (!target) {
      html = `<span class="wiki-link wiki-link-unresolved" title="${escapeHtml(t("wiki.unresolved"))}">${label}</span>`;
    } else {
      const kind = target.kind || "note";
      const sectionAttr = link.section ? ` data-wiki-section="${escapeHtml(link.section)}"` : "";
      const blockAttr = link.block ? ` data-wiki-block="${escapeHtml(link.block)}"` : "";
      if (link.embed) {
        const excerpt = extractTargetExcerpt(target.body || "", link.section, link.block);
        const inner = renderMarkdown(excerpt.slice(0, 800), {
          latex: Boolean(opts.latex),
          katex: opts.katex,
        });
        html = `<aside class="wiki-embed" data-wiki-kind="${kind}" data-wiki-id="${escapeHtml(target.id)}"${sectionAttr}${blockAttr}><header>${label}</header><div class="markdown-body">${inner}</div></aside>`;
      } else {
        html = `<a href="#wiki/${kind}/${escapeHtml(target.id)}" class="wiki-link" data-wiki-kind="${kind}" data-wiki-id="${escapeHtml(target.id)}"${sectionAttr}${blockAttr}>${label}</a>`;
      }
    }
    const id = `@@WIKI${slots.length}@@`;
    slots.push({ id, html });
    return id;
  });

  let out = renderMarkdown(withPlaceholders, {
    latex: Boolean(opts.latex),
    katex: opts.katex,
  });
  for (const slot of slots) {
    // Placeholder may be HTML-escaped inside paragraphs
    out = out.split(slot.id).join(slot.html);
    out = out.split(escapeHtml(slot.id)).join(slot.html);
  }
  return out;
}
