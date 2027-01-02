/**
 * Regenerates the product screenshots used by the landing page.
 *
 * Runs the real app with sample study data in a throwaway browser profile and
 * writes one WebP per view, theme and locale to assets/landing/.
 *
 *   npm i --no-save playwright sharp
 *   python3 -m http.server 8765        (from the repository root)
 *   node pomodoro/scripts/capture-landing.mjs
 */
import { chromium } from "playwright";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.POMODORO_URL || "http://127.0.0.1:8765/pomodoro/";
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets", "landing");
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
fs.mkdirSync(OUT, { recursive: true });

// A fixed Wednesday morning keeps the agenda and the timer identical between runs.
const NOW = new Date("2027-03-10T10:20:00");

const CONTENT = {
  "pt-BR": {
    subjects: ["Matemática", "Direito", "Português", "Física", "Redação"],
    goal: "Derivadas: regras e exercícios",
    next: "Habeas corpus",
    noteTitle: "Derivadas",
    note: `A derivada mede a **taxa de variação** de uma função em um ponto.

$$f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}$$

- Potência: $(x^n)' = n\\,x^{n-1}$
- Produto: $(uv)' = u'v + uv'$
- Cadeia: $(f \\circ g)' = f'(g)\\,g'$

**Errei na lista 3:** esqueci de derivar a função de dentro na questão 7.`,
    agenda: ["Lista 3 de derivadas", "Direitos fundamentais", "Crase e regência", "Leis de Newton", "Redação: tema da semana", "Revisão da semana", "Simulado"],
    docTitle: "Cálculo 1: resumo da prova",
    linked: ["Limites", "Regra da cadeia"],
    backlink: "Plano de estudos",
    doc: `Resumo para a prova de quinta. Antes, revisar [[Limites]] e [[Regra da cadeia]]. Refazer as listas 3 e 4 sem consulta.

## Integral definida

$$\\int_a^b f(x)\\,dx = F(b) - F(a)$$

- Teorema fundamental do cálculo
- Exercícios de área entre curvas
- Prova do semestre passado

## Antes da prova

A integral de uma taxa de variação devolve a **variação total**. Conferir sempre os limites de integração.`,
  },
  en: {
    subjects: ["Mathematics", "Civil law", "Literature", "Physics", "Essay"],
    goal: "Derivatives: rules and exercises",
    next: "Contract terms",
    noteTitle: "Derivatives",
    note: `The derivative measures the **rate of change** of a function at a point.

$$f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}$$

- Power: $(x^n)' = n\\,x^{n-1}$
- Product: $(uv)' = u'v + uv'$
- Chain: $(f \\circ g)' = f'(g)\\,g'$

**Missed on problem set 3:** I forgot to differentiate the inner function in question 7.`,
    agenda: ["Problem set 3", "Contract law", "Poetry analysis", "Newton's laws", "Essay: topic of the week", "Weekly review", "Mock exam"],
    docTitle: "Calculus 1: exam summary",
    linked: ["Limits", "Chain rule"],
    backlink: "Study plan",
    doc: `Summary for Thursday's exam. First, review [[Limits]] and [[Chain rule]]. Redo problem sets 3 and 4 without notes.

## Definite integral

$$\\int_a^b f(x)\\,dx = F(b) - F(a)$$

- Fundamental theorem of calculus
- Exercises on area between curves
- Last semester's exam

## Before the exam

The integral of a rate of change gives the **total change**. Always check the limits of integration.`,
  },
  es: {
    subjects: ["Matemáticas", "Derecho", "Lengua", "Física", "Redacción"],
    goal: "Derivadas: reglas y ejercicios",
    next: "Hábeas corpus",
    noteTitle: "Derivadas",
    note: `La derivada mide la **tasa de variación** de una función en un punto.

$$f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}$$

- Potencia: $(x^n)' = n\\,x^{n-1}$
- Producto: $(uv)' = u'v + uv'$
- Cadena: $(f \\circ g)' = f'(g)\\,g'$

**Fallé en la lista 3:** olvidé derivar la función interior en la pregunta 7.`,
    agenda: ["Lista 3 de derivadas", "Derechos fundamentales", "Análisis sintáctico", "Leyes de Newton", "Redacción: tema semanal", "Repaso de la semana", "Simulacro"],
    docTitle: "Cálculo 1: resumen del examen",
    linked: ["Límites", "Regla de la cadena"],
    backlink: "Plan de estudio",
    doc: `Resumen para el examen del jueves. Antes, repasar [[Límites]] y [[Regla de la cadena]]. Rehacer las listas 3 y 4 sin apuntes.

## Integral definida

$$\\int_a^b f(x)\\,dx = F(b) - F(a)$$

- Teorema fundamental del cálculo
- Ejercicios de área entre curvas
- Examen del semestre pasado

## Antes del examen

La integral de una tasa de variación devuelve la **variación total**. Revisar siempre los límites de integración.`,
  },
};

const COLORS = ["#3b5bdb", "#1f7d7c", "#b4532a", "#6f4cb0", "#1a7a52"];

async function seed(page, c) {
  await page.evaluate(
    async ({ c, colors }) => {
      const db = await import("./db.js");
      const T = window.__pomodoroTest;
      const at = (dayOffset, h, m = 0) => {
        const d = new Date();
        d.setDate(d.getDate() + dayOffset);
        d.setHours(h, m, 0, 0);
        return d.toISOString();
      };
      const existing = await db.getAllTimers();
      for (const row of existing) await db.deleteTimer(row.id, { hard: true });
      const ids = [];
      for (const [i, name] of c.subjects.entries()) {
        const row = db.createDefaultTimerRecord({
          id: i === 0 ? undefined : db.createId(),
          name,
          subject: null,
          color: colors[i],
          focusSeconds: 50 * 60,
          shortBreakSeconds: 10 * 60,
          longBreakSeconds: 20 * 60,
          longBreakEvery: 2,
          sortOrder: i,
        });
        if (!row.id) row.id = db.createId();
        await db.putTimer(row);
        ids.push(row.id);
      }
      await db.putNote({
        id: db.createId(),
        timerId: ids[0],
        title: c.noteTitle,
        body: c.note,
        pinned: true,
        links: [],
      });
      // [day offset from Wednesday, hour, minute, minutes, subject, title]
      const done = [
        [-2, 8, 0, 90, 0, 0],
        [-2, 10, 0, 90, 1, 1],
        [-1, 8, 0, 60, 2, 2],
        [-1, 9, 30, 90, 3, 3],
        [-1, 14, 0, 60, 1, 1],
        [0, 8, 0, 90, 1, 1],
      ];
      for (const [d, h, m, mins, s, tt] of done) {
        const start = at(d, h, m);
        await db.putSession({
          id: db.createId(),
          type: "foco",
          start,
          end: new Date(new Date(start).getTime() + mins * 60000).toISOString(),
          plannedDurationMs: mins * 60000,
          actualDurationMs: mins * 60000,
          status: "concluida",
          label: c.agenda[tt],
          timerId: ids[s],
          subject: c.subjects[s],
          deletedAt: null,
        });
      }
      const planned = [
        [0, 14, 0, 90, 1, c.next],
        [1, 8, 0, 90, 4, c.agenda[4]],
        [1, 10, 0, 90, 0, c.agenda[0]],
        [1, 14, 0, 60, 2, c.agenda[2]],
        [2, 8, 0, 90, 3, c.agenda[3]],
        [2, 10, 0, 90, 1, c.agenda[1]],
        [3, 9, 0, 60, 0, c.agenda[6]],
        [3, 11, 0, 90, 4, c.agenda[5]],
      ];
      for (const [d, h, m, mins, s, title] of planned) {
        const startsAt = at(d, h, m);
        await db.putScheduled({
          id: db.createId(),
          timerId: ids[s],
          subject: c.subjects[s],
          title,
          startsAt,
          endsAt: new Date(new Date(startsAt).getTime() + mins * 60000).toISOString(),
          status: "planned",
          links: [],
        });
      }
      for (const title of c.linked) {
        await db.putDocument({ id: db.createId(), title, body: title, timerId: ids[0] });
      }
      await db.putDocument({
        id: db.createId(),
        title: c.backlink,
        body: `[[${c.docTitle}]]`,
        timerId: ids[0],
      });
      await db.putDocument({ id: "00000000-0000-4000-8000-000000000001", title: c.docTitle, body: c.doc, timerId: ids[0] });
      await T.refreshCaches();
      await T.selectActiveTimer(ids[0]);
    },
    { c, colors: COLORS }
  );
}

async function save(buffer, name, width) {
  const file = path.join(OUT, `${name}.webp`);
  const info = await sharp(buffer).resize({ width, withoutEnlargement: true }).webp({ quality: 82, effort: 6 }).toFile(file);
  console.log(name, `${info.width}x${info.height}`, `${Math.round(info.size / 1024)} KB`);
}

async function open(browser, { locale, theme, width, height }) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    locale,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  await context.addInitScript(
    ({ locale, theme }) => {
      localStorage.setItem("pomodoro.locale.v1", locale);
      localStorage.setItem("pomodoro.theme.v1", theme);
      localStorage.setItem("pomodoro.visited.v1", "1");
    },
    { locale, theme }
  );
  const page = await context.newPage();
  await page.clock.install({ time: NOW });
  await page.goto(`${BASE}#app`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__pomodoroTest);
  await seed(page, CONTENT[locale]);
  await page.evaluate(() => window.__pomodoroTest.ensureKatexReady());
  return { context, page };
}

async function startFocus(page, goal) {
  await page.evaluate(() => {
    const T = window.__pomodoroTest;
    T.applySessionPlan(T.SESSION_PRESETS.find((p) => p.id === "50-10"), { reset: true });
  });
  await page.fill("#task-label", goal);
  await page.evaluate(() => document.getElementById("btn-toggle").click());
  await page.clock.fastForward((50 * 60 - (31 * 60 + 24)) * 1000);
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    window.__pomodoroTest.render();
    document.activeElement?.blur();
  });
  await page.waitForTimeout(400);
}

/** Clip to one element so the app bar, and the brand in it, stays out of the shot. */
async function clip(page, selector, { top = 0, until = null, maxHeight = Infinity, pad = 0 } = {}) {
  const box = await page.locator(selector).boundingBox();
  const y = box.y + top;
  let height = Math.min(box.height - top, maxHeight);
  if (until) {
    const end = await page.locator(until.selector).boundingBox();
    height = end.y + end.height + until.pad - y;
  }
  return page.screenshot({ clip: { x: box.x - pad, y: y - pad, width: box.width + 2 * pad, height: height + pad } });
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
for (const locale of Object.keys(CONTENT)) {
  for (const theme of ["light", "dark"]) {
    const c = CONTENT[locale];
    const suffix = `${theme}-${locale}`;
    const wants = (name) => !only || only.includes(name);

    if (wants("focus")) {
      const { context, page } = await open(browser, { locale, theme, width: 1180, height: 700 });
      await startFocus(page, c.goal);
      await save(await clip(page, "#app-layout", { top: 5, until: { selector: ".stage-run-timer-block", pad: 26 } }), `focus-${suffix}`, 1800);
      await context.close();
    }
    if (wants("focus-mobile")) {
      const { context, page } = await open(browser, { locale, theme, width: 375, height: 720 });
      await startFocus(page, c.goal);
      await save(await clip(page, "#app-layout", { top: 5 }), `focus-mobile-${suffix}`, 750);
      await context.close();
    }
    if (wants("agenda")) {
      const { context, page } = await open(browser, { locale, theme, width: 1100, height: 820 });
      await page.evaluate(() => window.__pomodoroTest.openAgenda());
      await page.waitForTimeout(700);
      await save(await clip(page, "#agenda-panel", { maxHeight: 660 }), `agenda-${suffix}`, 1280);
      await context.close();
    }
    if (wants("docs")) {
      const { context, page } = await open(browser, { locale, theme, width: 960, height: 820 });
      await page.evaluate(async () => {
        const T = window.__pomodoroTest;
        await T.openDocuments();
        T.startDocumentEditor(T.getDocumentsCache().find((d) => d.id.endsWith("0001")));
        document.getElementById("notes-lists-toggle").click();
      });
      await page.waitForTimeout(900);
      await save(await clip(page, "#documents-pane", { top: 8, maxHeight: 500, pad: 10 }), `docs-${suffix}`, 1280);
      await context.close();
    }
  }
}
await browser.close();
