import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertLocaleParity,
  detectLocale,
  formatDurationMinutes,
  listMessageKeys,
  phaseKey,
  setLocale,
  t,
} from "../i18n.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const missing = assertLocaleParity();
for (const [loc, keys] of Object.entries(missing)) {
  assert.equal(keys.length, 0, `${loc} missing ${keys.join(",")}`);
}

const catalog = new Set(listMessageKeys("pt-BR"));

/** Collect data-i18n* keys from HTML and t("…") keys from JS modules. */
function collectUsedKeys() {
  const used = new Set();
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  for (const m of html.matchAll(/data-i18n(?:-html|-placeholder|-aria-label|-title|-alt)?="([^"]+)"/g)) {
    used.add(m[1]);
  }
  for (const file of fs.readdirSync(root)) {
    if (!file.endsWith(".js")) continue;
    if (file === "i18n.js") continue;
    const src = fs.readFileSync(path.join(root, file), "utf8");
    for (const m of src.matchAll(/\bt\(\s*([`'"])([^`'"]+)\1/g)) {
      const key = m[2];
      // Skip dynamic template keys like preset.${p.id}
      if (key.includes("${")) continue;
      used.add(key);
    }
    for (const m of src.matchAll(/\bt\(\s*[^,)]*\?\s*([`'"])([^`'"]+)\1\s*:\s*([`'"])([^`'"]+)\3/g)) {
      used.add(m[2]);
      used.add(m[4]);
    }
  }
  return used;
}

const used = collectUsedKeys();
const gaps = [...used].filter((k) => !catalog.has(k)).sort();
assert.equal(
  gaps.length,
  0,
  `UI keys missing from pt-BR catalog (${gaps.length}): ${gaps.join(", ")}`
);

for (const key of [
  "session.preset.25-5",
  "session.preset.50-10",
  "session.preset.90-15",
  "session.preset.simulado-60",
  "session.plan.noBreak",
  "session.plan.summary",
  "session.plan.customNoBreak",
  "stage.sessionGoal",
  "stage.taskPlaceholder",
  "icon.circle",
  "icon.book",
  "icon.code",
  "icon.flask",
  "icon.pen",
  "icon.music",
  "icon.bolt",
  "icon.leaf",
  "sound.chime",
  "sound.bell",
  "sound.soft",
  "sound.glass",
  "sound.wood",
  "vibrate.soft",
  "vibrate.pulse",
  "vibrate.long",
  "vibrate.off",
  "timer.defaultName",
]) {
  assert.equal(catalog.has(key), true, `catalog missing dynamic key ${key}`);
}

// Bilingual browsers often list English first — still prefer Portuguese.
assert.equal(
  detectLocale({ language: "en-US", languages: ["en-US", "pt-BR", "pt"] }),
  "pt-BR"
);
assert.equal(detectLocale({ language: "en-US", languages: ["en-US"] }), "en");
assert.equal(detectLocale({ language: "es-MX", languages: ["es-MX"] }), "es");
assert.equal(detectLocale({ language: "pt-PT", languages: ["pt-PT"] }), "pt-BR");
assert.equal(detectLocale({ language: "fr-FR", languages: ["fr-FR"] }), "pt-BR");

setLocale("en");
assert.equal(t("nav.foco"), "Focus");
assert.equal(t("landing.headline"), "Need help studying?? Study on Steroids!");
assert.equal(t("landing.headline").toLowerCase().includes("study on steroids"), true);
assert.equal(t(phaseKey("shortBreak")), "Short break");
assert.equal(formatDurationMinutes(1), "1 minute");
assert.equal(formatDurationMinutes(2), "2 minutes");
assert.equal(t("stage.sessionOf", { current: 1, until: 4 }), "Session 1 of 4");
assert.equal(t("stage.writingFocus"), "Focus on writing");
assert.equal(t("stage.panel"), "Panel");
assert.equal(t("notes.new"), "New note");
assert.equal(t("subjects.title"), "Subjects");
assert.equal(t("session.preset.simulado-60"), "Mock exam 1h, no break");
assert.equal(t("session.plan.noBreak", { focus: 60 }), "60 min · no break");
assert.equal(t("auth.login"), "Sign in");
assert.equal(t("notes.placeholder").includes("Write your note"), true);
assert.equal(t("agenda.today"), "Today");
assert.equal(t("timer.defaultName"), "General");

setLocale("es");
assert.equal(t("nav.notas"), "Notas");
assert.equal(t("settings.language"), "Idioma");
assert.equal(formatDurationMinutes(1), "1 minuto");
assert.equal(t("session.preset.simulado-60"), "Simulacro 1h sin pausa");
assert.equal(t("landing.headline").includes("Study on Steroids"), true);
assert.equal(t("auth.password"), "Contraseña");
assert.equal(t("notes.new"), "Nueva nota");

setLocale("pt-BR");
assert.equal(t("nav.foco"), "Foco");
assert.equal(t("phase.focus"), "Foco");
assert.equal(t("stage.pause"), "Pausar");
assert.equal(t("stage.sessionOf", { current: 1, until: 4 }), "Sessão 1 de 4");
assert.equal(t("stage.writingFocus"), "Foco na escrita");
assert.equal(t("stage.panel"), "Painel");
assert.equal(t("notes.new"), "Nova nota");
assert.equal(t("subjects.title"), "Matérias");
assert.equal(t("stage.reset"), "Reiniciar");
assert.equal(t("notify.phaseDone", { phase: "Foco" }), "Foco concluída");
assert.equal(formatDurationMinutes(1), "1 minuto");
assert.equal(formatDurationMinutes(5), "5 minutos");

// Sanity: intentional missing key must surface as the key itself (and be catchable by gap scan).
assert.equal(t("__missing.for.test__"), "__missing.for.test__");

const HARDCODED_PT = [
  "Simulado 1h sem pausa",
  "sem pausa",
  "até longa",
  "Escreva sua nota",
  "Escreva o que importa nesta sessão",
  "Alvo não encontrado",
  "Faça login para sincronizar",
  "Nenhum calendário encontrado",
  "Editar bloco de estudo",
  "Novo bloco de estudo",
  "Google Agenda conectado",
  "Não foi possível",
  "Informe um título",
  "Excluir esta nota",
  "Excluir este documento",
  "Sem título",
  "Nenhuma nota relacionada",
  "Horas: 06–23",
  "Horas: 00–24",
  "Continuar com o Google",
  "Esqueci minha senha",
  "Carrilhão",
  "Arrastar bloco",
  "Arrastar para reordenar",
  "Mantenha pelo menos um timer ativo",
  "Arquivar este timer",
  "Encontramos ",
  "Você saiu da conta",
  "Conta criada",
  "Link mágico enviado",
  "Senha redefinida",
  "Falha ao gerar XLSX",
  "Falha ao gerar ODT",
  "Não foi possível ler o arquivo",
  "Substituir dados locais",
  "Apagar todo o histórico",
  "evento(s) do Google",
  "Sessão de foco",
  "Abrir no Google Agenda",
  "Nenhum material ainda",
  "Sem preset",
  "Documento importado",
  "Falha ao exportar zip",
  "Falha ao importar zip",
  "Permalink copiado",
  "Selecione um trecho",
  "Mascote StudyOnSteroids",
];

const PT_SCAN_SKIP = new Set(["i18n.js", "session-plan.js"]);

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

const leftover = [];
for (const file of fs.readdirSync(root)) {
  if (!file.endsWith(".js") || PT_SCAN_SKIP.has(file)) continue;
  const src = stripComments(fs.readFileSync(path.join(root, file), "utf8"));
  for (const phrase of HARDCODED_PT) {
    if (src.includes(phrase)) leftover.push(`${file}: ${phrase}`);
  }
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const [idx, line] of html.split(/\r?\n/).entries()) {
  if (line.includes("data-i18n")) continue;
  if (/<meta\b/.test(line)) continue;
  for (const phrase of HARDCODED_PT) {
    if (line.includes(phrase)) leftover.push(`index.html:${idx + 1}: ${phrase}`);
  }
}

assert.equal(leftover.length, 0, `hardcoded Portuguese UI strings remain:\n${leftover.join("\n")}`);

const localeHardcode = [];
const localeCall = /toLocale(?:String|DateString|TimeString)\(\s*["']pt-BR["']/;
for (const file of fs.readdirSync(root)) {
  if (!file.endsWith(".js") || file === "i18n.js") continue;
  const src = fs.readFileSync(path.join(root, file), "utf8");
  if (localeCall.test(src)) localeHardcode.push(file);
}
assert.equal(
  localeHardcode.length,
  0,
  `toLocale*("pt-BR") must go through i18n helpers: ${localeHardcode.join(", ")}`
);

const agendaSrc = fs.readFileSync(path.join(root, "agenda.js"), "utf8");
assert.equal(
  /function lowerPt\(text, locale/.test(agendaSrc),
  true,
  "agenda lowerPt must accept the active locale"
);

console.log("i18n ok", { catalog: catalog.size, used: used.size });
