/** Styled confirm / prompt / alert dialogs for the SOS design system. */

import { t } from "./i18n.js";

let host = null;
let activeResolve = null;

function ensureHost() {
  if (host) return host;
  host = document.createElement("div");
  host.id = "ui-dialog-host";
  host.className = "ui-dialog-host";
  host.hidden = true;
  host.innerHTML = `
    <div class="ui-dialog-backdrop" data-ui-dialog-dismiss></div>
    <div class="ui-dialog glass-surface" role="dialog" aria-modal="true" aria-labelledby="ui-dialog-title">
      <h2 class="ui-dialog-title" id="ui-dialog-title"></h2>
      <p class="ui-dialog-body" id="ui-dialog-body"></p>
      <label class="ui-dialog-field" id="ui-dialog-field" hidden>
        <span class="ui-dialog-field-label" id="ui-dialog-field-label">${t("common.value")}</span>
        <input type="text" id="ui-dialog-input" class="ui-dialog-input" />
      </label>
      <p class="ui-dialog-error" id="ui-dialog-error" role="alert" hidden></p>
      <div class="ui-dialog-actions">
        <button type="button" class="btn btn-secondary" id="ui-dialog-cancel">${t("common.cancel")}</button>
        <button type="button" class="btn btn-primary" id="ui-dialog-ok">OK</button>
      </div>
    </div>
  `;
  document.body.appendChild(host);

  host.querySelector("#ui-dialog-cancel").addEventListener("click", () => finish(null, false));
  host.querySelector("#ui-dialog-ok").addEventListener("click", () => finish(readValue(), true));
  host.querySelector("[data-ui-dialog-dismiss]").addEventListener("click", () => {
    if (host.dataset.dismissible === "1") finish(null, false);
  });
  host.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      finish(null, false);
    } else if (event.key === "Enter" && event.target?.id === "ui-dialog-input") {
      event.preventDefault();
      finish(readValue(), true);
    }
  });
  return host;
}

function readValue() {
  const field = host.querySelector("#ui-dialog-field");
  if (field.hidden) return true;
  return host.querySelector("#ui-dialog-input").value;
}

function finish(value, accepted) {
  if (!activeResolve) return;
  const resolve = activeResolve;
  activeResolve = null;
  host.hidden = true;
  document.body.classList.remove("ui-dialog-open");
  resolve(accepted ? value : null);
}

/**
 * @param {{
 *   title?: string,
 *   message: string,
 *   okLabel?: string,
 *   cancelLabel?: string,
 *   tone?: 'default' | 'danger',
 *   dismissible?: boolean,
 * }} opts
 */
export function uiAlert(opts) {
  const o = typeof opts === "string" ? { message: opts } : opts;
  return openDialog({
    ...o,
    mode: "alert",
    okLabel: o.okLabel || t("common.gotIt"),
    cancelLabel: null,
  });
}

/**
 * @param {{
 *   title?: string,
 *   message: string,
 *   okLabel?: string,
 *   cancelLabel?: string,
 *   tone?: 'default' | 'danger',
 * }} opts
 * @returns {Promise<boolean>}
 */
export function uiConfirm(opts) {
  const o = typeof opts === "string" ? { message: opts } : opts;
  return openDialog({
    ...o,
    mode: "confirm",
    okLabel: o.okLabel || t("common.confirm"),
    cancelLabel: o.cancelLabel || t("common.cancel"),
  }).then((value) => value === true);
}

/**
 * @param {{
 *   title?: string,
 *   message?: string,
 *   label?: string,
 *   defaultValue?: string,
 *   placeholder?: string,
 *   okLabel?: string,
 *   cancelLabel?: string,
 *   validate?: (value: string) => string | null,
 * }} opts
 * @returns {Promise<string | null>}
 */
export function uiPrompt(opts) {
  const o = typeof opts === "string" ? { message: opts } : opts;
  return openDialog({
    ...o,
    mode: "prompt",
    okLabel: o.okLabel || "OK",
    cancelLabel: o.cancelLabel || t("common.cancel"),
  });
}

function openDialog(opts) {
  const el = ensureHost();
  if (activeResolve) finish(null, false);

  return new Promise((resolve) => {
    activeResolve = resolve;
    el.hidden = false;
    document.body.classList.add("ui-dialog-open");
    el.dataset.dismissible = opts.dismissible === false ? "0" : "1";

    el.querySelector("#ui-dialog-title").textContent = opts.title || "StudyOnSteroids";
    el.querySelector("#ui-dialog-body").textContent = opts.message || "";
    el.querySelector("#ui-dialog-body").hidden = !opts.message;

    const field = el.querySelector("#ui-dialog-field");
    const input = el.querySelector("#ui-dialog-input");
    const error = el.querySelector("#ui-dialog-error");
    const cancel = el.querySelector("#ui-dialog-cancel");
    const ok = el.querySelector("#ui-dialog-ok");

    error.hidden = true;
    error.textContent = "";
    ok.classList.toggle("btn-danger", opts.tone === "danger");
    ok.classList.toggle("btn-primary", opts.tone !== "danger");
    ok.textContent = opts.okLabel || "OK";

    if (opts.mode === "prompt") {
      field.hidden = false;
      el.querySelector("#ui-dialog-field-label").textContent = opts.label || t("common.value");
      input.value = opts.defaultValue || "";
      input.placeholder = opts.placeholder || "";
      cancel.hidden = false;
      cancel.textContent = opts.cancelLabel || t("common.cancel");
      ok.onclick = () => {
        const value = input.value;
        if (typeof opts.validate === "function") {
          const msg = opts.validate(value);
          if (msg) {
            error.hidden = false;
            error.textContent = msg;
            input.focus();
            return;
          }
        }
        finish(value, true);
      };
      queueMicrotask(() => {
        input.focus();
        input.select();
      });
    } else if (opts.mode === "confirm") {
      field.hidden = true;
      cancel.hidden = false;
      cancel.textContent = opts.cancelLabel || t("common.cancel");
      ok.onclick = () => finish(true, true);
      queueMicrotask(() => ok.focus());
    } else {
      field.hidden = true;
      cancel.hidden = true;
      ok.onclick = () => finish(true, true);
      queueMicrotask(() => ok.focus());
    }
  });
}
