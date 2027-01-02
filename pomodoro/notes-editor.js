/**
 * Lazy-loaded TipTap notes editor.
 * Stores markdown (compatible with existing notes/sync/export).
 */

import { renderMarkdown } from "./markdown.js";
import {
  restoreWikiLinksAfterTurndown,
  stashEscapedWikiLiterals,
} from "./obsidian-parse.js";
import {
  classifyKatexError,
  findLatexAround,
  getLoadedKatex,
  isDocRangeUsable,
  latexShortcutLabel,
  loadKatex,
  renderTex,
  scanLatexSpans,
  validateTex,
} from "./katex-runtime.js";
import { t } from "./i18n.js";

// esm.sh dedupes ProseMirror deps (jsDelivr +esm can load multiple model copies).
const TIPTAP_CORE = "https://esm.sh/@tiptap/core@2.11.7";
const TIPTAP_STARTER = "https://esm.sh/@tiptap/starter-kit@2.11.7";
const TIPTAP_LINK = "https://esm.sh/@tiptap/extension-link@2.11.7";
const TIPTAP_TASK_LIST = "https://esm.sh/@tiptap/extension-task-list@2.11.7";
const TIPTAP_TASK_ITEM = "https://esm.sh/@tiptap/extension-task-item@2.11.7";
const TIPTAP_PLACEHOLDER = "https://esm.sh/@tiptap/extension-placeholder@2.11.7";
const TIPTAP_TYPOGRAPHY = "https://esm.sh/@tiptap/extension-typography@2.11.7";
const TIPTAP_PM_STATE = "https://esm.sh/@tiptap/pm@2.11.7/state";
const TIPTAP_PM_VIEW = "https://esm.sh/@tiptap/pm@2.11.7/view";
const MARKED = "https://esm.sh/marked@15.0.7";
const TURNDOWN = "https://esm.sh/turndown@7.2.0";

/** @type {Promise<any> | null} */
let loadPromise = null;
/** @type {import('@tiptap/core').Editor | null} */
let editor = null;
let turndownService = null;
let markedParse = null;
let rawMode = false;
let onChangeCb = null;
let mathEnabled = false;
let rawAreaEl = null;
let latexHintEl = null;
let latexErrorEl = null;
let latexChromeRoot = null;

function escapeAttr(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Convert markdown → HTML while preserving $...$ / $$...$$ as TipTap math nodes.
 * Important: placeholders stay inside the markdown stream so marked wraps them in
 * the same <p> as surrounding text. Splitting fragments out orphaned inline math
 * and TipTap dropped `$E=mc^2$` (issue #56).
 * @param {string} md
 * @param {{ enabled?: boolean, parseMarkdown?: (s: string) => string }} [opts]
 */
export function mathMarkdownToHtml(md, opts = {}) {
  const stashed = stashEscapedWikiLiterals(String(md || ""));
  const source = stashed.text;
  const enabled = opts.enabled != null ? Boolean(opts.enabled) : mathEnabled;
  const parseMd =
    opts.parseMarkdown ||
    ((text) => {
      if (!markedParse) return sanitizeEditorHtml(renderMarkdown(text));
      try {
        return sanitizeEditorHtml(String(markedParse(text) || ""));
      } catch {
        return sanitizeEditorHtml(renderMarkdown(text));
      }
    });

  const restoreEscapedWiki = (html) => {
    let out = String(html || "");
    for (const item of stashed.items) {
      const span = `<span data-wiki-escaped="1">${escapeAttr(item.literal)}</span>`;
      out = out.split(item.id).join(span);
    }
    return out;
  };

  if (!enabled) return restoreEscapedWiki(parseMd(source));

  const tokens = [];
  const stash = (tex, display) => {
    const id = `MATHTOKEN${tokens.length}X`;
    tokens.push({ id, tex: String(tex || "").trim(), display: Boolean(display) });
    return id;
  };

  let text = source.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => stash(tex, true));
  text = text.replace(/(^|[^\\$])\$([^\n$]+?)\$(?!\$)/g, (_, pre, tex) => `${pre}${stash(tex, false)}`);

  let html = parseMd(text);
  for (const token of tokens) {
    const replacement = token.display
      ? `<div data-math-block="" data-tex="${escapeAttr(token.tex)}"></div>`
      : `<span data-math-inline="" data-tex="${escapeAttr(token.tex)}"></span>`;
    html = html.split(token.id).join(replacement);
  }
  return restoreEscapedWiki(html);
}

function latexErrorParts(error) {
  const raw = String(error || "").trim();
  const code = classifyKatexError(raw);
  const friendly = t(`latex.error.${code}`);
  return { friendly, raw: raw || null };
}

function latexErrorMessage(error) {
  const { friendly, raw } = latexErrorParts(error);
  if (!raw) return friendly;
  return t("latex.invalid", { error: `${friendly} — ${raw}` });
}

function currentShortcutLabel() {
  const mac = latexShortcutLabel() === "Cmd+Enter";
  return t(mac ? "latex.shortcutMac" : "latex.shortcut");
}

function markMathDom(dom, tex, displayMode, check) {
  const source = String(tex || "");
  if (!check?.ok) {
    const { friendly, raw } = latexErrorParts(check?.error);
    const message = latexErrorMessage(check?.error);
    dom.classList.add("math-invalid");
    dom.setAttribute("title", message);
    dom.setAttribute("aria-label", message);
    dom.setAttribute("data-latex-friendly", friendly);
    if (raw) dom.setAttribute("data-latex-error", raw);
    else dom.removeAttribute("data-latex-error");
    dom.setAttribute("aria-invalid", "true");
    const tag = displayMode ? "pre" : "code";
    dom.innerHTML = `<${tag} class="latex-invalid-source">${escapeAttr(source)}</${tag}>`;
    return;
  }
  dom.classList.remove("math-invalid");
  dom.removeAttribute("aria-invalid");
  const katex = getLoadedKatex();
  const html = katex ? renderTex(source, katex, displayMode) : null;
  if (html) {
    dom.innerHTML = html;
    const label = source;
    dom.setAttribute("title", label);
    dom.setAttribute("aria-label", label);
    return;
  }
  dom.innerHTML = `<code>${escapeAttr(source)}</code>`;
}

function createMathExtensions(Node, InputRule) {
  const makeView = (displayMode) => {
    return ({ node, getPos, editor: ed }) => {
      const dom = document.createElement(displayMode ? "div" : "span");
      dom.className = `math-node ${displayMode ? "math-block" : "math-inline"}`;
      dom.contentEditable = "false";
      let current = node;

      const paint = async () => {
        try {
          const katex = await loadKatex();
          const check = validateTex(current.attrs.tex || "", katex, displayMode);
          markMathDom(dom, current.attrs.tex || "", displayMode, check);
        } catch {
          markMathDom(dom, current.attrs.tex || "", displayMode, {
            ok: false,
            error: t("latex.invalidUnknown"),
          });
        }
      };
      paint();

      const showInvalid = (event) => {
        if (!dom.classList.contains("math-invalid")) return;
        event.preventDefault();
        event.stopPropagation();
        showLatexError(dom);
      };
      dom.addEventListener("mouseenter", (event) => {
        if (!dom.classList.contains("math-invalid")) return;
        showLatexError(dom);
        event.stopPropagation();
      });
      dom.addEventListener("click", async (event) => {
        if (dom.classList.contains("math-invalid") && (event.detail === 0 || event.pointerType === "touch")) {
          showInvalid(event);
        }
        event.preventDefault();
        event.stopPropagation();
        const { uiPrompt } = await import("./ui-dialog.js");
        const next = await uiPrompt({
          title: displayMode ? t("notes.latexBlockTitle") : t("notes.latexInlineTitle"),
          message: t("notes.editTex"),
          label: t("latex.texLabel"),
          defaultValue: current.attrs.tex || "",
        });
        if (next == null || typeof getPos !== "function") return;
        const pos = getPos();
        if (typeof pos !== "number") return;
        ed.chain()
          .focus()
          .command(({ tr }) => {
            tr.setNodeMarkup(pos, undefined, { tex: next });
            return true;
          })
          .run();
      });

      return {
        dom,
        update(updated) {
          if (updated.type.name !== current.type.name) return false;
          current = updated;
          paint();
          return true;
        },
      };
    };
  };

  const convertIfValid = (type, displayMode) => (match) => {
    const tex = String(match[1] || "").trim();
    const katex = getLoadedKatex();
    if (katex && !validateTex(tex, katex, displayMode).ok) return false;
    return { tex };
  };

  const MathInline = Node.create({
    name: "mathInline",
    group: "inline",
    inline: true,
    atom: true,
    selectable: true,
    addAttributes() {
      return { tex: { default: "" } };
    },
    parseHTML() {
      return [{ tag: "span[data-math-inline]", getAttrs: (el) => ({ tex: el.getAttribute("data-tex") || "" }) }];
    },
    renderHTML({ node }) {
      const tex = node.attrs.tex || "";
      // Turndown drops blank nodes before custom rules run, so the tex must be
      // real text content or saving the note would erase the expression.
      return ["span", { "data-math-inline": "", "data-tex": tex }, tex];
    },
    addNodeView() {
      return makeView(false);
    },
    addInputRules() {
      if (!InputRule) return [];
      // Convert `$E=mc^2$` to a math node as soon as the closing $ is typed.
      return [
        new InputRule({
          find: /\$([^\n$]+)\$$/,
          handler: ({ state, range, match }) => {
            const size = state.doc.content.size;
            if (!isDocRangeUsable(range, size)) return null;
            let before = "";
            let after = "";
            try {
              before = range.from > 0 ? state.doc.textBetween(Math.max(0, range.from - 1), range.from) : "";
              const afterPos = Math.min(size, range.to + 1);
              after = range.to < size ? state.doc.textBetween(range.to, afterPos) : "";
            } catch {
              return null;
            }
            // `$$...$$` must stay a display expression, not an inline `$...$` match.
            if (before === "$" || after === "$" || String(match[0] || "").startsWith("$$")) return null;
            const attrs = convertIfValid(this.type, false)(match);
            if (!attrs) return null;
            const node = this.type.create(attrs);
            state.tr.replaceWith(range.from, range.to, node);
          },
        }),
      ];
    },
  });

  const MathBlock = Node.create({
    name: "mathBlock",
    group: "block",
    atom: true,
    selectable: true,
    addAttributes() {
      return { tex: { default: "" } };
    },
    parseHTML() {
      return [{ tag: "div[data-math-block]", getAttrs: (el) => ({ tex: el.getAttribute("data-tex") || "" }) }];
    },
    renderHTML({ node }) {
      const tex = node.attrs.tex || "";
      return ["div", { "data-math-block": "", "data-tex": tex }, tex];
    },
    addNodeView() {
      return makeView(true);
    },
    addInputRules() {
      if (!InputRule) return [];
      return [
        new InputRule({
          find: /\$\$([\s\S]+?)\$\$$/,
          handler: ({ state, range, match }) => {
            if (!isDocRangeUsable(range, state.doc.content.size)) return null;
            const attrs = convertIfValid(this.type, true)(match);
            if (!attrs) return null;
            const node = this.type.create(attrs);
            const $from = state.doc.resolve(range.from);
            if ($from.parent.isTextblock && $from.parent.textContent === match[0]) {
              const from = $from.before();
              const to = $from.after();
              state.tr.replaceWith(from, to, node);
              return;
            }
            state.tr.replaceWith(range.from, range.to, node);
          },
        }),
      ];
    },
  });

  return [MathInline, MathBlock];
}

function textblockPlain(node) {
  let text = "";
  const map = [];
  node.forEach((child, offset) => {
    if (child.isText) {
      const value = child.text || "";
      for (let i = 0; i < value.length; i += 1) {
        map.push(offset + i);
        text += value[i];
      }
      return;
    }
    map.push(offset);
    text += "\ufffc";
  });
  return { text, map };
}

function posFromTextIndex(blockPos, map, index) {
  if (index <= 0) return blockPos + 1;
  if (index >= map.length) return blockPos + 1 + (map.length ? map[map.length - 1] + 1 : 0);
  return blockPos + 1 + map[index];
}

function collectLatexRanges(doc) {
  const ranges = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;
    if (node.type.spec.code) return false;
    const { text, map } = textblockPlain(node);
    for (const span of scanLatexSpans(text)) {
      const from = posFromTextIndex(pos, map, span.start);
      const to = posFromTextIndex(pos, map, span.end);
      ranges.push({ ...span, from, to, blockPos: pos });
    }
    return false;
  });
  return ranges;
}

function convertClosedLatex(state, { onlyAroundSelection = false, allowInvalid = false } = {}) {
  const inlineType = state.schema.nodes.mathInline;
  const blockType = state.schema.nodes.mathBlock;
  if (!inlineType || !blockType) return null;
  const katex = getLoadedKatex();
  const { from, to } = state.selection;
  const ranges = collectLatexRanges(state.doc).filter((span) => span.closed && span.tex);
  const selected = onlyAroundSelection
    ? ranges.filter((span) => span.from <= to && span.to >= from)
    : ranges;
  const targets = selected.length ? selected : onlyAroundSelection ? [] : ranges;
  if (!targets.length) return null;

  let tr = state.tr;
  let changed = false;
  for (const span of [...targets].sort((a, b) => b.from - a.from)) {
    const display = Boolean(span.display);
    if (katex && !allowInvalid && !validateTex(span.tex, katex, display).ok) continue;
    const type = display ? blockType : inlineType;
    const node = type.create({ tex: span.tex });
    const mappedFrom = tr.mapping.map(span.from);
    const mappedTo = tr.mapping.map(span.to);
    if (display) {
      const $from = tr.doc.resolve(mappedFrom);
      if ($from.parent.isTextblock && $from.parent.textContent.trim() === span.raw.trim()) {
        tr = tr.replaceWith($from.before(), $from.after(), node);
        changed = true;
      }
      continue;
    }
    try {
      tr = tr.replaceWith(mappedFrom, mappedTo, node);
      changed = true;
    } catch {
      /* keep the source text if the range cannot accept a math node */
    }
  }
  return changed ? tr : null;
}

function renderLatexAroundCursor() {
  if (!editor || !mathEnabled) return false;
  const { state } = editor;
  const converted = convertClosedLatex(state, { onlyAroundSelection: true, allowInvalid: true });
  if (converted) {
    editor.view.dispatch(converted);
    hideLatexHint();
    return true;
  }

  const { $from } = state.selection;
  if (!$from.parent.isTextblock) return false;
  const { text, map } = textblockPlain($from.parent);
  const cursor = $from.parentOffset;
  let index = 0;
  for (let i = 0; i < map.length; i += 1) {
    if (map[i] >= cursor) {
      index = i;
      break;
    }
    index = i + 1;
  }
  const span = findLatexAround(text, index, index);
  if (!span) return false;
  const blockPos = $from.before();
  const from = posFromTextIndex(blockPos, map, span.start);
  const to = posFromTextIndex(blockPos, map, span.end);
  let raw = span.raw;
  let tex = span.tex;
  if (!span.closed) {
    raw = `${span.raw}${span.display ? "$$" : "$"}`;
    tex = span.tex;
  }
  if (!tex) return false;
  const type = span.display ? state.schema.nodes.mathBlock : state.schema.nodes.mathInline;
  if (!type) return false;
  const node = type.create({ tex });
  let tr = state.tr;
  if (span.display && $from.parent.textContent.trim() === span.raw.trim()) {
    tr = tr.replaceWith($from.before(), $from.after(), node);
  } else {
    tr = tr.replaceWith(from, to, node);
  }
  editor.view.dispatch(tr);
  hideLatexHint();
  return true;
}

function createLatexUxExtension(Extension, Plugin, PluginKey, Decoration, DecorationSet) {
  const key = new PluginKey("latexUx");
  return Extension.create({
    name: "latexUx",
    addKeyboardShortcuts() {
      return {
        "Mod-Enter": () => renderLatexAroundCursor(),
      };
    },
    addProseMirrorPlugins() {
      if (!Plugin || !Decoration || !DecorationSet) return [];
      return [
        new Plugin({
          key,
          state: {
            init: (_, state) => buildLatexDecorations(state.doc, Decoration, DecorationSet),
            apply: (tr, old, _oldState, newState) => {
              if (!tr.docChanged && !tr.getMeta(key)) return old.map(tr.mapping, tr.doc);
              return buildLatexDecorations(newState.doc, Decoration, DecorationSet);
            },
          },
          props: {
            decorations(state) {
              return key.getState(state);
            },
            handleClick(view, _pos, event) {
              const target = event.target;
              if (!(target instanceof Element)) return false;
              const invalid = target.closest(".latex-invalid, .math-invalid");
              if (!invalid) {
                hideLatexError();
                return false;
              }
              showLatexError(invalid);
              return false;
            },
          },
          appendTransaction(transactions, _oldState, newState) {
            if (!mathEnabled) return null;
            if (!transactions.some((tr) => tr.docChanged)) return null;
            if (transactions.some((tr) => tr.getMeta(key))) return null;
            const tr = convertClosedLatex(newState, { allowInvalid: false });
            if (!tr) return null;
            tr.setMeta(key, { convert: true });
            return tr;
          },
          view() {
            return {
              update(view) {
                syncLatexHint(view);
              },
              destroy() {
                hideLatexHint();
                hideLatexError();
              },
            };
          },
        }),
      ];
    },
  });
}

function buildLatexDecorations(doc, Decoration, DecorationSet) {
  const katex = getLoadedKatex();
  const decorations = [];
  if (!katex) return DecorationSet.create(doc, decorations);
  for (const span of collectLatexRanges(doc)) {
    if (!span.tex) continue;
    const check = validateTex(span.tex, katex, span.display);
    if (check.ok) continue;
    const { friendly, raw } = latexErrorParts(check.error);
    decorations.push(
      Decoration.inline(span.from, span.to, {
        class: "latex-invalid",
        title: latexErrorMessage(check.error),
        "data-latex-friendly": friendly,
        "data-latex-error": raw || "",
        "aria-invalid": "true",
      })
    );
  }
  return DecorationSet.create(doc, decorations);
}

function ensureLatexChrome(root) {
  latexChromeRoot = root;
  if (!root) return;
  latexHintEl = root.querySelector(".latex-render-hint");
  if (!latexHintEl) {
    latexHintEl = document.createElement("div");
    latexHintEl.className = "latex-render-hint";
    latexHintEl.hidden = true;
    latexHintEl.setAttribute("role", "status");
    root.appendChild(latexHintEl);
  }
  latexErrorEl = root.querySelector(".latex-error-pop");
  if (!latexErrorEl) {
    latexErrorEl = document.createElement("div");
    latexErrorEl.className = "latex-error-pop";
    latexErrorEl.hidden = true;
    latexErrorEl.setAttribute("role", "tooltip");
    root.appendChild(latexErrorEl);
  }
}

function hideLatexHint() {
  if (latexHintEl) latexHintEl.hidden = true;
}

function hideLatexError() {
  if (latexErrorEl) latexErrorEl.hidden = true;
}

function showLatexError(anchor) {
  if (!latexErrorEl || !latexChromeRoot || !(anchor instanceof Element)) return;
  const friendly =
    anchor.getAttribute("data-latex-friendly") ||
    latexErrorParts(anchor.getAttribute("data-latex-error") || "").friendly ||
    t("latex.error.unknown");
  const raw = String(anchor.getAttribute("data-latex-error") || "").trim();
  latexErrorEl.replaceChildren();
  const primary = document.createElement("div");
  primary.className = "latex-error-primary";
  primary.textContent = friendly;
  latexErrorEl.appendChild(primary);
  if (raw) {
    const detail = document.createElement("div");
    detail.className = "latex-error-detail";
    detail.textContent = raw;
    latexErrorEl.appendChild(detail);
  }
  latexErrorEl.hidden = false;
  const rootRect = latexChromeRoot.getBoundingClientRect();
  const rect = anchor.getBoundingClientRect();
  latexErrorEl.style.left = `${Math.max(8, rect.left - rootRect.left)}px`;
  latexErrorEl.style.top = `${rect.bottom - rootRect.top + latexChromeRoot.scrollTop + 6}px`;
}

function syncLatexHint(view) {
  if (!latexHintEl || !mathEnabled || rawMode) {
    hideLatexHint();
    return;
  }
  const { $from } = view.state.selection;
  if (!$from.parent.isTextblock) {
    hideLatexHint();
    return;
  }
  const { text, map } = textblockPlain($from.parent);
  const cursor = $from.parentOffset;
  let index = 0;
  for (let i = 0; i < map.length; i += 1) {
    if (map[i] >= cursor) {
      index = i;
      break;
    }
    index = i + 1;
  }
  const span = findLatexAround(text, index, index);
  if (!span || !span.raw.includes("$")) {
    hideLatexHint();
    return;
  }
  const katex = getLoadedKatex();
  const validClosed = span.closed && span.tex && katex && validateTex(span.tex, katex, span.display).ok;
  if (validClosed) {
    // appendTransaction should convert; if it is still text, offer the shortcut.
  } else if (span.closed && span.tex && katex && !validateTex(span.tex, katex, span.display).ok) {
    hideLatexHint();
    return;
  } else if (!span.tex) {
    hideLatexHint();
    return;
  }
  const shortcut = currentShortcutLabel();
  latexHintEl.hidden = false;
  latexHintEl.innerHTML = "";
  const textEl = document.createElement("span");
  textEl.textContent = t("latex.renderHint", { shortcut });
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-secondary btn-compact latex-render-hint-btn";
  btn.textContent = t("latex.renderAction");
  btn.addEventListener("mousedown", (event) => event.preventDefault());
  btn.addEventListener("click", (event) => {
    event.preventDefault();
    renderLatexAroundCursor();
  });
  latexHintEl.append(textEl, btn);
}

async function loadDeps() {
  if (loadPromise) return loadPromise;
  loadPromise = Promise.all([
    import(TIPTAP_CORE),
    import(TIPTAP_STARTER),
    import(TIPTAP_LINK),
    import(TIPTAP_TASK_LIST),
    import(TIPTAP_TASK_ITEM),
    import(TIPTAP_PLACEHOLDER),
    import(TIPTAP_TYPOGRAPHY),
    import(MARKED),
    import(TURNDOWN),
    import(TIPTAP_PM_STATE),
    import(TIPTAP_PM_VIEW),
  ]).then(
    ([
      core,
      starter,
      link,
      taskList,
      taskItem,
      placeholder,
      typography,
      markedMod,
      turndownMod,
      pmState,
      pmView,
    ]) => {
      const TurndownService = turndownMod.default || turndownMod.TurndownService;
      turndownService = new TurndownService({
        headingStyle: "atx",
        codeBlockStyle: "fenced",
        bulletListMarker: "-",
        blankReplacement(content, node) {
          if (node.getAttribute?.("data-math-inline") != null) {
            return `$${node.getAttribute("data-tex") || ""}$`;
          }
          if (node.getAttribute?.("data-math-block") != null) {
            return `\n$$\n${node.getAttribute("data-tex") || ""}\n$$\n`;
          }
          return node.isBlock ? "\n\n" : "";
        },
      });
      turndownService.addRule("taskListItems", {
        filter: (node) =>
          node.nodeName === "LI" &&
          node.getAttribute &&
          (node.getAttribute("data-checked") != null ||
            node.classList?.contains("task-list-item")),
        replacement: (content, node) => {
          const checked =
            node.getAttribute("data-checked") === "true" ||
            node.classList?.contains("checked") ||
            node.querySelector?.("input[type=checkbox]:checked");
          return `- [${checked ? "x" : " "}] ${content.trim()}\n`;
        },
      });
      turndownService.addRule("mathBlock", {
        filter: (node) => node.nodeName === "DIV" && node.hasAttribute?.("data-math-block"),
        replacement: (_content, node) => `\n$$\n${node.getAttribute("data-tex") || ""}\n$$\n`,
      });
      turndownService.addRule("mathInline", {
        filter: (node) => node.nodeName === "SPAN" && node.hasAttribute?.("data-math-inline"),
        replacement: (_content, node) => `$${node.getAttribute("data-tex") || ""}$`,
      });
      turndownService.addRule("wikiEscaped", {
        filter: (node) =>
          node.nodeName === "SPAN" && node.getAttribute?.("data-wiki-escaped") != null,
        replacement: (_content, node) => {
          const literal = String(node.textContent || "");
          const embed = literal.startsWith("![[") && literal.endsWith("]]");
          const inner = embed
            ? literal.slice(3, -2)
            : literal.startsWith("[[") && literal.endsWith("]]")
              ? literal.slice(2, -2)
              : literal;
          return `${embed ? "!" : ""}\\[[${inner}]]`;
        },
      });
      turndownService.addRule("noteImage", {
        filter: (node) =>
          node.nodeName === "IMG" ||
          (node.nodeName === "FIGURE" && node.classList?.contains("note-image-wrap")),
        replacement: (_content, node) => {
          const img = node.nodeName === "IMG" ? node : node.querySelector?.("img");
          if (!img) return "";
          const src =
            img.getAttribute("data-note-image") ||
            img.getAttribute("src") ||
            "";
          if (!src || src.startsWith("blob:") || src.startsWith("data:")) {
            const canonical = img.getAttribute("data-note-image") || "";
            if (!canonical) return "";
            return imageMarkdown(canonical, img.getAttribute("alt") || "", img);
          }
          return imageMarkdown(src, img.getAttribute("alt") || "", img);
        },
      });
      markedParse = markedMod.marked?.parse || markedMod.parse || markedMod.marked;
      if (markedMod.marked?.setOptions) {
        markedMod.marked.setOptions({ gfm: true, breaks: false });
      }
      return {
        Editor: core.Editor,
        StarterKit: starter.default || starter.StarterKit,
        Link: link.default || link.Link,
        TaskList: taskList.default || taskList.TaskList,
        TaskItem: taskItem.default || taskItem.TaskItem,
        Placeholder: placeholder.default || placeholder.Placeholder,
        Typography: typography.default || typography.Typography,
        Extension: core.Extension,
        Node: core.Node,
        InputRule: core.InputRule || null,
        Plugin: pmState.Plugin || core.Plugin || null,
        PluginKey: pmState.PluginKey || null,
        Decoration: pmView.Decoration || null,
        DecorationSet: pmView.DecorationSet || null,
      };
    }
  );
  return loadPromise;
}

function htmlToMarkdown(html) {
  if (!turndownService) return "";
  return restoreWikiLinksAfterTurndown(turndownService.turndown(html || "").trim());
}

function sanitizeEditorHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = String(html || "");
  template.content.querySelectorAll("script, iframe, object, embed, link, meta").forEach((el) => el.remove());
  template.content.querySelectorAll("*").forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      const value = String(attr.value || "");
      if (name.startsWith("on") || name === "srcdoc") {
        el.removeAttribute(attr.name);
        return;
      }
      if ((name === "href" || name === "src") && /^\s*javascript:/i.test(value)) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return template.innerHTML;
}

function imageMarkdown(src, alt, img) {
  const safeAlt = String(alt || "").replace(/[[\]]/g, "");
  let md = `![${safeAlt}](${src})`;
  const width = img?.getAttribute?.("width");
  const align = img?.getAttribute?.("data-align") || img?.closest?.("[data-align]")?.getAttribute("data-align");
  const extras = [];
  if (width) extras.push(`width=${width}`);
  if (align && align !== "center") extras.push(`align=${align}`);
  if (extras.length) md += `{${extras.join(" ")}}`;
  return md;
}

function markdownToHtml(md) {
  return mathMarkdownToHtml(md, { enabled: mathEnabled });
}

async function hydrateEditorImages() {
  if (!editor?.view?.dom) return;
  try {
    const { hydrateNoteImages } = await import("./note-images.js");
    await hydrateNoteImages(editor.view.dom);
  } catch (err) {
    console.warn("note image hydrate", err);
  }
}

async function insertStoredImages(files, statusEl) {
  const { storeNoteImageFile, setNoteImageStatus } = await import("./note-images.js");
  for (const file of files) {
    try {
      setNoteImageStatus(statusEl, t("images.uploading"));
      const stored = await storeNoteImageFile(file, {
        onStatus: (msg) => setNoteImageStatus(statusEl, msg),
      });
      editor?.chain().focus().insertContent({
        type: "image",
        attrs: { src: stored.src, alt: stored.alt },
      }).run();
      setNoteImageStatus(statusEl, "");
    } catch (err) {
      const message = err instanceof Error ? err.message : t("images.error");
      setNoteImageStatus(statusEl, message, { error: true });
    }
  }
  emitChange();
  await hydrateEditorImages();
}

function createWikiEscapedExtension(Node) {
  return Node.create({
    name: "wikiEscaped",
    group: "inline",
    inline: true,
    atom: true,
    selectable: true,
    addAttributes() {
      return {
        literal: { default: "[[]]" },
      };
    },
    parseHTML() {
      return [
        {
          tag: "span[data-wiki-escaped]",
          getAttrs: (el) => ({
            literal: el.getAttribute("data-literal") || el.textContent || "[[]]",
          }),
        },
      ];
    },
    renderHTML({ node }) {
      const literal = String(node.attrs.literal || "[[]]");
      return [
        "span",
        { "data-wiki-escaped": "1", "data-literal": literal, class: "wiki-escaped" },
        literal,
      ];
    },
  });
}

function createImageExtension(Node) {
  return Node.create({
    name: "image",
    group: "block",
    atom: true,
    draggable: true,
    selectable: true,
    addAttributes() {
      return {
        src: { default: null },
        alt: { default: null },
        title: { default: null },
        width: { default: null },
        align: { default: "center" },
      };
    },
    parseHTML() {
      return [
        {
          tag: "img[src], img[data-note-image]",
          getAttrs: (el) => ({
            src: el.getAttribute("data-note-image") || el.getAttribute("src"),
            alt: el.getAttribute("alt"),
            title: el.getAttribute("title"),
            width: el.getAttribute("width"),
            align: el.getAttribute("data-align") || "center",
          }),
        },
      ];
    },
    renderHTML({ node }) {
      const attrs = {
        src: node.attrs.src || "",
        alt: node.attrs.alt || "",
        "data-note-image": node.attrs.src || "",
        class: "note-image",
      };
      if (node.attrs.title) attrs.title = node.attrs.title;
      if (node.attrs.width) attrs.width = node.attrs.width;
      if (node.attrs.align) attrs["data-align"] = node.attrs.align;
      return ["img", attrs];
    },
    addNodeView() {
      return ({ node, getPos, editor: ed }) => {
        const wrap = document.createElement("figure");
        wrap.className = "note-image-wrap";
        wrap.contentEditable = "false";
        wrap.dataset.align = node.attrs.align || "center";
        const img = document.createElement("img");
        img.className = "note-image is-loading";
        img.alt = node.attrs.alt || "";
        img.setAttribute("data-note-image", node.attrs.src || "");
        if (node.attrs.width) img.setAttribute("width", String(node.attrs.width));
        wrap.appendChild(img);

        const tools = document.createElement("div");
        tools.className = "note-image-tools";
        tools.hidden = true;
        const mkBtn = (label, title, onClick) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.textContent = label;
          btn.title = title;
          btn.addEventListener("mousedown", (event) => event.preventDefault());
          btn.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            onClick();
          });
          return btn;
        };
        const applyAttrs = (patch) => {
          if (typeof getPos !== "function") return;
          const pos = getPos();
          if (typeof pos !== "number") return;
          ed.chain()
            .command(({ tr }) => {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...patch });
              return true;
            })
            .run();
        };
        tools.append(
          mkBtn("⬅", t("images.alignLeft"), () => applyAttrs({ align: "left" })),
          mkBtn("⬍", t("images.alignCenter"), () => applyAttrs({ align: "center" })),
          mkBtn("➡", t("images.alignRight"), () => applyAttrs({ align: "right" })),
          mkBtn("S", t("images.sizeS"), () => applyAttrs({ width: 240 })),
          mkBtn("M", t("images.sizeM"), () => applyAttrs({ width: 420 })),
          mkBtn("L", t("images.sizeL"), () => applyAttrs({ width: 720 }))
        );
        wrap.appendChild(tools);

        wrap.addEventListener("click", () => {
          tools.hidden = false;
        });

        const paint = async () => {
          try {
            const { resolveNoteImageSrc } = await import("./note-images.js");
            img.src = await resolveNoteImageSrc(node.attrs.src || "");
            img.onload = () => img.classList.remove("is-loading");
            img.onerror = () => {
              img.classList.add("is-error");
              img.alt = t("images.errorLoad");
            };
          } catch {
            img.classList.remove("is-loading");
            img.classList.add("is-error");
            img.alt = t("images.errorLoad");
          }
        };
        paint();

        return {
          dom: wrap,
          update(updated) {
            if (updated.type.name !== "image") return false;
            node = updated;
            wrap.dataset.align = updated.attrs.align || "center";
            img.alt = updated.attrs.alt || "";
            img.setAttribute("data-note-image", updated.attrs.src || "");
            if (updated.attrs.width) {
              img.setAttribute("width", String(updated.attrs.width));
              img.style.width = `${updated.attrs.width}px`;
            } else {
              img.removeAttribute("width");
              img.style.width = "";
            }
            paint();
            return true;
          },
          selectNode() {
            wrap.classList.add("is-selected");
            tools.hidden = false;
          },
          deselectNode() {
            wrap.classList.remove("is-selected");
            tools.hidden = true;
          },
        };
      };
    },
  });
}

function moveBlock(direction) {
  if (!editor) return false;
  const { state, view } = editor;
  const { $from } = state.selection;
  let depth = $from.depth;
  while (depth > 0 && $from.node(depth).isInline) depth -= 1;
  if (depth === 0) return false;
  const pos = $from.before(depth);
  const node = $from.node(depth);
  const parent = $from.node(depth - 1);
  if (!parent) return false;
  const index = $from.index(depth - 1);
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= parent.childCount) return false;

  let tr = state.tr;
  if (direction === "up") {
    const prev = parent.child(targetIndex);
    const prevPos = pos - prev.nodeSize;
    tr = tr.delete(pos, pos + node.nodeSize);
    tr = tr.insert(prevPos, node);
    const mapped = tr.mapping.map(prevPos + 1);
    tr = tr.setSelection(state.selection.constructor.near(tr.doc.resolve(mapped)));
  } else {
    const next = parent.child(targetIndex);
    tr = tr.delete(pos, pos + node.nodeSize);
    const insertAt = tr.mapping.map(pos + next.nodeSize);
    tr = tr.insert(insertAt, node);
    tr = tr.setSelection(state.selection.constructor.near(tr.doc.resolve(insertAt + 1)));
  }
  view.dispatch(tr);
  view.focus();
  return true;
}

function createBlockMoveExtension(Extension) {
  return Extension.create({
    name: "blockMove",
    addKeyboardShortcuts() {
      return {
        "Alt-ArrowUp": () => moveBlock("up"),
        "Alt-ArrowDown": () => moveBlock("down"),
      };
    },
  });
}

function setupDragHandle(root) {
  root.querySelectorAll(".editor-drag-handle").forEach((el) => el.remove());
  const handle = document.createElement("button");
  handle.type = "button";
  handle.className = "editor-drag-handle";
  handle.title = t("notes.dragBlock");
  handle.setAttribute("aria-label", t("notes.dragBlock"));
  handle.innerHTML = "⋮⋮";
  handle.hidden = true;
  root.appendChild(handle);

  let currentBlock = null;
  let dragging = false;

  const findBlock = (clientY) => {
    const blocks = [...root.querySelectorAll(".ProseMirror > *")];
    return (
      blocks.find((el) => {
        const rect = el.getBoundingClientRect();
        return clientY >= rect.top && clientY <= rect.bottom;
      }) || null
    );
  };

  const positionHandle = (block) => {
    if (!block) {
      handle.hidden = true;
      currentBlock = null;
      return;
    }
    currentBlock = block;
    const rootRect = root.getBoundingClientRect();
    const rect = block.getBoundingClientRect();
    handle.hidden = false;
    handle.style.top = `${rect.top - rootRect.top + root.scrollTop + 4}px`;
  };

  root.addEventListener("mousemove", (event) => {
    if (dragging || rawMode) return;
    const block = findBlock(event.clientY);
    if (block) positionHandle(block);
  });

  root.addEventListener("mouseleave", () => {
    if (!dragging) handle.hidden = true;
  });

  handle.addEventListener("pointerdown", (event) => {
    if (!currentBlock || !editor) return;
    event.preventDefault();
    dragging = true;
    handle.classList.add("is-dragging");
    const fromBlock = currentBlock;
    const onMove = (ev) => {
      const over = findBlock(ev.clientY);
      if (over && over !== fromBlock) {
        const blocks = [...root.querySelectorAll(".ProseMirror > *")];
        const from = blocks.indexOf(fromBlock);
        const to = blocks.indexOf(over);
        if (from < 0 || to < 0 || from === to) return;
        // Move via repeated block moves for reliability with ProseMirror positions
        const steps = Math.abs(to - from);
        const dir = to < from ? "up" : "down";
        // Re-select fromBlock each time by y position after moves is hard;
        // use document order index approach through commands:
        for (let i = 0; i < steps; i += 1) {
          // Place caret in original block index adjusted
          const live = [...root.querySelectorAll(".ProseMirror > *")];
          const idx = live.indexOf(fromBlock);
          if (idx < 0) break;
          const targetIdx = dir === "up" ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= live.length) break;
          const pos = editor.view.posAtDOM(live[idx], 0);
          editor.chain().setTextSelection(pos).run();
          moveBlock(dir);
        }
        positionHandle(fromBlock);
      }
    };
    const onUp = () => {
      dragging = false;
      handle.classList.remove("is-dragging");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      emitChange();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  });

  return handle;
}

function emitChange() {
  if (typeof onChangeCb === "function") onChangeCb(getMarkdown());
}

/**
 * @param {{
 *   element: HTMLElement,
 *   toolbar: HTMLElement,
 *   rawToggle: HTMLButtonElement,
 *   rawArea: HTMLTextAreaElement,
 *   initialMarkdown?: string,
 *   onChange?: (md: string) => void,
 *   enableMath?: boolean,
 *   statusEl?: HTMLElement | null,
 * }} opts
 */
export async function mountNotesEditor(opts) {
  const deps = await loadDeps();
  onChangeCb = opts.onChange || null;
  rawMode = false;
  mathEnabled = Boolean(opts.enableMath);
  rawAreaEl = opts.rawArea || null;

  if (editor) {
    editor.destroy();
    editor = null;
  }

  if (mathEnabled) {
    try {
      await loadKatex();
    } catch {
      /* decorations wait until KaTeX is available */
    }
  }

  const extensions = [
    deps.StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      codeBlock: { HTMLAttributes: { class: "editor-code-block" } },
    }),
    deps.Link.configure({
      openOnClick: false,
      autolink: true,
      HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
      validate: (href) => /^https?:\/\//i.test(href),
    }),
    deps.TaskList,
    deps.TaskItem.configure({ nested: true }),
    deps.Placeholder.configure({ placeholder: t("notes.placeholder") }),
    createBlockMoveExtension(deps.Extension),
  ];
  if (deps.Node) {
    extensions.push(createImageExtension(deps.Node));
    extensions.push(createWikiEscapedExtension(deps.Node));
  }
  if (!mathEnabled) {
    extensions.push(deps.Typography);
  }
  if (mathEnabled && deps.Node) {
    extensions.push(...createMathExtensions(deps.Node, deps.InputRule));
    if (deps.Extension && deps.Plugin && deps.PluginKey && deps.Decoration && deps.DecorationSet) {
      extensions.push(
        createLatexUxExtension(deps.Extension, deps.Plugin, deps.PluginKey, deps.Decoration, deps.DecorationSet)
      );
    }
  }

  const initialHtml = markdownToHtml(opts.initialMarkdown || "");

  editor = new deps.Editor({
    element: opts.element,
    extensions,
    content: initialHtml,
    editorProps: {
      attributes: {
        class: "rich-editor ProseMirror",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Editor de nota",
      },
      handlePaste(_view, event) {
        const text = event.clipboardData?.getData("text/plain") || "";
        const files = [];
        if (event.clipboardData?.files?.length) {
          for (const file of event.clipboardData.files) {
            if (String(file.type || "").startsWith("image/")) files.push(file);
          }
        }
        if (!files.length && event.clipboardData?.items) {
          for (const item of event.clipboardData.items) {
            if (item.kind === "file" && String(item.type || "").startsWith("image/")) {
              const file = item.getAsFile();
              if (file) files.push(file);
            }
          }
        }
        if (files.length) {
          event.preventDefault();
          void insertStoredImages(files, opts.statusEl);
          return true;
        }
        const trimmed = text.trim();
        const imageMd = /^!\[([^\]]*)\]\(([^)\s]+)\)(?:\{([^}]*)\})?$/.exec(trimmed);
        if (imageMd) {
          event.preventDefault();
          editor?.commands.insertContent({
            type: "image",
            attrs: { src: imageMd[2], alt: imageMd[1] || t("images.altDefault") },
          });
          void hydrateEditorImages();
          return true;
        }
        if (/^https?:\/\/\S+$/i.test(trimmed)) {
          const looksImage = /\.(png|jpe?g|webp|gif|svg)(\?|#|$)/i.test(trimmed);
          if (looksImage) {
            event.preventDefault();
            editor?.commands.insertContent({
              type: "image",
              attrs: { src: trimmed, alt: t("images.altDefault") },
            });
            void hydrateEditorImages();
            return true;
          }
        }
        const looksMarkdown = /(#|\*\*|`|^\s*[-*] |\[[ xX]\]|!\[[^\]]*\]\()/m.test(text);
        const looksMath = mathEnabled && /\$\$[\s\S]+?\$\$|(^|[^\\$])\$[^\n$]+?\$(?!\$)/m.test(text);
        if (text && (looksMarkdown || looksMath) && !event.clipboardData?.getData("text/html")) {
          event.preventDefault();
          const html = markdownToHtml(text);
          editor?.commands.insertContent(html);
          void hydrateEditorImages();
          return true;
        }
        return false;
      },
      handleDrop(_view, event) {
        const dt = event.dataTransfer;
        const files = [];
        if (dt?.files?.length) {
          for (const file of dt.files) {
            if (String(file.type || "").startsWith("image/")) files.push(file);
          }
        }
        if (!files.length) return false;
        event.preventDefault();
        void insertStoredImages(files, opts.statusEl);
        return true;
      },
    },
    onUpdate: () => {
      if (!rawMode) emitChange();
      syncToolbar(opts.toolbar);
    },
    onSelectionUpdate: () => syncToolbar(opts.toolbar),
  });

  if (opts.toolbar) wireToolbar(opts.toolbar, opts);
  const chromeRoot = opts.element.parentElement || opts.element;
  setupDragHandle(chromeRoot);
  void hydrateEditorImages();
  ensureLatexChrome(chromeRoot);
  if (chromeRoot.dataset.latexWired !== "1") {
    chromeRoot.dataset.latexWired = "1";
    chromeRoot.addEventListener("mouseover", onLatexPointer);
    chromeRoot.addEventListener("click", onLatexPointer);
  }

  if (opts.rawToggle && opts.rawArea) {
    opts.rawToggle.onclick = () => {
      // Capture editor markdown BEFORE flipping rawMode. getMarkdown() reads the
      // textarea once rawMode is true, and that textarea is still empty.
      const nextRaw = !rawMode;
      const editorMarkdown = nextRaw && editor ? htmlToMarkdown(editor.getHTML()) : "";
      rawMode = nextRaw;
      opts.rawToggle.setAttribute("aria-pressed", String(rawMode));
      opts.rawToggle.title = rawMode ? t("notes.viewEditor") : t("notes.toggleMarkdown");
      if (rawMode) {
        opts.rawArea.value = editorMarkdown;
        opts.rawArea.hidden = false;
        opts.element.hidden = true;
        opts.toolbar?.setAttribute("aria-hidden", "true");
        hideLatexHint();
        opts.rawArea.focus();
      } else {
        const md = opts.rawArea.value;
        editor?.commands.setContent(markdownToHtml(md), false);
        opts.rawArea.hidden = true;
        opts.element.hidden = false;
        opts.toolbar?.removeAttribute("aria-hidden");
        emitChange();
        editor?.commands.focus();
        void hydrateEditorImages();
      }
    };

    opts.rawArea.oninput = () => {
      if (rawMode) emitChange();
    };

    opts.rawArea.hidden = true;
  }
  opts.element.hidden = false;
  if (opts.toolbar) syncToolbar(opts.toolbar);
  return editor;
}

function onLatexPointer(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const invalid = target.closest(".latex-invalid, .math-invalid");
  if (!invalid) {
    if (event.type === "click") hideLatexError();
    return;
  }
  showLatexError(invalid);
}

export function destroyNotesEditor() {
  if (editor) {
    editor.destroy();
    editor = null;
  }
  hideLatexHint();
  hideLatexError();
  onChangeCb = null;
  rawAreaEl = null;
}

export function getMarkdown() {
  if (!editor) return "";
  if (rawMode) {
    return rawAreaEl ? rawAreaEl.value : "";
  }
  return htmlToMarkdown(editor.getHTML());
}

export function setMarkdown(md) {
  if (!editor) return;
  if (rawMode) {
    if (rawAreaEl) rawAreaEl.value = md || "";
    return;
  }
  editor.commands.setContent(markdownToHtml(md || ""), false);
  void hydrateEditorImages();
}

export function getNotesEditor() {
  return editor;
}

export function setNotesEditorEditable(on) {
  if (!editor) return;
  editor.setEditable(Boolean(on));
}

export function getEditorLinkHref() {
  if (!editor) return "";
  return editor.getAttributes("link")?.href || "";
}

export function runNotesEditorCommand(cmd) {
  if (!editor || rawMode) return false;
  const chain = editor.chain().focus();
  if (cmd === "bold") chain.toggleBold().run();
  else if (cmd === "italic") chain.toggleItalic().run();
  else if (cmd === "cut") document.execCommand("cut");
  else if (cmd === "copy") document.execCommand("copy");
  else return false;
  emitChange();
  return true;
}

export async function pasteIntoNotesEditor({ plain = false } = {}) {
  if (!editor || rawMode) return false;
  let text = "";
  try {
    text = await navigator.clipboard.readText();
  } catch {
    text = "";
  }
  if (plain || !text) {
    if (!text) {
      try {
        document.execCommand("paste");
        emitChange();
        return true;
      } catch {
        return false;
      }
    }
    editor.chain().focus().insertContent(text).run();
    emitChange();
    return true;
  }
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      if (item.types.includes("text/html")) {
        const html = await (await item.getType("text/html")).text();
        if (html) {
          editor.chain().focus().insertContent(html).run();
          emitChange();
          return true;
        }
      }
    }
  } catch {
    /* fall through to plain text */
  }
  editor.chain().focus().insertContent(text).run();
  emitChange();
  return true;
}

export function transformSelectionToLatex() {
  if (!editor || rawMode) return false;
  const selected = getEditorSelectedText().trim();
  const tex = selected || "E=mc^2";
  if (mathEnabled) {
    editor.chain().focus().insertContent({ type: "mathInline", attrs: { tex } }).run();
  } else {
    editor.chain().focus().insertContent(`$${tex}$`).run();
  }
  emitChange();
  return true;
}

export async function setEditorLinkFromPrompt() {
  if (!editor || rawMode) return false;
  const prev = editor.getAttributes("link").href || "https://";
  const { uiPrompt, uiAlert } = await import("./ui-dialog.js");
  const url = await uiPrompt({
    title: t("notes.link"),
    message: t("notes.linkUrl"),
    label: "URL",
    defaultValue: prev,
  });
  if (url === null) return false;
  if (url === "") {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
  } else if (/^https?:\/\//i.test(url)) {
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  } else {
    await uiAlert({ message: t("notes.linkHttpOnly") });
    return false;
  }
  emitChange();
  return true;
}

export function getEditorSelectedText() {
  if (!editor) return "";
  const { from, to } = editor.state.selection;
  return editor.state.doc.textBetween(from, to, "\n");
}

export function getEditorTextBeforeCursor() {
  if (!editor) return "";
  const { $from } = editor.state.selection;
  return $from.parent.textBetween(0, $from.parentOffset, "\n", "\ufffc");
}

export function insertEditorText(text) {
  if (!editor) return false;
  editor.chain().focus().insertContent(String(text || "")).run();
  return true;
}

export function replaceTextBeforeCursor(charCount, text) {
  if (!editor) return false;
  const count = Math.max(0, Number(charCount) || 0);
  const { from } = editor.state.selection;
  const start = Math.max(1, from - count);
  editor.chain().focus().insertContentAt({ from: start, to: from }, String(text || "")).run();
  return true;
}

function syncToolbar(toolbar) {
  if (!editor || !toolbar) return;
  toolbar.querySelectorAll("[data-command]").forEach((btn) => {
    const cmd = btn.getAttribute("data-command");
    let active = false;
    if (cmd === "bold") active = editor.isActive("bold");
    if (cmd === "italic") active = editor.isActive("italic");
    if (cmd === "strike") active = editor.isActive("strike");
    if (cmd === "code") active = editor.isActive("code");
    if (cmd === "heading1") active = editor.isActive("heading", { level: 1 });
    if (cmd === "heading2") active = editor.isActive("heading", { level: 2 });
    if (cmd === "bulletList") active = editor.isActive("bulletList");
    if (cmd === "orderedList") active = editor.isActive("orderedList");
    if (cmd === "taskList") active = editor.isActive("taskList");
    if (cmd === "blockquote") active = editor.isActive("blockquote");
    if (cmd === "codeBlock") active = editor.isActive("codeBlock");
    if (cmd === "link") active = editor.isActive("link");
    btn.classList.toggle("is-active", Boolean(active));
  });
}

function wireToolbar(toolbar, mountOpts = {}) {
  if (toolbar.dataset.wired === "1") return;
  toolbar.dataset.wired = "1";
  toolbar.addEventListener("mousedown", (event) => {
    const btn = event.target.closest("[data-command]");
    if (btn) event.preventDefault();
  });
  toolbar.addEventListener("click", async (event) => {
    const btn = event.target.closest("[data-command]");
    if (!btn || !editor || rawMode) return;
    const cmd = btn.getAttribute("data-command");
    const chain = editor.chain().focus();
    switch (cmd) {
      case "heading1":
        chain.toggleHeading({ level: 1 }).run();
        break;
      case "heading2":
        chain.toggleHeading({ level: 2 }).run();
        break;
      case "bold":
        chain.toggleBold().run();
        break;
      case "italic":
        chain.toggleItalic().run();
        break;
      case "strike":
        chain.toggleStrike().run();
        break;
      case "code":
        chain.toggleCode().run();
        break;
      case "bulletList":
        chain.toggleBulletList().run();
        break;
      case "orderedList":
        chain.toggleOrderedList().run();
        break;
      case "taskList":
        chain.toggleTaskList().run();
        break;
      case "blockquote":
        chain.toggleBlockquote().run();
        break;
      case "codeBlock":
        chain.toggleCodeBlock().run();
        break;
      case "image": {
        const { uiPrompt, uiAlert } = await import("./ui-dialog.js");
        const choice = await uiPrompt({
          title: t("images.insert"),
          message: t("images.urlMessage"),
          label: "URL",
          defaultValue: "https://",
        });
        if (choice == null) break;
        const url = String(choice).trim();
        if (!url || url === "https://") {
          const input = document.createElement("input");
          input.type = "file";
          input.accept = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml";
          input.onchange = () => {
            const file = input.files?.[0];
            if (file) void insertStoredImages([file], mountOpts.statusEl);
          };
          input.click();
          break;
        }
        if (/^https?:\/\//i.test(url) || /^note-image:\/\//i.test(url)) {
          editor.chain().focus().insertContent({
            type: "image",
            attrs: { src: url, alt: t("images.altDefault") },
          }).run();
          void hydrateEditorImages();
        } else {
          await uiAlert({ message: t("images.errorUrl") });
        }
        break;
      }
      case "link": {
        const prev = editor.getAttributes("link").href || "https://";
        const { uiPrompt, uiAlert } = await import("./ui-dialog.js");
        const url = await uiPrompt({
          title: t("notes.link"),
          message: t("notes.linkUrl"),
          label: "URL",
          defaultValue: prev,
        });
        if (url === null) break;
        if (url === "") {
          editor.chain().focus().extendMarkRange("link").unsetLink().run();
        } else if (/^https?:\/\//i.test(url)) {
          editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
        } else {
          await uiAlert({ message: t("notes.linkHttpOnly") });
        }
        break;
      }
      case "mathInline": {
        if (!mathEnabled) break;
        const { uiPrompt } = await import("./ui-dialog.js");
        const tex = await uiPrompt({
          title: t("notes.latexInline"),
          message: t("latex.inlineExample"),
          label: t("latex.texLabel"),
          defaultValue: "E=mc^2",
        });
        if (!tex) break;
        editor.chain().focus().insertContent({ type: "mathInline", attrs: { tex } }).run();
        break;
      }
      case "mathBlock": {
        if (!mathEnabled) break;
        const { uiPrompt } = await import("./ui-dialog.js");
        const tex = await uiPrompt({
          title: t("notes.latexBlock"),
          message: t("latex.blockExample"),
          label: t("latex.texLabel"),
          defaultValue: "\\int x\\,dx",
        });
        if (!tex) break;
        editor.chain().focus().insertContent({ type: "mathBlock", attrs: { tex } }).run();
        break;
      }
      case "moveUp":
        moveBlock("up");
        break;
      case "moveDown":
        moveBlock("down");
        break;
      default:
        break;
    }
    syncToolbar(toolbar);
    emitChange();
  });
}

export const EDITOR_CDN_ASSETS = [
  TIPTAP_CORE,
  TIPTAP_STARTER,
  TIPTAP_LINK,
  TIPTAP_TASK_LIST,
  TIPTAP_TASK_ITEM,
  TIPTAP_PLACEHOLDER,
  TIPTAP_TYPOGRAPHY,
  TIPTAP_PM_STATE,
  TIPTAP_PM_VIEW,
  MARKED,
  TURNDOWN,
];
