/** Lightweight i18n: pt-BR (base), en, es + Intl helpers. */

export const STORAGE_LOCALE = "pomodoro.locale.v1";
export const SUPPORTED_LOCALES = ["pt-BR", "en", "es"];

const MESSAGES = {
  "pt-BR": {
    "app.title": "Pomodoro — Foque com calma",
    "app.title.paused": "⏸ {clock} · Pausado — Pomodoro",
    "app.title.running": "⏱ {clock} · {phase} — Pomodoro",
    "app.skip": "Ir para o conteúdo",
    "manifest.description": "Timer Pomodoro com foco, histórico, notas e sincronização.",
    "nav.foco": "Foco",
    "nav.agenda": "Agenda",
    "nav.materias": "Matérias",
    "nav.notas": "Notas",
    "nav.primary": "Navegação principal",
    "landing.eyebrow": "Foque. Pause. Repita.",
    "landing.headline": "Um Pomodoro limpo para o seu ritmo",
    "landing.lead":
      "Ciclos clássicos, histórico local, notas ricas e sincronização quando você quiser. Funciona offline e pode ser instalado como app.",
    "landing.cta": "Começar agora",
    "landing.enter": "Já usei — entrar",
    "landing.login": "Entrar",
    "landing.account": "Minha conta",
    "landing.benefits": "Benefícios",
    "landing.benefit.focus.title": "Foco",
    "landing.benefit.focus.body": "Ciclos 25/5/15 com atalhos e anel de progresso.",
    "landing.benefit.history.title": "Histórico",
    "landing.benefit.history.body": "Sessões salvas no aparelho, com exportação JSON/CSV.",
    "landing.benefit.notes.title": "Notas",
    "landing.benefit.notes.body": "Escreva ideias durante o foco e vincule às sessões.",
    "landing.benefit.sync.title": "Sync",
    "landing.benefit.sync.body": "Com conta, sincronize entre aparelhos via Supabase.",
    "landing.benefit.offline.title": "Offline",
    "landing.benefit.offline.body": "Use sem internet; a PWA continua disponível.",
    "landing.benefit.install.title": "Instalável",
    "landing.benefit.install.body": "Adicione à tela inicial e abra como aplicativo.",
    "landing.footer": "Feito para uso pessoal · dados sob o seu controle",
    "landing.privacy": "Privacidade",
    "stage.avulso": "Avulso",
    "stage.startNow": "Começar agora",
    "stage.startFocus": "Iniciar foco",
    "stage.pickSubject": "Escolher matéria",
    "stage.pause": "Pausar",
    "stage.resume": "Continuar",
    "stage.reset": "Reiniciar",
    "stage.skip": "Pular",
    "stage.note": "Nota da sessão",
    "stage.edit": "Editar",
    "stage.save": "Salvar",
    "stage.panel": "Painel",
    "stage.writingFocus": "Foco na escrita",
    "stage.writingFocusExit": "Mostrar controles",
    "stage.sessionOf": "Sessão {current} de {until}",
    "stage.afterSession": "Após sessão {current} de {until}",
    "stage.afterLong": "Pausa longa após o ciclo",
    "settings.title": "Configurações",
    "settings.durations": "Durações",
    "settings.appearance": "Aparência",
    "settings.behavior": "Comportamento",
    "settings.alerts": "Alertas",
    "settings.save": "Salvar",
    "settings.language": "Idioma",
    "settings.language.help": "Detectado do navegador; você pode trocar aqui.",
    "settings.sections": "Seções",
    "settings.durations.legend": "Durações (minutos)",
    "settings.appearance.legend": "Aparência",
    "settings.behavior.legend": "Comportamento",
    "settings.alerts.legend": "Alertas ao terminar a fase",
    "settings.focus": "Foco",
    "settings.short": "Pausa curta",
    "settings.long": "Pausa longa",
    "settings.cycle": "Focos até pausa longa",
    "settings.theme.help": "Cores do tema (claro/escuro). Contraste AA é verificado automaticamente no botão primário.",
    "settings.primary": "Primária",
    "settings.secondary": "Secundária",
    "settings.contrast": "Contraste AA do botão: {ratio}:1 — {status}",
    "settings.contrast.ok": "ok",
    "settings.contrast.low": "baixo",
    "settings.autostart": "Iniciar automaticamente a próxima fase",
    "settings.animations": "Animações e atmosfera calma",
    "settings.zenFullscreen": "Tela cheia ao entrar no modo zen",
    "settings.notify": "Notificações do navegador (aba oculta)",
    "settings.latex": "Modo avançado: renderizar LaTeX nas notas ($…$ e $$…$$)",
    "preset.indigo": "Índigo",
    "preset.teal": "Teal",
    "preset.coral": "Coral",
    "preset.slate": "Ardósia",
    "preset.forest": "Floresta",
    "preset.plum": "Ameixa",
    "notes.title": "Notas",
    "notes.new": "Nova nota",
    "notes.search": "Buscar notas…",
    "docs.title": "Documentos",
    "docs.new": "Novo",
    "docs.search": "Buscar documentos…",
    "history.title": "Histórico",
    "history.open": "Histórico",
    "zen.toggle": "Modo zen",
    "theme.toggle": "Alternar tema {next}",
    "theme.next.light": "claro",
    "theme.next.dark": "escuro",
    "phase.focus": "Foco",
    "phase.shortBreak": "Pausa curta",
    "phase.longBreak": "Pausa longa",
    "auth.login": "Entrar",
    "auth.account": "Minha conta",
    "toast.saved": "Salvo.",
    "toast.exported": "Exportado.",
    "toast.settingsSaved": "Configurações salvas.",
    "toast.docSaved": "Documento salvo.",
    "toast.nothingExport": "Nada para exportar.",
    "toast.allowPopups": "Permita pop-ups para exportar PDF.",
    "toast.noNotes": "Nenhuma nota para exportar.",
    "notify.phaseDone": "{phase} concluída",
    "alarm.title": "Fase concluída",
    "alarm.copy": "Toque para silenciar o alerta.",
    "alarm.stop": "Parar alarme",
  },
  en: {
    "app.title": "Pomodoro — Focus calmly",
    "app.title.paused": "⏸ {clock} · Paused — Pomodoro",
    "app.title.running": "⏱ {clock} · {phase} — Pomodoro",
    "app.skip": "Skip to content",
    "manifest.description": "Pomodoro timer with focus, history, notes, and sync.",
    "nav.foco": "Focus",
    "nav.agenda": "Agenda",
    "nav.materias": "Subjects",
    "nav.notas": "Notes",
    "nav.primary": "Primary navigation",
    "landing.eyebrow": "Focus. Pause. Repeat.",
    "landing.headline": "A clean Pomodoro for your rhythm",
    "landing.lead":
      "Classic cycles, local history, rich notes, and sync when you want it. Works offline and can be installed as an app.",
    "landing.cta": "Get started",
    "landing.enter": "I've been here — enter",
    "landing.login": "Sign in",
    "landing.account": "My account",
    "landing.benefits": "Benefits",
    "landing.benefit.focus.title": "Focus",
    "landing.benefit.focus.body": "25/5/15 cycles with shortcuts and a progress ring.",
    "landing.benefit.history.title": "History",
    "landing.benefit.history.body": "Sessions saved on-device, with JSON/CSV export.",
    "landing.benefit.notes.title": "Notes",
    "landing.benefit.notes.body": "Capture ideas during focus and link them to sessions.",
    "landing.benefit.sync.title": "Sync",
    "landing.benefit.sync.body": "With an account, sync across devices via Supabase.",
    "landing.benefit.offline.title": "Offline",
    "landing.benefit.offline.body": "Use without internet; the PWA stays available.",
    "landing.benefit.install.title": "Installable",
    "landing.benefit.install.body": "Add to your home screen and open like an app.",
    "landing.footer": "Built for personal use · your data stays yours",
    "landing.privacy": "Privacy",
    "stage.avulso": "Quick start",
    "stage.startNow": "Start now",
    "stage.startFocus": "Start focus",
    "stage.pickSubject": "Pick subject",
    "stage.pause": "Pause",
    "stage.resume": "Resume",
    "stage.reset": "Reset",
    "stage.skip": "Skip",
    "stage.note": "Session note",
    "stage.edit": "Edit",
    "stage.save": "Save",
    "stage.panel": "Panel",
    "stage.writingFocus": "Focus on writing",
    "stage.writingFocusExit": "Show controls",
    "stage.sessionOf": "Session {current} of {until}",
    "stage.afterSession": "After session {current} of {until}",
    "stage.afterLong": "Long break after the cycle",
    "settings.title": "Settings",
    "settings.durations": "Durations",
    "settings.appearance": "Appearance",
    "settings.behavior": "Behavior",
    "settings.alerts": "Alerts",
    "settings.save": "Save",
    "settings.language": "Language",
    "settings.language.help": "Detected from the browser; you can change it here.",
    "settings.sections": "Sections",
    "settings.durations.legend": "Durations (minutes)",
    "settings.appearance.legend": "Appearance",
    "settings.behavior.legend": "Behavior",
    "settings.alerts.legend": "Alerts when a phase ends",
    "settings.focus": "Focus",
    "settings.short": "Short break",
    "settings.long": "Long break",
    "settings.cycle": "Focus sessions until long break",
    "settings.theme.help": "Theme colors (light/dark). AA contrast is checked automatically on the primary button.",
    "settings.primary": "Primary",
    "settings.secondary": "Secondary",
    "settings.contrast": "Button AA contrast: {ratio}:1 — {status}",
    "settings.contrast.ok": "ok",
    "settings.contrast.low": "low",
    "settings.autostart": "Auto-start the next phase",
    "settings.animations": "Animations and calm atmosphere",
    "settings.zenFullscreen": "Fullscreen when entering zen mode",
    "settings.notify": "Browser notifications (hidden tab)",
    "settings.latex": "Advanced: render LaTeX in notes ($…$ and $$…$$)",
    "preset.indigo": "Indigo",
    "preset.teal": "Teal",
    "preset.coral": "Coral",
    "preset.slate": "Slate",
    "preset.forest": "Forest",
    "preset.plum": "Plum",
    "notes.title": "Notes",
    "notes.new": "New note",
    "notes.search": "Search notes…",
    "docs.title": "Documents",
    "docs.new": "New",
    "docs.search": "Search documents…",
    "history.title": "History",
    "history.open": "History",
    "zen.toggle": "Zen mode",
    "theme.toggle": "Switch to {next} theme",
    "theme.next.light": "light",
    "theme.next.dark": "dark",
    "phase.focus": "Focus",
    "phase.shortBreak": "Short break",
    "phase.longBreak": "Long break",
    "auth.login": "Sign in",
    "auth.account": "My account",
    "toast.saved": "Saved.",
    "toast.exported": "Exported.",
    "toast.settingsSaved": "Settings saved.",
    "toast.docSaved": "Document saved.",
    "toast.nothingExport": "Nothing to export.",
    "toast.allowPopups": "Allow pop-ups to export PDF.",
    "toast.noNotes": "No notes to export.",
    "notify.phaseDone": "{phase} done",
    "alarm.title": "Phase complete",
    "alarm.copy": "Tap to silence the alert.",
    "alarm.stop": "Stop alarm",
  },
  es: {
    "app.title": "Pomodoro — Enfócate con calma",
    "app.title.paused": "⏸ {clock} · Pausado — Pomodoro",
    "app.title.running": "⏱ {clock} · {phase} — Pomodoro",
    "app.skip": "Ir al contenido",
    "manifest.description": "Temporizador Pomodoro con foco, historial, notas y sincronización.",
    "nav.foco": "Foco",
    "nav.agenda": "Agenda",
    "nav.materias": "Materias",
    "nav.notas": "Notas",
    "nav.primary": "Navegación principal",
    "landing.eyebrow": "Enfócate. Pausa. Repite.",
    "landing.headline": "Un Pomodoro limpio para tu ritmo",
    "landing.lead":
      "Ciclos clásicos, historial local, notas ricas y sincronización cuando quieras. Funciona sin conexión y se puede instalar como app.",
    "landing.cta": "Empezar ahora",
    "landing.enter": "Ya lo usé — entrar",
    "landing.login": "Entrar",
    "landing.account": "Mi cuenta",
    "landing.benefits": "Beneficios",
    "landing.benefit.focus.title": "Foco",
    "landing.benefit.focus.body": "Ciclos 25/5/15 con atajos y anillo de progreso.",
    "landing.benefit.history.title": "Historial",
    "landing.benefit.history.body": "Sesiones guardadas en el dispositivo, con exportación JSON/CSV.",
    "landing.benefit.notes.title": "Notas",
    "landing.benefit.notes.body": "Escribe ideas durante el foco y vincúlalas a las sesiones.",
    "landing.benefit.sync.title": "Sync",
    "landing.benefit.sync.body": "Con cuenta, sincroniza entre dispositivos vía Supabase.",
    "landing.benefit.offline.title": "Sin conexión",
    "landing.benefit.offline.body": "Úsalo sin internet; la PWA sigue disponible.",
    "landing.benefit.install.title": "Instalable",
    "landing.benefit.install.body": "Añádelo a la pantalla de inicio y ábrelo como app.",
    "landing.footer": "Hecho para uso personal · tus datos bajo tu control",
    "landing.privacy": "Privacidad",
    "stage.avulso": "Rápido",
    "stage.startNow": "Empezar ahora",
    "stage.startFocus": "Iniciar foco",
    "stage.pickSubject": "Elegir materia",
    "stage.pause": "Pausar",
    "stage.resume": "Continuar",
    "stage.reset": "Reiniciar",
    "stage.skip": "Saltar",
    "stage.note": "Nota de la sesión",
    "stage.edit": "Editar",
    "stage.save": "Guardar",
    "stage.panel": "Panel",
    "stage.writingFocus": "Foco en la escritura",
    "stage.writingFocusExit": "Mostrar controles",
    "stage.sessionOf": "Sesión {current} de {until}",
    "stage.afterSession": "Tras sesión {current} de {until}",
    "stage.afterLong": "Pausa larga tras el ciclo",
    "settings.title": "Configuración",
    "settings.durations": "Duraciones",
    "settings.appearance": "Apariencia",
    "settings.behavior": "Comportamiento",
    "settings.alerts": "Alertas",
    "settings.save": "Guardar",
    "settings.language": "Idioma",
    "settings.language.help": "Detectado del navegador; puedes cambiarlo aquí.",
    "settings.sections": "Secciones",
    "settings.durations.legend": "Duraciones (minutos)",
    "settings.appearance.legend": "Apariencia",
    "settings.behavior.legend": "Comportamiento",
    "settings.alerts.legend": "Alertas al terminar la fase",
    "settings.focus": "Foco",
    "settings.short": "Pausa corta",
    "settings.long": "Pausa larga",
    "settings.cycle": "Focos hasta pausa larga",
    "settings.theme.help": "Colores del tema (claro/oscuro). El contraste AA se verifica automáticamente en el botón primario.",
    "settings.primary": "Primaria",
    "settings.secondary": "Secundaria",
    "settings.contrast": "Contraste AA del botón: {ratio}:1 — {status}",
    "settings.contrast.ok": "ok",
    "settings.contrast.low": "bajo",
    "settings.autostart": "Iniciar automáticamente la siguiente fase",
    "settings.animations": "Animaciones y atmósfera calmada",
    "settings.zenFullscreen": "Pantalla completa al entrar en modo zen",
    "settings.notify": "Notificaciones del navegador (pestaña oculta)",
    "settings.latex": "Avanzado: renderizar LaTeX en notas ($…$ y $$…$$)",
    "preset.indigo": "Índigo",
    "preset.teal": "Teal",
    "preset.coral": "Coral",
    "preset.slate": "Pizarra",
    "preset.forest": "Bosque",
    "preset.plum": "Ciruela",
    "notes.title": "Notas",
    "notes.new": "Nueva nota",
    "notes.search": "Buscar notas…",
    "docs.title": "Documentos",
    "docs.new": "Nuevo",
    "docs.search": "Buscar documentos…",
    "history.title": "Historial",
    "history.open": "Historial",
    "zen.toggle": "Modo zen",
    "theme.toggle": "Cambiar a tema {next}",
    "theme.next.light": "claro",
    "theme.next.dark": "oscuro",
    "phase.focus": "Foco",
    "phase.shortBreak": "Pausa corta",
    "phase.longBreak": "Pausa larga",
    "auth.login": "Entrar",
    "auth.account": "Mi cuenta",
    "toast.saved": "Guardado.",
    "toast.exported": "Exportado.",
    "toast.settingsSaved": "Configuración guardada.",
    "toast.docSaved": "Documento guardado.",
    "toast.nothingExport": "Nada para exportar.",
    "toast.allowPopups": "Permite ventanas emergentes para exportar PDF.",
    "toast.noNotes": "No hay notas para exportar.",
    "notify.phaseDone": "{phase} terminada",
    "alarm.title": "Fase completada",
    "alarm.copy": "Toca para silenciar la alerta.",
    "alarm.stop": "Detener alarma",
  },
};

/** @type {string} */
let currentLocale = "pt-BR";

export function detectLocale(nav = typeof navigator !== "undefined" ? navigator : null) {
  const raw = (nav?.languages?.[0] || nav?.language || "pt-BR").toString();
  if (SUPPORTED_LOCALES.includes(raw)) return raw;
  const short = raw.slice(0, 2).toLowerCase();
  if (short === "pt") return "pt-BR";
  if (short === "es") return "es";
  if (short === "en") return "en";
  return "pt-BR";
}

export function loadLocale(storage = localStorage) {
  try {
    const saved = storage?.getItem?.(STORAGE_LOCALE);
    if (saved && SUPPORTED_LOCALES.includes(saved)) return saved;
  } catch {
    /* ignore */
  }
  return detectLocale();
}

export function saveLocale(locale, storage = localStorage) {
  try {
    storage?.setItem?.(STORAGE_LOCALE, locale);
  } catch {
    /* ignore */
  }
}

export function setLocale(locale) {
  currentLocale = SUPPORTED_LOCALES.includes(locale) ? locale : "pt-BR";
  return currentLocale;
}

export function getLocale() {
  return currentLocale;
}

export function t(key, params = {}) {
  const table = MESSAGES[currentLocale] || MESSAGES["pt-BR"];
  let out = table[key] ?? MESSAGES["pt-BR"][key] ?? key;
  for (const [k, v] of Object.entries(params)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

/** Assert every locale has the same keys as pt-BR. */
export function assertLocaleParity() {
  const base = Object.keys(MESSAGES["pt-BR"]).sort();
  const missing = {};
  for (const loc of SUPPORTED_LOCALES) {
    if (loc === "pt-BR") continue;
    const keys = new Set(Object.keys(MESSAGES[loc] || {}));
    missing[loc] = base.filter((k) => !keys.has(k));
  }
  return missing;
}

export function formatDateTime(date, opts = {}) {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(currentLocale, {
    dateStyle: opts.dateStyle || "medium",
    timeStyle: opts.timeStyle || "short",
    hour12: opts.hour12,
  }).format(d);
}

export function formatLocaleTime(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(currentLocale, { hour: "2-digit", minute: "2-digit" }).format(d);
}

export function formatDurationMinutes(mins) {
  const n = Number(mins) || 0;
  const pr = new Intl.PluralRules(currentLocale);
  const form = pr.select(n);
  if (currentLocale.startsWith("en")) {
    return form === "one" ? `${n} minute` : `${n} minutes`;
  }
  if (currentLocale.startsWith("es")) {
    return form === "one" ? `${n} minuto` : `${n} minutos`;
  }
  return form === "one" ? `${n} minuto` : `${n} minutos`;
}

/**
 * Apply data-i18n / data-i18n-placeholder / data-i18n-aria-label on a root.
 * @param {ParentNode} [root]
 */
export function applyDomI18n(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (!key) return;
    // Never wipe nested controls (e.g. label > select); only leaf text hosts.
    if (el.children.length) return;
    el.textContent = t(key);
  });
  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (key) el.setAttribute("placeholder", t(key));
  });
  root.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
    const key = el.getAttribute("data-i18n-aria-label");
    if (key) el.setAttribute("aria-label", t(key));
  });
  if (typeof document !== "undefined") {
    document.title = t("app.title");
    document.documentElement.lang = currentLocale;
  }
}

export function listLocales() {
  return [
    { id: "pt-BR", label: "Português (Brasil)" },
    { id: "en", label: "English" },
    { id: "es", label: "Español" },
  ];
}

export function phaseKey(phase) {
  if (phase === "shortBreak") return "phase.shortBreak";
  if (phase === "longBreak") return "phase.longBreak";
  return "phase.focus";
}
