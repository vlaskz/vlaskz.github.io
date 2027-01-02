/** Dados panel: bulk export/import grouped by user intent, not by format. */

import { t } from "./i18n.js";
import { parseImportText } from "./session-io.js";
import { importObsidianZip, readMarkdownFile } from "./documents-vault.js";

export const EXPORT_GROUPS = [
  {
    id: "notes",
    titleKey: "dados.group.notes",
    defaultFormat: "markdown",
    formats: [
      { id: "markdown", labelKey: "dados.fmt.markdown", descKey: "dados.fmt.markdownDesc" },
      { id: "csv", labelKey: "dados.fmt.csv", descKey: "dados.fmt.csvNotesDesc" },
      { id: "pdf", labelKey: "dados.fmt.pdf", descKey: "dados.fmt.pdfDesc" },
      { id: "odt", labelKey: "dados.fmt.odt", descKey: "dados.fmt.odtNotesDesc" },
      { id: "json", labelKey: "dados.fmt.json", descKey: "dados.fmt.jsonNotesDesc" },
    ],
  },
  {
    id: "docs",
    titleKey: "dados.group.docs",
    defaultFormat: "markdown",
    formats: [
      { id: "markdown", labelKey: "dados.fmt.markdown", descKey: "dados.fmt.markdownDesc" },
      { id: "pdf", labelKey: "dados.fmt.pdf", descKey: "dados.fmt.pdfDocsDesc" },
      { id: "odt", labelKey: "dados.fmt.odt", descKey: "dados.fmt.odtDocsDesc" },
    ],
  },
  {
    id: "sessions",
    titleKey: "dados.group.sessions",
    defaultFormat: "csv",
    formats: [
      { id: "csv", labelKey: "dados.fmt.csv", descKey: "dados.fmt.csvSessionsDesc" },
      { id: "json", labelKey: "dados.fmt.json", descKey: "dados.fmt.jsonSessionsDesc" },
      { id: "xlsx", labelKey: "dados.fmt.xlsx", descKey: "dados.fmt.xlsxSessionsDesc" },
      { id: "agenda", labelKey: "dados.fmt.agenda", descKey: "dados.fmt.agendaDesc" },
    ],
  },
  {
    id: "backup",
    titleKey: "dados.group.backup",
    defaultFormat: "json",
    formats: [
      { id: "json", labelKey: "dados.fmt.json", descKey: "dados.fmt.jsonBackupDesc" },
      { id: "xlsx", labelKey: "dados.fmt.xlsx", descKey: "dados.fmt.xlsxBackupDesc" },
    ],
  },
];

export function defaultFormatFor(groupId) {
  return EXPORT_GROUPS.find((g) => g.id === groupId)?.defaultFormat || "json";
}

export function formatMeta(groupId, formatId) {
  const group = EXPORT_GROUPS.find((g) => g.id === groupId);
  return group?.formats.find((f) => f.id === formatId) || group?.formats[0] || null;
}

function idsOf(rows) {
  return new Set((rows || []).map((row) => row && row.id).filter(Boolean));
}

export function countDuplicates(incoming, existing) {
  const have = idsOf(existing);
  let duplicates = 0;
  let fresh = 0;
  for (const row of incoming || []) {
    if (!row || !row.id) continue;
    if (have.has(row.id)) duplicates += 1;
    else fresh += 1;
  }
  return { duplicates, fresh, total: duplicates + fresh };
}

export function summarizeImport(parsed, existing = {}) {
  const sessions = countDuplicates(parsed.sessions, existing.sessions);
  const notes = countDuplicates(parsed.notes, existing.notes);
  const timers = countDuplicates(parsed.timers, existing.timers);
  const documents = countDuplicates(parsed.documents, existing.documents);
  const scheduled = countDuplicates(parsed.scheduled, existing.scheduled);
  return {
    sessions,
    notes,
    timers,
    documents,
    scheduled,
    duplicates:
      sessions.duplicates + notes.duplicates + timers.duplicates + documents.duplicates + scheduled.duplicates,
    total: sessions.total + notes.total + timers.total + documents.total + scheduled.total,
  };
}

function emptyParsed(source) {
  return {
    sessions: [],
    notes: [],
    timers: [],
    documents: [],
    scheduled: [],
    settings: null,
    source,
  };
}

function noteFromMarkdown(parsed) {
  const now = new Date().toISOString();
  return {
    id: parsed.id || `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    sessionId: null,
    timerId: parsed.timerId || null,
    title: parsed.title,
    body: parsed.body,
    links: [],
    pinned: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

function documentFromMarkdown(parsed) {
  const now = new Date().toISOString();
  return {
    id: parsed.id || `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    title: parsed.title,
    body: parsed.body,
    filename: parsed.filename || null,
    timerId: parsed.timerId || null,
    scheduledId: null,
    sessionId: null,
    links: [],
    annotations: [],
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

export function humanImportError(err) {
  const raw = err instanceof Error ? err.message : String(err || "");
  if (!raw) return t("dados.err.read");
  if (/jszip|zip|corrupt|invalid signature/i.test(raw)) return t("dados.err.zip");
  if (/failed to fetch|networkerror|load/i.test(raw) && /cdn|sheetjs|jszip/i.test(raw)) {
    return t("dados.err.offlineLib");
  }
  return raw;
}

/**
 * @param {File} file
 */
export async function parseImportFile(file) {
  if (!file) throw new Error(t("dados.err.read"));
  const name = String(file.name || "").toLowerCase();
  const type = String(file.type || "").toLowerCase();

  if (name.endsWith(".zip") || type.includes("zip")) {
    const entries = await importObsidianZip(file);
    const parsed = emptyParsed("obsidian-zip");
    for (const entry of entries) {
      const pathName = String(entry.filename || "");
      if (pathName.replace(/\\/g, "/").startsWith("notes/")) parsed.notes.push(noteFromMarkdown(entry));
      else parsed.documents.push(documentFromMarkdown(entry));
    }
    if (!parsed.notes.length && !parsed.documents.length) {
      throw new Error(t("dados.err.zipEmpty"));
    }
    return parsed;
  }

  if (name.endsWith(".md") || name.endsWith(".markdown") || type.includes("markdown")) {
    const md = await readMarkdownFile(file);
    const parsed = emptyParsed("markdown");
    const raw = `${md.body || ""}`;
    if (/pomodoro-export:\s*1/.test(raw) || md.id) parsed.documents.push(documentFromMarkdown(md));
    else parsed.notes.push(noteFromMarkdown(md));
    return parsed;
  }

  if (name.endsWith(".json") || name.endsWith(".csv") || name.endsWith(".txt") || type.includes("json") || type.includes("csv") || type.includes("text")) {
    const text = await file.text();
    const base = parseImportText(text);
    return {
      sessions: base.sessions || [],
      notes: base.notes || [],
      timers: base.timers || [],
      documents: base.documents || [],
      scheduled: base.scheduled || [],
      settings: base.settings || null,
      source: base.source,
    };
  }

  throw new Error(t("dados.err.unknown"));
}

function qs(root, sel) {
  return root.querySelector(sel);
}

/**
 * @param {{
 *   modal: HTMLElement,
 *   getExisting: () => object,
 *   onExport: (groupId: string, formatId: string, opts: { includeSettings: boolean }) => Promise<void>,
 *   onImport: (parsed: object, mode: 'merge' | 'replace', opts: { applySettings: boolean }) => Promise<void>,
 *   onClose: () => void,
 *   showToast: (msg: string, opts?: object) => void,
 * }} opts
 */
export function bindDadosPanel(opts) {
  const modal = opts.modal;
  const card = qs(modal, ".dados-card");
  const closeBtn = qs(modal, "#dados-close");
  const tabExport = qs(modal, "#dados-tab-export");
  const tabImport = qs(modal, "#dados-tab-import");
  const paneExport = qs(modal, "#dados-export-pane");
  const paneImport = qs(modal, "#dados-import-pane");
  const groupsHost = qs(modal, "#dados-groups");
  const includeSettings = qs(modal, "#dados-include-settings");
  const drop = qs(modal, "#dados-drop");
  const fileInput = qs(modal, "#dados-file");
  const chooseBtn = qs(modal, "#dados-choose");
  const errorEl = qs(modal, "#dados-error");
  const preview = qs(modal, "#dados-preview");
  const previewText = qs(modal, "#dados-preview-text");
  const applySettings = qs(modal, "#dados-apply-settings");
  const mergeBtn = qs(modal, "#dados-merge");
  const replaceBtn = qs(modal, "#dados-replace");

  /** @type {Record<string, string>} */
  const selected = {};
  for (const group of EXPORT_GROUPS) selected[group.id] = group.defaultFormat;
  let pending = null;
  let lastFocus = null;

  function setError(message) {
    if (!message) {
      errorEl.hidden = true;
      errorEl.textContent = "";
      return;
    }
    errorEl.hidden = false;
    errorEl.textContent = message;
  }

  function renderGroups() {
    groupsHost.innerHTML = EXPORT_GROUPS.map((group) => {
      const formatId = selected[group.id];
      const meta = formatMeta(group.id, formatId);
      const chips = group.formats
        .map((fmt) => {
          const checked = fmt.id === formatId;
          return `<button type="button" class="dados-chip${checked ? " is-active" : ""}" role="radio" aria-checked="${checked}" data-group="${group.id}" data-format="${fmt.id}">${t(fmt.labelKey)}</button>`;
        })
        .join("");
      return `<section class="dados-group" data-group="${group.id}">
        <div class="dados-group-head">
          <h3>${t(group.titleKey)}</h3>
          <button type="button" class="btn btn-primary btn-compact" data-export-group="${group.id}">${t("dados.exportGroup")}</button>
        </div>
        <div class="dados-formats" role="radiogroup" aria-label="${t("dados.format")}">${chips}</div>
        <p class="dados-format-desc">${meta ? t(meta.descKey) : ""}</p>
      </section>`;
    }).join("");
  }

  function setTab(which) {
    const exportOn = which !== "import";
    tabExport.classList.toggle("is-active", exportOn);
    tabImport.classList.toggle("is-active", !exportOn);
    tabExport.setAttribute("aria-selected", String(exportOn));
    tabImport.setAttribute("aria-selected", String(!exportOn));
    paneExport.hidden = !exportOn;
    paneImport.hidden = exportOn;
    (exportOn ? tabExport : tabImport).focus();
  }

  function resetImport() {
    pending = null;
    fileInput.value = "";
    preview.hidden = true;
    previewText.textContent = "";
    applySettings.checked = false;
    applySettings.disabled = true;
    setError("");
    drop.classList.remove("is-over");
  }

  function previewCopy(parsed, summary) {
    const parts = [];
    if (summary.sessions.total) parts.push(t("dados.count.sessions", { count: summary.sessions.total }));
    if (summary.notes.total) parts.push(t("dados.count.notes", { count: summary.notes.total }));
    if (summary.timers.total) parts.push(t("dados.count.timers", { count: summary.timers.total }));
    if (summary.documents.total) parts.push(t("dados.count.docs", { count: summary.documents.total }));
    if (summary.scheduled.total) parts.push(t("dados.count.agenda", { count: summary.scheduled.total }));
    const counts = parts.join(" · ") || t("dados.count.empty");
    const dup = t("dados.duplicates", { count: summary.duplicates });
    return `${counts}. ${dup}`;
  }

  async function ingestFile(file) {
    setError("");
    preview.hidden = true;
    pending = null;
    try {
      const parsed = await parseImportFile(file);
      pending = parsed;
      const summary = summarizeImport(parsed, opts.getExisting());
      previewText.textContent = previewCopy(parsed, summary);
      applySettings.disabled = !parsed.settings;
      applySettings.checked = Boolean(parsed.settings);
      preview.hidden = false;
    } catch (err) {
      setError(humanImportError(err));
      opts.showToast(humanImportError(err), { tone: "error" });
    }
  }

  function focusables() {
    return [...card.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')].filter(
      (el) => !el.hidden && el.getAttribute("aria-hidden") !== "true" && !el.disabled && el.offsetParent !== null
    );
  }

  function open() {
    lastFocus = document.activeElement;
    renderGroups();
    resetImport();
    setTab("export");
    modal.hidden = false;
    closeBtn.focus();
  }

  function close() {
    modal.hidden = true;
    resetImport();
    opts.onClose();
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  groupsHost.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const chip = target.closest("[data-format]");
    if (chip instanceof HTMLElement) {
      selected[chip.dataset.group] = chip.dataset.format;
      renderGroups();
      const next = groupsHost.querySelector(`[data-group="${chip.dataset.group}"][data-format="${chip.dataset.format}"]`);
      if (next instanceof HTMLElement) next.focus();
      return;
    }
    const exportBtn = target.closest("[data-export-group]");
    if (exportBtn instanceof HTMLElement) {
      const groupId = exportBtn.dataset.exportGroup;
      void opts
        .onExport(groupId, selected[groupId], { includeSettings: includeSettings.checked })
        .catch((err) => opts.showToast(humanImportError(err), { tone: "error" }));
    }
  });

  tabExport.addEventListener("click", () => setTab("export"));
  tabImport.addEventListener("click", () => setTab("import"));
  closeBtn.addEventListener("click", close);
  chooseBtn.addEventListener("click", () => fileInput.click());
  drop.addEventListener("click", (event) => {
    if (event.target === chooseBtn || chooseBtn.contains(event.target)) return;
    fileInput.click();
  });
  drop.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (file) void ingestFile(file);
  });
  drop.addEventListener("dragover", (event) => {
    event.preventDefault();
    drop.classList.add("is-over");
  });
  drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
  drop.addEventListener("drop", (event) => {
    event.preventDefault();
    drop.classList.remove("is-over");
    const file = event.dataTransfer?.files?.[0];
    if (file) void ingestFile(file);
  });
  mergeBtn.addEventListener("click", () => {
    if (!pending) return;
    void opts
      .onImport(pending, "merge", { applySettings: applySettings.checked })
      .then((ok) => {
        if (ok !== false) close();
      })
      .catch((err) => {
        setError(humanImportError(err));
        opts.showToast(humanImportError(err), { tone: "error" });
      });
  });
  replaceBtn.addEventListener("click", () => {
    if (!pending) return;
    void opts
      .onImport(pending, "replace", { applySettings: applySettings.checked })
      .then((ok) => {
        if (ok !== false) close();
      })
      .catch((err) => {
        setError(humanImportError(err));
        opts.showToast(humanImportError(err), { tone: "error" });
      });
  });

  modal.addEventListener("keydown", (event) => {
    if (modal.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const list = focusables();
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  return { open, close, resetImport, renderGroups, isOpen: () => !modal.hidden };
}
