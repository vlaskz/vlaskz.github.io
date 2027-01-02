import assert from "node:assert/strict";
import {
  assertLocaleParity,
  detectLocale,
  formatDurationMinutes,
  phaseKey,
  setLocale,
  t,
} from "../i18n.js";

const missing = assertLocaleParity();
for (const [loc, keys] of Object.entries(missing)) {
  assert.equal(keys.length, 0, `${loc} missing ${keys.join(",")}`);
}

assert.equal(detectLocale({ language: "en-US", languages: ["en-US"] }), "en");
assert.equal(detectLocale({ language: "es-MX", languages: ["es-MX"] }), "es");
assert.equal(detectLocale({ language: "pt-PT", languages: ["pt-PT"] }), "pt-BR");

setLocale("en");
assert.equal(t("nav.foco"), "Focus");
assert.equal(t("landing.headline").toLowerCase().includes("pomodoro"), true);
assert.equal(t(phaseKey("shortBreak")), "Short break");
assert.equal(formatDurationMinutes(1), "1 minute");
assert.equal(formatDurationMinutes(2), "2 minutes");

setLocale("es");
assert.equal(t("nav.notas"), "Notas");
assert.equal(t("settings.language"), "Idioma");
assert.equal(formatDurationMinutes(1), "1 minuto");

setLocale("pt-BR");
assert.equal(t("nav.foco"), "Foco");
assert.equal(t("notify.phaseDone", { phase: "Foco" }), "Foco concluída");
assert.equal(formatDurationMinutes(1), "1 minuto");
assert.equal(formatDurationMinutes(5), "5 minutos");

console.log("i18n ok");
