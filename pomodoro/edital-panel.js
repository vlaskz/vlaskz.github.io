/** Edital panel: plans, topic tree, import preview, topic detail. */

import {
  createId,
  getAllStudyCycles,
  getAllStudyPlans,
  getAllStudyTopics,
  nowIso,
  putStudyCycle,
  putStudyPlan,
  putStudyTopic,
  putStudyTopics,
} from "./db.js";
import {
  lapProgress,
  planSubjects,
  saveActiveCycleId,
  scheduleCycleWeek,
  suggestCycleItems,
} from "./ciclo.js";
import {
  childrenOf,
  descendantsOf,
  loadActivePlanId,
  loadActiveTopicId,
  netFocusMs,
  planToJson,
  planToMarkdown,
  progressFor,
  saveActivePlanId,
  saveActiveTopicId,
  TOPIC_STATUSES,
  topicsFromSyllabus,
} from "./edital.js";
import { parseSyllabus } from "./edital-parse.js";
import { t } from "./i18n.js";

const STATUS_KEYS = {
  unseen: "edital.status.unseen",
  studied: "edital.status.studied",
  reviewed: "edital.status.reviewed",
  mastered: "edital.status.mastered",
};

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadText(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatHours(ms) {
  const minutes = Math.round((Number(ms) || 0) / 60000);
  if (minutes < 60) return t("edital.minutes", { count: minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? t("edital.hoursMinutes", { hours, minutes: rest }) : t("edital.hours", { count: hours });
}

export function createEditalPanel(hooks) {
  const panel = document.getElementById("edital-panel");
  if (!panel) return { open: async () => {}, close: () => {}, refresh: async () => {}, isOpen: () => false };

  const els = {
    plans: document.getElementById("edital-plan-list"),
    planName: document.getElementById("edital-plan-name"),
    tree: document.getElementById("edital-tree"),
    detail: document.getElementById("edital-detail"),
    progress: document.getElementById("edital-progress"),
    importBox: document.getElementById("edital-import"),
    importText: document.getElementById("edital-import-text"),
    preview: document.getElementById("edital-preview"),
    empty: document.getElementById("edital-empty"),
  };

  let plans = [];
  let topics = [];
  let planId = loadActivePlanId();
  let cycleMode = false;
  let cycleDraft = [];
  let cycleRecord = null;
  let topicId = loadActiveTopicId();
  let previewNodes = [];
  let dragId = null;

  function currentPlan() {
    return plans.find((row) => row.id === planId) || plans[0] || null;
  }

  function planTopics() {
    const plan = currentPlan();
    return plan ? topics.filter((row) => row.planId === plan.id && !row.deletedAt) : [];
  }

  async function reload() {
    plans = await getAllStudyPlans();
    topics = await getAllStudyTopics();
    if (!plans.some((row) => row.id === planId)) planId = plans[0]?.id || "";
    saveActivePlanId(planId);
    const rows = planTopics();
    if (!rows.some((row) => row.id === topicId)) topicId = rows[0]?.id || "";
    saveActiveTopicId(topicId);
  }

  function renderPlans() {
    if (!els.plans) return;
    els.plans.innerHTML = plans
      .map(
        (plan) => `<button type="button" class="edital-plan${plan.id === planId ? " is-active" : ""}" data-plan-id="${escapeHtml(plan.id)}">${escapeHtml(plan.name)}</button>`
      )
      .join("");
  }

  function renderProgress() {
    const stats = progressFor(planTopics());
    if (els.progress) {
      els.progress.textContent = stats.total
        ? t("edital.progress", { percent: stats.percent, studied: stats.studied, total: stats.total })
        : t("edital.progressEmpty");
    }
  }

  function renderTree() {
    const rows = planTopics();
    if (els.empty) els.empty.hidden = Boolean(currentPlan());
    if (!els.tree) return;
    if (!currentPlan()) {
      els.tree.innerHTML = "";
      return;
    }
    const renderNodes = (parentId, depth) =>
      childrenOf(rows, parentId)
        .map((topic) => {
          const kids = renderNodes(topic.id, depth + 1);
          return `<li class="edital-node" draggable="true" data-topic-id="${escapeHtml(topic.id)}" data-depth="${depth}">
            <button type="button" class="edital-topic${topic.id === topicId ? " is-active" : ""}" data-select-topic="${escapeHtml(topic.id)}">
              <span class="edital-topic-title">${escapeHtml(topic.title)}</span>
              <span class="edital-status edital-status-${escapeHtml(topic.status)}">${escapeHtml(t(STATUS_KEYS[topic.status] || STATUS_KEYS.unseen))}</span>
            </button>
            ${kids ? `<ul>${kids}</ul>` : ""}
          </li>`;
        })
        .join("");
    els.tree.innerHTML = `<ul class="edital-tree-root">${renderNodes(null, 0)}</ul>`;
  }

  function renderCycle() {
    if (!els.detail) return;
    const plan = currentPlan();
    if (!plan) {
      els.detail.innerHTML = `<p class="history-hint">${escapeHtml(t("ciclo.needPlan"))}</p>`;
      return;
    }
    const subjects = planSubjects(topics, plan.id);
    if (!cycleDraft.length) {
      cycleDraft = (cycleRecord?.items?.length ? cycleRecord.items : suggestCycleItems(topics, plan.id)).map((item) => ({ ...item }));
    }
    const progress = cycleRecord ? lapProgress(cycleRecord) : [];
    const rows = subjects
      .map((subject) => {
        const item = cycleDraft.find((row) => row.subjectId === subject.id) || {
          subjectId: subject.id,
          title: subject.title,
          weight: 1,
          difficulty: 3,
          minutes: 45,
        };
        const done = progress.find((row) => row.subjectId === subject.id);
        const hours = (Number(item.minutes) || 0) / 60;
        return `<div class="ciclo-row" data-cycle-subject="${escapeHtml(subject.id)}">
          <strong>${escapeHtml(subject.title)}</strong>
          <label>${escapeHtml(t("ciclo.weight"))}<input class="neu-input" type="number" min="1" max="20" step="0.5" data-cycle-field="weight" value="${item.weight}" /></label>
          <label>${escapeHtml(t("ciclo.hours"))}<input class="neu-input" type="number" min="0" max="40" step="0.25" data-cycle-field="hours" value="${hours}" /></label>
          <label>${escapeHtml(t("ciclo.difficulty"))}<input class="neu-input" type="number" min="1" max="5" data-cycle-field="difficulty" value="${item.difficulty}" /></label>
          <span class="edital-detail-meta">${done ? escapeHtml(t("ciclo.lapLine", { done: done.doneMinutes, planned: done.plannedMinutes })) : ""}</span>
          <span class="ciclo-order">
            <button type="button" class="btn btn-secondary btn-compact" data-cycle-move="-1">${escapeHtml(t("ciclo.up"))}</button>
            <button type="button" class="btn btn-secondary btn-compact" data-cycle-move="1">${escapeHtml(t("ciclo.down"))}</button>
          </span>
        </div>`;
      })
      .join("");
    els.detail.innerHTML = `
      <h3>${escapeHtml(t("ciclo.title"))}</h3>
      <p class="edital-detail-meta">${escapeHtml(cycleRecord ? t("ciclo.lap", { lap: cycleRecord.lap || 1 }) : t("ciclo.empty"))}</p>
      <div class="ciclo-list">${rows || `<p class="history-hint">${escapeHtml(t("ciclo.needSubjects"))}</p>`}</div>
      <div class="edital-detail-actions">
        <button type="button" class="btn btn-secondary btn-compact" id="ciclo-suggest">${escapeHtml(t("ciclo.suggest"))}</button>
        <button type="button" class="btn btn-primary btn-compact" id="ciclo-save">${escapeHtml(t("ciclo.save"))}</button>
        <button type="button" class="btn btn-secondary btn-compact" id="ciclo-schedule">${escapeHtml(t("ciclo.schedule"))}</button>
      </div>
    `;
  }

  function renderDetail() {
    if (cycleMode) {
      renderCycle();
      return;
    }
    if (!els.detail) return;
    const rows = planTopics();
    const topic = rows.find((row) => row.id === topicId);
    if (!topic) {
      els.detail.innerHTML = `<p class="history-hint">${escapeHtml(t("edital.pickTopic"))}</p>`;
      return;
    }
    const ids = new Set([topic.id, ...descendantsOf(rows, topic.id).map((row) => row.id)]);
    const sessions = hooks.getSessions?.() || [];
    const notes = (hooks.getNotes?.() || []).filter((note) => note.topicId && ids.has(note.topicId));
    const docs = (hooks.getDocuments?.() || []).filter((doc) => doc.topicId && ids.has(doc.topicId));
    const focus = netFocusMs(sessions, ids);
    const statusButtons = TOPIC_STATUSES.map(
      (status) =>
        `<button type="button" class="btn btn-secondary btn-compact${topic.status === status ? " is-active" : ""}" data-set-status="${status}">${escapeHtml(t(STATUS_KEYS[status]))}</button>`
    ).join("");
    const noteItems = notes
      .slice(0, 6)
      .map((note) => `<li>${escapeHtml(note.title || t("notes.untitled"))}</li>`)
      .join("");
    const docItems = docs
      .slice(0, 6)
      .map((doc) => `<li>${escapeHtml(doc.title || t("docs.untitled"))}</li>`)
      .join("");
    els.detail.innerHTML = `
      <h3>${escapeHtml(topic.title)}</h3>
      <p class="edital-detail-meta">${escapeHtml(t("edital.netHours", { value: formatHours(focus.ms) }))}</p>
      <p class="edital-detail-meta">${escapeHtml(focus.last ? t("edital.lastStudied", { when: hooks.formatWhen?.(focus.last) || focus.last }) : t("edital.neverStudied"))}</p>
      <div class="edital-status-row">${statusButtons}</div>
      <div class="edital-detail-actions">
        <button type="button" class="btn btn-primary btn-compact" id="edital-study-topic">${escapeHtml(t("edital.studyTopic"))}</button>
        <button type="button" class="btn btn-secondary btn-compact" id="edital-add-child">${escapeHtml(t("edital.addChild"))}</button>
        <button type="button" class="btn btn-danger btn-compact" id="edital-delete-topic">${escapeHtml(t("common.delete"))}</button>
      </div>
      <h4>${escapeHtml(t("nav.notas"))}</h4>
      <ul class="edital-linked">${noteItems || `<li>${escapeHtml(t("edital.noNotes"))}</li>`}</ul>
      <h4>${escapeHtml(t("nav.documentos"))}</h4>
      <ul class="edital-linked">${docItems || `<li>${escapeHtml(t("edital.noDocs"))}</li>`}</ul>
    `;
  }

  function renderPreview() {
    if (!els.preview) return;
    const renderNodes = (nodes, depth) =>
      (nodes || [])
        .map(
          (node, index) => `<li>
            <input class="neu-input" data-preview-depth="${depth}" data-preview-index="${index}" value="${escapeHtml(node.title)}" />
            ${node.children?.length ? `<ul>${renderNodes(node.children, depth + 1)}</ul>` : ""}
          </li>`
        )
        .join("");
    els.preview.innerHTML = previewNodes.length
      ? `<ul class="edital-preview-tree">${renderNodes(previewNodes, 0)}</ul>`
      : `<p class="history-hint">${escapeHtml(t("edital.previewEmpty"))}</p>`;
  }

  function render() {
    const plan = currentPlan();
    if (els.planName) els.planName.textContent = plan?.name || t("edital.title");
    renderPlans();
    renderProgress();
    renderTree();
    renderDetail();
  }

  async function refresh() {
    await reload();
    const cycles = planId ? await getAllStudyCycles({ planId }) : [];
    cycleRecord = cycles[0] || null;
    if (cycleRecord) saveActiveCycleId(cycleRecord.id);
    render();
    publishIdleHook();
  }

  function publishIdleHook() {
    const current = globalThis.__pomodoroIdleHooks || {};
    globalThis.__pomodoroIdleHooks = {
      ...current,
      topicsForTimer(timerId) {
        const timer = (hooks.getTimers?.() || []).find((row) => row.id === timerId);
        const name = String(timer?.name || timer?.subject || "")
          .trim()
          .toLocaleLowerCase("pt-BR");
        if (!name) return [];
        const rows = topics.filter((row) => !row.deletedAt);
        const subjects = rows.filter((row) => !row.parentId && String(row.title).trim().toLocaleLowerCase("pt-BR") === name);
        const out = [];
        for (const subject of subjects) {
          for (const topic of descendantsOf(rows, subject.id)) {
            if (childrenOf(rows, topic.id).length) continue;
            out.push({ id: topic.id, title: topic.title, selected: topic.id === loadActiveTopicId() });
          }
        }
        return out;
      },
    };
  }

  async function open() {
    await hooks.beforeOpen?.();
    panel.hidden = false;
    await refresh();
    hooks.afterOpen?.();
  }

  function close() {
    if (panel.hidden) return;
    panel.hidden = true;
    if (els.importBox) els.importBox.hidden = true;
    hooks.afterClose?.();
  }

  panel.addEventListener("click", async (event) => {
    const planBtn = event.target.closest("[data-plan-id]");
    if (planBtn) {
      planId = planBtn.getAttribute("data-plan-id");
      saveActivePlanId(planId);
      topicId = "";
      render();
      return;
    }
    const topicBtn = event.target.closest("[data-select-topic]");
    if (topicBtn) {
      cycleMode = false;
      topicId = topicBtn.getAttribute("data-select-topic");
      saveActiveTopicId(topicId);
      render();
      return;
    }
    const moveBtn = event.target.closest("[data-cycle-move]");
    if (moveBtn && cycleMode) {
      const subjectId = moveBtn.closest("[data-cycle-subject]")?.getAttribute("data-cycle-subject");
      const delta = Number(moveBtn.getAttribute("data-cycle-move")) || 0;
      const index = cycleDraft.findIndex((row) => row.subjectId === subjectId);
      const next = index + delta;
      if (index < 0 || next < 0 || next >= cycleDraft.length) return;
      const copy = cycleDraft.slice();
      const [item] = copy.splice(index, 1);
      copy.splice(next, 0, item);
      cycleDraft = copy.map((row, order) => ({ ...row, order }));
      render();
      return;
    }
    if (event.target.closest("#ciclo-suggest") && cycleMode) {
      const prefs = {};
      for (const row of els.detail.querySelectorAll("[data-cycle-subject]")) {
        const id = row.getAttribute("data-cycle-subject");
        prefs[id] = {
          weight: row.querySelector('[data-cycle-field="weight"]')?.value,
          hours: row.querySelector('[data-cycle-field="hours"]')?.value,
          difficulty: row.querySelector('[data-cycle-field="difficulty"]')?.value,
        };
      }
      cycleDraft = suggestCycleItems(topics, planId, prefs);
      render();
      return;
    }
    if (event.target.closest("#ciclo-save") && cycleMode) {
      const plan = currentPlan();
      if (!plan) return;
      const items = [...els.detail.querySelectorAll("[data-cycle-subject]")].map((row, order) => {
        const id = row.getAttribute("data-cycle-subject");
        const subject = topics.find((topic) => topic.id === id);
        const weight = Number(row.querySelector('[data-cycle-field="weight"]')?.value) || 1;
        const hours = Number(row.querySelector('[data-cycle-field="hours"]')?.value) || 0;
        const difficulty = Number(row.querySelector('[data-cycle-field="difficulty"]')?.value) || 3;
        const minutes = hours > 0 ? Math.max(15, Math.round(hours * 60)) : Math.max(15, Math.round(weight * difficulty * 15));
        const prev = cycleRecord?.items?.find((item) => item.subjectId === id);
        return { id, subjectId: id, title: subject?.title || "", weight, difficulty, minutes, doneMinutes: prev?.doneMinutes || 0, order };
      });
      cycleRecord = await putStudyCycle({
        id: cycleRecord?.id || createId(),
        planId: plan.id,
        cursor: Math.min(cycleRecord?.cursor || 0, Math.max(0, items.length - 1)),
        lap: cycleRecord?.lap || 1,
        items,
        createdAt: cycleRecord?.createdAt || nowIso(),
        updatedAt: nowIso(),
        deletedAt: null,
      });
      cycleDraft = cycleRecord.items.map((item) => ({ ...item }));
      saveActiveCycleId(cycleRecord.id);
      hooks.scheduleSync?.();
      await hooks.onCycleSaved?.();
      render();
      return;
    }
    if (event.target.closest("#ciclo-schedule") && cycleMode) {
      if (!cycleRecord?.items?.length) return;
      const blocks = scheduleCycleWeek(cycleRecord, hooks.getScheduled?.() || [], {
        from: new Date(),
        timerIdFor: (subjectId) => hooks.timerIdForSubject?.(subjectId) || null,
      });
      await hooks.scheduleCycle?.(blocks);
      return;
    }
    const statusBtn = event.target.closest("[data-set-status]");
    if (statusBtn && topicId) {
      const topic = topics.find((row) => row.id === topicId);
      if (!topic) return;
      await putStudyTopic({ ...topic, status: statusBtn.getAttribute("data-set-status"), updatedAt: nowIso() });
      await refresh();
      hooks.scheduleSync?.();
      return;
    }
    if (event.target.closest("#edital-study-topic") && topicId) {
      saveActiveTopicId(topicId);
      close();
      hooks.studyTopic?.(topicId);
      return;
    }
    if (event.target.closest("#edital-add-child") && topicId) {
      const parent = topics.find((row) => row.id === topicId);
      if (!parent || parent.level >= 2) return;
      const title = await hooks.prompt?.(t("edital.newTopic"));
      if (!title) return;
      const siblings = childrenOf(planTopics(), parent.id);
      await putStudyTopic({
        id: createId(),
        planId: parent.planId,
        parentId: parent.id,
        title,
        status: "unseen",
        level: parent.level + 1,
        sortOrder: siblings.length,
        timerId: parent.timerId || null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        deletedAt: null,
      });
      await refresh();
      hooks.scheduleSync?.();
      return;
    }
    if (event.target.closest("#edital-delete-topic") && topicId) {
      const ok = await hooks.confirm?.(t("edital.deleteTopic"));
      if (!ok) return;
      const stamp = nowIso();
      const doomed = [topicId, ...descendantsOf(planTopics(), topicId).map((row) => row.id)];
      await putStudyTopics(
        topics.filter((row) => doomed.includes(row.id)).map((row) => ({ ...row, deletedAt: stamp, updatedAt: stamp }))
      );
      topicId = "";
      await refresh();
      hooks.scheduleSync?.();
    }
  });

  els.tree?.addEventListener("dragstart", (event) => {
    const node = event.target.closest("[data-topic-id]");
    dragId = node?.getAttribute("data-topic-id") || null;
  });
  els.tree?.addEventListener("dragover", (event) => {
    if (dragId) event.preventDefault();
  });
  els.tree?.addEventListener("drop", async (event) => {
    event.preventDefault();
    const target = event.target.closest("[data-topic-id]");
    const targetId = target?.getAttribute("data-topic-id");
    if (!dragId || !targetId || dragId === targetId) return;
    const rows = planTopics();
    const moving = rows.find((row) => row.id === dragId);
    const dest = rows.find((row) => row.id === targetId);
    if (!moving || !dest || (moving.parentId || null) !== (dest.parentId || null)) return;
    const siblings = childrenOf(rows, moving.parentId);
    const from = siblings.findIndex((row) => row.id === moving.id);
    const to = siblings.findIndex((row) => row.id === dest.id);
    if (from < 0 || to < 0) return;
    const next = siblings.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    const stamp = nowIso();
    await putStudyTopics(next.map((row, index) => ({ ...row, sortOrder: index, updatedAt: stamp })));
    dragId = null;
    await refresh();
    hooks.scheduleSync?.();
  });

  document.getElementById("edital-new-plan")?.addEventListener("click", async () => {
    const name = await hooks.prompt?.(t("edital.newPlan"));
    if (!name) return;
    const plan = await putStudyPlan({ id: createId(), name, createdAt: nowIso(), updatedAt: nowIso(), deletedAt: null });
    planId = plan.id;
    saveActivePlanId(planId);
    await refresh();
    hooks.scheduleSync?.();
  });

  document.getElementById("edital-add-subject")?.addEventListener("click", async () => {
    const plan = currentPlan();
    if (!plan) return;
    const title = await hooks.prompt?.(t("edital.newSubject"));
    if (!title) return;
    const siblings = childrenOf(planTopics(), null);
    const topic = await putStudyTopic({
      id: createId(),
      planId: plan.id,
      parentId: null,
      title,
      status: "unseen",
      level: 0,
      sortOrder: siblings.length,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      deletedAt: null,
    });
    topicId = topic.id;
    await refresh();
    hooks.scheduleSync?.();
  });

  document.getElementById("edital-cycle-open")?.addEventListener("click", () => {
    cycleMode = true;
    cycleDraft = [];
    render();
  });

  document.getElementById("edital-import-open")?.addEventListener("click", () => {
    if (!currentPlan()) return;
    if (els.importBox) els.importBox.hidden = false;
    previewNodes = [];
    renderPreview();
  });

  document.getElementById("edital-import-cancel")?.addEventListener("click", () => {
    if (els.importBox) els.importBox.hidden = true;
  });

  document.getElementById("edital-import-parse")?.addEventListener("click", () => {
    previewNodes = parseSyllabus(els.importText?.value || "");
    renderPreview();
  });

  els.preview?.addEventListener("input", (event) => {
    const input = event.target.closest("input[data-preview-index]");
    if (!input) return;
    // Title edits stay in the preview inputs until save.
  });

  document.getElementById("edital-import-save")?.addEventListener("click", async () => {
    const plan = currentPlan();
    if (!plan || !previewNodes.length) return;
    const inputs = [...(els.preview?.querySelectorAll("input[data-preview-index]") || [])];
    let cursor = 0;
    const applyTitles = (nodes) => {
      for (const node of nodes || []) {
        const input = inputs[cursor];
        cursor += 1;
        if (input) node.title = input.value.trim() || node.title;
        applyTitles(node.children);
      }
    };
    applyTitles(previewNodes);
    const rows = topicsFromSyllabus(plan.id, previewNodes);
    await putStudyTopics(rows);
    previewNodes = [];
    if (els.importBox) els.importBox.hidden = true;
    if (els.importText) els.importText.value = "";
    await refresh();
    hooks.scheduleSync?.();
  });

  document.getElementById("edital-export-json")?.addEventListener("click", () => {
    const plan = currentPlan();
    if (!plan) return;
    downloadText(`${plan.name || "plano"}.json`, JSON.stringify(planToJson(plan, planTopics()), null, 2), "application/json");
  });

  document.getElementById("edital-export-md")?.addEventListener("click", () => {
    const plan = currentPlan();
    if (!plan) return;
    downloadText(`${plan.name || "plano"}.md`, planToMarkdown(plan, planTopics()), "text/markdown");
  });

  document.getElementById("edital-import-file")?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const text = await file.text();
    if (file.name.endsWith(".json")) {
      try {
        const parsed = JSON.parse(text);
        if (parsed?.kind === "pomodoro-edital") {
          const plan = await putStudyPlan({
            id: createId(),
            name: parsed.plan?.name || file.name,
            createdAt: nowIso(),
            updatedAt: nowIso(),
            deletedAt: null,
          });
          const idMap = new Map();
          const stamp = nowIso();
          const rows = (parsed.topics || []).map((row, index) => {
            const id = createId();
            idMap.set(row.id, id);
            return {
              id,
              planId: plan.id,
              parentId: row.parentId || null,
              title: row.title,
              status: row.status || "unseen",
              level: 0,
              sortOrder: row.sortOrder ?? index,
              timerId: row.timerId || null,
              createdAt: stamp,
              updatedAt: stamp,
              deletedAt: null,
            };
          });
          for (const row of rows) {
            row.parentId = row.parentId ? idMap.get(row.parentId) || null : null;
          }
          await putStudyTopics(rows);
          planId = plan.id;
          await refresh();
          hooks.scheduleSync?.();
          return;
        }
      } catch {
        /* fall through to text import */
      }
    }
    if (els.importText) els.importText.value = text;
    if (els.importBox) els.importBox.hidden = false;
    previewNodes = parseSyllabus(text);
    renderPreview();
  });

  document.getElementById("edital-close")?.addEventListener("click", () => close());

  return {
    open,
    close,
    refresh,
    isOpen: () => !panel.hidden,
    getActiveTopicId: () => loadActiveTopicId(),
  };
}
