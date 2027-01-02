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
  for (const m of html.matchAll(/data-i18n(?:-placeholder|-aria-label)?="([^"]+)"/g)) {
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
assert.equal(t("landing.headline").toLowerCase().includes("pomodoro"), true);
assert.equal(t(phaseKey("shortBreak")), "Short break");
assert.equal(formatDurationMinutes(1), "1 minute");
assert.equal(formatDurationMinutes(2), "2 minutes");
assert.equal(t("stage.sessionOf", { current: 1, until: 4 }), "Session 1 of 4");
assert.equal(t("stage.writingFocus"), "Focus on writing");
assert.equal(t("stage.panel"), "Panel");
assert.equal(t("notes.new"), "New note");
assert.equal(t("subjects.title"), "Subjects");

setLocale("es");
assert.equal(t("nav.notas"), "Notas");
assert.equal(t("settings.language"), "Idioma");
assert.equal(formatDurationMinutes(1), "1 minuto");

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

console.log("i18n ok", { catalog: catalog.size, used: used.size });
