/**
 * Reusable Soft UI context menu (ARIA menu, keyboard, long-press).
 */

import { t } from "./i18n.js";

/** @typedef {{ id: string, label: string, shortcut?: string, disabled?: boolean, danger?: boolean, separator?: boolean }} CtxMenuItem */

let shell = null;
/** @type {null | { items: CtxMenuItem[], onSelect: (id: string) => void, focusIndex: number, restoreFocus: Element | null }} */
let state = null;
let longPressTimer = null;
let longPressOrigin = null;
let suppressClickUntil = 0;
let ignoreScrollUntil = 0;

const LONG_PRESS_MS = 520;
const LONG_PRESS_MOVE_PX = 12;

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function ensureShell() {
  if (shell) return shell;
  shell = document.createElement("div");
  shell.id = "ctx-menu-root";
  shell.className = "ctx-menu-root";
  shell.hidden = true;
  shell.innerHTML = `<div class="ctx-menu glass-surface neu-outset-safe" role="menu" tabindex="-1"></div>`;
  document.body.appendChild(shell);
  const panel = shell.querySelector(".ctx-menu");

  document.addEventListener(
    "keydown",
    (event) => {
      if (!state || shell.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeContextMenu();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        moveFocus(1);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        moveFocus(-1);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        focusItem(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        focusItem(Math.max(0, actionableItems().length - 1));
        return;
      }
      if (event.key === "Tab") {
        closeContextMenu({ restore: false });
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        const btn = panel.querySelector('[role="menuitem"]:focus');
        if (btn && !btn.disabled) {
          event.preventDefault();
          activateItem(btn.getAttribute("data-ctx-action"));
        }
      }
    },
    true
  );

  document.addEventListener(
    "scroll",
    (event) => {
      if (!state || shell.hidden) return;
      if (Date.now() < ignoreScrollUntil) return;
      if (event.target instanceof Node && shell.contains(event.target)) return;
      closeContextMenu({ restore: false });
    },
    true
  );

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!state || shell.hidden) return;
      if (event.target instanceof Node && event.target.closest("#ctx-menu-root")) return;
      closeContextMenu({ restore: false });
    },
    true
  );

  window.addEventListener("resize", () => {
    if (state && !shell.hidden) closeContextMenu({ restore: false });
  });

  return shell;
}

function actionableItems() {
  return (state?.items || []).filter((item) => !item.separator && !item.disabled);
}

function moveFocus(delta) {
  if (!state) return;
  const list = actionableItems();
  if (!list.length) return;
  let idx = state.focusIndex;
  idx = (idx + delta + list.length) % list.length;
  state.focusIndex = idx;
  focusItem(idx);
}

function focusItem(indexInActionable) {
  if (!state) return;
  const panel = shell.querySelector(".ctx-menu");
  const buttons = [...panel.querySelectorAll('[role="menuitem"]')].filter((b) => !b.disabled);
  const btn = buttons[indexInActionable];
  if (btn) btn.focus();
  state.focusIndex = indexInActionable;
}

function activateItem(id) {
  if (!id || !state) return;
  const item = state.items.find((row) => row.id === id);
  if (!item || item.disabled || item.separator) return;
  const onSelect = state.onSelect;
  closeContextMenu({ restore: false });
  onSelect(id);
}

function positionMenu(x, y) {
  const panel = shell.querySelector(".ctx-menu");
  panel.style.left = "0px";
  panel.style.top = "0px";
  shell.hidden = false;
  const margin = 8;
  const rect = panel.getBoundingClientRect();
  let left = x;
  let top = y;
  if (left + rect.width > window.innerWidth - margin) left = window.innerWidth - rect.width - margin;
  if (top + rect.height > window.innerHeight - margin) top = window.innerHeight - rect.height - margin;
  left = Math.max(margin, left);
  top = Math.max(margin, top);
  panel.style.left = `${Math.round(left)}px`;
  panel.style.top = `${Math.round(top)}px`;
}

function renderItems(items) {
  const panel = shell.querySelector(".ctx-menu");
  panel.innerHTML = items
    .map((item) => {
      if (item.separator) return `<div role="separator" class="ctx-menu-sep" aria-hidden="true"></div>`;
      const shortcut = item.shortcut ? `<kbd class="ctx-menu-kbd">${escapeHtml(item.shortcut)}</kbd>` : "";
      const danger = item.danger ? " is-danger" : "";
      const disabled = item.disabled ? " disabled" : "";
      return `<button type="button" role="menuitem" class="ctx-menu-item${danger}" data-ctx-action="${escapeHtml(item.id)}"${disabled} tabindex="-1"><span class="ctx-menu-label">${escapeHtml(item.label)}</span>${shortcut}</button>`;
    })
    .join("");
  panel.querySelectorAll(".ctx-menu-item").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      activateItem(btn.getAttribute("data-ctx-action"));
    });
  });
}

/**
 * @param {{ x: number, y: number, items: CtxMenuItem[], onSelect: (id: string) => void, ariaLabel?: string }} opts
 */
export function openContextMenu({ x, y, items, onSelect, ariaLabel }) {
  if (!items?.length) return;
  ensureShell();
  const restoreFocus = document.activeElement instanceof Element ? document.activeElement : null;
  state = { items, onSelect, focusIndex: 0, restoreFocus };
  renderItems(items);
  const panel = shell.querySelector(".ctx-menu");
  panel.setAttribute("aria-label", ariaLabel || t("ctx.menu"));
  positionMenu(x, y);
  document.documentElement.classList.add("ctx-menu-open");
  ignoreScrollUntil = Date.now() + 280;
  const first = shell.querySelector(".ctx-menu-item:not([disabled])");
  if (first) {
    first.focus();
    state.focusIndex = 0;
  } else {
    panel.focus();
  }
}

export function closeContextMenu({ restore = true } = {}) {
  const restoreFocus = state?.restoreFocus;
  if (shell) shell.hidden = true;
  state = null;
  document.documentElement.classList.remove("ctx-menu-open");
  if (restore && restoreFocus && typeof restoreFocus.focus === "function") {
    try {
      restoreFocus.focus({ preventScroll: true });
    } catch {
      /* ignore */
    }
  }
}

export function isContextMenuOpen() {
  return Boolean(state && shell && !shell.hidden);
}

export function consumeContextClick(event) {
  if (Date.now() < suppressClickUntil) {
    event.preventDefault();
    event.stopPropagation();
    return true;
  }
  return false;
}

function clearLongPress() {
  if (longPressTimer) clearTimeout(longPressTimer);
  longPressTimer = null;
  longPressOrigin = null;
}

function isTouchLike(event) {
  return event.pointerType === "touch" || event.pointerType === "pen";
}

/**
 * @param {Element} el
 * @param {{ onOpen: (coords: { x: number, y: number, event: Event, target: Element }) => void, allowDefault?: (event: Event) => boolean, selector?: string }} handlers
 */
export function attachContextOpeners(el, { onOpen, allowDefault, selector } = {}) {
  if (!el || el.dataset.ctxBound === "1") return;
  el.dataset.ctxBound = "1";

  const resolveTarget = (event) => {
    const node = event.target instanceof Element ? event.target : null;
    if (!node) return null;
    if (!selector) return el.contains(node) ? el : null;
    const match = node.closest(selector);
    return match && el.contains(match) ? match : null;
  };

  el.addEventListener("contextmenu", (event) => {
    if (event.shiftKey) return;
    if (allowDefault?.(event)) return;
    const target = resolveTarget(event);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    onOpen({
      x: event.clientX,
      y: event.clientY,
      event,
      target: event.target instanceof Element ? event.target : target,
      host: target,
    });
  });

  el.addEventListener("keydown", (event) => {
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      const target = resolveTarget(event) || (event.target instanceof Element ? event.target.closest(selector || "*") : null);
      if (selector && !(target && el.contains(target))) return;
      event.preventDefault();
      const box = (target || el).getBoundingClientRect();
      onOpen({
        x: box.left + Math.min(24, box.width / 2),
        y: box.top + Math.min(24, box.height / 2),
        event,
        target: event.target instanceof Element ? event.target : target || el,
        host: target || el,
      });
    }
  });

  let startX = 0;
  let startY = 0;
  let pressTarget = null;
  el.addEventListener(
    "pointerdown",
    (event) => {
      if (!isTouchLike(event)) return;
      if (event.target instanceof Element && event.target.closest(".ctx-menu-trigger")) return;
      const target = resolveTarget(event);
      if (!target) return;
      startX = event.clientX;
      startY = event.clientY;
      pressTarget = target;
      longPressOrigin = target;
      clearLongPress();
      longPressOrigin = target;
      longPressTimer = setTimeout(() => {
        if (longPressOrigin !== target) return;
        suppressClickUntil = Date.now() + 700;
        onOpen({
          x: startX,
          y: startY,
          event,
          target: event.target instanceof Element ? event.target : target,
          host: target,
        });
        clearLongPress();
      }, LONG_PRESS_MS);
    },
    { passive: true }
  );
  el.addEventListener(
    "pointermove",
    (event) => {
      if (!longPressTimer) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (dx * dx + dy * dy > LONG_PRESS_MOVE_PX * LONG_PRESS_MOVE_PX) clearLongPress();
    },
    { passive: true }
  );
  el.addEventListener("pointerup", clearLongPress, { passive: true });
  el.addEventListener("pointercancel", clearLongPress, { passive: true });
  el.addEventListener(
    "click",
    (event) => {
      consumeContextClick(event);
    },
    true
  );
}

export function ctxMenuTriggerButton(label) {
  const aria = escapeHtml(label || t("ctx.more"));
  return `<button type="button" class="ctx-menu-trigger icon-btn icon-btn-compact" aria-haspopup="menu" aria-label="${aria}" title="${aria}"><svg class="icon-inline" width="18" height="18" aria-hidden="true"><use href="#i-more"/></svg></button>`;
}
