/** Lightweight i18n: pt-BR (base), en, es + Intl helpers. */

export const STORAGE_LOCALE = "pomodoro.locale.v1";
export const SUPPORTED_LOCALES = ["pt-BR", "en", "es"];

const MESSAGES = {
  "pt-BR": {
    "app.brand": "SOS",
    "app.tagline": "Study on Steroids",
    "app.title": "SOS – Study on Steroids",
    "app.title.paused": "{clock} · Pausado — SOS",
    "app.title.running": "{clock} · {label} — SOS",
    "app.skip": "Ir para o conteúdo",
    "manifest.description": "SOS – Study on Steroids: timer de foco com histórico, notas e sincronização.",
    "nav.foco": "Foco",
    "nav.agenda": "Agenda",
    "nav.materias": "Matérias",
    "nav.notas": "Notas",
    "nav.documentos": "Documentos",
    "nav.primary": "Navegação principal",
    "landing.eyebrow": "SOS – Study on Steroids",
    "landing.headline": "Precisa de ajuda para estudar?? Study on Steroids!",
    "landing.lead": "Ciclos clássicos, histórico local, notas ricas e sincronização quando você quiser. Funciona offline e pode ser instalado como app.",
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
    "stage.sessionGoal": "Objetivo da sessão",
    "stage.taskPlaceholder": "Ex.: Revisar limites",
    "stage.noteEmpty": "Nenhuma nota ainda. Toque em Editar para escrever o que importa nesta sessão.",
    "stage.noteEmptyInvite": "Escreva o que importa nesta sessão…",
    "stage.noGoal": "Sem objetivo definido",
    "stage.sessionContext": "Sessão",
    "stage.studyDefault": "Estudo",
    "stage.now": "Agora",
    "stage.nextSession": "Próxima sessão",
    "stage.startThisSession": "Iniciar esta sessão",
    "stage.noteFallback": "Nota",
    "stage.startSubject": "Iniciar com esta matéria",
    "stage.start": "Iniciar",
    "stage.focusCount": "{count} foco",
    "stage.focusCount_other": "{count} focos",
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
    "notes.filter.all": "Todas as matérias",
    "notes.filter.active": "Matéria ativa",
    "notes.filter.none": "Sem matéria",
    "notes.empty": "Nenhuma nota ainda.",
    "notes.emptyFilter": "Nenhuma nota encontrada.",
    "notes.edit": "Editar",
    "notes.noneOption": "Nenhuma",
    "notes.activeOption": "Ativo",
    "notes.currentSession": "Sessão atual",
    "notes.noLinks": "Nenhum link adicionado.",
    "notes.removeLink": "Remover",
    "notes.markdown": "Markdown",
    "notes.pinned": "Fixada",
    "notes.untitled": "Sem título",
    "notes.editorFail": "Não foi possível carregar o editor. Tentando modo texto…",
    "notes.hint": "Atalhos: Alt+↑/↓ move o bloco. Digite Markdown (#, -, [ ], **) para formatar.",
    "notes.hintLatex": " LaTeX ativo: use $E=mc^2$ ou $$\\int x\\,dx$$ no Markdown.",
    "docs.title": "Documentos",
    "docs.new": "Novo",
    "docs.search": "Buscar documentos…",
    "docs.filter.all": "Todas as matérias",
    "docs.empty": "Nenhum documento ainda. Suba um .md ou crie um novo.",
    "docs.untitled": "Documento",
    "docs.noAnnotations": "Nenhuma anotação de trecho. Selecione texto e use Permalink.",
    "docs.noBacklinks": "Nenhum documento ou nota cita este arquivo ainda.",
    "docs.annotations": "Anotações",
    "history.title": "Histórico",
    "history.open": "Histórico",
    "history.empty": "Nenhuma sessão registrada ainda.",
    "history.today": "{count} focos · {minutes} min",
    "history.delete": "Excluir registro",
    "history.deleteBtn": "Excluir",
    "zen.toggle": "Modo zen",
    "theme.toggle": "Alternar tema {next}",
    "theme.next.light": "claro",
    "theme.next.dark": "escuro",
    "phase.focus": "Foco",
    "phase.shortBreak": "Pausa curta",
    "phase.longBreak": "Pausa longa",
    "auth.welcome": "Bem-vindo ao SOS",
    "auth.login": "Entrar",
    "auth.account": "Minha conta",
    "auth.leadGuest": "Entre para sincronizar sessões e notas entre dispositivos. Sem conta, tudo continua funcionando só neste aparelho.",
    "auth.leadReset": "Defina uma nova senha para continuar.",
    "auth.submitLogin": "Entrar",
    "auth.submitSignup": "Criar conta",
    "auth.showPassword": "Mostrar senha",
    "auth.hidePassword": "Ocultar senha",
    "auth.show": "Mostrar",
    "auth.hide": "Ocultar",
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
    "alarm.completed": "{phase} concluído",
    "alarm.silenceHint": "Toque em Parar alarme para silenciar.",
    "side.timers": "Matérias",
    "side.notes": "Notas",
    "side.documents": "Documentos",
    "subjects.title": "Matérias",
    "subjects.new": "Nova",
    "subjects.search": "Buscar matéria…",
    "subjects.empty": "Nenhuma matéria ainda.",
    "subjects.dragReorder": "Arrastar para reordenar",
    "subjects.moveUp": "Mover para cima",
    "subjects.moveDown": "Mover para baixo",
    "sync.offline": "offline",
    "sync.online": "online",
    "sync.syncing": "sincronizando…",
    "sync.ok": "sincronizado",
    "sync.error": "erro na sync",
    "sync.syncingLong": "Sincronizando…",
    "sync.fail": "Falha na sync: {error}",
    "topbar.settings": "Configurações",
    "topbar.theme": "Tema claro / escuro",
    "topbar.closeNotes": "Fechar notas",
    "topbar.closeSettings": "Fechar configurações",
    "topbar.closeAgenda": "Fechar agenda",
    "agenda.title": "Agenda",
    "agenda.today": "Hoje",
    "agenda.day": "Dia",
    "agenda.week": "Semana",
    "agenda.month": "Mês",
    "session.recent": "Recentes",
    "session.customize": "Personalizar",
    "session.hideCustomize": "Ocultar personalizar",
    "account.default": "Conta",
    "account.user": "Usuário",
    "common.comingSoon": "Em breve",
    "common.moreActions": "Mais ações",
    "status.concluida": "Concluída",
    "status.pulada": "Pulada",
    "status.interrompida": "Interrompida",
    "type.foco": "Foco",
    "type.short": "Pausa curta",
    "type.long": "Pausa longa"
  },
  en: {
    "app.brand": "SOS",
    "app.tagline": "Study on Steroids",
    "app.title": "SOS – Study on Steroids",
    "app.title.paused": "{clock} · Paused — SOS",
    "app.title.running": "{clock} · {label} — SOS",
    "app.skip": "Skip to content",
    "manifest.description": "SOS – Study on Steroids: focus timer with history, notes, and sync.",
    "nav.foco": "Focus",
    "nav.agenda": "Agenda",
    "nav.materias": "Subjects",
    "nav.notas": "Notes",
    "nav.documentos": "Documents",
    "nav.primary": "Primary navigation",
    "landing.eyebrow": "SOS – Study on Steroids",
    "landing.headline": "Need help studying?? Study on Steroids!",
    "landing.lead": "Classic cycles, local history, rich notes, and sync when you want it. Works offline and can be installed as an app.",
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
    "stage.sessionGoal": "Session goal",
    "stage.taskPlaceholder": "e.g. Review limits",
    "stage.noteEmpty": "No note yet. Tap Edit to write what matters in this session.",
    "stage.noteEmptyInvite": "Write what matters in this session…",
    "stage.noGoal": "No goal set",
    "stage.sessionContext": "Session",
    "stage.studyDefault": "Study",
    "stage.now": "Now",
    "stage.nextSession": "Next session",
    "stage.startThisSession": "Start this session",
    "stage.noteFallback": "Note",
    "stage.startSubject": "Start with this subject",
    "stage.start": "Start",
    "stage.focusCount": "{count} focus",
    "stage.focusCount_other": "{count} focuses",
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
    "notes.filter.all": "All subjects",
    "notes.filter.active": "Active subject",
    "notes.filter.none": "No subject",
    "notes.empty": "No notes yet.",
    "notes.emptyFilter": "No notes found.",
    "notes.edit": "Edit",
    "notes.noneOption": "None",
    "notes.activeOption": "Active",
    "notes.currentSession": "Current session",
    "notes.noLinks": "No links added.",
    "notes.removeLink": "Remove",
    "notes.markdown": "Markdown",
    "notes.pinned": "Pinned",
    "notes.untitled": "Untitled",
    "notes.editorFail": "Could not load the editor. Falling back to plain text…",
    "notes.hint": "Shortcuts: Alt+↑/↓ moves the block. Type Markdown (#, -, [ ], **) to format.",
    "notes.hintLatex": " LaTeX on: use $E=mc^2$ or $$\\int x\\,dx$$ in Markdown.",
    "docs.title": "Documents",
    "docs.new": "New",
    "docs.search": "Search documents…",
    "docs.filter.all": "All subjects",
    "docs.empty": "No documents yet. Upload a .md or create one.",
    "docs.untitled": "Document",
    "docs.noAnnotations": "No passage annotations. Select text and use Permalink.",
    "docs.noBacklinks": "No document or note cites this file yet.",
    "docs.annotations": "Annotations",
    "history.title": "History",
    "history.open": "History",
    "history.empty": "No sessions recorded yet.",
    "history.today": "{count} focuses · {minutes} min",
    "history.delete": "Delete entry",
    "history.deleteBtn": "Delete",
    "zen.toggle": "Zen mode",
    "theme.toggle": "Switch to {next} theme",
    "theme.next.light": "light",
    "theme.next.dark": "dark",
    "phase.focus": "Focus",
    "phase.shortBreak": "Short break",
    "phase.longBreak": "Long break",
    "auth.welcome": "Welcome to SOS",
    "auth.login": "Sign in",
    "auth.account": "My account",
    "auth.leadGuest": "Sign in to sync sessions and notes across devices. Without an account, everything stays on this device.",
    "auth.leadReset": "Set a new password to continue.",
    "auth.submitLogin": "Sign in",
    "auth.submitSignup": "Create account",
    "auth.showPassword": "Show password",
    "auth.hidePassword": "Hide password",
    "auth.show": "Show",
    "auth.hide": "Hide",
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
    "alarm.completed": "{phase} done",
    "alarm.silenceHint": "Tap Stop alarm to silence.",
    "side.timers": "Subjects",
    "side.notes": "Notes",
    "side.documents": "Documents",
    "subjects.title": "Subjects",
    "subjects.new": "New",
    "subjects.search": "Search subjects…",
    "subjects.empty": "No subjects yet.",
    "subjects.dragReorder": "Drag to reorder",
    "subjects.moveUp": "Move up",
    "subjects.moveDown": "Move down",
    "sync.offline": "offline",
    "sync.online": "online",
    "sync.syncing": "syncing…",
    "sync.ok": "synced",
    "sync.error": "sync error",
    "sync.syncingLong": "Syncing…",
    "sync.fail": "Sync failed: {error}",
    "topbar.settings": "Settings",
    "topbar.theme": "Light / dark theme",
    "topbar.closeNotes": "Close notes",
    "topbar.closeSettings": "Close settings",
    "topbar.closeAgenda": "Close agenda",
    "agenda.title": "Agenda",
    "agenda.today": "Today",
    "agenda.day": "Day",
    "agenda.week": "Week",
    "agenda.month": "Month",
    "session.recent": "Recent",
    "session.customize": "Customize",
    "session.hideCustomize": "Hide customize",
    "account.default": "Account",
    "account.user": "User",
    "common.comingSoon": "Coming soon",
    "common.moreActions": "More actions",
    "status.concluida": "Completed",
    "status.pulada": "Skipped",
    "status.interrompida": "Interrupted",
    "type.foco": "Focus",
    "type.short": "Short break",
    "type.long": "Long break"
  },
  es: {
    "app.brand": "SOS",
    "app.tagline": "Study on Steroids",
    "app.title": "SOS – Study on Steroids",
    "app.title.paused": "{clock} · Pausado — SOS",
    "app.title.running": "{clock} · {label} — SOS",
    "app.skip": "Ir al contenido",
    "manifest.description": "SOS – Study on Steroids: temporizador de foco con historial, notas y sincronización.",
    "nav.foco": "Foco",
    "nav.agenda": "Agenda",
    "nav.materias": "Materias",
    "nav.notas": "Notas",
    "nav.documentos": "Documentos",
    "nav.primary": "Navegación principal",
    "landing.eyebrow": "SOS – Study on Steroids",
    "landing.headline": "¿¿Necesitas ayuda para estudiar?? Study on Steroids!",
    "landing.lead": "Ciclos clásicos, historial local, notas ricas y sincronización cuando quieras. Funciona sin conexión y se puede instalar como app.",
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
    "stage.sessionGoal": "Objetivo de la sesión",
    "stage.taskPlaceholder": "Ej.: Revisar límites",
    "stage.noteEmpty": "Aún no hay nota. Toca Editar para escribir lo importante de esta sesión.",
    "stage.noteEmptyInvite": "Escribe lo importante de esta sesión…",
    "stage.noGoal": "Sin objetivo definido",
    "stage.sessionContext": "Sesión",
    "stage.studyDefault": "Estudio",
    "stage.now": "Ahora",
    "stage.nextSession": "Próxima sesión",
    "stage.startThisSession": "Iniciar esta sesión",
    "stage.noteFallback": "Nota",
    "stage.startSubject": "Iniciar con esta materia",
    "stage.start": "Iniciar",
    "stage.focusCount": "{count} foco",
    "stage.focusCount_other": "{count} focos",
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
    "notes.filter.all": "Todas las materias",
    "notes.filter.active": "Materia activa",
    "notes.filter.none": "Sin materia",
    "notes.empty": "Aún no hay notas.",
    "notes.emptyFilter": "No se encontraron notas.",
    "notes.edit": "Editar",
    "notes.noneOption": "Ninguna",
    "notes.activeOption": "Activo",
    "notes.currentSession": "Sesión actual",
    "notes.noLinks": "No hay enlaces añadidos.",
    "notes.removeLink": "Quitar",
    "notes.markdown": "Markdown",
    "notes.pinned": "Fijada",
    "notes.untitled": "Sin título",
    "notes.editorFail": "No se pudo cargar el editor. Usando texto plano…",
    "notes.hint": "Atajos: Alt+↑/↓ mueve el bloque. Escribe Markdown (#, -, [ ], **) para formatear.",
    "notes.hintLatex": " LaTeX activo: usa $E=mc^2$ o $$\\int x\\,dx$$ en Markdown.",
    "docs.title": "Documentos",
    "docs.new": "Nuevo",
    "docs.search": "Buscar documentos…",
    "docs.filter.all": "Todas las materias",
    "docs.empty": "Aún no hay documentos. Sube un .md o crea uno.",
    "docs.untitled": "Documento",
    "docs.noAnnotations": "Sin anotaciones de fragmento. Selecciona texto y usa Permalink.",
    "docs.noBacklinks": "Ningún documento o nota cita este archivo todavía.",
    "docs.annotations": "Anotaciones",
    "history.title": "Historial",
    "history.open": "Historial",
    "history.empty": "Aún no hay sesiones registradas.",
    "history.today": "{count} focos · {minutes} min",
    "history.delete": "Eliminar registro",
    "history.deleteBtn": "Eliminar",
    "zen.toggle": "Modo zen",
    "theme.toggle": "Cambiar a tema {next}",
    "theme.next.light": "claro",
    "theme.next.dark": "oscuro",
    "phase.focus": "Foco",
    "phase.shortBreak": "Pausa corta",
    "phase.longBreak": "Pausa larga",
    "auth.welcome": "Bienvenido a SOS",
    "auth.login": "Entrar",
    "auth.account": "Mi cuenta",
    "auth.leadGuest": "Entra para sincronizar sesiones y notas entre dispositivos. Sin cuenta, todo sigue en el aparato.",
    "auth.leadReset": "Define una nueva contraseña para continuar.",
    "auth.submitLogin": "Entrar",
    "auth.submitSignup": "Crear cuenta",
    "auth.showPassword": "Mostrar contraseña",
    "auth.hidePassword": "Ocultar contraseña",
    "auth.show": "Mostrar",
    "auth.hide": "Ocultar",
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
    "alarm.completed": "{phase} terminada",
    "alarm.silenceHint": "Toca Detener alarma para silenciar.",
    "side.timers": "Materias",
    "side.notes": "Notas",
    "side.documents": "Documentos",
    "subjects.title": "Materias",
    "subjects.new": "Nueva",
    "subjects.search": "Buscar materia…",
    "subjects.empty": "Aún no hay materias.",
    "subjects.dragReorder": "Arrastrar para reordenar",
    "subjects.moveUp": "Mover arriba",
    "subjects.moveDown": "Mover abajo",
    "sync.offline": "sin conexión",
    "sync.online": "en línea",
    "sync.syncing": "sincronizando…",
    "sync.ok": "sincronizado",
    "sync.error": "error de sync",
    "sync.syncingLong": "Sincronizando…",
    "sync.fail": "Fallo de sync: {error}",
    "topbar.settings": "Configuración",
    "topbar.theme": "Tema claro / oscuro",
    "topbar.closeNotes": "Cerrar notas",
    "topbar.closeSettings": "Cerrar configuración",
    "topbar.closeAgenda": "Cerrar agenda",
    "agenda.title": "Agenda",
    "agenda.today": "Hoy",
    "agenda.day": "Día",
    "agenda.week": "Semana",
    "agenda.month": "Mes",
    "session.recent": "Recientes",
    "session.customize": "Personalizar",
    "session.hideCustomize": "Ocultar personalizar",
    "account.default": "Cuenta",
    "account.user": "Usuario",
    "common.comingSoon": "Próximamente",
    "common.moreActions": "Más acciones",
    "status.concluida": "Completada",
    "status.pulada": "Omitida",
    "status.interrompida": "Interrumpida",
    "type.foco": "Foco",
    "type.short": "Pausa corta",
    "type.long": "Pausa larga"
  }
};

/** @type {string} */
let currentLocale = "pt-BR";

export function detectLocale(nav = typeof navigator !== "undefined" ? navigator : null) {
  const list = [...(nav?.languages || []), nav?.language].filter(Boolean).map((x) => String(x));
  // Prefer Portuguese if present anywhere (bilingual browsers often list en first).
  for (const raw of list) {
    if (raw === "pt-BR" || raw.toLowerCase().startsWith("pt")) return "pt-BR";
  }
  for (const raw of list) {
    if (SUPPORTED_LOCALES.includes(raw)) return raw;
    const short = raw.slice(0, 2).toLowerCase();
    if (short === "es") return "es";
    if (short === "en") return "en";
  }
  // Product baseline when the browser locale is unknown.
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

export function listMessageKeys(locale = "pt-BR") {
  return Object.keys(MESSAGES[locale] || MESSAGES["pt-BR"]).sort();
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
    if (!key) return;
    const label = t(key);
    el.setAttribute("aria-label", label);
    // Icon-only controls expose the same string as native tooltip.
    if (el.classList.contains("icon-btn") || el.classList.contains("btn-icon") || el.hasAttribute("data-i18n-title")) {
      el.setAttribute("title", label);
    }
  });
  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    if (key) el.setAttribute("title", t(key));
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
