/** Study-plan helpers: tree, progress, import/export. */

import { createId, nowIso } from "./db.js";

export const TOPIC_STATUSES = ["unseen", "studied", "reviewed", "mastered"];
export const ACTIVE_PLAN_KEY = "pomodoro.edital.plan.v1";
export const ACTIVE_TOPIC_KEY = "pomodoro.edital.topic.v1";

export function normalizeStatus(value) {
  return TOPIC_STATUSES.includes(value) ? value : "unseen";
}

export function statusWeight(status) {
  if (status === "mastered") return 1;
  if (status === "reviewed") return 0.75;
  if (status === "studied") return 0.4;
  return 0;
}

export function childrenOf(topics, parentId) {
  return (topics || [])
    .filter((row) => !row.deletedAt && (row.parentId || null) === (parentId || null))
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || String(a.title).localeCompare(String(b.title)));
}

export function descendantsOf(topics, id) {
  const out = [];
  const walk = (parentId) => {
    for (const child of childrenOf(topics, parentId)) {
      out.push(child);
      walk(child.id);
    }
  };
  walk(id);
  return out;
}

export function topicDepth(topics, topic) {
  let depth = 0;
  let current = topic;
  const byId = new Map((topics || []).map((row) => [row.id, row]));
  while (current?.parentId) {
    depth += 1;
    current = byId.get(current.parentId);
    if (depth > 4) break;
  }
  return depth;
}

export function leafTopics(topics, rootId = null) {
  const scope = rootId ? [topics.find((row) => row.id === rootId), ...descendantsOf(topics, rootId)].filter(Boolean) : topics;
  return (scope || []).filter((row) => {
    if (!row || row.deletedAt) return false;
    if (rootId && row.id === rootId) return childrenOf(topics, row.id).length === 0;
    return childrenOf(topics, row.id).length === 0;
  });
}

export function progressFor(topics, rootId = null) {
  const leaves = leafTopics(topics, rootId);
  const total = leaves.length;
  const studied = leaves.filter((row) => row.status !== "unseen").length;
  const reviewed = leaves.filter((row) => row.status === "reviewed" || row.status === "mastered").length;
  const score = total ? leaves.reduce((sum, row) => sum + statusWeight(row.status), 0) / total : 0;
  return {
    total,
    studied,
    reviewed,
    percent: total ? Math.round(score * 100) : 0,
  };
}

export function netFocusMs(sessions, topicIds) {
  const ids = topicIds instanceof Set ? topicIds : new Set(topicIds || []);
  let ms = 0;
  let last = null;
  for (const session of sessions || []) {
    if (session.deletedAt || session.type !== "foco" || session.status !== "concluida") continue;
    if (!session.topicId || !ids.has(session.topicId)) continue;
    ms += Number(session.actualDurationMs) || 0;
    const stamp = session.end || session.start;
    if (stamp && (!last || String(stamp) > String(last))) last = stamp;
  }
  return { ms, last };
}

export function topicsFromSyllabus(planId, nodes) {
  const stamp = nowIso();
  const rows = [];
  const walk = (list, parentId, level) => {
    (list || []).forEach((node, index) => {
      const id = createId();
      rows.push({
        id,
        planId,
        parentId,
        title: node.title,
        status: "unseen",
        level,
        sortOrder: index,
        timerId: null,
        createdAt: stamp,
        updatedAt: stamp,
        deletedAt: null,
      });
      walk(node.children, id, level + 1);
    });
  };
  walk(nodes, null, 0);
  return rows;
}

export function planToMarkdown(plan, topics) {
  const lines = [`# ${plan?.name || "Plano"}`, ""];
  const walk = (parentId, depth) => {
    for (const topic of childrenOf(topics, parentId)) {
      const mark = topic.status === "unseen" ? " " : "x";
      lines.push(`${"  ".repeat(depth)}- [${mark}] ${topic.title}`);
      walk(topic.id, depth + 1);
    }
  };
  walk(null, 0);
  lines.push("");
  return lines.join("\n");
}

export function planToJson(plan, topics) {
  return {
    kind: "pomodoro-edital",
    version: 1,
    plan: {
      id: plan.id,
      name: plan.name,
    },
    topics: (topics || [])
      .filter((row) => !row.deletedAt && row.planId === plan.id)
      .map((row) => ({
        id: row.id,
        parentId: row.parentId || null,
        title: row.title,
        status: normalizeStatus(row.status),
        sortOrder: row.sortOrder || 0,
        timerId: row.timerId || null,
      })),
  };
}

export function parsePlanImport(raw) {
  const text = String(raw || "").trim();
  if (!text) return null;
  if (text.startsWith("{")) {
    const parsed = JSON.parse(text);
    if (parsed?.kind !== "pomodoro-edital" || !Array.isArray(parsed.topics)) {
      throw new Error("invalid-plan");
    }
    return {
      name: String(parsed.plan?.name || "Plano").slice(0, 120),
      topics: parsed.topics,
    };
  }
  return null;
}

export function loadActivePlanId() {
  try {
    return localStorage.getItem(ACTIVE_PLAN_KEY) || "";
  } catch {
    return "";
  }
}

export function saveActivePlanId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_PLAN_KEY, id);
    else localStorage.removeItem(ACTIVE_PLAN_KEY);
  } catch {
    /* ignore */
  }
}

export function loadActiveTopicId() {
  try {
    return localStorage.getItem(ACTIVE_TOPIC_KEY) || "";
  } catch {
    return "";
  }
}

export function saveActiveTopicId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_TOPIC_KEY, id);
    else localStorage.removeItem(ACTIVE_TOPIC_KEY);
  } catch {
    /* ignore */
  }
}
