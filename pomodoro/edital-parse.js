/** Parse pasted syllabus text into a subject → topic tree (max 3 levels). */

const SUBJECT_PREFIX = /^(?:mat[eé]ria|disciplina|subject|asignatura)\s*:\s*(.+)$/i;
const NUMBERED = /^(\d+(?:\.\d+){0,3})\s*[.)\-–:]?\s+(.+)$/;
const LETTERED = /^([a-z])\s*[.)]\s+(.+)$/i;
const BULLET = /^[-*•]\s+(.+)$/;

function cleanTitle(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .replace(/[.;]+$/g, "")
    .trim()
    .slice(0, 180);
}

function looksLikeSubject(line) {
  if (line.length < 3 || line.length > 80) return false;
  if (NUMBERED.test(line) || LETTERED.test(line) || BULLET.test(line)) return false;
  const letters = line.replace(/[^A-Za-zÀ-ÿ]/g, "");
  if (letters.length < 3) return false;
  return letters === letters.toUpperCase();
}

function titleCaseSubject(line) {
  const lower = line.toLocaleLowerCase("pt-BR");
  return lower.replace(/(^|[\s/-])(\S)/g, (_, sep, ch) => sep + ch.toLocaleUpperCase("pt-BR"));
}

/**
 * @returns {{ title: string, children: any[] }[]}
 */
export function parseSyllabus(text) {
  const roots = [];
  let subject = null;
  /** @type {any[]} */
  const stack = [];

  function ensureSubject(title) {
    subject = { title: cleanTitle(title), children: [] };
    roots.push(subject);
    stack.length = 0;
    stack[0] = subject;
    return subject;
  }

  function addAt(level, title) {
    const name = cleanTitle(title);
    if (!name) return;
    if (!subject) ensureSubject("Geral");
    const depth = Math.max(1, Math.min(2, level));
    const parent = stack[depth - 1] || subject;
    const node = { title: name, children: [] };
    parent.children.push(node);
    stack[depth] = node;
    stack.length = depth + 1;
  }

  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    const prefixed = line.match(SUBJECT_PREFIX);
    if (prefixed) {
      ensureSubject(prefixed[1]);
      continue;
    }

    const numbered = line.match(NUMBERED);
    if (numbered) {
      const parts = numbered[1].split(".");
      // 1 → topic, 1.1 → subtopic. Deeper numbers stay at the third level.
      addAt(parts.length, numbered[2]);
      continue;
    }

    const lettered = line.match(LETTERED);
    if (lettered) {
      addAt(2, lettered[2]);
      continue;
    }

    const bullet = line.match(BULLET);
    if (bullet) {
      addAt(subject && stack[1] ? 2 : 1, bullet[1]);
      continue;
    }

    if (looksLikeSubject(line)) {
      ensureSubject(titleCaseSubject(line));
      continue;
    }

    if (!subject) ensureSubject(line);
    else addAt(1, line);
  }

  return roots.filter((node) => node.title);
}

export function flattenSyllabus(nodes, parentTitle = null, level = 0, out = []) {
  for (const node of nodes || []) {
    out.push({ title: node.title, parentTitle, level, childCount: (node.children || []).length });
    flattenSyllabus(node.children, node.title, level + 1, out);
  }
  return out;
}
